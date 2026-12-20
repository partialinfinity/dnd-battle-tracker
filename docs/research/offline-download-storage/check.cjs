// Research #243: do file:// pages share localStorage / IndexedDB?
// Run: node check.cjs   (resolves Playwright from the repo)
const { createRequire } = require('module');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const req = createRequire('C:/src/dnd-battle-tracker/package.json');
const { chromium, firefox, webkit } = req('@playwright/test');

const root = path.join(__dirname, 'files');
const page = (title) => `<!DOCTYPE html><html><head><title>${title}</title></head><body>${title}</body></html>`;
const files = {
  writer: path.join(root, 'dirA', 'writer.html'),
  sameDir: path.join(root, 'dirA', 'other.html'),
  otherDir: path.join(root, 'dirB', 'deep', 'reader.html'),
  json: path.join(root, 'dirA', 'battle.json'),
};
for (const f of Object.values(files)) fs.mkdirSync(path.dirname(f), { recursive: true });
fs.writeFileSync(files.writer, page('writer'));
fs.writeFileSync(files.sameDir, page('sameDir'));
fs.writeFileSync(files.otherDir, page('otherDir'));
fs.writeFileSync(files.json, '{"battleSecret":"x"}');
const url = (f) => pathToFileURL(f).href;

async function write(p) {
  return p.evaluate(async () => {
    const out = { origin: self.origin, locationOrigin: location.origin };
    try { localStorage.setItem('battle', 'from-writer'); out.ls = 'ok'; } catch (e) { out.ls = String(e); }
    try {
      await new Promise((res, rej) => {
        const r = indexedDB.open('probe', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('s');
        r.onsuccess = () => {
          const tx = r.result.transaction('s', 'readwrite');
          tx.objectStore('s').put('from-writer', 'k');
          tx.oncomplete = () => { r.result.close(); res(); };
          tx.onerror = () => rej(tx.error);
        };
        r.onerror = () => rej(r.error);
      });
      out.idb = 'ok';
    } catch (e) { out.idb = String(e); }
    out.sw = 'serviceWorker' in navigator;
    return out;
  });
}

async function read(p, jsonUrl) {
  return p.evaluate(async (jsonUrl) => {
    const out = { origin: self.origin };
    try { out.ls = localStorage.getItem('battle'); } catch (e) { out.ls = String(e); }
    try {
      out.idb = await new Promise((res) => {
        const r = indexedDB.open('probe', 1);
        r.onupgradeneeded = () => { r.transaction.abort(); res(null); };
        r.onsuccess = () => {
          try {
            const g = r.result.transaction('s').objectStore('s').get('k');
            g.onsuccess = () => { r.result.close(); res(g.result ?? null); };
            g.onerror = () => res('get-error');
          } catch (e) { res('no-store'); }
        };
        r.onerror = () => res(null);
      });
    } catch (e) { out.idb = String(e); }
    try { out.fetchJson = (await (await fetch(jsonUrl)).text()).slice(0, 30); } catch (e) { out.fetchJson = 'blocked: ' + e.message; }
    return out;
  }, jsonUrl);
}

async function run(name, type, opts = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), `r243-${name}-`));
  const ctx = await type.launchPersistentContext(profile, { headless: true, ...opts });
  const result = {};
  try {
    const p = await ctx.newPage();
    await p.goto(url(files.writer));
    result.writer = await write(p);
    for (const k of ['sameDir', 'otherDir']) {
      const q = await ctx.newPage();
      await q.goto(url(files[k]));
      result[k] = await read(q, url(files.json));
      await q.close();
    }
  } finally {
    await ctx.close();
  }
  // Reopen the same profile: does the file:// storage persist across restarts?
  const ctx2 = await type.launchPersistentContext(profile, { headless: true, ...opts });
  try {
    const q = await ctx2.newPage();
    await q.goto(url(files.otherDir));
    result.afterRestart = await read(q, url(files.json));
  } finally {
    await ctx2.close();
  }
  return result;
}

(async () => {
  const runs = [
    ['chromium', chromium, {}],
    ['chromium-allow-file-access', chromium, { args: ['--allow-file-access-from-files'] }],
    ['firefox-playwright-default', firefox, {}],
    // Playwright's Firefox profile sets this pref false; real Firefox defaults to true.
    ['firefox-strict-origin-on (real default)', firefox, { firefoxUserPrefs: { 'security.fileuri.strict_origin_policy': true } }],
    ['firefox-strict-origin-off', firefox, { firefoxUserPrefs: { 'security.fileuri.strict_origin_policy': false } }],
    ['webkit', webkit, {}],
  ];
  for (const [name, type, opts] of runs) {
    try {
      console.log(name, JSON.stringify(await run(name, type, opts), null, 1));
    } catch (e) {
      console.log(name, 'ERROR', e.message);
    }
  }
})();
