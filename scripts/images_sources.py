#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Shared helpers for the extra image sources of Batinah (NIH Open-i, Europe PMC,
SMART Servier Medical Art).

Records keep the gallery shape used by the Wikimedia pipeline:
    {"thumb", "page", "caption": {"en": ...}, "credit", "license", "licenseUrl"}
plus "source" and "pmcid" / "fig" / "modality" where known.

Owner decision (26 Dec, 18:40): captions from these sources stay in English exactly
as the source publishes them - no Arabic translation is written.  The app falls back
to the English caption in Arabic mode (imgCaption()).

Merge rule (same as scripts/direct_images.py):
  * direct images first, up to TARGET_DIRECT (10) per disease,
  * related images after them, total capped at MAX_TOTAL (20),
  * a record already present (same key) is never added twice,
  * an image used for one disease is not reused for another one in the same section.
"""
import gzip
import html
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
BASE = os.path.abspath(os.path.join(HERE, ".."))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

UA = "BatinahMedicalApp/1.4 (+https://github.com/htwma0-cmd/batinah; educational medical app)"
TARGET_DIRECT = int(os.environ.get("BATINAH_DIRECT_TARGET", "10"))
MAX_TOTAL = int(os.environ.get("BATINAH_IMG_MAX", "20"))

try:
    import direct_images as D  # noqa: E402  (needs fetch_images + fetch_images_core on the runner)
except Exception as _e:  # noqa: BLE001
    D = None
    sys.stderr.write("warn: direct_images unavailable (%s); text classifier fallback off\n" % _e)


# ------------------------------------------------------------------ text helpers
def clean(s):
    s = re.sub(r"<[^>]+>", " ", str(s or ""))
    s = html.unescape(s)
    s = s.replace("\u00a0", " ").replace("\u2009", " ")
    return re.sub(r"\s+", " ", s).strip()


def cut(s, n):
    s = str(s or "")
    if len(s) <= n:
        return s
    part = s[:n]
    if " " in part:
        part = part[:part.rfind(" ")]
    return part.rstrip(" ,;:.") + "…"


STOP = {"of", "the", "in", "and", "with", "for", "to", "a", "an", "disease", "syndrome",
        "disorder", "chronic", "acute", "diseases", "syndromes"}


def tokens(s):
    return set(t for t in re.findall(r"[a-z0-9]+", (s or "").lower()) if len(t) > 1 and t not in STOP)


def name_variants(en):
    """English name plus its base without a parenthetical and a short acronym in brackets."""
    out = []

    def add(x):
        x = re.sub(r"\s+", " ", x or "").strip()
        if x and x.lower() not in [o.lower() for o in out]:
            out.append(x)

    en = en or ""
    add(en)
    add(re.sub(r"\s*\([^)]*\)\s*", " ", en).strip())
    for m in re.finditer(r"\(([^)]+)\)", en):
        inner = re.sub(r"\s+", " ", m.group(1)).strip()
        if 3 <= len(inner) <= 8 and inner.isupper():
            add(inner)
    for chunk in re.split(r"\s*[—–-]\s*|\s*/\s*|\s*:\s*", en):
        chunk = re.sub(r"\s*\([^)]*\)\s*", " ", chunk).strip()
        if len(chunk) >= 4:
            add(chunk)
    return out


def disease_names(d):
    """All English names/synonyms worth querying for a disease."""
    names = []
    en = (d.get("name_en") or d.get("name") or d.get("id") or "").strip()
    for n in name_variants(en):
        if n.lower() not in [x.lower() for x in names]:
            names.append(n)
    for n in (d.get("aliases") or []):
        if isinstance(n, str) and n.strip() and n.strip().lower() not in [x.lower() for x in names]:
            names.append(n.strip())
    return names


def primary_name(d):
    names = disease_names(d)
    base = re.sub(r"\s*\([^)]*\)\s*", " ", names[0] if names else (d.get("id") or "")).strip()
    return base or (d.get("id") or "")


def relevant(text, names):
    """True when a caption/title names the disease (phrase or all its significant tokens)."""
    tl = (text or "").lower()
    if not tl or not names:
        return False
    tt = tokens(tl)
    for n in names:
        nl = (n or "").lower().strip()
        if len(nl) < 3:
            continue
        if nl in tl:
            return True
        toks = [t for t in re.findall(r"[a-z0-9]+", nl) if len(t) > 2 and t not in STOP]
        if len(toks) >= 2 and all(any(x.startswith(t) for x in tt) for t in toks):
            return True
    return False


# ------------------------------------------------------------------ licences
def license_from_url(url):
    """Map a Creative Commons licence URL to ('CC BY 4.0', canonical URL); None unless CC BY."""
    u = str(url or "").strip().lower().replace("http://", "https://")
    m = re.search(r"creativecommons\.org/(?:licenses|publicdomain)/([a-z\-]+)/(\d(?:\.\d)?)", u)
    if not m:
        if "publicdomain/zero" in u:
            return "CC0", "https://creativecommons.org/publicdomain/zero/1.0/"
        return None, None
    kind, ver = m.group(1), m.group(2)
    if kind == "by":
        return "CC BY %s" % ver, "https://creativecommons.org/licenses/by/%s/" % ver
    return None, None


# ------------------------------------------------------------------ http
class Pacer(object):
    """Global pacing shared by every request of one run (one or two workers)."""

    def __init__(self, interval):
        self.interval = float(interval)
        self._lock = threading.Lock()
        self._last = 0.0

    def wait(self):
        with self._lock:
            now = time.time()
            d = self._last + self.interval - now
            if d > 0:
                time.sleep(d)
                now = time.time()
            self._last = now


def http_get(url, pacer, timeout=45, tries=4, backoff=(6, 20, 60), check=None, headers=None, label=""):
    """GET with pacing, retry and exponential back-off.  Returns bytes or None."""
    hdrs = {"User-Agent": UA, "Accept-Encoding": "gzip", "Accept": "*/*"}
    if headers:
        hdrs.update(headers)
    last = None
    for i in range(tries):
        if pacer is not None:
            pacer.wait()
        try:
            req = urllib.request.Request(url, headers=hdrs)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    try:
                        raw = gzip.decompress(raw)
                    except Exception:  # noqa: BLE001
                        pass
            if check is not None and not check(raw):
                last = "check failed"
                sys.stderr.write("  %s rejected (%s) try %d/%d\n" % (label or url, last, i + 1, tries))
                time.sleep(backoff[min(i, len(backoff) - 1)])
                continue
            return raw
        except urllib.error.HTTPError as e:  # noqa: PERF203
            last = e
            wait = backoff[min(i, len(backoff) - 1)]
            try:
                ra = e.headers.get("Retry-After")
                if ra and str(ra).isdigit():
                    wait = max(wait, min(120.0, float(ra)))
            except Exception:  # noqa: BLE001
                pass
            sys.stderr.write("  HTTP %s on %s, retry in %ss\n" % (e.code, label or url, wait))
            time.sleep(wait)
        except Exception as e:  # noqa: BLE001
            last = e
            wait = backoff[min(i, len(backoff) - 1)]
            sys.stderr.write("  %s on %s, retry in %ss\n" % (type(e).__name__, label or url, wait))
            time.sleep(wait)
    sys.stderr.write("give up on %s: %s\n" % (label or url, last))
    return None


# ------------------------------------------------------------------ section io
def load_diseases(sid):
    p = os.path.join(BASE, "data", sid + ".json")
    with open(p, encoding="utf-8") as f:
        return (json.load(f) or {}).get("diseases") or []


def load_images(sid):
    p = os.path.join(BASE, "data", "images", sid + ".json")
    if not os.path.exists(p):
        return {}
    try:
        with open(p, encoding="utf-8") as f:
            doc = json.load(f)
        return doc if isinstance(doc, dict) else {}
    except Exception as e:  # noqa: BLE001
        sys.stderr.write("warn: cannot read %s (%s)\n" % (p, e))
        return {}


def load_stats(sid):
    p = os.path.join(BASE, "data", "images", sid + ".stats.json")
    if os.path.exists(p):
        try:
            with open(p, encoding="utf-8") as f:
                return json.load(f) or {}
        except Exception:  # noqa: BLE001
            return {}
    return {}


def is_direct(rec):
    if D is not None:
        try:
            return bool(D.is_direct(rec))
        except Exception:  # noqa: BLE001
            pass
    return bool(rec.get("direct")) if isinstance(rec.get("direct"), bool) else False


def key_of(rec):
    page = rec.get("page") or ""
    m = re.search(r"/wiki/(File:.*)$", page)
    if m:
        t = urllib.parse.unquote(m.group(1))
        t = re.sub(r"\.(jpe?g|png|gif|svg|tiff?|webp)$", "", t, flags=re.I)
        return "c:" + re.sub(r"\s+", " ", t.replace("_", " ")).strip().lower()
    thumb = (rec.get("thumb") or "").lower()
    if thumb:
        return "u:" + thumb.split("?", 1)[0]
    return "p:" + page.lower()


def direct_count(arr):
    return sum(1 for r in (arr or []) if is_direct(r))


def merge_section(sid, source, additions, allow_direct=True):
    """Merge new records into data/images/<sid>.json and rewrite stats + audit.

    additions: {disease_id: [record, ...]}
    Returns a summary dict.
    """
    diseases = load_diseases(sid)
    images = load_images(sid)
    stats = load_stats(sid)

    t0 = time.time()
    used = set()
    for did, arr in images.items():
        for r in arr or []:
            used.add(key_of(r))

    per = {}
    before_direct = 0
    after_direct = 0
    below_before = 0
    improved = 0
    still = []
    added_direct_total = 0
    added_related_total = 0
    removed_related_total = 0
    samples_added = []
    src_counts = {}

    for d in diseases:
        did = d["id"]
        arr = list(images.get(did) or [])
        direct = [r for r in arr if is_direct(r)]
        related = [r for r in arr if not is_direct(r)]
        b_direct = len(direct)
        before_direct += b_direct
        added_d = 0
        added_r = 0

        for rec in additions.get(did, []):
            k = key_of(rec)
            if k in used:
                continue
            direct_flag = is_direct(rec) if allow_direct else False
            if direct_flag and len(direct) < TARGET_DIRECT:
                direct.append(rec)
                used.add(k)
                added_d += 1
                if len(samples_added) < 12:
                    samples_added.append({"disease": did, "caption": (rec.get("caption") or {}).get("en", "")[:90],
                                          "source": rec.get("source", source)})
            elif (not direct_flag) and (len(direct) + len(related)) < MAX_TOTAL:
                related.append(rec)
                used.add(k)
                added_r += 1

        if len(direct) > MAX_TOTAL:
            direct = direct[:MAX_TOTAL]
        keep_related = related[:max(0, MAX_TOTAL - len(direct))]
        removed_related_total += max(0, len(related) - len(keep_related))
        new_arr = direct + keep_related
        images[did] = new_arr

        for r in new_arr:
            s = r.get("source") or "wikimedia"
            src_counts[s] = src_counts.get(s, 0) + 1

        a_direct = len(direct)
        after_direct += a_direct
        added_direct_total += added_d
        added_related_total += added_r
        per[did] = {
            "n_before": len(arr),
            "direct_before": b_direct,
            "n_after": len(new_arr),
            "direct_after": a_direct,
            "related_after": len(keep_related),
            "added_direct": added_d,
            "added_related": added_r,
        }
        if b_direct < TARGET_DIRECT:
            below_before += 1
            if a_direct >= TARGET_DIRECT:
                improved += 1
            else:
                still.append(did)

    for did in list(images.keys()):
        if did not in per:
            images[did] = images[did]

    out_dir = os.path.join(BASE, "data", "images")
    os.makedirs(out_dir, exist_ok=True)
    img_path = os.path.join(out_dir, sid + ".json")
    stats_path = os.path.join(out_dir, sid + ".stats.json")
    with open(img_path, "w", encoding="utf-8") as f:
        json.dump(images, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    total_after = sum(len(v) for v in images.values())
    # ---- stats file (keep the old keys, refresh counts and the direct block)
    if not isinstance(stats, dict):
        stats = {}
    stats["section"] = sid
    stats["max"] = MAX_TOTAL
    if not isinstance(stats.get("diseases"), dict):
        stats["diseases"] = {}
    for did, p in per.items():
        st = stats["diseases"].get(did) if isinstance(stats["diseases"].get(did), dict) else {}
        st["n"] = p["n_after"]
        stats["diseases"][did] = st
    stats["total"] = total_after
    stats["with_images"] = sum(1 for v in images.values() if v)
    stats["zero"] = [k for k, v in images.items() if not v]
    stats["sources"] = src_counts
    stats["direct"] = {
        "target": TARGET_DIRECT,
        "diseases_total": len(diseases),
        "diseases_below_target_before": below_before,
        "diseases_improved_to_target": improved,
        "diseases_still_below_target": len(still),
        "images_direct_before": before_direct,
        "images_direct_after": after_direct,
        "images_total": total_after,
        "last_source": source,
        "per_disease": per,
    }
    stats["generated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    stats["elapsed_s"] = round(time.time() - t0, 1)
    with open(stats_path, "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
        f.write("\n")

    # ---- shared audit file
    agg_path = os.path.join(out_dir, "_direct_audit.json")
    agg = {"generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "target_direct": TARGET_DIRECT, "max_total": MAX_TOTAL, "sections": {}}
    if os.path.exists(agg_path):
        try:
            with open(agg_path, encoding="utf-8") as f:
                agg = json.load(f) or agg
            agg["updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        except Exception:  # noqa: BLE001
            pass
    agg.setdefault("sections", {})[sid] = {
        "diseases": len(diseases),
        "images": total_after,
        "direct_before": before_direct,
        "direct_after": after_direct,
        "related_after": total_after - after_direct,
        "below10_before": below_before,
        "improved": improved,
        "still_below": len(still),
        "still_below_ids": still,
        "added_direct": added_direct_total,
        "added_related": added_related_total,
        "removed_related": removed_related_total,
        "per_disease_direct_after": {k: v["direct_after"] for k, v in per.items()},
        "samples_added": samples_added,
        "sources": src_counts,
        "last_source": source,
    }
    with open(agg_path, "w", encoding="utf-8") as f:
        json.dump(agg, f, ensure_ascii=False, indent=1)
        f.write("\n")

    at_before = sum(1 for v in per.values() if v["direct_before"] >= TARGET_DIRECT)
    at_after = sum(1 for v in per.values() if v["direct_after"] >= TARGET_DIRECT)
    summary = {
        "section": sid, "source": source, "images_total": total_after,
        "direct": after_direct, "direct_before": before_direct,
        "added_direct": added_direct_total, "added_related": added_related_total,
        "below10_before": below_before, "below10_after": len(still),
        "at_target": at_after,
        "diseases": len(diseases),
        "sources": src_counts,
    }
    print("%s %s: added %d direct (+%d related) | direct %d -> %d | diseases >=%d direct: %d -> %d/%d | total %d" % (
        source, sid, added_direct_total, added_related_total, before_direct, after_direct,
        TARGET_DIRECT, at_before, at_after,
        len(diseases), total_after), flush=True)
    return summary


def budget_exceeded(t0, max_seconds):
    return max_seconds > 0 and (time.time() - t0) >= max_seconds
