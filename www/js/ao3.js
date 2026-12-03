// Contemporary erotica from Archive of Our Own, fetched by the phone itself. AO3 turns away servers,
// so the package can't bring these: it brings "AO3 slots" instead (read posts marked ao3slot, each
// with a shelf book of its own to show meanwhile), and the app, when it is online, reads two pages of
// AO3's public listing of explicit original work and fills the slots from them. Only what the listing
// shows is kept (title, author, the author's summary, tags, length), filtered by the same bans as the
// package (erotica-filter.js); the story itself stays on AO3, a tap away.
//
// Light on AO3: at most two listing pages, at most every twelve hours, through the phone's own HTTP
// (CapacitorHttp, with the WebView's user agent). A web build has no native HTTP and keeps the books.
import { parseAO3Listing, ao3Ban, eroticaHardBan } from './erotica-filter.js';

const AO3 = 'https://archiveofourown.org', KEY = 'thefeed.ao3.v1', EVERY = 12 * 3600e3, KEEP = 120;
const SORTS = ['kudos_count', 'revised_at', 'hits'];
const native = () => !!(window.Capacitor?.isNativePlatform?.() && window.Capacitor.nativePromise);
const clear = (w) => w && !ao3Ban.test(`${w.title} ${(w.paras || []).join(' ')} ${(w.tags || []).join(' ')}`) && !eroticaHardBan.test(`${w.title} ${(w.paras || []).join(' ')} ${(w.tags || []).join(' ')}`);

// { at: last fetch, round, works: [unused works], seen: [ids ever given out], slots: { postId: work | false } }
let st = {};
try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; }
st.works = (st.works || []).filter(clear); // a newer app may judge more strictly than the one that fetched them
st.seen ||= []; st.slots ||= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage full or blocked: the slots show their books */ } };

async function get(url) {
  const r = await window.Capacitor.nativePromise('CapacitorHttp', 'request', {
    url, method: 'GET', responseType: 'text', connectTimeout: 20000, readTimeout: 30000,
    headers: { 'User-Agent': navigator.userAgent, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en' }
  });
  if (r?.status !== 200 || typeof r.data !== 'string') throw new Error(`AO3 answered ${r?.status}`);
  return r.data;
}

let busy = null;
// fetch more works when the stock is low or twelve hours old; safe to call often
export function refreshAO3({ force = false } = {}) {
  if (!native() || !navigator.onLine || busy) return busy;
  const age = Date.now() - (st.at || 0); // never more than once in half an hour, even when the stock runs out
  if (age < 1800e3 || (!force && age < EVERY && st.works.length >= 6)) return null;
  busy = (async () => {
    // a different sort each time, and further down the lists as the rounds go on, so the works keep changing
    const round = (st.round = (st.round || 0) + 1), sort = SORTS[round % SORTS.length], page = 1 + ((Math.floor(round / SORTS.length) * 2) % 10);
    const seen = new Set([...st.seen, ...st.works.map((w) => w.ao3)]);
    let got = 0;
    for (const pg of [page, page + 1]) {
      const url = `${AO3}/tags/${encodeURIComponent('Original Work')}/works?${new URLSearchParams({ 'work_search[sort_column]': sort, 'work_search[language_id]': 'en', 'work_search[rating_ids]': '13', 'work_search[complete]': 'T', page: String(pg) })}`;
      try {
        for (const w of parseAO3Listing(await get(url), AO3)) if (!seen.has(w.ao3) && clear(w)) { seen.add(w.ao3); st.works.push(w); got++; }
      } catch (e) { console.warn('ao3', e.message || e); break; }
      await new Promise((r) => setTimeout(r, 3000));
    }
    st.at = Date.now(); st.works = st.works.slice(-KEEP); save();
    return got;
  })().finally(() => { busy = null; });
  return busy;
}

// the AO3 work for a slot post: the same one every time the post is drawn, a new one for each new
// slot while the stock lasts. A slot drawn while there is none keeps its book (false), so a card
// never changes under the reader.
export function ao3For(p) {
  if (!p?.ao3slot) return null;
  if (p.id in st.slots) return st.slots[p.id] || null;
  if (!native()) return null;
  const w = st.works.shift() || false;
  st.slots[p.id] = w;
  if (w) st.seen = [...st.seen, w.ao3].slice(-3000);
  const ids = Object.keys(st.slots);
  if (ids.length > 400) for (const k of ids.slice(0, ids.length - 400)) delete st.slots[k];
  save();
  if (st.works.length < 4) refreshAO3({ force: true });
  return w || null;
}
