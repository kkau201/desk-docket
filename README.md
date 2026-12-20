# Desk Docket

A to-do list styled as a thermal receipt printer. Tasks print onto a paper receipt with a stepper-motor feed sound. Pull the receipt left or right to tear it off, with a paper-rip sound, and pin it to a draggable pinboard that you can decorate with cat stickers and sticky notes. Finished receipts get a rubber stamp and can be archived.

## Screenshots

**To-do list**

![To-do list](screenshots/tasks.png)

**Print receipt: pull left or right to tear it off**

![Print receipt](screenshots/receipt.png)

**Pinboard: receipts, stickers and a note**

![Pinboard](screenshots/pinboard.png)

## Features

- **Tasks:** tags, steps (subtasks), pin and "today" flags, a private flag, double-click or pencil icon to rename, and `/` or Cmd/Ctrl+K to quick-add
- **Print receipts:** choose a scope (today, pinned, active, all or by tag), print with a feed animation and sound, then copy it, print it on paper, save it as a PNG or move it to the pinboard
- **Tear off:** pull the printed receipt left or right (mouse or touch) to pin it; it stays attached to the slot until you do
- **Today's receipt** carries a red ink date stamp; finished receipts get a random cat rubber stamp
- **Pinboard:** drag receipts around (they stay inside the board and the board grows for long ones), tick tasks straight on a pinned receipt, add free-standing cat stickers and handwritten sticky notes, and resize them from a corner handle
- **Archived roll** for receipts you are done with
- **Settings:** manage tags, move the folder tabs to the left or top, sound effects, default print scope and the receipt footer note
- **Backup:** export and import everything as one JSON file
- **Phone widget (optional):** see below
- Plain HTML, CSS and JavaScript: no build step, no dependencies to install
- All data is stored locally in your browser (`localStorage`) and never leaves your machine unless you turn on phone sync

## Usage

Open `index.html` in a browser. Keep the `css/` and `js/` folders next to it. (Tailwind and the fonts load from a CDN, so the first load needs an internet connection.)

**Printing on real paper.** The PAPER COPY button on the Print Receipt screen prints the current receipt on a Bluetooth (BLE) thermal printer using ESC/POS. It needs Chrome or Edge on a computer or Android (Web Bluetooth). The first press lists only devices that look like thermal printers (a known printer name, or a common printer service); if yours is missing, Shift-click PAPER to list every Bluetooth device. The printer you pick is remembered by name, so later visits list only that one. MXW printers (such as the MXW-W5) are driven with their own protocol, other Bluetooth printers with ESC/POS. If prints come out faint or too dark, change `intensity` in the `MXW` settings in `js/printer.js` (93 is the printer's normal, 150 is the current setting). It is set up for 58 mm paper (384 dots, `THERMAL_DOTS` in `js/printer.js`; use 576 for 80 mm). Where Web Bluetooth is not available, the button falls back to the browser's print dialog.

## Project structure

```
index.html        page markup only
css/style.css     all custom styles
js/               plain scripts loaded in order by index.html (they share one global scope)
  images.js         embedded stamp and sticker artwork
  state.js          storage keys, defaults, app state, saveAll()
  utils.js          toast, clipboard, escaping helpers
  audio.js          printer sound effects
  barcode.js        SVG barcode
  tasks.js          to-do list page and task actions
  tabs.js           folder tabs and layout
  receipt.js        building, printing and tearing off receipts, stamps
  png.js            save a receipt as a PNG
  printer.js        Bluetooth thermal printing
  pinboard.js       pinned receipts
  extras.js         pinboard stickers and notes
  archive.js        archived roll
  settings.js       settings page
  sync.js           phone widget sync
  backup.js         export and import
  main.js           event wiring and start-up
worker/           Cloudflare Worker for the optional phone widget
```

The scripts are classic `<script>` tags rather than ES modules on purpose: modules cannot load from `file://`, and this keeps the app working by double-clicking `index.html`. The artwork stays embedded in `js/images.js` as data URLs so saving a receipt as a PNG still works from `file://`.

## Data and privacy

Your tasks, tags, settings, pinboard receipts, stickers, notes and archive live in your browser's `localStorage`, tied to the address you open the file from. Opening it from a different location, browser or profile starts with empty data. Clearing site data erases it.

To back up or move your data, open the Settings tab and use **Export Backup** to download a JSON file, then **Import Backup** to restore it in any browser. Importing replaces your current data. Backup files are git-ignored so they don't get committed.

**Phone widget sync (optional).** Settings can send today's task list to your own Cloudflare Worker (see `worker/README.md`) so a phone widget can show it, and ticks made in the widget come back to the site. Click the lock icon on any task to keep it private: private tasks are never uploaded.
