// Post renderers, laid out like a social feed: header (avatar, handle, context),
// full-width media, an action row, then the caption. Heavy content (iframes,
// canvases) is created in card._activate() and torn down in card._deactivate().
import { el, toast, fmtDur, copyText } from './util.js';
import { settings, setMark, marks, CAT_LABEL } from './state.js';
import * as favs from './favs.js';
import { setImg } from './images.js';
import { productSVG } from './productart.js';
import { GAMES, GAME_HINT, GAME_NAMES } from './games/all.js';
import { MUTATORS } from './games/engine.js';
import { Psych } from './psych.js';
import { icon } from './icons.js';
import { actionSheet } from './sheet.js';
import { saveFromPost } from './save.js';
import { renderMeme } from './memes.js';
import * as stats from './stats.js';
import { oracleMedia, oracleLabel } from './oracle.js';
import { powerBody } from './power.js';
import { writingBody, creatorMedia } from './studio.js';
import { rhymeBody } from './rhymes.js';
import { readBody } from './reads.js';
import { ao3For } from './ao3.js';
import { mindView, quoteView, MIND_HANDLE } from './mindful.js';
import { pitView } from './authorpit.js';
import { bladeCard } from './bladeview.js';

const TOPIC_COLOR = {
  humanbody: '#e58f7a', neuro: '#9b8ad8', nootropics: '#6fb38a', breath: '#6fb0c9', mystic: '#a283c4', dreams: '#6d7fc4', scifi: '#4fa3a8',
  music: '#e8742a', literature: '#c9952b', science: '#8a9a52', history: '#c4623a', transgressive: '#d06a8c', mysteries: '#6d9bb0', occult: '#a283c4',
  animals: '#d8a25a', retrogaming: '#5b9aa9', vintagescifi: '#a77bd0', theory: '#d9b26f', math: '#5b8fd0', biology: '#5fa86a', offbeat: '#c98a3a'
};
const TOPIC_GLYPH = { humanbody: '♡', neuro: '✧', nootropics: '❀', breath: '∾', mystic: '☉', dreams: '☾', scifi: '✦', music: '♫', literature: '¶', science: '∿', history: '⌛', transgressive: '✶', mysteries: '?', occult: '☉', theory: '𝄞', math: '∑', biology: '❦', offbeat: '⚘' };
const CAT_FACE = { blade: ['◫', '#2a3440'], pit: ['✒', '#5a3a6a'], news: ['◉', '#8a2b2b'], garden: ['✿', '#6aa86a'], game: ['◐', '#5e6b3a'], wiki: ['W', '#3a3530'], video: ['▶', '#9b3d1f'], meme: ['☺', '#8c5a3c'], product: ['✦', '#c9952b'], psych: ['✺', '#6d4a8c'], selfcare: ['☘', '#4f7a6f'], web: ['⌘', '#3a5a6a'], read: ['❧', '#6a5a3a'], studio: ['✎', '#3a6a5a'], oracle: ['☯', '#5a3a6a'], power: ['⚔', '#8a4a1a'] };
let soundOn = false;

export function labelOf(post) {
  return post.title || post.name || post.label || post.text || post.quote || post.top || post.vid || post.id;
}
const handleFor = (post, ctx) => {
  switch (post.cat) {
    case 'wiki': return [`wiki.${post.sub}`, `${ctx.topics?.wiki?.[post.sub] || post.sub} · Wikipedia`];
    case 'video': return [post.channel ? post.channel.toLowerCase().replace(/[^\w.]+/g, '').slice(0, 24) || 'tube' : `tube.${post.sub}`, `${ctx.topics?.video?.[post.sub] || 'Video'}${post.dur ? ` · ${post.dur}` : ''}${/^\d{4}/.test(post.date || '') ? ` · ${post.date.slice(0, 4)}` : ''}`];
    case 'game': return post.sub === 'garden' ? ['your.garden', ''] : EXT_GAMES[post.sub] ? EXT_GAMES[post.sub].handle : ['arcade', `${GAME_NAMES[post.sub] || ctx.topics?.game?.[post.sub] || post.sub} · tap to play`];
    case 'meme': return [post.sub === 'kym' ? 'knowyourmeme' : 'meme.lord', post.sub === 'kym' ? 'Know Your Meme' : 'remix'];
    case 'product': return ['infomercial.tv', 'Sponsored · not available in stores'];
    case 'psych': return ['the.trip', `${post.sub} · generative`];
    case 'selfcare': return ['self.care', post.title];
    case 'web': return [post.source?.toLowerCase().replace(/[^\w.]+/g, '').slice(0, 24) || 'web', `${post.sub === 'comic' ? 'Comic' : post.sub === 'hn' ? 'Hacker News' : post.source || 'Web'}${post.date ? ` · ${post.date}` : ''}`];
    case 'news': return [post.source?.toLowerCase().replace(/[^\w.]+/g, '').slice(0, 24) || 'news', `${ctx.topics?.news?.[post.sub] || 'News'}${post.date ? ` · ${post.date}` : ''}`];
    case 'oracle': return ['the.oracle', post.sub === 'sigil' ? 'Sigil maker · chaos magic' : post.sub === 'paradigm' ? 'Paradigm shift · chaos magic' : post.sub === 'ritual' ? 'Random ritual · chaos magic' : `${oracleLabel(post.sub)} · ask, then cast`];
    case 'studio': return ['the.studio', post.sub === 'creator' ? 'Character creator · you star in the games' : post.sub === 'blank' ? 'A blank page · tap ✈ to download' : post.sub === 'rhyme' ? 'Rhyming dictionary · tap ✈ to download' : 'Writing prompt · tap ✈ to download'];
    case 'read': return [post.source?.toLowerCase().replace(/[^\w.]+/g, '').slice(0, 24) || 'longread', `${post.contemporary ? 'Contemporary erotica' : post.erotica ? 'Erotica' : post.kind === 'poem' ? 'Poem' : post.kind === 'novel' ? 'From a novel' : 'Long read'}${post.author ? ` · ${post.author}` : ''}`];
    case 'power': return ['power.scale', post.sub === 'tier' ? 'Tier list · binding in no jurisdiction' : 'Who would win?'];
    case 'mind': return MIND_HANDLE[post.sub] || ['good.morning', ''];
    case 'pit': return ['author.pit', 'Fourteen writers, one book · live'];
    case 'blade': return ['blade.view', 'City feed · live'];
    case 'quote': return [post.mode === 'evening' ? 'night.thoughts' : 'morning.pages', `${post.author} · Wikiquote`];
    default: return [post.cat, ''];
  }
};

// ------------------------------------------------ shared chrome
function header(post, ctx) {
  const [handle, sub] = handleFor(post, ctx);
  const [g, bg] = post.sub === 'garden' && post.cat === 'game' ? CAT_FACE.garden : post.cat === 'wiki' ? [TOPIC_GLYPH[post.sub] || 'W', TOPIC_COLOR[post.sub] || '#3a3530'] : post.cat === 'mind' || post.cat === 'quote' ? (post.mode === 'evening' ? ['☾', '#5b4a78'] : ['☀︎', '#e59a6c']) : CAT_FACE[post.cat] || ['•', '#333'];
  const more = el('button.more-btn', { 'aria-label': 'More', html: icon('more') });
  more.onclick = (e) => { e.stopPropagation(); postMenu(post, ctx, more.closest('.post')); };
  return el('div.post-head',
    el('div.avatar', el('span', { style: { background: bg } }, g)),
    el('div.who', el('b', handle, post.cat === 'wiki' || post.cat === 'product' ? el('span.tick', '✓') : null), el('small', sub)),
    more);
}
export function postMenu(post, ctx, card) {
  const link = post.wiki || post.url || post.link || (post.vid ? `https://www.youtube.com/watch?v=${post.vid}` : null);
  const hasMedia = card?.querySelector('.media img, .media canvas, .media svg.art');
  actionSheet(labelOf(post).toString().slice(0, 70), [
    hasMedia && { icon: 'download', label: 'Save image to gallery', run: () => saveFromPost(card) },
    link && { icon: 'send', label: post.wiki ? 'Open the Wikipedia article' : 'Open original', run: () => window.open(link, '_blank') },
    post.cat === 'meme' && post.link && post.link !== link && { icon: 'link', label: 'Image source', run: () => window.open(post.link, '_blank') },
    link && { icon: 'link', label: 'Copy link', run: async () => toast((await copyText(link)) ? 'Link copied' : 'Copy failed') },
    { icon: 'up', label: marks[post.id]?.v === 1 ? 'Clear "more like this"' : 'More like this', run: () => { toast(setMark(post, 1, labelOf(post)) ? 'You will see more like this' : 'Mark cleared'); card?._sync?.(); } },
    { icon: 'down', label: marks[post.id]?.v === -1 ? 'Clear "less like this"' : 'Less like this', run: () => { toast(setMark(post, -1, labelOf(post)) ? 'You will see less like this' : 'Mark cleared'); card?._sync?.(); } }
  ]);
}
function actions(post, ctx, ext) {
  const btn = (cls, ic, label) => el(`button.${cls}`, { 'aria-label': label, html: icon(ic) });
  const fav = btn('fav', 'heart', 'Favorite'), up = btn('up', 'up', 'More like this'), down = btn('down', 'down', 'Less like this'), save = btn('save', 'bookmark', 'Save');
  const share = ext ? btn('share', 'send', 'Open') : null;
  const sync = () => {
    fav.classList.toggle('on', favs.has('fav', post.id));
    save.classList.toggle('on', favs.has('save', post.id));
    up.classList.toggle('on', marks[post.id]?.v === 1);
    down.classList.toggle('on', marks[post.id]?.v === -1);
  };
  fav.onclick = (e) => { e.stopPropagation(); favs.toggle('fav', post, ctx.pkgId); sync(); };
  save.onclick = (e) => { e.stopPropagation(); toast(favs.toggle('save', post, ctx.pkgId) ? 'Saved' : 'Removed from saved'); sync(); };
  up.onclick = (e) => { e.stopPropagation(); toast(setMark(post, 1, labelOf(post)) ? 'More like this' : 'Mark cleared'); sync(); };
  down.onclick = (e) => { e.stopPropagation(); toast(setMark(post, -1, labelOf(post)) ? 'Less like this' : 'Mark cleared'); sync(); };
  if (share) share.onclick = (e) => { e.stopPropagation(); if (typeof ext === 'function') ext(); else window.open(ext, '_blank'); };
  sync();
  const bar = el('div.actions', fav, up, down, share, el('span.spacer'), save);
  bar._sync = sync;
  return bar;
}
function post(cls, p, ctx, { media, body, ext, caption, metaLine, mediaInteractive = false } = {}) {
  const bar = actions(p, ctx, ext);
  const card = el(`article.post.${cls}`, header(p, ctx), media || null, body || null, bar, caption || null, metaLine ? el('div.meta-line', metaLine) : null);
  card._sync = bar._sync;
  if (media) wireMedia(card, media, p, ctx, mediaInteractive);
  return card;
}
// double-tap to like, long-press for the save menu
function wireMedia(card, media, p, ctx, interactive) {
  const heart = el('div.bigheart', { html: icon('heart', 'fill') });
  media.append(heart);
  let lastTap = 0, timer = null, sx = 0, sy = 0, longFired = false;
  media.addEventListener('contextmenu', (e) => e.preventDefault());
  media.addEventListener('pointerdown', (e) => {
    sx = e.clientX; sy = e.clientY; longFired = false;
    clearTimeout(timer);
    if (interactive && card.querySelector('.stage.playing')) return;
    timer = setTimeout(() => { longFired = true; navigator.vibrate?.(12); postMenu(p, ctx, card); }, 520);
  });
  media.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(timer); });
  media.addEventListener('pointerup', () => clearTimeout(timer));
  media.addEventListener('pointercancel', () => clearTimeout(timer));
  media.addEventListener('click', (e) => {
    if (longFired) { e.stopPropagation(); e.preventDefault(); return; }
    if (interactive) return;
    const now = Date.now();
    if (now - lastTap < 300) {
      if (!favs.has('fav', p.id)) favs.toggle('fav', p, ctx.pkgId);
      card._sync?.();
      heart.classList.remove('pop'); void heart.offsetWidth; heart.classList.add('pop');
    }
    lastTap = now;
  }, true);
}
const capt = (handle, text, extra) => el('div.caption', el('b', handle), text, extra || null);

// ------------------------------------------------ wiki (text post)
function wiki(p, ctx) {
  const topic = ctx.topics?.wiki?.[p.sub] || p.sub;
  const hookBase = p.hook.replace(/…$/, '');
  const rest = p.summary.startsWith(hookBase) ? p.summary.slice(hookBase.length).trim() : p.summary;
  const tp = el('div.textpost', { style: { '--tc': TOPIC_COLOR[p.sub] || '#c9952b' } },
    el('div.kicker', topic), el('h3', p.title), el('div.hook', p.hook),
    rest ? el('div.rest', el('p', rest)) : null,
    rest ? el('span.tapmore', 'Tap to read more') : null);
  tp.style.setProperty('--tc', TOPIC_COLOR[p.sub] || '#c9952b');
  const body = el('div', tp);
  if (p.thumb && settings.showWikiImages) {
    const img = el('img.thumb', { alt: '', loading: 'lazy' });
    setImg(img, p.thumb, () => img.remove());
    body.prepend(img);
  }
  const card = post('wiki', p, ctx, { body, ext: p.url, metaLine: 'From Wikipedia, the free encyclopedia' });
  tp.onclick = () => card.classList.toggle('open');
  return card;
}

// ------------------------------------------------ video
// YouTube without YouTube's chrome: no controls, no big play button, no title bar. The player starts
// muted (so autoplay is always allowed) under the thumbnail, and the thumbnail only fades away once
// the video is really playing. Tap the video to turn the sound on or off; double-tap to like.
const canUnmute = () => !!window.Capacitor?.isNativePlatform?.() || !!navigator.userActivation?.hasBeenActive;
function video(p, ctx) {
  const frame = el('div.frame');
  const poster = el('img.poster', { alt: '', loading: 'lazy' });
  poster.src = `https://i.ytimg.com/vi/${p.vid}/${p.short ? 'oar2' : 'hqdefault'}.jpg`;
  poster.onerror = () => { if (!poster.dataset.f) { poster.dataset.f = 1; poster.src = `https://i.ytimg.com/vi/${p.vid}/hqdefault.jpg`; } else poster.style.visibility = 'hidden'; };
  const unmute = el('button.pillbtn.unmute', { html: icon('mute') });
  const tapper = el('div.vtap');
  let iframe = null, heard = false, playing = false, wait = null, reveal = null;
  const send = (func, args = []) => iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  const setLabel = () => { unmute.innerHTML = icon(card._muted ? 'mute' : 'sound'); };
  const applySound = () => { if (card._muted) send('mute'); else if (canUnmute()) { send('unMute'); send('setVolume', [100]); } };
  const live = () => {
    if (playing) return;
    playing = true; clearTimeout(wait);
    frame.classList.remove('stuck');
    applySound();
    // YouTube flashes its title for a moment when playback begins: let that pass under the thumbnail
    reveal = setTimeout(() => frame.classList.add('live'), heard ? 1200 : 0);
  };
  const onMsg = (e) => {
    if (!iframe || e.source !== iframe.contentWindow) return;
    let d; try { d = JSON.parse(e.data); } catch { return; }
    heard = true;
    if (d.event === 'onError' || (d.event === 'infoDelivery' && d.info?.playerState === undefined && d.info?.errorCode)) return unavailable(d.info?.errorCode ?? d.info);
    const st = d.event === 'onStateChange' ? d.info : d.event === 'infoDelivery' ? d.info?.playerState : undefined;
    if (st === 1) live();
    if (d.event === 'onReady') send('playVideo');
  };
  const unavailable = (code) => {
    removeEventListener('message', onMsg);
    frame.replaceChildren(el('div.offline', `This video can't play here (YouTube error ${code ?? ''}). Skipping it.`));
    card._skip = true;
    setTimeout(() => { card.style.transition = 'opacity .4s'; card.style.opacity = '0'; setTimeout(() => card.remove(), 420); }, 1400);
  };
  const mount = () => {
    if (iframe) return;
    if (!navigator.onLine) { frame.replaceChildren(el('div.offline', 'You are offline. This video will play when you are back online.')); return; }
    // sound only where the browser will allow it without a tap (always in the app)
    card._muted = (settings.startMuted && !(settings.rememberSound && soundOn)) || !canUnmute();
    playing = false; heard = false;
    const q = new URLSearchParams({ autoplay: 1, mute: 1, playsinline: 1, loop: 1, playlist: p.vid, controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin });
    iframe = el('iframe', { src: `https://www.youtube.com/embed/${p.vid}?${q}`, allow: 'autoplay; encrypted-media; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin', title: p.title, tabindex: '-1' });
    iframe.addEventListener('load', () => {
      iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: p.vid, channel: 'widget' }), '*');
      // if the player never talks to us, show it anyway; if it talks but never starts, keep the
      // thumbnail and let a tap start it
      clearTimeout(wait);
      wait = setTimeout(() => { if (!heard) live(); else if (!playing) frame.classList.add('stuck'); }, 5000);
    });
    addEventListener('message', onMsg);
    frame.prepend(iframe);
    setLabel();
  };
  const toggleSound = () => {
    if (!iframe) mount();
    card._muted = !card._muted;
    if (!playing) send('playVideo');
    if (card._muted) send('mute'); else { send('unMute'); send('setVolume', [100]); }
    soundOn = !card._muted; setLabel();
  };
  unmute.onclick = (e) => { e.stopPropagation(); toggleSound(); };
  // one tap: sound on/off (or start, if autoplay was refused); two taps: like
  let tapT = 0, tapTimer = null;
  tapper.addEventListener('click', (e) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - tapT < 300) {
      clearTimeout(tapTimer); tapT = 0;
      if (!favs.has('fav', p.id)) favs.toggle('fav', p, ctx.pkgId);
      card._sync?.();
      const heart = card.querySelector('.bigheart'); heart?.classList.remove('pop'); void heart?.offsetWidth; heart?.classList.add('pop');
      return;
    }
    tapT = now;
    tapTimer = setTimeout(() => { if (!iframe) mount(); else if (!playing) { send('playVideo'); applySound(); } else toggleSound(); }, 300);
  });
  frame.append(poster, tapper, unmute);
  if (!settings.autoplay) frame.classList.add('stuck');   // a small corner triangle: tap to play
  const media = el('div.media', frame);
  const card = post(`video${p.short ? '.short' : ''}`, p, ctx, { media, ext: `https://www.youtube.com/watch?v=${p.vid}`, caption: capt(handleFor(p, ctx)[0], p.title), mediaInteractive: true });
  card._activate = () => { if (settings.autoplay) mount(); };
  card._deactivate = () => { clearTimeout(wait); clearTimeout(reveal); if (iframe) { removeEventListener('message', onMsg); iframe.remove(); iframe = null; } playing = false; frame.classList.remove('live', 'stuck'); };
  card._heavy = true;
  return card;
}

// ------------------------------------------------ games
// ------------------------------------------------ whole games from other projects, in a frame
// Each runs its own page under www/ext with ?embed: it starts itself on autopilot and frames
// itself for a portrait card (a camera that follows the player and zooms with the action). The
// frame loads when the card scrolls in and is dropped when it scrolls out.
const EXT_GAMES = {
  vitriol: { src: 'ext/vitriol/index.html?embed=1', handle: ['vitriol', 'Story mode · on autopilot'], title: 'VITRIOL', sub: 'An industrial run-and-gun that plays its own story', bg: 'linear-gradient(170deg,#2a2f22,#0e0f0b)', playable: false },
  cavecrawler: { src: 'ext/cave-crawler.html?embed=1', handle: ['cave.crawler', 'Dig deeper · tap to take over'], title: 'Cave Crawler', sub: 'A deck-building delve that digs on its own', bg: 'linear-gradient(170deg,#2a1d14,#07050c)', playable: true }
};
function extGame(p, ctx) {
  const E = EXT_GAMES[p.sub];
  const poster = el('div.extposter', { style: `background:${E.bg}` }, el('b', E.title), el('small', E.sub));
  const tap = E.playable ? el('div.pillbtn.tapplay', { html: `${icon('play', 'fill')}<span>Tap to play</span>` }) : null;
  const stage = el('div.stage.ext', poster, tap);
  const media = el('div.media', stage);
  const card = post('game', p, ctx, { media, caption: null, mediaInteractive: E.playable });
  let frame = null, idle = null;
  const mount = () => {
    if (frame) return;
    frame = el('iframe', { src: `${E.src}&seed=${p.seed || 1}`, title: E.title, allow: 'autoplay', tabindex: '-1' });
    frame.addEventListener('load', () => { poster.style.opacity = '0'; });
    stage.prepend(frame);
  };
  const unmount = () => { clearTimeout(idle); if (frame) { frame.remove(); frame = null; } poster.style.opacity = ''; stage.classList.remove('playing'); };
  if (E.playable) {
    // first tap hands the run to you; the frame then takes touches until you leave it alone
    stage.addEventListener('click', () => {
      if (stage.classList.contains('playing')) return;
      mount(); stage.classList.add('playing');
      frame.contentWindow?.postMessage({ feed: 1, cmd: 'takeover' }, '*');
    });
    stage.addEventListener('pointerdown', () => { clearTimeout(idle); idle = setTimeout(() => stage.classList.remove('playing'), 45000); });
  }
  card._activate = () => mount();
  card._deactivate = () => unmount();
  card._heavy = true;
  return card;
}

function game(p, ctx) {
  if (EXT_GAMES[p.sub]) return extGame(p, ctx);
  const canvas = el('canvas');
  const mode = el('span.pill.auto', (GAMES[p.sub] || GAMES.plinko).noAuto ? 'READY' : 'AUTO');
  const score = el('span.pill', '0');
  const hud = el('div.hud', mode, score);
  const autobtn = el('button.pillbtn.autobtn', { html: `${icon('replay')}<span>Autopilot</span>` });
  const tapplay = el('div.pillbtn.tapplay', { html: `${icon('play', 'fill')}<span>Tap to play</span>` });
  const garden = p.sub === 'garden';
  const stage = el(`div.stage${garden ? '.garden' : ''}`, canvas, hud, autobtn, tapplay);
  const media = el('div.media', stage);
  const hint = el('span.muted', garden ? '' : GAME_HINT[p.sub] || '');
  // the old road racer became Rail Raider: packages built before it still carry its old name
  const title = p.sub === 'racer' ? String(p.title || '').replace(/Road Racer/, 'Rail Raider') : p.title;
  const card = post('game', p, ctx, { media, caption: garden ? null : capt('arcade', `${title} · `, hint), mediaInteractive: true });
  let g = null, idle;
  const Cls = GAMES[p.sub] || GAMES.plinko;
  const ensure = () => {
    if (g) return g;
    g = new Cls(canvas, p);
    card._game = g;
    g.onHud = (s) => { if (score.textContent !== s) score.textContent = s; };
    for (const m of g.modLabels()) hud.append(el('span.pill.mod', m));
    return g;
  };
  const setPlaying = (on) => {
    ensure().setAuto(!on);
    stage.classList.toggle('playing', on);
    mode.textContent = on ? 'YOU' : g.autoOK ? 'AUTO' : 'READY';
    mode.className = `pill ${on ? 'live' : 'auto'}`;
    if (!garden) hint.textContent = on ? `${GAME_HINT[p.sub] || ''} · scroll from outside the game` : GAME_HINT[p.sub] || '';
    if (on && !g.running) g.start();
    bump();
  };
  const bump = () => { clearTimeout(idle); idle = setTimeout(() => { if (g?.holdPlay?.()) bump(); else if (!g?.auto) setPlaying(false); }, 25000); };
  stage.addEventListener('click', (e) => {
    if (g?.auto && g.autoTap) { const q = g.local(e); if (g.autoTap(q.x, q.y)) return; }
    if (!g || g.auto) { setPlaying(true); const q = g.local(e); g.tap(q.x, q.y); }
  });
  canvas.addEventListener('pointerdown', (e) => { if (!g || g.auto) return; canvas.setPointerCapture(e.pointerId); const q = g.local(e); g.pointer.down = true; g.down(q.x, q.y, e.pointerId); bump(); });
  canvas.addEventListener('pointermove', (e) => { if (!g || g.auto) return; const q = g.local(e); g.move(q.x, q.y, e.pointerId); });
  canvas.addEventListener('pointerup', (e) => { if (!g || g.auto) return; const q = g.local(e); g.pointer.down = false; g.up(q.x, q.y, e.pointerId); });
  canvas.addEventListener('pointercancel', (e) => { if (!g || g.auto) return; const q = g.local(e); g.pointer.down = false; g.up(q.x, q.y, e.pointerId); });
  autobtn.onclick = (e) => { e.stopPropagation(); ensure().autoOK = true; setPlaying(false); };
  card._activate = () => { ensure(); if (settings.autopilot || !g.auto) g.start(); else { g.resize(); g.frame(performance.now()); } };
  card._deactivate = () => { g?.stop(); };
  card._heavy = true;
  return card;
}

// ------------------------------------------------ psychedelic
function psych(p, ctx) {
  const canvas = el('canvas');
  const stage = el('div.stage', canvas, el('div.quote', `“${p.quote.replace(/^["“]|["”]$/g, '')}”`, p.author ? el('small', `— ${p.author}`) : null));
  const media = el('div.media', stage);
  const card = post('psych', p, ctx, { media, caption: capt('the.trip', el('span.muted', 'tap twice to keep it · tap and hold to save')) });
  let fx = null;
  card._activate = () => { fx ||= new Psych(canvas, p, settings); fx.start(); };
  card._deactivate = () => fx?.stop();
  card._heavy = true;
  return card;
}

// ------------------------------------------------ memes (drawn on a canvas, so saving gets exactly this)
function meme(p, ctx) {
  const cv = el('canvas', { style: { width: '100%', display: 'block', background: '#0b0908' } });
  cv.width = 720; cv.height = 560;
  const media = el('div.media', cv);
  let drawn = false;
  const card = post('meme', p, ctx, { media, ext: p.wiki || p.link, caption: p.style === 'kym' ? capt('knowyourmeme', p.title) : p.ref ? capt(handleFor(p, ctx)[0], el('span.muted', `re: ${p.ref}`)) : null, metaLine: p.credit });
  // render when the post comes into view
  card._activate = () => { if (drawn) return; drawn = true; renderMeme(p, cv).catch(() => {}); };
  card._heavy = true;
  return card;
}

// ------------------------------------------------ products
const CART = ['Your cart is now in a superposition.', 'Added to a cart that does not exist.', 'Order received. It will arrive yesterday.', 'Thank you. Your call is important to the void.', 'Out of stock in this timeline.', 'Shipping to your astral address.', 'Payment accepted: one (1) daydream.'];
function product(p, ctx) {
  const art = el('div', { html: productSVG(p) }).firstElementChild;
  const media = el('div.media', art);
  const body = el('div.pbody',
    el('div.shop', el('div', el('b', p.name), el('small', p.price)), el('button.buy', { onclick: (e) => { e.stopPropagation(); toast(CART[Math.floor(Math.random() * CART.length)]); } }, 'Shop now')));
  const caption = el('div.pbody', el('div.tag', p.tagline), el('p', p.desc), el('ul', p.features.map((f) => el('li', f))), el('div', { style: { fontSize: '11px', color: 'var(--faint)' } }, p.disclaimer));
  return post('product', p, ctx, { media, body, caption });
}

// ------------------------------------------------ self care
const BREATH = { box: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]], 478: [['in', 4], ['hold', 7], ['out', 8]], coherent: [['in', 5], ['out', 5]], sigh: [['in', 2], ['in more', 1], ['out', 6]] };
let audioCtx;
function chime() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = f; o.type = 'sine';
      const t = audioCtx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 1.3);
    });
  } catch { /* no audio */ }
}
function selfcare(p, ctx) {
  const row = el('div.row');
  const sc = el('div.sc', el('div.sc-title', p.title), el('div.sc-text', p.text), row);
  sc.style.setProperty('--h', p.hue ?? 30);
  const done = el('button.btn', { onclick: (e) => { e.stopPropagation(); stats.selfcareDone(); done.textContent = 'Nice ✓'; done.disabled = true; toast('Logged. Proud of you.'); } }, 'Did it ✓');
  const card = post('selfcare', p, ctx, { body: sc });
  if (p.kind === 'timer') {
    const cd = el('span.countdown', fmtDur(p.dur));
    let iv;
    const start = el('button.btn.primary', {
      onclick: (e) => {
        e.stopPropagation();
        if (iv) { clearInterval(iv); iv = null; start.textContent = 'Resume'; return; }
        const end = Date.now() + (cd._left ?? p.dur) * 1000;
        start.textContent = 'Pause';
        iv = setInterval(() => {
          const left = Math.max(0, Math.round((end - Date.now()) / 1000));
          cd._left = left; cd.textContent = fmtDur(left);
          if (!left) { clearInterval(iv); iv = null; chime(); stats.selfcareDone(); start.textContent = 'Done ✓'; start.disabled = true; toast('Time! Welcome back.'); }
        }, 250);
      }
    }, `Start ${fmtDur(p.dur, true)}`);
    row.append(cd, start);
  } else if (p.kind === 'breathe') {
    const ball = el('div.ball'), lbl = el('div.lbl', 'tap start');
    sc.insertBefore(el('div.breath', ball, lbl), row);
    let running = false;
    const startB = el('button.btn.primary', {
      onclick: async (e) => {
        e.stopPropagation();
        if (running) return;
        running = true; startB.disabled = true;
        const seq = BREATH[p.pattern] || BREATH.box;
        for (let cycle = 0; cycle < 4 && card.isConnected; cycle++) {
          for (const [ph, s] of seq) {
            lbl.textContent = `${ph} · ${s}`;
            ball.style.transitionDuration = `${s}s`;
            if (ph.startsWith('in')) ball.style.transform = `scale(${ph === 'in' ? 2.3 : 2.6})`;
            else if (ph === 'out') ball.style.transform = 'scale(1)';
            await new Promise((r) => setTimeout(r, s * 1000));
          }
        }
        lbl.textContent = 'well done'; stats.selfcareDone(); running = false; startB.disabled = false; startB.textContent = 'Again';
      }
    }, 'Start');
    row.append(startB);
  } else row.append(done);
  return card;
}

// ------------------------------------------------ web: link previews and comics
function web(p, ctx) {
  if (p.sub === 'comic') return comic(p, ctx);
  const lc = el('a.linkcard', { href: p.url, target: '_blank', rel: 'noopener', onclick: (e) => e.stopPropagation() });
  if (p.thumb) { const img = el('img', { alt: '', loading: 'lazy' }); setImg(img, p.thumb, () => img.remove()); lc.append(img); }
  lc.append(el('div.lc-body', el('div.lc-src', p.source || p.sub), el('h3', p.title), p.excerpt ? el('div.ex', p.excerpt) : null));
  const metaBits = [p.meta, p.discuss && p.discuss !== p.url ? 'tap ⋯ for comments' : null].filter(Boolean).join(' · ');
  const card = post('web', p, ctx, { body: lc, ext: p.url, metaLine: metaBits || null });
  if (p.discuss && p.discuss !== p.url) card.querySelector('.meta-line')?.addEventListener('click', () => window.open(p.discuss, '_blank'));
  return card;
}
function comic(p, ctx) {
  // older packages carry Commons maintenance notices in classic strips' descriptions
  if (p.excerpt) p = { ...p, excerpt: p.excerpt.replace(/\s*—?\s*The text in this image should be transcribed[\s\S]*$/i, '') };
  const img = el('img', { alt: p.title, loading: 'lazy' });
  const media = el('div.media', img);
  setImg(img, p.img, () => { img.remove(); media.prepend(el('div.noimg', '✎')); });
  // classic Sunday pages are dense scans: tap for a full-size, scrollable view
  if (p.classic) {
    media.classList.add('zoomable');
    img.addEventListener('click', (e) => {
      if (!img.src) return;
      e.stopPropagation();
      const big = el('img', { alt: p.title, src: /\/\d+px-[^/]+$/.test(p.img || '') && /^https?:/.test(img.src) ? p.img.replace(/\/(\d+)px-/, '/1600px-') : img.src });
      big.onerror = () => { if (big.src !== img.src) big.src = img.src; };
      const view = el('div.zoomview', big, el('div.zoom-x', '✕'));
      view.onclick = () => view.remove();
      document.body.append(view);
    });
  }
  if (p.nsfw && settings.blurNsfw) {
    const veil = el('div.nsfw-veil', 'Adult comic · tap to show');
    veil.onclick = (e) => { e.stopPropagation(); veil.remove(); };
    media.append(veil);
  }
  return post('comic', p, ctx, { media, ext: p.url, caption: capt(handleFor(p, ctx)[0], p.title, p.excerpt ? el('div.muted', { style: { marginTop: '4px' } }, p.excerpt) : null), metaLine: p.date || null });
}

// ------------------------------------------------ oracle and power scale
function oracle(p, ctx) {
  const o = oracleMedia(p);
  const card = post('oracle', p, ctx, { media: o.media, body: o.body, mediaInteractive: true });
  card._activate = o.activate; card._deactivate = o.deactivate; card._heavy = true;
  return card;
}
function power(p, ctx) {
  const card = post('power', p, ctx, { body: powerBody(p), ext: p.sub === 'versus' ? p.a.url : p.ents?.[0]?.url });
  card._activate = () => card.classList.add('shown');
  return card;
}

function studio(p, ctx) {
  if (p.sub === 'creator') {
    const o = creatorMedia();
    const card = post('studio', p, ctx, { media: o.media, body: o.body, mediaInteractive: true });
    card._activate = o.activate; card._deactivate = o.deactivate; card._heavy = true;
    return card;
  }
  if (p.sub === 'rhyme') {
    const r = rhymeBody(p), card = post('studio', p, ctx, { body: r.body, ext: r.send });
    card._activate = r.activate; card._heavy = true;
    return card;
  }
  const w = writingBody(p);
  return post('studio', p, ctx, { body: w.body, ext: w.send });
}
function read(p, ctx) {
  // an AO3 slot shows the story the phone fetched for it, or else its own shelf book
  const w = p.ao3slot ? ao3For(p) : null;
  const q = w ? { ...p, ...w, id: p.id, shelf: false, ao3slot: false } : p;
  const body = readBody(q);
  return post('read', q, ctx, { body, ext: q.url });
}

// ------------------------------------------------ morning and evening cards
function mind(p, ctx) {
  const v = mindView(p);
  p.label ||= v.label;
  const card = post(`mind.${p.sub}`, p, ctx, { body: v.body });
  if (v.activate) { card._activate = v.activate; card._deactivate = v.deactivate; card._heavy = true; }
  card._label = v.label;
  return card;
}
function quote(p, ctx) {
  return post('quote', p, ctx, { body: quoteView(p), ext: p.url });
}

// ------------------------------------------------ special
export function notice(title, text, buttons = []) {
  return el('article.notice', el('h3', title), el('p', text), el('div.btnrow', { style: { justifyContent: 'center' } }, buttons));
}

// ------------------------------------------------ the author pit
// fourteen writers in a sunken garden, making one book together; it plays while it is on screen
function pit(p, ctx) {
  const v = pitView(el), media = el('div.media', v.stage);
  const card = post('pit', p, ctx, { media, caption: capt('author.pit', 'Wilson, Burroughs, Lovecraft, Colin Wilson, Le Guin, Butler, Sartre, Reich, Joyce, Tolkien, Nietzsche, Hesse, Dick and Atwood make one thing together · ', el('span.muted', 'tap to move it on')), mediaInteractive: true });
  card._activate = v.activate; card._deactivate = v.deactivate; card._heavy = true;
  return card;
}
// ------------------------------------------------ bladeview
// a slow camera somewhere in the stacked city; a tap moves it to another level, another place
function blade(p, ctx) {
  const where = el('span', 'tuning in…');
  const v = bladeCard(el, (i) => { where.textContent = `Level ${i.level} · ${i.name} · ${i.weather} · ${i.clock} · `; }), media = el('div.media', v.stage);
  const card = post('blade', p, ctx, { media, caption: capt('blade.view', where, el('span.muted', 'tap to move the camera')), mediaInteractive: true });
  card._activate = v.activate; card._deactivate = v.deactivate; card._heavy = true;
  return card;
}
const RENDER = { wiki, video, game, psych, meme, product, selfcare, web, news: web, oracle, power, studio, read, mind, quote, pit, blade };
export function renderCard(p, ctx) {
  const fn = RENDER[p.cat];
  if (!fn) return null;
  const card = fn(p, ctx);
  card.dataset.id = p.id;
  card.dataset.cat = p.cat;
  card._post = p;
  return card;
}
export { CAT_LABEL, MUTATORS };
