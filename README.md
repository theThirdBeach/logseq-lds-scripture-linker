# Gospel Library Scripture Auto-Linker for Logseq

Automatically transforms scripture references across all 5 Standard Works of The Church of Jesus Christ of Latter-day Saints into **linked Logseq pages (Zettelkasten nodes) + clickable Gospel Library links that jump straight to and highlight the exact verse**.

![Gospel Library Scripture Auto-Linker Demo](./demo.gif)

*Animation of automatic scripture linking in action. Out of the box, the plugin uses the `[[1 Nephi 3:7]]` bracket trigger (`brackets` mode) so ordinary text never links unexpectedly; if you prefer typing scriptures without brackets, switch **Scripture Trigger Mode** to `smart` in Plugin Settings.*

---

## ⚡ Quick Start (First 60 Seconds)

1. **Install:** In Logseq, click the `...` top-right menu → **Plugins** → **Marketplace**, search for **Gospel Library Scripture Auto-Linker**, and click **Install**.
2. **Try it out:** Type `[[1 Ne. 3:7]]` in any note and press `Enter` (or click outside the block).
3. **See the result:** The plugin turns it into `[[1 Nephi 3:7]] [📖](...)`:
   * Clicking `[[1 Nephi 3:7]]` opens your Logseq page for that verse, which gathers every note referencing it under **Linked References**.
   * Clicking `[📖](...)` opens Gospel Library scrolled directly to verse 7 with the verse highlighted.
4. **Customize (Optional):** Open **Plugin Settings** (`...` top-right menu → **Plugins** → click the gear icon `⚙️` next to **Gospel Library Scripture Auto-Linker**) if you want to switch **Scripture Trigger Mode** to `smart` (auto-link without brackets) or adjust link formatting.

---

## ✨ Features

* **All 5 Standard Works Supported:** Old Testament, New Testament, Book of Mormon, Doctrine and Covenants (including `Official Declaration 1` & `2`), and Pearl of Great Price (including `Articles of Faith` and `Joseph Smith—History`).
* **Zero-False-Positive `[[...]]` Trigger (Default) + Smart Mode:** Wrap any scripture in `[[...]]` (e.g., `[[1 Ne. 3:7]]` or `[[Mark 3:15]]`) to trigger linking cleanly with zero false positives on clock times or ordinary words. Prefer automatic linking without brackets? Switch **Scripture Trigger Mode** (`triggerMode`) to `"smart"` or `"all"`.
* **Safe Automatic Orphan-Page Cleanup:** When an abbreviated trigger like `[[1 Ne. 3:7]]` is normalized to `[[1 Nephi 3:7]]` (or converted to a direct link), any empty, unreferenced intermediate page created by Logseq is moved to Logseq's Recycle Bin—while strictly protecting any page with notes, properties, or other references.
* **Smart Abbreviation & Canonical Node Naming:** Whether you type `[[1 Ne. 3:7]]`, `[[1 Ne 3:7]]`, `[[I Nephi 3:7]]`, or `[[1 Nephi 3:7]]`, the plugin standardizes the Logseq node to `[[1 Nephi 3:7]]` so all your study notes, talks, and lessons converge on the same node.
* **Exact Verse Highlighting & Scrolling:**
  * Single verses (`1 Nephi 3:7`) → `?lang=eng&id=p7#p7`
  * Verse ranges (`Moroni 10:3-5`) → `?lang=eng&id=p3-p5#p3`
  * Cross-chapter ranges (`Alma 32:21-33:1`) → `[[Alma 32:21-33:1]]` with `?lang=eng&id=p21#p21`
  * Multiple verses (`Alma 32:21, 27`) → `?lang=eng&id=p21,p27#p21`
  * Semicolon continuations (`1 Nephi 3:7; 4:6` or `[[1 Nephi 3:7; 4:6]]`) → links each chapter/verse reference individually
* **Convert Pasted Gospel Library URLs Automatically:** Paste `churchofjesuschrist.org/study/scriptures/...` or `gospellibrary://content/scriptures/...` links copied from Gospel Library's **Share → Copy Link** and press `Enter` (or exit the block) to convert them automatically into your configured link format (`[[1 Nephi 3:7]] [📖](...)` or `[1 Nephi 3:7](...)`), or convert them on demand by opening the Command Palette (`Ctrl+Shift+P` on Windows/Linux, `Cmd+Shift+P` on macOS) and running `Gospel Library: Convert Pasted Gospel Library URLs on Current Page` (or `...in Current Block(s)`).
* **Safe Context & Bounds Checking:** Automatically skips fenced code blocks, inline code, Org blocks (`#+BEGIN_QUERY`, `#+BEGIN_SRC`), Logseq `{{...}}` macros/queries, block properties (`title::`, `alias::`, or `scripture-link:: false` opt-out), hashtag wikilinks (`#[[...]]`), existing Markdown links, clock times (`5:30pm`, `3:05`), and out-of-range chapters/verses (up to 176 verses, or 13 for Articles of Faith).
* **Flexible Formatting & Zettelkasten Options:**
  * **Hybrid / Zettelkasten Mode (Default):** `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Direct External Link Mode:** `[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Chapter-Level Nodes & Namespace Prefixes:** Group notes under `[[1 Nephi 3]]:7` or `[[Scriptures/1 Nephi 3:7]]`.
* **Multi-Language Gospel Library URLs:** Supports any 3-letter Gospel Library language code (`eng`, `spa`, `por`, `fra`, `deu`, `ita`, `jpn`, `kor`, `zho`, `zhs`, etc.) in generated URLs. *(Note: scripture book recognition matches English names and abbreviations.)*
* **Supports Logseq Markdown and Logseq DB Graphs:** Works seamlessly across both Markdown and DB graphs. Org-mode graphs and blocks are skipped safely and are not yet supported in v1.0.

---

## 🚀 Usage

1. **Automatic (Default `brackets` mode):** Type any scripture reference inside `[[...]]` (e.g., `Nephi's willingness in [[1 Ne. 3:7]] shows active faith.`) and press `Enter` or exit the block. It standardizes to `[[1 Nephi 3:7]] [📖](...)`, safely cleans up any empty intermediate `1 Ne. 3:7` page (see [Orphan-Page Cleanup Safety](#-orphan-page-cleanup-safety)), and never misfires on ordinary words or times.
2. **Mobile Sync Workflow:** Logseq's mobile app does not run plugins, so scripture links are added when your notes sync to Desktop. On Logseq Mobile, type scripture references inside `[[...]]` (e.g., `[[1 Ne. 3:7]]`)—they stay clean and readable as native wikilinks on your phone. Synced blocks are not modified in the background on Desktop until you edit and exit the block, or open the Command Palette (`Ctrl+Shift+P` on Windows/Linux, `Cmd+Shift+P` on macOS) and run **Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)** or **Gospel Library: Link Bracketed Scriptures on Current Page**.
3. **Keyboard Shortcut (Links bare text too):** Press `Ctrl+Alt+S` (or `Cmd+Option+S` on macOS) inside a block or across multiple selected blocks to link even unbracketed scripture references in that block.
4. **Slash Command (Links bare text too):** Type `/` in any block to open the slash menu, type `link` to filter to **Link Scriptures to Gospel Library**, and press `Enter`.
5. **Block Context Menu:** Right-click the bullet dot (`•`) to the left of a block and select:
   * **Link Scriptures to Gospel Library** *(links bare/unbracketed references in that block too)*
   * **Unlink Gospel Library Scriptures**
6. **Command Palette (`Ctrl+Shift+P` on Windows/Linux, `Cmd+Shift+P` on macOS):**
   * `Gospel Library: Link Scriptures in Current Block(s)` *(`Ctrl+Alt+S` / `Cmd+Option+S` — links bare and bracketed references)*
   * `Gospel Library: Link Bracketed Scriptures on Current Page` *(`[[...]]` references only)*
   * `Gospel Library: Link All Scriptures on Current Page (Smart)` *(safe for pasted talks/articles using smart rules)*
   * `Gospel Library: Unlink Scriptures in Current Block(s)`
   * `Gospel Library: Unlink All Scriptures on Current Page`
   * `Gospel Library: Reformat All Scripture Links on Current Page`
   * `Gospel Library: Convert Pasted Gospel Library URLs in Current Block(s)`
   * `Gospel Library: Convert Pasted Gospel Library URLs on Current Page`
   * `Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)`

---

## 🎯 Choosing a Trigger Mode

| Mode | When It Auto-Links on Block Edit | Best For | False-Positive Risk |
| :--- | :--- | :--- | :--- |
| **`brackets`** *(Default)* | Only references wrapped in `[[...]]` (e.g., `[[1 Ne. 3:7]]`, `[[Mark 3:15]]`). | Daily note-taking, mobile sync, and zero interruptions. | **None** |
| **`smart`** | Unambiguous books (`1 Nephi 3:7`, `D&C 88:118`) link automatically. Ambiguous names (`Mark`, `Job`, `Song`, `Numbers`, `Acts`, `Ruth`, etc.) require **at least 1 of 4 "second clues"**. | Fast desktop note-taking without typing `[[...]]` on most scriptures. | **Very low** |
| **`all`** | All valid scripture references (still skips clock times like `5:30pm` / `3:05` and protected code/macros). | Dedicated scripture-study blocks where every reference should link. | **Moderate** (e.g., ordinary text or ratios like `Mark 3:15` or `Numbers 1:2`) |

**The 4 "Second Clues" in `smart` Mode (for ambiguous book names):**
1. **Wrapped in brackets:** `[[Mark 3:15]]`
2. **Trailing period on an abbreviation:** `Matt. 5:16`, `Gen. 1:1`, `Ex. 20:3`
3. **Verse range or comma list:** `Mark 3:16-17` or `Job 1:1, 5`
4. **Another unambiguous scripture or existing Gospel Library link in the same block:** e.g., `Compare 1 Nephi 3:7 with Mark 11:24`

> **Manual Commands vs. Auto-Link Mode:** `Ctrl+Alt+S` / `Cmd+Option+S`, `/Link Scriptures to Gospel Library`, and Block Context Menu **Link Scriptures to Gospel Library** always link bare/unbracketed references in the targeted block(s) regardless of `triggerMode`. Page-level linking lets you choose explicitly between **Gospel Library: Link Bracketed Scriptures on Current Page** and **Gospel Library: Link All Scriptures on Current Page (Smart)**.

---

## ⚙️ Plugin Settings

| Setting (UI Title) | Key | Default | Options / Notes |
| :--- | :--- | :--- | :--- |
| **Automatically link scriptures as you take notes** | `autoLinkOnEdit` | `true` | `true` / `false`. Converts references automatically when you press `Enter` or exit a block. |
| **Scripture Trigger Mode** | `triggerMode` | `"brackets"` | `"brackets"`, `"smart"`, or `"all"`. Controls which references auto-link on block edit. |
| **Automatically convert pasted Gospel Library URLs** | `autoConvertPastedUrls` | `true` | `true` / `false`. Automatically converts pasted `churchofjesuschrist.org/study/scriptures/...` or `gospellibrary://...` URLs when you press `Enter` or exit a block. |
| **Scripture Link Format** | `linkStyle` | `"hybrid"` | `"hybrid"` (`[[1 Nephi 3:7]] [📖](url)`) creates a Logseq page plus an icon link; `"direct"` (`[1 Nephi 3:7](url)`) creates an inline link with no extra page. *(In `"smart"`/`"all"` auto-linking, `"direct"` keeps any explicit `[[...]]` you typed as hybrid page links while turning unbracketed text into direct links.)* |
| **Gospel Library Link Icon** | `linkIcon` | `"📖"` | Icon or text label for the external Gospel Library link in `"hybrid"` mode. |
| **Gospel Library Language Code** | `language` | `"eng"` | Any 3-letter Church language code (e.g., `eng`, `spa`, `por`, `fra`, `deu`, `ita`, `jpn`, `kor`, `zho`, `zhs`). Book matching uses English names/abbreviations. **Ignored when `useAppProtocol` is `true`**. |
| **Use gospellibrary:// app deep links instead of https:// (Advanced)** | `useAppProtocol` | `false` | `true` / `false`. Standard `https://` links work in browsers and open the Gospel Library app on iOS/Android; enable only if your OS handles `gospellibrary://` directly. Omits `?lang=...` from generated URLs. |
| **Scripture Page Prefix (Optional)** | `nodePrefix` | `""` | Not sure whether you have a Markdown or DB graph? Leave this blank—default settings work safely on both. **Markdown graphs only for `/` namespaces** (e.g., `"Scriptures/"` → `[[Scriptures/1 Nephi 3:7]]`). In **Logseq DB graphs**, avoid `/` in page titles (leave blank or use a non-slash prefix like `"Scripture - "`). |
| **Group Scripture Pages by Verse or Chapter** | `nodeGranularity` | `"verse"` | `"verse"` (`[[1 Nephi 3:7]]`) or `"chapter"` (`[[1 Nephi 3]]:7 [📖](url)`). `"chapter"` prevents verse-range fragmentation (`Moroni 10:4` and `Moroni 10:3-5` share `[[Moroni 10]]`) and avoids `:` characters in Markdown filenames. |
| **Link standalone chapter references (e.g., Alma 32)** | `linkChaptersOnly` | `false` | `true` / `false`. Also links chapter-only references like `Alma 32` or `D&C 88` (ultra-short bare abbreviations like `Ex`, `AF`, `Mk`, `Lk`, `Jn`, `Mt` still require `[[...]]`). |

> **Verse vs. Chapter Pages (Tip Before Building a Large Graph):**
> Decide early whether you want one Logseq page per verse (`verse`, default) or one page per chapter (`chapter`). Because **Gospel Library: Reformat All Scripture Links on Current Page** updates one page at a time, switching formats across hundreds of past journal pages later takes manual work. Choosing `chapter` (`[[Moroni 10]]:3-5`) prevents overlapping references like `Moroni 10:4` and `Moroni 10:3-5` from splitting across separate Linked References pages, and it pairs especially well with `linkChaptersOnly: true` (`[[Alma 32]]`) so chapter-only and verse-level notes gather on the same page.

---

## 🛡️ Orphan-Page Cleanup Safety

When you type an abbreviated bracket link like `[[1 Ne. 3:7]]` and the plugin normalizes it to `[[1 Nephi 3:7]]` (or converts it to `[1 Nephi 3:7](url)` in `"direct"` mode), Logseq may have auto-created an empty intermediate page named `1 Ne. 3:7`. The plugin cleans up that intermediate page **only if all safety guards pass**:

* The page is **not** a journal page (`journal?`).
* The page is **not** a special DB page (`whiteboard`, `class`, `property`, etc.) or a namespace parent with child subpages.
* The page is **not** the currently open page (including a zoomed-in parent page).
* The page has **zero** remaining linked references anywhere in your graph.
* The page has **no** user/custom page properties.
* The page has **no** non-empty blocks or child blocks (checking both Markdown `content` and DB `title`).
* **Recycle Bin Preservation:** Cleanup calls Logseq's standard `deletePage` (moving the empty page to Logseq's Recycle Bin—**never permanently deleting**), and orphan cleanup never deletes pages during `Unlink` commands.

---

## 🔄 What Unlink & Reformat Do

* **Unlink (`Gospel Library: Unlink Scriptures in Current Block(s)` / `Gospel Library: Unlink All Scriptures on Current Page` / Context Menu `Unlink Gospel Library Scriptures`):**
  * Converts linked scriptures (both hybrid `[[Ref]] [📖](url)` and direct `[Ref](url)` whose label is a scripture reference) back into plain, unbracketed text (e.g., `1 Nephi 3:7`).
  * Preserves custom prose links such as `[Nephi's courage](https://www.churchofjesuschrist.org/...)`.
  * Does **not** delete any pages.
  * When `autoLinkOnEdit` is enabled and `triggerMode` is `"smart"` or `"all"`, unlinking automatically adds `scripture-link:: false` to the block (using native block properties in DB graphs or property text in Markdown graphs) so it does not immediately re-link on edit. In `"brackets"` mode, plain text does not re-trigger, so no opt-out property is added.
* **Reformat (`Gospel Library: Reformat All Scripture Links on Current Page`):**
  * Updates existing Gospel Library scripture links **in-place** to reflect your current settings (`linkStyle`, `linkIcon`, `language`, `useAppProtocol`, `nodePrefix`, `nodeGranularity`)—useful after switching settings.
  * Does not scan or convert unrelated prose on the page, and respects `scripture-link:: false` opt-out blocks.

---

## 🗄️ Logseq DB vs. Markdown Graph Compatibility

Logseq **Markdown** and **Logseq DB** graphs are both supported. **Org-mode** graphs and Org-mode blocks are skipped safely and are not yet supported in v1.0.

| Feature / Behavior | Logseq Markdown Graphs | Logseq DB Graphs |
| :--- | :--- | :--- |
| **`/` Namespaces (`[[Scriptures/1 Nephi 3:7]]` or `nodePrefix: "Scriptures/"`)** | **Supported (Markdown-only):** Creates hierarchical namespace pages on disk. | **Not recommended:** Logseq DB restricts/deprecates `/` page hierarchies and can throw errors when creating slash-prefixed pages inline. Leave `nodePrefix` blank (or use a non-slash prefix like `"Scripture - "`) and organize with DB tags/Library instead. |
| **Colon `:` in Verse Node Names (`[[1 Nephi 3:7]]`)** | URL-encoded in filenames (`1 Nephi 3%3A7.md`). Set **Group Scripture Pages by Verse or Chapter** to `"chapter"` (`[[1 Nephi 3]]:7`) if you prefer clean filenames. | Stored directly in SQLite (no filename restrictions). `"chapter"` granularity is still great if you want overlapping verse ranges (`Moroni 10:4` & `10:3-5`) to converge in Linked References. |
| **Internal Page References** | Stored as `[[Page Name]]`. | Stored as `[[<uuid>]]`—resolved transparently to canonical titles on link/unlink/reformat while keeping native `[[<uuid>]]` references intact. |
| **Opt-Out Marker (`scripture-link:: false`)** | Stored as a `scripture-link:: false` line in the block's Markdown. | Stored as a native DB block property via `upsertBlockProperty`. |
| **Orphan-Page Cleanup** | Supported (moves empty intermediate pages to Recycle Bin). | Supported (moves empty intermediate pages to Recycle Bin). |

* **Special Reference Conventions:**
  * `Psalm 23:1` (singular `Psalm`) is used as the canonical node name per the Church Style Guide (inputs like `Psalms 23:1`, `Ps. 23:1`, and `Psa. 23:1` all normalize to `[[Psalm 23:1]]`).
  * `Articles of Faith 4` normalizes to `[[Articles of Faith 1:4]]`, and bracketed single-chapter books support verse shorthand (e.g., `[[Enos 4]]` → `[[Enos 1:4]]`, `[[Jude 9]]` → `[[Jude 1:9]]`, `[[4 Nephi 15]]` → `[[4 Nephi 1:15]]`).
  * `Joseph Smith—History` accepts both em-dash (`—`) and hyphen (`-`) inputs (`JSH`, `JS-H`, `Joseph Smith-History`).
  * `Official Declaration 1` & `2` link at the declaration level.
  * `Mor.` is intentionally excluded because it is ambiguous between **Mormon** (`Morm.`) and **Moroni** (`Moro.`).

---

## ❓ Troubleshooting & FAQ

* **Nothing happened when I typed `1 Nephi 3:7`!**
  By default, **Scripture Trigger Mode** is set to `brackets`, so only references wrapped in `[[...]]` (like `[[1 Nephi 3:7]]` or `[[1 Ne. 3:7]]`) link automatically when you press `Enter` or exit the block. To link unbracketed scriptures automatically as you type, open Plugin Settings and switch **Scripture Trigger Mode** to `smart`—or press `Ctrl+Alt+S` (`Cmd+Option+S` on macOS) inside any block to link unbracketed scriptures on demand.
* **How do I open Plugin Settings or the Command Palette?**
  * **Plugin Settings:** Click the `...` menu in the top-right corner of Logseq → **Plugins** → click the gear icon (`⚙️`) next to **Gospel Library Scripture Auto-Linker**.
  * **Command Palette:** Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (macOS), then type `Gospel Library` to filter all commands from this plugin.
* **Does this work on Logseq Mobile (iPhone/Android)?**
  Logseq's mobile app does not run plugins, so scripture links are not added while you type on your phone. Instead, wrap references in `[[...]]` (e.g., `[[1 Ne. 3:7]]`) on mobile. When your notes sync to Desktop, synced blocks are left untouched in the background until you edit and exit them, or open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run **Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)** or **Gospel Library: Link Bracketed Scriptures on Current Page**. Generated `https://` links open the Gospel Library app directly on iOS and Android when installed.
* **Will this modify or delete my existing notes?**
  No existing notes are changed in the background without your action—auto-linking only runs when you finish editing a block or manually run a command. When an abbreviated trigger like `[[1 Ne. 3:7]]` is standardized to `[[1 Nephi 3:7]]`, any empty, unreferenced intermediate page is moved to Logseq's **Recycle Bin** (never permanently deleted), and pages with any content, properties, or references are never touched. **Unlink** never deletes any pages.
* **How do I undo a link (`Ctrl+Z` / `Cmd+Z`)?**
  Press `Ctrl+Z` (or `Cmd+Z` on macOS) to revert the block text. In **`brackets` mode**, pressing `Ctrl+Z` restores `[[1 Nephi 3:7]]`, which will re-link if you edit and exit the block again—use **Unlink** to revert it to plain text, or add `scripture-link:: false` to the block to keep a plain `[[...]]` page link. In `"smart"` or `"all"` modes, exiting a `Ctrl+Z`-reverted block will also re-link it on the next edit unless you use **Unlink** (which adds `scripture-link:: false`). If an empty intermediate abbreviation page was moved to the Recycle Bin, you can restore it from Logseq's Recycle Bin if needed.
* **Why won't a block link anymore?**
  Check if the block has `scripture-link:: false` (automatically added when unlinking in `"smart"` or `"all"` mode). Removing that property re-enables linking on the block.
* **Why didn't `Mor.` link?**
  `Mor.` is intentionally omitted because it is ambiguous between `Mormon` and `Moroni`. Use `Morm.` or `Moro.` instead.
* **Why didn't unbracketed scriptures (like `1 Nephi 3:7`) link when I ran the page command?**
  If you opened the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and ran **Gospel Library: Link Bracketed Scriptures on Current Page**, only `[[...]]` references are linked. Use **Gospel Library: Link All Scriptures on Current Page (Smart)** for unbracketed references across a page, or `Ctrl+Alt+S` (`Cmd+Option+S` on macOS) / `/Link Scriptures to Gospel Library` for individual blocks.
* **Why did `[[Scriptures/John 1:1]]` throw an error in Logseq DB?**
  Logseq DB treats `/` as a restricted structural hierarchy delimiter and does not support Markdown-style `/` page namespaces cleanly. In DB graphs, use `[[John 1:1]]` without a `/` prefix (or use a non-slash `nodePrefix` like `"Scripture - "`).
* **Will pasting a Gospel Library URL conflict with URL-title plugins (like `logseq-automatic-url-title`)?**
  If you also use a plugin that fetches webpage titles for pasted URLs, both plugins may try to format a pasted `churchofjesuschrist.org` link. To avoid a tug-of-war, exclude `churchofjesuschrist.org` in your URL-title plugin's settings, or turn off **Automatically convert pasted Gospel Library URLs** in this plugin's settings if you prefer your URL-title plugin.
* **How do I remap `Ctrl+Alt+S` / `Cmd+Option+S`?**
  Go to Logseq **Settings → Keymap**, search for `Gospel Library: Link Scriptures in Current Block(s)`, and bind your preferred shortcut. *(Note: `Ctrl+Shift+S` is reserved by Logseq for strikethrough `~~~~`, and Windows users on European `AltGr` keyboard layouts—such as Polish `AltGr+S` → `ś`—can remap or unbind `Ctrl+Alt+S` here.)*

---

## 🔒 Privacy

* This plugin runs **100% locally** inside Logseq and makes **no network requests**. It only constructs Gospel Library URLs locally.

---

## 📦 Installation

### From the Logseq Marketplace (Recommended)
1. Open Logseq, click the `...` menu in the top-right corner, and go to **Plugins** → **Marketplace**.
2. Search for **Gospel Library Scripture Auto-Linker**.
3. Click **Install**.

### Manual Installation
1. Download the latest `logseq-scripture-linker.zip` from the [Releases](https://github.com/theThirdBeach/logseq-scripture-linker/releases) page and unzip it into a local folder.
2. In Logseq, enable **Developer mode** in **Settings → Advanced**.
3. Click the `...` menu in the top-right corner → **Plugins** → **Load unpacked plugin** and select the unzipped folder.

---

## 🛠️ Development & Testing

```bash
git clone https://github.com/theThirdBeach/logseq-scripture-linker.git
cd logseq-scripture-linker
npm install
npm test
```

> **Note:** `npm install` is required before using **Load unpacked plugin** from a local clone so `node_modules/@logseq/libs` is present.

To test inside Logseq Desktop:
1. Enable **Developer mode** in **Settings → Advanced**.
2. Open **Plugins → Load unpacked plugin** and select your cloned `logseq-scripture-linker` directory.

---

## 📄 License

[MIT](./LICENSE)
