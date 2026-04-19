# Registration Helper

Never miss a seat again.

Queue up all your sections beforehand, hit one button the moment advising opens,
and walk away with exactly the schedule you planned.

## How it works

1. Pick your desired sections and note down each **Section ID** (e.g. `CSE110-01`).
2. Paste the IDs into the popup — one per line.
3. Open the Connect / advising portal's registration page.
4. When the advising window opens, click **Start Registration**. The extension
   finds each row on the page matching your IDs and clicks its add button.

## Install (Chrome / Edge / Brave)

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Pin the extension so the icon is visible.

## Usage

1. Log into your portal and open the registration page.
2. Click the extension icon.
3. Paste your target section IDs in the **Target Section IDs** box.
4. (Optional) Open **Advanced selectors** if the defaults don't match your portal:
   - **Row selector** — CSS selector that matches each section row.
   - **Add-button selector** — selector (inside a row) for the add/register button.
   - **Final confirm button** — optional page-level confirm / submit selector.
   - **Delay** — milliseconds between clicks (defaults to 150 ms).
5. Hit **Save** to remember your queue, or **Start Registration** to run now.

## Tips

- Section IDs are matched case-insensitively and ignore whitespace, so
  `CSE 110-01`, `cse110-01`, and `CSE110-01` all match the same row.
- If a row isn't detected, inspect the page (right-click → Inspect) and paste a
  more specific row/add selector into the advanced section.
- Keep the delay low (100–200 ms) for speed, raise it if the portal throttles
  rapid clicks.

## Files

- `manifest.json` — Manifest V3 configuration.
- `popup.html` / `popup.css` / `popup.js` — the queue UI.
- `content.js` — runs on the registration page and clicks the right buttons.
- `background.js` — installs default config on first run.
