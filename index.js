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
      "When enabled, scripture references (like 1 Nephi 3:7) are automatically converted when you press Enter or exit a block."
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
    type: "string",
    default: "eng",
    title: "Gospel Library Language Code",
    description:
      "3-letter Church language code for Gospel Library URLs (e.g., eng, spa, por, fra, deu, jpn, kor). Note: book recognition matches English names and abbreviations."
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

function getParserOptions() {
  const settings = (logseq && logseq.settings) || {};
  const rawLang = typeof settings.language === "string" ? settings.language.trim() : "";
  return {
    linkStyle: settings.linkStyle || "hybrid",
    icon: settings.linkIcon || "📖",
    lang: rawLang || "eng",
    useAppProtocol: Boolean(settings.useAppProtocol),
    nodePrefix: typeof settings.nodePrefix === "string" ? settings.nodePrefix : "",
    nodeGranularity: settings.nodeGranularity === "chapter" ? "chapter" : "verse",
    linkChaptersOnly: Boolean(settings.linkChaptersOnly)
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

/**
 * Transforms scripture references inside a specific block by UUID.
 */
async function transformBlockByUuid(uuid, mode = "link", showToast = false, bypassRecentGuard = false) {
  if (!uuid || inFlightBlocks.has(uuid)) return { changed: false, count: 0 };
  if (!bypassRecentGuard && recentlyUpdatedBlocks.has(uuid)) return { changed: false, count: 0 };

  inFlightBlocks.add(uuid);
  try {
    const block = await logseq.Editor.getBlock(uuid);
    if (!block || !block.content || isPageNode(block)) {
      if (showToast) {
        logseq.UI.showMsg(getNoMatchMessage(mode, "this block"), "info");
      }
      return { changed: false, count: 0 };
    }

    const result = transformTextByMode(block.content, mode, getParserOptions());
    if (result.changed) {
      markRecentlyUpdated(uuid, 1000);
      await logseq.Editor.updateBlock(uuid, result.text);
      if (showToast) {
        const verb = getActionVerb(mode);
        logseq.UI.showMsg(
          `${verb} ${result.count} scripture reference${result.count > 1 ? "s" : ""} 📖`,
          "success"
        );
      }
      return { changed: true, count: result.count };
    }

    if (showToast) {
      logseq.UI.showMsg(getNoMatchMessage(mode, "this block"), "info");
    }
    return { changed: false, count: 0 };
  } finally {
    inFlightBlocks.delete(uuid);
  }
}

/**
 * Processes all selected blocks if any are selected, or falls back to the current block.
 */
async function processSelectedOrCurrentBlocks(mode = "link") {
  let selected = null;
  if (typeof logseq.Editor.getSelectedBlocks === "function") {
    selected = await logseq.Editor.getSelectedBlocks();
  }

  if (Array.isArray(selected) && selected.length > 0) {
    let totalCount = 0;
    for (const blk of selected) {
      if (blk && blk.uuid) {
        const res = await transformBlockByUuid(blk.uuid, mode, false, true);
        totalCount += res.count;
      }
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
    await transformBlockByUuid(current.uuid, mode, true, true);
  } else {
    logseq.UI.showMsg("Place your cursor in a block first.", "info");
  }
}

/**
 * Transforms all scripture references on the current page.
 */
async function processCurrentPage(mode = "link") {
  const page = await logseq.Editor.getCurrentPage();
  if (!page) return;

  const blocks = await logseq.Editor.getCurrentPageBlocksTree();
  const options = getParserOptions();
  let totalCount = 0;

  async function walk(nodes) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (node && node.uuid && node.content && !isPageNode(node) && !inFlightBlocks.has(node.uuid)) {
        inFlightBlocks.add(node.uuid);
        try {
          const result = transformTextByMode(node.content, mode, options);
          if (result.changed) {
            markRecentlyUpdated(node.uuid, 800);
            await logseq.Editor.updateBlock(node.uuid, result.text);
            totalCount += result.count;
          }
        } finally {
          inFlightBlocks.delete(node.uuid);
        }
      }
      if (node && Array.isArray(node.children) && node.children.length > 0) {
        await walk(node.children);
      }
    }
  }

  await walk(blocks);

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
    await transformBlockByUuid(e.uuid, "link", true, true);
  });

  // 2. Block Context Menu items
  logseq.Editor.registerBlockContextMenuItem("Link Scriptures to Gospel Library", async (e) => {
    await transformBlockByUuid(e.uuid, "link", true, true);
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

if (typeof logseq !== "undefined") {
  logseq.ready(main).catch(console.error);
}
