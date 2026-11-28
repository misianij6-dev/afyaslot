'use strict';
/* Link previews for the website's preview panel, so visitors never have to leave AfyaSlot.

   Only links that appear in our own content (team profiles and bios, project milestones, photo credits)
   can be previewed: the server never fetches an address a visitor makes up, so it cannot be used to
   reach other sites or our own network. Each preview says whether the site lets other pages show it
   in a frame; if not, the panel shows the page's title, description, picture and opening paragraphs. */

const MAX_HTML = 1024 * 1024;     // read at most 1 MB of a page
const MAX_IMAGE = 800 * 1024;     // and at most 800 KB of its preview picture
const TTL = 60 * 60 * 1000;       // keep a preview for an hour
const cache = new Map();

const URL_IN_TEXT = /https?:\/\/[^\s<>"')]+[^\s<>"').,;:!?]/g;

/** Every http(s) link our pages show, i.e. the only addresses we will fetch. */
function allowedLinks({ team, project, credits }) {
  const out = new Set();
  const add = (u) => { if (typeof u === 'string' && /^https?:\/\//i.test(u)) out.add(u); };
  for (const m of (team && team.members) || []) {
    add(m.profileUrl);
    for (const l of m.links || []) add(l.href);
    for (const u of String(m.bio || '').match(URL_IN_TEXT) || []) add(u);
  }
  for (const ms of (project && project.milestones) || []) for (const l of ms.links || []) add(l.href);
  for (const c of credits || []) add(c[3]);
  return out;
}

async function readCapped(res, max) {
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel().catch(() => {}); if (max === MAX_IMAGE) return null; break; }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

const decode = (s) => String(s || '')
  .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

function meta(html, names) {
  for (const name of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i');
    const tag = html.match(re);
    if (tag) { const c = tag[0].match(/content=["']([^"']*)["']/i); if (c && c[1].trim()) return decode(c[1]); }
  }
  return '';
}

/** The first few real paragraphs, as plain text: a reader view for sites that refuse to be framed. */
function paragraphs(html) {
  const body = html.replace(/<(script|style|noscript|svg|nav|header|footer|form)[\s\S]*?<\/\1>/gi, ' ');
  const out = [];
  for (const m of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = decode(m[1].replace(/<[^>]+>/g, ' '));
    if (text.length >= 60 && !out.includes(text)) out.push(text.length > 600 ? text.slice(0, 597) + '…' : text);
    if (out.length === 3) break;
  }
  return out;
}

/** Can another site show this page in a frame? Judged from the headers the site sends. */
function embeddable(res, finalUrl) {
  if (!finalUrl.startsWith('https:')) return false; // an http page inside our https page would be blocked
  if (res.headers.get('x-frame-options')) return false; // DENY or SAMEORIGIN: either way, not us
  const fa = /frame-ancestors([^;]*)/i.exec(res.headers.get('content-security-policy') || '');
  return !fa || (/(^|\s)\*(\s|$)/.test(fa[1]) && !/'none'/.test(fa[1]));
}

async function imageData(src) {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(5000), headers: { Accept: 'image/*' } });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!res.ok || !/^image\/(png|jpe?g|gif|webp|avif)$/.test(type)) return null;
    const buf = await readCapped(res, MAX_IMAGE);
    return buf ? `data:${type};base64,${buf.toString('base64')}` : null;
  } catch (e) { return null; }
}

async function fetchPreview(url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  // title stays empty unless the page gives one, so the panel keeps the link's own label
  const base = { url, host, title: '', description: '', siteName: host, image: null, paragraphs: [], embeddable: false };
  let res;
  try {
    res = await fetch(url, {
      redirect: 'follow', signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AfyaSlotLinkPreview/1.0)', Accept: 'text/html,application/xhtml+xml' },
    });
  } catch (e) { return Object.assign(base, { reachable: false }); }

  const finalUrl = res.url || url;
  const out = Object.assign(base, { reachable: res.ok, embeddable: res.ok && embeddable(res, finalUrl) });
  if (!/html/i.test(res.headers.get('content-type') || '')) return out;
  const html = (await readCapped(res, MAX_HTML)).toString('utf8');

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  out.title = meta(html, ['og:title', 'twitter:title']) || (titleTag && decode(titleTag[1])) || '';
  // Some sites answer servers with a bot check instead of the page: that is not a preview of anything.
  if (!res.ok || /^(just a moment|checking your browser|attention required|access denied|security check|are you a robot)/i.test(out.title)) {
    return Object.assign(base, { reachable: false, embeddable: false });
  }
  out.description = meta(html, ['og:description', 'twitter:description', 'description']);
  out.siteName = meta(html, ['og:site_name']) || host;
  out.paragraphs = paragraphs(html).filter((p) => p !== out.description);
  const img = meta(html, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']);
  if (img) { try { out.image = await imageData(new URL(img, finalUrl).href); } catch (e) { /* bad URL */ } }
  return out;
}

/** Preview for one allowed link, cached for an hour. Returns null if the link is not one of ours. */
async function preview(url, sources) {
  if (!allowedLinks(sources).has(url)) return null;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const data = await fetchPreview(url);
  cache.set(url, { at: Date.now(), data });
  return data;
}

module.exports = { preview, allowedLinks, URL_IN_TEXT };
