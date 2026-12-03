# LDS Gospel Library Scripture Auto-Linker for Logseq

Automatically transforms LDS scripture references across all 5 Standard Works into **Logseq Zettelkasten Nodes + Gospel Library deep links** (with exact verse scrolling and highlighting).

![LDS Gospel Library Scripture Auto-Linker Demo](./demo.gif)

---

## ✨ Features

* **All 5 Standard Works Supported:** Old Testament, New Testament, Book of Mormon, Doctrine and Covenants (including `Official Declaration 1` & `2`), and Pearl of Great Price (including `Articles of Faith`).
* **Zero-False-Positive `[[...]]` Trigger (Default) + Smart Mode:** Wrap any scripture in `[[...]]` (e.g., `[[1 Ne. 3:7]]` or `[[Mark 3:15]]`) to trigger linking cleanly on both Desktop and Mobile, with zero false positives on clock times or ratios. Prefer automatic linking? Switch `triggerMode` to `smart` (auto-links unambiguous books like `1 Nephi 3:7` and `D&C 88:118` while guarding `Mark`, `Job`, `Song`, `Numbers`, etc.) or `all`.
* **Automatic Orphan-Page Cleanup:** When an abbreviated trigger like `[[1 Ne. 3:7]]` is normalized to `[[1 Nephi 3:7]]` (or converted to a direct link), any empty, unreferenced intermediate page created by Logseq is automatically cleaned up—while strictly preserving any page that has notes, properties, or other references.
* **Smart Abbreviation & Canonical Node Naming:** Whether you type `[[1 Ne. 3:7]]`, `[[1 Ne 3:7]]`, `[[I Nephi 3:7]]`, or `[[1 Nephi 3:7]]`, the plugin standardizes the Logseq node to `[[1 Nephi 3:7]]` so all your quotes, literature notes, and conference talk notes converge on the exact same node.
* **Exact Verse Highlighting & Scrolling:**
  * Single verses (`1 Nephi 3:7`) → `?lang=eng&id=p7#p7`
  * Verse ranges (`Moroni 10:3-5`) → `?lang=eng&id=p3-p5#p3`
  * Cross-chapter ranges (`Alma 32:21-33:1`) → `[[Alma 32:21-33:1]]` with `?lang=eng&id=p21#p21`
  * Multiple verses (`Alma 32:21, 27`) → `?lang=eng&id=p21,p27#p21`
  * Semicolon continuations (`1 Nephi 3:7; 4:6`) → links each chapter/verse reference individually
* **Safe Context & Bounds Checking:** Automatically skips fenced code blocks, inline code, Logseq `{{...}}` macros/queries, block properties (`title::`, `alias::`, or `scripture-link:: false` opt-out), existing markdown links, clock times (`5:30pm`, `3:05`), and invalid chapter numbers.
* **Flexible Formatting & Zettelkasten Options:**
  * **Hybrid / Zettelkasten Mode (Default):** `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Direct External Link Mode:** `[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
  * **Chapter-Level Nodes & Namespace Prefixes:** Group notes under `[[1 Nephi 3]]:7` or `[[Scriptures/1 Nephi 3:7]]`.
* **Multi-Language Gospel Library URLs:** Supports any 3-letter Gospel Library language code (`eng`, `spa`, `por`, `fra`, `deu`, `jpn`, `kor`, etc.) in generated URLs. *(Note: scripture book recognition matches English names and abbreviations.)*
* **Works with Both Logseq DB & Logseq Markdown Graphs.**

---

## 🚀 Usage

1. **Automatic (Default `brackets` mode):** Type any scripture reference inside `[[...]]` (e.g., `Nephi's willingness in [[1 Ne. 3:7]] shows active faith.`) and press `Enter` or exit the block. It canonicalizes to `[[1 Nephi 3:7]] [📖](...)`, cleans up any empty `1 Ne. 3:7` page, and never misfires on ordinary words or times. *(If you type on Logseq Mobile, `[[1 Nephi 3:7]]` already looks clean on your phone and gets its `📖` link automatically once synced to Desktop.)*
2. **Keyboard Shortcut (Links bare text too):** Press `Ctrl+Shift+S` (or `Cmd+Shift+S` on macOS) inside a block or across multiple selected blocks to link even unbracketed scripture references in that block.
3. **Slash Command:** Type `/Link Scriptures (Gospel Library)` in any block.
4. **Block Context Menu:** Right-click a block bullet and select **Link Scriptures to Gospel Library** or **Unlink Scriptures (Gospel Library)**.
5. **Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):**
   * `LDS: Link Scriptures in Current Block(s) to Gospel Library`
   * `LDS: Link All Scriptures on Current Page to Gospel Library`
   * `LDS: Unlink Scriptures in Current Block(s)`
   * `LDS: Unlink All Scriptures on Current Page`
   * `LDS: Reformat All Scripture Links on Current Page` *(useful after changing `linkStyle`, `linkIcon`, `language`, `nodePrefix`, or `nodeGranularity`)*

---

## ⚙️ Plugin Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `autoLinkOnEdit` | `true` | Automatically link scripture references when pressing `Enter` or exiting a block. |
| `triggerMode` | `"brackets"` | `"brackets"` (only `[[...]]` triggers auto-linking), `"smart"` (unambiguous books link automatically; ambiguous names require `[[...]]` or a second clue), or `"all"` (all valid references). |
| `linkStyle` | `"hybrid"` | `"hybrid"` (`[[1 Nephi 3:7]] [📖](url)`) or `"direct"` (`[1 Nephi 3:7](url)`). |
| `linkIcon` | `"📖"` | Icon or text used for the Gospel Library link in `"hybrid"` mode. |
| `language` | `"eng"` | 3-letter Gospel Library URL language code (`eng`, `spa`, `por`, `fra`, etc.). Book matching uses English names/abbreviations. |
| `useAppProtocol` | `false` | Use `gospellibrary://` protocol instead of `https://www.churchofjesuschrist.org/...`. |
| `nodePrefix` | `""` | Optional namespace prefix in `"hybrid"` mode (e.g., `"Scriptures/"` → `[[Scriptures/1 Nephi 3:7]]`). |
| `nodeGranularity` | `"verse"` | `"verse"` (`[[1 Nephi 3:7]]`) or `"chapter"` (`[[1 Nephi 3]]:7`). |
| `linkChaptersOnly` | `false` | Also link standalone chapter references without verse numbers (e.g., `Alma 32`, `D&C 88`). |

---

## 🔒 Privacy & Known Limitations

* **Privacy:** This plugin runs 100% locally inside Logseq and makes **no network requests**. It only builds Gospel Library URLs locally.
* **English Book Recognition:** Scripture book names and abbreviations are matched in English; the `language` setting controls the target Gospel Library URL language (`?lang=...`).
* **Opt-out:** Add `scripture-link:: false` as a block property to skip auto-linking on a specific block (added automatically when unlinking in `smart` or `all` modes).

---

## 📦 Installation

### From the Logseq Marketplace (Recommended)
1. Open Logseq and go to **Plugins** → **Marketplace**.
2. Search for **LDS Gospel Library Scripture Auto-Linker**.
3. Click **Install**.

### Manual Installation
1. Download the latest `logseq-lds-scripture-linker.zip` from the [Releases](https://github.com/theThirdBeach/logseq-lds-scripture-linker/releases) page and unzip it into a local folder.
2. In Logseq, enable **Developer mode** in Settings → Advanced.
3. Open **Plugins** → **Load unpacked plugin** and select the unzipped folder.

---

## 📄 License

[MIT](./LICENSE)
