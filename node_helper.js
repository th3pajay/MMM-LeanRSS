'use strict';
const NodeHelper = require('node_helper');
const C = { MIN_UPDATE_INTERVAL_MS: 60000, MAX_UPDATE_INTERVAL_MS: 86_400_000, MAX_TITLE_LENGTH: 120, MAX_BODY_BYTES: 1_000_000, MAX_ITEMS: 200 };
const ENT = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const clean = s => s.trim().replace(/^<!\[CDATA\[|\]\]>$/g, '').trim()
  .replace(/&(?:#x([\da-f]{1,5})|#(\d{1,6})|(\w+));/gi, (m, h, n, e) => h || n ? String.fromCodePoint(h ? parseInt(h, 16) : n) : ENT[e] ?? m);

module.exports = NodeHelper.create({
  start() { this.cache = {}; },
  stop() { clearTimeout(this.timer); },

  socketNotificationReceived(n, p) {
    if (n !== 'RSS_INIT') return;
    this.config = p;
    this.send();
    this.poll();
  },

  async poll() {
    const { feeds, polling } = this.config;
    const ok = await Promise.all(feeds.map(async f => {
      try {
        const r = await fetch(f.url, { signal: AbortSignal.timeout(Math.max(polling.fetchTimeout, 1000)), headers: { 'User-Agent': 'MagicMirror', ...this.cache[f.url]?.headers } });
        if (r.status === 304) return true;
        if (!r.ok) throw new Error(r.status);
        const headers = { 'If-None-Match': r.headers.get('etag') ?? undefined, 'If-Modified-Since': r.headers.get('last-modified') ?? undefined }, items = [], chunks = [];
        let size = 0;
        for await (const c of r.body) { if ((size += c.length) > C.MAX_BODY_BYTES) throw new Error('feed too large'); chunks.push(c); }
        for (const b of new TextDecoder().decode(Buffer.concat(chunks)).split(/<(?:item|entry)[\s>]/i, C.MAX_ITEMS + 1).slice(1)) {
          const t = /<title[^<>]*>([\s\S]{0,1000}?)<\/title>/i.exec(b);
          const l = /<link(?![^<>]*rel="(?!alternate"))[^<>]+href="([^"<>]+)"/i.exec(b) || /<link[^<>]+href="([^"<>]+)"/i.exec(b) || /<link[^<>]*>([\s\S]{0,2000}?)<\/link>/i.exec(b);
          if (!t || !l) continue;
          const d = /<(pubDate|published)[^<>]*>([^<]{0,100})<\/\1>/i.exec(b) || /<(updated)[^<>]*>([^<]{0,100})<\/\1>/i.exec(b);
          const title = clean(t[1]), url = clean(l[1]);
          if (!/^https?:/i.test(url)) continue;
          items.push({ title: title.length > C.MAX_TITLE_LENGTH ? title.slice(0, C.MAX_TITLE_LENGTH - 1) + '…' : title, url, pubDate: d && Date.parse(clean(d[2])) || Date.now() });
        }
        if (!items.length) throw new Error('no items');
        this.cache[f.url] = JSON.parse(JSON.stringify({ headers, items }));
        return true;
      } catch (e) { console.error(`[MMM-LeanRSS] [HELPER] ${f.label}: ${e.message}`); }
    }));
    this.send();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.poll(), ok.includes(true) && Math.min(Math.max(polling.updateInterval, C.MIN_UPDATE_INTERVAL_MS), C.MAX_UPDATE_INTERVAL_MS) || C.MIN_UPDATE_INTERVAL_MS);
  },

  send() {
    const { feeds, polling, display } = this.config, seen = { __proto__: null }, items = [];
    const oldest = polling.maxAgeHours && Date.now() - polling.maxAgeHours * 3_600_000;
    const cols = feeds.map(f => (this.cache[f.url]?.items ?? []).filter(i => i.pubDate >= oldest).map(i => ({ ...i, source: f.label ?? '', color: f.color })));
    for (let n = 0; items.length < display.maxItems && cols.some(c => n < c.length); n++)
      for (const { [n]: i } of cols) {
        const k = i?.title.toLowerCase();
        if (i && !seen[k]) { seen[k] = 1; items.push(i); }
      }
    if (items.length) this.sendSocketNotification('RSS_UPDATE', { items: items.slice(0, display.maxItems) });
  },
});
