#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image source #3 - SMART Servier Medical Art (CC BY 4.0) drawings.

Servier publishes ~3,000 editable medical illustrations (anatomy, physiology, mechanisms,
devices) under CC BY 4.0.  They are NOT patient images and never count as "direct";
this pass only tops up the related slots of a disease (up to MAX_TOTAL total images).

Flow: WordPress search endpoint -> item page -> first PNG/JPG under wp-content/uploads.

Usage (from the repository root, on a runner with internet):
    python3 scripts/fetch_images_servier.py fluids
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

SEARCH = "https://smart.servier.com/wp-json/wp/v2/search"
INTERVAL = float(os.environ.get("SERVIER_INTERVAL", "1.0"))
PER_DISEASE = int(os.environ.get("SERVIER_MAX_PER_DISEASE", "4"))
MAX_SECONDS = int(os.environ.get("BATINAH_MAX_SECONDS", "5400"))
LIC = "CC BY 4.0"
LIC_URL = "https://creativecommons.org/licenses/by/4.0/"

PNG_RX = re.compile(r"https://smart\.servier\.com/wp-content/uploads/[^\"'\s<>]+?\.(?:png|jpe?g)", re.I)
SKIP_RX = re.compile(r"(logo|icon|favicon|sprite|banner|placeholder)", re.I)


def api_search(term, pacer):
    url = SEARCH + "?" + urllib.parse.urlencode({"search": term, "per_page": 8})
    raw = S.http_get(url, pacer, timeout=30, tries=3, backoff=(3, 8, 20),
                     check=lambda b: b.strip().startswith(b"["), label="servier-search:" + term[:40])
    if not raw:
        return []
    try:
        data = json.loads(raw.decode("utf-8", "replace"))
    except Exception:  # noqa: BLE001
        return []
    return data if isinstance(data, list) else []


def page_image(url, pacer):
    raw = S.http_get(url, pacer, timeout=30, tries=2, backoff=(3, 8), label="servier-page")
    if not raw:
        return None
    text = raw.decode("utf-8", "replace")
    for m in PNG_RX.finditer(text):
        u = m.group(0)
        if not SKIP_RX.search(u):
            return u
    return None


def fetch_section(sid):
    t0 = time.time()
    pacer = S.Pacer(INTERVAL)
    diseases = S.load_diseases(sid)
    images = S.load_images(sid)
    additions = {}
    for d in diseases:
        did = d["id"]
        arr = images.get(did) or []
        if len(arr) >= S.MAX_TOTAL:
            continue
        if S.budget_exceeded(t0, MAX_SECONDS):
            sys.stderr.write("budget reached; stopping Servier pass\n")
            break
        names = S.disease_names(d)
        recs = []
        seen = set()
        for q in [S.primary_name(d)] + names[1:2]:
            if len(recs) >= PER_DISEASE:
                break
            for item in api_search(q, pacer):
                if len(recs) >= PER_DISEASE:
                    break
                title = S.clean(item.get("title") or "")
                link = item.get("url") or ""
                if not title or not link:
                    continue
                if not S.relevant(title, names):
                    continue
                if link in seen:
                    continue
                seen.add(link)
                img = page_image(link, pacer)
                if not img:
                    continue
                recs.append({
                    "thumb": img,
                    "page": link,
                    "caption": {"en": S.cut(title, 120)},
                    "credit": "Servier Medical Art",
                    "license": LIC,
                    "licenseUrl": LIC_URL,
                    "source": "servier",
                })
        if recs:
            additions[did] = recs
        print("  %-34s servier drawings %d" % (did, len(recs)), flush=True)
    if additions:
        S.merge_section(sid, "servier", additions, allow_direct=False)
    else:
        print("servier %s: nothing new" % sid, flush=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["fluids"]
    for sid in args:
        fetch_section(sid)


if __name__ == "__main__":
    main()
