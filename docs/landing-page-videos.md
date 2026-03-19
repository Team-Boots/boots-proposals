# Landing Page Videos — How to Add or Change

## Overview

Videos on the landing page are served from **Vercel Blob Storage**, not from the `public/` directory. This is because `.vercelignore` excludes `*.mp4` files, so anything in `public/videos/` will NOT deploy to Vercel (returns 404).

---

## What You Need

- **Loom** (or screen recorder of choice) to record the demo
- **ffmpeg** installed (`brew install ffmpeg`)
- **Vercel Blob Storage** access (Vercel dashboard → Storage → Blob)
- The `optimize-videos.sh` script in the project root

---

## Files Involved

| File | Purpose |
|------|---------|
| `app/(public)/page.tsx` | Landing page — contains the `<video>` elements |
| `optimize-videos.sh` | Compresses raw recordings to web-ready MP4 |
| `.vercelignore` | Blocks `*.mp4` from deploying (do NOT remove this) |
| `.gitignore` | Blocks `*.mp4` from git (do NOT remove this) |

---

## Steps (In Order)

### 1. Record the video

- Use Loom, QuickTime, or any screen recorder
- Export as MP4
- Save to `~/Movies/` (or anywhere accessible)

### 2. Compress the video

Run the optimization script from the project root:

```bash
./optimize-videos.sh ~/Movies/your-recording.mp4 output-name
```

This outputs to `public/videos/output-name.mp4` with these settings:
- Scaled to 1280px wide (720p)
- H.264 codec, CRF 28
- Audio stripped (landing page videos autoplay muted)
- `movflags +faststart` for progressive loading

**Target size:** Under 5MB per video. The script warns if over 5MB.

**If the video is too large:** Trim it shorter before compressing. Open in QuickTime → Cmd+T → drag handles → Cmd+S.

### 3. Upload to Vercel Blob Storage

1. Go to [Vercel Dashboard](https://vercel.com) → your project → **Storage** → **Blob**
2. Navigate to the `proposal-landing-page-docs/` folder (or create it)
3. Click **Upload** and select your compressed MP4 from `public/videos/`
4. Copy the resulting URL — it will look like:
   ```
   https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/your-video.mp4
   ```

### 4. Update the landing page

Open `app/(public)/page.tsx` and find the `<video>` element you want to update.

There are currently **two** video spots:

**Hero video** (proposal demo — "Watch your notes turn into proposals"):
```tsx
<source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/hero-demo.mp4" type="video/mp4" />
```

**Onboarding video** (below the Magic Onboarding 1-2-3 steps):
```tsx
<source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo.mp4" type="video/mp4" />
```

Replace the `src` URL with your new Blob Storage URL.

### 5. Deploy

```bash
git checkout -b fix/update-landing-video
git add app/\(public\)/page.tsx
git commit -m "fix: update landing page video URL"
git push -u origin fix/update-landing-video
gh pr create --title "Update landing page video" --body "Swapped video URL to new recording"
```

Merge the PR → Vercel auto-deploys → videos play on production.

---

## Video Element Requirements

All landing page videos must have these attributes for autoplay to work:

```tsx
<video
  autoPlay
  muted        // REQUIRED — browsers block autoplay without this
  loop
  playsInline  // REQUIRED — prevents fullscreen on mobile
  className="..."
>
  <source src="https://..." type="video/mp4" />
</video>
```

---

## Do NOT

- Put videos in `public/` and reference them as `/videos/foo.mp4` — they won't deploy
- Remove `*.mp4` from `.vercelignore` — large binaries bloat the deployment
- Remove `*.mp4` from `.gitignore` — large binaries bloat the repo
- Remove the `muted` attribute — autoplay will break in all browsers
- Replace the "Watch your system settings come to life" interactive demo (DemoOrchestrator + SalesChat) — that section is NOT a video, it's a live component

---

## Current Blob Storage URLs (March 2026)

| Video | URL |
|-------|-----|
| Hero (proposal demo) | `https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/hero-demo.mp4` |
| Onboarding demo | `https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo.mp4` |
