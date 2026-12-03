// The hard lines for erotica, shared by the package builder (tools/build-package.mjs, through
// tools/data/erotica.mjs) and the app (ao3.js), so a story is judged the same wherever it is read:
// never minors, incest, non-consent or animals. Anything that matches is left out, never shown.

// Always applied, even to hand-picked passages: minors, incest, non-consent, animals.
export const eroticaHardBan = /\b(?:bestial\w*|zoophil\w*|incest\w*|rap(?:e|ed|es|ing)|ravish\w*|violat(?:e|ed|ion)|defil\w*|deflower\w*|against (?:her|his|my|their|your) will|by force|forcibl\w*|unwilling\w*|overpower\w*|helpless\w*|unconscious|drugged|child|children|childhood|infants?|school-?girls?|school-?boys?|puberty|pubescent|nubile|under-?age|striplings?|lads?|lass(?:es)?|little (?:girls?|boys?)|young (?:girls?|boys?)|tender (?:age|years)|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth)\b/i;

// Contemporary listings (AO3 stories and the shelf's blurbs), besides the hard ban: anything about
// minors, school or college, family, force or coercion, or animals.
export const ao3Ban = /\b(?:underage|under-age|teen\w*|high ?school|school\w*|student\w*|college|campus|age ?play|age ?gap|ageplay|incest\w*|step-?\w+|non-?con\w*|dub-?con\w*|dubious|consent issues|rape\w*|forced|coerc\w*|minor\w*|daddy|mommy|lolita|loli|shota|barely legal|virgin\w*|bestial\w*|zoophil\w*|tentacle\w*|monster\w*|blackmail\w*|drugged|sleep sex|somnophil\w*|noncon\w*|abuse\w*|kidnap\w*|slave\w*)\b/i;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
const strip = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n - 1) > n * 0.6 ? s.lastIndexOf(' ', n - 1) : n - 1)}…` : s);

// The works on an AO3 works listing (a tag's /works page): only what the listing itself shows (title,
// author, the author's summary, tags, length and kudos), and only works rated Explicit, marked
// "No Archive Warnings Apply", of a readable length, and clear of both bans.
export function parseAO3Listing(html, base = 'https://archiveofourown.org') {
  const out = [];
  for (const chunk of html.split(/<li id="work_/).slice(1)) {
    const id = (chunk.match(/^(\d+)/) || [])[1], title = strip((chunk.match(/<h4 class="heading">\s*<a href="\/works\/\d+">([\s\S]*?)<\/a>/) || [])[1] || '');
    if (!id || !title) continue;
    const by = [...chunk.matchAll(/<a rel="author" href="[^"]*">([^<]+)<\/a>/g)].map((m) => decode(m[1])).join(', ') || 'Anonymous';
    const rating = (chunk.match(/<span class="rating-[^"]*"[^>]*title="([^"]+)"/) || [])[1], warns = (chunk.match(/<span class="warning-[^"]*"[^>]*title="([^"]+)"/) || [])[1];
    const tags = [...chunk.matchAll(/<a class="tag" href="[^"]*">([^<]+)<\/a>/g)].map((m) => decode(m[1])).filter((t) => !/^(?:Original Work|No Archive Warnings Apply|Creator Chose Not To Use Archive Warnings)$/.test(t));
    const sum = (chunk.match(/<blockquote class="userstuff summary">([\s\S]*?)<\/blockquote>/) || [])[1] || '';
    const paras = sum.split(/<\/p>|<br\s*\/?>/i).map(strip).filter((x) => x.length > 2).slice(0, 4).map((x) => clip(x, 520));
    const num = (re) => +((chunk.match(re) || [])[1] || '0').replace(/,/g, '');
    const words = num(/<dd class="words">([\d,]+)<\/dd>/), kudos = num(/<dd class="kudos">\s*<a[^>]*>([\d,]+)<\/a>/), chapters = strip((chunk.match(/<dd class="chapters">([\s\S]*?)<\/dd>/) || [])[1] || '');
    const all = `${title} ${paras.join(' ')} ${tags.join(' ')}`;
    if (rating !== 'Explicit' || warns !== 'No Archive Warnings Apply' || paras.join(' ').length < 60) continue;
    if (words < 800 || words > 80000 || ao3Ban.test(all) || eroticaHardBan.test(all)) continue;
    out.push({ ao3: id, kind: 'story', title, author: by, paras, tags: tags.slice(0, 8), words, kudos, chapters, url: `${base}/works/${id}?view_adult=true`, source: 'Archive of Our Own', topic: 'erotica', erotica: true, contemporary: true });
  }
  return out;
}
