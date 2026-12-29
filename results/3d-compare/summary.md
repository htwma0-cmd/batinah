# 3D compare package (Phase A)

Generated: 2026-12-29T21:39:22.754Z

## Screenshots
- `ref-published-high.png` — published-high
- `ref-published-balanced.png` — published-balanced
- `ref-published-performance.png` — published-performance
- `ref-published-acs-50.png` — published-acs-50
- `compare-published-vs-hd.png` — compare-published-vs-hd
- `viewer-acs.png` — viewer-acs
- `viewer-acs-compare.png` — viewer-acs-compare
- `viewer-acs-390.png` — viewer-acs-390

## Metrics (SwiftShader headless — relative timings, not phone FPS)
```json
{
  "published-high": {
    "avgFrameMs": 1.51,
    "p95FrameMs": 4,
    "fps": 661.6,
    "info": {
      "calls": 24,
      "triangles": 7230,
      "geometries": 28,
      "textures": 2,
      "programs": 3,
      "quality": "high",
      "fps": 0
    },
    "tris": 7550,
    "parts": 25,
    "ref": {
      "model": "pub",
      "tris": 7550,
      "parts": 25,
      "quality": "high"
    }
  },
  "published-balanced": {
    "avgFrameMs": 0.91,
    "p95FrameMs": 2.8,
    "fps": 1093.8,
    "info": {
      "calls": 24,
      "triangles": 7230,
      "geometries": 28,
      "textures": 1,
      "programs": 2,
      "quality": "balanced",
      "fps": 0
    },
    "tris": 7550,
    "parts": 25,
    "ref": {
      "model": "pub",
      "tris": 7550,
      "parts": 25,
      "quality": "balanced"
    }
  },
  "published-performance": {
    "avgFrameMs": 0.74,
    "p95FrameMs": 3.7,
    "fps": 1351.4,
    "info": {
      "calls": 24,
      "triangles": 7230,
      "geometries": 28,
      "textures": 1,
      "programs": 2,
      "quality": "performance",
      "fps": 0
    },
    "tris": 7550,
    "parts": 25,
    "ref": {
      "model": "pub",
      "tris": 7550,
      "parts": 25,
      "quality": "performance"
    }
  },
  "published-acs-50": {
    "avgFrameMs": 1.64,
    "p95FrameMs": 4,
    "fps": 610.8,
    "info": {
      "calls": 25,
      "triangles": 7609,
      "geometries": 29,
      "textures": 2,
      "programs": 4,
      "quality": "high",
      "fps": 0
    },
    "tris": 7550,
    "parts": 25,
    "ref": {
      "model": "pub",
      "tris": 7550,
      "parts": 25,
      "quality": "high"
    }
  },
  "viewer-acs-high": {
    "avgFrameMs": 0.86,
    "p95FrameMs": 2.6,
    "fps": 1157.4
  }
}
```

## Viewer checks
```json
{
  "err_hd-high": "page.screenshot: Timeout 30000ms exceeded.\nCall log:\n  - taking page screenshot\n  - waiting for fonts to load...\n  - fonts loaded\n",
  "viewer": {
    "tris": 7550,
    "parts": 25,
    "quality": "balanced",
    "timeline": {
      "scrollWidth": 367,
      "clientWidth": 367,
      "clipped": false
    },
    "hide": true,
    "alpha": true,
    "imaging": "ok",
    "compareBefore": true
  },
  "compareAfter": {
    "paneBVisible": true,
    "labelB": "Healthy"
  },
  "viewer390": {
    "timelineClipped": false,
    "scrollWidth": 390,
    "clientWidth": 390
  }
}
```

