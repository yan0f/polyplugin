# Polyplugin for IINA

## Install the public release

1. Install [IINA](https://iina.io/) on macOS.
2. In IINA, open `Preferences -> Plugins`.
3. Choose `Install from GitHub...`.
4. Paste `yan0f/polyplugin`.
5. Restart IINA and open a video.

IINA also accepts:

- `https://github.com/yan0f/polyplugin`
- `github.com/yan0f/polyplugin`

If GitHub install fails, download the packaged release from:

`https://github.com/yan0f/polyplugin/releases`

## First-time use

- Open a video with embedded subtitles or load an `.srt` file.
- Open the Polyscript sidebar or IINA Settings → Plugins → Polyscript → Settings
  to choose languages and configure sentence mode. Changes apply to open players.
- Use IINA’s visibility switches to enable each selected subtitle track independently.
  Hiding the primary track also hides the plugin’s primary line.
- By default, the enabled IINA secondary track appears whenever playback pauses.
  Enable **Always show enabled IINA secondary subtitles** to see it during playback too.
  The secondary line follows IINA’s secondary delay and position. At position 0
  it appears below the primary line.
- To translate the second line automatically, select a language under
  **Auto-translate when the IINA second track is off**. Choose **Off** to disable it.
  An enabled IINA secondary track takes priority, including gaps between its cues.
- Click a word to pause playback and open its dictionary entry. Click the same
  word again to resume. Selecting another word switches entries while paused.
- With **Hide native subtitles** enabled, the plugin temporarily sets mpv’s
  subtitle scale to zero to prevent duplicate text. It uses the original scale
  for the overlay and restores it when the overlay is switched off.
- Adjust the subtitle font, colors, size and position in IINA Settings → Subtitles.
- Google Translate receives text for translations, readings and dictionary lookups.
  Click the speaker next to a reading in the subtitles or dictionary to send
  the word to Google Translate for pronunciation.

## Local build

Use Node.js 22 or newer, npm, zip and unzip.

```bash
npm ci
npm test
npm run build
```

The build bundles the ES modules from `src/index.js` into one player script
with esbuild. Tests use the same bundler in a separate VM for each player.
The package is written to `build/polyscript-<version>.iinaplgz`. Open it in
IINA to test the plugin. Generated files under `dist/` exist only in the package.

## Source layout

- `src/index.js` starts the player and registers IINA events. `src/global.js`
  is IINA’s separate global entry point.
- `src/player/` handles mpv properties, track selection, visibility, sentence
  mode, menu commands and preferences.
- `src/subtitles/` parses and formats cues, extracts tracks with FFmpeg,
  matches timestamps and updates playback.
- `src/translation/` handles Google requests, batching, line and file
  translation, secondary translations and caches.
- `src/dictionary/` handles word lookup, segmentation, readings and speech.
- `src/overlay/` renders subtitles and dictionary cards and handles interaction.
- `src/settings/` contains the settings and sidebar webview. Its language
  list is shared with the player.

## Releases

For a release, bump the patch version and increment `ghVersion` in
`Info.json`. Keep `ghRepo` set to `yan0f/polyplugin` so IINA checks this
fork for updates.

GitHub Actions runs tests and uploads the package as a workflow artifact
on pull requests and pushes to `main`. On the latest commit of `main`, it
also creates a GitHub Release tagged `v<version>` with the package attached.
Existing releases are skipped. To retry a failed build or publication,
run **Build and release IINA plugin** manually on `main`.

Installation from GitHub requires a published release with an attached
`.iinaplgz` because the repository excludes generated files.
