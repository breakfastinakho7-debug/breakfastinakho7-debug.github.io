// Auxin without a signal. The browser runs this beside the app, like a librarian who keeps a copy of every page you have read.
//   Pages: ask the network first. After 3 seconds, or with no signal, hand over the saved copy, marked with the day it was saved.
//   Styles, script and fonts: saved once. Pictures: the ones already seen.
//   Never touched: the team area, anything sent to the server, and changes that aren't live yet.
// build.mjs fills in the words in CAPITALS and writes dist/sw.js.
const BUILD = 'b6f975cd28f1', CORE = ["/offline/shell.html","/icon.svg","/_astro/App.DSIi71X1.css","/_astro/App.astro_astro_type_script_index_0_lang.Bz1uG6Gb.js","/_astro/inter-latin-wght-normal.CKz6SPC4.woff2","/_astro/offline.CCjvChOg.js","/_astro/plus-jakarta-sans-latin-wght-normal.Bt7XTwU7.woff2","/_astro/talk.B14L3nDJ.js","/_astro/tools.DggCUaDG.js"], NONE = {"t":"No signal | AUXIN","d":"This page isn’t saved on this device yet.","m":"<main id=\"main\" data-title=\"No signal | AUXIN\" data-tab data-part><div class=\"sheet plain\"><div class=\"read\"><span class=\"plant still\" aria-hidden=\"true\"><span class=\"p-stem\"><svg viewBox=\"74 203 88 96\"><path d=\"M107.156 293.500C107.156 271.265 107.156 254.253 118.496 241.027C126.054 232.523 133.616 228.742 139.284 226.851\" fill=\"none\" stroke=\"#087F50\" stroke-width=\"8.500\" stroke-linecap=\"round\"></path></svg></span><svg class=\"p-a\" viewBox=\"74 203 88 96\"><path d=\"M109.047 265.594C96.766 265.594 88.262 257.09 86.371 246.695C98.652 245.75 107.156 253.312 109.047 265.594Z\" fill=\"#087F50\"></path></svg><svg class=\"p-b\" viewBox=\"74 203 88 96\"><path d=\"M115.664 246.695C123.223 238.191 133.617 238.191 139.285 241.973C131.727 250.477 122.277 251.422 115.664 246.695Z\" fill=\"#087F50\"></path></svg><svg class=\"p-sun\" viewBox=\"74 203 88 96\"><circle cx=\"150.625\" cy=\"218.348\" r=\"9.449\" fill=\"#FFB224\"></circle></svg></span><h1 tabindex=\"-1\">This page isn’t saved yet</h1><p class=\"intro\">You have no signal, and this page isn’t on this device. It will open once you’re connected.</p><p class=\"btns\"><button class=\"btn\" type=\"button\" data-retry>Try again</button></p><section class=\"sec\" data-kept hidden><h2>Pages you can read now</h2><ul class=\"kept\"></ul></section></div></div></main>"}, SHELL = 'shell-' + BUILD, WAIT = 3000, PAGES = 300, PICS = 150;
const packOf = function packOf(p) {
  const s = p.replace(/^\/|\/$/g, '').split('/');
  if (s[0] === 'pathways' && s[1] === 'degrees' && s[2]) return 'd-' + s[2];
  if (s[0] === 'tools' && s[1] === 'aps' && s[2]) return 'd-' + s[2].replace('.json', '');
  if (s[0] === 'pathways' && s[1]) return 'm-' + s[1];
  return ['tools', 'more', 'news'].includes(s[0]) ? 'm-' + s[0] : 'm-start';
};
const T = { html: 'text/html; charset=utf-8', json: 'application/json; charset=utf-8' };

addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url), p = u.pathname;
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || /^\/(team|api|offline)(\/|$)/.test(p) || p === '/sw.js') return;
  if (p.startsWith('/_astro/')) e.respondWith(part(r, p));
  else if (/^\/(p|logos)\//.test(p)) e.respondWith(picture(r, p));
  else if (r.mode === 'navigate' || p.endsWith('/') || p.endsWith('.json')) e.respondWith(page(e, p));
  else e.respondWith(caches.match(p).then((m) => m ?? fetch(r)));
});

/** A copy to keep, with the time on it. */
const stamped = async (r) => { const h = new Headers(r.headers); for (const k of ['content-encoding', 'content-length', 'set-cookie']) h.delete(k); h.set('x-saved', new Date().toISOString()); return new Response(await r.arrayBuffer(), { headers: h }); };
const trim = async (c, most) => { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - most))) await c.delete(x); };
const good = (r) => r.ok && r.type === 'basic' && !r.redirected && !/no-store/.test(r.headers.get('cache-control') ?? '');
async function keep(p, r, name, most) { try { const c = await caches.open(name); await c.put(p, await stamped(r)); await trim(c, most); } catch { /* the phone is full: the page still opens, it just isn't kept */ } }

async function page(e, p) {
  const path = /\/$|\.\w+$/.test(p) ? p : p + '/';
  const net = fetch(e.request).then((r) => {
    if (good(r)) e.waitUntil(keep(path, r.clone(), 'pages', PAGES)); else if (r.status === 404 || r.status === 410) e.waitUntil(caches.open('pages').then((c) => c.delete(path)));
    return r;
  });
  const tried = net.then((r) => ({ r }), () => ({})); e.waitUntil(tried);
  const first = await Promise.race([tried, new Promise((ok) => setTimeout(() => ok(null), WAIT))]);
  if (first?.r && first.r.status < 500) return first.r;
  const old = await saved(path, first ? 'none' : 'slow'); if (old) return old;
  const last = first ?? (await tried); if (last.r) return last.r;
  return e.request.mode === 'navigate' ? compose(NONE) : new Response('', { status: 503, statusText: 'No signal' });
}

/** The newest saved copy: the page as it was opened, or the one in a pack. */
async function saved(path, why) {
  const one = await (await caches.open('pages')).match(path), name = packOf(path), pack = name && (await (await caches.open('packs')).match('/offline/' + name + '.pack'));
  const at = (x) => x?.headers.get('x-saved') ?? '';
  if (one && at(one) >= at(pack)) { if (path.endsWith('.json')) return one; return new Response(mark(await one.text(), at(one), why), { headers: one.headers }); }
  try { const x = pack && (await unpack(pack))[path]; if (x) return typeof x === 'string' ? new Response(x, { headers: { 'content-type': T.json } }) : await compose(x, at(pack), why); } catch { /* fall through */ }
  if (one) return path.endsWith('.json') ? one : new Response(mark(await one.text(), at(one), why), { headers: one.headers });
}
const unpack = (r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
const mark = (html, at, why) => html.replace('<main ', () => `<main data-saved="${at}" data-why="${why}" `);

/** A packed page is only its own words, so put it into the app's frame. */
async function compose(x, at = '', why = 'none') {
  const s = await caches.match('/offline/shell.html'); if (!s) return Response.error();
  let h = (await s.text()).replace('<title></title>', () => `<title>${x.t}</title>`).replace('name="description" content=""', () => `name="description" content="${x.d}"`).replace('<main></main>', () => (at ? mark(x.m, at, why) : x.m));
  if (x.f) h = h.replace('<html ', '<html class="full" '); if (x.b) h = h.replace(`<a data-tab="${x.b}"`, (a) => a + ' aria-current="page"');
  return new Response(h, { headers: s.headers });
}

/** Styles, script and fonts. If a page saved long ago asks for an older one, today's takes its place. */
async function part(r, p) {
  const have = await caches.match(p); if (have) return have;
  try { const n = await fetch(r); if (n.ok) { if (/\/grow\./.test(p)) { const c = n.clone(); caches.open(SHELL).then((s) => s.put(p, c)).catch(() => {}); } return n; } } catch { /* no signal */ }
  const name = p.replace(/\.[\w-]+(\.\w+)$/, ''), end = p.split('.').pop(), now = CORE.find((c) => c.endsWith('.' + end) && c.replace(/\.[\w-]+(\.\w+)$/, '') === name);
  return (now && (await caches.match(now))) || Response.error();
}
async function picture(r, p) {
  const c = await caches.open('pics'), have = await c.match(p); if (have) return have;
  const n = await fetch(r); if (n.ok && n.type === 'basic') { const copy = n.clone(); c.put(p, copy).then(() => trim(c, PICS)).catch(() => {}); } return n;
}
