/* What the app waits for before a document can be read:  node test/opening.mjs   (see page.mjs for what it needs)
 *
 * Until 27 December 2026 a document waited for 3 MB of diagram library that few documents use (and for the virus scanner to read it
 * through, up to sixteen seconds in a copy it had not seen), for the browser's storage, asked for the colours, for the list of every
 * file in the folders, and for half a second besides. It waits for none of them now. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { API, check, docs, done, headers, open, ROOT, sleep } from './page.mjs';

const put = (name, text) => { const f = join(docs, name); writeFileSync(f, text); return f; };
const plain = put('plain.md', '# Plain\n\nSome **bold** words.\n');
const drawn = put('drawn.md', '# Drawn\n\nOne diagram.\n\n```mermaid\nflowchart LR\n  A[Here] --> B[There]\n```\n');
const three = put('three.md', '# Three\n\nThree diagrams.\n\n' + '```mermaid\nflowchart LR\n  A[Here now] --> B[There then]\n```\n\n'.repeat(3));
const own = { 'Sec-Fetch-Site': 'same-origin', Origin: API, 'Content-Type': 'application/json' };
const keep = async (theme, ...files) => {
  const tabs = files.map((path) => ({ path, hash: null, groupId: null }));
  const r = await fetch(API + '/api/state', { method: 'PUT', headers: own, body: JSON.stringify({ tabs, activePath: files.at(-1) ?? null, stars: [], history: [], sessions: [], groups: [], prefs: { theme } }) });
  if (r.status !== 204) throw new Error('not kept: ' + r.status);
};
/** In the page, before its own scripts: every question to localStorage is written down, one address is held until it is let go, and the
 * diagram library too if asked. The engine of the tests starts with a file of its own, which would stand in front: it is left out. */
const watch = (route, library) => {
  window.__asked = [];
  for (const k of ['getItem', 'setItem', 'removeItem']) { const real = Storage.prototype[k]; Storage.prototype[k] = function (...a) { window.__asked.push(k + ' ' + a[0]); return real.apply(this, a); }; }
  const real = window.fetch, own = async (...a) => { const c = await (await real(...a)).json(); delete c.initialFile; return new Response(JSON.stringify(c)); };
  window.fetch = (u, ...r) => {
    const at = String(u).split('?')[0];
    if (at === '/api/config') return own(u, ...r);
    return at === route ? new Promise((ok) => { window.__free = () => ok(real(u, ...r)); }) : real(u, ...r);
  };
  const put = Node.prototype.appendChild;
  if (library) Node.prototype.appendChild = function (n) { if (n.tagName === 'SCRIPT' && n.src.endsWith('/lib/mermaid.min.js')) { window.__free = () => put.call(this, n); return n; } return put.call(this, n); };
};
const library = () => performance.getEntriesByType('resource').some((r) => r.name.endsWith('/lib/mermaid.min.js'));
const shown = (words) => document.querySelector('#content')?.textContent.includes(words) && !document.querySelector('#splash:not(.gone)');

console.log('the colours');
for (const theme of ['light', 'auto']) {
  await keep(theme, plain);
  const html = await (await fetch(API + '/', { headers: own })).text();
  check(html.includes(`<body data-pref="${theme}">`), 'the engine writes the kept theme into the page: ' + theme);
}
await keep('"><script>1</script>', plain);
check((await (await fetch(API + '/', { headers: own })).text()).includes('<body data-pref="auto">'), 'a theme that is no name is left out');
check(readFileSync(join(ROOT, 'public', 'index.html'), 'utf8').split('<body>').length === 2, 'and the page it writes into has one plain <body>');

console.log('\na document without a diagram');
await keep('light', plain);
let page = await open('/', watch, '/api/tree');
check(await page.until(shown, 8000, 'Some bold words'), 'it can be read while the list of files is still being made');
check(await page.run(() => document.body.dataset.theme) === 'light', 'in the theme that was kept');
check(!(await page.run(library)), 'the diagram library is not asked for');
check((await page.run(() => window.__asked)).join() === '', 'the browser is asked for nothing it stores', (await page.run(() => window.__asked)).join());
const rows = () => document.querySelectorAll('#tree .row').length;
check(await page.run(rows) === 0, 'the list is not there yet');
await page.run(() => window.__free());
check(await page.until(rows, 8000), 'it comes when it is ready', (await page.run(rows)) + ' rows');
check(await page.until(() => document.querySelector('#tree .row.active')?.dataset.path.endsWith('plain.md'), 3000), 'with the open document marked in it');
check(page.errors.length === 0, 'and nothing went wrong', page.errors.join(' | '));
await page.close(); await sleep(700); // what it saves as it closes comes before what the next one is given

console.log('\na document with one');
await headers('/lib/mermaid.min.js'); // a copy just made is read through by the virus scanner before it may be opened: that is got over with first
await keep('light', plain, drawn);
page = await open('/', watch);
check(await page.until(() => document.querySelector('#content .mermaid svg'), 15000), 'its diagram is drawn');
check(await page.run(() => { const m = document.querySelector('#content .mermaid'); return !m.classList.contains('coming') && getComputedStyle(m).visibility === 'visible'; }), 'and seen');
check(await page.run(library), 'by the library, asked for now');
const words = () => page.run(() => document.body.innerText.match(/(\d+)\s+words/)?.[1]);
const first = await words();
await page.run((p) => window.__externalOpen(p), three);
await page.until(() => document.querySelectorAll('#content .mermaid svg').length === 3, 10000);
check(first === '3' && (await words()) === '3', "a diagram's own code is not counted as words, the first time or later", first + ' and ' + (await words()));
await page.close(); await sleep(700); // what it saves as it closes comes before what the next one is given

console.log('\nleft before its diagram is drawn');
await keep('light', plain, drawn);
page = await open('/', watch, '', true);
check(await page.until(() => typeof window.__free === 'function' && document.querySelector('#content .mermaid.coming')), "a diagram's own words are not shown while it is waited for");
const to = (name) => { const t = [...document.querySelectorAll('.tab')].find((x) => x.textContent.includes(name)); t?.click(); return !!t; };
check(await page.run(to, 'plain') && await page.until(shown, 5000, 'Some bold words'), 'another tab is gone to');
await page.run(() => window.__free());
await page.until(() => window.mermaid, 10000);
await sleep(300);
check(await page.run(to, 'drawn') && await page.until(() => document.querySelector('#content .mermaid svg'), 8000), 'and on the way back the diagram is there');
check(await page.run(() => { const m = document.querySelector('#content .mermaid'); return !!m && !m.classList.contains('coming') && getComputedStyle(m).visibility === 'visible'; }), 'and seen');
check(page.errors.length === 0, 'and nothing went wrong', page.errors.join(' | '));
await page.close(); await sleep(700); // what it saves as it closes comes before what the next one is given
await done();
