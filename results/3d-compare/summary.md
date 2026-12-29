# 3D compare package (Phase A)

Generated: 2026-12-29T22:52:12.436Z

## Screenshots
- `ref-published-high.png` — published-high
- `ref-published-balanced.png` — published-balanced
- `ref-published-performance.png` — published-performance
- `ref-published-acs-50.png` — published-acs-50
- `ref-hd-high.png` — hd-high
- `compare-published-vs-hd.png` — compare-published-vs-hd
- `viewer-acs.png` — viewer-acs
- `viewer-acs-compare.png` — viewer-acs-compare
- `viewer-acs-390.png` — viewer-acs-390

## Metrics (SwiftShader headless — relative timings, not phone FPS)
```json
{
  "published-high": {
    "avgFrameMs": 0.65,
    "p95FrameMs": 3.2,
    "fps": 1528.4,
    "frames": 40,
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
    "avgFrameMs": 0.81,
    "p95FrameMs": 3.9,
    "fps": 1228.1,
    "frames": 40,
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
    "avgFrameMs": 0.95,
    "p95FrameMs": 4.4,
    "fps": 1054.2,
    "frames": 40,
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
    "avgFrameMs": 0.79,
    "p95FrameMs": 3.2,
    "fps": 1272.7,
    "frames": 40,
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
  "hd-high": {
    "avgFrameMs": 1.6,
    "p95FrameMs": 1.6,
    "fps": 625,
    "frames": 3,
    "info": {
      "calls": 43,
      "triangles": 60097,
      "geometries": 47,
      "textures": 2,
      "programs": 3,
      "quality": "high",
      "fps": 0
    },
    "tris": 61377,
    "parts": 44,
    "ref": {
      "model": "hd",
      "tris": 61377,
      "parts": 44,
      "quality": "high"
    }
  },
  "viewer-acs-high": {
    "avgFrameMs": 0.35,
    "p95FrameMs": 0.7,
    "fps": 2840.9
  }
}
```

## Viewer checks
```json
{
  "compareFrames": [
    {
      "model": "pub",
      "tris": 7550,
      "parts": 25,
      "quality": "high",
      "ready": true
    },
    {
      "model": "hd",
      "tris": 61377,
      "parts": 44,
      "quality": "high",
      "ready": true
    }
  ],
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

