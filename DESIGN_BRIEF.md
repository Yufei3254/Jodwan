# Design Brief: Jod Wan (จดหวาน) — Digital Scrapbook / Bullet Journal

## 1. Project Overview
A single-page web app for a cute digital scrapbook/bullet journal. Users log in and decorate a daily journal page with stickers, text, post-it notes, freehand drawing, and a per-page song. A calendar is linked to journal pages, and the revenue model is one-time purchases to unlock extra pages/themes/stamps.

**Target audience**: Thai teens/students who love cute aesthetics and art as a hobby, using both mobile and desktop.
**Mood/tone**: Warm, hand-crafted, tactile paper feel — like a real physical notebook, not a flat minimal digital app. Elements should feel slightly imperfect/organic, not rigidly aligned.

---

## 2. Color System — Color Wheel (not preset themes)
Users pick the page background color freely via a **color wheel picker**, not a limited set of preset themes.

**Must design in Figma**:
- Component: Color Wheel Picker (hue ring + saturation/brightness square or slider)
- Real-time preview of how the chosen color looks applied to the page (paper texture + spine + shadow should auto-adjust tone, not just a flat color swap)
- A small swatch strip below the wheel showing the last 5–6 recently used colors
- Suggested starting presets as quick-select shortcuts within the wheel UI (not the only option): warm peach, soft lavender, sage, dusty sky blue

**Text/UI**: Primary ink/text color should auto-calculate contrast based on background brightness, so text stays readable at any chosen color.

---

## 3. Typography

**Primary UI font (buttons, menus, labels)**: Mitr (Google Fonts, Thai-supported, rounded and readable, OFL license — free for commercial use)

**Handwriting fonts for post-its/page text** — all OFL-licensed, free for commercial use, Thai-supported:

| Font | Feel | Best for |
|---|---|---|
| Sriracha | Thick marker-pen, playful | Fun/casual post-its |
| Charmonman | Sweet, curvy, slanted script | Personal/love notes |
| Charm | Thin elegant script | Headers/quotes |
| Itim | Round, bold, easy to read | Kid-like/cheerful |
| Mali | Semi-formal, warm | General journaling |
| Caveat (English only) | Slanted casual script | English/mixed text |

**Must design in Figma**: A font picker (dropdown or carousel) that shows a live preview ("Hello Aa" / "สวัสดี Aa") rendered in each actual font, not just the font name as plain text.

**User font upload**: Separate section labeled "Upload my own font," visually tagged with a small "Personal" badge (usable only in the uploader's own journal, never shared publicly).

---

## 4. Core Layout — Two-Page Book Spread

Based on the blank notebook reference image the user provided: two white/cream facing pages joined by a visible vertical spine/fold line in the center, with a soft shadow along the fold.

**Breakpoints**:
- Desktop (≥760px): left sidebar (logo + calendar + color wheel) + centered two-page spread + an inline tool drawer that expands below the book
- Mobile (<760px): top bar (logo + button to open calendar as a bottom sheet) + full-width book spread + a persistent 4-icon bottom tab bar (Stickers / Post-it / Text / Music) that opens a bottom sheet drawer over the content

**Suggested Figma frame sizes**: Desktop 1440×900, Mobile 375×812 (iPhone), and 768×1024 (tablet portrait) — tablet support is required for this project.

---

## 5. Page Elements — Two Separate Handle Types Required

Every element (sticker, post-it, text, stamp) must show, when selected:
1. **Resize handle** — small circular handle at the bottom-right corner; drag to scale proportionally
2. **Rotate handle** — small circular handle above the element, connected by a thin line; drag to rotate around the element's center
3. **Delete button (×)** — top-right corner of the selection box

**States to design**: unselected (no handles visible) / selected (dashed selection outline + both handles + delete button) / dragging (slightly deeper shadow to feel "lifted" off the page)

---

## 6. "Now Playing" Music Card (based on the AirPods widget reference images provided)

Replace the old simple music icon with an iOS-style Now Playing card:

**Landscape layout**:
- Dark card background (tinted toward the current page's theme color, not pure black)
- Track/page title top-left
- AirPlay/output icon top-right (can double as the orientation-flip button)
- Progress bar with elapsed/remaining time labels on either end below it
- Three center controls: previous / play-pause / next
- Volume slider at the bottom, with small/large speaker icons on each end

**Portrait layout** (per the second reference image):
- Square cover-art frame at the top (auto-pull thumbnail from the YouTube link)
- Same control set as landscape, stacked more narrowly below

**Orientation toggle**: A small button on the card lets the user flip between portrait ↔ landscape (the card itself can be dragged/resized/positioned like any other page element).

**Music source**: YouTube link only (system extracts video ID + thumbnail; no full video is shown).

---

## 7. Tool Drawer / Bottom Sheet — 3 Tabs

1. **Stickers** — grid of default stickers + upload-your-own button (daily upload limit) + a separate stamp zone (max 3 stamps, replace/delete per slot, with an edit-slot button)
2. **Post-it** — color swatches + handwriting font picker (see section 3)
3. **Music** — YouTube link input field + add button

**Behavior**:
- Desktop: drawer slides up inline below the book spread (pushes content down, no overlay)
- Mobile: bottom sheet slides up over the content, with a drag handle bar at the top that can be swiped down to dismiss (not just tapped closed)

---

## 8. Freehand Drawing Tool — reserve space, full UI not finalized yet
- Brush selector (ballpoint pen / brush / marker / pencil) shown as icon + stroke preview
- Stroke color + thickness controls
- Undo/clear buttons

---

## 9. Calendar
- Month grid view, 7 columns, using Buddhist Era (พ.ศ.) year display
- Days with an existing journal page show a small dot under the number
- Selected day is highlighted using the current accent color from the color wheel
- Tapping an empty day checks quota (1 free page/day) → creating a second page for the same day triggers a small paywall modal ("Unlock an extra page — ฿xx one-time")

---

## 10. Design Principles to Follow
- Avoid a flat "generic digital app" feel — lean into paper texture, cast shadows, and natural slight tilts on elements rather than perfect grid alignment
- Rounded, soft buttons/icons, no sharp corners
- Micro-interactions: elements lift/shift subtly while being dragged; drawers use spring easing, not linear
- Maintain readable contrast at all times, even when the user picks a dark background via the color wheel

---

## 11. Reference Images Provided by User
1. A blank two-page open notebook spread on a black background, clean white/cream paper with a visible center fold and subtle paper texture.
2. An AirPods-style Now Playing widget (landscape): dark gray background, device name top-left, AirPlay icon top-right, progress bar, prev/pause/next controls, volume slider.
3. The same Now Playing widget reimagined in portrait orientation: white cover-art frame on top, controls packed below, whole card shaped like a rounded phone silhouette.