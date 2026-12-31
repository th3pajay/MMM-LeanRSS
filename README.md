# MMM-LeanRSS

A lean, zero-dependency RSS/Atom ticker for [MagicMirror²](https://magicmirror.builders). Click a headline to open the article.

![MagicMirror](https://img.shields.io/badge/MagicMirror-v2.33.0-blue)
![Node](https://img.shields.io/badge/Node-%3E%3D22-brightgreen)
![Version](https://img.shields.io/badge/Version-0.1.34-green)
![License](https://img.shields.io/badge/License-MIT-lightgrey)

<p align="center">
  <img src="screenanim.gif" alt="MMM-LeanRSS" width="600"/>
</p>

## Install

```bash
cd ~/MagicMirror/modules
git clone https://github.com/th3pajay/MMM-LeanRSS.git
```

No `npm install` — no dependencies.

## Config

```js
{
  module: "MMM-LeanRSS",
  position: "bottom_bar",
  config: {
    feeds: [
      { url: "https://feeds.bbci.co.uk/news/rss.xml", label: "BBC", color: "#ff6b6b" },
    ],
  },
}
```

Everything else is optional. See [`config.js.example`](config.js.example) for a full config.

## Options

`feeds[]`: `url` (RSS or Atom), `label` (source tag), `color` (tag colour).

| Option | Default | Description |
|--------|---------|-------------|
| `display.maxItems` | `20` | Headlines per rotation |
| `display.scrollSpeed` | `60` | px/s, higher is faster |
| `display.direction` | `"ptf"` | `ptf` (one headline at a time, wipe-in) · `rtl` · `ltr` · `ttb` (moves down) · `btt` (moves up) |
| `display.pauseOnHover` | `true` | Pause a scrolling ticker while hovering (no effect with `ptf`) |
| `display.showSource` | `true` | Prepend the label as a pill in the feed colour |
| `display.showAge` | `false` | Append a `2h` / `3d` age chip |
| `display.scale` | `1.0` | Scale of the panel |
| `display.compact` | `false` | Smaller font |
| `polling.updateInterval` | `300000` | ms between fetches (`60000` to `86400000`) |
| `polling.fetchTimeout` | `8000` | ms per feed |
| `polling.maxAgeHours` | `0` | Drop older items, `0` = off |

Any subset of `display` / `polling` keys can be set; the rest keep their defaults. Feeds are fetched with `ETag` / `Last-Modified`, so unchanged feeds cost a `304`. A feed that fails or returns no items keeps its last headlines; if every feed fails, all are retried after 60 s. Feeds are decoded as UTF-8, or as the encoding they declare when they are not valid UTF-8. Feeds are treated as untrusted: bodies over 1 MB are rejected, at most 200 items per feed are read, and only `http(s)` links are kept. A feed can still redirect the request to any address, including your LAN, so prefer `https` feeds you trust. With `prefers-reduced-motion` nothing animates: every direction shows one headline at a time, like `ptf` without the wipe. Scrolling tickers finish the current pass before showing new headlines, and pause while the module is hidden. Use **one** LeanRSS block per mirror: MagicMirror shares a single backend between instances, so a second block would take over the first one's feeds. Combine all feeds in one block instead, since each feed keeps its own label and colour. With `serveronly` or a remote browser, set `reloadAfterServerRestart: true` in `config.js`, otherwise an open page stops updating after a server restart. Debug with `pm2 logs MagicMirror` and filter `[MMM-LeanRSS]`.

## Size

`MMM-LeanRSS.js` 66 / 100 · `node_helper.js` 68 / 120 · `styles.css` 36 / 80 lines.

## License

MIT
