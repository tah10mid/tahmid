# Registration Helper

Never miss a seat again.

Queue up all your sections beforehand, hit one button the moment advising opens,
and walk away with exactly the schedule you planned.

## How it works

1. The extension pulls the public course catalog
   (`https://connect-cdn.itzmrz.xyz/backups/spring2026.json` by default) and
   indexes every section by course code, section name, and numeric `sectionId`.
2. You type a course code in the search box, pick the section — it's added as a
   chip in your queue.
3. When the advising window opens on the portal, you click **Start Registration**
   and the content script finds each queued row (matching first by `sectionId`,
   then by course code + section) and clicks its add button.

## Install (Chrome / Edge / Brave)

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Pin the extension.

## Usage

1. Log into your Connect / advising portal and open the registration page.
2. Click the extension icon.
3. Wait for the catalog to load (the status line shows e.g.
   `Loaded 2412 sections`).
4. Search for a course (e.g. `CSE110`) and pick a section from the dropdown —
   the chip will appear in **Queued sections**.
5. Repeat for every course. Click a chip to remove it.
6. When advising opens, click **Start Registration**.

### Manual entry

If the catalog can't load, expand **Manual entry** and paste one per line:

- a numeric `sectionId` (e.g. `103742`), or
- a code like `CSE110-01`.

### Advanced selectors

Open the panel only if the default heuristics miss rows:

- **Catalog URL** — override the default backup URL (any term you want).
- **Row selector** — CSS selector matching each section row.
- **Add-button selector** — selector (inside a row) for the add/register button.
- **Final confirm button** — optional page-level confirm selector.
- **Delay** — ms between clicks (default 150).

## Tips

- Catalog is cached for 12 hours. Hit **Reload** to force-refetch.
- Row matching tries `sectionId` first (via `data-*` attributes or element IDs
  containing the numeric id), so it works even when the portal re-orders rows.
- If the portal throttles clicks, raise the delay to 300–500 ms.

## Files

- `manifest.json` — Manifest V3.
- `popup.html` / `popup.css` / `popup.js` — catalog search + queue UI.
- `content.js` — clicks the right buttons on the registration page.
- `background.js` — seeds default config on install.
