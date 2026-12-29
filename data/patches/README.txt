# data/patches

Data patches applied by `scripts/apply_data_patches.mjs` (idempotent).

- `chest3d-2026-12-29.json.gz.b64.p1` + `.p2` — gzip+base64 of the chest 3D expansion patch: 40 new diseases, 123 stages (chest 20/60 -> 60/60). The script joins the parts, gunzips and merges into `batinah3d/animations/chest.json`.
- `mcq4-2026-12-29.json.gz.b64.p1` + `.p2` — 80 fourth MCQs (bilingual) for the 80 diseases that had 3; **not uploaded yet** (pending transfer). Once present the same script appends them and a re-run of the `data-patch` workflow applies them.

Run locally: `node scripts/apply_data_patches.mjs` then `node scripts/validate_3d.mjs`.
