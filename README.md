# จดหวาน (Jod Wan)

A scrapbook-on-a-desk journal app. Single scrapbook page as the visual
centerpiece, a clickable Tin Box beside it holding decorations, background
kept fully separate from the page content.

## Local dev

```bash
pnpm install
pnpm dev
```

## File structure

Flat — everything under `src/` directly, no nested folders (this avoids the
"files went missing on upload" problem with drag-and-drop uploads to GitHub).

```
src/
  main.tsx           entry point
  App.tsx            the desk scene — pages/placedItems state, layout, wiring
  types.ts           shared types (Page, PlacedItem, TinAsset, ...)
  index.css          global styles + fonts
  ScrapbookPage.tsx   a single page: drawing canvas, item drag/rotate/resize,
                      edge drop-zones for moving items to another page
  TinBox.tsx          the tin box object — click to open/close, tray with
                      stickers/notes/music/decorate tabs
  CalendarWidget.tsx  calendar (Buddhist Era years)
  ColorWheel.tsx      color picker wheel
  DrawToolbar.tsx     brush/color toolbar for draw mode
  NowPlayingCard.tsx  the music card embedded on a page
  PagePattern.tsx     page paper texture (lined/dotted/grid/kraft/watercolor/blank)
  PaywallModal.tsx    shown when the daily free-page quota is used up
```

## Data model

```
pages = [{ id, pageColor, pageStyle, drawing?, dateKey? }]
placedItems = [{ id, type, pageId, x, y, width, height, rotation, content, ... }]
```

`x`/`y` on a placed item are **fractions (0–1) of the page's own box**, not
raw pixels — that's what keeps sticker positions correct whether the page
renders large (desktop) or small (mobile), instead of pixel positions
computed for one screen size clipping on another.

An item's `pageId` is the only thing that decides which page it's on.
Switching pages, closing/opening the Tin Box, or resizing the window never
touches this data, so nothing resets or gets lost.

## Deploy on Vercel

1. Push this whole folder to a GitHub repo (`git add . && git commit && git push`
   — avoid drag-and-drop web uploads, they can silently drop nested files)
2. [vercel.com](https://vercel.com) → Add New → Project → pick the repo
3. Vercel auto-detects the Vite project — just click Deploy
4. Every push to `main` redeploys automatically

### If the build fails

Check the log for "resolve ไม่เจอ" / "not found" errors — that means a file
didn't make it into the push. Compare the repo's file list against the
structure above.
