# Mazar satellite-change screening (public data only)

This offline Python worker uses Element 84 Earth Search's public Sentinel-2 L2A STAC catalogue and public cloud-optimized GeoTIFFs. This is complementary to NASA GIBS browse tiles; it does not calculate from the rendered GIBS image. It requires no API key or municipal data and makes no live database modifications. Network/hosting terms and availability may change; run on the existing office server or an explicitly approved runner.

Default AOI is the rectangular public map extent 67.07°E, 36.63°N – 67.39°E, 36.82°N. It is not the legally confirmed district boundary.

## Run locally (Python 3.11 or 3.12)
```sh
python -m venv .venv
. .venv/bin/activate
pip install -r urban/satellite-change/requirements.txt
(cd urban/satellite-change && python -m unittest -v test_scan.py)
python urban/satellite-change/scan.py --output /path/to/private-output/change-results.geojson --images
# Windows activation: .venv\Scripts\Activate.ps1
# Reproducible as of 27 December 2026:
python urban/satellite-change/scan.py --end-date 2026-12-27 --output /path/to/private-output/change-results.geojson --images
```

Use a dedicated local output folder and run during a suitable weekly office-server schedule (avoid repeated extraction on every page load). The optional `--bbox W S E N` permits a smaller Mazar extent (bounded maximum 0.4° sides). Omit `--images` to avoid PNG outputs. CLI returns 0 only for successfully screened imagery, 2 for unavailable or insufficient clear coverage. The JSON is atomically replaced even on unavailable status; do not overwrite a last good approved evidence record merely because a refresh fails. Keep and date the last good record plus a separate status check.

## Method and limitations

Find low-tile-cloud (<=25%) scenes that entirely cover the AOI and share a tile. Prefer latest eligible observation and earlier scene 14–60 days apart (target 28 days). Up to 3 pairs are screened. Metadata cloud cover is only a catalogue screen, not proof of actual clear coverage. Align bands in projected UTM zone 42N on a 20 m grid, read source scale/offset, apply SCL class mask excluding clouds, shadows, snow, invalid pixels, and a 40 m cloud margin. Both dates need valid reflectance; paired actual valid coverage must be at least 60%. Compare changes in built-up index NDBI and visible brightness, limited to low vegetation and non-water at both dates. Keep four-connected patches of at least 25 cells (=1 ha). Estimate area from cell count, and simplify display geometry with 5 m tolerance. Limit largest candidates to 200, max 25,000 coordinate pairs and 225 KB feature bytes; total full candidate count remains explicit. A candidate is not evidence of construction or a violation. Mixed pixels, agriculture, moisture, season, differences in observation geometry and illumination can cause apparent changes. It may miss many real changes. These methods are a screening heuristic, not validated local land-use classification.

GeoJSON FeatureCollection schema version 1 includes status, generation timestamp, AOI, scene IDs and UTC dates, catalogue provider URLs, paired clear coverage, thresholds and warnings. Features have `changeId`, `category: surface_change_candidate`, `areaM2`, `areaHa`, `pixelCount`, `meanScore`, and before/after acquisition dates. A status of unavailable or insufficient coverage has no candidates; zero features with status ok means none passed the chosen heuristic, not that no physical change occurred. Optional date-specific PNG thumbnails use the same 0.30 reflectance stretch and exact geographic bbox, with invalid pixels transparent; they are browse imagery, not higher-resolution evidence. Never publish thumbnails as individual-building verification.

Import only the validated compact GeoJSON into the authenticated MAZAR ASI evidence workflow, retaining source links, exact dates and warnings. Review field evidence before creating actual tasks or changing official records. Do not send private municipal/project/citizen records to the imagery source or use credentials in the browser.

Source: [Earth Search STAC API](https://earth-search.aws.element84.com/v1), [Sentinel-2 mission products](https://documentation.dataspace.copernicus.eu/Data/Sentinel2.html).
