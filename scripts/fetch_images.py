#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image pipeline v7 — Wikimedia Commons (entry point).

v7 adds the extra rule pack in scripts/rules_extra.json, merged into the v6
tables at start-up (see merge_rules):
  * neg: exclusion patterns for neuro (delirium: cafe / film / band ...,
    alzheimer, cerebral-palsy, status-epilepticus), emergency (drowning),
    fluids (scorpion-sting, lead-poisoning) and rheum (sjogren-syndrome,
    takayasu-arteritis)
  * extra_terms: search synonyms for emergency, fluids, heart and cases

The pipeline itself (v6) lives in scripts/fetch_images_core.py.
Usage (from the repository root):
    python3 scripts/fetch_images.py heart
    python3 scripts/fetch_images.py chest git renal endocrine
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import fetch_images_core as core

RULES_PATH = os.path.join(HERE, "rules_extra.json")


def merge_rules(path=RULES_PATH):
    """Merge the v7 rule pack into core.NEG_RULES and core.EXTRA_TERMS."""
    if not os.path.exists(path):
        sys.stderr.write("rules pack missing: %s\n" % path)
        return {"neg": 0, "terms": 0}
    with open(path, encoding="utf-8") as f:
        pack = json.load(f)
    neg_n = 0
    for sid, rules in (pack.get("neg") or {}).items():
        dst = core.NEG_RULES.setdefault(sid, {})
        for did, rx in rules.items():
            rx = (rx or "").strip()
            if not rx:
                continue
            old = (dst.get(did) or "").strip()
            if not old:
                dst[did] = rx
            elif rx not in old:
                dst[did] = "(%s)|(%s)" % (old, rx)
            neg_n += 1
    term_n = 0
    for sid, diseases in (pack.get("extra_terms") or {}).items():
        dst = core.EXTRA_TERMS.setdefault(sid, {})
        for did, terms in diseases.items():
            cur = dst.setdefault(did, [])
            seen = set(t.lower() for t in cur)
            for t in terms:
                t = (t or "").strip()
                if t and t.lower() not in seen:
                    cur.append(t)
                    seen.add(t.lower())
                    term_n += 1
    return {"neg": neg_n, "terms": term_n}


def main():
    merged = merge_rules()
    sys.stderr.write("v7 rules merged: %d neg, %d terms\n" % (merged["neg"], merged["terms"]))
    core.main()


if __name__ == "__main__":
    main()
