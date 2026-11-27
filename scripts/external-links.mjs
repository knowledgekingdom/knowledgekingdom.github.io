// Links that leave Knowledge Kingdom (the sources, the footer's credits) open in a new tab, so a
// reader following a reference doesn't lose their place in the book. Runs after `astro build` over
// every page in dist/: each <a href="https://other-site…"> gets target="_blank" and rel="noopener",
// a small ↗ and, for screen readers, "(opens in a new tab)" in the page's language (kept out of the
// search index). Links within the site, including the citation numbers, are left as they are.
//   node scripts/external-links.mjs [--check]
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SITE_HOST = 'knowledgekingdom.github.io';
const NOTE = { en: 'opens in a new tab', bg: 'отваря се в нов раздел' };
const check = process.argv.includes('--check');

const pages = [];
const walk = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); } };
walk(DIST);

let changed = 0, links = 0, missing = 0;
for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const lang = /<html[^>]*\slang="bg"/.test(html) ? 'bg' : 'en';
  let out = '', i = 0;
  const re = /<a\b[^>]*>/g;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    const href = /\shref="(https?:\/\/([^/"]+)[^"]*)"/.exec(tag);
    if (!href || href[2] === SITE_HOST) continue;
    const close = html.indexOf('</a>', re.lastIndex);
    if (close < 0) continue;
    if (/\starget=/.test(tag)) continue; // already decided by its author
    if (check) { missing++; continue; }
    let t = tag.replace(/>$/, ' target="_blank">');
    t = /\srel="/.test(t) ? t.replace(/\srel="([^"]*)"/, (_, r) => ` rel="${r.split(/\s+/).includes('noopener') ? r : `${r} noopener`.trim()}"`) : t.replace(/>$/, ' rel="noopener">');
    const inner = html.slice(re.lastIndex, close);
    out += html.slice(i, m.index) + t + inner
      + `<span class="ext" aria-hidden="true">↗</span><span class="visually-hidden" lang="${lang}" data-pagefind-ignore> (${NOTE[lang]})</span></a>`;
    i = close + 4; re.lastIndex = i; links++;
  }
  if (!check && i > 0) { writeFileSync(file, out + html.slice(i)); changed++; }
}
if (check) {
  if (missing) { console.error(`external-links: ${missing} outside links without target="_blank"`); process.exit(1); }
  console.log('external-links: every outside link opens in a new tab.');
} else console.log(`external-links: ${links} outside links in ${changed} pages now open in a new tab.`);
