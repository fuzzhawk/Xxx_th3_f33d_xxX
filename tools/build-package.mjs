#!/usr/bin/env node
// Builds one weekly package for The Feed.
//
//   node tools/build-package.mjs [--id 2026-W43] [--offline] [--out packages] [--only video,read] [--quick]
//
// Network sources (Wikipedia, Wikiquote, YouTube, Hacker News, Substack, Reddit,
// Wikimedia Commons, Know Your Meme, Gutendex/Project Gutenberg) are fetched here;
// each source fails soft so a blocked site shrinks its category instead of failing
// the build. The app rebalances the feed when a category is short.
//
// --offline skips the network and fills network categories with placeholder
// fixtures. It is only for testing the app locally; never commit its output.
// --only builds just the listed categories (plus the sources they need) and
// --quick builds small counts from fewer sources; both are for test builds, so
// neither updates index.json or history.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasTransparentEdges } from './png.mjs';
import { memesBuilder } from './memes.mjs';
import { powerBuilder } from './power.mjs';
import { productsBuilder } from './products.mjs';
import { modesBuilder } from './modes.mjs';
import { imagesBuilder } from './images.mjs';
import { DECK, QUESTIONS } from '../www/js/oracle-data.js';
import { selfCare, selfCareFlavors, fallbackQuotes, videoAvoid, videoAvoidTitle } from './data/content.mjs';
import { eroticaWorks, eroticaHardBan, eroticaSoftBan, eroticaLightBan, eroticaTaleBan, eroticaSensual } from './data/erotica.mjs';
import { eroticaShelf } from './data/erotica-shelf.mjs';
import { ao3Ban } from '../www/js/erotica-filter.js';
import { productClassics, productParts } from './data/products-data.mjs';
import { memeText, memeWeights, memeImageCount } from './data/memes-data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs(process.argv.slice(2));
const OFFLINE = !!args.offline;
const QUICK = !!args.quick;
const ONLY = typeof args.only === 'string' ? new Set(args.only.split(',').map((s) => s.trim()).filter(Boolean)) : null;
// is any of these categories being built?
const need = (...c) => !ONLY || c.some((k) => ONLY.has(k));
// in --quick builds, a short slice of a source list
const few = (list, n) => (QUICK ? (list || []).slice(0, n) : list || []);
const OUT = path.resolve(ROOT, args.out || 'packages');
const config = readJSON(path.join(ROOT, 'tools/data/config.json'));
const topics = readJSON(path.join(ROOT, 'tools/data/topics.json'));
const UA = 'TheFeedBuilder/0.1 (https://github.com/fuzzhawk/Xxx_th3_f33d_xxX; personal, non-commercial)';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36';

const id = args.id || isoWeekId(new Date());
const rand = mulberry32(hashStr(id));
const report = { sources: {}, warnings: [] };

// ------------------------------------------------------------------ helpers
function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    o[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  }
  return o;
}
function readJSON(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { if (fallback !== undefined) return fallback; throw e; }
}
function writeJSON(p, v, pretty = false) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, pretty ? 2 : 0) + '\n');
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function isoWeekId(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(...m) { console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...m); }
function warn(m) { report.warnings.push(m); console.warn('WARN', m); }

async function fetchText(url, { headers = {}, timeout = 20000, retries = 4, ua = UA } = {}) {
  for (let attempt = 0; ; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': 'en-US,en;q=0.8', ...headers }, signal: ctl.signal, redirect: 'follow' });
      // busy or down: retry, waiting what the server asks within reason. A server that asks for more than
      // two minutes (gutenberg.org's maintenance page asks for six hours) is down: fail now instead
      if (res.status === 429 || res.status >= 500) {
        const ra = +res.headers.get('retry-after') || 0;
        throw Object.assign(new Error(`HTTP ${res.status}${ra > 120 ? ` (down, retry after ${Math.round(ra / 60)} min)` : ''}`), ra > 120 ? { status: res.status } : { retry: true, wait: ra * 1000 });
      }
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return await res.text();
    } catch (e) {
      if (attempt >= retries || (e.status && !e.retry)) throw e;
      await sleep(Math.max(e.wait || 0, (e.retry ? 4000 : 800) * 2 ** attempt));
    } finally { clearTimeout(timer); }
  }
}
const fetchJSON = async (url, opts) => JSON.parse(await fetchText(url, opts));

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = undefined; } }
  }));
  return out;
}
function decodeEntities(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
const stripTags = (s) => decodeEntities(s.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<sup[\s\S]*?<\/sup>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
function clip(s, n) {
  if (!s || s.length <= n) return s;
  const cut = s.slice(0, n);
  const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
  return cut.slice(0, at > n * 0.6 ? at : n).replace(/[,;:\s]+$/, '') + '…';
}

// Sentence splitter that tolerates initials ("J. G. Ballard") and common abbreviations.
const ABBR = new Set(['st', 'dr', 'mr', 'mrs', 'ms', 'jr', 'sr', 'vs', 'no', 'vol', 'ca', 'c', 'mt', 'ft', 'inc', 'ltd', 'co', 'gen', 'col', 'rev', 'prof', 'fr', 'op', 'u.s', 'u.k', 'e.g', 'i.e', 'etc', 'al', 'approx', 'ad', 'bc']);
function sentences(text) {
  const out = [];
  let start = 0;
  const re = /[.!?]["”’)]*\s+(?=[A-Z0-9"“‘(])/g;
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(start, m.index + 1);
    const word = (before.match(/([A-Za-z.]+)\.$/) || [])[1] || '';
    const w = word.toLowerCase().replace(/\.$/, '');
    if (w.length === 1 || ABBR.has(w)) continue;
    out.push(text.slice(start, m.index + m[0].trimEnd().length).trim());
    start = m.index + m[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}
const stripParens = (s) => { let prev; do { prev = s; s = s.replace(/\s*\([^()]*\)/g, ''); } while (s !== prev); return s.replace(/\s+([,.;])/g, '$1'); };
function cleanExtract(s) {
  return s.replace(/\s*\([^()]*(?:listen|pronounced|IPA|\[|;|[A-Z][a-z]+:)[^()]*\)/g, '')
    .replace(/\(\s*[;,]\s*/g, '(').replace(/\(\s*\)/g, '').replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').trim();
}

// ------------------------------------------------------------------ history (no repeats across packages)
const historyPath = path.join(OUT, 'history.json');
const history = readJSON(historyPath, { wiki: [], video: [], web: [], memeImg: [], kym: [], product: [], news: [] });
history.news ||= [];
if (args.id && !OFFLINE) {
  const old = path.join(OUT, args.id);
  const rd = (f) => readJSON(path.join(old, f), []);
  if (fs.existsSync(old)) {
    const drop = { wiki: rd('wiki.json').map((p) => p.id.slice(1)), video: rd('video.json').map((p) => p.vid), web: rd('web.json').map((p) => p.url),
      memeImg: rd('meme.json').map((p) => p.img), kym: rd('meme.json').map((p) => p.link), product: rd('product.json').map((p) => p.name) };
    for (const [k, v] of Object.entries(drop)) { const d = new Set(v); history[k] = (history[k] || []).filter((x) => !d.has(x)); }
    console.log(`Rebuilding ${args.id}: its previous posts are allowed again`);
  }
}
const seen = Object.fromEntries(Object.entries(history).map(([k, v]) => [k, new Set(v)]));

// ------------------------------------------------------------------ counts
const cats = config.categories;
const avgDwell = Object.values(cats).reduce((s, c) => s + (c.pct / 100) * c.dwellSec, 0);
const totalPosts = Math.round((config.targetHoursPerDay * config.days * 3600) / avgDwell * config.buffer * (QUICK ? 0.05 : 1));
const want = Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, c.pct ? Math.max(QUICK ? 3 : 1, Math.round(totalPosts * c.pct / 100)) : 0]));
if (ONLY) for (const k of Object.keys(want)) if (!ONLY.has(k)) want[k] = 0;
log(`Package ${id}: target ${totalPosts} posts${QUICK ? ' (quick)' : ''}${ONLY ? ` (only ${[...ONLY].join(', ')})` : ''}`, want);

// ------------------------------------------------------------------ Wikipedia
const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const wq = (params) => `${WIKI_API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;

async function categoryMembers(cat, depth = 1) {
  const titles = [];
  try {
    const j = await fetchJSON(wq({ action: 'query', list: 'categorymembers', cmtitle: `Category:${cat}`, cmlimit: '200', cmtype: 'page|subcat' }));
    const subs = [];
    for (const m of j.query?.categorymembers || []) {
      if (m.ns === 0) titles.push(m.title);
      else if (m.ns === 14) subs.push(m.title.replace(/^Category:/, ''));
    }
    await sleep(150);
    if (depth > 0) for (const s of shuffle(subs).slice(0, 5)) titles.push(...await categoryMembers(s, depth - 1));
  } catch (e) { warn(`wiki category ${cat}: ${e.message}`); }
  return titles;
}
async function moreLike(title) {
  try {
    const j = await fetchJSON(wq({ action: 'query', list: 'search', srsearch: `morelike:${title}`, srlimit: '15', srnamespace: '0', srprop: '' }));
    return (j.query?.search || []).map((r) => r.title);
  } catch (e) { return []; }
}
async function extracts(titles) {
  const out = [];
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    try {
      const j = await fetchJSON(wq({ action: 'query', prop: 'extracts|pageprops|pageimages|info', exintro: '1', explaintext: '1', exsentences: '6', exlimit: '20',
        piprop: 'thumbnail', pithumbsize: '480', pilimit: '20', ppprop: 'disambiguation', inprop: 'url', redirects: '1', titles: batch.join('|') }));
      out.push(...(j.query?.pages || []));
    } catch (e) { warn(`wiki extracts batch ${i}: ${e.message}`); }
    await sleep(60);
  }
  return out;
}

// articles already picked this build (the morning/evening modes draw from Wikipedia too)
const wikiClaimed = new Set();
// groups: { key: { label, categories, seeds, keywords } }; extra: fields added to every post (e.g. mode)
async function buildWiki(groups = topics.wiki, wantN = null, extra = {}) {
  const topicKeys = Object.keys(groups);
  // memes and long reads draw on the week's Wikipedia picks, so a build of only those still needs some
  wantN ??= want.wiki || (need('meme', 'read') ? (QUICK ? 22 : 330) : 0);
  const perTopic = Math.ceil(wantN / topicKeys.length);
  const claimed = wikiClaimed;
  const posts = [];
  for (const key of topicKeys) {
    const t = groups[key];
    log(`wiki: ${key}`);
    const cand = new Set(t.seeds);
    const catLists = await pool(few(shuffle([...t.categories]), 2), 2, (c) => categoryMembers(c, QUICK ? 0 : 1));
    catLists.forEach((l) => (l || []).forEach((x) => cand.add(x)));
    const likeLists = await pool(shuffle([...t.seeds]).slice(0, QUICK ? 3 : 30), 2, moreLike);
    likeLists.forEach((l) => (l || []).forEach((x) => cand.add(x)));
    const seeds = new Set(t.seeds);
    const relevant = t.keywords ? new RegExp(t.keywords, 'i') : null;
    const order = [...cand].filter((x) => !/^(List|Lists|Outline|Index|Timeline|Glossary) of /.test(x) && !/^\d{3,4}s?( in .*)?$/.test(x));
    // seeds first (shuffled), then the rest (shuffled), capped to keep request count sane
    const ordered = [...shuffle(order.filter((x) => seeds.has(x))), ...shuffle(order.filter((x) => !seeds.has(x)))].slice(0, perTopic * 2.2);
    const pages = await extracts(ordered);
    let n = 0;
    for (const p of pages) {
      if (n >= perTopic) break;
      if (!p || p.missing || p.pageprops?.disambiguation !== undefined) continue;
      const pid = String(p.pageid);
      if (claimed.has(pid) || seen.wiki.has(pid)) continue;
      const ex = cleanExtract((p.extract || '').replace(/\n+/g, ' '));
      if (ex.length < 160) continue;
      const ss = sentences(ex).slice(0, 5);
      if (ss.length < 2) continue;
      if (relevant && !seeds.has(p.title) && !relevant.test(ss.join(' '))) continue;
      claimed.add(pid);
      posts.push({
        id: `w${pid}`, cat: 'wiki', sub: key, title: p.title,
        hook: clip(stripParens(ss[0]), 190), summary: ss.join(' '),
        url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
        thumb: p.thumbnail?.source || undefined, ...extra
      });
      n++;
    }
    log(`wiki: ${key} -> ${n} (${cand.size} candidates)`);
  }
  if (extra.mode) report.sources[`${extra.mode}Wiki`] = posts.length; else report.sources.wikipedia = posts.length;
  return posts;
}

// ------------------------------------------------------------------ Wikiquote
async function buildQuotes(authors = config.quoteAuthors, tag = '') {
  const quotes = [], cap = config.quotesPerAuthor ?? 40;
  await pool(few(authors, 8), 3, async (author) => {
    try {
      // Wikimedia answers a busy client with a plain-text "too many requests" (and HTTP 200): wait and ask again
      let j = null;
      for (let k = 0; !j; k++) {
        const t = await fetchText(`https://en.wikiquote.org/w/api.php?${new URLSearchParams({ action: 'parse', page: author, prop: 'text', redirects: '1', disabletoc: '1', format: 'json', formatversion: '2' })}`);
        if (t.trimStart().startsWith('{')) j = JSON.parse(t);
        else if (k >= 3) throw new Error(`not JSON: ${clip(t.trim(), 60)}`);
        else await sleep(8000 * (k + 1));
      }
      if (j.error) throw new Error(j.error.code === 'missingtitle' ? 'no page' : j.error.code);
      // the biggest pages would drown the rest: a sample of each author's lines, the shorter ones first
      const got = parseWikiquote(j.parse?.text || ''), keep = shuffle(got).sort((a, b) => (a.length > 160) - (b.length > 160)).slice(0, cap);
      keep.forEach((q) => quotes.push({ author, text: q }));
      log(`quotes: ${author} -> ${keep.length}${got.length > keep.length ? ` of ${got.length}` : ''}`);
    } catch (e) { warn(`wikiquote ${author}: ${e.message}`); }
  });
  if (tag) { report.sources[`${tag}Quotes`] = quotes.length; return quotes; }
  report.sources.wikiquote = quotes.length;
  if (quotes.length < 40) fallbackQuotes.forEach(([author, text]) => quotes.push({ author, text }));
  return quotes;
}
// A quote is a top-level bullet of the page's own sections (not the contents, not "Quotes about",
// misattributed or disputed). For a translated author the top bullet is often the original and the
// bullet under it the English: the English one is taken, and a quote with no English is dropped.
const EN_WORDS = new Set('the and of to is in that it you i we be not are what for with as his her my your all but our this there who one no was have from by on they can will its me he she do if so or'.split(' '));
const FOREIGN = new Set('le la les des est une un que qui ne pas et du au aux dans pour sur avec il elle nous vous ils sont cette ces quand rien toujours mais sans plus tout comme sunt non quod cum sed ut enim atque esse aut hoc nec der die das und ist nicht ein eine zu mit sich auf auch wie el los las del por con una para como pero muy'.split(' '));
const englishish = (s) => {
  const w = s.toLowerCase().match(/[a-z\u00c0-\u024f']+/g) || [];
  if (w.length < 4) return false;
  const hits = w.filter((x) => EN_WORDS.has(x)).length, acc = (s.match(/[\u00c0-\u024f]/g) || []).length / Math.max(1, s.replace(/[^a-z\u00c0-\u024f]/gi, '').length);
  // and not an untranslated original: French, Latin, German or Spanish words outnumbering the English
  const foreign = w.filter((x) => FOREIGN.has(x)).length;
  return hits / w.length >= 0.12 && acc < 0.03 && foreign < Math.max(1, hits);
};
// a source line or a bare title, not a quote: "The Wedding on the Eiffel Tower (1922), Preface", “A Treatise on Mannequins”
const CITATION = /^[^.!?]*\(\d{3,4}\)[^.!?]*$|^[“"‘'][^”"’]{0,60}[”"’]$|\bpp?\.\s*\d|\bch\.\s*\d|\b(?:quoted|cited) in\b|^catchphrase\b|\b(?:Books|Press|Publishers|Publishing|Edition|Volume)\b[^.!?]*\d{4}|\(\d{4}\)\s*p/;
// a list of titles, not a sentence: "Virtual Light, Idoru, All Tomorrow's Parties"
const titleList = (s) => { const w = s.split(/\s+/).filter((x) => /[a-z]/i.test(x)); return !/[.!?…]["”’]?$/.test(s) && w.filter((x) => /^[“"‘']?[A-Z0-9]/.test(x)).length / Math.max(1, w.length) > 0.6; };
function parseWikiquote(html) {
  const STOP = /misattributed|disputed|about |quotes about|external links|see also|sources|references|attributed|notes/i;
  const tagRe = /<(\/?)(ul|li|h2)\b[^>]*>/gi;
  html = html.replace(/<div[^>]*\bid="toc"[\s\S]*?<\/ul>\s*<\/div>/i, ''); // the contents, if the API left them in
  let depth = 0, stopped = false, lastH2 = -1;
  let top = null, sub = null; // the top bullet ({ start, own, en }) and a second-level bullet's start
  const out = [];
  let m;
  const clean = (frag) => stripTags(frag).replace(/\s*\[\d+\]/g, '').replace(/^(?:english )?translation:\s*/i, '')
    .replace(/\s*\((?:[A-Z][\w.-]* ){0,3}(?:trans(?:lation|lated|\.)?|tr\.)[^()]*\)\s*$/i, '') // "(Hays translation)"
    .replace(/\s*\((?:pp?\.|ch\.|chapter|page)\s*[\w–-]+\)\s*\.?$|\s+pp?\.\s?\d+[\d–-]*\.?$/i, '') // "(p. 135)", "p.83"
    .replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  const finish = () => {
    if (!top) return;
    const own = top.own ?? clean(top.text || ''), q = englishish(own) ? own : top.en && englishish(top.en) ? top.en : '';
    top = null;
    if (q && q.length >= 25 && q.length <= 230 && !/^(p\.|pp\.|chapter|page|as quoted|source|vol)/i.test(q) && !/https?:/.test(q) && !/^\d+(?:\.\d+)*\s+\S/.test(q) && !CITATION.test(q) && !titleList(q)) out.push(q);
  };
  while ((m = tagRe.exec(html))) {
    const [full, close, tag] = m, t = tag.toLowerCase();
    if (t === 'h2') {
      if (!close) { finish(); lastH2 = m.index; } else stopped = STOP.test(stripTags(html.slice(lastH2, m.index)));
      continue;
    }
    if (stopped) continue;
    if (t === 'ul') {
      if (!close) { if (top && depth === 1 && top.own == null) top.own = clean(html.slice(top.start, m.index)); depth++; }
      else { depth = Math.max(0, depth - 1); if (depth === 0) finish(); }
    } else if (t === 'li') {
      if (/toclevel/.test(full)) continue;
      if (depth === 1) {
        if (!close) { finish(); top = { start: m.index + full.length }; }
        else if (top) { if (top.own == null) top.own = clean(html.slice(top.start, m.index)); finish(); }
      } else if (depth === 2 && top) {
        if (!close) sub = m.index + full.length;
        else if (sub != null) { if (top.en == null) top.en = clean(html.slice(sub, m.index).replace(/<ul[\s\S]*$/i, '')); sub = null; }
      }
    }
  }
  finish();
  return [...new Set(out)];
}

// ------------------------------------------------------------------ YouTube
// search filters: short (< 4 min) by relevance, and short by view count (older uploads rank higher)
const YT_SORT = { relevance: 'EgIYAQ==', views: 'CAMSAhgB' };
const ytText = (x) => (x?.runs || []).map((r) => r.text).join('') || x?.simpleText || x?.content || '';
// the upload age when the result has no publishedTimeText: any "N years ago" in its labels (e.g. accessibility text)
const ytAgo = (o) => (JSON.stringify(o || {}).match(/\b\d+\s*(?:years?|months?|weeks?|days?|hours?|minutes?|y|mo|w|d|h)\s+ago\b/i) || [])[0] || '';
async function ytSearch(query, sort = 'relevance') {
  const url = `https://www.youtube.com/results?${new URLSearchParams({ search_query: query, sp: YT_SORT[sort] || YT_SORT.relevance, hl: 'en' })}`;
  const html = await fetchText(url, { ua: BROWSER_UA, headers: { Cookie: 'CONSENT=YES+cb; SOCS=CAI' } });
  const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/) || html.match(/ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);
  if (!m) throw new Error('no ytInitialData');
  const data = JSON.parse(m[1]);
  const found = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (o.videoRenderer?.videoId) {
      const v = o.videoRenderer;
      found.push({ vid: v.videoId, title: ytText(v.title), channel: ytText(v.ownerText) || ytText(v.longBylineText), dur: v.lengthText?.simpleText || '', published: ytText(v.publishedTimeText) || ytAgo({ a: v.title?.accessibility, b: v.accessibility, c: v.publishedTimeText, d: v.lengthText?.accessibility }) || ytAgo(v),
        desc: (v.detailedMetadataSnippets || []).map((s) => ytText(s.snippetText)).join(' ') || ytText(v.descriptionSnippet), raw: found.length ? undefined : `videoRenderer ${Object.keys(v).join(',')} ${clip(JSON.stringify(v.publishedTimeText || v.viewCountText || ''), 200)}` });
      return;
    }
    // newer result layout
    const lv = o.lockupViewModel;
    if (lv?.contentId && /VIDEO/.test(lv.contentType || '')) {
      const md = lv.metadata?.lockupMetadataViewModel;
      const parts = (md?.metadata?.contentMetadataViewModel?.metadataRows || []).flatMap((r) => (r.metadataParts || []).map((p) => ytText(p.text))).filter(Boolean);
      const dur = (JSON.stringify(lv.contentImage || {}).match(/"(?:text|content)":"(\d{1,2}(?::\d\d){1,2})"/) || [])[1] || '';
      found.push({ vid: lv.contentId, title: ytText(md?.title), channel: parts[0] || '', dur, published: parts.find((p) => /\bago\b/.test(p)) || ytAgo(lv), raw: found.length ? undefined : `lockup parts=${JSON.stringify(parts).slice(0, 300)}` });
      return;
    }
    if (o.reelItemRenderer?.videoId) {
      found.push({ vid: o.reelItemRenderer.videoId, title: o.reelItemRenderer.headline?.simpleText || '', channel: '', dur: '', short: true });
      return;
    }
    const sl = o.shortsLockupViewModel;
    if (sl) {
      const vid = sl.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
      if (vid) found.push({ vid, title: sl.overlayMetadata?.primaryText?.content || '', channel: '', dur: '', short: true });
      return;
    }
    for (const k in o) walk(o[k]);
  })(data);
  return found;
}
function durSec(d) { if (!d) return 0; return d.split(':').reduce((s, x) => s * 60 + (+x || 0), 0); }
// "12 years ago", "Streamed 3 years ago", "8 months ago" -> years (null when unknown)
function ytAge(t) {
  // also the short forms search results now use: "15y ago", "8mo ago", "3w ago"
  const m = /(\d+)\s*(years?|months?|weeks?|days?|hours?|minutes?|seconds?|y|mo|w|d|h|m|s)\s+ago/i.exec(t || '');
  if (!m) return null;
  const n = +m[1], u = m[2].toLowerCase();
  return /^y/.test(u) ? n : /^mo/.test(u) ? n / 12 : /^w/.test(u) ? n / 52 : 0;
}
const yearsSince = (d) => { const t = Date.parse(d || ''); return isNaN(t) ? null : (Date.now() - t) / (365.25 * 86400000); };
// AI-made or AI-processed videos and narrated listicle farms (patterns in tools/data/content.mjs):
// the matched words, or null
function aiMarked(title, channel, ...rest) {
  const head = [title, channel].filter(Boolean).join(' \n '), all = [head, ...rest].filter(Boolean).join(' \n ');
  for (const re of videoAvoidTitle) { const m = head.match(re); if (m) return m[0]; }
  for (const re of videoAvoid) { const m = all.match(re); if (m) return m[0]; }
  return null;
}
// YouTube's own disclosure ("How this content was made: Altered or synthetic content"), not any page text
// the upload date from a watch page even behind a bot check: SEO meta tags, the microformat, or the "dateText" line
const MONTH_DATE = /\b([A-Z][a-z]{2,8}\.? \d{1,2}, (?:19|20)\d\d)\b/;
function pageDate(html) {
  const m = html.match(/itemprop="(?:datePublished|uploadDate)"\s+content="(\d{4}-\d\d-\d\d)/) || html.match(/"(?:publishDate|uploadDate)":\{?"?(?:simpleText":")?(\d{4}-\d\d-\d\d)/);
  if (m) return m[1];
  const d = (html.match(/"dateText":\{"simpleText":"([^"]{4,60})"/) || [])[1];
  const md = d && MONTH_DATE.exec(d);
  const t = md ? Date.parse(md[1].replace('.', '')) : NaN;
  return isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10);
}
// innertube "next" (the watch page's side data), which a bot check on the player usually spares
async function nextDate(vid) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'User-Agent': BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.8' },
      body: JSON.stringify({ videoId: vid, context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'en', gl: config.videoRegion || 'US' } } }) });
    if (!r.ok) return '';
    return pageDate(await r.text());
  } catch { return ''; } finally { clearTimeout(timer); }
}
const syntheticLabel = (html) => { const i = html.indexOf('howThisWasMadeSectionViewModel'); return i >= 0 && /altered or synthetic/i.test(html.slice(i, i + 4000)); };
// Checks that a video plays embedded and is not blocked in config.videoRegion
// (YouTube's own watch-page data); falls back to oEmbed when the page can't be read.
// The watch page also gives the upload date, the full description and tags, and
// YouTube's own "altered or synthetic content" label.
async function playable(vid) {
  const region = config.videoRegion, vc = (report.sources.videoChecks ||= {});
  const tally = (k) => { vc[k] = (vc[k] || 0) + 1; };
  let date = '';
  try {
    const html = await fetchText(`https://www.youtube.com/watch?v=${vid}&hl=en`, { ua: BROWSER_UA, headers: { Cookie: 'CONSENT=YES+cb; SOCS=CAI' }, retries: 1, timeout: 15000 });
    const m = html.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]+?\})\s*;\s*(?:var\s|<\/script>)/);
    if (!m) tally('watch page without player data');
    else {
      const pr = JSON.parse(m[1]);
      const ps = pr.playabilityStatus || {};
      const why = `${ps.reason || ''} ${JSON.stringify(ps.errorScreen || '').slice(0, 600)}`;
      // a bot check or sign-in wall says nothing about the video itself: ask oEmbed instead
      if (ps.status && ps.status !== 'OK' && /not a bot|unusual traffic|sign in to confirm(?! your age)/i.test(why)) { tally('watch page bot check'); date = pageDate(html); }
      else if (ps.status && ps.status !== 'OK') { tally(`status ${ps.status}`); return null; }
      else if (ps.playableInEmbed === false) { tally('embedding off'); return null; }
      else {
        const mf = pr.microformat?.playerMicroformatRenderer || {};
        const countries = mf.availableCountries;
        if (region && Array.isArray(countries) && countries.length && !countries.includes(region)) { report.regionBlocked = (report.regionBlocked || 0) + 1; tally('region blocked'); return null; }
        const vd = pr.videoDetails || {};
        tally('watch page ok');
        return { title: vd.title, author_name: vd.author, date: (mf.publishDate || mf.uploadDate || '').slice(0, 10), desc: vd.shortDescription || '', tags: (vd.keywords || []).join(' '), synthetic: syntheticLabel(html) };
      }
    }
  } catch { tally('watch page failed'); }
  try {
    const j = await fetchJSON(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}&format=json`, { retries: 1, timeout: 10000 });
    tally(j?.title ? 'oembed ok' : 'oembed empty');
    if (!j || !j.title) return null;
    if (date) tally('date from watch page');
    else if ((date = await nextDate(vid))) tally('date from next');
    else tally('no date');
    return { ...j, date };
  } catch { tally('oembed failed'); return null; }
}
// The owner wants older, human-made videos: uploads 5–20 years old come first (config.videoAge),
// then other dated uploads, then undated ones; Shorts and very recent uploads only fill gaps.
// Anything with AI markers is dropped outright.
// videos already picked this build (the morning mode draws its own)
const videoTaken = new Set();
async function buildVideos(groups = topics.video, total = want.video, extra = {}) {
  const AGE = { min: 5, max: 20, ...(config.videoAge || {}) };
  const totalW = Object.values(groups).reduce((s, g) => s + g.weight, 0);
  const week = +(id.match(/W(\d+)/) || [0, 0])[1];
  const tier = (age, short) => (age == null ? (short ? 4 : 2) : age >= AGE.min && age <= AGE.max + 1 ? 0 : age >= AGE.min - 2 ? 1 : 3);
  const posts = [], taken = videoTaken, stat = { aiDropped: 0, inRange: 0, older: 0, newer: 0, undated: 0, searchDated: 0, searchInRange: 0 }, dropped = [];
  const drop = (v, why) => { stat.aiDropped++; if (dropped.length < 25) dropped.push({ title: clip(v.title || '', 90), channel: v.channel || '', why }); return false; };
  for (const [key, g] of Object.entries(groups)) {
    const quota = Math.round(total * g.weight / totalW);
    if (!quota) continue;
    const queries = few(g.queries, 2);
    // alternate relevance and view-count sorting per query, and swap them each week
    const lists = await pool(queries, 2, async (q, i) => { await sleep(700); return ytSearch(q, g.sort || ((i + week) % 2 ? 'views' : 'relevance')); });
    const failures = lists.filter((l) => !l).length;
    if (failures) warn(`youtube ${key}: ${failures}/${queries.length} searches failed`);
    // interleave query results so one query cannot dominate
    const cand = [];
    const maxLen = Math.max(0, ...lists.map((l) => (l || []).length));
    for (let i = 0; i < maxLen; i++) for (const l of lists) if (l && l[i]) cand.push(l[i]);
    const fresh = cand.filter((v) => !taken.has(v.vid) && !seen.video.has(v.vid) && (!v.dur || durSec(v.dur) <= 600));
    const kw = g.keywords ? new RegExp(g.keywords, 'i') : null;
    const dedup = [...new Map(fresh.map((v) => [v.vid, v])).values()];
    const clean = dedup.filter((v) => { const why = aiMarked(v.title, v.channel, v.desc); return why ? drop(v, why) : true; });
    for (const v of clean) { const a = ytAge(v.published); if (a != null) { stat.searchDated++; if (tier(a) === 0) stat.searchInRange++; } }
    if (!report.sources.videoSample && clean[0]?.raw && ytAge(clean[0].published) == null) report.sources.videoSample = clean[0].raw;
    const ranked = clean.map((v, i) => ({ v, i, t: tier(ytAge(v.published), v.short), k: kw && kw.test(v.title) ? 0 : 1 }))
      .sort((a, b) => a.t - b.t || a.k - b.k || a.i - b.i).map((x) => x.v);
    const uniq = ranked.slice(0, Math.ceil(quota * 1.8));
    const checks = await pool(uniq, 5, (v) => playable(v.vid));
    // re-rank with the exact upload date from the watch page, and drop what its description, tags or label give away
    const ok = [];
    uniq.forEach((v, i) => {
      const c = checks[i];
      if (!c) return;
      const why = c.synthetic ? 'YouTube label: altered or synthetic content' : aiMarked(c.title, '', c.desc, c.tags);
      if (why) { drop(v, why); return; }
      const age = c.date ? yearsSince(c.date) : ytAge(v.published);
      ok.push({ v, c, age, t: tier(age, v.short), i });
    });
    ok.sort((a, b) => a.t - b.t || a.i - b.i);
    let n = 0;
    for (const { v, c, age, t } of ok) {
      if (n >= quota) break;
      taken.add(v.vid);
      stat[age == null ? 'undated' : t === 0 ? 'inRange' : age > AGE.max ? 'older' : 'newer']++;
      posts.push({ id: `v${v.vid}`, cat: 'video', sub: key, vid: v.vid, title: v.title || c.title, channel: v.channel || c.author_name || '', dur: v.dur || '', short: !!v.short || durSec(v.dur) <= 75, date: c.date || undefined, ...extra });
      n++;
    }
    log(`video: ${key} -> ${n}/${quota} (${cand.length} found, ${ok.filter((x) => x.t === 0).length} aged ${AGE.min}–${AGE.max} years)`);
  }
  if (extra.mode) { report.sources[`${extra.mode}Videos`] = { count: posts.length, ages: stat, dropped: dropped.length }; return posts; }
  report.sources.youtube = posts.length;
  report.sources.videoAges = stat;
  report.sources.videoDropped = dropped;
  return posts;
}

// ------------------------------------------------------------------ web (HN, sites, comics, Reddit)
async function ogMeta(url) {
  try {
    const html = await fetchText(url, { ua: BROWSER_UA, timeout: 10000, retries: 0 });
    const meta = (k) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]+content=["']([^"']+)["']`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${k}["']`, 'i')) || [])[1];
    return { desc: meta('og:description') || meta('description') || meta('twitter:description'), image: meta('og:image') || meta('twitter:image'), html };
  } catch { return {}; }
}
// Parses RSS 2.0 and Atom into { title, link, html, date }.
function parseFeed(xml) {
  const unc = (s) => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  const pick = (blk, t) => unc((blk.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)) || [])[1]);
  const title = stripTags(unc((xml.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || ''));
  const items = [];
  const blocks = xml.includes('<entry') ? xml.split(/<entry[\s>]/).slice(1) : xml.split(/<item[\s>]/).slice(1);
  for (const b of blocks) {
    const link = stripTags(pick(b, 'link')) || (b.match(/<link[^>]+href=["']([^"']+)["']/) || [])[1] || stripTags(pick(b, 'guid'));
    items.push({
      title: stripTags(decodeEntities(pick(b, 'title'))),
      link: decodeEntities(link || ''),
      html: decodeEntities(pick(b, 'content:encoded') || pick(b, 'content') || pick(b, 'description') || pick(b, 'summary')),
      date: pick(b, 'pubDate') || pick(b, 'published') || pick(b, 'updated') || pick(b, 'dc:date')
    });
  }
  return { title, items };
}
const isoDate = (d) => { const t = new Date(d || ''); return isNaN(t) ? '' : t.toISOString().slice(0, 10); };
async function readFeed(f) {
  // failures are reported once, and only when no URL, fallback or discovered feed worked
  const errs = [], fail = (more) => { if (more) errs.push(more); if (errs.length) warn(`feed ${f.name}: ${errs.join('; ')}`); return null; };
  const tryUrl = async (url) => {
    try { const xml = await fetchText(url, { ua: BROWSER_UA, retries: 1 }); const parsed = parseFeed(xml); if (parsed.items.length) return parsed; errs.push(`${url}: no items`); }
    catch (e) { errs.push(`${url}: ${e.message}`); }
    return null;
  };
  for (const url of f.urls) { const r = await tryUrl(url); if (r) return r; }
  // RSS autodiscovery from the home page, then (for webcomics) walk the "previous" links
  const home = f.home || (f.urls[0] && new URL(f.urls[0]).origin + '/');
  if (!home) return fail();
  let html;
  try { html = await fetchText(home, { ua: BROWSER_UA, retries: 1 }); } catch (e) { return fail(`home: ${e.message}`); }
  for (const m of html.matchAll(/<link[^>]+>/gi)) {
    const tag = m[0];
    if (!/rel=["']?alternate/i.test(tag) || !/application\/(rss|atom)\+xml/i.test(tag)) continue;
    const href = (tag.match(/href=["']([^"']+)["']/i) || [])[1];
    if (!href) continue;
    const r = await tryUrl(new URL(decodeEntities(href), home).href);
    if (r) { log(`feed ${f.name}: discovered ${href}`); return r; }
  }
  if (!f.scrape) return fail('no feed found on the home page');
  if (f.scrape === 'blog') return scrapeBlog(f, home, html);
  const items = [];
  let url = home, page = html;
  for (let k = 0; k < (f.max || 10) && page; k++) {
    const title = (page.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || page.match(/<title>([^<]+)<\/title>/i) || [])[1];
    const img = (page.match(/<img[^>]+(?:id|class)=["'][^"']*(?:comic|strip|blort|cc-comic|main)[^"']*["'][^>]*>/i) || page.match(/<(?:main|article)[\s\S]*?(<img[^>]+>)/i) || [])[0];
    let src = img && (img.match(/src=["']([^"']+)["']/i) || [])[1];
    // fall back to the first image that isn't site chrome, then og:image
    if (!src) src = [...page.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).find((u) => !/logo|icon|avatar|banner|button|badge|sprite|spacer|pixel/i.test(u));
    if (!src) src = (page.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1];
    if (src) items.push({ title: decodeEntities(title || f.name).trim(), link: url, html: `<img src="${src}">`, date: null });
    const prev = (page.match(/<a[^>]+rel=["']prev["'][^>]*href=["']([^"']+)["']/i) || page.match(/<a[^>]+href=["']([^"']+)["'][^>]*rel=["']prev["']/i) || page.match(/<a[^>]+(?:class|id)=["'][^"']*prev[^"']*["'][^>]*href=["']([^"']+)["']/i) || [])[1];
    if (!prev) break;
    url = new URL(decodeEntities(prev), url).href;
    try { page = await fetchText(url, { ua: BROWSER_UA, retries: 0 }); } catch { page = null; }
  }
  if (items.length) log(`feed ${f.name}: scraped ${items.length} pages`);
  else report.sources[`${f.name} home`] = { bytes: html.length, links: [...html.matchAll(/<(?:link|a)[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 30), imgs: [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 15) };
  return items.length ? { title: f.name, items } : null;
}
// A blog without a feed: follow post-looking links on the home page and read each
// post's Open Graph tags.
async function scrapeBlog(f, home, html) {
  const host = new URL(home).host, links = [];
  const blocks = [...html.matchAll(/<(article|h1|h2|h3)[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]);
  for (const b of [...blocks, html]) for (const m of b.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(decodeEntities(m[1]), home); } catch { continue; }
    const text = stripTags(m[2]).trim();
    if (u.host !== host || u.pathname.length < 3 || /\/(tag|tags|category|categories|page|author|about|contact|search|feed|wp-|login|archive)s?\b/i.test(u.pathname) || /\.(png|jpe?g|gif|css|js|xml)$/i.test(u.pathname) || text.length < 4) continue;
    const href = u.href.replace(/\/$/, '');
    if (!links.some((l) => l.href === href)) links.push({ href, text });
    if (links.length >= (f.max || 10) * 2) break;
  }
  const items = [];
  for (const l of links) {
    if (items.length >= (f.max || 10)) break;
    const page = await ogMeta(l.href);
    if (!page.html) continue;
    const title = (page.html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || page.html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
    const date = (page.html.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i) || page.html.match(/<time[^>]+datetime=["']([^"']+)["']/i) || [])[1];
    const body = (page.html.match(/<(?:article|main)[^>]*>([\s\S]*?)<\/(?:article|main)>/i) || [])[1] || '';
    // the post's own words beat a site-wide meta description
    const own = clip(stripTags(body || page.html.replace(/<(head|nav|header|footer|script|style)[\s\S]*?<\/\1>/gi, '')), 400);
    const text = own.length > 80 ? own : page.desc || own;
    if (!text && !page.image) continue;
    items.push({ title: decodeEntities(stripTags(title || l.text)).trim(), link: l.href, html: `${page.image ? `<img src="${page.image}">` : ''}<p>${text || ''}</p>`, date: date || null });
  }
  if (items.length) log(`feed ${f.name}: scraped ${items.length} posts`);
  else report.sources[`${f.name} home`] = { bytes: html.length, links: [...html.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]).slice(0, 40) };
  return items.length ? { title: f.name, items } : null;
}
function firstImg(html, base) {
  const m = (html || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!m) return null;
  try { return new URL(decodeEntities(m[1]), base).href; } catch { return null; }
}
// Public-domain newspaper strips (Little Nemo, Krazy Kat…) from Wikimedia Commons categories
// (config.web.classicComics): page scans only, public domain only, published before `before`.
async function classicStrips(c) {
  if (!c?.strips?.length) return [];
  const api = (p) => `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...p })}`;
  const files = async (cat) => {
    const j = await fetchJSON(api({ action: 'query', generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmtype: 'file', gcmlimit: '200', prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(c.width || 1280) }));
    return j.query?.pages || [];
  };
  const out = [];
  for (const s of few(c.strips, 4)) {
    let pages = [];
    for (const cat of s.categories) {
      try {
        pages.push(...await files(cat));
        // one level of subcategories (by year, by volume…)
        const sub = await fetchJSON(api({ action: 'query', list: 'categorymembers', cmtitle: `Category:${cat}`, cmtype: 'subcat', cmlimit: '50' }));
        for (const sc of shuffle((sub.query?.categorymembers || []).map((m) => m.title.replace(/^Category:/, ''))).slice(0, QUICK ? 1 : 4)) { pages.push(...await files(sc)); await sleep(150); }
      } catch (e) { warn(`classic comics ${cat}: ${e.message}`); }
      await sleep(200);
    }
    const got = [];
    for (const p of shuffle([...new Map(pages.map((p) => [p.title, p])).values()])) {
      if (got.length >= (QUICK ? 2 : c.perStrip || 6)) break;
      const ii = p.imageinfo?.[0], md = ii?.extmetadata || {};
      if (!ii?.thumburl || !/jpeg|png|tiff|gif/.test(ii.mime || '') || ii.width < 700) continue;
      if (!/public domain|^pd|cc0/i.test(md.LicenseShortName?.value || '')) continue;
      const name = p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ');
      if (/portrait|photo|signature|grave|statue|logo|poster|book cover|advert/i.test(name)) continue;
      const when = stripTags(md.DateTimeOriginal?.value || '');
      const year = +((when.match(/\b(1[89]\d\d)\b/) || name.match(/\b(1[89]\d\d)\b/) || [])[1] || 0);
      if (s.before && (!year || year >= s.before)) continue;
      // (Commons maintenance notices such as "should be transcribed" are not descriptions)
      const desc = stripTags(md.ImageDescription?.value || '').replace(/\s*The text in this image should be transcribed[\s\S]*$|\s*Replace this template[\s\S]*$/i, '').trim();
      got.push({ source: s.name, sub: 'comic', classic: true, title: clip(stripTags(md.ObjectName?.value || '') || name, 90), url: ii.descriptionurl, img: ii.thumburl,
        excerpt: clip([s.artist, when || year || ''].filter(Boolean).join(' · ') + (desc && desc.length < 400 ? ` — ${desc}` : ''), 200), date: isoDate(/^\d{4}-\d\d-\d\d/.test(when) ? when.slice(0, 10) : '') || (year ? String(year) : '') });
    }
    out.push(...got);
    log(`comics: ${s.name} -> ${got.length} (${pages.length} files)`);
  }
  return out.slice(0, c.max || 30);
}
async function buildComics(w) {
  const out = [];
  // in quick builds every comic source is still tried (to test them), just for a couple of strips each
  const comicFeeds = (w.comics || []).map((f) => (QUICK ? { ...f, max: Math.min(2, f.max || 10) } : f));
  await pool(comicFeeds, 3, async (f) => {
    const feed = await readFeed(f);
    if (!feed) return;
    let n = 0;
    for (const it of feed.items) {
      if (n >= f.max || !it.link) continue;
      let img = firstImg(it.html, it.link);
      if (!img || /feeds\.feedburner|gravatar|pixel|emoji|share|button/i.test(img)) {
        const page = await ogMeta(it.link);
        img = page.html ? (page.html.match(/<img[^>]+(?:id|class)=["'][^"']*(?:comic|strip|cc-comic)[^"']*["'][^>]*src=["']([^"']+)["']/i) || page.html.match(/<div[^>]+id=["'](?:comic|strip)[^"']*["'][\s\S]{0,400}?<img[^>]+src=["']([^"']+)["']/i) || [])[1] || page.image : null;
        if (img) try { img = new URL(decodeEntities(img), it.link).href; } catch { img = null; }
      }
      if (!img) continue;
      const alt = stripTags(it.html).slice(0, 220);
      out.push({ source: f.name, sub: 'comic', title: it.title || f.name, url: it.link, img, excerpt: alt && alt !== it.title ? clip(alt, 200) : '', date: isoDate(it.date), nsfw: f.nsfw || undefined });
      n++;
    }
    log(`comics: ${f.name} -> ${n}`);
  });
  // xkcd: random picks from the whole archive
  if (w.xkcdRandom) {
    try {
      const latest = (await fetchJSON('https://xkcd.com/info.0.json')).num;
      const nums = new Set();
      while (nums.size < (QUICK ? 3 : w.xkcdRandom)) nums.add(1 + Math.floor(rand() * latest));
      const got = await pool([...nums].filter((n) => n !== 404), 4, (n) => fetchJSON(`https://xkcd.com/${n}/info.0.json`));
      for (const x of got) if (x?.img) out.push({ source: 'xkcd', sub: 'comic', title: `${x.safe_title} (#${x.num})`, url: `https://xkcd.com/${x.num}/`, img: x.img, excerpt: x.alt, date: `${x.year}-${String(x.month).padStart(2, '0')}-${String(x.day).padStart(2, '0')}` });
      log(`comics: xkcd -> ${got.filter(Boolean).length}`);
    } catch (e) { warn(`xkcd: ${e.message}`); }
  }
  const classic = await classicStrips(w.classicComics);
  out.push(...classic);
  report.sources.comics = out.length;
  report.sources.comicSources = Object.fromEntries([...new Set(out.map((x) => x.source))].map((s) => [s, out.filter((x) => x.source === s).length]));
  return out;
}
async function buildWeb() {
  const w = config.web;
  // Hacker News via Algolia
  const hnLists = await pool(few(w.hnQueries, 4), 4, (q) => fetchJSON(`https://hn.algolia.com/api/v1/search?${new URLSearchParams({ query: q, tags: 'story', numericFilters: `points>${w.hnMinPoints}`, hitsPerPage: '20' })}`).then((j) => j.hits.map((h) => ({ q, h }))));
  const hn = [];
  hnLists.forEach((l) => (l || []).forEach(({ q, h }) => {
    if (!h.title) return;
    const url = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
    hn.push({ source: 'Hacker News', sub: 'hn', title: h.title, url, discuss: `https://news.ycombinator.com/item?id=${h.objectID}`, meta: `${h.points} points · ${h.num_comments || 0} comments`, date: h.created_at?.slice(0, 10), excerpt: h.story_text ? clip(stripTags(h.story_text), 320) : '', topic: q });
  }));
  report.sources.hackernews = hn.length;
  // Sites (RSS/Atom)
  const sites = [];
  const perSite = {};
  await pool(few(w.feeds, 6), 4, async (f) => {
    const feed = await readFeed(f);
    if (!feed) return;
    for (const it of feed.items.slice(0, f.max)) {
      if (!it.title || !it.link) continue;
      const thumb = firstImg(it.html, it.link);
      sites.push({ source: f.name, sub: 'site', title: it.title, url: it.link, excerpt: clip(stripTags(it.html).replace(/^Link URL:\s*\S+\s*/i, '').replace(/\s*(Comments URL|Votes|Comments):.*$/i, ''), 320), date: isoDate(it.date), thumb: thumb && !/feedburner|gravatar|pixel|emoji|share/i.test(thumb) ? thumb : undefined });
      perSite[f.name] = (perSite[f.name] || 0) + 1;
    }
  });
  report.sources.sites = perSite;
  const comics = await buildComics(w);
  // Reddit (often blocked from CI): the JSON listing, else the subreddit's RSS feed; one warning if both fail
  const rd = [], blocked = [];
  await pool(few(w.subreddits, 2), 2, async (s) => {
    try {
      const j = await fetchJSON(`https://www.reddit.com/r/${s}/top.json?t=month&limit=25&raw_json=1`, { retries: 0, ua: BROWSER_UA });
      for (const c of j.data?.children || []) {
        const d = c.data;
        if (!d || d.over_18 || d.stickied || d.score < 100) continue;
        rd.push({ source: `r/${s}`, sub: 'reddit', title: d.title, url: `https://www.reddit.com${d.permalink}`, excerpt: clip((d.selftext || '').replace(/\s+/g, ' '), 320), meta: `${d.score} upvotes · ${d.num_comments} comments`, date: new Date(d.created_utc * 1000).toISOString().slice(0, 10) });
      }
      return;
    } catch { /* try the feed */ }
    try {
      const feed = parseFeed(await fetchText(`https://www.reddit.com/r/${s}/top/.rss?t=month&limit=25`, { retries: 0, ua: BROWSER_UA }));
      for (const it of feed.items) if (it.title && it.link && !/\bnsfw\b/i.test(it.title)) rd.push({ source: `r/${s}`, sub: 'reddit', title: it.title, url: it.link, excerpt: clip(stripTags(it.html).replace(/\s*submitted by[\s\S]*$/i, ''), 320), date: isoDate(it.date) });
    } catch (e) { blocked.push(`${s} (${e.message})`); }
  });
  if (blocked.length) warn(`reddit: ${blocked.length}/${few(w.subreddits, 2).length} subreddits unreachable, e.g. ${blocked.slice(0, 3).join(', ')}`);
  report.sources.reddit = rd.length;

  const fresh = (l) => shuffle(l.filter((x) => !seen.web.has(x.url)));
  const comicN = Math.min(comics.length, Math.round(want.web * w.comicShare));
  const redditN = Math.min(rd.length, Math.round(want.web * w.redditShare));
  const siteN = Math.min(sites.length, Math.round((want.web - comicN - redditN) * 0.65));
  const chosen = [...fresh(comics).slice(0, comicN), ...fresh(rd).slice(0, redditN), ...fresh(sites).slice(0, siteN)];
  const urls = new Set(chosen.map((x) => x.url));
  for (const x of [...fresh(hn), ...fresh(sites), ...fresh(comics), ...fresh(rd)]) { if (chosen.length >= want.web) break; if (!urls.has(x.url)) { urls.add(x.url); chosen.push(x); } }
  const missing = chosen.filter((x) => !x.excerpt && x.sub !== 'comic' && !x.url.includes('news.ycombinator.com'));
  const metas = await pool(missing, 6, (x) => ogMeta(x.url));
  missing.forEach((x, i) => { if (metas[i]?.desc) x.excerpt = clip(decodeEntities(metas[i].desc), 320); });
  return chosen.map((x) => ({ id: `web${hashStr(x.url).toString(36)}`, cat: 'web', ...x }));
}

// ------------------------------------------------------------------ news (hidden from the main feed by default)
async function buildNews() {
  const out = [];
  const per = {};
  // a feed is [name, url, ...fallback urls] (e.g. a Google News search for sites that refuse CI)
  const jobs = Object.entries(config.news.groups).flatMap(([g, grp]) => few(grp.feeds, 1).map(([name, ...urls]) => ({ g, name, urls })));
  await pool(jobs, 4, async (j) => {
    const feed = await readFeed({ name: j.name, urls: j.urls, home: j.urls[0] && new URL(j.urls[0]).origin + '/' });
    if (!feed) return;
    for (const it of feed.items.slice(0, config.news.maxPerFeed)) {
      if (!it.title || !it.link || seen.news?.has(it.link)) continue;
      // Google News titles end with " - Source" and carry no excerpt
      const gn = it.link.includes('news.google.com');
      const title = gn ? it.title.replace(/\s+-\s+[^-]+$/, '') : it.title;
      const thumb = firstImg(it.html, it.link);
      out.push({ id: `n${hashStr(it.link).toString(36)}`, cat: 'news', sub: j.g, source: j.name, title, url: it.link, excerpt: gn ? '' : clip(stripTags(it.html), 320), date: isoDate(it.date), thumb: thumb && !/feedburner|gravatar|pixel|emoji|share/i.test(thumb) ? thumb : undefined });
      per[j.name] = (per[j.name] || 0) + 1;
    }
  });
  report.sources.news = per;
  // newest first
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

// ------------------------------------------------------------------ game sprites (transparent PNGs from Commons)
async function buildSprites() {
  const out = [];
  const lists = await pool(few(config.spriteQueries, 6), 3, async (q) => {
    try {
      const j = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: `${q} filemime:image/png`, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '160', format: 'json', formatversion: '2' })}`);
      return (j.query?.pages || []).map((p) => ({ q, ii: p.imageinfo?.[0], title: p.title })).filter((x) => x.ii?.thumburl);
    } catch (e) { warn(`sprites ${q}: ${e.message}`); return []; }
  });
  const cand = shuffle(lists.flat().filter((x) => /public domain|cc0|cc[- ]by|pd/i.test(x.ii.extmetadata?.LicenseShortName?.value || '')));
  const perQuery = {};
  await pool(cand, 4, async (x) => {
    if (out.length >= (QUICK ? 12 : config.spriteCount) || (perQuery[x.q] || 0) >= 6) return;
    try {
      const r = await fetch(x.ii.thumburl, { headers: { 'User-Agent': UA } });
      if (!r.ok) return;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 60000 || buf.readUInt32BE(0) !== 0x89504e47) return;
      if (!hasTransparentEdges(buf)) return;
      perQuery[x.q] = (perQuery[x.q] || 0) + 1;
      out.push({ src: `data:image/png;base64,${buf.toString('base64')}`, name: x.title.replace(/^File:/, ''), q: x.q, credit: `${clip(stripTags(x.ii.extmetadata?.Artist?.value || 'Unknown'), 40)} · ${x.ii.extmetadata?.LicenseShortName?.value} · Wikimedia Commons` });
    } catch { /* skip */ }
  });
  report.sources.sprites = out.length;
  return out;
}

// ------------------------------------------------------------------ meme images
async function commonsImages() {
  const imgs = [];
  await pool(few(config.memeImageQueries, 6), 4, async (q) => {
    try {
      const j = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '30', prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '480', format: 'json', formatversion: '2' })}`);
      for (const p of j.query?.pages || []) {
        const ii = p.imageinfo?.[0];
        if (!ii?.thumburl || !/jpeg|png/.test(ii.mime || '') || ii.width < 300) continue;
        const lic = ii.extmetadata?.LicenseShortName?.value || '';
        if (!/public domain|cc0|cc[- ]by|pd/i.test(lic)) continue;
        imgs.push({ img: ii.thumburl, link: ii.descriptionurl, credit: `${clip(stripTags(ii.extmetadata?.Artist?.value || 'Unknown'), 50)} · ${lic} · Wikimedia Commons`, q, w: ii.thumbwidth, h: ii.thumbheight });
      }
    } catch (e) { warn(`commons ${q}: ${e.message}`); }
  });
  report.sources.commons = imgs.length;
  return shuffle([...new Map(imgs.map((x) => [x.img, x])).values()].filter((x) => !seen.memeImg.has(x.img)));
}
async function kymMemes() {
  const out = [];
  for (const url of few(config.knowYourMemeUrls, 1)) {
    try {
      const html = await fetchText(url, { ua: BROWSER_UA, retries: 1 });
      const re = /<img[^>]*?(?:data-src|src)="(https:\/\/i\.kym-cdn\.com\/(?:entries\/icons|photos\/images)\/[^"]+)"[^>]*?alt="([^"]*)"/g;
      let m;
      while ((m = re.exec(html))) {
        const back = html.slice(Math.max(0, m.index - 600), m.index);
        const href = [...back.matchAll(/href="(\/(?:memes|photos)\/[^"#?]+)"/g)].pop()?.[1];
        const title = decodeEntities(m[2]).trim();
        if (!title || !href) continue;
        out.push({ img: m[1].replace(/\/(?:newsfeed|square|masonry|list|small)\//, '/original/'), title, link: `https://knowyourmeme.com${href}` });
      }
      await sleep(1500);
    } catch (e) { warn(`knowyourmeme ${url}: ${e.message}`); }
  }
  report.sources.knowyourmeme = out.length;
  return shuffle([...new Map(out.map((x) => [x.link, x])).values()].filter((x) => !seen.kym.has(x.link)));
}

// ------------------------------------------------------------------ weathered texture photos (small, embedded)
async function buildTextures() {
  const out = [];
  await pool(few(config.textureQueries, 6), 3, async (q) => {
    if (out.length >= (QUICK ? 6 : config.textureCount)) return;
    try {
      const cands = (await commonsSearch(q, 'filetype:bitmap', 6, 96)).filter((c) => /jpeg/.test(c.ii.mime || ''));
      for (const c of cands.slice(0, 2)) {
        const r = await fetch(c.ii.thumburl, { headers: { 'User-Agent': UA } });
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 14000) continue;
        out.push({ src: `data:image/jpeg;base64,${buf.toString('base64')}`, q, credit: c.ii.extmetadata?.LicenseShortName?.value });
        break;
      }
    } catch (e) { warn(`texture ${q}: ${e.message}`); }
  });
  report.sources.textures = out.length;
  return out;
}

// ------------------------------------------------------------------ oracle: tarot scans from Commons
const TAROT_ALT = [['fool', 'le fou', 'matto'], ['magician', 'bateleur', 'bagatto'], ['high priestess', 'papesse', 'popess'], ['empress', 'impératrice', 'imperatrice'], ['emperor', 'empereur', 'imperatore'],
  ['hierophant', 'le pape', 'papa'], ['lovers', 'amoureux', 'amanti'], ['chariot', 'carro'], ['strength', 'la force', 'forza', 'fortitude'], ['hermit', 'hermite', 'eremita', 'ermite'], ['wheel of fortune', 'roue de fortune', 'ruota'],
  ['justice', 'giustizia'], ['hanged man', 'le pendu', 'appeso'], ['death', 'la mort', 'morte'], ['temperance', 'tempérance', 'temperanza'], ['devil', 'diable', 'diavolo'], ['tower', 'maison dieu', 'maison-dieu', 'torre'],
  ['star', 'étoile', 'etoile', 'stella'], ['moon', 'la lune', 'luna'], ['sun', 'soleil', 'il sole'], ['judgement', 'judgment', 'jugement', 'giudizio'], ['world', 'le monde', 'mondo']];
async function buildTarot() {
  const out = {};
  const add = (id, url) => { const l = (out[id] ||= []); if (url && !l.includes(url) && l.length < 4) l.push(url); };
  // the 1909 Rider–Waite–Smith deck, by file name
  for (let i = 0; i < DECK.length; i += 50) {
    const batch = DECK.slice(i, i + 50);
    try {
      const j = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', titles: batch.map((c) => `File:${c.rws}`).join('|'), prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: '320', format: 'json', formatversion: '2' })}`);
      const norm = Object.fromEntries((j.query?.normalized || []).map((n) => [n.to, n.from]));
      for (const pg of j.query?.pages || []) {
        const t = norm[pg.title] || pg.title, c = batch.find((x) => `File:${x.rws}` === t || `File:${x.rws}`.replace(/_/g, ' ') === pg.title);
        if (c && pg.imageinfo?.[0]?.thumburl) add(c.id, pg.imageinfo[0].thumburl);
      }
    } catch (e) { warn(`tarot RWS batch ${i}: ${e.message}`); }
    await sleep(100);
  }
  // older decks for the major arcana (Marseille, Visconti-Sforza, Sola Busca…)
  const best = (t) => { let bi = -1, bl = 0; TAROT_ALT.forEach((names, i) => { for (const n of names) if (t.includes(n) && n.length > bl) { bl = n.length; bi = i; } }); return bi; };
  await pool(few(TAROT_ALT.map((n, i) => [n, i]), 2), 3, async ([names, i]) => {
    for (const q of new Set([`tarot ${names[0]}`, `tarot ${names[1]}`, `tarocchi ${names[names.length - 1]}`])) {
      try {
        for (const c of await commonsSearch(q, 'filetype:bitmap', 15, 320)) {
          const t = c.title.toLowerCase();
          if (/rws|rider|waite/.test(t) || !/tarot|tarocc|trionf|trump|carte|card/.test(t) || best(t) !== i) continue;
          if (c.ii.width && c.ii.height && c.ii.height < c.ii.width * 1.25) continue; // single portrait cards only
          add(`M${String(i).padStart(2, '0')}`, c.ii.thumburl);
        }
      } catch (e) { warn(`tarot search ${q}: ${e.message}`); }
      await sleep(100);
    }
  });
  report.sources.tarotCards = Object.keys(out).length;
  report.sources.tarotImages = Object.values(out).reduce((a, l) => a + l.length, 0);
  return { tarot: out };
}
function buildOracle() {
  // sigil, paradigm and ritual are the chaos-magic oracles
  const subs = ['tarot', 'iching', 'sigil', 'dnd', 'paradigm', 'tarot', 'haruspicy', 'ritual', 'dice', 'die'];
  return shuffle(Array.from({ length: want.oracle || 0 }, (_, i) => {
    const seed = Math.floor(rand() * 2 ** 31), sub = subs[i % subs.length];
    return { id: `o${seed.toString(36)}`, cat: 'oracle', sub, seed, question: pick(QUESTIONS), spread: sub === 'tarot' && rand() < 0.5 ? 3 : 1 };
  }));
}

// ------------------------------------------------------------------ vocabulary (definitions from Wiktionary)
async function buildVocab() {
  const list = few(readJSON(path.join(ROOT, 'tools/data/vocab.json')).words.filter((w) => /^[a-z]+$/.test(w)), 12);
  if (OFFLINE) return list.map((w) => ({ w, pos: 'noun', d: `placeholder definition of ${w} for offline testing` }));
  const out = [];
  await pool(list, 4, async (w) => {
    try {
      const j = await fetchJSON(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(w)}`);
      for (const sense of j.en || []) {
        const d = (sense.definitions || []).map((x) => stripTags(x.definition || '')).find((x) => x.length > 8 && !/^(plural|alternative|obsolete|archaic) (of|form|spelling)/i.test(x) && !/^(misspelling|initialism) of/i.test(x));
        if (d) { out.push({ w, pos: sense.partOfSpeech?.toLowerCase(), d: clip(d.replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '(').replace(/\s*\.$/, ''), 160) }); return; }
      }
    } catch (e) { warn(`vocab ${w}: ${e.message}`); }
    await sleep(50);
  });
  report.sources.vocab = out.length;
  return out;
}

// ------------------------------------------------------------------ studio: writing pages and the character creator
function buildStudio() {
  const P = readJSON(path.join(ROOT, 'tools/data/prompts.json'));
  const prompts = shuffle([...P.prompts]), words = shuffle([...(P.rhymeWords || ['moon'])]);
  // in every ten: five prompts, two blank pages, two rhyming dictionaries, one character creator
  const ROTA = ['prompt', 'prompt', 'blank', 'rhyme', 'prompt', 'blank', 'prompt', 'prompt', 'rhyme', 'creator'];
  return Array.from({ length: want.studio || 0 }, (_, i) => {
    const seed = Math.floor(rand() * 2 ** 31), sub = ROTA[i % ROTA.length], sid = `st${seed.toString(36)}`;
    if (sub === 'creator') return { id: sid, cat: 'studio', sub, seed, title: 'Character creator' };
    if (sub === 'blank') return { id: sid, cat: 'studio', sub, seed, title: pick(P.blankTitles) };
    if (sub === 'rhyme') return { id: sid, cat: 'studio', sub, seed, word: words[Math.floor(i / 5) % words.length] };
    return { id: sid, cat: 'studio', sub: 'prompt', seed, prompt: prompts[i % prompts.length] };
  });
}

// ------------------------------------------------------------------ long reads: novels (Gutenberg), poems (PoetryDB), long articles (Wikipedia)
// Gutendex is slow and refuses bursts (HTTP 403), so its requests go one at a time, with a long
// timeout, a pause and retries.
let gutQueue = Promise.resolve(), gutRefusals = 0;
function gutendex(params) {
  const run = async () => {
    // after three refused or timed-out calls in a row, stop asking for the rest of the build
    if (gutRefusals >= 3) throw new Error('gutendex unavailable (refused earlier)');
    const url = `https://gutendex.com/books/?${new URLSearchParams(params)}`;
    for (let a = 0; ; a++) {
      try { const j = await fetchJSON(url, { timeout: 75000, retries: 0 }); gutRefusals = 0; return j; }
      catch (e) {
        if (a >= 2 || (e.status && ![403, 429].includes(e.status) && e.status < 500)) { if (!e.status || e.status === 403 || e.status === 429) gutRefusals++; throw e; }
        await sleep(8000 * (a + 1));
      }
    }
  };
  const p = gutQueue.then(() => sleep(3000)).then(run);
  gutQueue = p.catch(() => {});
  return p;
}
// A Project Gutenberg text by ebook id (and the URL Gutendex or the catalog gave, if any). When
// www.gutenberg.org is down (its maintenance page answers 503), the rest of the build takes the same
// files from Project Gutenberg's mirrors, in their directory layout (1342 -> 1/3/4/1342/1342-0.txt);
// a mirror that fails other than with a 404 is not asked again.
const GUT_MIRRORS = ['https://aleph.gutenberg.org', 'https://gutenberg.pglaf.org', 'https://mirrors.xmission.com/gutenberg'];
const gutDir = (id) => { const s = String(id); return s.length === 1 ? `0/${s}` : `${s.slice(0, -1).split('').join('/')}/${s}`; };
let gutDown = false;
const deadMirrors = new Set();
async function gutText(id, url, opts = {}) {
  if (!gutDown) {
    try { return await fetchText(url || `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`, opts); } catch (e) {
      if (e.status && e.status < 500) throw e;
      if (!gutDown) { gutDown = true; warn(`gutenberg.org unavailable (${e.message}): texts come from its mirrors for the rest of the build`); }
    }
  }
  let last = null;
  for (const m of GUT_MIRRORS) {
    if (deadMirrors.has(m)) continue;
    for (const f of [`${id}-0.txt`, `${id}.txt`]) {
      try { return await fetchText(`${m}/${gutDir(id)}/${f}`, { ...opts, timeout: Math.min(opts.timeout || 30000, 30000), retries: 0 }); } catch (e) {
        last = e;
        if (e.status === 404) continue;
        deadMirrors.add(m); warn(`gutenberg mirror ${m}: ${e.message}`); break;
      }
    }
  }
  throw last || new Error('no gutenberg mirror left');
}
const gutTextUrl = (b) => { const f = b.formats || {}; const k = Object.keys(f).filter((x) => x.startsWith('text/plain') && !f[x].endsWith('.zip')).sort((a) => (/utf-8/i.test(a) ? -1 : 1))[0]; return k && f[k]; };
// the body of a Project Gutenberg plain-text file, without licence, italics marks or footnote markers
function gutBody(t) {
  t = t.replace(/\r/g, '');
  const s0 = t.search(/\*\*\* ?START OF [^\n]*\n/i), s1 = t.search(/\*\*\* ?END OF /i);
  if (s0 >= 0) t = t.slice(t.indexOf('\n', s0) + 1, s1 > s0 ? s1 : undefined);
  return t.replace(/_/g, '').replace(/\[(?:FN#|Footnote )?\d+\]/g, '');
}

// ---- classic erotica (tools/data/erotica.mjs)
const eroNorm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const eroHas = (s, phrase) => ` ${eroNorm(s)} `.includes(` ${eroNorm(phrase)} `);
const eroOk = (text, pk = {}, soft = false, light = false) => { const s = pk.allow ? text.replace(new RegExp(pk.allow.source, 'gi'), ' ') : text; return !eroticaHardBan.test(s) && !(soft && (light ? eroticaLightBan : eroticaSoftBan).test(s)); };
const eroSensual = (text) => new Set((text.match(eroticaSensual) || []).map((w) => w.toLowerCase().slice(0, 5))).size;
const isNote = (p) => /^\[?(?:footnote|fn#|illustration|note:|transcriber)/i.test(p);
// prose: from the paragraph holding `at`, `n` paragraphs (or through the one holding `to`)
function eroProse(paras, pk) {
  const ats = [].concat(pk.at);
  for (let s = 0; s < paras.length; s++) if (ats.some((a) => eroHas(paras[s], a))) { const r = proseRun(paras, s, pk); if (r) return r; }
  return null;
}
function proseRun(paras, s, pk) {
  const run = [];
  for (let i = s; i < paras.length && run.length < (pk.n || 5); i++) {
    if (isNote(paras[i])) continue;
    if (run.length && /^[^a-z]{1,160}$/.test(paras[i]) && /\b(?:STORY|CHAPTER|BOOK|PART|DAY|LETTER|CANTO|NIGHT|TALE|SONG)\b|^[IVXLC\d]+\.?$/.test(paras[i])) break; // the next chapter or story
    run.push(paras[i]);
    if (pk.to && eroHas(paras[i], pk.to)) break;
  }
  if (pk.to && !run.some((p) => eroHas(p, pk.to))) return null;
  return run.join(' ').length >= 400 ? run : null;
}
// verse: from the line holding `at` (the poem's line, not its title) to the line holding `to`
function eroVerse(lines, pk) {
  const ats = [].concat(pk.at);
  const hits = lines.map((l, i) => (ats.some((a) => eroHas(l, a)) ? i : -1)).filter((i) => i >= 0);
  // a contents entry or a title can hold the same words: try each start until one reads through
  for (const s of hits.filter((i, k) => !(hits[k + 1] - i <= 4))) { const r = verseRun(lines, s, pk); if (r) return r; }
  return null;
}
function verseRun(lines, s, pk) {
  const ind = (l) => l.match(/^\s*/)[0].length, base = ind(lines[s]), out = [];
  let blank = 0, end = -1;
  for (let i = s; i < lines.length && out.filter(Boolean).length < (pk.max || 100); i++) {
    const raw = lines[i];
    if (!raw.trim()) { if (++blank >= 3) break; continue; }
    if (base > 1 && ind(raw) < base) break;
    const text = raw.trim().replace(/\s{2,}\d+$/, '');
    if (!blank && out.length && ind(raw) > base + 1 && /^[a-z]/.test(text)) out[out.length - 1] += ` ${text}`; // a wrapped long line
    else { if (blank && out.length) out.push(''); out.push(text); }
    blank = 0;
    if (end < 0 && pk.to && eroHas(out[out.length - 1], pk.to)) end = out.length + (pk.plus || 0);
    if (end >= 0 && out.filter(Boolean).length >= end - out.slice(0, end).filter((x) => !x).length) break;
  }
  if (pk.to && end < 0) return null;
  while (out.length && !out[out.length - 1]) out.pop();
  return out.length >= 4 ? out : null;
}
// chapter:verse ranges ("1:2 Let him kiss me…"), in the book that holds the work's `at` words
function eroVerses(text, w, pk) {
  const m = new RegExp(eroNorm(w.at).split(' ').join('\\W+'), 'i').exec(text);
  if (!m) return null;
  const start = text.lastIndexOf('1:1', m.index);
  const re = /(?:^|\s)(?:\d+:)?(\d+):(\d+)\s+/g, marks = [];
  re.lastIndex = Math.max(0, start < 0 ? m.index - 200 : start - 1);
  let x;
  while ((x = re.exec(text))) {
    const c = +x[1], v = +x[2];
    if (marks.length && c === 1 && v === 1) break; // the next book
    marks.push({ c, v, at: x.index + x[0].length, from: x.index });
    if (marks.length > 400) break;
  }
  const [c1, v1, c2, v2] = pk.verses, key = (c, v) => c * 1000 + v;
  const lines = marks.map((mk, i) => ({ k: key(mk.c, mk.v), t: text.slice(mk.at, marks[i + 1]?.from ?? mk.at + 600).replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.k >= key(c1, v1) && l.k <= key(c2, v2)).map((l) => l.t);
  return lines.length >= Math.min(4, key(c2, v2) - key(c1, v1) + 1) ? lines : null;
}
// random excerpts inside `span`: verse runs of 8–28 lines, or 2–5 paragraphs of prose
function eroAuto(body, w, a) {
  const out = [], [f0, f1] = a.span || [0, 1], tries = 500, min = a.min || 4, cands = [];
  // of the candidates that pass, keep the most sensual (a few of the best, in a random order)
  const best = (key) => { cands.sort((x, y) => y.score - x.score); for (const c of shuffle(cands.slice(0, Math.max(a.count, Math.ceil(a.count * 1.6))))) if (out.length < a.count && !out.some((o) => o[key][0] === c.x[key][0])) out.push(c.x); return out; };
  if (a.prose || w.kind === 'novel') {
    const paras = body.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter((p) => p && !isNote(p));
    const i0 = Math.floor(paras.length * f0), i1 = Math.floor(paras.length * f1);
    const isHead = (p) => p.length <= 70 && !/[.!?,;:]["”’)]*$/.test(p) && /^[^a-z]*[A-Z]/.test(p) && (p === p.toUpperCase() || !/[.!?]/.test(p));
    // a collection of short titled pieces (songs, epigrams): whole pieces; otherwise runs of 2–5 paragraphs
    const secs = [];
    for (let i = i0; i < i1; i++) if (isHead(paras[i])) { const txt = []; for (let j = i + 1; j < i1 && !isHead(paras[j]); j++) txt.push(paras[j]); if (txt.length) secs.push({ title: paras[i], paras: txt.slice(0, 6), i }); }
    const pieces = secs.length >= 8 ? secs : null;
    for (let t = 0; t < tries && cands.length < a.count * 5; t++) {
      let run, title, i, k;
      if (pieces) ({ paras: run, title, i } = pieces[Math.floor(rand() * pieces.length)]), (k = run.length + 1);
      else {
        i = i0 + Math.floor(rand() * Math.max(1, i1 - i0 - 2)); k = 2 + Math.floor(rand() * 4);
        run = paras.slice(i, i + k);
        if (run.some((p) => p.length < 40 || isHead(p))) continue;
      }
      const txt = run.join(' ');
      if (txt.length < (pieces ? 250 : 500) || txt.length > 3600) continue;
      const score = eroSensual(txt);
      if (!eroOk(`${title || ''} ${txt}`, a, true, w.light) || !eroOk(`${paras[i - 1] || ''} ${paras[i + k] || ''}`) || score < (pieces ? Math.min(3, min) : min)) continue;
      const nice = title && title.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase()).replace(/(?!^)\b(Of|The|And|To|In|On|A|An|At|For|By|With)\b/g, (x) => x.toLowerCase());
      if (!cands.some((o) => o.x.paras[0] === run[0])) cands.push({ score, x: { paras: run, title: nice || undefined } });
    }
    return best('paras');
  }
  // verse: blocks of short, capitalised lines between headings
  const L = body.split('\n'), i0 = Math.floor(L.length * f0), i1 = Math.floor(L.length * f1);
  const verse = (l) => { const t = l.trim(); return t.length > 0 && t.length <= 72 && /^["“‘'(]?[A-Z]/.test(t) && !/^[^a-z]+$/.test(t); };
  for (let t = 0; t < tries && cands.length < a.count * 5; t++) {
    let i = i0 + Math.floor(rand() * Math.max(1, i1 - i0 - 30));
    while (i < i1 && !(verse(L[i]) && (!L[i - 1]?.trim() || /[.!?;:]\s*$/.test(L[i - 1])))) i++;
    const run = [];
    for (let j = i; j < i1 && run.filter(Boolean).length < 28; j++) {
      const s = L[j].trim().replace(/\s{2,}\d+$/, '');
      if (!s) { if (run.length && run[run.length - 1] !== '') run.push(''); if (!L[j + 1]?.trim()) break; continue; }
      if (!verse(L[j])) break;
      run.push(s);
    }
    while (run.length && (!run[run.length - 1] || (run.filter(Boolean).length > 8 && !/[.!?;]\s*$/.test(run[run.length - 1])))) run.pop();
    const txt = run.join(' ');
    const score = eroSensual(txt);
    if (run.filter(Boolean).length < 8 || !eroOk(txt, a, true, w.light) || !eroOk(L.slice(Math.max(0, i - 6), i).join(' ')) || score < min) continue;
    if (!cands.some((o) => o.x.lines[0] === run[0])) cands.push({ score, x: { lines: run } });
  }
  return best('lines');
}
// whole tales from a collection: the sections between its headings, the most sensual first. Every word
// of a tale must pass the hard ban and the tale ban (no girls, maids, virgins, lads, children in it).
function eroTales(body, w, o) {
  const paras = body.split(/\n\s*\n/).map((p) => (o.verse ? p.trim() : p.replace(/\s*\n\s*/g, ' ').trim())).filter((p) => p && !isNote(p));
  const isHead = (p) => p.length <= 90 && !p.includes('\n') && !/[,;:]["”’)]*$/.test(p) && /^[^a-z]*[A-Z]/.test(p) && (p === p.toUpperCase() || /^(?:novel|tale|story|nouvelle|the \w+ (?:tale|story))\b/i.test(p));
  const heads = []; paras.forEach((p, i) => { if (isHead(p)) heads.push(i); });
  const tales = [];
  for (let h = 0; h < heads.length; h++) {
    const i = heads[h], j = heads[h + 1] ?? paras.length, run = paras.slice(i + 1, j);
    if (!run.length) continue;
    const txt = run.join(' '), score = eroSensual(txt);
    if (txt.length < 1500 || txt.length > 16000 || !eroOk(`${paras[i]} ${txt}`) || eroticaTaleBan.test(txt) || eroticaTaleBan.test(paras[i]) || score < (o.min || 6)) continue;
    // a tale's own title, or (for "NOVEL III." and the like) the opening of its rubric
    const plain = /^(?:novel|tale|story|nouvelle|chapter)?\s*[ivxlc\d]+\.?$/i.test(paras[i].trim());
    const title = plain ? clip(run[0].replace(/^[-–—\s]+/, '').split(/(?<=[.;])\s/)[0], 90) : paras[i].toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
    tales.push({ score: score / Math.sqrt(txt.length / 1000), x: o.verse ? { lines: run.join('\n\n').split('\n').map((l) => l.trim()), title } : { paras: run, title } });
  }
  tales.sort((a, b) => b.score - a.score);
  return shuffle(tales.slice(0, Math.ceil(o.count * 1.5))).slice(0, o.count).map((t) => t.x);
}
// Project Gutenberg's catalog, the feed it offers for programs (pg_catalog.csv), for when Gutendex is
// down: fetched at most once a build, and only then. Its rows have no download counts, so the
// works' own title and author patterns pick the book.
let gutCatalog = null;
function parseCSV(s) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
async function gutCatalogFind(w) {
  gutCatalog ||= fetchText('https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv', { timeout: 180000, retries: 1 }).then((t) => {
    const [head, ...rows] = parseCSV(t), col = (n) => head.indexOf(n);
    const [id, type, title, lang, authors] = ['Text#', 'Type', 'Title', 'Language', 'Authors'].map(col);
    return rows.filter((r) => r[type] === 'Text' && /\ben\b/.test(r[lang] || '')).map((r) => ({ id: +r[id], title: (r[title] || '').replace(/\s+/g, ' '), authors: (r[authors] || '').split(';').map((a) => ({ name: a.trim() })) }));
  });
  gutCatalog.catch(() => { gutCatalog = null; });
  const all = await gutCatalog;
  return { results: all.filter((b) => (!w.title || w.title.test(b.title)) && (!w.author || b.authors.some((a) => w.author.test(a.name)))).slice(0, 12) };
}
async function buildErotica() {
  const posts = [], per = {}, books = {};
  for (const w of eroticaWorks) {
    // known ebook ids first (each must still carry the right Title: line), then Gutendex
    const tried = new Set();
    let got = [], misses = [], used = null;
    const attempt = async (c) => {
      tried.add(c.id);
      let raw;
      try { raw = await gutText(c.id, c.url, { timeout: 60000, retries: 1 }); } catch (e) { misses = [`#${c.id}: ${e.message}`]; return false; }
      const head = (raw.slice(0, 4000).match(/^Title:\s*(.+)$/m) || [])[1] || '';
      if (!c.listed && w.title && !w.title.test(head)) { misses = [`#${c.id} is "${clip(head, 60)}", not this work`]; return false; }
      const body = gutBody(raw), paras = body.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean), lines = body.split('\n');
      const base = { book: w.book || c.title || head, author: w.by, year: w.year, url: `https://www.gutenberg.org/ebooks/${c.id}`, source: 'Project Gutenberg', topic: 'erotica', erotica: true };
      const out = [], miss = [];
      for (const pk of w.picks || []) {
        const kind = pk.kind || w.kind;
        const res = pk.verses ? eroVerses(body, w, pk) : kind === 'poem' ? eroVerse(lines, pk) : eroProse(paras, pk);
        if (!res) { miss.push(`"${pk.title}" not found in #${c.id}`); continue; }
        if (!eroOk(res.join(' '), pk)) { miss.push(`"${pk.title}" failed the content check`); continue; }
        out.push({ kind, title: pk.title, ...base, [kind === 'poem' ? 'lines' : 'paras']: res });
      }
      if (w.tales) {
        const tl = eroTales(body, w, w.tales);
        if (!tl.length) miss.push(`no whole tale in #${c.id} passed the content filters`);
        for (const x of tl) out.push({ kind: x.lines ? 'poem' : 'novel', ...base, ...x, tale: true });
      }
      if (w.auto) {
        const auto = eroAuto(body, w, w.auto);
        if (!auto.length) miss.push(`no excerpt in #${c.id} passed the content filters`);
        for (const x of auto) out.push({ kind: x.lines ? 'poem' : 'novel', ...base, ...x, title: x.title || (x.lines ? `from ${base.book}` : base.book) });
      }
      misses = miss;
      if (!out.length) return false;
      got = out; used = `#${c.id} ${head || c.title || ''}`.trim();
      return true;
    };
    let ok = false;
    for (const gid of w.ids || []) if ((ok = await attempt({ id: gid, url: `https://www.gutenberg.org/cache/epub/${gid}/pg${gid}.txt` }))) break;
    if (!ok) {
      // Gutendex, or when it is down (as it often is) Project Gutenberg's own catalog feed
      let j = null, via = 'Gutendex';
      try { j = await gutendex({ search: w.search, languages: 'en' }); } catch (e) { misses.push(`gutendex: ${e.message}`); }
      if (!j && (w.title || w.author)) try { j = await gutCatalogFind(w); via = 'the Gutenberg catalog'; } catch (e) { misses.push(`gutenberg catalog: ${e.message}`); }
      if (j) {
        const fit = (j.results || []).filter((b) => !tried.has(b.id) && (!w.title || w.title.test(b.title)) && (!w.author || (b.authors || []).some((a) => w.author.test(a.name))) && (via !== 'Gutendex' || gutTextUrl(b)))
          .sort((a, b) => (b.download_count || 0) - (a.download_count || 0));
        if (!fit.length && !misses.length) misses = [`not on ${via} ("${w.search}")`];
        for (const b of fit.slice(0, w.multi || 1)) if ((ok = await attempt({ id: b.id, url: gutTextUrl(b) || `https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.txt`, title: b.title, listed: true }))) break;
        if (ok && via !== 'Gutendex') log(`erotica: ${w.key} found through ${via}; pin its id in tools/data/erotica.mjs`);
      }
    }
    for (const m of misses) warn(`erotica ${w.key}: ${m}`);
    per[w.key] = got.length; books[w.key] = used || 'none';
    posts.push(...got);
    log(`erotica: ${w.key} -> ${got.length}${used ? ` (${used})` : ''}`);
  }
  report.sources.erotica = per;
  report.sources.eroticaBooks = books;
  return posts;
}

// ---- contemporary erotica. AO3 refuses servers (it answered the builder with HTTP 418, and sends
// other datacenter traffic to its "bot servers"), so the package no longer fetches it. Instead:
//   the shelf  published contemporary erotica (tools/data/erotica-shelf.mjs): our own lines about
//              each book and a link to its Wikipedia article, never the book's text.
//   AO3 slots  posts the phone fills with an AO3 story it fetched itself (www/js/ao3.js), filtered by
//              the same bans; each carries a shelf book of its own to show when the phone has none.
// Half of the share is each. No shelf book comes back until every one has been shown.
async function shelfLink(w) {
  const terms = w.wiki || `${w.title} ${w.by.replace(/\(.*?\)/g, '')}`;
  try {
    const j = await fetchJSON(wq({ action: 'query', list: 'search', srsearch: terms, srlimit: '5' }));
    const key = eroNorm(w.title.split(':')[0]).split(' ').filter((x) => x.length > 2 && !['the', 'and'].includes(x)).slice(0, 2);
    const hit = (j.query?.search || []).find((r) => key.every((k) => eroNorm(r.title).includes(k))) || (j.query?.search || []).find((r) => eroNorm(r.title).includes(eroNorm(w.by.split(' (')[0]).split(' ').pop()));
    if (hit) return { url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`, wiki: hit.title };
  } catch (e) { warn(`shelf ${w.key}: ${e.message}`); }
  return { url: `https://en.wikipedia.org/w/index.php?${new URLSearchParams({ search: terms })}` };
}
async function buildContemporary() {
  const R = config.reads || {}, n = QUICK ? 4 : R.contemporary ?? 16;
  if (!n) return [];
  const slots = Math.floor(n / 2), books = n;
  // every book passes the bans too; the ones not yet shown first (in random order), then the longest unseen
  const ok = eroticaShelf.filter((w) => { const t = [w.title, w.by, ...w.about, ...w.tags].join(' '); const bad = ao3Ban.test(t) || eroticaHardBan.test(t); if (bad) warn(`shelf ${w.key}: blurb fails the bans`); return !bad; });
  const used = history.shelf || [], fresh = shuffle(ok.filter((w) => !used.includes(w.key)));
  const pick = [...fresh, ...used.map((k) => ok.find((w) => w.key === k)).filter(Boolean)].slice(0, books);
  if (fresh.length < books) warn(`shelf: only ${fresh.length} unshown books for ${books} posts; reusing the longest unseen. Add books to tools/data/erotica-shelf.mjs`);
  const out = [];
  await pool(pick, 3, async (w) => {
    const link = await shelfLink(w);
    out.push({ kind: 'shelf', title: w.title, author: w.by, year: w.year, paras: w.about, tags: w.tags, bookKind: w.kind, shelfKey: w.key, ...link, source: 'The shelf', topic: 'erotica', erotica: true, contemporary: true, shelf: true });
  });
  // the freshest books are shown as themselves; the rest wait behind the AO3 slots (and are only marked
  // as shown, in history, when they are the post itself)
  out.sort((a, b) => pick.findIndex((w) => w.key === a.shelfKey) - pick.findIndex((w) => w.key === b.shelfKey));
  out.slice(out.length - slots).forEach((p) => { p.ao3slot = true; });
  report.sources.contemporary = { shelf: out.length - slots, ao3Slots: slots, linked: out.filter((p) => p.wiki).length };
  log(`contemporary erotica: ${out.length - slots} shelf books, ${slots} AO3 slots (${out.filter((p) => p.wiki).length}/${out.length} linked to Wikipedia)`);
  return out;
}

// Novels, poems and erotica don't depend on the week's Wikipedia picks, and Gutendex is slow, so
// main() starts this first and the rest of the build runs meanwhile.
async function readsPrefetch() {
  const R = config.reads || {}, out = [];
  // novels: popular public-domain books on our themes, excerpts of five paragraphs
  const books = [], noGut = [];
  await pool(few(R.gutenbergTopics, 2), 3, async (topic) => {
    let n = 0;
    try {
      const j = await gutendex({ topic, languages: 'en', sort: 'popular' });
      for (const b of (j.results || []).slice(0, R.booksPerTopic || 4)) {
        const txt = Object.entries(b.formats || {}).find(([k, v]) => k.startsWith('text/plain') && !v.endsWith('.zip'))?.[1];
        if (txt && !books.some((x) => x.id === b.id)) { books.push({ id: b.id, title: b.title, author: (b.authors?.[0]?.name || '').split(', ').reverse().join(' '), year: b.authors?.[0]?.death_year, txt, topic }); n++; }
      }
    } catch (e) { noGut.push(`${topic} (${e.message})`); }
    // known books for the topic (config.reads.knownBooks: [ebook id, title]), checked against their Title: line
    if (!n) for (const [gid, title] of shuffle([...(R.knownBooks?.[topic] || [])]).slice(0, R.booksPerTopic || 4)) {
      if (!books.some((x) => x.id === gid)) books.push({ id: gid, title, expect: title, txt: `https://www.gutenberg.org/cache/epub/${gid}/pg${gid}.txt`, topic });
    }
  });
  if (noGut.length) warn(`gutendex failed for ${noGut.length} novel topics, used known books instead: ${noGut.slice(0, 3).join(', ')}`);
  await pool(shuffle(books).slice(0, QUICK ? 2 : R.books || 30), 3, async (b) => {
    try {
      const raw = await gutText(b.id, b.txt, { timeout: 40000, retries: 1 });
      if (b.expect) {
        const hd = raw.slice(0, 4000), title = (hd.match(/^Title:\s*(.+)$/m) || [])[1] || '';
        if (!eroNorm(title).includes(eroNorm(b.expect))) { warn(`gutenberg #${b.id}: "${clip(title, 60)}" is not ${b.expect}`); return; }
        b.author = (((hd.match(/^Author:\s*(.+)$/m) || [])[1] || '').split(/[,;]| and /)[0] || '').trim();
      }
      const t = gutBody(raw);
      const paras = t.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/_/g, '').trim()).filter(Boolean);
      const good = (p) => p.length > 160 && p.length < 1600 && !/^(chapter|book|part|contents|illustration|\[)/i.test(p) && p.replace(/[^A-Z]/g, '').length < p.length * 0.3;
      const per = R.perBook || 3, start = Math.floor(paras.length * 0.08);
      for (let k = 0, tries = 0; k < per && tries < 60; tries++) {
        const i = start + Math.floor(rand() * Math.max(1, paras.length - start - 6));
        const run = paras.slice(i, i + 5);
        if (run.length < 4 || !run.every(good)) continue;
        out.push({ kind: 'novel', title: b.title.split(/[:;]/)[0], book: b.title.split(/[:;]/)[0], author: b.author, year: b.year, paras: run, url: `https://www.gutenberg.org/ebooks/${b.id}`, source: 'Project Gutenberg', topic: b.topic });
        k++;
      }
    } catch (e) { warn(`gutenberg ${b.id}: ${e.message}`); }
  });
  // whole poems
  try {
    const j = await fetchJSON(`https://poetrydb.org/random/${QUICK ? 20 : R.poemsFetch || 120}`, { timeout: 30000 });
    for (const p of shuffle(j || []).filter((p) => +p.linecount >= 8 && +p.linecount <= (R.poemMaxLines || 70)).slice(0, R.poems || 60)) out.push({ kind: 'poem', title: p.title, author: p.author, lines: p.lines, url: `https://www.google.com/search?q=${encodeURIComponent(`${p.title} ${p.author}`)}`, source: 'PoetryDB' });
  } catch (e) { warn(`poetrydb: ${e.message}`); }
  const [ero, modern] = await Promise.all([buildErotica(), buildContemporary().catch((e) => { warn(`contemporary: ${e.message}`); return []; })]);
  return { out, ero, modern, books: books.length };
}
async function buildReads(wiki, early) {
  const R = config.reads || {}, n = want.read || 0;
  if (!n) return [];
  if (OFFLINE) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(i % 3 === 1 ? { kind: 'poem', title: `Offline poem ${i}`, author: 'Anonymous', lines: Array.from({ length: 14 }, (_, k) => `Placeholder line ${k + 1} of a poem for layout testing`) } : { kind: i % 3 ? 'article' : 'novel', title: `Offline long read ${i}`, book: 'A Test Book', author: 'A. Writer', paras: Array.from({ length: 5 }, (_, k) => `Paragraph ${k + 1}. This is placeholder text for the long reads layout, written so the card has something to fold and unfold. It is never committed.`) });
    // classic erotica fixtures: always shown (no adult flag), flagged erotica
    const ero = { book: 'A Classic of Love', author: 'An Old Poet', year: 1866, source: 'Project Gutenberg', topic: 'erotica', erotica: true, url: 'https://www.gutenberg.org/' };
    out.splice(0, 4, { kind: 'novel', title: 'Offline erotica excerpt', ...ero, paras: Array.from({ length: 4 }, (_, k) => `Paragraph ${k + 1} of a classic erotica excerpt. Placeholder text for the long reads layout; the real package takes a vetted passage from Project Gutenberg.`) },
      { kind: 'poem', title: 'Offline erotic poem', ...ero, lines: Array.from({ length: 12 }, (_, k) => (k % 5 === 4 ? '' : `Placeholder line ${k + 1} of a love poem`)) },
      ...eroticaShelf.slice(0, 2).map((w, k) => ({ kind: 'shelf', title: w.title, author: w.by, year: w.year, paras: w.about, tags: w.tags, bookKind: w.kind, shelfKey: w.key, url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(w.title)}`, source: 'The shelf', topic: 'erotica', erotica: true, contemporary: true, shelf: true, ao3slot: k === 1 })));
    return out.map((x, i) => ({ id: `rd-off-${i}`, cat: 'read', sub: x.kind, ...x }));
  }
  const { out, ero, modern = [], books } = await (early || readsPrefetch());
  // long articles: the first five paragraphs of this week's longest Wikipedia picks
  const long = [...wiki].sort((a, b) => (b.summary?.length || 0) - (a.summary?.length || 0)).slice(0, QUICK ? 3 : R.articles || 30);
  await pool(long, 3, async (w) => {
    try {
      const j = await fetchJSON(wq({ action: 'query', prop: 'extracts', explaintext: '1', exsectionformat: 'plain', titles: w.title, redirects: '1' }));
      const txt = j.query?.pages?.[0]?.extract || '';
      const paras = txt.split(/\n+/).map((p) => p.trim()).filter((p) => p.length > 140 && !/^(See also|References|External links)/.test(p)).slice(0, 5);
      if (paras.length >= 4) out.push({ kind: 'article', title: w.title, author: 'Wikipedia', paras: paras.map((p) => clip(cleanExtract(p), 1400)), url: w.url, source: 'Wikipedia' });
    } catch (e) { warn(`long article ${w.title}: ${e.message}`); }
  });
  // classic erotica: a reserved share, mixed in with the rest (all of it in quick builds, to check every pick)
  const eroN = QUICK ? ero.length : Math.min(ero.length, R.erotica ?? 20), modN = modern.length;
  report.sources.reads = { novels: out.filter((x) => x.kind === 'novel').length, poems: out.filter((x) => x.kind === 'poem').length, articles: out.filter((x) => x.kind === 'article').length, books, erotica: ero.length, tales: ero.filter((x) => x.tale).length, contemporary: modN };
  const mix = [...shuffle(ero).slice(0, eroN), ...modern, ...shuffle(out).slice(0, Math.max(0, n - eroN - modN))];
  return shuffle(mix).map((x) => ({ id: `rd${hashStr(`${x.title}${x.paras?.[0] || x.lines?.[0] || ''}`).toString(36)}`, cat: 'read', sub: x.kind, ...x }));
}


// ------------------------------------------------------------------ game theme kits
const themeDefs = readJSON(path.join(ROOT, 'tools/data/themes.json')).themes;
const KENNEY_NAMES = { 'racing-pack': 'Grand Prix', 'alien-ufo-pack': 'UFO Invasion', 'tiny-dungeon': 'Dungeon Crawl', 'pixel-platformer': 'Pixel World', 'physics-assets': 'Alien Physics', 'shape-characters': 'Shape Folk', 'emotes-pack': 'Emote Storm', 'monster-builder-pack': 'Monster Builder', 'rolling-ball-assets': 'Marble Run', 'platformer-pack-redux': 'Townscape' };
async function commonsSearch(q, extra, limit, width) {
  const j = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: `${q} ${extra}`, gsrnamespace: '6', gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(width), format: 'json', formatversion: '2' })}`);
  return (j.query?.pages || []).map((p) => ({ title: p.title, ii: p.imageinfo?.[0] })).filter((x) => x.ii?.thumburl && /public domain|cc0|cc[- ]by|pd/i.test(x.ii.extmetadata?.LicenseShortName?.value || ''));
}
async function vetSprite(x) {
  try {
    const r = await fetch(x.ii.thumburl, { headers: { 'User-Agent': UA } });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 90000 || !hasTransparentEdges(buf)) return null;
    return { src: x.ii.thumburl, credit: `${clip(stripTags(x.ii.extmetadata?.Artist?.value || 'Unknown'), 40)} · ${x.ii.extmetadata?.LicenseShortName?.value}` };
  } catch { return null; }
}
async function buildThemes() {
  const kits = [];
  await pool(few(themeDefs, 3), 2, async (t) => {
    const sprites = [];
    for (const kw of t.sprites) {
      try {
        const cands = await commonsSearch(kw, 'filemime:image/png', 10, 128);
        let got = 0;
        for (const c of cands) { if (got >= 2) break; const v = await vetSprite(c); if (v && !sprites.some((s) => s.src === v.src)) { sprites.push({ ...v, kw }); got++; } }
      } catch (e) { warn(`theme ${t.id} ${kw}: ${e.message}`); }
      await sleep(120);
    }
    const bgs = [];
    for (const q of t.bg) {
      try { for (const c of (await commonsSearch(q, 'filetype:bitmap', 6, 640)).filter((c) => /jpeg/.test(c.ii.mime || '') && c.ii.width >= c.ii.height * 0.6).slice(0, 2)) bgs.push(c.ii.thumburl); }
      catch (e) { warn(`theme ${t.id} bg ${q}: ${e.message}`); }
    }
    if (sprites.length >= 5) kits.push({ id: t.id, kind: 'commons', name: t.name, hue: t.hue, sprites, bgs });
    log(`theme ${t.id}: ${sprites.length} sprites, ${bgs.length} backgrounds`);
  });
  // Kenney packs bundled with the app are themes too (sprites resolved in the app)
  const kidx = readJSON(path.join(ROOT, 'www/assets/kenney/index.json'), { files: {} });
  const perPack = {};
  for (const [, f] of Object.entries(kidx.files || {})) if (f.cut) perPack[f.pack] = (perPack[f.pack] || 0) + 1;
  for (const [pack, n] of Object.entries(perPack)) if (n >= 6 && KENNEY_NAMES[pack]) kits.push({ id: `k-${pack}`, kind: 'kenney', name: KENNEY_NAMES[pack], pack, hue: hashStr(pack) % 360 });
  report.sources.themes = kits.length;
  return kits;
}
const PROC_A = ['Neon', 'Velvet', 'Feral', 'Gloom', 'Candy', 'Rust', 'Astral', 'Bog', 'Chrome', 'Fever', 'Lunar', 'Moss', 'Static', 'Ember', 'Glitch', 'Opal', 'Swamp', 'Solar', 'Ghost', 'Plasma', 'Coral', 'Obsidian', 'Paper', 'Acid'];
const PROC_B = ['Bestiary', 'Menagerie', 'Critters', 'Goblins', 'Spawn', 'Familiars', 'Creatures', 'Imps', 'Monsters', 'Gremlins', 'Swarm', 'Brood', 'Horde', 'Zoo', 'Kin', 'Mob'];
// Every game gets a different (theme, variant); a theme appears at most once per game type.
function assignThemes(games, kits) {
  const uses = Object.fromEntries(kits.map((k) => [k.id, new Set()]));
  const count = Object.fromEntries(kits.map((k) => [k.id, 0]));
  const procNames = new Set();
  for (const g of games) {
    const free = kits.filter((k) => !uses[k.id].has(g.sub)).sort((a, b) => count[a.id] - count[b.id] || rand() - 0.5);
    if (!free.length || rand() < 0.25) {
      let name; do name = `${pick(PROC_A)} ${pick(PROC_B)}`; while (procNames.has(name) && procNames.size < PROC_A.length * PROC_B.length);
      procNames.add(name);
      g.theme = { proc: true, name, hue: Math.floor(rand() * 360), seed: Math.floor(rand() * 2 ** 31) };
    } else {
      const k = free[0];
      uses[k.id].add(g.sub);
      g.theme = { id: k.id, v: count[k.id]++, name: k.name };
    }
  }
}

// ------------------------------------------------------------------ procedural categories
const GAME_NAMES = {
  garden: 'Garden', plinko: 'Plinko', breakout: 'Breakout', merge: 'Merge', dash: 'Dash', flappy: 'Flap', tetris: 'Tetris', pong: 'Pong', peggle: 'Peg Shot', juggle: 'Juggle',
  platformer: 'Platformer', terraform: 'Terraform', racer: 'Rail Raider', raycast: 'Hell Maze', rocks: 'Rocks', sling: 'Slingshot',
  chess: 'Chess', dice: 'Yacht Dice', cards: 'Joker Hands', monsters: 'Monster Battle', fighter: 'Street Brawl',
  starfox: 'Sky Fox', expedition: 'Expeditions', ski: 'Downhill', graves: 'Grave Merge', survivors: 'Cave Horde', robotron: 'Robo Arena', crokinole: 'Crokinole',
  wordle: 'Five Letters', bee: 'Spelling Hive', wordsearch: 'Word Search', wheel: 'Letter Wheel', hangman: 'Hangman', vocab: 'Vocab Quiz', ladder: 'Word Ladder', t2048: '2048', arrows: 'Arrow Escape', jrpg: 'Crystal Quest', hack: 'Crypt Hack', outland: 'Outland'
};
const ADJ = ['Ember', 'Moss', 'Rust', 'Ochre', 'Clay', 'Amber', 'Dusk', 'Ash', 'Copper', 'Sage', 'Umber', 'Saffron', 'Cedar', 'Flint', 'Honey', 'Basalt', 'Juniper', 'Tangerine', 'Cinder', 'Sienna', 'Lichen', 'Marigold', 'Obsidian', 'Fern', 'Paprika', 'Driftwood', 'Terracotta', 'Pumpkin', 'Gravel', 'Sunset'];
function buildGames() {
  const types = config.gameTypes;
  const posts = [];
  const used = new Set();
  for (let i = 0; i < want.game; i++) {
    const type = types[i % types.length];
    let seed; do seed = Math.floor(rand() * 2 ** 31); while (used.has(seed));
    used.add(seed);
    posts.push({ id: `g${seed.toString(36)}`, cat: 'game', sub: type, seed, title: `${pick(ADJ)} ${GAME_NAMES[type] || type}` });
  }
  return shuffle(posts);
}

const PSYCH_ALGOS = ['julia', 'mandel', 'tunnel', 'plasma', 'moire', 'kaleido', 'flow', 'spiro', 'rings', 'warp', 'sand', 'fluid', 'boids', 'orbits', 'pendulum', 'reaction', 'magnet', 'cloth'];
function buildPsych(quotes, wiki) {
  const lines = quotes.filter((q) => q.text.length <= 180).map((q) => ({ text: q.text, author: q.author }));
  shuffle(lines);
  return Array.from({ length: want.psych }, (_, i) => {
    const seed = Math.floor(rand() * 2 ** 31);
    const q = lines[i % Math.max(1, lines.length)] || { text: 'Look closer.', author: '' };
    return { id: `p${seed.toString(36)}`, cat: 'psych', sub: PSYCH_ALGOS[i % PSYCH_ALGOS.length], seed, quote: q.text, author: q.author };
  });
}


function buildSelfCare() {
  const posts = [];
  const pool = shuffle(selfCare.map((s, i) => ({ s, i })));
  for (let n = 0; n < want.selfcare; n++) {
    const { s: [type, kind, text, extra], i } = pool[n % pool.length];
    const round = Math.floor(n / pool.length);
    posts.push({ id: `s${i}r${round}`, cat: 'selfcare', sub: type, kind, title: pick(selfCareFlavors), text,
      ...(kind === 'timer' ? { dur: extra } : {}), ...(kind === 'breathe' ? { pattern: extra } : {}), hue: Math.floor(rand() * 360) });
  }
  return shuffle(posts);
}



// ------------------------------------------------------------------ offline fixtures (local testing only)
function offlineFixtures() {
  const wiki = [];
  for (const [key, t] of Object.entries(topics.wiki)) {
    t.seeds.forEach((s, i) => wiki.push({ id: `w-off-${key}-${i}`, cat: 'wiki', sub: key, title: s,
      hook: `${s} is a placeholder entry used when the builder runs offline.`,
      summary: `${s} is a placeholder entry used when the builder runs offline. The real package pulls a five-sentence summary from Wikipedia. This text exists so the layout can be tested. It is never committed. Hail Eris.`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.replace(/ /g, '_'))}` }));
  }
  const vids = ['dQw4w9WgXcQ', 'jNQXAC9IVRw', '9bZkp7q19f0', 'kJQP7kiw5Fk'];
  const vk = Object.keys(topics.video);
  const video = Array.from({ length: 40 }, (_, i) => ({ id: `v-off-${i}`, cat: 'video', sub: vk[i % vk.length], vid: vids[i % vids.length], title: `Offline test video ${i}`, channel: 'Test', dur: i % 2 ? '3:12' : '0:45', short: !(i % 2), date: `${2007 + (i % 14)}-0${1 + (i % 9)}-1${i % 10}` }));
  const web = Array.from({ length: 30 }, (_, i) => ({ id: `web-off-${i}`, cat: 'web', sub: ['hn', 'substack', 'reddit'][i % 3], source: ['Hacker News', 'Substack', 'r/occult'][i % 3], title: `Offline test link ${i}`, url: 'https://news.ycombinator.com/', excerpt: 'Placeholder excerpt for layout testing. The real package fills this from the article.', meta: '123 points' }));
  // comics: a three-panel placeholder strip (works offline); a webcomic, a classic Sunday page, an adult one
  const strip = (hue, label) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="320" viewBox="0 0 900 320"><rect width="900" height="320" fill="hsl(${hue},40%,92%)"/>${[0, 1, 2].map((k) => `<rect x="${12 + k * 296}" y="12" width="280" height="296" fill="#fff" stroke="#222" stroke-width="4"/><circle cx="${152 + k * 296}" cy="${150 - k * 12}" r="${40 + k * 14}" fill="hsl(${hue + k * 40},55%,62%)"/>`).join('')}<text x="450" y="292" font-family="serif" font-size="26" text-anchor="middle" fill="#222">${label}</text></svg>`)}`;
  const comics = [
    { source: 'Wondermark', title: 'Offline webcomic', excerpt: 'Placeholder alt text for a webcomic.', date: '2026-10-20' },
    { source: 'Little Nemo in Slumberland', title: 'Offline classic strip', excerpt: 'Winsor McCay · 1905', date: '1905', classic: true },
    { source: 'Oglaf', title: 'Offline adult comic', excerpt: 'Placeholder for an adult comic (shown only with the adult toggle).', date: '2026-10-18', nsfw: true }
  ].map((c, i) => ({ id: `web-off-c${i}`, cat: 'web', sub: 'comic', url: 'https://commons.wikimedia.org/', img: strip(30 + i * 110, c.title), ...c }));
  web.push(...comics);
  const quotes = fallbackQuotes.map(([author, text]) => ({ author, text }));
  return { wiki, video, web, quotes, commons: [], kym: [] };
}

// ------------------------------------------------------------------ main
async function main() {
  // helpers and state for the builder modules (memes, power, products, images)
  const K = { ABBR, ADJ, BROWSER_UA, DECK, GAME_NAMES, KENNEY_NAMES, OFFLINE, ONLY, OUT, PROC_A, PROC_B, PSYCH_ALGOS, QUESTIONS, QUICK, ROOT, TAROT_ALT, UA, WIKI_API, aiMarked, args, assignThemes, avgDwell, buildComics, buildErotica, buildGames, buildNews, buildOracle, buildPsych, buildQuotes, buildReads, buildSelfCare, buildSprites, buildStudio, buildTarot, buildTextures, buildThemes, buildVideos, buildVocab, buildWeb, buildWiki, categoryMembers, cats, classicStrips, cleanExtract, clip, commonsImages, commonsSearch, config, decodeEntities, durSec, extracts, fallbackQuotes, fetchJSON, fetchText, few, fileURLToPath, firstImg, fs, gutBody, gutendex, hasTransparentEdges, hashStr, history, historyPath, id, isoDate, isoWeekId, kymMemes, log, memeImageCount, memeText, memeWeights, moreLike, mulberry32, need, offlineFixtures, ogMeta, parseArgs, parseFeed, parseWikiquote, path, pick, playable, pool, productClassics, productParts, rand, readFeed, readJSON, report, scrapeBlog, seen, selfCare, selfCareFlavors, sentences, shuffle, sleep, stripParens, stripTags, themeDefs, topics, totalPosts, vetSprite, want, warn, wq, writeJSON, ytAge, ytSearch };
  // the images builder comes first: products pick theme-matched sprites with its helpers
  const { buildBackgrounds, tagSprites, moreSprites, matchSprites, spriteGroup } = imagesBuilder(K);
  K.matchSprites = matchSprites; K.spriteGroup = spriteGroup;
  const { buildMemes, buildStrips } = memesBuilder(K), { buildPower } = powerBuilder(K), { buildProducts } = productsBuilder(K), { buildModes } = modesBuilder(K);
  let wiki = [], video = [], web = [], quotes = [], commons = [], kym = [], sprites = [], themes = [], news = [], textures = [], backgrounds = [], oracleData = null;
  // which network sources this build needs (all of them unless --only)
  const pics = need('game', 'product');
  const readsEarly = !OFFLINE && need('read') && want.read ? readsPrefetch() : null;
  readsEarly?.catch(() => {});
  if (OFFLINE) {
    ({ wiki, video, web, quotes, commons, kym } = offlineFixtures());
    if (pics) { sprites = tagSprites(await moreSprites()); backgrounds = await buildBackgrounds(); }
  } else {
    if (need('meme', 'psych')) quotes = await buildQuotes();
    if (need('wiki', 'meme', 'read')) wiki = await buildWiki();
    if (need('video')) video = await buildVideos();
    if (need('web')) web = await buildWeb();
    if (need('meme')) { commons = await commonsImages(); kym = await kymMemes(); }
    if (pics) { sprites = tagSprites([...await buildSprites(), ...await moreSprites()]); backgrounds = await buildBackgrounds(); }
    if (need('game')) { themes = await buildThemes(); textures = await buildTextures(); }
    if (need('news')) news = await buildNews();
    if (need('oracle')) oracleData = await buildTarot();
  }
  const power = need('power') ? await buildPower() : [];
  const vocab = need('game') ? await buildVocab() : [];
  const games = buildGames();
  assignThemes(games, themes);
  const all = {
    game: () => games,
    wiki: () => shuffle(wiki),
    video: () => shuffle(video),
    meme: async () => { const strips = await buildStrips(quotes, commons, Math.round(want.meme * (config.strips?.share ?? 0.2))); return shuffle([...strips, ...buildMemes(quotes, wiki, commons, kym).slice(0, want.meme - strips.length)]); },
    product: () => buildProducts(sprites),
    psych: () => buildPsych(quotes, wiki),
    selfcare: () => buildSelfCare(),
    web: () => shuffle(web),
    news: () => news,
    oracle: () => buildOracle(),
    power: () => power,
    studio: () => buildStudio(),
    read: () => buildReads(wiki, readsEarly),
    // Morning and Evening modes (after the regular wiki and videos, so they don't repeat them)
    morning: () => buildModes('morning'),
    evening: () => buildModes('evening')
  };
  const posts = {};
  for (const [k, make] of Object.entries(all)) if (need(k)) posts[k] = await make();
  const counts = Object.fromEntries(Object.entries(posts).map(([k, v]) => [k, v.length]));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const estHours = Object.entries(counts).reduce((s, [k, n]) => s + (cats[k].pct ? n * cats[k].dwellSec : 0), 0) / 3600;

  for (const [k, n] of Object.entries(counts)) if (want[k] && n < want[k] * 0.6) warn(`category ${k} is short: ${n}/${want[k]}`);
  report.wanted = want;

  let pkgId = id;
  const index = readJSON(path.join(OUT, 'index.json'), { packages: [] });
  if (!args.id) { let n = 1; while (index.packages.some((p) => p.id === pkgId)) pkgId = `${id}-${++n}`; }
  const dir = path.join(OUT, pkgId);
  const files = {};
  for (const [k, v] of Object.entries(posts)) { files[k] = `${k}.json`; writeJSON(path.join(dir, files[k]), v); }

  if (sprites.length) writeJSON(path.join(dir, 'sprites.json'), sprites);
  if (themes.length) writeJSON(path.join(dir, 'themes.json'), themes);
  if (textures.length) writeJSON(path.join(dir, 'textures.json'), textures);
  if (backgrounds.length) writeJSON(path.join(dir, 'backgrounds.json'), backgrounds);
  if (oracleData) writeJSON(path.join(dir, 'tarot.json'), oracleData);
  if (vocab.length) writeJSON(path.join(dir, 'vocab.json'), vocab);
  const prompt = fs.readFileSync(path.join(ROOT, 'packages/prompt.md'), 'utf8');
  const manifest = {
    id: pkgId, title: `The Feed · ${pkgId}`, created: new Date().toISOString(), offline: OFFLINE || undefined, quick: QUICK || undefined, only: ONLY ? [...ONLY] : undefined,
    total, counts, estHours: +estHours.toFixed(1),
    categories: Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, { label: c.label, pct: c.pct }])),
    topics: {
      wiki: Object.fromEntries([...Object.entries(topics.wiki), ...Object.values(topics.modes || {}).flatMap((m) => Object.entries(m.wiki || {}))].map(([k, t]) => [k, t.label])),
      video: Object.fromEntries([...Object.entries(topics.video), ...Object.values(topics.modes || {}).flatMap((m) => Object.entries(m.video || {}))].map(([k, t]) => [k, t.label])),
      quote: { uplift: 'Morning quotes', introspect: 'Night thoughts' },
      game: Object.fromEntries(config.gameTypes.map((t) => [t, GAME_NAMES[t] || t])),
      web: { hn: 'Hacker News', site: 'Sites', comic: 'Comics', reddit: 'Reddit' },
      oracle: { tarot: 'Tarot', iching: 'I Ching', dnd: 'Adventurer', haruspicy: 'Haruspicy', dice: 'Dice', die: 'One die', sigil: 'Sigil', paradigm: 'Paradigm shift', ritual: 'Random ritual' },
      studio: { prompt: 'Writing prompt', blank: 'Blank page', rhyme: 'Rhyming dictionary', creator: 'Character creator' },
      read: { novel: 'Novels', poem: 'Poems', article: 'Articles' },
      news: Object.fromEntries(Object.entries(config.news.groups).map(([k, g]) => [k, g.label]))
    },
    files, sprites: sprites.length ? 'sprites.json' : undefined, themes: themes.length ? 'themes.json' : undefined, textures: textures.length ? 'textures.json' : undefined, backgrounds: backgrounds.length ? 'backgrounds.json' : undefined, oracle: oracleData ? 'tarot.json' : undefined, vocab: vocab.length ? 'vocab.json' : undefined, prompt, report
  };
  writeJSON(path.join(dir, 'manifest.json'), manifest, true);

  if (!OFFLINE && (QUICK || ONLY)) log('test build (--quick/--only): index.json and history.json left alone');
  else if (!OFFLINE) {
    index.packages = index.packages.filter((p) => p.id !== pkgId);
    index.packages.push({ id: pkgId, title: manifest.title, created: manifest.created, total, counts, estHours: manifest.estHours });
    index.packages.sort((a, b) => a.created.localeCompare(b.created));
    index.latest = pkgId;
    writeJSON(path.join(OUT, 'index.json'), index, true);
    const add = (k, vals) => { history[k] = [...new Set([...(history[k] || []), ...vals])]; };
    const modePosts = [...(posts.morning || []), ...(posts.evening || [])];
    add('wiki', [...posts.wiki, ...modePosts.filter((p) => p.cat === 'wiki')].map((p) => p.id.slice(1)));
    add('video', [...posts.video, ...modePosts.filter((p) => p.cat === 'video')].map((p) => p.vid));
    add('web', posts.web.map((p) => p.url));
    add('memeImg', posts.meme.filter((p) => p.sub === 'remix').flatMap((p) => p.imgs || [p.img]));
    add('kym', posts.meme.filter((p) => p.sub === 'kym').map((p) => p.link));
    add('product', posts.product.map((p) => p.name));
    add('news', posts.news.map((p) => p.url));
    { const shown = posts.read.filter((p) => p.shelf && !p.ao3slot).map((p) => p.shelfKey); history.shelf = [...(history.shelf || []).filter((k) => !shown.includes(k)), ...shown]; } // a book shown again goes to the back
    writeJSON(historyPath, history);
  }
  log(`Wrote ${dir}: ${total} posts, ~${estHours.toFixed(1)} h`, counts);
  if (report.warnings.length) log(`${report.warnings.length} warnings (see manifest.report)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
