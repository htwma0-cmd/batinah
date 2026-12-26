#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image source #1 - NIH Open-i (openi.nlm.nih.gov), CC BY only.

For every disease of a section that still has fewer than TARGET_DIRECT (10) direct
images, search Open-i and append the accepted images (512 px) to
data/images/<section>.json, then rewrite <section>.stats.json and
data/images/_direct_audit.json (shared merge in scripts/images_sources.py).

Hard rules
  * licence: ccLicense == "by" ONLY (licenseURL must be a creativecommons.org/licenses/by/*
    URL).  NC / ND / no-licence results are dropped here, not at render time.
  * relevance: the disease name (or its significant tokens) must appear in the figure
    caption or in the article title.
  * direct: the shared classifier scripts/direct_images.py decides - radiography, CT,
    MRI, ultrasound, ECG, histopathology/microscopy, clinical photo with a finding.
    Flow-charts, diagrams, graphs, animal-only figures and text panels are dropped.
  * pacing: one worker by default, OPENI_INTERVAL seconds between requests (default 2.0)
    and exponential back-off (20/60/120 s) when Open-i answers with its maintenance page
    or a 5xx; Open-i throttles after a burst of fast requests.
  * no Arabic caption is written (owner decision 26 Dec 18:40): caption.en is the
    source caption, cleaned of HTML.

Usage (from the repository root, on a runner with internet):
    python3 scripts/fetch_images_openi.py fluids
    OPENI_INTERVAL=2.5 OPENI_QUERIES=4 python3 scripts/fetch_images_openi.py renal
"""
import json
import os
import re
import sys
import time
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import images_sources as S  # noqa: E402

API = "https://openi.nlm.nih.gov/api/search"
INTERVAL = float(os.environ.get("OPENI_INTERVAL", "2.0"))
PAGE_N = int(os.environ.get("OPENI_PAGE_N", "50"))
MAX_QUERIES = int(os.environ.get("OPENI_QUERIES", "5"))
MAX_PER_DISEASE = int(os.environ.get("OPENI_MAX_PER_DISEASE", "12"))
MAX_SECONDS = int(os.environ.get("BATINAH_MAX_SECONDS", "5400"))

SECTION_MODS = {
    "fluids": ["ECG", "CT", "radiograph", "histopathology", "ultrasound"],
    "renal": ["ultrasound", "CT", "histopathology", "radiograph", "MRI"],
    "heart": ["ECG", "echocardiography", "angiography", "CT", "radiograph"],
    "chest": ["radiograph", "CT", "histopathology", "ultrasound", "MRI"],
    "neuro": ["MRI", "CT", "EEG", "histopathology", "angiography"],
    "blood": ["blood film", "bone marrow", "microscopy", "histopathology", "CT"],
    "infectious": ["microscopy", "radiograph", "CT", "histopathology", "ultrasound"],
    "endocrine": ["ultrasound", "MRI", "CT", "histopathology", "radiograph"],
}
DEFAULT_MODS = ["CT", "radiograph", "ultrasound", "histopathology", "MRI", "ECG"]

try:
    import fetch_images_core as core  # noqa: E402  (BAD_TEXT / ANIMAL_RE tables)
except Exception:  # noqa: BLE001
    core = None

ANIMAL_RE = re.compile(
    r"\b(dog|dogs|canine|puppy|mouse|mice|murine|rat|rats|rabbit|zebrafish|drosophila|"
    r"bovine|cow|calf|equine|horse|feline|cat|kitten|pig|porcine|sheep|ovine|monkey|primate|"
    r"chick|chicken|poultry|frog|larva|nematode|animal model)\b", re.I)


def openi_search(query, pacer):
    url = API + "?" + urllib.parse.urlencode({"query": query, "n": PAGE_N})
    raw = S.http_get(url, pacer, timeout=45, tries=4, backoff=(20, 60, 120),
                     check=lambda b: b.strip().startswith(b"{"), label="openi:" + query[:60])
    if not raw:
        return []
    try:
        data = json.loads(raw.decode("utf-8", "replace"))
    except Exception as e:  # noqa: BLE001
        sys.stderr.write("openi bad json for %r: %s\n" % (query, e))
        return []
    if isinstance(data, dict) and isinstance(data.get("list"), list):
        return data["list"]
    return []


def build_record(it):
    """Open-i result -> gallery record, or None when the licence / fields do not qualify."""
    cc = str(it.get("ccLicense") or "").strip().lower()
    if cc != "by":
        return None
    lic_name, lic_url = S.license_from_url(it.get("licenseURL"))
    if not lic_name:
        return None
    img = it.get("image") or {}
    if not isinstance(img, dict):
        return None
    cap = S.clean(img.get("caption") or "")
    if len(cap) < 12:
        return None
    large = it.get("imgLarge") or ""
    if not large:
        return None
    pmcid = str(it.get("pmcid") or "").strip()
    if not pmcid:
        return None
    authors = S.clean(it.get("authors") or "")
    first = authors.split(",")[0].strip()
    if first and "," in authors:
        first += " et al."
    journal = S.clean(it.get("journal_abbr") or it.get("journal_title") or "")
    credit_bits = [b for b in [first, journal, "PMC" + pmcid] if b]
    thumb = large if large.startswith("http") else "https://openi.nlm.nih.gov" + large
    modal = str(it.get("modalityMajor") or "")
    minor = str(it.get("modalityMinor") or "")
    if minor:
        modal = (modal + "/" + minor).strip("/")
    rec = {
        "thumb": thumb,
        "page": "https://pmc.ncbi.nlm.nih.gov/articles/PMC%s/" % pmcid,
        "caption": {"en": S.cut(cap, 240)},
        "credit": S.cut(" · ".join(credit_bits), 120),
        "license": lic_name,
        "licenseUrl": lic_url,
        "source": "openi",
        "pmcid": "PMC" + pmcid,
        "fig": str(img.get("id") or ""),
    }
    if modal:
        rec["modality"] = modal
    return rec


def queries_for(d, sid):
    base = S.primary_name(d)
    mods = SECTION_MODS.get(sid, DEFAULT_MODS)
    out = []

    def add(q):
        q = re.sub(r"\s+", " ", (q or "").replace('"', " ")).strip()
        if q and q.lower() not in [x.lower() for x in out]:
            out.append(q)

    add(base)
    for m in mods:
        add(base + " " + m)
    names = S.disease_names(d)
    for n in names[1:2]:
        add(n)
        add(n + " " + mods[0])
    return out[:MAX_QUERIES]


def acceptable(it, rec, names):
    cap = (rec.get("caption") or {}).get("en") or ""
    title = S.clean(it.get("title") or "")
    text = cap + " " + title
    if core is not None:
        try:
            if core.BAD_TEXT.search(cap):
                return False
        except Exception:  # noqa: BLE001
            pass
    if ANIMAL_RE.search(cap) and not re.search(r"\bhuman|patient|man|woman|\d+[- ]year[- ]old\b", cap, re.I):
        return False
    if not S.relevant(text, names):
        return False
    if not S.is_direct(rec):
        return False
    return True


def fetch_section(sid):
    t0 = time.time()
    pacer = S.Pacer(INTERVAL)
    diseases = S.load_diseases(sid)
    images = S.load_images(sid)
    additions = {}
    ok_total = 0
    for d in diseases:
        did = d["id"]
        have = S.direct_count(images.get(did) or [])
        need = max(0, S.TARGET_DIRECT - have)
        if need <= 0:
            continue
        if S.budget_exceeded(t0, MAX_SECONDS):
            sys.stderr.write("budget reached after %ds; stopping Open-i pass\n" % (time.time() - t0))
            break
        names = S.disease_names(d)
        want = min(MAX_PER_DISEASE, need + 2)
        found = []
        seen = set()
        for q in queries_for(d, sid):
            if len(found) >= want:
                break
            items = openi_search(q, pacer)
            for it in items:
                rec = build_record(it)
                if not rec:
                    continue
                if not acceptable(it, rec, names):
                    continue
                k = rec["thumb"]
                if k in seen:
                    continue
                seen.add(k)
                # caption that names the disease ranks before article-title-only matches
                cap_l = (rec["caption"]["en"] or "").lower()
                strong = 1 if S.relevant(cap_l, names) else 0
                found.append((strong, rec))
                if len(found) >= want + 4:
                    break
            print("    %-30s q=%-42s -> %d kept" % (did, q[:42], len(found)), flush=True)
        found.sort(key=lambda x: -x[0])
        recs = [r for _s, r in found][:want]
        if recs:
            additions[did] = recs
            ok_total += len(recs)
        print("  %-34s direct %2d -> need %2d, openi kept %d" % (did, have, need, len(recs)), flush=True)
    if additions:
        S.merge_section(sid, "openi", additions)
    else:
        print("openi %s: nothing new (%d diseases scanned)" % (sid, len(diseases)), flush=True)
    print("openi %s done in %ds, %d records kept" % (sid, round(time.time() - t0), ok_total), flush=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["fluids"]
    for sid in args:
        fetch_section(sid)


if __name__ == "__main__":
    main()
