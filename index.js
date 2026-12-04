/**
 * Logseq Plugin: Gospel Library Scripture Auto-Linker
 *
 * Converts scripture references like `[[1 Nephi 3:7]]` or `[[1 Ne. 3:7]]` into:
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
      "'brackets' (Default / Recommended): only links references wrapped in [[...]]. 'smart': auto-links unambiguous books like 1 Nephi 3:7 while requiring [[...]] or another clue for ordinary names like Mark or Job. 'all': auto-links all valid scripture references."
  },
  {
    key: "autoConvertPastedUrls",
    type: "boolean",
    default: true,
    title: "Automatically convert pasted Gospel Library URLs",
    description:
      "When enabled, pasting a churchofjesuschrist.org/study/scriptures/... or gospellibrary://... URL into a block automatically converts it into your configured scripture link format when you press Enter or exit the block."
  },
  {
    key: "linkStyle",
    type: "enum",
    default: "hybrid",
    enumChoices: ["hybrid", "direct"],
    enumPicker: "select",
    title: "Scripture Link Format",
    description:
      "'hybrid' (Recommended): creates a linked Logseq page + clickable Gospel Library icon link ([[1 Nephi 3:7]] [📖](https://...)). 'direct': creates a clickable external link only ([1 Nephi 3:7](https://...))."
  },
  {
    key: "linkIcon",
    type: "string",
    default: "📖",
    title: "Gospel Library Link Icon",
    description:
      "The label/icon used for the external Gospel Library link next to the [[Scripture]] page in 'hybrid' mode. Square brackets are stripped automatically."
  },
  {
    key: "language",
    type: "string",
    default: "eng",
    title: "Gospel Library Language Code",
    description:
      "3-letter Church language code for Gospel Library https:// URLs (e.g., eng, spa, por, fra, deu, jpn, kor, zho; invalid values fall back to 'eng'). Ignored when gospellibrary:// protocol is enabled. Note: book recognition matches English names and abbreviations."
  },
  {
    key: "useAppProtocol",
    type: "boolean",
    default: false,
    title: "Use gospellibrary:// app deep links instead of https:// (Advanced)",
    description:
      "Enable only if your OS handles gospellibrary:// links directly (note: gospellibrary:// deep links ignore the Language Code setting). Standard https:// links work in browsers and open the Gospel Library app on mobile devices."
  },
  {
    key: "nodePrefix",
    type: "string",
    default: "",
    title: "Scripture Page Prefix (Optional)",
    description:
      "Optional prefix added to created scripture pages (e.g., 'Scriptures/' → [[Scriptures/1 Nephi 3:7]] in Markdown graphs, or 'Scripture - ' in Logseq DB graphs). Not sure which graph type you have? Leave blank."
  },
  {
    key: "nodeGranularity",
    type: "enum",
    default: "verse",
    enumChoices: ["verse", "chapter"],
    enumPicker: "select",
    title: "Group Scripture Pages by Verse or Chapter",
    description:
      "'verse': creates a separate Logseq page for each verse reference ([[1 Nephi 3:7]]). 'chapter': groups verse notes under one page per chapter ([[1 Nephi 3]]:7 [📖](...)), so overlapping verses like Moroni 10:4 and Moroni 10:3-5 appear together in Linked References."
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
const cleanupTimers = new Set();
let suppressExitAutoLinkCount = 0;
let editExitWatchTimer = null;

function clearEditExitWatchTimer() {
  if (editExitWatchTimer !== null) {
    clearTimeout(editExitWatchTimer);
    editExitWatchTimer = null;
  }
}

function getParserOptions(overrides = {}) {
  const settings = (logseq && logseq.settings) || {};
  const rawLang = typeof settings.language === "string" ? settings.language.trim() : "";
  const lang = /^[a-z]{3}$/i.test(rawLang) ? rawLang.toLowerCase() : "eng";
  const rawIcon = typeof settings.linkIcon === "string" ? settings.linkIcon.replace(/[\[\]\r\n]/g, "").trim() : "";
  const icon = rawIcon || "📖";
  const rawNodePrefix = typeof settings.nodePrefix === "string" ? settings.nodePrefix.replace(/[\[\]\r\n]/g, "") : "";
  const triggerMode =
    settings.triggerMode === "smart" || settings.triggerMode === "all" ? settings.triggerMode : "brackets";
  return {
    triggerMode,
    autoConvertPastedUrls: settings.autoConvertPastedUrls !== false,
    linkStyle: settings.linkStyle === "direct" ? "direct" : "hybrid",
    icon,
    lang,
    useAppProtocol: Boolean(settings.useAppProtocol),
    nodePrefix: rawNodePrefix,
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

function getBlockText(block) {
  if (!block) return "";
  if (typeof block.content === "string" && block.content.length > 0) {
    return block.content;
  }
  if (typeof block.title === "string") {
    return block.title;
  }
  return "";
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

function clearRuntimeState() {
  for (const timer of recentlyUpdatedTimers.values()) {
    clearTimeout(timer);
  }
  recentlyUpdatedTimers.clear();
  recentlyUpdatedBlocks.clear();
  for (const entry of cleanupTimers) {
    clearTimeout(entry.timer);
    entry.cancel();
  }
  cleanupTimers.clear();
  inFlightBlocks.clear();
  clearEditExitWatchTimer();
  suppressExitAutoLinkCount = 0;
}

function transformTextByMode(text, mode, options) {
  if (mode === "unlink") {
    return LDSScriptureLinker.unlinkScripturesInText(text, { nodePrefix: options.nodePrefix });
  }
  if (mode === "reformat") {
    return LDSScriptureLinker.reformatScripturesInText(text, options);
  }
  if (mode === "convert-urls") {
    if (typeof LDSScriptureLinker.convertGospelLibraryUrlsInText === "function") {
      return LDSScriptureLinker.convertGospelLibraryUrlsInText(text, options);
    }
    return { text, changed: false, count: 0, replacedPages: [] };
  }
  if (
    mode === "link" &&
    options.autoConvertPastedUrls !== false &&
    typeof LDSScriptureLinker.convertGospelLibraryUrlsInText === "function"
  ) {
    const urlRes = LDSScriptureLinker.convertGospelLibraryUrlsInText(text, options);
    const linkRes = LDSScriptureLinker.linkScripturesInText(urlRes.text, options);
    return {
      text: linkRes.text,
      changed: urlRes.changed || linkRes.changed,
      count: urlRes.count + linkRes.count,
      replacedPages: linkRes.replacedPages
    };
  }
  return LDSScriptureLinker.linkScripturesInText(text, options);
}

function getActionVerb(mode) {
  if (mode === "unlink") return "Unlinked";
  if (mode === "reformat") return "Reformatted";
  if (mode === "convert-urls") return "Converted";
  return "Linked";
}

function getCountNoun(mode, count) {
  if (mode === "convert-urls") {
    return `Gospel Library URL${count > 1 ? "s" : ""}`;
  }
  return `scripture reference${count > 1 ? "s" : ""}`;
}

function getNoMatchMessage(mode, scopePhrase, parserOverrides = {}) {
  if (mode === "unlink") return `No Gospel Library scripture links found ${scopePhrase}.`;
  if (mode === "reformat") return `No Gospel Library scripture links to reformat ${scopePhrase}.`;
  if (mode === "convert-urls") return `No bare Gospel Library URLs found ${scopePhrase}.`;
  if (mode === "link" && parserOverrides.triggerMode === "brackets" && scopePhrase === "on this page") {
    return "No unlinked bracketed ([[...]]) scripture references found on this page.";
  }
  return `No unlinked scripture references found ${scopePhrase}.`;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitCleanupSettle(ms) {
  return new Promise((resolve) => {
    const entry = {
      timer: null,
      cancel: () => {
        cleanupTimers.delete(entry);
        resolve(false);
      }
    };
    entry.timer = setTimeout(() => {
      cleanupTimers.delete(entry);
      resolve(true);
    }, ms);
    cleanupTimers.add(entry);
  });
}

const INTERNAL_PAGE_PROP_KEYS = new Set([
  "id", "uuid", "title", "name", "originalName", "original-name", "type",
  "createdAt", "updatedAt", "created-at", "updated-at", "file", "format",
  "journal?", "journalDay", "journal-day", "namespace", "filters"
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
    if (Array.isArray(blk)) return true; // BlockUUIDTuple [uuid, children]
    if (typeof blk.content === "string" && blk.content.trim().length > 0) return true;
    if (typeof blk.title === "string" && blk.title.trim().length > 0) return true;
    if (hasUserProperties(blk.properties)) return true;
    if (hasNonEmptyBlocks(blk.children)) return true;
  }
  return false;
}

function isProtectedCodeOrMacroOffset(text, offset, end) {
  const pats = [
    /```[\s\S]*?```/g,
    /~~~[\s\S]*?~~~/g,
    /`[^`\n]+`/g,
    /\{\{[\s\S]*?\}\}/g,
    /#\+BEGIN_(?:QUERY|SRC|QUOTE|EXAMPLE|EXPORT|COMMENT)\b[\s\S]*?#\+END_(?:QUERY|SRC|QUOTE|EXAMPLE|EXPORT|COMMENT)\b/gi,
    /^[ \t]*[A-Za-z0-9_.-]+::.*$/gm,
    /#\[\[[^\]]+\]\]/g
  ];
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
  if (mode === "convert-urls") return empty;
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
  const prefix =
    typeof options.nodePrefix === "string" ? options.nodePrefix.replace(/[\[\]\r\n]/g, "") : "";
  const gospelFollowRegex =
    /^(?::[\d,\s\-—–:]+)?\s*\[[^\]]*\]\((?:https?:\/\/(?:www\.)?churchofjesuschrist\.org\/study\/scriptures\/|gospellibrary:\/\/content\/scriptures\/)/i;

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
      if (prefix && refCandidate.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase()) {
        refCandidate = refCandidate.slice(prefix.length);
      }
      const isValidRef =
        typeof LDSScriptureLinker.isValidScriptureReference === "function"
          ? LDSScriptureLinker.isValidScriptureReference(refCandidate, options)
          : Boolean(LDSScriptureLinker.parseReference(refCandidate, options));
      if (!isValidRef) {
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
        const titleRegex = new RegExp(`\\[\\[${escapeRegExp(resolved.title)}\\]\\]`, "gi");
        finalText = finalText.replace(titleRegex, (match, offset) => {
          if (isProtectedCodeOrMacroOffset(finalText, offset, offset + match.length)) {
            return match;
          }
          return `[[${resolved.uuid}]]`;
        });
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
 * is a journal, non-page entity, namespace parent, is the current open page (or
 * parent page of a zoomed block), has blocks, has custom properties, or still has
 * linked references anywhere in the graph.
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
    const proceeded = await waitCleanupSettle(settleDelayMs);
    if (!proceeded) return [];
  }

  let isDbGraph = false;
  if (typeof logseq?.App?.checkCurrentIsDbGraph === "function") {
    try {
      isDbGraph = Boolean(await logseq.App.checkCurrentIsDbGraph());
    } catch (_) {
      isDbGraph = false;
    }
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
      if (page.type && String(page.type).toLowerCase() !== "page") continue;

      const pageDisplayName = page.originalName || page.title || page.name;
      const pageNameLower = String(pageDisplayName || "").toLowerCase();
      if (currentPage) {
        const sameUuid =
          page.uuid && (currentPage.uuid === page.uuid || currentPage.page?.uuid === page.uuid);
        const sameId =
          page.id && (currentPage.id === page.id || currentPage.page?.id === page.id);
        const curNameLower = String(
          currentPage.originalName || currentPage.title || currentPage.name || ""
        ).toLowerCase();
        const sameName = pageNameLower && curNameLower && pageNameLower === curNameLower;
        if (sameUuid || sameId || sameName) {
          continue;
        }
      }

      const nsName = pageDisplayName;
      if (nsName && typeof logseq.Editor.getPagesFromNamespace === "function") {
        try {
          const nsPages = await logseq.Editor.getPagesFromNamespace(nsName);
          if (
            Array.isArray(nsPages) &&
            nsPages.some((p) => {
              if (!p) return false;
              const pName = String(p.originalName || p.title || p.name || "").toLowerCase();
              if (page.uuid && p.uuid && p.uuid === page.uuid) return false;
              if (pageNameLower && pName && pName === pageNameLower) return false;
              return true;
            })
          ) {
            continue;
          }
        } catch (_) {
          // Some DB graph builds reject namespace queries for non-namespace titles
        }
      }

      const pageIdent = isDbGraph
        ? page.uuid || pageDisplayName
        : pageDisplayName || page.uuid;
      if (!pageIdent) continue;

      if (typeof logseq.Editor.getPageLinkedReferences !== "function") continue;
      const refs = await logseq.Editor.getPageLinkedReferences(pageIdent);
      if (!Array.isArray(refs)) continue;
      const stillReferenced = refs.some(
        (pair) => Array.isArray(pair) && Array.isArray(pair[1]) && pair[1].length > 0
      );
      if (stillReferenced) continue;

      if (hasUserProperties(page.properties)) continue;
      if (typeof logseq.Editor.getPageProperties === "function") {
        const props = await logseq.Editor.getPageProperties(pageIdent);
        if (hasUserProperties(props)) continue;
      }

      if (typeof logseq.Editor.getPageBlocksTree !== "function") continue;
      const blocks = await logseq.Editor.getPageBlocksTree(pageIdent);
      if (!Array.isArray(blocks) || hasNonEmptyBlocks(blocks)) continue;

      const deleteTarget = pageDisplayName || candidate.rawTarget;
      await logseq.Editor.deletePage(deleteTarget);
      deleted.push(deleteTarget);
    } catch (_) {
      // Never fail user edits if cleanup encounters a transient DB error
    }
  }

  return deleted;
}

function stripFencedCodeBlocks(text) {
  return text.replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "");
}

function hasOptOutProperty(props) {
  if (!props || typeof props !== "object") return false;
  for (const [key, val] of Object.entries(props)) {
    const leafKey = key.includes("/") ? key.split("/").pop() : key;
    if (leafKey === "scripture-link" || leafKey === "scriptureLink") {
      if (val === false || val === "false") return true;
    }
  }
  return false;
}

function isBlockOptedOut(block) {
  if (!block) return false;
  if (hasOptOutProperty(block.properties)) return true;
  const text = getBlockText(block);
  if (!text) return false;
  return /^[ \t]*scripture-link::[ \t]*false\b/im.test(stripFencedCodeBlocks(text));
}

async function checkBlockOptedOut(block, uuid) {
  if (isBlockOptedOut(block)) return true;
  if (uuid && typeof logseq?.Editor?.getBlockProperties === "function") {
    try {
      const props = await logseq.Editor.getBlockProperties(uuid);
      if (hasOptOutProperty(props)) return true;
    } catch (_) {
      // Ignore transient property read failure
    }
  }
  return false;
}

async function applyBlockOptOut(uuid, nextText, block) {
  let isDbGraph = false;
  if (typeof logseq?.App?.checkCurrentIsDbGraph === "function") {
    try {
      isDbGraph = Boolean(await logseq.App.checkCurrentIsDbGraph());
    } catch (_) {
      isDbGraph = false;
    }
  }

  if (isDbGraph && typeof logseq?.Editor?.upsertBlockProperty === "function") {
    await logseq.Editor.upsertBlockProperty(uuid, "scripture-link", false);
    return nextText;
  }

  const alreadyOptedOut = await checkBlockOptedOut(block, uuid);
  if (
    !alreadyOptedOut &&
    !/^[ \t]*scripture-link::[ \t]*false\b/im.test(stripFencedCodeBlocks(nextText))
  ) {
    return `${nextText.replace(/\n+$/, "")}\nscripture-link:: false`;
  }
  return nextText;
}

async function exitEditingIfPossible() {
  if (typeof logseq?.Editor?.exitEditingMode === "function") {
    clearEditExitWatchTimer();
    suppressExitAutoLinkCount++;
    try {
      await logseq.Editor.exitEditingMode(false);
      await sleep(50);
    } catch (_) {
      // Ignore if editor is not currently in editing mode
    } finally {
      suppressExitAutoLinkCount = Math.max(0, suppressExitAutoLinkCount - 1);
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

  let result = null;
  inFlightBlocks.add(uuid);
  try {
    const block = await logseq.Editor.getBlock(uuid);
    const blockText = getBlockText(block);
    if (!block || !blockText || isPageNode(block)) {
      if (showToast) {
        logseq.UI.showMsg(getNoMatchMessage(mode, "in this block", parserOverrides), "info");
      }
      return { changed: false, count: 0, replacedPages: [] };
    }

    if (String(block.format || "").toLowerCase() === "org") {
      if (showToast) {
        logseq.UI.showMsg("Org-mode blocks are not supported yet.", "info");
      }
      return { changed: false, count: 0, replacedPages: [] };
    }

    if (
      (mode === "link" || mode === "reformat" || mode === "convert-urls") &&
      (await checkBlockOptedOut(block, uuid))
    ) {
      if (showToast) {
        logseq.UI.showMsg(
          "This block has scripture-link:: false. Remove that property to link it.",
          "info"
        );
      }
      return { changed: false, count: 0, replacedPages: [] };
    }

    const options = getParserOptions(parserOverrides);
    const { text: resolvedContent, resolvedByLowerTitle } = await resolveUuidWikiLinks(
      blockText,
      mode,
      options
    );
    const rawResult = transformTextByMode(resolvedContent, mode, options);
    result = finalizeReplacedPagesAndRestoreUuids(rawResult, resolvedByLowerTitle, mode);

    if (result.changed) {
      let nextText = result.text;
      if (
        mode === "unlink" &&
        options.triggerMode !== "brackets" &&
        logseq.settings?.autoLinkOnEdit !== false
      ) {
        markRecentlyUpdated(uuid, 1000);
        nextText = await applyBlockOptOut(uuid, nextText, block);
      }

      if (nextText !== blockText) {
        markRecentlyUpdated(uuid, 1000);
        await logseq.Editor.updateBlock(uuid, nextText);
      }
    }
  } finally {
    inFlightBlocks.delete(uuid);
  }

  if (result && result.changed) {
    if (!skipCleanup && (mode === "link" || mode === "reformat") && result.replacedPages.length > 0) {
      await cleanupOrphanedSourcePages(result.replacedPages);
    }

    if (showToast) {
      const verb = getActionVerb(mode);
      logseq.UI.showMsg(
        `${verb} ${result.count} ${getCountNoun(mode, result.count)} 📖`,
        "success"
      );
    }
    return { changed: true, count: result.count, replacedPages: result.replacedPages };
  }

  if (showToast) {
    logseq.UI.showMsg(getNoMatchMessage(mode, "in this block", parserOverrides), "info");
  }
  return { changed: false, count: 0, replacedPages: [] };
}

/**
 * Processes all selected blocks if any are selected, or falls back to the current block.
 */
async function processSelectedOrCurrentBlocks(mode = "link", parserOverrides = {}) {
  const effectiveOverrides =
    mode === "link" ? { triggerMode: "all", manual: true, ...parserOverrides } : parserOverrides;

  let selected = null;
  if (typeof logseq.Editor.getSelectedBlocks === "function") {
    selected = await logseq.Editor.getSelectedBlocks();
  }

  if (Array.isArray(selected) && selected.length > 0) {
    let totalCount = 0;
    const allReplacedPages = [];
    for (const blk of selected) {
      if (blk && blk.uuid) {
        try {
          const res = await transformBlockByUuid(blk.uuid, mode, false, true, effectiveOverrides, true);
          totalCount += res.count;
          if (res.replacedPages && res.replacedPages.length > 0) {
            allReplacedPages.push(...res.replacedPages);
          }
        } catch (err) {
          console.warn("[Gospel Library Scripture Auto-Linker] Skipping block due to error:", err);
        }
      }
    }
    if ((mode === "link" || mode === "reformat") && allReplacedPages.length > 0) {
      await cleanupOrphanedSourcePages(allReplacedPages);
    }
    if (totalCount > 0) {
      const verb = getActionVerb(mode);
      logseq.UI.showMsg(
        `${verb} ${totalCount} ${getCountNoun(mode, totalCount)} across selected blocks 📖`,
        "success"
      );
    } else {
      logseq.UI.showMsg(getNoMatchMessage(mode, "in the selected blocks", effectiveOverrides), "info");
    }
    return;
  }

  const current = await logseq.Editor.getCurrentBlock();
  if (current && current.uuid) {
    await exitEditingIfPossible();
    await transformBlockByUuid(current.uuid, mode, true, true, effectiveOverrides);
  } else {
    logseq.UI.showMsg("Place your cursor in a block first.", "info");
  }
}

/**
 * Transforms all scripture references on the current page.
 */
async function processCurrentPage(mode = "link", parserOverrides = {}) {
  await exitEditingIfPossible();

  const page = await logseq.Editor.getCurrentPage();
  if (!page) {
    logseq.UI.showMsg("Open a page first.", "info");
    return;
  }

  const blocks = await logseq.Editor.getCurrentPageBlocksTree();
  let totalCount = 0;
  const allReplacedPages = [];

  async function walk(nodes) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || Array.isArray(node)) continue;
      if (node.uuid && getBlockText(node) && !isPageNode(node)) {
        try {
          const res = await transformBlockByUuid(node.uuid, mode, false, true, parserOverrides, true);
          totalCount += res.count;
          if (res.replacedPages && res.replacedPages.length > 0) {
            allReplacedPages.push(...res.replacedPages);
          }
        } catch (err) {
          console.warn("[Gospel Library Scripture Auto-Linker] Skipping block due to error:", err);
        }
      }
      if (Array.isArray(node.children) && node.children.length > 0) {
        await walk(node.children);
      }
    }
  }

  await walk(blocks);

  if ((mode === "link" || mode === "reformat") && allReplacedPages.length > 0) {
    await cleanupOrphanedSourcePages(allReplacedPages);
  }

  if (totalCount > 0) {
    const verb = getActionVerb(mode);
    logseq.UI.showMsg(
      `${verb} ${totalCount} ${getCountNoun(mode, totalCount)} on this page 📖`,
      "success"
    );
  } else {
    logseq.UI.showMsg(getNoMatchMessage(mode, "on this page", parserOverrides), "info");
  }
}

function formatDateToJournalDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return Number(`${y}${m}${d}`);
}

/**
 * Scans journal pages from the last `days` days and links bracketed scripture references.
 */
async function scanRecentJournals(days = 7) {
  await exitEditingIfPossible();

  if (typeof logseq?.Editor?.getAllPages !== "function") {
    logseq.UI.showMsg("Unable to read pages in this graph.", "info");
    return { count: 0, pagesScanned: 0 };
  }

  const allPages = await logseq.Editor.getAllPages();
  if (!Array.isArray(allPages) || allPages.length === 0) {
    logseq.UI.showMsg("No recent journal pages found.", "info");
    return { count: 0, pagesScanned: 0 };
  }

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  const cutoffDay = formatDateToJournalDay(cutoffDate);

  const recentJournals = allPages.filter((page) => {
    if (!page || (!page["journal?"] && String(page.type || "").toLowerCase() !== "journal")) return false;
    const jDay = Number(page.journalDay ?? page["journal-day"]);
    return Number.isFinite(jDay) && jDay >= cutoffDay;
  });

  let totalCount = 0;
  const allReplacedPages = [];

  async function walk(nodes) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || Array.isArray(node)) continue;
      if (node.uuid && getBlockText(node) && !isPageNode(node)) {
        try {
          const res = await transformBlockByUuid(
            node.uuid,
            "link",
            false,
            true,
            { triggerMode: "brackets" },
            true
          );
          totalCount += res.count;
          if (res.replacedPages && res.replacedPages.length > 0) {
            allReplacedPages.push(...res.replacedPages);
          }
        } catch (err) {
          console.warn("[Gospel Library Scripture Auto-Linker] Skipping block due to error:", err);
        }
      }
      if (Array.isArray(node.children) && node.children.length > 0) {
        await walk(node.children);
      }
    }
  }

  for (const page of recentJournals) {
    const ident = page.uuid || page.originalName || page.title || page.name;
    if (!ident || typeof logseq.Editor.getPageBlocksTree !== "function") continue;
    const blocks = await logseq.Editor.getPageBlocksTree(ident);
    await walk(blocks);
  }

  if (allReplacedPages.length > 0) {
    await cleanupOrphanedSourcePages(allReplacedPages);
  }

  if (totalCount > 0) {
    logseq.UI.showMsg(
      `Linked ${totalCount} bracketed scripture reference${totalCount > 1 ? "s" : ""} across ${recentJournals.length} recent journal page${recentJournals.length > 1 ? "s" : ""} 📖`,
      "success"
    );
  } else {
    logseq.UI.showMsg(
      `No unlinked bracketed scripture references found in the last ${days} days of journals.`,
      "info"
    );
  }

  return { count: totalCount, pagesScanned: recentJournals.length };
}

function main() {
  logseq.useSettingsSchema(SETTINGS_SCHEMA);

  // 1. Slash command
  logseq.Editor.registerSlashCommand("Link Scriptures to Gospel Library", async (e) => {
    if (!e || !e.uuid) return;
    await exitEditingIfPossible();
    await transformBlockByUuid(e.uuid, "link", true, true, { triggerMode: "all", manual: true });
  });

  // 2. Block Context Menu items
  logseq.Editor.registerBlockContextMenuItem("Link Scriptures to Gospel Library", async (e) => {
    if (!e || !e.uuid) return;
    await exitEditingIfPossible();
    await transformBlockByUuid(e.uuid, "link", true, true, { triggerMode: "all", manual: true });
  });

  logseq.Editor.registerBlockContextMenuItem("Unlink Gospel Library Scriptures", async (e) => {
    if (!e || !e.uuid) return;
    await exitEditingIfPossible();
    await transformBlockByUuid(e.uuid, "unlink", true, true);
  });

  // 3. Command Palette & Keyboard Shortcut
  logseq.App.registerCommandPalette(
    {
      key: "lds-link-scriptures-block",
      label: "Gospel Library: Link Scriptures in Current Block(s)",
      keybinding: {
        mode: "global",
        binding: "mod+alt+s"
      }
    },
    async () => {
      await processSelectedOrCurrentBlocks("link");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-link-bracketed-scriptures-page",
      label: "Gospel Library: Link Bracketed Scriptures on Current Page"
    },
    async () => {
      await processCurrentPage("link", { triggerMode: "brackets" });
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-link-smart-scriptures-page",
      label: "Gospel Library: Link All Scriptures on Current Page (Smart)"
    },
    async () => {
      await processCurrentPage("link", { triggerMode: "smart" });
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-unlink-scriptures-block",
      label: "Gospel Library: Unlink Scriptures in Current Block(s)"
    },
    async () => {
      await processSelectedOrCurrentBlocks("unlink");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-unlink-scriptures-page",
      label: "Gospel Library: Unlink All Scriptures on Current Page"
    },
    async () => {
      await processCurrentPage("unlink");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-reformat-scriptures-page",
      label: "Gospel Library: Reformat All Scripture Links on Current Page"
    },
    async () => {
      await processCurrentPage("reformat");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-convert-urls-block",
      label: "Gospel Library: Convert Pasted Gospel Library URLs in Current Block(s)"
    },
    async () => {
      await processSelectedOrCurrentBlocks("convert-urls");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-convert-urls-page",
      label: "Gospel Library: Convert Pasted Gospel Library URLs on Current Page"
    },
    async () => {
      await processCurrentPage("convert-urls");
    }
  );

  logseq.App.registerCommandPalette(
    {
      key: "lds-scan-recent-journals",
      label: "Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)"
    },
    async () => {
      await scanRecentJournals(7);
    }
  );

  // 4. Lifecycle: debounced & serialized DB.onChanged + command/route/graph/unload hooks
  let lastEditedUuid = null;
  let editingCheckChain = Promise.resolve();
  let dbChangeTimer = null;
  let graphVersion = 0;
  let isUnloaded = false;
  const verifiedCandidateUuids = new Set();
  const unverifiedCandidateBlocks = new Map();

  function isUndoOrRedoTx(txMeta) {
    if (!txMeta || typeof txMeta !== "object") return false;
    if (txMeta["undo?"] || txMeta["redo?"] || txMeta.undo || txMeta.redo) return true;
    const op = txMeta.outlinerOp || txMeta["outliner-op"] || "";
    return /undo|redo/i.test(String(op));
  }

  function isBackgroundSyncTx(txMeta) {
    if (!txMeta || typeof txMeta !== "object") return false;
    if (txMeta["file-sync?"]) return true;
    const op = txMeta.outlinerOp || txMeta["outliner-op"] || "";
    return /sync|re-?index|parse-file|file-changed|import|pull|git/i.test(String(op));
  }

  function isInteractiveEditorTx(txMeta) {
    if (!txMeta || typeof txMeta !== "object") return false;
    if (isUndoOrRedoTx(txMeta) || isBackgroundSyncTx(txMeta)) return false;
    const op = String(txMeta.outlinerOp || txMeta["outliner-op"] || "").trim();
    if (!op) return false;
    return /^(?:save|insert|split|update|paste|enter|edit|new|merge|cut|format|replace)/i.test(
      op
    );
  }

  function getAutoTransformMode() {
    const settings = logseq.settings || {};
    if (settings.autoLinkOnEdit !== false) return "link";
    if (settings.autoConvertPastedUrls !== false) return "convert-urls";
    return null;
  }

  function getPageIdentFromBlock(blk) {
    if (!blk || !blk.page) return null;
    if (blk.page.uuid) return blk.page.uuid;
    if (blk.page.id !== undefined && blk.page.id !== null) return `id:${blk.page.id}`;
    return null;
  }

  function clearDbChangeTimer() {
    if (dbChangeTimer !== null) {
      clearTimeout(dbChangeTimer);
      dbChangeTimer = null;
    }
  }

  function enqueueEditingCheck(taskFn) {
    editingCheckChain = editingCheckChain
      .then(async () => {
        if (isUnloaded) return;
        await taskFn();
      })
      .catch((err) => {
        console.warn("[Gospel Library Scripture Auto-Linker] Error in editing lifecycle check:", err);
      });
    return editingCheckChain;
  }

  function armEditExitWatchTimer(capturedGraphVersion) {
    clearEditExitWatchTimer();
    if (
      isUnloaded ||
      capturedGraphVersion !== graphVersion ||
      lastEditedUuid === null ||
      getAutoTransformMode() === null ||
      suppressExitAutoLinkCount > 0
    ) {
      return;
    }
    editExitWatchTimer = setTimeout(() => {
      editExitWatchTimer = null;
      if (
        isUnloaded ||
        capturedGraphVersion !== graphVersion ||
        lastEditedUuid === null ||
        getAutoTransformMode() === null ||
        suppressExitAutoLinkCount > 0
      ) {
        return;
      }
      enqueueEditingCheck(async () => {
        if (isUnloaded || capturedGraphVersion !== graphVersion || suppressExitAutoLinkCount > 0) return;
        const autoMode = getAutoTransformMode();
        if (!autoMode) {
          lastEditedUuid = null;
          clearEditExitWatchTimer();
          return;
        }
        const editingUuid = await logseq.Editor.checkEditing();
        if (isUnloaded || capturedGraphVersion !== graphVersion || suppressExitAutoLinkCount > 0) return;

        const normalizedEditingUuid =
          typeof editingUuid === "string" && editingUuid ? editingUuid : null;

        if (lastEditedUuid && normalizedEditingUuid === lastEditedUuid) {
          armEditExitWatchTimer(capturedGraphVersion);
          return;
        }

        const prevUuid = lastEditedUuid;
        lastEditedUuid = normalizedEditingUuid;
        if (lastEditedUuid !== null) {
          armEditExitWatchTimer(capturedGraphVersion);
        } else {
          clearEditExitWatchTimer();
        }

        if (prevUuid && prevUuid !== normalizedEditingUuid) {
          await transformBlockByUuid(prevUuid, autoMode, false, false);
        }
      });
    }, 600);
  }

  function runEditingCheck(capturedGraphVersion) {
    return enqueueEditingCheck(async () => {
      const drainedVerified = Array.from(verifiedCandidateUuids);
      verifiedCandidateUuids.clear();
      const drainedUnverified = Array.from(unverifiedCandidateBlocks.entries());
      unverifiedCandidateBlocks.clear();

      if (isUnloaded || capturedGraphVersion !== graphVersion || suppressExitAutoLinkCount > 0) return;
      const autoMode = getAutoTransformMode();
      if (!autoMode) {
        lastEditedUuid = null;
        clearEditExitWatchTimer();
        return;
      }

      const editingUuid = await logseq.Editor.checkEditing();
      if (isUnloaded || capturedGraphVersion !== graphVersion || suppressExitAutoLinkCount > 0) return;

      const normalizedEditingUuid =
        typeof editingUuid === "string" && editingUuid ? editingUuid : null;

      const toProcess = new Set();
      if (lastEditedUuid && lastEditedUuid !== normalizedEditingUuid) {
        toProcess.add(lastEditedUuid);
      }
      for (const candidateUuid of drainedVerified) {
        if (candidateUuid !== normalizedEditingUuid) {
          toProcess.add(candidateUuid);
        }
      }

      if (drainedUnverified.length > 0) {
        let activeEditingPageIdent = null;
        let resolvedEditingPage = false;

        for (const [candidateUuid, candidatePageIdent] of drainedUnverified) {
          if (candidateUuid === normalizedEditingUuid) continue;
          if (lastEditedUuid && candidateUuid === lastEditedUuid) {
            toProcess.add(candidateUuid);
            continue;
          }
          if (normalizedEditingUuid !== null) {
            if (!resolvedEditingPage) {
              resolvedEditingPage = true;
              if (typeof logseq?.Editor?.getBlock === "function") {
                try {
                  const editingBlk = await logseq.Editor.getBlock(normalizedEditingUuid);
                  activeEditingPageIdent = getPageIdentFromBlock(editingBlk);
                } catch (_) {
                  activeEditingPageIdent = null;
                }
              }
            }
            if (
              activeEditingPageIdent &&
              candidatePageIdent &&
              candidatePageIdent === activeEditingPageIdent
            ) {
              toProcess.add(candidateUuid);
            }
          }
        }
      }

      lastEditedUuid = normalizedEditingUuid;
      if (lastEditedUuid !== null) {
        armEditExitWatchTimer(capturedGraphVersion);
      } else {
        clearEditExitWatchTimer();
      }

      for (const targetUuid of toProcess) {
        if (isUnloaded || capturedGraphVersion !== graphVersion) return;
        await transformBlockByUuid(targetUuid, autoMode, false, false);
      }
    });
  }

  function scheduleDbEditingCheck(blocks, txMeta = null, delayMs = 150) {
    if (Array.isArray(blocks)) {
      const isBulkIdleBatch = lastEditedUuid === null && blocks.length > 2;
      const interactive = !isBulkIdleBatch && isInteractiveEditorTx(txMeta);
      const op =
        txMeta && typeof txMeta === "object"
          ? String(txMeta.outlinerOp || txMeta["outliner-op"] || "").trim()
          : "";
      const noOp = !op;

      for (const blk of blocks) {
        if (
          blk &&
          blk.uuid &&
          !isPageNode(blk) &&
          !recentlyUpdatedBlocks.has(blk.uuid) &&
          !inFlightBlocks.has(blk.uuid)
        ) {
          if (interactive) {
            verifiedCandidateUuids.add(blk.uuid);
            unverifiedCandidateBlocks.delete(blk.uuid);
          } else if (noOp && !verifiedCandidateUuids.has(blk.uuid)) {
            unverifiedCandidateBlocks.set(blk.uuid, getPageIdentFromBlock(blk));
          }
        }
      }
    }

    clearDbChangeTimer();
    const capturedGraphVersion = graphVersion;
    dbChangeTimer = setTimeout(() => {
      dbChangeTimer = null;
      if (isUnloaded || capturedGraphVersion !== graphVersion) return;
      runEditingCheck(capturedGraphVersion);
    }, delayMs);
  }

  function flushEditingSession() {
    clearDbChangeTimer();
    clearEditExitWatchTimer();
    const capturedGraphVersion = graphVersion;
    enqueueEditingCheck(async () => {
      const drainedVerified = Array.from(verifiedCandidateUuids);
      verifiedCandidateUuids.clear();
      const drainedUnverified = Array.from(unverifiedCandidateBlocks.entries());
      unverifiedCandidateBlocks.clear();
      if (isUnloaded || capturedGraphVersion !== graphVersion) return;
      const prevUuid = lastEditedUuid;
      lastEditedUuid = null;
      const autoMode = getAutoTransformMode();
      if (!autoMode) return;
      const toProcess = new Set(drainedVerified);
      if (prevUuid) toProcess.add(prevUuid);
      for (const [candidateUuid] of drainedUnverified) {
        if (prevUuid && candidateUuid === prevUuid) {
          toProcess.add(candidateUuid);
        }
      }
      for (const targetUuid of toProcess) {
        if (isUnloaded || capturedGraphVersion !== graphVersion) return;
        await transformBlockByUuid(targetUuid, autoMode, false, false);
      }
    });
  }

  const unsubscribeDb =
    typeof logseq.DB?.onChanged === "function"
      ? logseq.DB.onChanged((event) => {
          const txMeta = event && event.txMeta;
          const blocks = event && event.blocks;

          if (isUndoOrRedoTx(txMeta)) {
            if (Array.isArray(blocks)) {
              for (const blk of blocks) {
                if (!blk || !blk.uuid) continue;
                verifiedCandidateUuids.delete(blk.uuid);
                unverifiedCandidateBlocks.delete(blk.uuid);
                if (lastEditedUuid === blk.uuid) {
                  lastEditedUuid = null;
                }
              }
            }
            if (
              verifiedCandidateUuids.size === 0 &&
              unverifiedCandidateBlocks.size === 0 &&
              lastEditedUuid === null
            ) {
              clearDbChangeTimer();
              clearEditExitWatchTimer();
            }
            return;
          }

          if (isBackgroundSyncTx(txMeta)) {
            return;
          }

          scheduleDbEditingCheck(blocks, txMeta, 150);
        })
      : null;

  const afterCmdUnsubscribers = [];
  if (typeof logseq.App?.onAfterCommandInvoked === "function") {
    afterCmdUnsubscribers.push(
      logseq.App.onAfterCommandInvoked("logseq.editor/exit-editing-mode", () => {
        if (suppressExitAutoLinkCount > 0) return;
        flushEditingSession();
      })
    );
    for (const navCmd of [
      "logseq.editor/up",
      "logseq.editor/down",
      "logseq.editor/zoom-in",
      "logseq.editor/zoom-out"
    ]) {
      afterCmdUnsubscribers.push(
        logseq.App.onAfterCommandInvoked(navCmd, () => {
          scheduleDbEditingCheck([], null, 120);
        })
      );
    }
  }

  const unsubscribeRoute =
    typeof logseq.App?.onRouteChanged === "function"
      ? logseq.App.onRouteChanged(() => {
          flushEditingSession();
        })
      : null;

  const unsubscribeGraph =
    typeof logseq.App?.onCurrentGraphChanged === "function"
      ? logseq.App.onCurrentGraphChanged(() => {
          graphVersion++;
          lastEditedUuid = null;
          clearDbChangeTimer();
          clearEditExitWatchTimer();
          verifiedCandidateUuids.clear();
          unverifiedCandidateBlocks.clear();
          clearRuntimeState();
        })
      : null;

  if (typeof logseq.beforeunload === "function") {
    logseq.beforeunload(async () => {
      isUnloaded = true;
      graphVersion++;
      lastEditedUuid = null;
      clearDbChangeTimer();
      clearEditExitWatchTimer();
      verifiedCandidateUuids.clear();
      unverifiedCandidateBlocks.clear();
      clearRuntimeState();
      if (typeof unsubscribeDb === "function") {
        unsubscribeDb();
      }
      for (const unsub of afterCmdUnsubscribers) {
        if (typeof unsub === "function") {
          unsub();
        }
      }
      if (typeof unsubscribeRoute === "function") {
        unsubscribeRoute();
      }
      if (typeof unsubscribeGraph === "function") {
        unsubscribeGraph();
      }
    });
  }

  console.info("[Gospel Library Scripture Auto-Linker] Loaded and ready.");
}

if (typeof logseq !== "undefined" && typeof logseq.ready === "function" && !(typeof module === "object" && module.exports)) {
  logseq.ready(main).catch(console.error);
}

if (typeof module === "object" && module.exports) {
  module.exports = {
    SETTINGS_SCHEMA,
    getParserOptions,
    getBlockText,
    isPageNode,
    isBlockOptedOut,
    checkBlockOptedOut,
    applyBlockOptOut,
    hasNonEmptyBlocks,
    resolveUuidWikiLinks,
    finalizeReplacedPagesAndRestoreUuids,
    cleanupOrphanedSourcePages,
    transformBlockByUuid,
    processSelectedOrCurrentBlocks,
    processCurrentPage,
    scanRecentJournals,
    main
  };
}
