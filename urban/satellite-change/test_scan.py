import datetime as dt
import unittest
import numpy as np
from rasterio.transform import from_origin
import scan

def sample(n=64):
    a={b:np.full((n,n),.15,dtype=np.float32) for b in scan.BANDS}
    a["nir"][:]=.25;a["swir16"][:]=.25;a["scl"]=np.full((n,n),5,dtype=np.uint8)
    return a

def change(a,rows,cols):
    for k in ("red","green","blue"): a[k][rows,cols]=.27
    a["nir"][rows,cols]=.30
    a["swir16"][rows,cols]=.65

class TestChange(unittest.TestCase):
    def test_identical_zero(self):
        a,b=sample(),sample()
        clear,ids,score,base=scan.classify(a,b,np.ones_like(a["scl"],bool))
        self.assertGreater(clear.sum(),3500)
        self.assertEqual(ids.max(),0)

    def test_large_patch_and_speckle(self):
        a,b=sample(),sample()
        change(b,slice(10,20),slice(10,20))
        change(b,slice(30,34),slice(30,34))
        clear,ids,score,base=scan.classify(a,b,np.ones_like(a["scl"],bool))
        self.assertEqual(np.count_nonzero(ids),100)
        t=from_origin(325000,4070000,20,20)
        meta0={"id":"before","datetime":"2026-11-16T00:00:00Z"}
        meta1={"id":"after","datetime":"2026-12-14T00:00:00Z"}
        f,n=scan.patches(ids,score,t,meta0,meta1)
        self.assertEqual(n,1)
        self.assertEqual(f[0]["properties"]["areaM2"],40000)
        self.assertEqual(f[0]["properties"]["areaHa"],4)
        self.assertEqual(f[0]["geometry"]["type"],"Polygon")

    def test_cloud_shadow_snow_excluded(self):
        a,b=sample(),sample()
        change(b,slice(10,20),slice(10,20))
        b["scl"][10:20,10:20]=9
        b["scl"][30:35,30:35]=3
        b["scl"][40:45,40:45]=11
        clear,ids,score,base=scan.classify(a,b,np.ones_like(a["scl"],bool))
        self.assertEqual(ids.max(),0)
        self.assertFalse(clear[8,12])
        self.assertFalse(clear[32,32])
        self.assertFalse(clear[42,42])

    def test_nan_nodata_excluded(self):
        a,b=sample(),sample()
        change(b,slice(10,20),slice(10,20))
        b["nir"][10:20,10:20]=np.nan
        clear,ids,score,base=scan.classify(a,b,np.ones_like(a["scl"],bool))
        self.assertEqual(ids.max(),0)
        self.assertFalse(clear[15,15])

    def test_water_and_vegetation_excluded(self):
        a,b=sample(),sample()
        change(b,slice(10,20),slice(10,20))
        a["green"][10:20,10:20]=.4
        a["nir"][10:20,10:20]=.1
        change(b,slice(30,40),slice(30,40))
        a["nir"][30:40,30:40]=.60
        self.assertEqual(scan.classify(a,b,np.ones_like(a["scl"],bool))[1].max(),0)

    def test_scene_selection(self):
        from shapely.geometry import box
        def s(id,date,cover,tile="42SUF"):
            return {"id":id,"collection":scan.COLLECTION,"geometry":box(*scan.BBOX).__geo_interface__,
                    "properties":{"datetime":date+"T00:00:00Z","eo:cloud_cover":cover,"grid:code":tile},
                    "assets":dict.fromkeys((*scan.BANDS,"scl"),{})}
        pairs=list(scan.choose_pairs([s("a","2026-12-26",65),s("b","2026-12-14",1),
               s("c","2026-11-16",0),s("d","2026-11-24",0),s("e","2026-11-16",0,"wrong")],
               scan.BBOX,dt.date(2026,12,27)))
        self.assertEqual([x["id"] for x in pairs[0]],["c","b"])
        self.assertTrue(all(x[0]["properties"]["grid:code"]==x[1]["properties"]["grid:code"] for x in pairs))

    def test_invalid_asset_endpoint(self):
        with self.assertRaises(ValueError): scan.asset_href({"href":"https://example.com/data.tif"})
        with self.assertRaises(ValueError): scan.asset_href({"href":"https://sentinel-cogs.s3.us-west-2.amazonaws.com@evil.example/data.tif"})

    def test_aoi_guard(self):
        with self.assertRaises(ValueError): scan.validate_bbox([0,0,180,90])
        scan.validate_bbox(scan.BBOX)

if __name__=="__main__":
    unittest.main()
