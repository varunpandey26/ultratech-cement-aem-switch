# UltraTech AEM Switch

A Chrome side-panel extension for working on the UltraTech Cement AEM site. From any
page, in one click, you can:

- open the **same page in another environment** (Prod, Stage, Local),
- open the **same page in another language** (10 languages),
- jump to the page's **author tools** (Admin, Edit, Properties, DAM, Package Manager),
- go from an author page to its **live** version,
- keep a short list of **bookmarks**.

It was written from scratch for this project. It contains no tracking, no network calls
of its own, and no analytics. It only reads the address of the active tab and opens new
tabs.

---

## Contents

1. [Install](#install)
2. [Private configuration](#private-configuration)
3. [Using the panel](#using-the-panel)
4. [How page addresses are worked out](#how-page-addresses-are-worked-out)
5. [Project layout](#project-layout)
6. [Development and tests](#development-and-tests)
7. [Permissions](#permissions)
8. [Limitations](#limitations)
9. [Extending it](#extending-it)

---

## Install

1. Get the code and create your private config (next section).
2. Open the browser's Extensions page and switch on **Developer mode**.
3. Choose **Load unpacked** and select this project folder.
4. Click the toolbar icon to open the side panel. Click it again to close it. The
   shortcut `Ctrl+Shift+U` (`Command+Shift+U` on Mac) does the same.

After changing any file, press the reload button on the extension's card and reopen the
panel.

## Private configuration

Environment hosts and internal links are **not stored in git**. They live in a local file
that is ignored by version control.

On a fresh checkout:

1. Copy `src/config.example.js` to `src/config.local.js`.
2. Replace the placeholders with the real values.

`config.local.js` exports two things:

| Export | Meaning |
|---|---|
| `ENVS` | One entry per environment: an `id`, a display `label`, the `author` host and the `publish` host. Hosts are bare (no scheme), with a `:port` if there is one. Order is display order. |
| `PINNED` | The fixed bookmarks shown in the Pinned section: a `name`, a `url` and an optional hover `title`. |

Without this file the extension will not load, because the shared config imports it.

Things that are safe to share (content roots, the language list, limits, the credit line)
are in `src/config.js`.

## Using the panel

The panel follows the active tab and redraws when you switch tabs or navigate. A line
under the header shows what it thinks you are looking at, for example
*environment · author or publish · language · page*.

### Environment

Three buttons: **Prod**, **Stage**, **Local**. The current one is highlighted. Clicking
another opens the **same page in the same language** in that environment, in a new tab.

- From a public page, the path, query string and fragment are kept.
- From an author page, the query is dropped (it describes the console, not the page) and
  you land on the public page.
- **Local** opens the author instance's rendered page with the editing chrome switched
  off, because a local author has no public mapping.
- On a tab that is not an UltraTech page, a button opens that environment's home page.

### Language

Ten buttons, three per row. Each shows a small round badge with the language's own
script on the left and the English name on the right. The current language is
highlighted.

Clicking one opens the **same page in that language**, in the **same environment** and
the **same kind of view**:

- on a public page you get the public page in that language,
- on an author Edit, Sites or Properties page you get the same console for the page in
  that language,
- on a local rendered page you get the local rendered page.

The buttons are disabled when the tab is not a page.

A page may not exist in every language. The panel does not check in advance, so you may
land on a "not found" page.

### AEM

| Button | Opens |
|---|---|
| Admin | The Sites console at the page's location |
| Edit | The page editor |
| Properties | The page properties dialog |
| DAM | The asset root for the site |
| Packmgr | The Package Manager |
| Live | The public version of the page (see below) |

These always act on the **language of the page you are on**. They never change language.
That is what the language buttons are for.

The button for the console you are currently in is faded. **Live** only appears on author
pages. It is always drawn in the brand yellow so it stands out as the one button that
leaves the author instance; the colour is a style, not a selected state.

Admin, Edit and Properties need a page. DAM and Packmgr only need to know the
environment, so they stay enabled on non-page author screens.

### Pinned and bookmarks

- **Pinned** are fixed links from your private config, shown with the site's icon.
- **Bookmarks** are your own. Use **+** to add one: the form is pre-filled with the
  current tab's address. You can keep up to 10. Hover a bookmark and click the cross to
  remove it. A small badge shows which environment the link belongs to
  (P, S or L).

Bookmarks are stored in the browser's local extension storage on your machine. They are
not synced and not sent anywhere.

### Credit line

A faint line at the very bottom of the panel credits the author and links to the
project's source.

## How page addresses are worked out

All of this lives in `src/url-engine.js`, which has no browser dependencies. Everything
is built around one model of "the page you are on":

| Field | Values |
|---|---|
| environment | prod, stage or local |
| surface | author or publish |
| mode | edit, admin, properties, content (a raw render), dam, packmgr, other, or publish |
| language | one of the configured languages, or none when the address is not a page |
| page path | language-neutral: empty for the home page, otherwise like `/corporate/career` |

### The content tree

Pages live under one root, with one folder per language. In every language, English
included, the home page and all pages sit under a `home` folder:

| | Address in the content tree |
|---|---|
| Home page | `<root>/<code>/home` |
| Any other page | `<root>/<code>/home/<page>` |

This was checked against the content paths embedded in the rendered pages of both the
stage and prod public sites. English also has a few older pages stored beside `home`
rather than under it. They are read correctly when you are on their author address
(and Admin, Edit and Properties keep their exact path), but links are never generated
in that shape, because the public site does not serve them.

### Public addresses

English pages have no prefix. Every other language has a path prefix, and the prefixes
are **words, not codes** (with one exception, Hindi):

| Language | Code | Public prefix |
|---|---|---|
| English | en | *(none)* |
| Hindi | hi | `hi` |
| Gujarati | gu | `gujarati` |
| Odia | od | `oriya` |
| Bengali | bn | `bengali` |
| Tamil | ta | `tamil` |
| Marathi | mr | `marathi` |
| Telugu | te | `telugu` |
| Malayalam | ml | `malayalam` |
| Kannada | kn | `kannada` |

Public addresses have no file extension. A trailing `.html` or slash is ignored when
reading an address.

### Author addresses

| Console | Address shape |
|---|---|
| Sites (Admin) | `/sites.html<content path>` |
| Editor | `/editor.html<content path>.html` |
| Properties | `/mnt/overlay/wcm/core/content/sites/properties.html?item=<encoded content path>` |
| DAM | `/assets.html/content/dam/<site>` |
| Package Manager | `/crx/packmgr/index.jsp` |

When the tab is already on an author page, the real content path from the address is
used for Admin, Edit and Properties, so pages outside the usual shape still open
exactly. When converting between languages or from a public page, the path is rebuilt
from the rules above.

### Worked examples

| You are on | Action | You get |
|---|---|---|
| Public English `/corporate` | Admin | Sites console for `<root>/en/home/corporate` |
| Public English `/corporate` | Language: Bengali | Public `/bengali/corporate` |
| Public `/bengali/corporate` | Edit | Editor for `<root>/bn/home/corporate` |
| Author Edit, English `/corporate` | Language: Hindi | Editor for `<root>/hi/home/corporate` |
| Author Sites, Hindi home | Live | Public `/hi` |
| Public Hindi `/hi/about-us` | Environment: Stage | The same path on the stage public host |

## Project layout

| Path | Purpose |
|---|---|
| `manifest.json` | Extension manifest (Manifest V3, side panel) |
| `background.js` | Service worker. Only makes the toolbar icon toggle the panel |
| `sidepanel.html`, `sidepanel.css`, `sidepanel.js` | The panel UI |
| `src/config.js` | Shared, non-private settings: content roots, languages, limits, credit |
| `src/config.local.js` | **Private** hosts and links. Git-ignored |
| `src/config.example.js` | Template for the private file, with placeholders |
| `src/url-engine.js` | All address logic. Pure functions, no browser APIs |
| `src/bookmarks.js` | Reading and writing bookmarks in extension storage |
| `assets/icons/` | Toolbar icons |
| `tests/url-engine.test.mjs` | Unit tests for the address logic |
| `tests/preview.html` | Development preview with a stubbed browser API |

There is no framework and no build step. The panel is plain JavaScript modules that
render HTML strings and wire events.

## Development and tests

There is nothing to install. The tests use only Node's built-in modules (a recent Node
version with ES module support):

```bash
node tests/url-engine.test.mjs
```

The tests read hosts from the config rather than hard-coding them, so they pass both
with the real private config and with the placeholder config.

To see the panel without loading it into the browser, serve the project folder with any
static file server and open `tests/preview.html` with a `tab` query parameter holding
the address to pretend is the active tab. The page stubs the extension APIs; clicks are
recorded instead of opening tabs. This is a development aid only and is not part of the
extension.

## Permissions

| Permission | Why |
|---|---|
| `sidePanel` | Show the panel beside the page |
| `tabs` | Read the active tab's address and open new tabs |
| `storage` | Remember your bookmarks, locally |
| `favicon` | Show site icons on pinned links |

The extension asks for no host permissions, runs no content scripts, does not touch page
content, and uses no cookies or credentials.

## Limitations

- A language jump does not check that the page exists in the target language.
- Language prefixes are matched on the first path segment, so an English page whose
  first segment equals one of the prefixes would be read as that language.
- The stage author instance is reached by IP address over HTTPS. Your browser shows a
  certificate warning the first time; accept it once.
- Unknown hosts are ignored: on any other site the panel shows a "not on an UltraTech
  page" state and disables the page-specific buttons.

## Extending it

| To add | Do this |
|---|---|
| An environment | Add an entry to `ENVS` in `src/config.local.js` (and the example) |
| A pinned link | Add an entry to `PINNED` in `src/config.local.js` |
| A language | Add an entry to `LANGS` in `src/config.js`: code, public prefix, badge text, English name |
| A content root or DAM path | Edit the constants at the top of `src/config.js` |
| A new rule for building addresses | Change `src/url-engine.js` and add a case to the tests |

Colours are CSS variables at the top of `sidepanel.css`: yellow, blue and red from the
site's own style sheets, with the site's font.
