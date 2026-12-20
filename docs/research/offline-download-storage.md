# Is the Offline Download's storage shared with other local HTML files?

Research for #243, December 2026. The Offline Download (`dist-offline/dnd-battle-tracker.html`) runs from `file://` and autosaves to `localStorage`. The question is whether other local HTML files share that storage.

## Answer

| Browser (default settings) | file:// pages share `localStorage` and IndexedDB? | Differs by directory? |
| --- | --- | --- |
| Chromium (Chrome, Edge) | **Yes.** Every file:// page in a profile shares one storage area. | No. Pages in the same folder and in unrelated folders all see the same data. |
| WebKit (Safari) | **Yes**, the same as Chromium. | No. |
| Firefox | **No.** Each file:// URL has its own storage. | Not applicable: even a page next to it in the same folder can't see it. |

Flags:

- **Chromium** `--allow-file-access-from-files`: storage is shared the same way. It also lets a file:// page `fetch` other local files, which it can't do by default.
- **Firefox** `security.fileuri.strict_origin_policy`: defaults to `true` (separate storage for each file). Set to `false`, every file:// page shares storage and can `fetch` other local files. **Playwright's Firefox profile sets it to `false`**, so a plain Playwright Firefox run doesn't show what real Firefox does.

In every browser, a file's storage survives a browser restart (checked with a persistent profile). Firefox keeps each file's own storage across a restart too, so the Offline Download's autosave works there.

`self.origin` doesn't tell you whether storage is shared. Chromium and WebKit report `"null"` (an opaque origin) and still share storage across all file:// pages.

## What the Offline Download keeps there

From the source, the Offline Download writes these keys to the file:// storage area. It registers no service worker and opens no IndexedDB.

| Key | Written by | Holds |
| --- | --- | --- |
| `battle` | `src/util/localStorage.ts`, `useAutoSave` in `src/state/SaveManager.ts` | The whole Battle, saved on every change |
| `srd:v7:*` | `src/srd/cache.ts` | Cached SRD lookups |
| `theme` | `src/theme/themeSetting.ts` | The theme setting |

`player:<Battle ID>` (Player identities, `src/sharing/playerIdentity.ts`) is written only by the Player app, which the Offline Download doesn't run.

In Chromium and WebKit, any local HTML file the Dungeon Master opens in the same browser profile can read and overwrite all of these. Overwriting `battle` is enough to set off the crashing autosave in #239. Nothing in `src` renders stored text as HTML, so a planted value doesn't run script in the page.

**Confidentiality:** in one case, the autosave can hold more than the Battle's contents. That case meets the project's bar for a required fix. The details were reported to the maintainer privately and are left out here until it's fixed.

## Sources

- WHATWG URL Standard, [origin](https://url.spec.whatwg.org/#concept-url-origin): for `file`, "Unfortunate as it is, this is left as an exercise to the reader. When in doubt, return a new opaque origin." Each browser decides.
- MDN, [Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage): says `file:` behaviour is "undefined and may vary". It also says "In all current browsers, localStorage seems to return a different object for each file: URL". **The local check contradicts that for Chromium and WebKit**, so MDN is out of date there.
- MDN, [Same-origin policy, file origins](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy): modern browsers "usually treat" file origins as opaque. This links to the advisory below.
- Mozilla, [MFSA 2019-21, CVE-2019-11730](https://www.mozilla.org/en-US/security/advisories/mfsa2019-21/), and [Bug 1558299](https://bugzilla.mozilla.org/show_bug.cgi?id=1558299): Firefox 68 started treating each file: URL as a unique origin, behind `security.fileuri.strict_origin_policy` (setting it `false` restores the old behaviour). The fix was for local HTML files reading other files in their directory.
- WebKit, [Bug 20701](https://bugs.webkit.org/show_bug.cgi?id=20701) (2009): "All file URLs inhabit the same origin", and its test found all files share one localStorage namespace. The local check shows this still holds.
- Chromium, [blink-dev: Treat file:// URLs as having unique origin](https://groups.google.com/a/chromium.org/g/blink-dev/c/--KjSROtcMQ) (2015): file:// documents got opaque origins for script access. The thread asks what happens to file:// localStorage and gets no answer. [Issue 40545529](https://issues.chromium.org/issues/40545529) shows localStorage for file pages requested under the single origin `file:///`, which matches the shared storage seen locally.
- Playwright, `node_modules/playwright-core/lib/coreBundle.js`: its Firefox profile sets `"security.fileuri.strict_origin_policy": false`.

## Local check

[`offline-download-storage/check.cjs`](offline-download-storage/check.cjs), Playwright 1.66 (Chromium 1259 build, Firefox, WebKit 27.2) on Windows 11. It runs entirely on local files:

1. `dirA/writer.html` writes `localStorage.battle` and an IndexedDB record.
2. `dirA/other.html` (same folder) and `dirB/deep/reader.html` (unrelated folder) try to read both and to `fetch` `dirA/battle.json`.
3. The same profile is reopened and read again.

| Run | Same folder reads storage | Other folder reads storage | `fetch` a local file | After restart |
| --- | --- | --- | --- | --- |
| Chromium | yes | yes | blocked | shared still |
| Chromium `--allow-file-access-from-files` | yes | yes | allowed | shared still |
| Firefox, strict policy `true` (real default) | no | no | blocked | own file keeps its data |
| Firefox, strict policy `false` (Playwright default) | yes | yes | allowed | shared still |
| WebKit | yes | yes | blocked | shared still |

Caveat: Playwright's WebKit on Windows is WebKit, not Safari. Safari's storage for file:// could differ, for example under the Develop menu's "Disable Local File Restrictions". It wasn't checked on macOS.
