# Gospel Library Scripture Auto-Linker for Logseq

Automatically transforms scripture references across all 5 Standard Works of The Church of Jesus Christ of Latter Day Saints into **Logseq Zettelkasten Nodes + Gospel Library deep links** (with exact verse scrolling and highlighting).

![Gospel Library Scripture Auto-Linker Demo](./demo.gif)

*Preview animation of the linking workflow (note: default settings use the `[[1 Nephi 3:7]]` bracket trigger).*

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
* **Convert Pasted Gospel Library URLs Automatically:** Paste `churchofjesuschrist.org/study/scriptures/...` or `gospellibrary://content/scriptures/...` links copied from Gospel Library's **Share → Copy Link** and press `Enter` (or exit the block) to convert them automatically into your configured link format (`[[1 Nephi 3:7]] [📖](...)` or `[1 Nephi 3:7](...)`), or convert them on demand via the Command Palette.
* **Safe Context & Bounds Checking:** Automatically skips fenced code blocks, inline code, Org blocks (`#+BEGIN_QUERY`, `#+BEGIN_SRC`), Logseq `{{...}}` macros/queries, block properties (`title::`, `alias::`, or `scripture-link:: false` opt-out), hashtag wikilinks (`#[[...]]`), existing Markdown links, clock times (`5:30pm`, `3:05`), and out-of-range chapters/verses (up to 176 verses, or 13 for Articles of Faith).
* **Flexible Formatting & Zettelkasten Options:**
  * **Hybrid / Zettelkasten Mode (Default):** `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Direct External Link Mode:** `[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Chapter-Level Nodes & Namespace Prefixes:** Group notes under `[[1 Nephi 3]]:7` or `[[Scriptures/1 Nephi 3:7]]`.
* **Multi-Language Gospel Library URLs:** Supports any 3-letter Gospel Library language code (`eng`, `spa`, `por`, `fra`, `deu`, `ita`, `jpn`, `kor`, `zho`, `zhs`, etc.) in generated URLs. *(Note: scripture book recognition matches English names and abbreviations.)*
* **Works with Both Logseq DB & Logseq Markdown Graphs.**

---

## 🚀 Usage

1. **Automatic (Default `brackets` mode):** Type any scripture reference inside `[[...]]` (e.g., `Nephi's willingness in [[1 Ne. 3:7]] shows active faith.`) and press `Enter` or exit the block. It canonicalizes to `[[1 Nephi 3:7]] [📖](...)`, moves any empty `1 Ne. 3:7` page to the Recycle Bin, and never misfires on ordinary words or times.
2. **Mobile Sync Workflow:** On Logseq Mobile, type scripture references inside `[[...]]` (e.g., `[[1 Ne. 3:7]]`)—they stay clean and readable as native wikilinks on your phone. Synced blocks are not modified in the background on Desktop until you edit and exit the block, or run **Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)** or **Gospel Library: Link Bracketed Scriptures on Current Page**.
3. **Keyboard Shortcut (Links bare text too):** Press `Ctrl+Alt+S` (or `Cmd+Option+S` on macOS) inside a block or across multiple selected blocks to link even unbracketed scripture references in that block.
4. **Slash Command (Links bare text too):** Type `/Link Scriptures to Gospel Library` in any block.
5. **Block Context Menu:** Right-click a block bullet and select:
   * **Link Scriptures to Gospel Library** *(links bare/unbracketed references in that block too)*
   * **Unlink Gospel Library Scriptures**
6. **Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):**
   * `Gospel Library: Link Scriptures in Current Block(s)` *(`mod+alt+s` — links bare and bracketed references)*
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
| **Scripture Link Format** | `linkStyle` | `"hybrid"` | `"hybrid"` (`[[1 Nephi 3:7]] [📖](url)`) or `"direct"` (`[1 Nephi 3:7](url)`). In `"direct"` mode, `[[...]]` becomes `[1 Nephi 3:7](url)` in `"brackets"` mode, during manual block commands/Reformat, and on `Link Bracketed Scriptures on Current Page`; during `"smart"`/`"all"` auto-linking (or `Link All Scriptures on Current Page (Smart)`), bare references become direct links while explicit `[[...]]` references remain hybrid nodes. |
| **Gospel Library Link Icon** | `linkIcon` | `"📖"` | Icon or text label for the external Gospel Library link in `"hybrid"` mode. |
| **Gospel Library Language Code** | `language` | `"eng"` | Any 3-letter Church language code (e.g., `eng`, `spa`, `por`, `fra`, `deu`, `ita`, `jpn`, `kor`, `zho`, `zhs`). Book matching uses English names/abbreviations. **Ignored when `useAppProtocol` is `true`**. |
| **Use gospellibrary:// deep-link protocol instead of https://** | `useAppProtocol` | `false` | `true` / `false`. Standard `https://` links work in browsers and open the Gospel Library app on iOS/Android; enable only if your OS handles `gospellibrary://` directly. Omits `?lang=...` from generated URLs. |
| **Scripture Node Namespace Prefix** | `nodePrefix` | `""` | **Markdown graphs only for `/` namespaces** (e.g., `"Scriptures/"` → `[[Scriptures/1 Nephi 3:7]]`). In **Logseq DB graphs**, avoid `/` in page titles (leave blank or use a non-slash prefix like `"Scripture - "`). |
| **Zettelkasten Node Granularity** | `nodeGranularity` | `"verse"` | `"verse"` (`[[1 Nephi 3:7]]`) or `"chapter"` (`[[1 Nephi 3]]:7 [📖](url)`). `"chapter"` prevents verse-range fragmentation (`Moroni 10:4` and `Moroni 10:3-5` share `[[Moroni 10]]`) and avoids `:` characters in Markdown filenames. |
| **Link standalone chapter references (e.g., Alma 32)** | `linkChaptersOnly` | `false` | `true` / `false`. Also links chapter-only references like `Alma 32` or `D&C 88` (ultra-short bare abbreviations like `Ex`, `AF`, `Mk`, `Lk`, `Jn`, `Mt` still require `[[...]]`). |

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
  * Converts linked scriptures (both hybrid `[[Ref]] [📖](url)` and direct `[Ref](url)` whose label is a scripture reference or DB UUID) back into plain, unbracketed canonical text (e.g., `1 Nephi 3:7`).
  * Preserves custom prose links such as `[Nephi's courage](https://www.churchofjesuschrist.org/...)`.
  * Does **not** delete any pages.
  * When `autoLinkOnEdit` is enabled and `triggerMode` is `"smart"` or `"all"`, unlinking automatically adds `scripture-link:: false` to the block (using native block properties in DB graphs or property text in Markdown graphs) so it does not immediately re-link on edit. In `"brackets"` mode, plain text does not re-trigger, so no opt-out property is added.
* **Reformat (`Gospel Library: Reformat All Scripture Links on Current Page`):**
  * Updates existing Gospel Library scripture links **in-place** to reflect your current settings (`linkStyle`, `linkIcon`, `language`, `useAppProtocol`, `nodePrefix`, `nodeGranularity`)—useful after switching settings.
  * Does not scan or convert unrelated prose on the page, and respects `scripture-link:: false` opt-out blocks.

---

## 🗄️ Logseq DB vs. Markdown Graph Compatibility

| Feature / Behavior | Logseq Markdown Graphs | Logseq DB Graphs |
| :--- | :--- | :--- |
| **`/` Namespaces (`[[Scriptures/1 Nephi 3:7]]` or `nodePrefix: "Scriptures/"`)** | **Supported (Markdown-only):** Creates hierarchical namespace pages on disk. | **Not recommended:** Logseq DB restricts/deprecates `/` page hierarchies and can throw errors when creating slash-prefixed pages inline. Leave `nodePrefix` blank (or use a non-slash prefix like `"Scripture - "`) and organize with DB tags/Library instead. |
| **Colon `:` in Verse Node Names (`[[1 Nephi 3:7]]`)** | URL-encoded in filenames (`1 Nephi 3%3A7.md`). Set **Zettelkasten Node Granularity** to `"chapter"` (`[[1 Nephi 3]]:7`) if you prefer clean filenames. | Stored directly in SQLite (no filename restrictions). `"chapter"` granularity is still great if you want overlapping verse ranges (`Moroni 10:4` & `10:3-5`) to converge in Linked References. |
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

* **How do I undo a link (`Ctrl+Z` / `Cmd+Z`)?**
  Press `Ctrl+Z` (or `Cmd+Z` on macOS) to revert the block text. In `"smart"` or `"all"` modes, exiting a `Ctrl+Z`-reverted block will re-link it on the next edit unless you use **Unlink** (which adds `scripture-link:: false`). If an empty intermediate abbreviation page was moved to the Recycle Bin, you can restore it from Logseq's Recycle Bin if needed.
* **Why won't a block link anymore?**
  Check if the block has `scripture-link:: false` (automatically added when unlinking in `"smart"` or `"all"` mode). Removing that property re-enables linking on the block.
* **Why didn't `Mor.` link?**
  `Mor.` is intentionally omitted because it is ambiguous between `Mormon` and `Moroni`. Use `Morm.` or `Moro.` instead.
* **Why didn't bare text link when I ran the page-level command?**
  If you ran **Gospel Library: Link Bracketed Scriptures on Current Page**, only `[[...]]` references are linked. Use **Gospel Library: Link All Scriptures on Current Page (Smart)** for unbracketed references across a page, or `Ctrl+Alt+S` / `/Link Scriptures to Gospel Library` for individual blocks.
* **Why did `[[Scriptures/John 1:1]]` throw an error in Logseq DB?**
  Logseq DB treats `/` as a restricted structural hierarchy delimiter and does not support Markdown-style `/` page namespaces cleanly. In DB graphs, use `[[John 1:1]]` without a `/` prefix (or use a non-slash `nodePrefix` like `"Scripture - "`).
* **How do I remap `Ctrl+Alt+S` / `Cmd+Option+S`?**
  Go to Logseq **Settings → Keymap**, search for `Gospel Library: Link Scriptures in Current Block(s)`, and bind your preferred shortcut. *(Note: `Ctrl+Shift+S` is reserved by Logseq for strikethrough `~~~~`.)*

---

## 🔒 Privacy

* This plugin runs **100% locally** inside Logseq and makes **no network requests**. It only constructs Gospel Library URLs locally.

---

## 📦 Installation

### From the Logseq Marketplace (Recommended)
1. Open Logseq and go to **Plugins** → **Marketplace**.
2. Search for **Gospel Library Scripture Auto-Linker**.
3. Click **Install**.

### Manual Installation
1. Download the latest `logseq-scripture-linker.zip` from the [Releases](https://github.com/theThirdBeach/logseq-scripture-linker/releases) page and unzip it into a local folder.
2. In Logseq, enable **Developer mode** in **Settings → Advanced**.
3. Open **Plugins → Load unpacked plugin** and select the unzipped folder.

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
