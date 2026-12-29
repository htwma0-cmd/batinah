# 3D compare package (Phase A)

Generated: 2026-12-29T21:33:03.879Z

## Screenshots
- `ref-published-high.png` — ref-published-high

## Metrics (SwiftShader headless — relative timings, not phone FPS)
```json
{
  "published-high": {
    "avgFrameMs": 0.9,
    "p95FrameMs": 3.4,
    "fps": 1115.6,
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
  }
}
```

## Viewer checks
```json
{
  "refError": "page.goto: Timeout 30000ms exceeded.\nCall log:\n  - navigating to \"http://127.0.0.1:36831/batinah3d/scene-ref.html?q=balanced&model=pub\", waiting until \"load\"\n",
  "viewerError": "page.waitForFunction: Timeout 45000ms exceeded.",
  "viewer390Error": "page.waitForFunction: Timeout 45000ms exceeded."
}
```

