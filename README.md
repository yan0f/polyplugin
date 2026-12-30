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
- Click a word to pause playback. While its dictionary entry is open, the
  current text from IINA’s secondary subtitle track temporarily replaces the
  plugin’s second line. Click the same word again to resume playback.
  Selecting another word switches entries while playback stays paused.
- IINA’s secondary delay applies independently to the selected secondary track
  and to a separate original subtitle file. A translation of the primary cue
  stays synchronized with that cue. The dictionary uses IINA’s secondary
  position when set, or places the line under the primary text at position 0.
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

Edit the runtime in `src/index.js` and `src/global.js` and the settings page in
`src/settings/`. Both use `src/settings/languages.js`. The build creates
`build/polyscript-<version>.iinaplgz`. Open the package in IINA to test it.
The runtime paths under `dist/` exist inside the package only.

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
