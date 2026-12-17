// =====================================================================
//  وكيل فتاوى الشيخ ابن باز — Cloudflare Worker
//  يبحث في موقع binbaz.org.sa ويستخرج السؤال والجواب والرابط بصيغة JSON
//  مع ترويسات CORS ليستعملها قسم الفتاوى في المنصة.
//
//  النشر:  npm i -g wrangler && wrangler deploy worker/fatwa-proxy.js --name mishkat-fatwa
//  ثم ضع رابط العامل في js/config.js ← fatwaProxy
//
//  نقاط النهاية:
//    GET /search?q=<نص>      → { results: [{ id, url, title, question, answer }] }
//    GET /fatwa?url=<رابط>   → { id, url, title, question, answer }
//  ملاحظة: الوكيل يقبل روابط binbaz.org.sa فقط (ليس وكيلاً مفتوحاً).
// =====================================================================

const SITE = 'https://binbaz.org.sa';
const UA = 'Mozilla/5.0 (compatible; MishkatAlHuda/1.0; +https://github.com/)';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Content-Type': 'application/json; charset=utf-8' };

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const cache = caches.default;
    const hit = await cache.match(req);
    if (hit) return hit;
    let body;
    try {
      if (url.pathname === '/search') body = await search(url.searchParams.get('q') || '');
      else if (url.pathname === '/fatwa') body = await fatwa(url.searchParams.get('url') || '');
      else body = { ok: true, endpoints: ['/search?q=', '/fatwa?url='] };
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: CORS });
    }
    const res = new Response(JSON.stringify(body), { headers: { ...CORS, 'Cache-Control': 'public, max-age=86400' } });
    ctx.waitUntil(cache.put(req, res.clone()));
    return res;
  },
};

async function get(u) {
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar' }, cf: { cacheTtl: 86400 } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${u}`);
  return r.text();
}

const FATWA_RE = /https?:\/\/binbaz\.org\.sa\/fatwas\/(\d+)[^"'\s<>&]*/g;
const REL_RE = /href="(\/fatwas\/(\d+)\/[^"]*)"/g;

async function search(q) {
  q = q.trim().slice(0, 200);
  if (!q) return { results: [] };
  const links = new Map();
  // ١) بحث الموقع نفسه (إن أعاد نتائج في HTML)
  try {
    const html = await get(`${SITE}/search?q=${encodeURIComponent(q)}&type=fatwa`);
    for (const m of html.matchAll(REL_RE)) links.set(m[2], SITE + m[1]);
    for (const m of html.matchAll(FATWA_RE)) links.set(m[1], m[0]);
  } catch {}
  // ٢) بحث مقيّد بالموقع عبر DuckDuckGo عند غياب النتائج
  if (links.size < 3) {
    try {
      const html = await get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent('site:binbaz.org.sa/fatwas ' + q)}`);
      for (const m of html.matchAll(/uddg=([^&"]+)/g)) {
        const u = decodeURIComponent(m[1]);
        const mm = u.match(/binbaz\.org\.sa\/fatwas\/(\d+)/);
        if (mm) links.set(mm[1], u.split('#')[0]);
      }
    } catch {}
  }
  const top = [...links.values()].slice(0, 8);
  const results = (await Promise.allSettled(top.map(fatwa))).filter(r => r.status === 'fulfilled').map(r => r.value);
  return { query: q, results };
}

async function fatwa(u) {
  const url = new URL(u, SITE);
  if (url.hostname !== 'binbaz.org.sa' || !/^\/fatwas\/\d+/.test(url.pathname)) throw new Error('رابط غير مسموح');
  const html = await get(url.href);
  const meta = (p) => (html.match(new RegExp(`<meta[^>]+property="${p}"[^>]+content="([^"]*)"`, 'i')) || [])[1] || '';
  const title = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || meta('og:title'));
  // نص الصفحة الرئيسي دون السكربتات والقوائم
  const main = (html.match(/<article[\s\S]*?<\/article>/i) || html.match(/<main[\s\S]*?<\/main>/i) || [html])[0]
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, '');
  const text = clean(main.replace(/<br\s*\/?>|<\/p>|<\/div>|<\/h\d>/gi, '\n'));
  let question = '', answer = '';
  const qi = text.search(/(^|\n)\s*(السؤال|س\s*:)/), ai = text.search(/(^|\n)\s*(الجواب|ج\s*:)/);
  if (ai > -1) {
    question = text.slice(qi > -1 ? qi : 0, ai).replace(/^\s*(السؤال|س)\s*:?/, '').trim();
    answer = text.slice(ai).replace(/^\s*(الجواب|ج)\s*:?/, '').trim();
  } else answer = text;
  answer = answer.split(/\n\s*(مواد ذات صلة|فتاوى ذات صلة|شارك|المصدر:)/)[0].trim().slice(0, 6000);
  return { id: (url.pathname.match(/\d+/) || [])[0], url: url.href, title, question: question.slice(0, 1500) || meta('og:description'), answer };
}

function clean(s) {
  return String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
