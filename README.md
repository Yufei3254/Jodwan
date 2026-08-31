# จดหวาน (Jod Wan) — Scrapbook Desk

A scrapbook-on-a-desk journal app. Single scrapbook page as the visual
centerpiece, a clickable Tin Box beside it holding decorations, background
kept fully separate from the page content — rebuilt to match
`Jod_Wan_Scrapbook_Spec_for_Claude.docx` directly.

This is a fresh rebuild, not a patch of the previous codebase (the one from
`Jodwan_scrapbook_N.zip`). The old project's extra features — post-its,
freehand drawing, the Now Playing music card, the calendar, the color wheel,
the paywall — are **not** included here, since the new brief only calls for
the desk / book / Tin Box / drag-and-drop experience. None of that old code
was deleted anywhere; it simply isn't part of this deliverable. Happy to
re-integrate any of it on top of this once the core experience is approved.

## Local dev

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Verified: `npm install && npm run build` completes clean (no TypeScript
errors, no CSS warnings) — output in `dist/`.

## File structure

Flat — everything under `src/` directly (same convention as before, avoids
files silently going missing on drag-and-drop GitHub uploads).

```
src/
  main.tsx           entry point
  App.tsx            the desk scene — pages/placedItems state, all pointer-based
                      drag & drop logic (new-from-tin, move, rotate, resize),
                      page navigation
  types.ts           shared types (Page, PlacedItem, TinAsset)
  assets.ts          the fixed list of decorations available in the Tin Box
  StickerVisual.tsx  renders one asset's visual (washi tape / button / emoji / polaroid)
  ScrapbookPage.tsx  a single page: items, selection outline + handles, edge drop-zones
  TinBox.tsx         the tin box object — click the box itself to open/close, tray of
                      draggable stickers inside
  index.css          Tailwind entry + font import
  desk.css           all the decorative desk/book/tin/sticker styling
```

## Data model

```
pages       = [{ id, tint }]
placedItems = [{ id, assetId, pageId, x, y, rotation, scale, z }]
```

`x` / `y` on a placed item are **percentages (0–100) of the page's own box**,
not raw pixels — position stays correct whether the page renders large
(desktop) or small (mobile).

An item's `pageId` is the only thing that decides which page it's on.
Switching pages, opening/closing the Tin Box, or resizing the window never
touches this data, so nothing resets or gets lost. Adding a page (`+` next to
the page indicator) works generically off the `pages` array — no hard-coded
page count anywhere.

## What matches the brief, specifically

- **Layout**: desk background is a separate global layer behind everything;
  book is the visual centerpiece; Tin Box sits beside it as an object on the
  desk, not a sidebar or toolbar.
- **Tin Box**: no separate Open/Close button — clicking the box itself
  toggles it (`TinBox.tsx`, `onClick` on `.jw-tin-closed-face`). Clicking a
  sticker inside never closes the box, because each sticker's `pointerdown`
  calls `stopPropagation()` before it reaches the box's click handler.
- **Drag & drop**: implemented with plain pointer events (no DnD library) in
  `App.tsx`. Dragging a sticker out of the tin and dropping it on the page
  places it there; clicking a sticker without dragging places it on the
  current page immediately. Placed items can be dragged to reposition; drag
  a placed item to the left/right edge of the book (highlighted drop-zone
  while dragging) to move it to the previous/next page. Positions are always
  clamped inside the page bounds.
- **Selection**: dashed outline + a delete (×), rotate, and resize handle —
  matching the "two separate handle types + delete" requirement — shown only
  when an item is selected, not a permanent editor chrome around every item.
- **Responsive**: under 640px the desk switches to a column layout — book on
  top, Tin Box below it, both scaled down — via a single media query in
  `desk.css`, no separate mobile component.

## Deploy on Vercel

1. Push this whole folder to a GitHub repo (`git add . && git commit && git push`
   — avoid drag-and-drop web uploads, they can silently drop nested files)
2. [vercel.com](https://vercel.com) → Add New → Project → pick the repo
3. Vercel auto-detects the Vite project — click Deploy
4. Every push to `main` redeploys automatically
