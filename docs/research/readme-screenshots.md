# Sourcing README screenshots

Research for [#183](https://github.com/partialinfinity/dnd-battle-tracker/issues/183), part of map [#180](https://github.com/partialinfinity/dnd-battle-tracker/issues/180). The question: where do the README's screenshots come from, and how do they stay current?

## Answer in brief

- **Point the README at the visual-test reference images with relative paths, not copies.** GitHub resolves relative image paths in a README against the branch being viewed and recommends them over absolute links, which "may not work in clones of your repository". So a fork shows its own images and no URL needs to name the owner. The images are remade by `update-screenshots.yml` in the same PR that changes the UI, so they stay current. A copy in `docs/images/` would need a second step to keep it fresh, and nothing would check that step.
- **Use `<picture>` with `prefers-color-scheme` for the light and dark pairs**, plus an `<img>` fallback (the light image) and alt text. This is GitHub's documented method. The older `#gh-dark-mode-only` / `#gh-light-mode-only` URL fragments were announced in 2021, but the current docs no longer mention them.
- **Some existing scenes work as they are, and some don't.** The desktop scenes are 1280 px wide at 1x and get scaled down to fit the README column. The phone scenes are 412 px wide at 1x and look soft on high-DPI screens. Two phone scenes have a magenta mask over the Battle ID. Where a scene doesn't suit, add a README-specific scene to `test/visual.spec.ts` (for example at `deviceScaleFactor: 2`, clipped, with no mask), so the same workflow keeps it fresh and it also serves as a regression test.
- **Animation is practical only as a committed GIF or APNG.** Playwright records only WebM (VP9). GitHub plays video in a README only when the video was uploaded to GitHub through the web editor, which can't be automated and isn't stored in the repo. A frame sequence from `page.screenshot()`, encoded to GIF or APNG with ffmpeg (installed with apt on the runner), renders as an ordinary `<img>`, works inside `<picture>`, and can be remade by the workflow.
- **Size limits don't constrain this.** GitHub warns at 50 MiB per file, blocks at 100 MiB, and truncates a README beyond 500 KiB of text. The current PNGs are 51-121 KB each.

## Local facts

### What the visual spec produces

`test/visual.spec.ts` writes 32 reference images: **16 scenes**, each in light and dark. The map's note says 21 scenes, but the directory holds 16 per theme. Images are stored at `test/__screenshots__/visual.spec.ts/{name}-{theme}.png` (`snapshotPathTemplate` in `playwright.config.ts`).

| Scene | Size (px) | Light / dark (KB) | Project |
|---|---|---|---|
| round-0 | 1280x1120 | 109 / 108 | chromium (Desktop Chrome) |
| mid-round | 1280x1240 | 105 / 104 | chromium |
| spell-details | 1280x1046 | 121 / 119 | chromium |
| recharge-prompt | 1280x1102 | 104 / 103 | chromium |
| legendary | 1280x1142 | 116 / 115 | chromium |
| share-popover | 1280x926 | 112 / 110 | chromium |
| dialog | 1280x926 | 106 / 95 | chromium |
| about | 1280x720 (viewport) | 103 / 89 | chromium |
| shortcuts | 1280x720 (viewport) | 112 / 99 | chromium |
| offline-download | 1280x926 | 82 / 81 | chromium |
| phone-spell-details | 412x1270 | 77 / 74 | phone (Pixel 7) |
| phone-recharge-prompt | 412x1353 | 85 / 83 | phone |
| phone-legendary | 412x1430 | 87 / 87 | phone |
| phone-add-creature | 412x1234 | 66 / 64 | phone |
| player-live-phone | 412x839 | 52 / 51 | phone |
| player-suspended-phone | 412x839 | 62 / 61 | phone |

How they are made (from `test/visual.spec.ts` and `playwright.config.ts`):

- Every scene except About and Shortcuts is a `fullPage` screenshot, so its height is the page's height. Each scene loads a fixed battle and emulates `colorScheme` and `reducedMotion: 'reduce'`, with animations disabled and the caret hidden.
- `toHaveScreenshot` defaults to `scale: "css"` ([Playwright PageAssertions](https://playwright.dev/docs/api/class-pageassertions)), so the images are one image pixel per CSS pixel, even for the Pixel 7 project, whose device scale factor is above 1. That is why the phone scenes are 412 px wide.
- `.info--version` (the build time) is always masked. The Player Session scenes also mask `.player-toolbar--session` (the Battle ID). The mask colour defaults to pink `#FF00FF` (same source), and it shows as a bright magenta bar in the toolbar of `player-live-phone-*` and `player-suspended-phone-*`. The desktop full-page scenes stop at the footer's Shortcuts and About links, and no magenta shows in `mid-round-light.png`.
- The desktop scenes open with about 130 px of empty background above the title.
- `update-screenshots.yml` is run by hand (`workflow_dispatch`) on a non-`main` branch. It runs on `ubuntu-latest`, builds the app and the Offline Download, runs `npx playwright test test/visual.spec.ts --update-snapshots=changed` with `UPDATE_SCREENSHOTS=1`, and commits `test/__screenshots__` to the branch. Only images that fail the 1% comparison, or that don't exist yet, are remade. A new scene's image is created on its first run, and in CI a scene with no image fails, so a README scene can't be added and then forgotten.

### Fitness for a README

- **Desktop scenes (1280 px wide).** GitHub's Markdown CSS limits images to the width of the content column. On a wide window the column on the repo home page is narrower than 1280 px. This was observed, not documented: GitHub publishes no README width. So these images show at roughly two-thirds size, and their 12-13 px UI text becomes about 8-9 px and blurry, especially on high-DPI screens, because the source is 1x. `mid-round` and `round-0` still read as a whole-app overview. Detail scenes (spell details, recharge prompt, Legendary) would read better cropped to the part they show.
- **Phone scenes (412 px wide).** These show at their natural width, so they aren't scaled down, but they are 1x, so they look soft on phones and Retina screens. Most are 1234-1430 px tall, which is a lot of README height. Several can sit side by side in one row, as `<img>` tags with a `width` attribute (allowed, see below).
- **Player Session scenes.** These have the magenta mask. That is fine for a test but looks like a defect in a showcase.
- **Theme pairs.** Every scene already has a light and a dark image made from the same state, which is exactly what `<picture>` needs.

## GitHub rendering

### Light and dark pairs

GitHub's documented method is the HTML `<picture>` element with the `prefers-color-scheme` media feature ([Quickstart for writing on GitHub, "Adding an image to suit your visitors"](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github); [Basic writing and formatting syntax, "The Picture element"](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#the-picture-element): "The `<picture>` HTML element is supported."):

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/mid-round-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="test/__screenshots__/visual.spec.ts/mid-round-light.png">
  <img alt="A battle mid-round: Goblin #1's turn, with its spell slots" src="test/__screenshots__/visual.spec.ts/mid-round-light.png">
</picture>
```

- The quickstart says the `<img>` `src` is shown "in case neither of the other images can be matched, for example if the visitor is using a browser that does not support the `prefers-color-scheme` feature." Its alt text is what screen readers read.
- The media query follows the GitHub theme the viewer chose: the feature was announced as choosing images "for light or dark themes in Markdown" ([changelog, 2022-05-19 beta](https://github.blog/changelog/2022-05-19-specify-theme-context-for-images-in-markdown-beta/); [GA 2022-08-15](https://github.blog/changelog/2022-08-15-specify-theme-context-for-images-in-markdown-ga)).
- The URL fragments `#gh-dark-mode-only` and `#gh-light-mode-only` were the first version of this feature ([changelog, 2021-11-24](https://github.blog/changelog/2021-11-24-specify-theme-context-for-images-in-markdown/)). The current docs don't mention them and teach only `<picture>`. No official deprecation notice was found, but nothing new should be built on them. A renderer that doesn't know the fragments shows both images one after the other, whereas a renderer that ignores `<picture>` still shows only the single `<img>` fallback.
- GitHub's public sanitizer reference ([html-pipeline `sanitization_filter.rb`](https://github.com/gjtorikian/html-pipeline/blob/main/lib/html_pipeline/sanitization_filter.rb)) allows `picture` and `source` with `srcset`, `media` and `width`/`height` as global attributes, and `img` with `src`, `alt` and `loading`. It does not allow `video`. `class` and `style` are stripped, so layout comes from `width`, `align` and tables only.
- **GitHub Mobile:** no GitHub documentation says whether the apps honour `<picture>`/`prefers-color-scheme` in a README. Under standard HTML behaviour, a renderer that ignores `<source>` shows the `<img>` fallback, so the worst case is the light image in dark mode. Not verified on a device.

### Relative paths, forks, and freshness

- [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes): a relative link is "relative to the current file", and "GitHub will automatically transform your relative link or image path based on whatever branch you're currently on". The page also warns: "Absolute links may not work in clones of your repository."
- So `src="test/__screenshots__/visual.spec.ts/mid-round-light.png"` works on `main`, on any branch, in a PR's rich diff of the README, and in every fork, without naming `partialinfinity`. This fits the forkability goal of #180. An absolute `raw.githubusercontent.com/partialinfinity/...` URL would show the upstream images in a fork and would be one more hardcoded owner.
- The docs show relative paths for `<img>`/Markdown images. A relative path inside `<source srcset>` is commonly used on GitHub, but the docs don't spell it out. Check it in the README PR's preview before merging.
- **Direct versus copies.** Pointing straight at the test images means the README changes in the same PR as the UI, through the workflow the repo already runs. A copy in `docs/images/` would need either a manual copy step or a workflow change, and nothing would fail if it went stale. The costs of pointing directly: renaming or deleting a visual scene silently breaks a README image, and the README depends on the test's crop and masks. Two rules cover both: README-only scenes get names that say so (for example `readme-*`), and the README rule decided elsewhere in #180 includes "a scene the README shows is never renamed without updating the README".

## Animated captures

### What Playwright makes

- Video recording (`use.video` or `recordVideo`) writes **WebM only**. In Playwright 1.66's source (`playwright-core/lib/coreBundle.js`), the recorder throws `File must have .webm extension` and encodes with `-c:v libvpx-vp9` through Playwright's bundled ffmpeg. The default is 25 fps, and the default size is "the viewport scaled down to fit into 800x800" ([Videos](https://playwright.dev/docs/videos); [Browser.newContext `recordVideo`](https://playwright.dev/docs/api/class-browser#browser-new-context)). Videos are written when the context closes.
- Playwright can't write GIF, APNG or WebP. Two routes give one:
  1. Record WebM, then convert with a full ffmpeg (`ffmpeg -i in.webm -vf "fps=12,scale=800:-1,split[a][b];[a]palettegen[p];[b][p]paletteuse" out.gif`, or `-f apng`).
  2. Better for this repo: call `page.screenshot()` at each step of a scripted interaction (for example Next turn, Next turn, roll a Recharge), with `animations: 'disabled'`, and join the frames into a GIF/APNG with ffmpeg. The frames are deterministic like the existing scenes, need no video timing, and could also be compared as screenshots.
- ffmpeg is **not** preinstalled on the `ubuntu-latest` (24.04) runner ([runner-images Ubuntu2404-Readme](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)), and Playwright's bundled ffmpeg is a minimal WebM-only build. A workflow step would need `sudo apt-get install -y ffmpeg`, or an npm encoder (for example a GIF or APNG encoder) run from a script.

### What GitHub renders

- **GIF and APNG committed to the repo** render as ordinary images: GitHub lists PNG, GIF, JPEG and SVG as supported image types ([Working with non-code files](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files); [Attaching files](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)). An APNG is a `.png` that browsers animate. Both work inside `<picture>`, so animations can have light and dark variants too.
- **WebP** is not in GitHub's list of supported types (same pages). Avoid it.
- **Video** (`.mp4`, `.mov`, `.webm`, with H.264 recommended "for greatest compatibility", [Attaching files](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)) can be used "on repository Markdown files such as READMEs" ([changelog, 2021-05-13](https://github.blog/changelog/2021-05-13-video-uploads-now-generally-available)). But it plays only when it was uploaded to GitHub through the editor: a GitHub staff member wrote "if you don't upload the video to GitHub directly, it won't be playable in GitHub", and a video committed to the repo shows only as a link ([community discussion #27652](https://github.com/orgs/community/discussions/27652), May 2024). The same thread reports that a README video shows only as a URL in the Android app. Uploads are limited to 10 MB on free plans. Uploaded videos live outside the repo, so a workflow can't remake them and a fork can't regenerate its own. This rules out video for a README that is kept current automatically.

## Size limits and caveats

- Repo files: Git warns above 50 MiB, GitHub blocks above 100 MiB, browser uploads are capped at 25 MiB, and repositories are best kept under 1 GB ([About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)). Uploaded attachments: 10 MB for images and GIFs ([Attaching files](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)).
- A README is truncated beyond 500 KiB of text ([About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)). Images don't count toward this.
- Practical size: the current PNGs total about 3 MB, and every remake adds a new copy to Git history. A GIF of a few turns at 800 px is typically a few hundred KB to a few MB. Keep animations short (a handful of frames) and few, because each remake also adds to history.
- SVG "don't currently support inline scripting or animation" ([Working with non-code files](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files)). This is not relevant to screenshots.

## Open points for the showcase ticket

- Which scenes the showcase uses as they are (likely `mid-round`, `round-0`, `share-popover`, a couple of phone scenes), and which need README-specific variants (2x, cropped to the feature, no magenta mask: for example a Player Session scene with a fixed, Suspended Battle ID like `share-popover`'s, so no mask is needed).
- Whether README-specific variants live in `test/visual.spec.ts` (kept current and compared by the existing workflow) or in a separate generator spec. A separate spec would need its own step in `update-screenshots.yml` and would not be checked by CI.
- Whether turn order or recharge rolls get an animation (frame sequence to GIF/APNG plus an ffmpeg install step), or a row of still frames, which needs no new tooling.
