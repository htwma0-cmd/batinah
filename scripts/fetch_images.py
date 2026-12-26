#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image pipeline — Wikimedia Commons.

Fetches free-licensed medical images for every disease of a section and writes
data/images/<section>.json as:
    {"<disease-id>": [ {"thumb", "page", "caption": {"en", "ar"}, "credit", "license", "licenseUrl"}, ... ]}

Usage (from the repository root):
    python3 scripts/fetch_images.py heart
    python3 scripts/fetch_images.py heart chest
    BATINAH_IMG_MAX=20 python3 scripts/fetch_images.py heart

Rules:
  * licences accepted: CC0, CC BY, CC BY-SA, Public domain (anything else is rejected,
    including Fair use, GFDL, CC BY-NC, CC BY-ND).
  * per disease: Commons category members first (Category:<name_en> + synonyms), then several
    searches: the name alone plus the name with radiograph / x-ray / CT / MRI / ultrasound /
    ECG / histology / clinical sign / illustration / diagram / anatomy / angiography /
    microscopy / pathology / echocardiogram.
  * relevance scored against the disease (English name + synonyms), other diseases in the
    section, non-medical blacklist, animal studies penalty and per-disease exclusions.
  * up to 20 images per disease (BATINAH_IMG_MAX), max 800px thumbnails.
"""
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://commons.wikimedia.org/w/api.php"
UA = "BatinahMedicalApp/1.0 (https://github.com/htwma0-cmd/batinah; educational medical app)"
MAX_PER_DISEASE = int(os.environ.get("BATINAH_IMG_MAX", "20"))
SEARCH_LIMIT = 20
MIN_SCORE = 4.0
SLEEP = 0.25

MODIFIERS = [
    "radiograph", "x-ray", "CT", "MRI", "ultrasound", "ECG", "histology",
    "clinical sign", "illustration", "diagram", "anatomy", "angiography",
    "microscopy", "pathology", "echocardiogram",
]
SYN_MODS = ["radiograph", "CT", "MRI", "ultrasound", "ECG"]

# Extra search terms per section/disease where the English display name alone is too narrow.
EXTRA_TERMS = {
    "heart": {
        "acute-coronary-syndrome": ["acute coronary syndrome", "myocardial infarction", "STEMI"],
        "heart-failure": ["heart failure", "congestive heart failure", "cardiomegaly"],
        "atrial-fibrillation": ["atrial fibrillation", "atrial fibrillation ECG"],
        "aortic-stenosis": ["aortic stenosis", "aortic valve stenosis"],
        "infective-endocarditis": ["infective endocarditis", "endocarditis"],
        "acute-pericarditis": ["pericarditis", "pericardial effusion", "electrical alternans"],
        "rheumatic-fever": ["rheumatic fever", "rheumatic heart disease", "erythema marginatum", "Sydenham chorea"],
        "kawasaki-disease": ["Kawasaki disease"],
        "vsd": ["ventricular septal defect"],
        "tetralogy-of-fallot": ["tetralogy of Fallot"],
        "hypertension": ["hypertension", "hypertensive retinopathy", "sphygmomanometer"],
        "dyslipidaemia": ["dyslipidemia", "hypercholesterolemia", "atherosclerosis"],
        "dilated-cardiomyopathy": ["dilated cardiomyopathy"],
        "hypertrophic-cardiomyopathy": ["hypertrophic cardiomyopathy"],
        "myocarditis": ["myocarditis", "myocardial inflammation"],
        "mitral-stenosis": ["mitral stenosis", "mitral valve stenosis"],
        "mitral-regurgitation": ["mitral regurgitation", "mitral valve prolapse"],
        "aortic-regurgitation": ["aortic regurgitation", "aortic insufficiency", "aortic valve regurgitation"],
        "pulmonary-stenosis": ["pulmonary stenosis", "pulmonic stenosis"],
        "coarctation-of-aorta": ["coarctation of the aorta", "coarctation of aorta"],
    },
}

STOP = {"of", "the", "in", "and", "with", "for", "to", "a", "an", "disease", "syndrome", "disorder"}

BAD_TEXT = re.compile(
    r"(sacred heart|immaculate heart|valentine|heart symbol|heart shape|heart-shaped|"
    r"bleeding heart|heart leaf|love heart|heart of jesus|"
    r"\bchurch\b|\bcathedral\b|\bbasilica\b|\bchapel\b|\bshrine\b|\bstatue\b|\bsculpture\b|"
    r"\bpainting\b|\bfresco\b|\bmosaic\b|stained glass|\blogo\b|\bflag\b|coat of arms|"
    r"\bstamp\b|\bcoin\b|\bbanknote\b|\bcemetery\b|\bgrave\b|\btomb\b|\bstreet\b|"
    r"hospital building|waiting room|\bnurses\b|conference|\bposter\b|book cover|"
    r"\bcartoon\b|\bmeme\b|\bmascot\b|stethoscope|ambulance)", re.I)

ANIMAL_RE = re.compile(
    r"\b(dog|dogs|canine|puppy|mouse|mice|murine|rat|rats|zebrafish|drosophila|"
    r"bovine|cow|calf|equine|horse|feline|cat|kitten|rabbit|pig|porcine|sheep|ovine|monkey|primate)\b", re.I)

NEG_RULES = {
    "heart": {
        "hypertension": r"pulmonary (arterial )?hypertension|portal hypertension|preeclampsia|pregnancy",
        "heart-failure": r"veterinary|in a dog|canine",
        "dilated-cardiomyopathy": r"in a dog|canine|CXorf",
        "mitral-stenosis": r"in a dog|canine",
    },
}

ALLOW_LICENSE = re.compile(
    r"^(cc0|cc[ -]?zero|cc[ -]?by([ -]?sa)?([ -]?\d(\.\d)?)?|public domain|pd([ -][a-z0-9. +-]+)?)$", re.I)
BAD_LICENSE = re.compile(r"\b(nc|nd|nc-sa|nc-nd|non-?commercial|no-?deriv\w*|gfdl|gpl|fal)\b|fair use|non-?free|copyright", re.I)

LICENSE_URL = {
    "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
    "CC BY 1.0": "https://creativecommons.org/licenses/by/1.0/",
    "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
    "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
    "CC BY-SA 1.0": "https://creativecommons.org/licenses/by-sa/1.0/",
    "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
}

TYPE_RULES = [
    (re.compile(r"electrocardiogra|\becg\b|\bekg\b|\bholter\b", re.I), "تخطيط قلب"),
    (re.compile(r"echocardiogra|\bultrasound\b|\bsonogra|\becho\b", re.I), "موجات صوتية (إيكو)"),
    (re.compile(r"computed tomograph|\bct\b|\bctpa\b", re.I), "أشعة مقطعية"),
    (re.compile(r"magnetic resonance|\bmri\b|\bmr\b", re.I), "رنين مغناطيسي"),
    (re.compile(r"angiogra|angiogram|coronarograph|catheter", re.I), "تصوير وعائي"),
    (re.compile(r"radiograph|x-ray|xray|chest film|plain film|\bcxr\b", re.I), "صورة شعاعية"),
    (re.compile(r"histolog|microscop|biopsy|patholog", re.I), "صورة نسيجية"),
    (re.compile(r"diagram|illustrat|schematic|drawing|schematic|vector", re.I), "رسم توضيحي"),
    (re.compile(r"clinical|patient|photograph|\bphoto\b|\bsign\b", re.I), "صورة سريرية"),
]


def clean(s):
    s = re.sub(r"<[^>]+>", " ", str(s or ""))
    s = html.unescape(s)
    s = s.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def cut(s, n):
    if len(s) <= n:
        return s
    part = s[:n]
    if " " in part:
        part = part[:part.rfind(" ")]
    return part.rstrip(" ,;:.") + "…"


def tokens(s):
    return set(t for t in re.findall(r"[a-z0-9]+", s.lower()) if len(t) > 1 and t not in STOP)


def strip_query(url):
    return (url or "").split("?", 1)[0]


def license_ok(name):
    n = re.sub(r"\s+", " ", str(name or "").strip())
    if not n:
        return False
    if BAD_LICENSE.search(n):
        return False
    return bool(ALLOW_LICENSE.match(n))


def image_type_ar(text):
    for rx, label in TYPE_RULES:
        if rx.search(text or ""):
            return label
    return "صورة توضيحية"


def api(params):
    params = dict(params)
    params.setdefault("format", "json")
    params.setdefault("formatversion", "2")
    params.setdefault("maxlag", "5")
    url = API + "?" + urllib.parse.urlencode(params)
    last = None
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    import gzip
                    raw = gzip.decompress(raw)
                data = json.loads(raw.decode("utf-8"))
            if isinstance(data, dict) and data.get("error"):
                code = str((data.get("error") or {}).get("code") or "")
                last = "api error: " + code
                time.sleep(3.0 * (attempt + 1))
                continue
            return data
        except urllib.error.HTTPError as e:  # noqa: PERF203
            last = e
            wait = 3.0 * (attempt + 1)
            try:
                ra = e.headers.get("Retry-After")
                if ra and ra.isdigit():
                    wait = min(30.0, max(wait, float(ra)))
            except Exception:  # noqa: BLE001
                pass
            time.sleep(wait)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2.0 * (attempt + 1))
    sys.stderr.write("api failed: %s\n" % last)
    return {}


def meta(info, key):
    em = info.get("extmetadata") or {}
    v = em.get(key)
    if isinstance(v, dict):
        return str(v.get("value") or "")
    return str(v or "")


def disease_terms(d, sid):
    names = []
    en = (d.get("name_en") or d.get("id") or "").strip()
    if en:
        names.append(en)
    for t in EXTRA_TERMS.get(sid, {}).get(d.get("id"), []):
        if t.lower() not in [x.lower() for x in names]:
            names.append(t)
    terms = []
    for n in names:
        toks = tokens(n)
        if toks:
            terms.append((n.lower(), toks))
    return terms


def score_text(text_l, title_l, terms):
    """Return (score, matched_full) for a text against a disease's terms."""
    tt = tokens(text_l)
    ti = tokens(title_l)
    best = 0.0
    matched = False
    for phrase, toks in terms:
        s = 0.0
        if phrase in title_l:
            s += 14.0
        elif phrase in text_l:
            s += 8.0
        hit_t = sum(1 for t in toks if t in ti or any(x.startswith(t) for x in ti))
        hit_b = sum(1 for t in toks if t in tt or any(x.startswith(t) for x in tt))
        if hit_t == len(toks):
            s += 6.0
        elif hit_b == len(toks):
            s += 4.0
        else:
            s += 1.0 * hit_t + 0.5 * hit_b
        if s >= 4.0:
            matched = True
        best = max(best, s)
    return best, matched


def build_record(info, ar_name):
    thumb = strip_query(info.get("thumburl") or "")
    page = info.get("descriptionurl") or ""
    if not thumb or not page:
        return None
    title = re.sub(r"^File:", "", info.get("title") or "").replace("_", " ")
    desc = clean(meta(info, "ImageDescription"))
    text = (title + " " + desc).strip()
    cap_en = cut(desc, 170) or cut(re.sub(r"\.(jpe?g|png|gif|svg|tiff?|webp)$", "", title, flags=re.I), 170)
    cap_ar = ar_name + " — " + image_type_ar(text)
    artist = clean(meta(info, "Artist")) or clean(meta(info, "Credit"))
    credit = cut(artist, 90) or "Wikimedia Commons"
    lic = re.sub(r"\s+", " ", clean(meta(info, "LicenseShortName")))
    lic_url = clean(meta(info, "LicenseUrl")) or LICENSE_URL.get(lic, "")
    rec = {
        "thumb": thumb,
        "page": page,
        "caption": {"en": cap_en, "ar": cap_ar},
        "credit": credit,
        "license": lic,
    }
    if lic_url:
        rec["licenseUrl"] = lic_url
    return rec


def title_key(title):
    k = re.sub(r"^File:", "", title or "").replace("_", " ").lower()
    k = re.sub(r"\.(jpe?g|png|gif|svg|tiff?|webp)$", "", k)
    k = re.sub(r"\s*\((cropped|\d+)\)\s*$", "", k)
    return k.strip()


def category_names(d, sid):
    """Candidate Commons categories for a disease (name_en title-cased + synonyms)."""
    names = []
    for term in [d.get("name_en") or ""] + EXTRA_TERMS.get(sid, {}).get(d.get("id"), []):
        t = term.strip()
        if not t:
            continue
        t = t[0].upper() + t[1:]
        if t.lower() not in [x.lower() for x in names]:
            names.append(t)
    return ["Category:" + n for n in names]


def fetch_section(sid):
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    doc = json.load(open(os.path.join(base, "data", sid + ".json"), encoding="utf-8"))
    diseases = doc.get("diseases") or []
    terms_by_id = {d["id"]: disease_terms(d, sid) for d in diseases}
    out = {}
    used_titles = set()
    stats = {"section": sid, "max": MAX_PER_DISEASE, "diseases": {}}
    lic_hist = {}

    for d in diseases:
        did = d["id"]
        ar_name = d.get("name") or did
        own_terms = terms_by_id[did]
        neg_re = NEG_RULES.get(sid, {}).get(did)
        neg_rx = re.compile(neg_re, re.I) if neg_re else None
        names = [t[0] for t in own_terms]
        primary = names[0] if names else did

        cands = {}
        calls = [0]

        def consider(title, info, idx):
            key = title_key(title)
            if not key or key in cands:
                return
            mime = (info.get("mime") or "").lower()
            if not mime.startswith("image/") or mime in ("image/vnd.djvu", "image/x-icon"):
                return
            if not info.get("thumburl") or not info.get("descriptionurl"):
                return
            lic_name = re.sub(r"\s+", " ", clean(meta(info, "LicenseShortName")))
            if not license_ok(lic_name):
                return
            desc = clean(meta(info, "ImageDescription"))
            text = (re.sub(r"^File:", "", title).replace("_", " ") + " " + desc + " " +
                    clean(meta(info, "Categories")))
            title_l = re.sub(r"^File:", "", title).replace("_", " ").lower()
            if BAD_TEXT.search(text):
                return
            if neg_rx and neg_rx.search(text):
                return
            sc, matched = score_text(text.lower(), title_l, own_terms)
            if not matched or sc < MIN_SCORE:
                return
            other_best = 0.0
            for oid, oterms in terms_by_id.items():
                if oid == did:
                    continue
                osc, _ = score_text(text.lower(), title_l, oterms)
                other_best = max(other_best, osc)
            if other_best > sc + 1.0:
                return
            bonus = 0.0
            if re.search(r"\b(ecg|ekg|radiograph|x-ray|ct|mri|ultrasound|echocardiogra|histolog|microscop|angiogra|diagram|illustration)\b", text, re.I):
                bonus += 1.5
            if re.search(r"\b(ecg|ekg|x-ray|radiograph|ct|mri|ultrasound|histolog)\b", title_l):
                bonus += 1.0
            if ANIMAL_RE.search(text):
                bonus -= 5.0
            cands[key] = (sc + bonus, idx, info)

        # 1) category members first (high precision)
        for cat in category_names(d, sid):
            res = api({
                "action": "query", "generator": "categorymembers", "gcmtitle": cat,
                "gcmtype": "file", "gcmlimit": "50",
                "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
                "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
                "iiurlwidth": "800",
            })
            calls[0] += 1
            pages = ((res.get("query") or {}).get("pages")) or []
            for p in pages:
                infos = p.get("imageinfo") or []
                if not infos:
                    continue
                consider(p.get("title") or infos[0].get("title") or "", infos[0], p.get("index") or 500)
            if len(cands) >= MAX_PER_DISEASE * 2:
                break
            time.sleep(SLEEP)

        # 2) text searches: the name alone + the name with imaging/science modifiers
        queries = [primary]
        for m in MODIFIERS:
            queries.append(primary + " " + m)
        for syn in names[1:]:
            for m in SYN_MODS:
                queries.append(syn + " " + m)

        for q in queries:
            if len(cands) >= MAX_PER_DISEASE * 2:
                break
            res = api({
                "action": "query", "generator": "search", "gsrsearch": q,
                "gsrnamespace": "6", "gsrlimit": str(SEARCH_LIMIT),
                "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
                "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
                "iiurlwidth": "800",
            })
            calls[0] += 1
            pages = ((res.get("query") or {}).get("pages")) or []
            for p in pages:
                infos = p.get("imageinfo") or []
                if not infos:
                    continue
                consider(p.get("title") or infos[0].get("title") or "", infos[0], p.get("index") or 999)
            time.sleep(SLEEP)

        ranked = sorted(cands.items(), key=lambda kv: (-kv[1][0], kv[1][1]))
        chosen = []
        for key, (sc, _idx, info) in ranked:
            if key in used_titles:
                continue
            rec = build_record(info, ar_name)
            if not rec:
                continue
            chosen.append((key, rec))
            if len(chosen) >= MAX_PER_DISEASE:
                break
        for key, _ in chosen:
            used_titles.add(key)
        out[did] = [r for _, r in chosen]
        for r in out[did]:
            lic_hist[r["license"]] = lic_hist.get(r["license"], 0) + 1
        stats["diseases"][did] = {
            "n": len(out[did]),
            "queries": calls[0],
            "samples": [r["caption"]["en"][:80] for r in out[did][:4]],
        }
        print("%-34s %2d images (%d queries, %d candidates)" % (did, len(out[did]), calls[0], len(cands)), flush=True)

    out_dir = os.path.join(base, "data", "images")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, sid + ".json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    stats["total"] = sum(len(v) for v in out.values())
    stats["licenses"] = lic_hist
    stats["generated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(os.path.join(out_dir, sid + ".stats.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote %s.json: %d images for %d diseases" % (sid, stats["total"], len(out)), flush=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["heart"]
    for sid in args:
        fetch_section(sid)


if __name__ == "__main__":
    main()
