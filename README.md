# Score Order Renamer

A Mac app that renames PDFs in a folder by prepending sequential numbers in score order, with optional letter suffixes for scene changes.

## What it does

- Pick a folder of PDFs
- Drag rows to set score order
- Optionally type a letter suffix (like "a") next to any file for scene-change cues
- Files with a suffix share the number of the file above them
  - Example: `01 Overture`, `01a Scene change`, `02 Opening Number`
- Customize padding (`01` vs `001` vs `1`), starting number, and separator
- Hit Rename. Done.

## Setup (one-time, on your Mac)

1. **Install Node.js** if you don't have it. Download the LTS version from https://nodejs.org and run the installer.

2. **Open Terminal** and navigate to this folder:
   ```
   cd path/to/score-order-renamer
   ```

3. **Install dependencies:**
   ```
   npm install
   ```
   This downloads Electron and the build tools. Takes a couple minutes the first time.

## Run it in dev mode

```
npm start
```

The app window opens. Try it out. Any code changes require you to close the window and run `npm start` again.

## Build the distributable .dmg

```
npm run build
```

When this finishes, look in the `dist/` folder. You will find a file like:

```
Score Order Renamer-1.0.0.dmg
```

Or two of them, one for Intel Macs (`x64`) and one for Apple Silicon (`arm64`).

That `.dmg` is what you upload to your website. The end user downloads it, double-clicks to mount, drags the app to their Applications folder, and runs it.

## Publish on your website (Mac downloads)

After building, upload these files from `dist/`:

- `Score Order Renamer-1.0.0-arm64.dmg` (Apple Silicon Macs)
- `Score Order Renamer-1.0.0.dmg` (Intel Macs)
- `SHA256SUMS.txt` (optional but recommended integrity file)

### Suggested download section on your site

- Download for Apple Silicon (M1/M2/M3): link to `*-arm64.dmg`
- Download for Intel Macs: link to `*.dmg`
- Optional line: "Verify download using SHA-256 checksums"

### Important for "any Mac user" distribution

Unsigned apps show Gatekeeper warnings. To make install friction low for everyone, you should:

1. Join Apple Developer Program.
2. Sign with a `Developer ID Application` certificate.
3. Notarize the app with Apple and staple the notarization ticket.

Until that is set up, users can still run the app with the right-click/Open workaround described below.

## First-launch Gatekeeper warning

Because the app is not notarized by Apple (which requires a $99/year Apple Developer account), your client will see a warning the first time they open it:

> "Score Order Renamer" cannot be opened because the developer cannot be verified.

**Workaround for the user:** right-click the app in Applications and choose **Open** from the context menu. They will get a slightly different dialog with an Open button. Click it. After this one time, the app launches normally on every subsequent run.

If you want to skip this entirely, sign up for the Apple Developer Program, get a Developer ID Application certificate, and add the signing config to `package.json` under `build.mac`. `electron-builder` will handle notarization.

## Project files

- `main.js` — Electron main process. Owns the file system. Picks folders, computes new names, performs renames.
- `preload.js` — Secure bridge that exposes only specific functions to the UI.
- `index.html` — UI structure.
- `styles.css` — Mac-native styling.
- `renderer.js` — UI logic: drag-drop, suffix inputs, preview updates, rename trigger.
- `package.json` — Dependencies and electron-builder config.

## How the rename is safe

The rename is two-phase. Every file is first renamed to a temporary name (like `01 Overture.pdf.__renaming__1234567890`), then in a second pass each temp file is renamed to its final name. This avoids the classic problem where renaming file A to "B" would overwrite an existing file B before B got its own new name.

The app also refuses to run if any target filename collides with an existing file in the folder that isn't part of the rename set.

## Want a custom icon?

Drop a 1024x1024 `.icns` file at `build/icon.icns` before running `npm run build`. (You can convert a PNG using the `iconutil` command on Mac, or a free online converter.)

## Build note (python compatibility)

If your machine has `python3` but not `python`, this project includes a small wrapper at `tools/bin/python` so `npm run build` still works with electron-builder.
