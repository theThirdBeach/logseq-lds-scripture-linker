# Changelog

All notable changes to **Gospel Library Scripture Auto-Linker** (`logseq-scripture-linker`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-03

### Added
- **All 5 Standard Works Parser:** Canonical recognition and abbreviation support across Old Testament, New Testament, Book of Mormon, Doctrine and Covenants (including `Official Declaration 1` & `2`), and Pearl of Great Price (including `Articles of Faith` and `Joseph Smith—History`).
- **Exact Gospel Library Deep Links:** Verse-level scrolling and highlighting (`?lang=...&id=p...#p...`) for single verses, verse ranges, cross-chapter ranges, comma lists, and semicolon continuations, with optional `gospellibrary://` app protocol support (`useAppProtocol`).
- **Three Trigger Modes (`triggerMode`):**
  - `brackets` (default): Zero-false-positive `[[...]]` trigger.
  - `smart`: Auto-links unambiguous books while guarding ambiguous names (`Mark`, `Job`, `Song`, `Numbers`, etc.) behind 4 second-clue checks.
  - `all`: Auto-links all valid scripture references while skipping clock times and protected regions.
- **Zettelkasten & Formatting Options:** Hybrid (`[[1 Nephi 3:7]] [📖](url)`) and direct (`[1 Nephi 3:7](url)`) link styles, customizable link icon (`linkIcon`), automatic pasted Gospel Library URL conversion (`autoConvertPastedUrls`), Markdown namespace prefixes (`nodePrefix`), verse vs. chapter granularity (`nodeGranularity`), standalone chapter linking (`linkChaptersOnly`), and any 3-letter Gospel Library language code (`language`).
- **Safe Orphan-Page Cleanup:** Automatically moves empty, unreferenced intermediate abbreviation pages (such as `1 Ne. 3:7`) to Logseq's Recycle Bin after normalization, guarded against journals, active/zoomed pages, linked references, custom properties, and non-empty blocks.
- **Logseq DB & Markdown Compatibility:** Native `[[<uuid>]]` resolution and restoration, page-node protection, and native DB block properties for `scripture-link:: false` opt-out.
- **Commands & Shortcuts:**
  - Slash command: `Link Scriptures to Gospel Library`
  - Block context menu: `Link Scriptures to Gospel Library`, `Unlink Gospel Library Scriptures`
  - Command Palette commands for block/page linking (`Gospel Library: Link Scriptures in Current Block(s)` on `mod+alt+s`, `Gospel Library: Link Bracketed Scriptures on Current Page`, `Gospel Library: Link All Scriptures on Current Page (Smart)`), unlinking, in-place reformatting, converting pasted Gospel Library URLs, and scanning recent journals (`Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)`).
- **Packaging & CI:** Marketplace manifest and icon (`marketplace/manifest.json`, `marketplace/icon.svg`), GitHub Actions CI (`.github/workflows/ci.yml`), and Release packaging workflow (`.github/workflows/release.yml`).
