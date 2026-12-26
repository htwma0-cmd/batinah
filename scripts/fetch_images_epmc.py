#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image source #2 - Europe PMC open-access figures (CC BY only, full resolution).

For every disease of a section that still has fewer than TARGET_DIRECT (10) direct
images after the Open-i pass, search Europe PMC with the FIG: field

    FIG:"<disease>" AND OPEN_ACCESS:Y AND LICENSE:"cc by"

take the matching open-access articles, read each article's fullTextXML, pull every
<fig> (caption + graphic href), keep only figures whose caption matches the disease
and whose image is a direct clinical image (the shared classifier in
scripts/direct_images.py decides: radiography / CT / MRI / ultrasound / ECG /
histopathology / clinical photo, never diagrams or flow-charts) and append them to
data/images/<section>.json (full-size image through the PMC instance download URL).

Notes
  * fullTextXML answers 500 or refuses connections now and then - every request is
    retried three times with 2/6/15 s back-off.
  * the licence is read from the article XML (ccbylicense / creativecommons.org/licenses/by);
    by-nc / by-nd are rejected.
  * no Arabic caption is written (owner decision 26 Dec 18:40): caption.en is the source
    caption, cleaned of tags.

Usage (from the repository root, on a runner with internet):
    python3 scripts/fetch_images_epmc.py fluids
    EPMC_ARTICLES=8 EPMC_INTERVAL=0.6 python3 scripts/fetch_images_epmc.py renal
"""
import json
import os
import re
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import images_sources as S  # noqa: E402

REST = "https://www.ebi.ac.uk/europepmc/webservices/rest"
INTERVAL = float(os.environ.get("EPMC_INTERVAL", "0.6"))
PAGE_SIZE = int(os.environ.get("EPMC_PAGE_SIZE", "25"))
ARTICLES = int(os.environ.get("EPMC_ARTICLES", "6"))
MAX_PER_DISEASE = int(os.environ.get("EPMC_MAX_PER_DISEASE", "12"))
MAX_SECONDS = int(os.environ.get("BATINAH_MAX_SECONDS", "5400"))

XLINK = "{http://www.w3.org/1999/xlink}href"


def epmc_search(query, pacer):
    url = REST + "/search?" + urllib.parse.urlencode({
        "query": query, "format": "json", "pageSize": PAGE_SIZE, "resultType": "lite"})
    raw = S.http_get(url, pacer, timeout=40, tries=4, backoff=(3, 10, 30),
                     check=lambda b: b.strip().startswith(b"{"), label="epmc-search")
    if not raw:
        return []
    try:
        data = json.loads(raw.decode("utf-8", "replace"))
    except Exception:  # noqa: BLE001
        return []
    res = ((data.get("resultList") or {}).get("result") or [])
    return [r for r in res if isinstance(r, dict) and r.get("pmcid")]


def full_text(pmcid, pacer):
    url = REST + "/%s/fullTextXML" % pmcid
    raw = S.http_get(url, pacer, timeout=60, tries=3, backoff=(2, 6, 15),
                     check=lambda b: b.lstrip().startswith(b"<") and b"<article" in b[:4000],
                     label="epmc-xml:" + pmcid)
    return raw


def license_of_xml(raw):
    """Read the CC licence declared in the article XML; None unless CC BY."""
    txt = raw.decode("utf-8", "replace").lower()
    m = re.search(r"creativecommons\.org/licenses/(by[a-z\-]*)/(\d(?:\.\d)?)", txt)
    if m:
        kind, ver = m.group(1), m.group(2)
        if kind == "by":
            return "CC BY %s" % ver, "https://creativecommons.org/licenses/by/%s/" % ver
        return None, None
    if 'content-type="ccbylicense"' in txt or "cc by 4.0" in txt or "cc-by-4.0" in txt:
        return "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"
    return None, None


def parse_figs(raw):
    """Return [(caption, href, label)] for every <fig> of the article XML."""
    out = []
    try:
        root = ET.fromstring(raw)
    except Exception as e:  # noqa: BLE001
        sys.stderr.write("xml parse failed: %s\n" % e)
        return out
    for fig in root.iter("fig"):
        cap_el = None
        for child in list(fig):
            if child.tag == "caption":
                cap_el = child
                break
        cap = ""
        if cap_el is not None:
            cap = "".join(cap_el.itertext())
        href = ""
        for g in fig.iter("graphic"):
            h = g.attrib.get(XLINK) or g.attrib.get("href") or ""
            if h:
                href = h
                break
        label = ""
        for child in list(fig):
            if child.tag == "label":
                label = "".join(child.itertext())
                break
        out.append((S.clean(cap), href.strip(), S.clean(label)))
    return out


def build_record(pmcid, caption, href, art, lic_name, lic_url):
    authors = S.clean(art.get("authorString") or "")
    first = authors.split(",")[0].strip()
    if first and "," in authors:
        first += " et al."
    journal = S.clean(art.get("journalTitle") or "")
    credit = " · ".join([b for b in [first, journal, pmcid] if b])
    num = pmcid.upper().replace("PMC", "")
    thumb = "https://pmc.ncbi.nlm.nih.gov/articles/instance/%s/bin/%s" % (
        num, urllib.parse.quote(href, safe="._-"))
    rec = {
        "thumb": thumb,
        "page": "https://pmc.ncbi.nlm.nih.gov/articles/%s/" % pmcid.upper(),
        "caption": {"en": S.cut(caption, 240)},
        "credit": S.cut(credit, 120),
        "license": lic_name,
        "licenseUrl": lic_url,
        "source": "europepmc",
        "pmcid": pmcid.upper(),
        "fig": href,
    }
    return rec


def queries_for(d):
    names = S.disease_names(d)
    base = S.primary_name(d)
    out = []

    def add(q):
        q = re.sub(r"\s+", " ", q.replace('"', " ")).strip()
        if q and q.lower() not in [x.lower() for x in out]:
            out.append(q)

    add('FIG:"%s" AND OPEN_ACCESS:Y AND LICENSE:"cc by"' % base)
    for n in names[1:2]:
        add('FIG:"%s" AND OPEN_ACCESS:Y AND LICENSE:"cc by"' % n)
    add('FIG:"%s" AND FIG:"CT" AND OPEN_ACCESS:Y AND LICENSE:"cc by"' % base)
    return out


def fetch_section(sid):
    t0 = time.time()
    pacer = S.Pacer(INTERVAL)
    diseases = S.load_diseases(sid)
    images = S.load_images(sid)
    additions = {}
    kept_total = 0
    for d in diseases:
        did = d["id"]
        have = S.direct_count(images.get(did) or [])
        need = max(0, S.TARGET_DIRECT - have)
        if need <= 0:
            continue
        if S.budget_exceeded(t0, MAX_SECONDS):
            sys.stderr.write("budget reached after %ds; stopping Europe PMC pass\n" % (time.time() - t0))
            break
        names = S.disease_names(d)
        want = min(MAX_PER_DISEASE, need + 2)
        found = []
        seen = set()
        seen_pmcid = set()
        try:
            for q in queries_for(d):
                if len(found) >= want:
                    break
                articles = epmc_search(q, pacer)
                print("    %-30s search -> %d articles" % (did, len(articles)), flush=True)
                for art in articles[:ARTICLES]:
                    if len(found) >= want + 3:
                        break
                    pmcid = art["pmcid"].upper()
                    if pmcid in seen_pmcid:
                        continue
                    seen_pmcid.add(pmcid)
                    raw = full_text(pmcid, pacer)
                    if not raw:
                        continue
                    lic_name, lic_url = license_of_xml(raw)
                    if not lic_name:
                        continue
                    for cap, href, label in parse_figs(raw):
                        if not href or len(cap) < 12:
                            continue
                        if not S.relevant(cap, names):
                            continue
                        rec = build_record(pmcid, cap, href, art, lic_name, lic_url)
                        k = rec["thumb"].lower()
                        if k in seen:
                            continue
                        if not S.is_direct(rec):
                            continue
                        seen.add(k)
                        found.append(rec)
                        if len(found) >= want + 3:
                            break
        except Exception as e:  # noqa: BLE001
            sys.stderr.write("disease %s failed: %s: %s\n" % (did, type(e).__name__, e))
        recs = found[:want]
        if recs:
            additions[did] = recs
            kept_total += len(recs)
        print("  %-34s direct %2d -> need %2d, epmc kept %d" % (did, have, need, len(recs)), flush=True)

    if additions:
        S.merge_section(sid, "europepmc", additions)
    else:
        print("europepmc %s: nothing new (%d diseases scanned)" % (sid, len(diseases)), flush=True)
    print("europepmc %s done in %ds, %d records kept" % (sid, round(time.time() - t0), kept_total), flush=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["fluids"]
    for sid in args:
        fetch_section(sid)


if __name__ == "__main__":
    main()
