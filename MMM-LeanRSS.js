Module.register('MMM-LeanRSS', {
  defaults: {
    feeds: [],
    display: { maxItems: 20, scrollSpeed: 60, pauseOnHover: true, showSource: true, showAge: false, scale: 1.0, compact: false, direction: 'ptf' },
    polling: { updateInterval: 300000, fetchTimeout: 8000, maxAgeHours: 0 },
  },

  getStyles() { return [this.file('styles.css')]; },

  start() {
    for (const k of ['display', 'polling']) this.config[k] = { ...this.defaults[k], ...this.config[k] };
    this.config.display.scrollSpeed = Math.max(this.config.display.scrollSpeed, 1) || 60;
    if (matchMedia('(prefers-reduced-motion)').matches) this.config.display.direction = 'ptf';
    this.items = []; this.idx = 0; this.sendSocketNotification('RSS_INIT', this.config);
  },

  socketNotificationReceived(n, p) {
    if (n !== 'RSS_UPDATE') return;
    const sig = p.items.map(i => i.url + i.title).join() + (this.config.display.showAge ? Date.now() / 3_600_000 | 0 : '');
    if (sig === this.sig) return;
    this.sig = sig; this.items = p.items; this.idx %= p.items.length;
    if (this.hidden || !this.track?.getAnimations().length) this.updateDom();
    else this.track.onanimationiteration = () => this.updateDom();
    this.scheduleTick();
  },

  suspend() { clearTimeout(this.timer); document.getElementById(this.identifier).classList.add('rss-paused'); },
  resume() { document.getElementById(this.identifier).classList.remove('rss-paused'); this.scheduleTick(); },

  scheduleTick() {
    clearTimeout(this.timer);
    if (this.config.display.direction !== 'ptf' || this.items.length < 2 || this.hidden) return;
    this.timer = setTimeout(() => { this.idx = (this.idx + 1) % this.items.length; this.updateDom(); this.scheduleTick(); }, Math.max(this.pace([this.items[this.idx]]), 2) * 1000);
  },

  pace(items) {
    const d = this.config.display;
    return items.reduce((n, i) => n + i.title.length + 3 + (d.showSource ? i.source.length + 3 : 0), 0) * 8 / d.scrollSpeed;
  },

  getDom() {
    const d = this.config.display, dir = d.direction;
    const mk = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
    const build = i => {
      const a = mk('a', 'rss-item', mk('span', 'rss-title', i.title));
      a.href = i.url; a.target = '_blank'; a.rel = 'noreferrer';
      if (i.color) a.style.setProperty('--rss-item-color', i.color);
      if (d.showSource && i.source) a.prepend(mk('span', 'rss-source', i.source));
      if (d.showAge) { const h = Math.floor((Date.now() - i.pubDate) / 3_600_000); a.append(mk('span', 'rss-age', h < 1 ? '<1h' : h < 24 ? h + 'h' : (h / 24 | 0) + 'd')); }
      return a;
    };

    const wrap = mk('div', `mmm-rss mmm-rss--${dir}${d.compact ? ' mmm-rss--compact' : ''}`);
    if (d.scale !== 1) wrap.style.zoom = d.scale;
    if (!this.items.length) return wrap;
    if (dir === 'ptf') { wrap.append(build(this.items[this.idx])); return wrap; }

    const copies = 1 + (innerWidth * 1.5 / d.scale / (this.pace(this.items) * d.scrollSpeed) | 0);
    const half = document.createDocumentFragment();
    for (let n = 0; n < copies; n++) for (const i of this.items) half.append(build(i), mk('span', 'rss-sep'));
    const track = this.track = mk('div', 'rss-ticker-track' + (d.pauseOnHover ? '' : ' rss-ticker-track--no-pause'), half.cloneNode(true), half);
    track.onanimationstart = () => { track.style.animationDuration = `${(dir === 'ttb' || dir === 'btt' ? track.offsetHeight : track.offsetWidth) * d.scale / 2 / d.scrollSpeed}s`; };
    wrap.append(track);
    return wrap;
  },
});
