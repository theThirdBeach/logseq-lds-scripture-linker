/**
 * Logseq Plugin: LDS Gospel Library Scripture Auto-Linker
 *
 * Converts scripture references like `1 Nephi 3:7` or `1 Ne. 3:7` into:
 *   `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)`
 */

/* global logseq, LDSScriptureLinker */

const SETTINGS_SCHEMA = [
  {
    key: "autoLinkOnEdit",
    type: "boolean",
    default: true,
    title: "Automatically link scriptures as you take notes",
    description:
      "When enabled, scripture references are automatically converted when you press Enter or exit a block."
  },
  {
    key: "triggerMode",
    type: "enum",
    default: "brackets",
    enumChoices: ["brackets", "smart", "all"],
    enumPicker: "select",
    title: "Scripture Trigger Mode",
    description:
      "'brackets' (Recommended): only auto-links references wrapped in [[...]] (zero false positives; cleans up orphaned abbreviation pages like [[1 Ne. 3:7]] automatically). 'smart': auto-links unambiguous books (1 Nephi 3:7, D&C 88:118) while ambiguous names (Mark, Job, Song, Numbers) require [[...]] or a second clue. 'all': auto-links all valid scripture references."
  },
  {
    key: "linkStyle",
    type: "enum",
    default: "hybrid",
    enumChoices: ["hybrid", "direct"],
    enumPicker: "select",
    title: "Scripture Link Format",
    description:
      "'hybrid' (Zettelkasten): creates a Logseq node + Gospel Library icon link ([[1 Nephi 3:7]] [📖](https://...)). 'direct': creates a direct external link ([1 Nephi 3:7](https://...))."
  },
  {
    key: "linkIcon",
    type: "string",
    default: "📖",
    title: "Gospel Library Link Icon",
    description: "The label/icon used for the external Gospel Library link next to the [[Scripture]] node in 'hybrid' mode."
  },
  {
    key: "language",
    type: "enum",
    default: "eng",
    enumChoices: [
      "eng", "spa", "por", "fra", "deu", "ita", "jpn", "kor", "zho",
      "rus", "tgl", "smo", "ton", "nld", "swe", "dan", "nor", "fin"
    ],
    enumPicker: "select",
    title: "Gospel Library Language Code",
    description:
      "3-letter Church language code for Gospel Library URLs. Note: book recognition matches English names and abbreviations."
  },
  {
    key: "useAppProtocol",
    type: "boolean",
    default: false,
    title: "Use gospellibrary:// deep-link protocol instead of https://",
    description:
      "Enable only if your OS handles gospellibrary:// links directly. Standard https:// links work in browsers and open the Gospel Library app on mobile devices."
  },
  {
    key: "nodePrefix",
    type: "string",
    default: "",
    title: "Scripture Node Namespace Prefix",
    description:
      "Optional prefix prepended to Zettelkasten node names in 'hybrid' mode (e.g., 'Scriptures/' produces [[Scriptures/1 Nephi 3:7]])."
  },
  {
    key: "nodeGranularity",
    type: "enum",
    default: "verse",
    enumChoices: ["verse", "chapter"],
    enumPicker: "select",
    title: "Zettelkasten Node Granularity",
    description:
      "'verse': creates a node per verse reference ([[1 Nephi 3:7]]). 'chapter': groups verse notes under chapter nodes ([[1 Nephi 3]]:7 [📖](...))."
  },
  {
    key: "linkChaptersOnly",
    type: "boolean",
    default: false,
    title: "Link standalone chapter references (e.g., Alma 32)",
    description:
      "When enabled, chapter-only references without verse numbers (like 'Alma 32' or 'D&C 88') are also linked."
  }
];

// Guards against recursive or concurrent block updates
const recentlyUpdatedBlocks = new Set();
const recentlyUpdatedTimers = new Map();
const inFlightBlocks = new Set();

function getParserOptions(overrides = {}) {
  const settings = (logseq && logseq.settings) || {};
  const rawLang = typeof settings.language === "string" ? settings.language.trim() : "";
  const triggerMode =
    settings.triggerMode === "smart" || settings.triggerMode === "all" ? settings.triggerMode : "brackets";
  return {
    triggerMode,
    linkStyle: settings.linkStyle || "hybrid",
    icon: settings.linkIcon || "📖",
    lang: rawLang || "eng",
    useAppProtocol: Boolean(settings.useAppProtocol),
    nodePrefix: typeof settings.nodePrefix === "string" ? settings.nodePrefix : "",
    nodeGranularity: settings.nodeGranularity === "chapter" ? "chapter" : "verse",
    linkChaptersOnly: Boolean(settings.linkChaptersOnly),
    ...overrides
  };
}

/**
 * Returns true if the fetched entity is a Page node rather than a bullet block.
 * In Logseq DB, when `[[1 Nephi 3:7]]` is linked, Logseq auto-creates a Page node
 * whose title is `"1 Nephi 3:7"`. We must never overwrite a Page node's title with a URL.
 */
function isPageNode(block) {
  if (!block) return true;
  if (block.name || block["page?"]) return true;
  if (!block.page) return true;
  if (block.id && block.page.id && block.id === block.page.id) return true;
  if (block.uuid && block.page.uuid && block.uuid === block.page.uuid) return true;
  return false;
}

function markRecentlyUpdated(uuid, ttlMs = 1000) {
  recentlyUpdatedBlocks.add(uuid);
  if (recentlyUpdatedTimers.has(uuid)) {
    clearTimeout(recentlyUpdatedTimers.get(uuid));
  }
  const timer = setTimeout(() => {
    recentlyUpdatedBlocks.delete(uuid);
    recentlyUpdatedTimers.delete(uuid);
  }, ttlMs);
  recentlyUpdatedTimers.set(uuid, timer);
}

function transformTextByMode(text, mode, options) {
  if (mode === "unlink") {
    return LDSScriptureLinker.unlinkScripturesInText(text);
  }
  if (mode === "reformat") {
    return LDSScriptureLinker.reformatScripturesInText(text, options);
  }
  return LDSScriptureLinker.linkScripturesInText(text, options);
}

function getActionVerb(mode) {
  if (mode === "unlink") return "Unlinked";
  if (mode === "reformat") return "Reformatted";
  return "Linked";
}

function getNoMatchMessage(mode, scopeLabel) {
  if (mode === "unlink") return `No Gospel Library scripture links found in ${scopeLabel}.`;
  if (mode === "reformat") return `No Gospel Library scripture links to reformat in ${scopeLabel}.`;
  return `No unlinked scripture references found in ${scopeLabel}.`;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const INTERNAL_PAGE_PROP_KEYS = new Set([
  "id", "uuid", "title", "name", "originalName", "original-name", "type",
  "createdAt", "updatedAt", "created-at", "updated-at", "file", "format",
  "journal?", "journalDay", "journal-day", "namespace", "filters", "icon", "public"
]);

function hasUserProperties(props) {
  if (!props || typeof props !== "object") return false;
  for (const [key, val] of Object.entries(props)) {
    if (INTERNAL_PAGE_PROP_KEYS.has(key)) continue;
    if (val !== undefined && val !== null && val !== "") {
      if (Array.isArray(val) && val.length === 0) continue;
      return true;
    }
  }
  return false;
}

function hasNonEmptyBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  for (const blk of blocks) {
    if (!blk) continue;
    if (typeof blk.content === "string" && blk.content.trim().length > 0) return true;
    if (hasUserProperties(blk.properties)) return true;
    if (hasNonEmptyBlocks(blk.children)) return true;
  }
  return false;
}

function isProtectedCodeOrMacroOffset(text, offset, end) {
  const pats = [/```[\s\S]*?```/g, /~~~[\s\S]*?~~~/g, /`[^`\n]+`/g, /\{\{[\s\S]*?\}\}/g];
  for (const pat of pats) {
    pat.lastIndex = 0;
    let m;
    while ((m = pat.exec(text)) !== null) {
      if (offset < m.index + m[0].length && end > m.index) return true;
    }
  }
  return false;
}

/**
 * In Logseq DB graphs, [[1 Ne. 3:7]] is stored in block.content as [[<uuid>]].
 * Resolves scripture UUID wikilinks to [[Page Title]] before parsing, and records
 * a map so unchanged DB page references can keep their native [[<uuid>]] form.
 */
async function resolveUuidWikiLinks(text, mode, options) {
  const empty = { text, resolvedByLowerTitle: new Map() };
  if (!text || typeof text !== "string" || !logseq?.Editor?.getPage) {
    return empty;
  }

  const uuidLinkRegex = /\[\[([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]\]/gi;
  const uniqueUuids = new Set();
  let scanMatch;
  while ((scanMatch = uuidLinkRegex.exec(text)) !== null) {
    if (!isProtectedCodeOrMacroOffset(text, scanMatch.index, scanMatch.index + scanMatch[0].length)) {
      uniqueUuids.add(scanMatch[1].toLowerCase());
    }
  }
  if (uniqueUuids.size === 0) return empty;

  const pageByUuid = new Map();
  for (const uuid of uniqueUuids) {
    try {
      const page = await logseq.Editor.getPage(uuid);
      if (page) {
        const title = page.originalName || page.title || page.name;
        if (typeof title === "string" && title.trim()) {
          pageByUuid.set(uuid, { uuid, title: title.trim(), page });
        }
      }
    } catch (_) {
      // Ignore unresolvable UUIDs
    }
  }
  if (pageByUuid.size === 0) return empty;

  const resolvedByLowerTitle = new Map();
  const prefix = typeof options.nodePrefix === "string" ? options.nodePrefix : "";
  const gospelFollowRegex =
    /^(?::[\d,\s\-—–:]+)?\s*\[[^\]]*\]\((?:https?:\/\/(?:www\.)?churchofjesuschrist\.org|gospellibrary:\/\/)/i;

  uuidLinkRegex.lastIndex = 0;
  const resolvedText = text.replace(uuidLinkRegex, (fullMatch, rawUuid, offset) => {
    const end = offset + fullMatch.length;
    if (isProtectedCodeOrMacroOffset(text, offset, end)) return fullMatch;

    const info = pageByUuid.get(rawUuid.toLowerCase());
    if (!info) return fullMatch;

    const after = text.slice(end);
    const hasGospelLink = gospelFollowRegex.test(after);

    if (mode === "link") {
      if (hasGospelLink) return fullMatch;
      let refCandidate = info.title;
      if (prefix && refCandidate.startsWith(prefix)) {
        refCandidate = refCandidate.slice(prefix.length);
      }
      if (!LDSScriptureLinker.parseReference(refCandidate, options)) {
        return fullMatch;
      }
    } else if (!hasGospelLink) {
      return fullMatch;
    }

    resolvedByLowerTitle.set(info.title.toLowerCase(), {
      uuid: rawUuid,
      title: info.title,
      page: info.page
    });
    return `[[${info.title}]]`;
  });

  return { text: resolvedText, resolvedByLowerTitle };
}

function finalizeReplacedPagesAndRestoreUuids(result, resolvedByLowerTitle, mode) {
  const replacedPages = Array.isArray(result.replacedPages) ? result.replacedPages : [];
  const replacedLowerSet = new Set(replacedPages.map((r) => r.rawTarget.toLowerCase()));

  let finalText = result.text;
  for (const entry of replacedPages) {
    const resolved = resolvedByLowerTitle.get(entry.rawTarget.toLowerCase());
    if (resolved) {
      entry.pageUuid = resolved.uuid;
    }
  }

  if ((mode === "link" || mode === "reformat") && resolvedByLowerTitle.size > 0) {
    for (const [lowerTitle, resolved] of resolvedByLowerTitle.entries()) {
      if (!replacedLowerSet.has(lowerTitle)) {
        const titleRegex = new RegExp(`\\[\\[${escapeRegExp(resolved.title)}\\]\\]`, "g");
        finalText = finalText.replace(titleRegex, `[[${resolved.uuid}]]`);
      }
    }
  }

  return {
    ...result,
    text: finalText,
    replacedPages
  };
}

/**
 * Deletes empty, unreferenced pages left behind when `[[1 Ne. 3:7]]` is normalized
 * to `[[1 Nephi 3:7]]` or converted to a direct link. Never deletes any page that
 * is a journal, is the current open page, has blocks, has custom properties, or
 * still has linked references anywhere in the graph.
 */
async function cleanupOrphanedSourcePages(replacedPages, settleDelayMs = 150) {
  if (!Array.isArray(replacedPages) || replacedPages.length === 0) return [];
  if (!logseq?.Editor?.getPage || !logseq?.Editor?.deletePage) return [];

  const deduped = new Map();
  for (const entry of replacedPages) {
    if (!entry || !entry.rawTarget) continue;
    const key = (entry.pageUuid || entry.rawTarget).toLowerCase();
    if (!deduped.has(key)) deduped.set(key, entry);
  }
  if (deduped.size === 0) return [];

  if (settleDelayMs > 0) {
    await sleep(settleDelayMs);
  }

  let currentPage = null;
  if (typeof logseq.Editor.getCurrentPage === "function") {
    try {
      currentPage = await logseq.Editor.getCurrentPage();
    } catch (_) {
      currentPage = null;
    }
  }

  const deleted = [];
  for (const candidate of deduped.values()) {
    try {
      const page = await logseq.Editor.getPage(candidate.pageUuid || candidate.rawTarget);
      if (!page || page["journal?"]) continue;

      if (
        currentPage &&
        ((page.uuid && currentPage.uuid === page.uuid) ||
          (page.name && currentPage.name && page.name.toLowerCase() === currentPage.name.toLowerCase()))
      ) {
        continue;
      }

      if (typeof logseq.Editor.getPageLinkedReferences !== "function") continue;
      const refs = await logseq.Editor.getPageLinkedReferences(page.uuid || page.originalName || page.name);
      if (!Array.isArray(refs)) continue;
      const stillReferenced = refs.some(
        (pair) => Array.isArray(pair) && Array.isArray(pair[1]) && pair[1].length > 0
      );
      if (stillReferenced) continue;

      if (hasUserProperties(page.properties)) continue;
      if (typeof logseq.Editor.getPageProperties === "function") {
        const props = await logseq.Editor.getPageProperties(page.uuid || page.originalName || page.name);
        if (hasUserProperties(props)) continue;
      }

      if (typeof logseq.Editor.getPageBlocksTree !== "function") continue;
      const blocks = await logseq.Editor.getPageBlocksTree(page.uuid || page.originalName || page.name);
      if (!Array.isArray(blocks) || hasNonEmptyBlocks(blocks)) continue;

      const deleteTarget = page.originalName || page.name || candidate.rawTarget;
      await logseq.Editor.deletePage(deleteTarget);
      if (typeof logseq.Editor.deleteRecycledPagePermanently === "function") {
        try {
          await logseq.Editor.deleteRecycledPagePermanently(page.uuid || deleteTarget);
        } catch (_) {
          // Non-DB or unsupported graphs simply ignore permanent recycle cleanup
        }
      }
      deleted.push(deleteTarget);
    } catch (_) {
      // Never fail user edits if cleanup encounters a transient DB error
    }
  }

  return deleted;
}

function isBlockOptedOut(block) {
  if (!block) return false;
  if (block.properties) {
    const propVal = block.properties["scripture-link"] ?? block.properties.scriptureLink;
    if (propVal === false || propVal === "false") return true;
  }
  return typeof block.content === "string" && /^[ \t]*scripture-link::[ \t]*false\b/im.test(block.content);
}

async function exitEditingIfPossible() {
  if (typeof logseq?.Editor?.exitEditingMode === "function") {
    try {
      await logseq.Editor.exitEditingMode(false);
      await sleep(50);
    } catch (_) {
      // Ignore if editor is not currently in editing mode
    }
  }
}

/**
 * Transforms scripture references inside a specific block by UUID.
 */
async function transformBlockByUuid(
  uuid,
  mode = "link",
  showToast = false,
  bypassRecentGuard = false,
  parserOverrides = {},
  skipCleanup = false
) {
  if (!uuid || inFlightBlocks.has(uuid)) return { changed: false, count: 0, replacedPages: [] };
  if (!bypassRecentGuard && recentlyUpdatedBlocks.has(uuid)) {
    return { changed: false, count: 0, replacedPages: [] };
  }

  inFlightBlocks.add(uuid);
  try {
    const block = await logseq.Editor.getBlock(uuid);
    if (!block || !block.content || isPageNode(block)) {
      if (showToast) {
        logseq.UI.showMsg(getNoMatchMessage(mode, "this block"), "info");
      }
      return { changed: false, count: 0, replacedPages: [] };
    }

    if (mode === "link" && isBlockOptedOut(block)) {
      if (showToast) {
        logseq.UI.showMsg("Scripture auto-linking is opted out on this block.", "info");
      }
      return { changed: false, count: 0, replacedPages: [] };
    }

    const options = getParserOptions(parserOverrides);
    const { text: resolvedContent, resolvedByLowerTitle } = await resolveUuidWikiLinks(
      block.content,
      mode,
      options
    );
    const rawResult = transformTextByMode(resolvedContent, mode, options);
    const result = finalizeReplacedPagesAndRestoreUuids(rawResult, resolvedByLowerTitle, mode);

    if (result.changed) {
      let nextText = result.text;
      if (
        mode === "unlink" &&
        options.triggerMode !== "brackets" &&
        (logseq.settings?.autoLinkOnEdit !== false) &&
        !/^[ \t]*scripture-link::[ \t]*false\b/im.test(nextText)
      ) {
        nextText = `${nextText}\nscripture-link:: false`;
      }

      if (nextText !== block.content) {
        markRecentlyUpdated(uuid, 1000);
        await logseq.Editor.updateBlock(uuid, nextText);
      }

      if (!skipCleanup && result.replacedPages.length > 0) {
        await cleanupOrphanedSourcePages(result.replacedPages);
      }

      if (showToast) {
        const verb = getActionVerb(mode);
        logseq.UI.showMsg(
          `${verb} ${result.count} scripture reference${result.count > 1 ? "s" : ""} 📖`,
          "success"
        );
      }
      return { changed: true, count: result.count, replacedPages: result.replacedPages };
    }

    if (showToast) {
      logseq.UI.showMsg(getNoMatchMessage(mode, "this block"), "info");
    }
    return { changed: false, count: 0, replacedPages: [] };
  } finally {
    inFlightBlocks.delete(uuid);
  }
}

/**
 * Processes all selected blocks if any are selected, or falls back to the current block.
 */
async function processSelectedOrCurrentBlocks(mode = "link") {
  const parserOverrides = mode === "link" ? { triggerMode: "all" } : {};

  let selected = null;
  if (typeof logseq.Editor.getSelectedBlocks === "function") {
    selected = await logseq.Editor.getSelectedBlocks();
  }

  if (Array.isArray(selected) && selected.length > 0) {
    let totalCount = 0;
    const allReplacedPages = [];
    for (const blk of selected) {
      if (blk && blk.uuid) {
        const res = await transformBlockByUuid(blk.uuid, mode, false, true, parserOverrides, true);
        totalCount += res.count;
        if (res.replacedPages && res.replacedPages.length > 0) {
          allReplacedPages.push(...res.replacedPages);
        }
      }
    }
    if (allReplacedPages.length > 0) {
      await cleanupOrphanedSourcePages(allReplacedPages);
    }
    if (totalCount > 0) {
      const verb = getActionVerb(mode);
      logseq.UI.showMsg(
        `${verb} ${totalCount} scripture reference${totalCount > 1 ? "s" : ""} across selected blocks 📖`,
        "success"
      );
    } else {
      logseq.UI.showMsg(getNoMatchMessage(mode, "the selected blocks"), "info");
    }
    return;
  }

  const current = await logseq.Editor.getCurrentBlock();
  if (current && current.uuid) {
    await exitEditingIfPossible();
    await transformBlockByUuid(current.uuid, mode, true, true, parserOverrides);
  } else {
    logseq.UI.showMsg("Place your cursor in a block first.", "info");
  }
}

/**
 * Transforms all scripture references on the current page.
 */
async function processCurrentPage(mode = "link") {
  const page = await logseq.Editor.getCurrentPage();
  if (!page) {
    logseq.UI.showMsg("Open a page first.", "info");
    return;
  }

  const blocks = await logseq.Editor.getCurrentPageBlocksTree();
  const options = getParserOptions();
  let totalCount = 0;
  const allReplacedPages = [];

  async function walk(nodes) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (node && node.uuid && node.content && !isPageNode(node) && !inFlightBlocks.has(node.uuid)) {
        if (!(mode === "link" && isBlockOptedOut(node))) {
          inFlightBlocks.add(node.uuid);
          try {
            const { text: resolvedContent, resolvedByLowerTitle } = await resolveUuidWikiLinks(
              node.content,
              mode,
              options
            );
            const rawResult = transformTextByMode(resolvedContent, mode, options);
            const result = finalizeReplacedPagesAndRestoreUuids(rawResult, resolvedByLowerTitle, mode);
            if (result.changed) {
              let nextText = result.text;
              if (
                mode === "unlink" &&
                options.triggerMode !== "brackets" &&
                (logseq.settings?.autoLinkOnEdit !== false) &&
                !/^[ \t]*scripture-link::[ \t]*false\b/im.test(nextText)
              ) {
                nextText = `${nextText}\nscripture-link:: false`;
              }
              if (nextText !== node.content) {
                markRecentlyUpdated(node.uuid, 800);
                await logseq.Editor.updateBlock(node.uuid, nextText);
              }
              totalCount += result.count;
              if (result.replacedPages.length > 0) {
                allReplacedPages.push(...result.replacedPages);
              }
            }
          } finally {
            inFlightBlocks.delete(node.uuid);
          }
        }
      }
      if (node && Array.isArray(node.children) && node.children.length > 0) {
        await walk(node.children);
      }
    }
  }

  await walk(blocks);

  if (allReplacedPages.length > 0) {
    await cleanupOrphanedSourcePages(allReplacedPages);
  }

  if (totalCount > 0) {
    const verb = getActionVerb(mode);
    logseq.UI.showMsg(
      `${verb} ${totalCount} scripture reference${totalCount > 1 ? "s" : ""} on this page 📖`,
      "success"
    );
  } else {
    logseq.UI.showMsg(getNoMatchMessage(mode, "this page"), "info");
  }
}

function main() {
  logseq.useSettingsSchema(SETTINGS_SCHEMA);

  // 1. Slash command
  logseq.Editor.registerSlashCommand("Link Scriptures (Gospel Library)", async (e) => {
    await exitEditingIfPossible();
    await transformBlockByUuid(e.uuid, "link", true, true, { triggerMode: "all" });
  });

  // 2. Block Context Menu items
  logseq.Editor.registerBlockContextMenuItem("Link Scriptures to Gospel Library", async (e) => {
    await transformBlockByUuid(e.uuid, "link", true, true, { triggerMode: "all" });
  });

  logseq.Editor.registerBlockContextMenuItem("Unlink Scriptures (Gospel Library)", async (e) => {
    await transformBlockByUuid(e.uuid, "unlink", true, true);
  });

  // 3. Command Palette & Keyboard Shortcut
  logseq.App.registerCommandPalette(
    {
      key: "lds-link-scriptures-block",
      label: "LDS: Link Scriptures in Current Block(s) to Gospel Library",
      keybinding: {
        binding: "mod+shift+s"
      }
    },
    async () => {
      await processSelectedOrCurrentBlocks("link");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-link-scriptures-page",
      label: "LDS: Link All Scriptures on Current Page to Gospel Library"
    },
    async () => {
      await processCurrentPage("link");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-unlink-scriptures-block",
      label: "LDS: Unlink Scriptures in Current Block(s)"
    },
    async () => {
      await processSelectedOrCurrentBlocks("unlink");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-unlink-scriptures-page",
      label: "LDS: Unlink All Scriptures on Current Page"
    },
    async () => {
      await processCurrentPage("unlink");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-reformat-scriptures-page",
      label: "LDS: Reformat All Scripture Links on Current Page"
    },
    async () => {
      await processCurrentPage("reformat");
    }
  );

  // 4. Automatic linking when blocks are edited (once user presses Enter or exits the block)
  const pendingTimers = new Map();
  let activeEditingUuid = null;
  let lastCheckEditingTs = 0;

  function scheduleBlockCheck(uuid, delayMs = 150) {
    if (!uuid || recentlyUpdatedBlocks.has(uuid)) return;
    if (pendingTimers.has(uuid)) {
      clearTimeout(pendingTimers.get(uuid));
    }
    const timer = setTimeout(async () => {
      pendingTimers.delete(uuid);
      const settings = logseq.settings || {};
      if (settings.autoLinkOnEdit === false) return;
      if (recentlyUpdatedBlocks.has(uuid)) return;

      const currentEditingUuid = await logseq.Editor.checkEditing();
      if (currentEditingUuid !== uuid) {
        await transformBlockByUuid(uuid, "link", false, false);
      }
    }, delayMs);
    pendingTimers.set(uuid, timer);
  }

  async function refreshActiveBlock(force = false) {
    const now = Date.now();
    if (!force && now - lastCheckEditingTs < 300) return;
    lastCheckEditingTs = now;

    const current = await logseq.Editor.checkEditing();
    if (typeof current === "string" && current) {
      if (activeEditingUuid && activeEditingUuid !== current) {
        scheduleBlockCheck(activeEditingUuid, 80);
      }
      activeEditingUuid = current;
    }
  }

  let hostDoc = null;
  let onKeyDown = null;
  let onFocusOut = null;
  let onFocusIn = null;

  try {
    hostDoc = parent && parent.document;
    if (hostDoc) {
      onKeyDown = async (e) => {
        const settings = logseq.settings || {};
        if (settings.autoLinkOnEdit === false) return;

        if (e.key === "Enter" && !e.shiftKey) {
          const uuidBeforeEnter = activeEditingUuid || (await logseq.Editor.checkEditing());
          if (typeof uuidBeforeEnter === "string" && uuidBeforeEnter) {
            scheduleBlockCheck(uuidBeforeEnter, 150);
          }
        } else if (e.key === "Escape" || e.key === "Tab" || e.key === "ArrowUp" || e.key === "ArrowDown") {
          const uuidBeforeNav = activeEditingUuid || (await logseq.Editor.checkEditing());
          if (typeof uuidBeforeNav === "string" && uuidBeforeNav) {
            scheduleBlockCheck(uuidBeforeNav, 100);
          }
        } else {
          refreshActiveBlock(false);
        }
      };

      onFocusOut = async () => {
        const settings = logseq.settings || {};
        if (settings.autoLinkOnEdit === false) return;
        const uuidOnBlur = activeEditingUuid || (await logseq.Editor.checkEditing());
        if (typeof uuidOnBlur === "string" && uuidOnBlur) {
          scheduleBlockCheck(uuidOnBlur, 120);
        }
      };

      onFocusIn = () => {
        const settings = logseq.settings || {};
        if (settings.autoLinkOnEdit === false) return;
        refreshActiveBlock(true);
      };

      hostDoc.addEventListener("keydown", onKeyDown, true);
      hostDoc.addEventListener("focusout", onFocusOut, true);
      hostDoc.addEventListener("focusin", onFocusIn, true);
    }
  } catch (err) {
    console.warn("[LDS Scripture Auto-Linker] Could not attach host document listeners:", err);
  }

  // Track block focus changes via DB.onChanged on the actively edited block only
  let lastEditedUuid = null;
  const unsubscribeDb = logseq.DB.onChanged(async () => {
    const settings = logseq.settings || {};
    if (settings.autoLinkOnEdit === false) return;

    const editingUuid = await logseq.Editor.checkEditing();

    if (lastEditedUuid && lastEditedUuid !== editingUuid) {
      const prevUuid = lastEditedUuid;
      lastEditedUuid = typeof editingUuid === "string" ? editingUuid : null;
      await transformBlockByUuid(prevUuid, "link", false, false);
    } else if (typeof editingUuid === "string") {
      lastEditedUuid = editingUuid;
    }
  });

  if (typeof logseq.beforeunload === "function") {
    logseq.beforeunload(async () => {
      if (hostDoc) {
        if (onKeyDown) hostDoc.removeEventListener("keydown", onKeyDown, true);
        if (onFocusOut) hostDoc.removeEventListener("focusout", onFocusOut, true);
        if (onFocusIn) hostDoc.removeEventListener("focusin", onFocusIn, true);
      }
      for (const timer of pendingTimers.values()) {
        clearTimeout(timer);
      }
      pendingTimers.clear();
      for (const timer of recentlyUpdatedTimers.values()) {
        clearTimeout(timer);
      }
      recentlyUpdatedTimers.clear();
      if (typeof unsubscribeDb === "function") {
        unsubscribeDb();
      }
    });
  }

  console.info("[LDS Scripture Auto-Linker] Loaded and ready.");
}

if (typeof logseq !== "undefined" && typeof logseq.ready === "function" && !(typeof module === "object" && module.exports)) {
  logseq.ready(main).catch(console.error);
}

if (typeof module === "object" && module.exports) {
  module.exports = {
    SETTINGS_SCHEMA,
    getParserOptions,
    isPageNode,
    resolveUuidWikiLinks,
    cleanupOrphanedSourcePages,
    transformBlockByUuid,
    processSelectedOrCurrentBlocks,
    processCurrentPage,
    main
  };
}
