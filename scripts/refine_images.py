#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image audit + refill (v8).

For a section:
  1. reads data/images/<section>.json
  2. drops every image whose title/caption is not directly about the disease
     (see scripts/images_quality.py): epidemiology maps and charts, trial and
     treatment flow-charts, awareness/campaign photos, event/portrait photos,
     historical paintings, buildings/places, astronomy, animals, drug
     chemistry, products, icons.
  3. for each disease below BATINAH_IMG_MAX (default 20) searches Wikimedia
     Commons again (same free-licence and relevance engine as
     fetch_images_core.py, plus the new quality gate) and appends replacements.
  4. writes data/images/<section>.json and <section>.stats.json (adds an
     "audit" block: before, removed, added, after, per-disease numbers).

Usage (from the repository root):
    python3 scripts/refine_images.py chest
    python3 scripts/refine_images.py chest git oncology neuro rheum
    BATINAH_IMG_AUDIT_ONLY=1 python3 scripts/refine_images.py heart   # prune only
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import time
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import fetch_images  # noqa: E402  (merges rules_extra.json into the core tables)
import fetch_images_core as core  # noqa: E402
import images_quality as Q  # noqa: E402

AUDIT_ONLY = os.environ.get("BATINAH_IMG_AUDIT_ONLY", "") not in ("", "0", "false", "no")


def rec_title_key(rec):
    page = rec.get("page") or ""
    m = re.search(r"/wiki/(File:.*)$", page)
    if m:
        return core.title_key(unquote(m.group(1)))
    return (rec.get("thumb") or "").lower()


def neg_rx_for(sid, did):
    pat = (core.NEG_RULES.get(sid) or {}).get(did)
    if not pat:
        return None
    try:
        return re.compile(pat, re.I)
    except re.error:
        return None


def refine_section(sid):
    base = os.path.abspath(os.path.join(HERE, ".."))
    doc = json.load(open(os.path.join(base, "data", sid + ".json"), encoding="utf-8"))
    diseases = doc.get("diseases") or []
    img_path = os.path.join(base, "data", "images", sid + ".json")
    stats_path = os.path.join(base, "data", "images", sid + ".stats.json")
    old = {}
    if os.path.exists(img_path):
        try:
            old = json.load(open(img_path, encoding="utf-8"))
        except Exception as e:  # noqa: BLE001
            sys.stderr.write("could not read %s: %s\n" % (img_path, e))
            old = {}
    old_stats = {}
    if os.path.exists(stats_path):
        try:
            old_stats = json.load(open(stats_path, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            old_stats = {}

    t0 = time.time()
    kept = {}
    used = set()
    removed_total = 0
    before_total = 0
    per = {}
    reasons = {}
    for d in diseases:
        did = d["id"]
        arr = old.get(did) or []
        before_total += len(arr)
        nrx = neg_rx_for(sid, did)
        keep = []
        for r in arr:
            ok, why = Q.judge(r, extra_neg=nrx)
            if ok:
                keep.append(r)
                used.add(rec_title_key(r))
            else:
                removed_total += 1
                reasons[why] = reasons.get(why, 0) + 1
        kept[did] = keep
        per[did] = {"before": len(arr), "removed": len(arr) - len(keep), "added": 0}

    added_total = 0
    if not AUDIT_ONLY:
        terms_by_id = {d["id"]: core.disease_terms(d, sid) for d in diseases}
        need = [d for d in diseases if len(kept.get(d["id"], [])) < core.MAX_PER_DISEASE]

        def work(d):
            try:
                return d["id"], core.gather_for_disease(d, sid, terms_by_id), None
            except Exception as e:  # noqa: BLE001
                sys.stderr.write("disease %s failed: %s: %s\n" % (d.get("id"), type(e).__name__, e))
                return d["id"], [], "%s: %s" % (type(e).__name__, e)

        results = {}
        if need:
            with cf.ThreadPoolExecutor(max_workers=core.WORKERS) as ex:
                for did, cand_list, err in ex.map(work, need):
                    results[did] = (cand_list, err)

        for d in need:
            did = d["id"]
            ar_name = d.get("name") or did
            cand_list, err = results.get(did, ([], "missing"))
            nrx = neg_rx_for(sid, did)
            added = 0
            for key, sc, _idx, info in cand_list:
                if len(kept[did]) >= core.MAX_PER_DISEASE:
                    break
                if key in used:
                    continue
                rec = core.build_record(info, ar_name)
                if not rec:
                    continue
                ok, why = Q.judge(rec, extra_neg=nrx)
                if not ok:
                    continue
                kept[did].append(rec)
                used.add(key)
                added += 1
            per[did]["added"] = added
            added_total += added

    out = {d["id"]: kept.get(d["id"], []) for d in diseases}
    for did in old:
        if did not in out:
            out[did] = kept.get(did, [])
    for did in kept:
        if did not in out:
            out[did] = kept[did]

    os.makedirs(os.path.dirname(img_path), exist_ok=True)
    with open(img_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    lic_hist = {}
    total = 0
    for arr in out.values():
        total += len(arr)
        for r in arr:
            lic_hist[r.get("license", "")] = lic_hist.get(r.get("license", ""), 0) + 1

    stats = dict(old_stats) if old_stats else {}
    stats["section"] = sid
    stats["max"] = core.MAX_PER_DISEASE
    stats["workers"] = core.WORKERS
    st_dis = {}
    for d in diseases:
        did = d["id"]
        st = {
            "n": len(out.get(did, [])),
            "samples": [((r.get("caption") or {}).get("en") or "")[:80] for r in out.get(did, [])[:4]],
            "removed": per.get(did, {}).get("removed", 0),
            "added": per.get(did, {}).get("added", 0),
            "before": per.get(did, {}).get("before", 0),
        }
        st_dis[did] = st
    stats["diseases"] = st_dis
    stats["total"] = total
    stats["with_images"] = sum(1 for v in out.values() if v)
    stats["zero"] = [k for k, v in out.items() if not v]
    stats["licenses"] = lic_hist
    stats["elapsed_s"] = round(time.time() - t0, 1)
    stats["generated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    stats["audit"] = {
        "before": before_total,
        "removed": removed_total,
        "added": added_total,
        "after": total,
        "reasons": reasons,
    }
    with open(stats_path, "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
        f.write("\n")

    print("refine %s: before %d, removed %d, added %d, after %d (%.1fs)" % (
        sid, before_total, removed_total, added_total, total, stats["elapsed_s"]), flush=True)
    print("  reasons:", reasons, flush=True)


def main():
    fetch_images.merge_rules()
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["chest"]
    for sid in args:
        refine_section(sid)


if __name__ == "__main__":
    main()
