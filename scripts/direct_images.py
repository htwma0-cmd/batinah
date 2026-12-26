#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah direct-image standard (v9).

Every image of a disease is classified as:
  direct  = shows the disease / affected organ itself (radiography, CT, MRI,
            ultrasound/echo, ECG/EEG/EMG, angiography, endoscopy, histopathology or
            microbiology microscopy, gross pathology specimen, clinical sign / patient photo)
  related = explanatory material (diagrams, illustrations, charts, epidemiology maps,
            drug chemistry, normal anatomy, normal imaging, devices)

Standard: each disease should have at least TARGET_DIRECT (10) direct images; the rest
(up to MAX_PER_DISEASE = 20) may be related.

For every disease below the target the section is re-searched on Wikimedia Commons with
direct-focused queries (disease name + CT/x-ray/ultrasound/histopathology/MRI/ECG);
the weakest related images are removed and replaced by direct candidates until the target
is met or the search is exhausted (shortfall is recorded).

Usage (from the repository root):
    BATINAH_DIRECT_MODE=audit python3 scripts/direct_images.py fluids    # classify only
    python3 scripts/direct_images.py fluids renal                        # full repair
Writes data/images/<section>.json, data/images/<section>.stats.json and
data/images/_direct_audit.json.
"""
import concurrent.futures as cf
import gzip
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import fetch_images  # noqa: E402  (merges rules_extra.json into the core tables)
import fetch_images_core as core  # noqa: E402
import images_quality as Q  # noqa: E402

TARGET_DIRECT = int(os.environ.get("BATINAH_DIRECT_TARGET", "10"))
MAX_TOTAL = core.MAX_PER_DISEASE
AUDIT_ONLY = os.environ.get("BATINAH_DIRECT_MODE", "repair") == "audit"
DIRECT_QUERIES_MAX = int(os.environ.get("BATINAH_DIRECT_QUERIES", "6"))
CAND_CAP = 90
MIN_GAP = float(os.environ.get("BATINAH_DIRECT_GAP", "0.9"))
API = core.API
UA = core.UA

_API_LOCK = threading.Lock()
_LAST_REQ = [0.0]


def api(params):
    """Commons API with global pacing and long backoff on 429 / cirrussearch-too-busy."""
    params = dict(params)
    params.setdefault("format", "json")
    params.setdefault("formatversion", "2")
    url = API + "?" + urllib.parse.urlencode(params)
    last = None
    for attempt in range(6):
        with _API_LOCK:
            wait = _LAST_REQ[0] + MIN_GAP - time.time()
            if wait > 0:
                time.sleep(wait)
            _LAST_REQ[0] = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=35) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
                data = json.loads(raw.decode("utf-8"))
            if isinstance(data, dict) and data.get("error"):
                code = str((data.get("error") or {}).get("code") or "")
                last = "api error: " + code
                if "too-busy" in code or "ratelimit" in code or "toomany" in code:
                    time.sleep(min(60.0, 6.0 * (attempt + 1)))
                else:
                    time.sleep(2.0 * (attempt + 1))
                continue
            return data
        except urllib.error.HTTPError as e:  # noqa: PERF203
            last = e
            wait = 4.0 * (attempt + 1)
            try:
                ra = e.headers.get("Retry-After")
                if ra and ra.isdigit():
                    wait = min(60.0, max(wait, float(ra)))
            except Exception:  # noqa: BLE001
                pass
            time.sleep(wait)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3.0 * (attempt + 1))
    sys.stderr.write("api failed: %s\n" % last)
    return {}


def _title(rec):
    p = (rec or {}).get("page", "") or ""
    m = re.search(r"/wiki/File:(.*)$", p)
    t = m.group(1) if m else p
    return urllib.parse.unquote(t).replace("_", " ")


def _text(rec):
    cap = ((rec or {}).get("caption") or {}).get("en") or ""
    return (_title(rec) + " " + cap).strip()


DIAGRAM_RX = re.compile(
    r"\b(diagram|diagrams|illustration|illustrated|illustrations|schematic|drawing|drawings|sketch|"
    r"artwork|animation|animated|3d|render|rendering|cartoon|infographic|infographics|chart|charts|"
    r"graph|graphs|plot|plots|flow ?chart|flowchart|algorithm|table|tables|classification|"
    r"staging|stages|grading|pathway|mechanism|metabolism|synthesis|structure of|molecular|"
    r"crystal|crystals|crystalline|molecule|molecules|chemical|chemicals|formula|skeleton|"
    r"svg|logo|icon|symbol|map of|world map|per country|by country|epidemiolog\w*|prevalence|"
    r"incidence|statistic\w*|kaplan|survival curve|survival rate|forest plot|odds ratio|"
    r"hazard ratio|bar chart|pie chart|line graph|scatter|box plot|timeline|consort|prisma|"
    r"criteria|guideline|guidelines|recommendation\w*|decision tree|nomogram|score)\b", re.I)

DIAGRAM_CREDIT_RX = re.compile(
    r"(smart[- ]servier|laboratoires servier|\bservier\b|nevit dilmen|national institute of allergy|"
    r"niaid|bioart|dbcls|bruce blaus|cancer research uk)", re.I)

PATH_CREDIT_RX = re.compile(
    r"(yale rosen|humpath|texas ?pathologist|nephron|atlas of medical foreign bodies|pathology)", re.I)

IMAGING_RX = re.compile(
    r"\b(radiograph|radiographs|radiographic|radiogram|radiograms|x[ -]?ray|xray|x-rays|cxr|chest film|"
    r"plain film|ct|cta|ctpa|ct-scan|computed tomograph\w*|tomograph\w*|mri|magnetic resonance|mrt|"
    r"mr image|ultrasound|ultrasonograph\w*|sonograph\w*|sonografi\w*|sonografie|sonografisch\w*|"
    r"echocardiogra\w*|echocardiogram|echo|doppler|duplexsonograph\w*|farbduplex\w*|"
    r"scintigraph\w*|pet|fluoroscop\w*|angiogra\w*|angiogram|arteriogra\w*|venogra\w*|"
    r"mammogra\w*|barium|endoscop\w*|colonoscop\w*|gastroscop\w*|bronchoscop\w*|"
    r"fundoscop\w*|fundus|ophthalmoscop\w*|slit[- ]lamp|dermatoscop\w*|otoscop\w*|laryngoscop\w*|"
    r"imaging|scan|scans|radiology|radiolog\w*|roentgen|röntgen|röntgenaufnahme\w*|"
    r"roentgenaufnahme\w*|kernspintomograph\w*|computertomograph\w*|radiografia|radiografía|"
    r"ecografia|ecografía|echographie|échographie|tomodensitométrie|tomographie|irm|tac|rx)\b", re.I)

ECG_RX = re.compile(
    r"\b(ecg|ekg|electrocardiogra\w*|electrocardiogram|rhythm strip|holter|telemetry strip|"
    r"eeg|electroencephalogra\w*|emg|electromyogra\w*|nerve conduction|pulmonary function|"
    r"spirometry|tracing|tracings|waveform|waveforms|pressure tracing|ecgpedia|echopedia|cardionetworks)\b", re.I)

PATH_RX = re.compile(
    r"\b(histolog\w*|histopatholog\w*|micrograph|micrographs|microscop\w*|biopsy|biopsies|biopsie|"
    r"patholog\w*|smear|smears|stain|stained|staining|immunostain\w*|immunstain\w*|giemsa|wright|gram|"
    r"ziehl|auramine|autopsy|gross|specimen|specimens|cytolog\w*|blood film|blood films|marrow|"
    r"aspirate|electron micrograph|immunofluor\w*|immunohistochem\w*|trichrome|h&e|haematoxylin|"
    r"hematoxylin|präparat|praparat|schnittpräparat)\b", re.I)

CLINICAL_RX = re.compile(
    r"\b(clinical|patient|patients|rash|ulcer|ulcers|ulceration|lesion|lesions|swelling|swollen|"
    r"edema|oedema|erythema|cyanosis|cyanotic|jaundice|icterus|clubbing|deformity|nodule|nodules|"
    r"mass|petechiae|purpura|ecchymosis|vesicle|vesicles|pustule|pustules|scar|scars|gangrene|"
    r"atrophy|hypertrophy|photograph|photo|presented|presenting|year[- ]old|aged \d|male|female|"
    r"man|woman|boy|girl|child|infant|neonate|baby|face|facies|hand|hands|foot|feet|leg|legs|"
    r"arm|arms|tongue|lips|eye|eyes|skin|abdomen|neck|chest wall|sign|signs)\b", re.I)

NORMAL_RX = re.compile(
    r"\b(normal|healthy|unremarkable|no abnormality|without abnormality|control)\b", re.I)

FINDING_RX = re.compile(
    r"\b(disease|syndrome|disorder|deficiency|infection|inflammation|ischemi\w*|ischaemi\w*|infarct\w*|"
    r"stenosis|stenotic|regurgitation|prolapse|aneurysm|dissection|effusion|tamponade|vegetation|"
    r"thromb\w*|embol\w*|hemorrhage|haemorrhage|bleed\w*|fracture|dislocat\w*|tumour|tumor|cancer|"
    r"carcinoma|sarcoma|lymphoma|leukemia|leukaemia|metasta\w*|abscess|ulcer\w*|fibrosis|cirrhosis|"
    r"necrosis|calcification|edema|oedema|consolidation|opacity|opacities|infiltrat\w*|nodule|nodules|"
    r"mass|lesion|lesions|atrophy|hypertrophy|dystrophy|hypoplasia|hyperplasia|metaplasia|dysplasia|"
    r"granuloma|cyst|cysts|stone|stones|calculi|obstruction|perforation|rupture|hernia|volvulus|"
    r"intussusception|stricture|atresia|coarctation|tetralogy|transposition|defect|malformation|"
    r"anomaly|aneurysmal|dilation|dilatation|failure|arrest|attack|shock|sepsis|septic|coma|"
    r"seizure|stroke|palsy|neuropathy|myopathy|arthropathy|dermatosis|erythema|alopecia|vitiligo|"
    r"rash|purpura|petechiae|jaundice|cyanosis|clubbing|deformity|ascites|hepatomegaly|splenomegaly|"
    r"lymphadenopathy|pallor|wheeze|wheezing|crackles|murmur|murmurs|bruit|tachycardia|bradycardia|"
    r"hypertension|hypotension|hypoxia|acidosis|alkalosis|ketoacidosis|hyperkal\w*|hypokal\w*|"
    r"hyponatr\w*|hypernatr\w*|hypocal\w*|hypercalc\w*|hypoglyc\w*|hyperglyc\w*|anaemia|anemia|"
    r"polycythaemia|polycythemia|thrombocytopenia|leukocytosis|leucocytosis|cytopenia|"
    r"bacterial|viral|fungal|parasitic|tubercul\w*|pneumonia|bronchitis|sinusitis|otitis|"
    r"pharyngitis|gastritis|colitis|enteritis|pancreatitis|hepatitis|nephritis|cystitis|"
    r"pyelonephritis|meningitis|encephalitis|endocarditis|pericarditis|myocarditis|arthritis|"
    r"osteomyelitis|cellulitis|conjunctivitis|keratitis|retinitis|dermatitis|eczema|psoriasis|"
    r"urticaria|angioedema|anaphylaxis|asthma|emphysema|bronchiectasis|steatosis|nephropathy|"
    r"nephrotic|azotemia|azotaemia|uraemia|uremia|dialysis|transplant\w*|graft|amputation|"
    r"eschar|scab|fistula|osteoporosis|osteoarthritis|spondyl\w*|scoliosis|kyphosis|osteophyte|"
    r"erosion|consolidation|atelectasis|pneumothorax|pneumoperitoneum|embolism|ischemic|ischaemic|"
    r"thrombosis|thrombus|stenoses|occlusion|occluded|calcified|lesional|abnormal\w*|pathological|"
    r"pathologic|diseased|suffering|affected|complication|proliferation|neoplastic|histiocyt\w*|"
    r"lymphocyte\w*|infiltrate|vasculitis|capillar\w*|alveolar)\b", re.I)


def image_kind(rec):
    t = _text(rec)
    if DIAGRAM_RX.search(t):
        return "diagram"
    if ECG_RX.search(t):
        return "ecg"
    if IMAGING_RX.search(t):
        return "imaging"
    if PATH_RX.search(t):
        return "path"
    if CLINICAL_RX.search(t) and FINDING_RX.search(t):
        return "clinical"
    return "other"


def is_direct(rec):
    """True when the image shows the disease / affected organ itself."""
    t = _text(rec)
    if not t.strip():
        return False
    credit = (rec or {}).get("credit") or ""
    if DIAGRAM_RX.search(t) or DIAGRAM_CREDIT_RX.search(credit):
        return False
    strong = bool(IMAGING_RX.search(t) or ECG_RX.search(t) or PATH_RX.search(t))
    clin = bool(CLINICAL_RX.search(t))
    finding = bool(FINDING_RX.search(t))
    if NORMAL_RX.search(t) and not finding:
        return False
    if strong:
        return True
    if clin and finding:
        return True
    if PATH_CREDIT_RX.search(credit):
        return True
    return False


def rec_key(rec):
    page = rec.get("page") or ""
    m = re.search(r"/wiki/(File:.*)$", page)
    if m:
        return core.title_key(urllib.parse.unquote(m.group(1)))
    return (rec.get("thumb") or "").lower()


DIRECT_MODS = [
    "CT", "x-ray", "ultrasound", "histopathology", "MRI", "ECG",
]
SYN_MODS = ["CT", "MRI", "x-ray", "ultrasound", "histopathology"]


def direct_queries(terms):
    names = [t[0] for t in terms]
    primary = names[0]
    out = []

    def add(q):
        q = re.sub(r"\s+", " ", q or "").strip()
        if q and q.lower() not in [x.lower() for x in out]:
            out.append(q)

    add(primary)
    for m in DIRECT_MODS:
        add(primary + " " + m)
    for syn in names[1:3]:
        add(syn)
        for m in SYN_MODS:
            add(syn + " " + m)
    return out[:DIRECT_QUERIES_MAX]


def gather_direct(d, sid, terms_by_id, need=10):
    """Network phase for one disease: category members + direct-focused searches."""
    did = d["id"]
    stop_at = min(CAND_CAP, max(6, need * 2))
    own_terms = terms_by_id[did]
    neg_re = core.NEG_RULES.get(sid, {}).get(did)
    neg_rx = re.compile(neg_re, re.I) if neg_re else None
    cands = {}

    def consider(title, info, idx):
        key = core.title_key(title)
        if not key or key in cands:
            return
        mime = (info.get("mime") or "").lower()
        if not mime.startswith("image/") or mime in ("image/vnd.djvu", "image/x-icon"):
            return
        if not info.get("thumburl") or not info.get("descriptionurl"):
            return
        lic_name = re.sub(r"\s+", " ", core.clean(core.meta(info, "LicenseShortName")))
        if not core.license_ok(lic_name):
            return
        desc = core.clean(core.meta(info, "ImageDescription"))
        text = (re.sub(r"^File:", "", title).replace("_", " ") + " " + desc + " " +
                core.clean(core.meta(info, "Categories")))
        title_l = re.sub(r"^File:", "", title).replace("_", " ").lower()
        if core.BAD_TEXT.search(text):
            return
        if not core.MED_CONTEXT.search(text):
            return
        if neg_rx and neg_rx.search(text):
            return
        if core.ANIMAL_RE.search(text):
            return
        sc, matched = core.score_text(text.lower(), title_l, own_terms)
        if not matched or sc < core.MIN_SCORE:
            return
        other_best = 0.0
        for oid, oterms in terms_by_id.items():
            if oid == did:
                continue
            osc, _ = core.score_text(text.lower(), title_l, oterms)
            other_best = max(other_best, osc)
        if other_best > sc + 1.0:
            return
        rec = core.build_record(info, d.get("name") or did)
        if not rec:
            return
        ok, _why = Q.judge(rec, extra_neg=neg_rx)
        if not ok:
            return
        if not is_direct(rec):
            return
        bonus = 1.5 if image_kind(rec) in ("imaging", "ecg", "path", "clinical") else 0.0
        cands[key] = (sc + bonus, idx, info)

    def parse_pages(res):
        pages = ((res.get("query") or {}).get("pages")) or []
        for p in pages:
            infos = p.get("imageinfo") or []
            if not infos:
                continue
            consider(p.get("title") or infos[0].get("title") or "", infos[0], p.get("index") or 500)

    for cat in core.category_names(d, sid)[:1]:
        if len(cands) >= stop_at:
            break
        res = api({
            "action": "query", "generator": "categorymembers", "gcmtitle": cat,
            "gcmtype": "file", "gcmlimit": "100",
            "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
            "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
            "iiurlwidth": "800",
        })
        parse_pages(res)

    for q in direct_queries(own_terms):
        if len(cands) >= stop_at:
            break
        res = api({
            "action": "query", "generator": "search", "gsrsearch": q,
            "gsrnamespace": "6", "gsrlimit": str(core.SEARCH_LIMIT),
            "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
            "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
            "iiurlwidth": "800",
        })
        parse_pages(res)

    ranked = sorted(cands.items(), key=lambda kv: (-kv[1][0], kv[1][1]))
    return [(key, sc, idx, info) for key, (sc, idx, info) in ranked]


def repair_section(sid):
    base = os.path.abspath(os.path.join(HERE, ".."))
    doc = json.load(open(os.path.join(base, "data", sid + ".json"), encoding="utf-8"))
    diseases = doc.get("diseases") or []
    img_path = os.path.join(base, "data", "images", sid + ".json")
    stats_path = os.path.join(base, "data", "images", sid + ".stats.json")
    old = {}
    if os.path.exists(img_path):
        try:
            old = json.load(open(img_path, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            old = {}
    old_stats = {}
    if os.path.exists(stats_path):
        try:
            old_stats = json.load(open(stats_path, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            old_stats = {}

    t0 = time.time()
    out = {}
    per = {}
    used = set()
    before_direct = 0
    after_direct = 0
    added_total = 0
    removed_total = 0
    below_ids = []
    improved_ids = []
    still_ids = []
    samples = {"added": [], "removed": []}

    for d in diseases:
        did = d["id"]
        arr = list(old.get(did) or [])
        direct_arr = [r for r in arr if is_direct(r)]
        before_direct += len(direct_arr)
        for r in arr:
            used.add(rec_key(r))
        per[did] = {"n_before": len(arr), "direct_before": len(direct_arr)}

    terms_by_id = {d["id"]: core.disease_terms(d, sid) for d in diseases}
    need = [d for d in diseases if per[d["id"]]["direct_before"] < TARGET_DIRECT]

    cand_results = {}
    if need and not AUDIT_ONLY:
        def work(d):
            try:
                return d["id"], gather_direct(d, sid, terms_by_id, TARGET_DIRECT - per[d["id"]]["direct_before"]), None
            except Exception as e:  # noqa: BLE001
                sys.stderr.write("disease %s failed: %s: %s\n" % (d.get("id"), type(e).__name__, e))
                return d["id"], [], "%s: %s" % (type(e).__name__, e)

        with cf.ThreadPoolExecutor(max_workers=core.WORKERS) as ex:
            for did, cand_list, err in ex.map(work, need):
                cand_results[did] = (cand_list, err)

    for d in diseases:
        did = d["id"]
        arr = list(old.get(did) or [])
        direct_arr = [r for r in arr if is_direct(r)]
        related_arr = [r for r in arr if not is_direct(r)]
        added = 0
        if len(direct_arr) < TARGET_DIRECT and not AUDIT_ONLY:
            cand_list, _err = cand_results.get(did, ([], "missing"))
            for key, sc, _idx, info in cand_list:
                if len(direct_arr) >= TARGET_DIRECT:
                    break
                if key in used:
                    continue
                rec = core.build_record(info, d.get("name") or did)
                if not rec or not is_direct(rec):
                    continue
                direct_arr.append(rec)
                used.add(key)
                added += 1
                if len(samples["added"]) < 8:
                    samples["added"].append({"disease": did, "title": _title(rec)[:90]})
        direct_arr = direct_arr[:MAX_TOTAL]
        keep_related = related_arr[:max(0, MAX_TOTAL - len(direct_arr))]
        removed = len(related_arr) - len(keep_related)
        removed_total += removed
        for r in related_arr[len(keep_related):]:
            if len(samples["removed"]) < 8:
                samples["removed"].append({"disease": did, "title": _title(r)[:90]})
        new_arr = direct_arr + keep_related
        out[did] = new_arr
        added_total += added
        after_direct += len(direct_arr)
        per[did].update({
            "n_after": len(new_arr),
            "direct_after": len(direct_arr),
            "related_after": len(keep_related),
            "added_direct": added,
            "removed_related": removed,
        })
        if per[did]["direct_before"] < TARGET_DIRECT:
            below_ids.append(did)
            if len(direct_arr) >= TARGET_DIRECT:
                improved_ids.append(did)
            else:
                still_ids.append(did)

    for did in old:
        if did not in out:
            out[did] = old[did]

    if not AUDIT_ONLY:
        os.makedirs(os.path.dirname(img_path), exist_ok=True)
        with open(img_path, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")

    total_after = sum(len(v) for v in out.values())
    stats = dict(old_stats) if old_stats else {}
    stats["section"] = sid
    stats["max"] = MAX_TOTAL
    if "diseases" in stats and isinstance(stats["diseases"], dict):
        for did in list(stats["diseases"].keys()):
            if did in per:
                stats["diseases"][did]["n"] = per[did].get("n_after", per[did]["n_before"])
    stats["direct"] = {
        "target": TARGET_DIRECT,
        "diseases_total": len(diseases),
        "diseases_below_target_before": len(below_ids),
        "diseases_improved_to_target": len(improved_ids),
        "diseases_still_below_target": len(still_ids),
        "images_direct_before": before_direct,
        "images_direct_after": after_direct,
        "images_total": total_after,
        "per_disease": per,
    }
    if not AUDIT_ONLY:
        stats["total"] = total_after
        stats["generated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with open(stats_path, "w", encoding="utf-8") as f:
            json.dump(stats, f, ensure_ascii=False, indent=1)
            f.write("\n")

    agg_path = os.path.join(base, "data", "images", "_direct_audit.json")
    agg = {"generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "target_direct": TARGET_DIRECT, "max_total": MAX_TOTAL, "sections": {}}
    if os.path.exists(agg_path):
        try:
            agg = json.load(open(agg_path, encoding="utf-8"))
            agg["updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        except Exception:  # noqa: BLE001
            pass
    agg.setdefault("sections", {})[sid] = {
        "diseases": len(diseases),
        "images": total_after,
        "direct_before": before_direct,
        "direct_after": after_direct,
        "related_after": total_after - after_direct,
        "below10_before": len(below_ids),
        "improved": len(improved_ids),
        "still_below": len(still_ids),
        "still_below_ids": still_ids,
        "added_direct": added_total,
        "removed_related": removed_total,
        "per_disease_direct_after": {k: v["direct_after"] for k, v in per.items()},
        "samples_added": samples["added"],
        "samples_removed": samples["removed"],
    }
    with open(agg_path, "w", encoding="utf-8") as f:
        json.dump(agg, f, ensure_ascii=False, indent=1)
        f.write("\n")

    print("direct %s: diseases %d | direct %d -> %d | below10 %d -> %d | added %d removed %d (%.1fs)" % (
        sid, len(diseases), before_direct, after_direct, len(below_ids), len(still_ids),
        added_total, removed_total, time.time() - t0), flush=True)


def main():
    fetch_images.merge_rules()
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["fluids"]
    for sid in args:
        repair_section(sid)


if __name__ == "__main__":
    main()
