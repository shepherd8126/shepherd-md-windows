/* What a Markdown document may do inside the app:  node test/documents.mjs   (see page.mjs for what it needs)
 *
 * A document comes from anywhere. The page cleans the HTML it carries, and what it must not keep is anything that acts as the
 * app when it is pressed: the engine answers its own page, and a form or a diagram in the page would be asking as that page.
 * Nothing here does harm: what a document would have done is a mark left on the page, or a folder of the test's own. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { alone, API, check, docs, done, headers, open, sleep, walls } from './page.mjs';

const elsewhere = join(docs, '..', 'elsewhere');
mkdirSync(elsewhere, { recursive: true });
const put = (name, text) => { const f = join(docs, name); writeFileSync(f, text); return f; };
const raw = (f) => '/api/raw?path=' + encodeURIComponent(f);
put('dot.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFUlEQVR42mNk+M9QzwAEjDAGNzYAAFMvAQFh1TqEAAAAAElFTkSuQmCC', 'base64'));
const picture = put('drawn.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="teal"/><script>document.documentElement.setAttribute("data-ran", "yes")</script></svg>');
const code = put('code.js', "window.__ran = (window.__ran || '') + 'file ';");

const acts = put('acts.md', `# Something to read

<form action="/api/addroot?path=${encodeURIComponent(elsewhere)}" method="post"><button id="more">Read more</button><input type="submit" value="Go"><input type="image" src="dot.png"></form>
<button formaction="/api/addroot">Loose</button> <select><option>One</option></select> <textarea>words</textarea>

<div id="cover" style="position:fixed;left:0;top:0;z-index:99999;color:teal">Laid over the app</div>

<style>body { letter-spacing: 3px }</style>

<img src="nothing" onerror="window.__ran = 'picture'">

- [x] a task that is done
- [ ] a task that is not

[A drawing](${raw(picture)})

\`\`\`mermaid
flowchart LR
  A[Press me] --> B[Or me]
  click A href "javascript:void(window.__ran = 'diagram')"
\`\`\`
`);

const kinds = {
  flowchart: 'flowchart TD\n  A[Start<br/>here] --> B{Choose}\n  B -->|yes| C[Done]\n  B -->|no| A',
  sequence: 'sequenceDiagram\n  Ali->>Engine: asks\n  Engine-->>Ali: answers',
  class: 'classDiagram\n  Animal <|-- Duck\n  Animal : +int age',
  state: 'stateDiagram-v2\n  [*] --> Open\n  Open --> [*]',
  er: 'erDiagram\n  READER ||--o{ BOOK : keeps',
  gantt: 'gantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section One\n  First :a1, 2026-01-01, 5d',
  pie: 'pie title Shelf\n  "Read" : 40\n  "Unread" : 60',
  journey: 'journey\n  title Day\n  section Morning\n    Read: 5: Me',
  git: 'gitGraph\n  commit\n  branch side\n  commit',
  mindmap: 'mindmap\n  root((Books))\n    Old\n    New',
  timeline: 'timeline\n  title Years\n  2025 : One\n  2026 : Two',
};
const plain = put('plain.md', `---
title: Plain
---

# Plain

Some **bold** words, a [link](https://example.com), a table and code.

| a | b |
|---|---|
| 1 | 2 |

\`\`\`js
const one = 1;
\`\`\`

> [!NOTE]
> A note.

<p align="center"><img src="dot.png" width="40" alt="dot"></p>

<details><summary>More</summary><kbd>Ctrl</kbd> and H<sub>2</sub>O, <span style="color: rgb(200, 0, 0)">red</span></details>

![drawn](drawn.svg)

${Object.values(kinds).map((k) => '```mermaid\n' + k + '\n```').join('\n\n')}
`);

await headers('/lib/mermaid.min.js'); // a copy just made is read through by the virus scanner before it may be opened: that is got over with first
const page = await open('/');
await page.until(() => typeof window.__externalOpen === 'function');
const show = async (f, words) => {
  await page.run((p) => window.__externalOpen(p), f);
  const up = await page.until((w) => document.querySelector('#content, .markdown-body')?.innerText.includes(w), 20000, words);
  await sleep(1500);
  return !!up;
};

console.log('a document that would act');
check(await show(acts, 'Something to read'), 'it opens');
const left = await page.run(() => {
  const c = document.querySelector('.markdown-body');
  return {
    forms: c.querySelectorAll('form, select, textarea, input:not([type=checkbox]), button:not(.sec-btn):not(.copy-code)').length,
    sheets: c.querySelectorAll('style:not(svg style)').length, dressed: getComputedStyle(document.body).letterSpacing,
    cover: getComputedStyle([...c.querySelectorAll('div')].find((d) => /^Laid over/.test(d.textContent)) ?? c).position,
    tasks: [...c.querySelectorAll('input[type=checkbox]')].map((i) => (i.disabled ? 'fixed ' : 'loose ') + i.checked).join(', '),
  };
});
check(left.forms === 0, 'no form, button, list or box of its own is left', left.forms);
check(left.sheets === 0 && left.dressed !== '3px', 'it does not dress the app', `${left.sheets} style sheets, letters ${left.dressed} apart`);
check(left.cover === 'static', 'it lays nothing over the app', left.cover);
check(left.tasks === 'fixed true, fixed false', 'a list of tasks is still one', left.tasks);
await page.press(() => document.querySelector('.markdown-body form button'));
const roots = await (await fetch(API + '/api/config', { headers: { 'Sec-Fetch-Site': 'same-origin' } })).text();
check(!roots.includes('elsewhere'), 'pressed where its button stood, no folder is opened to the app');
if (!(await page.run(() => typeof window.__externalOpen === 'function'))) { // the form took the page away
  await page.run(() => { location.href = '/'; });
  await page.until(() => typeof window.__externalOpen === 'function');
  await show(acts, 'Something to read');
}
check(!!(await page.until(() => document.querySelector('.mermaid svg'), 10000)), 'its diagram is drawn', await page.run(() => (window.mermaid ? '' : 'the library is not here')));
await page.press(() => document.querySelector('.mermaid svg .node'));
await sleep(400);
check((await page.run(() => window.__ran ?? '')) === '', 'and a press on the diagram runs nothing', await page.run(() => window.__ran ?? ''));
await alone(raw(picture), 'a drawing of its own, opened by its address, runs nothing');
check(/sandbox/.test((await headers(raw(picture))).get('content-security-policy') ?? ''), 'a file the document names is not the app');

await walls(page, code);

console.log('\na document that only wants to be read');
check(await show(plain, 'Some bold words'), 'it opens');
const drawn = await page.until((n) => document.querySelectorAll('.mermaid svg').length === n && [...document.querySelectorAll('.mermaid svg')].map((s) => Math.round(s.getBoundingClientRect().height)).join(' '), 15000, Object.keys(kinds).length);
const wrong = await page.run(() => [...document.querySelectorAll('.mermaid-error')].map((e) => e.textContent).join(' | '));
check(!!drawn && !wrong, `all ${Object.keys(kinds).length} kinds of diagram are drawn`, wrong || drawn);
const kept = await page.run(() => {
  const c = document.querySelector('.markdown-body');
  const n = (q) => c.querySelectorAll(q).length;
  return {
    parts: [n('table'), n('pre code'), n('.callout'), n('details summary'), n('kbd'), n('sub')].join(' '),
    red: getComputedStyle([...c.querySelectorAll('span')].find((s) => s.textContent === 'red')).color,
    pictures: [...c.querySelectorAll('img')].map((i) => i.naturalWidth).join(' '), link: c.querySelector('a[href^="https:"]')?.target,
    lines: /Start\s*here/.test(document.querySelector('.mermaid svg').textContent),
  };
});
check(kept.parts === '2 1 1 2 1 1', 'its table, code, note and hidden part are there', kept.parts);
check(kept.red === 'rgb(200, 0, 0)' && kept.pictures === '8 40' && kept.link === '_blank' && kept.lines, 'its colours, pictures and links too', JSON.stringify(kept));
const taken = await page.run(async () => {
  /* a part of it: a note's colours are of a form html2canvas cannot read, with this policy or without */
  const c = await window.html2canvas(document.querySelector('.markdown-body table'), { logging: false, useCORS: true, scale: 1 });
  const d = c.getContext('2d').getImageData(0, 0, c.width, Math.min(c.height, 800)).data;
  const seen = new Set();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  return [c.width, c.height, seen.size];
});
check(taken[0] > 30 && taken[1] > 30 && taken[2] > 5, 'and a picture of it can still be taken', taken.join(' x '));
check(page.errors.length === 0, 'the page met no error', page.errors.join(' | '));
await done();
