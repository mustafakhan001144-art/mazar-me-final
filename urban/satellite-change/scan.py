#!/usr/bin/env python3
"""Public Sentinel-2 L2A change screening. No municipal records or credentials."""
import argparse
import datetime as dt
import json
import math
import os
import pathlib
import tempfile
import urllib.parse
import urllib.request

import numpy as np
from scipy import ndimage
import rasterio
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin, from_bounds
from rasterio.warp import transform_bounds, transform_geom, reproject
from rasterio.features import shapes
from shapely.geometry import shape, box
from PIL import Image

BBOX = [67.07, 36.63, 67.39, 36.82]
CATALOG = "https://earth-search.aws.element84.com/v1"
COLLECTION = "sentinel-2-l2a"
PIXEL = 20
MIN_PATCH = 25  # 1 hectare
MIN_COVERAGE = 60
MAX_PATCHES = 200
MAX_FEATURE_BYTES = 225_000
MAX_COORDINATE_PAIRS = 25_000
PRODUCT_HOSTS = {"sentinel-cogs.s3.us-west-2.amazonaws.com", "sentinel-cogs.s3.amazonaws.com"}
BANDS = ("blue", "green", "red", "nir", "swir16")
THRESHOLDS = dict(ndbiDifference=0.15, brightnessDifference=0.07, ndviMaximum=0.35,
                  ndwiMaximum=0.05, cloudMarginPixels=2)
WARNINGS = [
    "Spectral surface-change candidates only. Soil moisture, agricultural activity, seasonal or illumination changes can cause apparent changes.",
    "20 m analysis cells reflect native SWIR/SCL scale; cannot identify individual buildings, narrow roads, violations, or percentage completed.",
    "AOI is a rectangular map extent, not the official boundaries of all 12 districts.",
    "Areas are approximate pixel-count areas; display polygons have 5 m topology-preserving simplification. Field verification required before official action.",
    "Tile cloud-cover metadata is not the measured clear coverage; both-image SCL and reflectance masks determine coverage.",
    "Optional browse PNGs are downsampled and use a common display stretch; they do not increase analytical resolution.",
]
UTC = dt.timezone.utc

def iso_date(value):
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00")).date()

def validate_bbox(bbox):
    if len(bbox) != 4 or not all(math.isfinite(x) for x in bbox):
        raise ValueError("invalid bbox")
    w,s,e,n = bbox
    if not (66.5 <= w < e <= 68.0 and 36.0 <= s < n <= 37.5 and e-w<=0.4 and n-s<=0.4):
        raise ValueError("bbox must be a bounded Mazar regional extent (<=0.4 degree sides)")
    return bbox

def catalog_search(bbox, start, end):
    params = dict(collections=COLLECTION, bbox=",".join(map(str,bbox)),
                  datetime=f"{start}T00:00:00Z/{end}T23:59:59Z", limit=100)
    url = CATALOG + "/search?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept":"application/geo+json","User-Agent":"Mazar-public-satellite-screening/1"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data=json.load(resp)
    if not isinstance(data.get("features"),list):
        raise ValueError("invalid STAC response")
    return data["features"]

def scene_meta(scene):
    props=scene["properties"]
    return {"id":scene["id"], "datetime":props["datetime"], "collection":scene["collection"],
            "cloudCover":props.get("eo:cloud_cover"), "tile":props.get("grid:code"),
            "platform":props.get("platform"),
            "source":f"{CATALOG}/collections/{COLLECTION}/items/{urllib.parse.quote(scene['id'],safe='')}"}

def choose_pairs(scenes,bbox,end,minimum_days=14,preferred_days=28,maximum_days=60):
    # Latest low-cloud scene first, then nearest-to-preferred earlier clear scene from same tile.
    candidates=[]
    aoi=box(*bbox)
    for scene in scenes:
        try:
            p=scene["properties"]
            if scene["collection"]!=COLLECTION or not (0 <= float(p["eo:cloud_cover"]) <= 25):
                continue
            if not (iso_date(p["datetime"])<=end and
                    shape(scene["geometry"]).buffer(0.00005).covers(aoi)):
                continue
            if not p.get("grid:code") or not all(k in scene["assets"] for k in (*BANDS,"scl")):
                continue
            candidates.append(scene)
        except (KeyError,ValueError,TypeError):
            continue
    candidates.sort(key=lambda s: s["properties"]["datetime"],reverse=True)
    for after in candidates:
        ap=after["properties"]; ad=iso_date(ap["datetime"])
        earlier=[]
        for before in candidates:
            bp=before["properties"]; gap=(ad-iso_date(bp["datetime"])).days
            if minimum_days<=gap<=maximum_days and bp["grid:code"]==ap["grid:code"]:
                earlier.append((abs(gap-preferred_days), bp["eo:cloud_cover"], before["id"],before))
        for _,_,_,before in sorted(earlier,key=lambda e:e[:3]):
            yield before,after

def grid_for(bbox):
    # Approximated regional area in WGS84 UTM zone 42N.
    w,s,e,n=transform_bounds("EPSG:4326","EPSG:32642",*bbox,densify_pts=21)
    left=math.floor(w/PIXEL)*PIXEL; top=math.ceil(n/PIXEL)*PIXEL
    right=math.ceil(e/PIXEL)*PIXEL; bottom=math.floor(s/PIXEL)*PIXEL
    width=round((right-left)/PIXEL); height=round((top-bottom)/PIXEL)
    if width*height>6_000_000: raise ValueError("AOI grid too large")
    transform=from_origin(left,top,PIXEL,PIXEL)
    # Restrict the transformed grid to centre points within original geographic extent.
    projected=transform_geom("EPSG:4326","EPSG:32642",shape(box(*bbox)).__geo_interface__)
    from rasterio.features import geometry_mask
    inside=geometry_mask([projected],out_shape=(height,width),transform=transform,invert=True)
    return transform,width,height,inside

def asset_href(asset):
    href=asset["href"]
    u=urllib.parse.urlsplit(href)
    if not (u.scheme=="https" and u.hostname in PRODUCT_HOSTS and u.username is None and
            u.password is None and u.port in (None,443) and not u.query and not u.fragment and
            u.path.startswith("/sentinel-s2-l2a-cogs/") and u.path.endswith(".tif")):
        raise ValueError("unexpected STAC asset endpoint")
    return href

def read_asset(scene,key,transform,width,height):
    asset=scene["assets"][key]
    href=asset_href(asset)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
                      GDAL_HTTP_CONNECTTIMEOUT="12",GDAL_HTTP_TIMEOUT="45",GDAL_HTTP_MAX_RETRY="1"):
        with rasterio.open(href) as src:
            with WarpedVRT(src,crs="EPSG:32642",transform=transform,width=width,height=height,
                           resampling=Resampling.nearest if key=="scl" else Resampling.average,
                           src_nodata=0,nodata=0,dtype="float32") as vrt:
                arr=vrt.read(1,masked=True)
    if key=="scl": return arr.filled(0).astype(np.uint8)
    band=asset["raster:bands"][0]
    scale=float(band["scale"]); offset=float(band["offset"])
    if not (0<scale<=0.01 and -0.5<=offset<=0.5): raise ValueError("unexpected reflectance scale or offset")
    return arr.filled(np.nan).astype(np.float32)*scale+offset

def good_scl(scl):
    good=np.isin(scl,[4,5,6])
    return ndimage.binary_erosion(good,structure=np.ones((3,3),bool),
                                  iterations=THRESHOLDS["cloudMarginPixels"],border_value=0)

def spectral_valid(arrays):
    vals=np.stack([arrays[k] for k in BANDS])
    return np.all(np.isfinite(vals)&(vals>=-0.1)&(vals<=1.5),axis=0)

def read_scene(scene,t,w,h,cache):
    # Cache only cloud mask and full paired bands for selected scenes within this execution.
    if scene["id"] not in cache:
        print("Reading",scene["id"],flush=True)
        a={k:read_asset(scene,k,t,w,h) for k in ("scl",*BANDS)}
        cache.clear() if len(cache)>=3 else None
        cache[scene["id"]]=a
    return cache[scene["id"]]

def nd(a,b):
    # Ratios of nonpositive sums are unstable; leave them invalid.
    denom=a+b
    return np.divide(a-b,denom,out=np.full_like(a,np.nan),where=denom>0.02)

def indexes(a):
    return nd(a["nir"],a["red"]),nd(a["green"],a["nir"]),nd(a["swir16"],a["nir"]),(
        a["red"]+a["green"]+a["blue"])/3

def classify(before,after,inside):
    clear=inside & good_scl(before["scl"]) & good_scl(after["scl"]) & spectral_valid(before) & spectral_valid(after)
    v0,w0,b0,l0=indexes(before); v1,w1,b1,l1=indexes(after)
    base=clear & (v0<=THRESHOLDS["ndviMaximum"]) & (v1<=THRESHOLDS["ndviMaximum"]) & (
        w0<=THRESHOLDS["ndwiMaximum"]) & (w1<=THRESHOLDS["ndwiMaximum"])
    d_ndbi=np.abs(b1-b0); d_light=np.abs(l1-l0)
    # Two independent spectral differences, not one index. Restrict to non-water/low-veg at both dates.
    candidate=base & (d_ndbi>=THRESHOLDS["ndbiDifference"]) & (d_light>=THRESHOLDS["brightnessDifference"])
    score=np.minimum(d_ndbi/THRESHOLDS["ndbiDifference"],d_light/THRESHOLDS["brightnessDifference"])
    labels,count=ndimage.label(candidate,structure=np.array([[0,1,0],[1,1,1],[0,1,0]]))
    sizes=np.bincount(labels.ravel(),minlength=count+1)
    keep=np.where(sizes>=MIN_PATCH)[0]; keep=keep[keep!=0]
    filtered=np.where(np.isin(labels,keep),labels,0).astype(np.int32)
    return clear,filtered,score,base

def patches(labels,score,t,before,after):
    counts=np.bincount(labels.ravel())
    ids=sorted((int(i) for i in np.flatnonzero(counts) if i),key=lambda i:(-counts[i],i))
    selected=set(ids[:MAX_PATCHES]); features=[]
    # Rasterio 4-connectivity matches labeling. Simplified polygon is visual evidence; area remains pixel count.
    for geom,label in shapes(labels,mask=labels!=0,transform=t,connectivity=4):
        i=int(label)
        if i not in selected: continue
        coords=transform_geom("EPSG:32642","EPSG:4326",shape(geom).simplify(5,preserve_topology=True).__geo_interface__,precision=6)
        pixels=int(counts[i])
        features.append({"type":"Feature","geometry":coords,"properties":{
            "changeId":f"SC-{before['id']}-{after['id']}-{i}",
            "category":"surface_change_candidate","areaM2":pixels*PIXEL**2,
            "areaHa":round(pixels*PIXEL**2/10000,2),"pixelCount":pixels,
            "meanScore":round(float(np.mean(score[labels==i])),3),
            "beforeDate":before["datetime"],"afterDate":after["datetime"]}})
    features.sort(key=lambda f:(-f["properties"]["pixelCount"],f["properties"]["changeId"]))
    # Enforce evidence-register size and geometry limits without claiming exhaustive coverage.
    def pairs(o):
        if isinstance(o,(list,tuple)):
            if len(o)==2 and all(isinstance(v,(int,float)) for v in o): return 1
            return sum(pairs(v) for v in o)
        return 0
    chosen=[]; size=0; coords=0
    for f in features:
        fsize=len(json.dumps(f,separators=(",",":"))); fc=pairs(f["geometry"]["coordinates"])
        if size+fsize>MAX_FEATURE_BYTES or coords+fc>MAX_COORDINATE_PAIRS: continue
        chosen.append(f); size+=fsize; coords+=fc
    return chosen,len(ids)

def result(bbox,status):
    return {"type":"FeatureCollection","schemaVersion":1,"status":status,
            "generatedAt":dt.datetime.now(UTC).isoformat().replace("+00:00","Z"),"aoi":{"bbox":bbox,"crs":"EPSG:4326"},
            "before":None,"after":None,"coverage":{"validPixels":None,"totalPixels":None,"validPercent":None},
            "method":{"pixelSizeM":PIXEL,"minPatchPixels":MIN_PATCH,"minimumPairedClearPercent":MIN_COVERAGE,
                      "thresholds":THRESHOLDS,"maxDisplayedPatches":MAX_PATCHES,
                      "gridCRS":"EPSG:32642","sourceCatalog":CATALOG,"collection":COLLECTION},
            "warnings":WARNINGS.copy(),"features":[]}

def atomic_json(path,data):
    if path.parent != pathlib.Path("."): path.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix=".change-")
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as f: json.dump(data,f,ensure_ascii=False,allow_nan=False,separators=(",",":"))
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def rgb_png(arrays,inside,t,bbox,path):
    # Geographic equirectangular thumbnail exactly over stated rectangle; identical stretch for both dates.
    w,s,e,n=bbox
    ow=768; oh=max(1,round(ow*(n-s)/(e-w)))
    dst_t=from_bounds(w,s,e,n,ow,oh)
    alpha=inside & good_scl(arrays["scl"]) & spectral_valid(arrays)
    rgba=np.zeros((oh,ow,4),np.uint8)
    for c,k in enumerate(("red","green","blue")):
        src=np.where(alpha,arrays[k],np.nan).astype(np.float32)
        dst=np.full((oh,ow),np.nan,np.float32)
        reproject(src,dst,src_transform=t,src_crs="EPSG:32642",src_nodata=np.nan,
                  dst_transform=dst_t,dst_crs="EPSG:4326",dst_nodata=np.nan,resampling=Resampling.average)
        rgba[:,:,c]=np.where(np.isfinite(dst),np.clip(dst/0.30,0,1)*255,0).astype(np.uint8)
        if c==0: rgba[:,:,3]=np.where(np.isfinite(dst),255,0).astype(np.uint8)
    image=Image.fromarray(rgba).resize((480,max(1,round(480*oh/ow))),Image.Resampling.BOX)
    image.quantize(colors=192,method=Image.Quantize.FASTOCTREE).save(path,optimize=True)
    if path.stat().st_size>150_000: raise ValueError("thumbnail too large")

def process(bbox,end,output,images=False):
    validate_bbox(bbox)
    r=result(bbox,"unavailable")
    try:
        scenes=catalog_search(bbox,end-dt.timedelta(days=100),end)
        t,w,h,inside=grid_for(bbox)
        total=int(inside.sum())
        best=None; cache={}
        # Limit pairs/HTTP cost. Each candidate is identified in output; retry only on insufficient clear coverage.
        for pair,(bs,as_) in enumerate(choose_pairs(scenes,bbox,end)):
            if pair>=3: break
            before=read_scene(bs,t,w,h,cache); after=read_scene(as_,t,w,h,cache)
            clear,labels,score,base=classify(before,after,inside)
            valid=int(clear.sum()); pct=round(100*valid/total,2)
            chosen=(bs,as_,before,after,clear,labels,score,base,pct,valid)
            if best is None or pct>best[-2]: best=chosen
            if pct>=MIN_COVERAGE: best=chosen; break
        if best is None:
            r["warnings"].append("No full-extent same-tile date pair met catalogue selection criteria.")
        else:
            bs,as_,before,after,clear,labels,score,base,pct,valid=best
            r["before"]=scene_meta(bs);r["after"]=scene_meta(as_)
            r["coverage"]={"validPixels":valid,"totalPixels":total,"validPercent":pct,
                           "eligibleLowVegetationPixels":int(base.sum())}
            if pct<MIN_COVERAGE:
                r["status"]="insufficient_clear_coverage"
                r["warnings"].append("No detection was published because paired clear coverage is below threshold.")
            else:
                r["status"]="ok"
                r["features"],r["totalCandidatePatches"]=patches(labels,score,t,r["before"],r["after"])
                if r["totalCandidatePatches"]>len(r["features"]):
                    r["warnings"].append("Largest patches fitting the geometry and size limits are included. Full candidate count is provided; display is not exhaustive.")
            if images:
                output.parent.mkdir(exist_ok=True,parents=True)
                assets={}
                for name,arr,meta in (("before",before,r["before"]),("after",after,r["after"])):
                    path=output.parent/f"{name}-{meta['id']}.png"
                    rgb_png(arr,inside,t,bbox,path)
                    assets[name]={"file":path.name,"bbox":bbox,"sourceDate":meta["datetime"],"sizeBytes":path.stat().st_size,"previewOnly":True,"note":"Downsampled colour browse PNG, not analytical resolution."}
                r["imagery"]=assets
    except Exception as exc:
        # Never pass provider credentials or signed URL fragments through the public output.
        r=result(bbox,"unavailable")
        r["warnings"].append("Catalogue or raster processing failed; no spatial change claim. Error type: "+type(exc).__name__)
        print("Satellite processing unavailable:",type(exc).__name__,str(exc)[:300],flush=True)
    atomic_json(output,r)
    print("Status:",r["status"],"clear:",r["coverage"]["validPercent"],"patches:",len(r["features"]),flush=True)
    return r

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bbox",nargs=4,type=float,default=BBOX,metavar=("W","S","E","N"))
    parser.add_argument("--end-date",type=dt.date.fromisoformat,default=dt.datetime.now(UTC).date())
    parser.add_argument("--output",type=pathlib.Path,default=pathlib.Path("change-results.geojson"))
    parser.add_argument("--images",action="store_true")
    args=parser.parse_args()
    r=process(args.bbox,args.end_date,args.output,args.images)
    return 0 if r["status"]=="ok" else 2

if __name__=="__main__":
    raise SystemExit(main())
