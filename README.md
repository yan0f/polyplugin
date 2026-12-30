# Polyplugin for IINA

## Install the public release

1. Install [IINA](https://iina.io/) on macOS.
2. In IINA, open `Preferences -> Plugins`.
3. Choose `Install from GitHub...`.
4. Paste `yan0f/polyplugin`.
5. Restart IINA, open a video, and switch to the `Polyscript` sidebar tab.

IINA also accepts:

- `https://github.com/yan0f/polyplugin`
- `github.com/yan0f/polyplugin`

If GitHub install fails, download the packaged release from:

`https://github.com/yan0f/polyplugin/releases`

## First-time use

- Open a video with embedded subtitles or load an `.srt` file.
- Turn on the Polyscript sidebar tab if it is hidden.
- Pick your target language and enable the subtitle overlay.
- Basic Google-powered subtitle translation works without account sign-in.
- Use sign-in or free trial when you want synced account features or custom AI targets.

## Local build

Use Node.js 22 or newer, npm, zip and unzip.

```bash
npm ci
npm test
npm run build
```

Edit the runtime in `src/index.js` and `src/global.js` and the sidebar in
`src/sidebar/`. The build bundles React in production mode and creates
`build/polyscript-<version>.iinaplgz`. Open the package in IINA to test it.
The runtime paths under `dist/` exist inside the package only.

The Apple Silicon helper in `vendor/PolyscriptTTSHelper` is a prebuilt
dependency from the upstream plugin. This repository does not include
its source code.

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
