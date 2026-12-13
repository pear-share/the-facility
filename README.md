# THE FACILITY

A collection of strange interactive browser experiments. Plain HTML, CSS and JavaScript modules, with no build step.

## Run it locally

JavaScript modules need a web server, not a double-clicked file. From this folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Where things live

| Path | What it holds |
| --- | --- |
| `index.html` | The homepage markup |
| `css/tokens.css` | Colours, type, spacing, motion: change the look here |
| `css/base.css` | Reset, page, shared helpers, scanlines |
| `css/components.css` | Header, hero, cards, windows, dialogs, footer |
| `js/config.js` | Site name, version, credits, changelog |
| `js/programs.js` | The four programs: unlock one by changing its status |
| `js/messages.js` | Interface messages |
| `js/components/` | One file per interactive part |
| `js/pixel/` | Pixel-art palette, drawing helpers and scenes |

## Common changes

- **Rename the site:** `name` in `js/config.js`.
- **Unlock a program:** set `status: "available"` and `href` in `js/programs.js`.
- **Add a changelog entry:** add a line at the top of `log` in `js/config.js`.
