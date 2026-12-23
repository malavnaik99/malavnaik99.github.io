"""TEMPORARY (removed right after one run): fetch candidate council datasets and print them, packed, for a data check."""
import base64, gzip, json, re, sys, urllib.parse
sys.path.insert(0, "scripts")
from parking_build import get, ckan, geojson_url, text_of
out = {}
for ds in ("kildare-accessible-parking", "car-parking1", "carparkingopendata3", "bluebadgeparkingopendata3", "car-parking-locations-roscommon"):
    r = out[ds] = {}
    try:
        p = ckan(ds)
        r["meta"] = {k: p.get(k) for k in ("title", "license_title", "notes", "metadata_created", "metadata_modified", "extras")}
        r["resources"] = [{k: x.get(k) for k in ("format", "url", "name", "created", "last_modified")} for x in p["resources"]]
        rest = next((x["url"] for x in p["resources"] if re.search(r"/(Feature|Map)Server", x["url"])), None)
        if rest:
            base = re.sub(r"((?:Feature|Map)Server).*", r"\1", rest)
            info = json.loads(get(base + "?f=json", timeout=60))
            r["layers"] = info.get("layers")
            for l in info.get("layers", [])[:4]:
                li = json.loads(get(f"{base}/{l['id']}?f=json", timeout=60))
                r[f"layer{l['id']}"] = {"name": li.get("name"), "editing": li.get("editingInfo"), "fields": [(f["name"], f.get("alias")) for f in li.get("fields", [])], "max": li.get("maxRecordCount")}
                q = urllib.parse.urlencode({"where": "1=1", "outFields": "*", "outSR": 4326, "f": "geojson"})
                r[f"rows{l['id']}"] = json.loads(get(f"{base}/{l['id']}/query?{q}", timeout=90))
        else:
            r["geojson"] = json.loads(text_of(get(geojson_url(p))))
    except Exception as e:
        r["error"] = f"{type(e).__name__}: {e}"
    print(ds, "error" if "error" in r else "ok", r.get("error", ""), flush=True)
b = base64.b64encode(gzip.compress(json.dumps(out, ensure_ascii=False).encode())).decode()
for i in range(0, len(b), 4000):
    print("PACK:" + b[i:i + 4000])
