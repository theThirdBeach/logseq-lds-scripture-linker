# Changelog

All notable changes to **Gospel Library Scripture Auto-Linker** (`logseq-scripture-linker`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-04

### Added
- **All 5 Standard Works Parser:** Canonical recognition and abbreviation support across Old Testament, New Testament, Book of Mormon, Doctrine and Covenants (including `Official Declaration 1` & `2`), and Pearl of Great Price (including `Articles of Faith` and `Joseph Smith—History`).
- **Exact Gospel Library Deep Links:** Verse-level scrolling and highlighting (`?lang=...&id=p...#p...`) for single verses, verse ranges, cross-chapter ranges, comma lists, and semicolon continuations, with optional `gospellibrary://` app protocol support (`Use gospellibrary:// app deep links instead of https:// (Advanced)` / `useAppProtocol`).
- **Three Trigger Modes (`Scripture Trigger Mode` / `triggerMode`):**
  - `brackets` (default): Zero-false-positive `[[...]]` trigger.
  - `smart`: Auto-links unambiguous books while guarding ambiguous names (`Mark`, `Job`, `Song`, `Numbers`, etc.) behind 4 second-clue checks.
  - `all`: Auto-links all valid scripture references while skipping clock times and protected regions.
- **Zettelkasten & Formatting Options:** Hybrid (`[[1 Nephi 3:7]] [📖](url)`) and direct (`[1 Nephi 3:7](url)`) link styles (`Scripture Link Format`), customizable link icon (`Gospel Library Link Icon`), automatic pasted Gospel Library URL conversion (`Automatically convert pasted Gospel Library URLs`), page prefix (`Scripture Page Prefix (Optional)` / `nodePrefix`), verse vs. chapter grouping (`Group Scripture Pages by Verse or Chapter` / `nodeGranularity`), standalone chapter linking (`Link standalone chapter references (e.g., Alma 32)` / `linkChaptersOnly`), and any 3-letter Gospel Library language code (`Gospel Library Language Code` / `language`).
- **Safe Orphan-Page Cleanup:** Automatically moves empty, unreferenced intermediate abbreviation pages (such as `1 Ne. 3:7`) to Logseq's Recycle Bin after normalization, guarded against journals, active/zoomed pages, linked references, custom properties, and non-empty blocks.
- **Sync-Safe Background Behavior & Compatibility:** Supports both Logseq Markdown and Logseq DB graphs (native `[[<uuid>]]` resolution and restoration, page-node protection, and native DB block properties for `scripture-link:: false` opt-out). Background sync updates are not modified automatically until edited/exited on Desktop or scanned explicitly. Org-mode graphs and blocks are safely skipped (not yet supported in v1.0).
- **Commands & Global Shortcut:**
  - Global keyboard shortcut: `Ctrl+Alt+S` / `Cmd+Option+S` (`mod+alt+s`) for `Gospel Library: Link Scriptures in Current Block(s)`
  - Slash command: `Link Scriptures to Gospel Library`
  - Block context menu: `Link Scriptures to Gospel Library`, `Unlink Gospel Library Scriptures`
  - Command Palette commands for block/page linking (`Gospel Library: Link Scriptures in Current Block(s)`, `Gospel Library: Link Bracketed Scriptures on Current Page`, `Gospel Library: Link All Scriptures on Current Page (Smart)`), unlinking, in-place reformatting, converting pasted Gospel Library URLs, and scanning recent journals (`Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)`).
- **Packaging & CI:** Marketplace manifest and icon (`marketplace/manifest.json`, `marketplace/icon.svg`), GitHub Actions CI (`.github/workflows/ci.yml`), and Release packaging workflow (`.github/workflows/release.yml`).
