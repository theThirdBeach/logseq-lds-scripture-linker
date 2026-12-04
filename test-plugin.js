const assert = require("assert");
const fs = require("fs");
const path = require("path");
const LDSScriptureLinker = require("./scripture-parser");

// Make LDSScriptureLinker available globally just like index.html does
global.LDSScriptureLinker = LDSScriptureLinker;

function formatLocalJournalDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return Number(`${y}${m}${d}`);
}

function createMockGraph(opts = {}) {
  const pages = new Map(); // lowerName -> pageObj
  const pagesByUuid = new Map(); // uuid -> pageObj
  const blocks = new Map(); // uuid -> blockObj
  const messages = [];
  const deletedPages = [];
  const permanentlyDeleted = [];
  const upsertedBlockProperties = [];
  const exitEditingCalls = [];

  const registeredSlashCommands = new Map();
  const registeredContextMenuItems = new Map();
  const registeredCommandPalette = new Map();

  const dbChangedListeners = [];
  const afterCommandListeners = new Map();
  const routeChangedListeners = [];
  const graphChangedListeners = [];
  const beforeUnloadListeners = [];

  const unsubscribed = {
    db: 0,
    afterCmd: 0,
    route: 0,
    graph: 0
  };

  let currentPage = { uuid: "page-notes", name: "daily notes", originalName: "Daily Notes" };
  let currentBlockUuid = null;
  let editingUuid = null;
  let selectedBlocks = null;
  let isDbGraph = Boolean(opts.isDbGraph);
  let checkEditingImpl = null;

  function addPage(pOpts) {
    const baseName = pOpts.name || pOpts.originalName || pOpts.title || "";
    const page = {
      id: pOpts.id,
      uuid: pOpts.uuid || `page-${baseName.toLowerCase()}`,
      name:
        pOpts.name !== undefined
          ? pOpts.name
            ? pOpts.name.toLowerCase()
            : undefined
          : pOpts.title && !pOpts.originalName
            ? undefined
            : baseName.toLowerCase(),
      originalName: pOpts.originalName,
      title: pOpts.title,
      type: pOpts.type,
      "journal?": Boolean(pOpts["journal?"]),
      journalDay: pOpts.journalDay,
      properties: pOpts.properties || {},
      blocks: pOpts.blocks || []
    };
    const mapKey = String(page.name || page.originalName || page.title || "").toLowerCase();
    if (mapKey) pages.set(mapKey, page);
    pagesByUuid.set(page.uuid.toLowerCase(), page);
    return page;
  }

  function addBlock(bOpts) {
    const blk = {
      uuid: bOpts.uuid,
      content: bOpts.content,
      title: bOpts.title,
      format: bOpts.format,
      page: bOpts.page || { uuid: currentPage ? currentPage.uuid : "page-notes" },
      properties: bOpts.properties || undefined,
      children: bOpts.children || []
    };
    blocks.set(blk.uuid, blk);
    return blk;
  }

  function countRefsToPage(page) {
    const refs = [];
    const targetName = page.originalName || page.title || page.name;
    const escapedTitle = targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const titlePat = new RegExp(`\\[\\[${escapedTitle}\\]\\]`, "i");
    const uuidPat = new RegExp(`\\[\\[${page.uuid}\\]\\]`, "i");

    for (const blk of blocks.values()) {
      const text = blk.content || blk.title || "";
      if (titlePat.test(text) || uuidPat.test(text)) {
        refs.push([currentPage, [blk]]);
      }
    }
    return refs;
  }

  const settings = {
    autoLinkOnEdit: true,
    triggerMode: "brackets",
    autoConvertPastedUrls: true,
    linkStyle: "hybrid",
    linkIcon: "📖",
    language: "eng",
    useAppProtocol: false,
    nodePrefix: "",
    nodeGranularity: "verse",
    linkChaptersOnly: false
  };

  let registeredSchema = null;

  global.logseq = {
    settings,
    UI: {
      showMsg(msg, type) {
        messages.push({ msg, type });
      }
    },
    Editor: {
      async getBlock(uuid) {
        return blocks.get(uuid) || null;
      },
      async updateBlock(uuid, content) {
        const blk = blocks.get(uuid);
        if (blk) {
          if (typeof blk.content === "string") {
            blk.content = content;
          } else if (typeof blk.title === "string") {
            blk.title = content;
          } else {
            blk.content = content;
          }
        }
      },
      async getBlockProperties(uuid) {
        const blk = blocks.get(uuid);
        return blk ? blk.properties || {} : {};
      },
      async upsertBlockProperty(uuid, key, value) {
        upsertedBlockProperties.push({ uuid, key, value });
        const blk = blocks.get(uuid);
        if (blk) {
          blk.properties = blk.properties || {};
          blk.properties[key] = value;
        }
      },
      async getCurrentBlock() {
        return currentBlockUuid ? blocks.get(currentBlockUuid) || null : null;
      },
      async getSelectedBlocks() {
        return selectedBlocks;
      },
      async getCurrentPage() {
        return currentPage;
      },
      async getCurrentPageBlocksTree() {
        if (!currentPage) return [];
        if (Array.isArray(currentPage.blocks) && currentPage.blocks.length > 0) {
          return currentPage.blocks;
        }
        const pageUuid = currentPage.uuid || currentPage.page?.uuid;
        return Array.from(blocks.values()).filter((b) => b.page && b.page.uuid === pageUuid);
      },
      async getAllPages() {
        return Array.from(pages.values());
      },
      async getPage(ident) {
        if (!ident) return null;
        const lower = String(ident).toLowerCase();
        return pagesByUuid.get(lower) || pages.get(lower) || null;
      },
      async getPagesFromNamespace(ns) {
        if (!ns) return [];
        const prefix = `${String(ns).toLowerCase()}/`;
        return Array.from(pages.values()).filter((p) => p.name.startsWith(prefix));
      },
      async getPageLinkedReferences(ident) {
        const page = await this.getPage(ident);
        if (!page) return [];
        return countRefsToPage(page);
      },
      async getPageProperties(ident) {
        const page = await this.getPage(ident);
        return page ? page.properties : null;
      },
      async getPageBlocksTree(ident) {
        const page = await this.getPage(ident);
        if (!page) return [];
        if (Array.isArray(page.blocks) && page.blocks.length > 0) return page.blocks;
        return Array.from(blocks.values()).filter((b) => b.page && b.page.uuid === page.uuid);
      },
      async deletePage(name) {
        deletedPages.push(name);
        const lower = String(name).toLowerCase();
        const page = pages.get(lower) || pagesByUuid.get(lower);
        if (page) {
          const mapKey = String(page.name || page.originalName || page.title || "").toLowerCase();
          if (mapKey) pages.delete(mapKey);
          pagesByUuid.delete(page.uuid.toLowerCase());
        }
      },
      async deleteRecycledPagePermanently(ident) {
        permanentlyDeleted.push(ident);
        return true;
      },
      async checkEditing() {
        if (typeof checkEditingImpl === "function") {
          return checkEditingImpl();
        }
        return editingUuid;
      },
      async exitEditingMode(flag) {
        exitEditingCalls.push(flag);
        editingUuid = null;
        const handlers = afterCommandListeners.get("logseq.editor/exit-editing-mode") || [];
        for (const cb of handlers) {
          cb();
        }
      },
      registerSlashCommand(label, cb) {
        registeredSlashCommands.set(label, cb);
      },
      registerBlockContextMenuItem(label, cb) {
        registeredContextMenuItems.set(label, cb);
      }
    },
    App: {
      async checkCurrentIsDbGraph() {
        return isDbGraph;
      },
      registerCommandPalette(optsObj, cb) {
        registeredCommandPalette.set(optsObj.label, { opts: optsObj, cb });
      },
      onAfterCommandInvoked(cmd, cb) {
        if (!afterCommandListeners.has(cmd)) {
          afterCommandListeners.set(cmd, []);
        }
        afterCommandListeners.get(cmd).push(cb);
        return () => {
          unsubscribed.afterCmd++;
        };
      },
      onRouteChanged(cb) {
        routeChangedListeners.push(cb);
        return () => {
          unsubscribed.route++;
        };
      },
      onCurrentGraphChanged(cb) {
        graphChangedListeners.push(cb);
        return () => {
          unsubscribed.graph++;
        };
      }
    },
    DB: {
      onChanged(cb) {
        dbChangedListeners.push(cb);
        return () => {
          unsubscribed.db++;
        };
      }
    },
    useSettingsSchema(schema) {
      registeredSchema = schema;
    },
    beforeunload(cb) {
      beforeUnloadListeners.push(cb);
    }
  };

  return {
    settings,
    pages,
    blocks,
    messages,
    deletedPages,
    permanentlyDeleted,
    upsertedBlockProperties,
    exitEditingCalls,
    registeredSlashCommands,
    registeredContextMenuItems,
    registeredCommandPalette,
    dbChangedListeners,
    afterCommandListeners,
    routeChangedListeners,
    graphChangedListeners,
    beforeUnloadListeners,
    unsubscribed,
    getRegisteredSchema: () => registeredSchema,
    addPage,
    addBlock,
    setCurrentPage(p) {
      currentPage = p;
    },
    setCurrentBlock(uuid) {
      currentBlockUuid = uuid;
      editingUuid = uuid;
    },
    setEditingUuid(uuid) {
      editingUuid = uuid;
    },
    setCheckEditingImpl(fn) {
      checkEditingImpl = fn;
    },
    setSelectedBlocks(blks) {
      selectedBlocks = blks;
    },
    setIsDbGraph(val) {
      isDbGraph = Boolean(val);
    }
  };
}

const plugin = require("./index");

async function runAsyncTest(name, fn) {
  await fn();
  console.log(`PASS: ${name}`);
}

async function flushMicrotasks(delayMs = 20) {
  await new Promise((r) => setTimeout(r, delayMs));
}

async function main() {
  await runAsyncTest("Static safety: no deleteRecycledPagePermanently, parent.document, or effect: true in index.js", async () => {
    const src = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");
    assert.ok(!src.includes("deleteRecycledPagePermanently"), "Must not reference deleteRecycledPagePermanently");
    assert.ok(!src.includes("parent.document"), "Must not access parent.document");
    assert.ok(!/effect\s*:\s*true/.test(src), "Must not use effect: true");
  });

  await runAsyncTest("SETTINGS_SCHEMA & getParserOptions validate language and sanitize linkIcon", async () => {
    const g = createMockGraph();
    plugin.main();

    const schema = g.getRegisteredSchema();
    assert.strictEqual(schema.length, 10);
    const byKey = new Map(schema.map((s) => [s.key, s]));

    assert.strictEqual(byKey.get("autoLinkOnEdit").title, "Automatically link scriptures as you take notes");
    assert.strictEqual(byKey.get("autoLinkOnEdit").default, true);
    assert.strictEqual(byKey.get("triggerMode").title, "Scripture Trigger Mode");
    assert.deepStrictEqual(byKey.get("triggerMode").enumChoices, ["brackets", "smart", "all"]);
    assert.strictEqual(byKey.get("triggerMode").default, "brackets");
    assert.strictEqual(byKey.get("autoConvertPastedUrls").title, "Automatically convert pasted Gospel Library URLs");
    assert.strictEqual(byKey.get("autoConvertPastedUrls").default, true);
    assert.strictEqual(byKey.get("linkStyle").title, "Scripture Link Format");
    assert.strictEqual(byKey.get("linkIcon").title, "Gospel Library Link Icon");
    assert.strictEqual(byKey.get("language").type, "string");
    assert.strictEqual(byKey.get("language").title, "Gospel Library Language Code");
    assert.strictEqual(byKey.get("language").default, "eng");
    assert.strictEqual(
      byKey.get("useAppProtocol").title,
      "Use gospellibrary:// app deep links instead of https:// (Advanced)"
    );
    assert.strictEqual(byKey.get("nodePrefix").title, "Scripture Page Prefix (Optional)");
    assert.strictEqual(byKey.get("nodeGranularity").title, "Group Scripture Pages by Verse or Chapter");
    assert.strictEqual(byKey.get("linkChaptersOnly").title, "Link standalone chapter references (e.g., Alma 32)");

    g.settings.language = "SPA";
    g.settings.linkIcon = "[GL]\n";
    g.settings.nodePrefix = "[[Scriptures/]]\n";
    let opts = plugin.getParserOptions();
    assert.strictEqual(opts.lang, "spa");
    assert.strictEqual(opts.icon, "GL");
    assert.strictEqual(opts.nodePrefix, "Scriptures/");

    g.settings.language = "english-invalid";
    g.settings.linkIcon = "[]";
    opts = plugin.getParserOptions();
    assert.strictEqual(opts.lang, "eng");
    assert.strictEqual(opts.icon, "📖");

    // Cleanup lifecycle listeners
    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Exact slash, context menu, and command palette registrations work", async () => {
    const g = createMockGraph();
    plugin.main();

    assert.ok(g.registeredSlashCommands.has("Link Scriptures to Gospel Library"));
    assert.ok(g.registeredContextMenuItems.has("Link Scriptures to Gospel Library"));
    assert.ok(g.registeredContextMenuItems.has("Unlink Gospel Library Scriptures"));

    const expectedCommands = [
      "Gospel Library: Link Scriptures in Current Block(s)",
      "Gospel Library: Link Bracketed Scriptures on Current Page",
      "Gospel Library: Link All Scriptures on Current Page (Smart)",
      "Gospel Library: Unlink Scriptures in Current Block(s)",
      "Gospel Library: Unlink All Scriptures on Current Page",
      "Gospel Library: Reformat All Scripture Links on Current Page",
      "Gospel Library: Convert Pasted Gospel Library URLs in Current Block(s)",
      "Gospel Library: Convert Pasted Gospel Library URLs on Current Page",
      "Gospel Library: Scan & Link Bracketed Scriptures in Recent Journals (7 Days)"
    ];
    for (const label of expectedCommands) {
      assert.ok(g.registeredCommandPalette.has(label), `Missing command palette item: ${label}`);
    }
    const blockLinkCmd = g.registeredCommandPalette.get("Gospel Library: Link Scriptures in Current Block(s)");
    assert.strictEqual(blockLinkCmd.opts.keybinding.mode, "global");
    assert.strictEqual(blockLinkCmd.opts.keybinding.binding, "mod+alt+s");

    // Slash command guards missing event/uuid and exits editing mode
    const slashFn = g.registeredSlashCommands.get("Link Scriptures to Gospel Library");
    await slashFn(null);
    await slashFn({});
    g.addBlock({ uuid: "blk-slash", content: "Read Alma 32:21" });
    await slashFn({ uuid: "blk-slash" });
    assert.ok(g.exitEditingCalls.length >= 1);
    assert.strictEqual(
      g.blocks.get("blk-slash").content,
      "Read [[Alma 32:21]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)"
    );

    // Context menu link & unlink exit editing mode
    const ctxLink = g.registeredContextMenuItems.get("Link Scriptures to Gospel Library");
    const ctxUnlink = g.registeredContextMenuItems.get("Unlink Gospel Library Scriptures");
    g.addBlock({ uuid: "blk-ctx", content: "See Mark 3:15" });
    await ctxLink({ uuid: "blk-ctx" });
    assert.ok(g.blocks.get("blk-ctx").content.includes("[[Mark 3:15]]"));
    await ctxUnlink({ uuid: "blk-ctx" });
    assert.strictEqual(g.blocks.get("blk-ctx").content, "See Mark 3:15");

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Cleans up empty unreferenced abbreviation page without permanent recycle call", async () => {
    const g = createMockGraph();
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addBlock({ uuid: "blk-1", content: "Faith in [[1 Ne. 3:7]]." });

    const res = await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.strictEqual(res.changed, true);
    assert.strictEqual(
      g.blocks.get("blk-1").content,
      "Faith in [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);
    assert.deepStrictEqual(g.permanentlyDeleted, []);
  });

  await runAsyncTest("Does NOT delete canonical [[1 Nephi 3:7]] page when only 📖 link is appended", async () => {
    const g = createMockGraph();
    g.addPage({ name: "1 Nephi 3:7", originalName: "1 Nephi 3:7" });
    g.addBlock({ uuid: "blk-1", content: "Faith in [[1 Nephi 3:7]]." });

    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g.deletedPages, []);
    assert.ok(g.pages.has("1 nephi 3:7"));
  });

  await runAsyncTest("Unlink NEVER deletes orphaned pages across block, selected blocks, or page commands", async () => {
    const g = createMockGraph();
    g.addPage({ name: "1 Nephi 3:7", originalName: "1 Nephi 3:7" });
    g.addBlock({
      uuid: "blk-1",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });

    await plugin.transformBlockByUuid("blk-1", "unlink", false, true);
    assert.deepStrictEqual(g.deletedPages, []);
    assert.ok(g.pages.has("1 nephi 3:7"));

    g.addBlock({
      uuid: "blk-2",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });
    g.setSelectedBlocks([{ uuid: "blk-2" }]);
    await plugin.processSelectedOrCurrentBlocks("unlink");
    assert.deepStrictEqual(g.deletedPages, []);
    assert.ok(g.pages.has("1 nephi 3:7"));

    g.addBlock({
      uuid: "blk-3",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });
    await plugin.processCurrentPage("unlink");
    assert.deepStrictEqual(g.deletedPages, []);
    assert.ok(g.pages.has("1 nephi 3:7"));
  });

  await runAsyncTest("Safety guards: refs, content/title/BlockUUIDTuple blocks, icon/public props, zoomed currentPage, page.type, namespace children", async () => {
    // 1. Page still referenced in another block
    const g1 = createMockGraph();
    g1.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g1.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    g1.addBlock({ uuid: "blk-other", content: "Also kept here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g1.deletedPages, []);

    // 2. DB blk.title and BlockUUIDTuple protection
    assert.strictEqual(plugin.hasNonEmptyBlocks([["child-uuid", []]]), true);
    assert.strictEqual(plugin.hasNonEmptyBlocks([{ uuid: "db-1", title: "My DB block note", children: [] }]), true);
    assert.strictEqual(
      plugin.hasNonEmptyBlocks([{ uuid: "p-1", content: "", children: [{ uuid: "c-1", title: "Nested DB note" }] }]),
      true
    );

    const g2a = createMockGraph();
    g2a.addPage({
      name: "1 Ne. 3:7",
      originalName: "1 Ne. 3:7",
      blocks: [{ uuid: "child-db", title: "DB notes on Nephi", children: [] }]
    });
    g2a.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g2a.deletedPages, []);

    const g2b = createMockGraph();
    g2b.addPage({
      name: "1 Ne. 3:7",
      originalName: "1 Ne. 3:7",
      blocks: [["tuple-uuid", []]]
    });
    g2b.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g2b.deletedPages, []);

    // 3. icon and public are treated as user properties (prevent deletion)
    for (const props of [{ topic: "Obedience" }, { icon: "📖" }, { public: true }]) {
      const g3 = createMockGraph();
      g3.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7", properties: props });
      g3.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
      await plugin.transformBlockByUuid("blk-1", "link", false, true);
      assert.deepStrictEqual(g3.deletedPages, []);
    }

    // 4. Zoomed BlockEntity as currentPage protects parent page
    const g4 = createMockGraph();
    const openAbbrev = g4.addPage({ id: 42, uuid: "page-abbrev-42", name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g4.setCurrentPage({ uuid: "zoomed-block", content: "Zoomed block", page: { uuid: openAbbrev.uuid, id: openAbbrev.id } });
    g4.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]].", page: { uuid: "other-page" } });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g4.deletedPages, []);

    // 5. page.type !== "page" (e.g. class/property in DB graph) is never deleted
    const g5 = createMockGraph();
    g5.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7", type: "class" });
    g5.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g5.deletedPages, []);

    // 6. Namespace child page prevents deletion
    const g6 = createMockGraph();
    g6.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g6.addPage({ name: "1 Ne. 3:7/Notes", originalName: "1 Ne. 3:7/Notes" });
    g6.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g6.deletedPages, []);
  });

  await runAsyncTest("Cleans up empty page in direct mode, nodePrefix mode, and chapter granularity mode", async () => {
    const g1 = createMockGraph();
    g1.settings.linkStyle = "direct";
    g1.addPage({ name: "1 Nephi 3:7", originalName: "1 Nephi 3:7" });
    g1.addBlock({ uuid: "blk-1", content: "Read [[1 Nephi 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.strictEqual(
      g1.blocks.get("blk-1").content,
      "Read [1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.deepStrictEqual(g1.deletedPages, ["1 Nephi 3:7"]);

    const g2 = createMockGraph();
    g2.settings.nodePrefix = "Scriptures/";
    g2.addPage({ name: "1 Nephi 3:7", originalName: "1 Nephi 3:7" });
    g2.addBlock({ uuid: "blk-1", content: "Read [[1 Nephi 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.strictEqual(
      g2.blocks.get("blk-1").content,
      "Read [[Scriptures/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.deepStrictEqual(g2.deletedPages, ["1 Nephi 3:7"]);

    const g3 = createMockGraph();
    g3.settings.nodeGranularity = "chapter";
    g3.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g3.addBlock({ uuid: "blk-1", content: "Read [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.strictEqual(
      g3.blocks.get("blk-1").content,
      "Read [[1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.deepStrictEqual(g3.deletedPages, ["1 Ne. 3:7"]);
  });

  await runAsyncTest("DB-graph [[uuid]] resolves abbreviations, restores lowercase DB titles, and skips inline code", async () => {
    const g = createMockGraph();
    const abbrevUuid = "11111111-2222-3333-4444-555555555555";
    const canonUuid = "6b0f79e6-6a14-4d41-9521-3fd8bdf1f196";
    const lowerUuid = "77777777-8888-9999-aaaa-bbbbbbbbbbbb";
    g.addPage({ uuid: abbrevUuid, name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addPage({ uuid: canonUuid, name: "Micah 7:18", originalName: "Micah 7:18" });
    g.addPage({ uuid: lowerUuid, name: "alma 32:21", originalName: "alma 32:21" });

    g.addBlock({
      uuid: "blk-db",
      content: `Compare [[${abbrevUuid}]], [[${canonUuid}]], [[${lowerUuid}]], and \`[[alma 32:21]]\`.`
    });

    await plugin.transformBlockByUuid("blk-db", "link", false, true);
    assert.strictEqual(
      g.blocks.get("blk-db").content,
      `Compare [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7), [[${canonUuid}]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=eng&id=p18#p18), [[${lowerUuid}]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21), and \`[[alma 32:21]]\`.`
    );
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);
    assert.ok(g.pages.has("micah 7:18"));
    assert.ok(g.pages.has("alma 32:21"));

    // Non-scripture URL after [[uuid]] does not match tightened gospelFollowRegex in resolveUuidWikiLinks
    const resolvedNonScripture = await plugin.resolveUuidWikiLinks(
      `See [[${canonUuid}]] [link](https://www.churchofjesuschrist.org/study/general-conference)`,
      "link",
      plugin.getParserOptions()
    );
    assert.strictEqual(
      resolvedNonScripture.text,
      "See [[Micah 7:18]] [link](https://www.churchofjesuschrist.org/study/general-conference)"
    );
    assert.strictEqual(resolvedNonScripture.resolvedByLowerTitle.size, 1);

    // Scripture URL after [[uuid]] IS recognized as already linked
    const resolvedWithScripture = await plugin.resolveUuidWikiLinks(
      `See [[${canonUuid}]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=eng&id=p18#p18)`,
      "link",
      plugin.getParserOptions()
    );
    assert.strictEqual(resolvedWithScripture.resolvedByLowerTitle.size, 0);
  });

  await runAsyncTest("DB graph opt-out uses upsertBlockProperty; Markdown ignores fenced code blocks and shows exact toast", async () => {
    // 1. DB graph opt-out keeps content clean and calls upsertBlockProperty
    const gDb = createMockGraph({ isDbGraph: true });
    gDb.settings.triggerMode = "smart";
    gDb.addBlock({
      uuid: "blk-db-opt",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });
    await plugin.transformBlockByUuid("blk-db-opt", "unlink", false, true);
    assert.strictEqual(gDb.blocks.get("blk-db-opt").content, "See 1 Nephi 3:7.");
    assert.deepStrictEqual(gDb.upsertedBlockProperties, [
      { uuid: "blk-db-opt", key: "scripture-link", value: false }
    ]);

    // 2. Markdown graph: fenced code block with scripture-link:: false does NOT opt out block in isBlockOptedOut
    const gMd = createMockGraph({ isDbGraph: false });
    gMd.addBlock({
      uuid: "blk-code",
      content: "Example:\n```\nscripture-link:: false\n```\nLink [[1 Nephi 3:7]]."
    });
    assert.strictEqual(plugin.isBlockOptedOut(gMd.blocks.get("blk-code")), false);
    assert.strictEqual(
      plugin.isBlockOptedOut({ content: "~~~\nscripture-link:: false\n~~~\nLink [[1 Nephi 3:7]]." }),
      false
    );
    assert.strictEqual(
      plugin.isBlockOptedOut({ properties: { "scripture-link": false }, content: "Link [[1 Nephi 3:7]]." }),
      true
    );

    // 3. Real opt-out blocks linking and shows exact toast
    gMd.addBlock({
      uuid: "blk-opted",
      content: "Read [[1 Nephi 3:7]].\nscripture-link:: false"
    });
    assert.strictEqual(plugin.isBlockOptedOut(gMd.blocks.get("blk-opted")), true);
    const res = await plugin.transformBlockByUuid("blk-opted", "link", true, true);
    assert.strictEqual(res.changed, false);
    assert.strictEqual(
      gMd.messages[gMd.messages.length - 1].msg,
      "This block has scripture-link:: false. Remove that property to link it."
    );
  });

  await runAsyncTest("Manual block link exits editing mode safely and links bare refs even in brackets mode", async () => {
    const g = createMockGraph();
    g.addBlock({ uuid: "blk-cur", content: "Look up Mark 3:15 now" });
    g.setCurrentBlock("blk-cur");

    await plugin.processSelectedOrCurrentBlocks("link");
    assert.strictEqual(
      g.blocks.get("blk-cur").content,
      "Look up [[Mark 3:15]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/mark/3?lang=eng&id=p15#p15) now"
    );
  });

  await runAsyncTest("processCurrentPage supports bracketed, smart, reformat, and warns when no page is open", async () => {
    const g = createMockGraph();
    g.addBlock({ uuid: "b1", content: "My song 2:30 and Mark 3:15 vs [[1 Ne. 3:7]]." });
    g.addBlock({ uuid: "b2", content: "Also Alma 32:21." });
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });

    // Bracketed mode overrides smart setting
    g.settings.triggerMode = "smart";
    await plugin.processCurrentPage("link", { triggerMode: "brackets" });
    assert.strictEqual(
      g.blocks.get("b1").content,
      "My song 2:30 and Mark 3:15 vs [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.strictEqual(g.blocks.get("b2").content, "Also Alma 32:21.");
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);

    // Smart mode overrides brackets setting
    g.settings.triggerMode = "brackets";
    await plugin.processCurrentPage("link", { triggerMode: "smart" });
    assert.strictEqual(
      g.blocks.get("b2").content,
      "Also [[Alma 32:21]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)."
    );

    // Reformat changes hybrid -> direct and cleans up orphaned page
    g.addPage({ name: "Alma 32:21", originalName: "Alma 32:21" });
    g.settings.linkStyle = "direct";
    await plugin.processCurrentPage("reformat");
    assert.strictEqual(
      g.blocks.get("b2").content,
      "Also [Alma 32:21](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)."
    );
    assert.ok(g.deletedPages.includes("Alma 32:21"));

    g.setCurrentPage(null);
    await plugin.processCurrentPage("link");
    assert.strictEqual(g.messages[g.messages.length - 1].msg, "Open a page first.");
  });

  await runAsyncTest("convert-urls mode converts bare Gospel Library URLs", async () => {
    const g = createMockGraph();
    const rawUrl = "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7";
    g.addBlock({ uuid: "b-url", content: `See ${rawUrl}` });
    g.setCurrentBlock("b-url");

    assert.strictEqual(typeof LDSScriptureLinker.convertGospelLibraryUrlsInText, "function");
    await plugin.processSelectedOrCurrentBlocks("convert-urls");
    assert.strictEqual(
      g.blocks.get("b-url").content,
      `See [[1 Nephi 3:7]] [📖](${rawUrl})`
    );

    g.addBlock({ uuid: "b-url-page", content: `Another: ${rawUrl}` });
    await plugin.processCurrentPage("convert-urls");
    assert.strictEqual(
      g.blocks.get("b-url-page").content,
      `Another: [[1 Nephi 3:7]] [📖](${rawUrl})`
    );
  });

  await runAsyncTest("scanRecentJournals links bracketed refs in last 7 days only and cleans orphans", async () => {
    const g = createMockGraph();
    const today = new Date();
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(today.getDate() - 3);
    const twentyDaysAgo = new Date();
    twentyDaysAgo.setDate(today.getDate() - 20);

    const jToday = g.addPage({
      uuid: "j-today",
      name: "dec 4, 2026",
      originalName: "Dec 4, 2026",
      "journal?": true,
      journalDay: formatLocalJournalDay(today)
    });
    const j3 = g.addPage({
      uuid: "j-3",
      name: "dec 1, 2026",
      originalName: "Dec 1, 2026",
      "journal?": true,
      journalDay: formatLocalJournalDay(threeDaysAgo)
    });
    const jOld = g.addPage({
      uuid: "j-old",
      name: "nov 14, 2026",
      originalName: "Nov 14, 2026",
      "journal?": true,
      journalDay: formatLocalJournalDay(twentyDaysAgo)
    });
    const regularPage = g.addPage({
      uuid: "p-reg",
      name: "study notes",
      originalName: "Study Notes",
      "journal?": false
    });
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });

    g.addBlock({ uuid: "b-today", content: "Today [[1 Ne. 3:7]] and bare Alma 32:21.", page: { uuid: jToday.uuid } });
    g.addBlock({ uuid: "b-3", content: "Earlier [[Moroni 10:4]].", page: { uuid: j3.uuid } });
    g.addBlock({ uuid: "b-old", content: "Old [[2 Nephi 2:25]].", page: { uuid: jOld.uuid } });
    g.addBlock({ uuid: "b-reg", content: "Page [[Mosiah 2:17]].", page: { uuid: regularPage.uuid } });

    const summary = await plugin.scanRecentJournals(7);
    assert.strictEqual(summary.count, 2);
    assert.strictEqual(summary.pagesScanned, 2);
    assert.strictEqual(
      g.blocks.get("b-today").content,
      "Today [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and bare Alma 32:21."
    );
    assert.strictEqual(
      g.blocks.get("b-3").content,
      "Earlier [[Moroni 10:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p4#p4)."
    );
    assert.strictEqual(g.blocks.get("b-old").content, "Old [[2 Nephi 2:25]].");
    assert.strictEqual(g.blocks.get("b-reg").content, "Page [[Mosiah 2:17]].");
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);
  });

  await runAsyncTest("main() lifecycle: serialized DB.onChanged, onRouteChanged flush, onCurrentGraphChanged reset, beforeunload cleanup", async () => {
    const g = createMockGraph();
    plugin.main();

    g.addBlock({ uuid: "blk-a", content: "First [[1 Nephi 3:7]]" });
    g.addBlock({ uuid: "blk-b", content: "Second [[Alma 32:21]]" });

    // 1. Editing blk-a then switching to blk-b via debounced & serialized DB.onChanged
    let callIdx = 0;
    g.setCheckEditingImpl(async () => {
      callIdx++;
      if (callIdx === 1) {
        await flushMicrotasks(15);
        return "blk-a";
      }
      return "blk-b";
    });
    // Synchronous burst coalesces into a single checkEditing() call after 150ms settle debounce
    g.dbChangedListeners[0]();
    g.dbChangedListeners[0]();
    await flushMicrotasks(200);
    assert.strictEqual(callIdx, 1, "Synchronous DB.onChanged burst should coalesce");
    // Focus moves to blk-b on next DB.onChanged
    g.dbChangedListeners[0]();
    await flushMicrotasks(200);
    g.setCheckEditingImpl(null);

    assert.ok(g.blocks.get("blk-a").content.includes("[📖]("), "blk-a should be linked after focus leaves it");
    assert.strictEqual(g.blocks.get("blk-b").content, "Second [[Alma 32:21]]", "blk-b still being edited");

    // 2. onRouteChanged flushes lastEditedUuid (blk-b) and resets to null
    g.routeChangedListeners[0]();
    await flushMicrotasks(40);
    assert.ok(g.blocks.get("blk-b").content.includes("[📖]("), "onRouteChanged should flush blk-b");

    // Subsequent onRouteChanged does nothing
    const msgCountBefore = g.messages.length;
    g.routeChangedListeners[0]();
    await flushMicrotasks(20);
    assert.strictEqual(g.messages.length, msgCountBefore);

    // 3. Rejected checkEditing inside DB.onChanged does not cause unhandled rejection
    let unhandled = false;
    const onUnhandled = () => {
      unhandled = true;
    };
    process.once("unhandledRejection", onUnhandled);
    g.setCheckEditingImpl(async () => {
      throw new Error("Transient DB error");
    });
    g.dbChangedListeners[0]();
    await flushMicrotasks(200);
    process.removeListener("unhandledRejection", onUnhandled);
    assert.strictEqual(unhandled, false);
    g.setCheckEditingImpl(null);

    // 4. onCurrentGraphChanged resets lastEditedUuid and cancels pending timers
    g.addBlock({ uuid: "blk-c", content: "Third [[1 Ne. 3:7]]" });
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.setEditingUuid("blk-c");
    g.dbChangedListeners[0]();
    await flushMicrotasks(200);

    // Trigger graph change before any route change flush -> blk-c must NOT be linked
    g.graphChangedListeners[0]();
    g.routeChangedListeners[0]();
    await flushMicrotasks(40);
    assert.strictEqual(g.blocks.get("blk-c").content, "Third [[1 Ne. 3:7]]");

    // Also test cleanup settle timer cancellation on graph switch
    const orphanPromise = plugin.cleanupOrphanedSourcePages([{ rawTarget: "1 Ne. 3:7" }], 5000);
    g.graphChangedListeners[0]();
    const deletedAfterSwitch = await orphanPromise;
    assert.deepStrictEqual(deletedAfterSwitch, []);
    assert.deepStrictEqual(g.deletedPages, []);

    // 5. beforeunload unsubscribes all listeners
    await g.beforeUnloadListeners[0]();
    assert.strictEqual(g.unsubscribed.db, 1);
    assert.strictEqual(g.unsubscribed.afterCmd, 5);
    assert.strictEqual(g.unsubscribed.route, 1);
    assert.strictEqual(g.unsubscribed.graph, 1);
  });

  await runAsyncTest("Pass-2 fixes: fast DB.onChanged({ blocks }), undo txMeta skip, DB block.title, DB opt-out on reformat, and protected alias/Org UUID restoration", async () => {
    // 1. Fast commit via DB.onChanged({ blocks }) when lastEditedUuid is still null, plus undo skip & exit-editing-mode command hook
    const g = createMockGraph({ isDbGraph: true });
    plugin.main();

    g.addBlock({ uuid: "blk-fast", title: "Pasted [[1 Ne. 3:7]]", content: undefined });
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-fast", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "save-block" }
    });
    await flushMicrotasks(360);
    assert.strictEqual(
      g.blocks.get("blk-fast").title,
      "Pasted [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
    );
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);

    // Undo transaction should NOT re-link an undone block
    g.addBlock({ uuid: "blk-undone", title: "Reverted [[Alma 32:21]]", content: undefined });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-undone", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "undo" }
    });
    await flushMicrotasks(200);
    assert.strictEqual(g.blocks.get("blk-undone").title, "Reverted [[Alma 32:21]]");

    // exit-editing-mode command flushes lastEditedUuid
    g.addBlock({ uuid: "blk-cmd", title: "Exited [[Moroni 10:4]]", content: undefined });
    g.setEditingUuid("blk-cmd");
    g.dbChangedListeners[0]({ blocks: [{ uuid: "blk-cmd", page: { uuid: "page-notes" } }] });
    await flushMicrotasks(200);
    assert.strictEqual(g.blocks.get("blk-cmd").title, "Exited [[Moroni 10:4]]");

    g.setEditingUuid(null);
    const exitHandlers = g.afterCommandListeners.get("logseq.editor/exit-editing-mode") || [];
    assert.strictEqual(exitHandlers.length, 1);
    exitHandlers[0]();
    await flushMicrotasks(40);
    assert.ok(g.blocks.get("blk-cmd").title.includes("[📖]("));

    // 2. DB-graph :user.property/scripture-link opt-out blocks BOTH link and reformat
    g.addBlock({
      uuid: "blk-opt",
      title: "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)",
      properties: { ":user.property/scripture-link": false }
    });
    const optReformat = await plugin.transformBlockByUuid("blk-opt", "reformat", false, true, { linkIcon: "🔗" });
    assert.strictEqual(optReformat.changed, false);

    // 3. DB UUID resolution handles [[Enos 4]] & [[1 Nephi 3:7; 4:6]], and protects alias:: & Org query lines during restoration
    const enosUuid = "22222222-3333-4444-5555-666666666666";
    const semiUuid = "33333333-4444-5555-6666-777777777777";
    const micahUuid = "6b0f79e6-6a14-4d41-9521-3fd8bdf1f196";
    g.addPage({ uuid: enosUuid, name: "enos 4", originalName: "Enos 4" });
    g.addPage({ uuid: semiUuid, name: "1 nephi 3:7; 4:6", originalName: "1 Nephi 3:7; 4:6" });
    g.addPage({ uuid: micahUuid, name: "micah 7:18", originalName: "Micah 7:18" });
    g.addBlock({
      uuid: "blk-db-extra",
      title: `alias:: [[Micah 7:18]]\n#+BEGIN_QUERY\n[[Micah 7:18]]\n#+END_QUERY\n[[${enosUuid}]], [[${semiUuid}]], and [[${micahUuid}]].`
    });
    await plugin.transformBlockByUuid("blk-db-extra", "link", false, true);
    const out = g.blocks.get("blk-db-extra").title;
    assert.ok(out.startsWith("alias:: [[Micah 7:18]]\n#+BEGIN_QUERY\n[[Micah 7:18]]\n#+END_QUERY\n"));
    assert.ok(out.includes("[[Enos 1:4]] [📖]("));
    assert.ok(out.includes("[[1 Nephi 3:7]] [📖]("));
    assert.ok(out.includes("[[1 Nephi 4:6]] [📖]("));
    assert.ok(out.includes(`[[${micahUuid}]] [📖](`));

    // 4. Markdown applyBlockOptOut avoids extra blank lines when trailing newline exists
    const gMd = createMockGraph({ isDbGraph: false });
    gMd.settings.triggerMode = "smart";
    gMd.addBlock({
      uuid: "blk-nl",
      content: "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)\n"
    });
    await plugin.transformBlockByUuid("blk-nl", "unlink", false, true);
    assert.strictEqual(gMd.blocks.get("blk-nl").content, "1 Nephi 3:7\nscripture-link:: false");

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Live-testing fixes: first-Enter settle debounce, autoConvertPastedUrls on link, nav command flush, and DB namespace error safety", async () => {
    const g = createMockGraph({ isDbGraph: true });
    plugin.main();

    // 1. First Enter: DB.onChanged fires while checkEditing() still returns blk-enter-1 for 30ms before Logseq switches to blk-enter-2
    g.addBlock({ uuid: "blk-enter-1", title: "[[Genesis 1:1]]", content: undefined });
    g.addBlock({ uuid: "blk-enter-2", title: "", content: undefined });
    g.setEditingUuid("blk-enter-1");
    setTimeout(() => {
      g.setEditingUuid("blk-enter-2");
    }, 30);
    g.dbChangedListeners[0]({ blocks: [{ uuid: "blk-enter-1", page: { uuid: "page-notes" } }] });
    await flushMicrotasks(220);
    assert.strictEqual(
      g.blocks.get("blk-enter-1").title,
      "[[Genesis 1:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng&id=p1#p1)"
    );

    // 2. Arrow-down navigation command flushes lastEditedUuid (blk-enter-2)
    g.blocks.get("blk-enter-2").title = "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng#p7";
    g.setEditingUuid(null);
    const downHandlers = g.afterCommandListeners.get("logseq.editor/down") || [];
    assert.strictEqual(downHandlers.length, 1);
    downHandlers[0]();
    await flushMicrotasks(200);
    assert.strictEqual(
      g.blocks.get("blk-enter-2").title,
      "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
    );

    // 3. autoConvertPastedUrls: false skips URL auto-conversion during link mode
    g.settings.autoConvertPastedUrls = false;
    g.addBlock({
      uuid: "blk-url-off",
      title: "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7"
    });
    const offRes = await plugin.transformBlockByUuid("blk-url-off", "link", false, true);
    assert.strictEqual(offRes.changed, false);
    g.settings.autoConvertPastedUrls = true;

    // 4. getPagesFromNamespace throwing in DB graph does not break orphan cleanup
    const origGetNs = global.logseq.Editor.getPagesFromNamespace;
    global.logseq.Editor.getPagesFromNamespace = async () => {
      throw new Error("DB namespace query unsupported");
    };
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addBlock({ uuid: "blk-ns-err", title: "[[1 Ne. 3:7]]" });
    await plugin.transformBlockByUuid("blk-ns-err", "link", false, true);
    global.logseq.Editor.getPagesFromNamespace = origGetNs;
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 1: exitEditingIfPossible() + inFlightBlocks race on mod+alt+s links both bare and bracketed refs with toast", async () => {
    const g = createMockGraph();
    plugin.main();

    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addBlock({ uuid: "blk-race", content: "Compare Mark 3:15 and [[1 Ne. 3:7]]" });
    g.setCurrentBlock("blk-race");
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-race", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "save-block" }
    });
    await flushMicrotasks(200);

    const cmd = g.registeredCommandPalette.get("Gospel Library: Link Scriptures in Current Block(s)");
    await cmd.cb();

    assert.strictEqual(
      g.blocks.get("blk-race").content,
      "Compare [[Mark 3:15]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/mark/3?lang=eng&id=p15#p15) and [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
    );
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);
    const lastMsg = g.messages[g.messages.length - 1];
    assert.strictEqual(lastMsg.type, "success");
    assert.ok(lastMsg.msg.includes("Linked 2 scripture references"));

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 2: background sync safety ignores unverified idle blocks and sync txMeta while editing", async () => {
    const g = createMockGraph();
    plugin.main();

    g.addBlock({ uuid: "blk-sync-idle", content: "Synced [[1 Ne. 3:7]]" });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-sync-idle", page: { uuid: "page-notes" } }]
    });
    await flushMicrotasks(220);
    assert.strictEqual(g.blocks.get("blk-sync-idle").content, "Synced [[1 Ne. 3:7]]");

    g.addBlock({ uuid: "blk-active", content: "Active edit" });
    g.addBlock({ uuid: "blk-sync-active", content: "Synced during edit [[Alma 32:21]]" });
    g.setEditingUuid("blk-active");
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-sync-active", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "sync" }
    });
    await flushMicrotasks(220);
    assert.strictEqual(g.blocks.get("blk-sync-active").content, "Synced during edit [[Alma 32:21]]");

    // Unverified block on a different page while editing is also NOT rewritten
    g.addBlock({
      uuid: "blk-other-page-sync",
      content: "Other page [[Moroni 10:4]]",
      page: { uuid: "page-other" }
    });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-other-page-sync", page: { uuid: "page-other" } }]
    });
    await flushMicrotasks(220);
    assert.strictEqual(g.blocks.get("blk-other-page-sync").content, "Other page [[Moroni 10:4]]");

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 3: undo within 150ms debounce window cancels pending auto-link", async () => {
    const g = createMockGraph();
    plugin.main();

    g.addBlock({ uuid: "blk-undo", content: "[[Alma 32:21]]" });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-undo", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "save-block" }
    });

    await flushMicrotasks(50);
    g.blocks.get("blk-undo").content = "Reverted [[Alma 32:21]]";
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-undo", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "undo" }
    });

    await flushMicrotasks(220);
    assert.strictEqual(g.blocks.get("blk-undo").content, "Reverted [[Alma 32:21]]");

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 4: Esc-after-pause flushes block via lightweight watcher and stops all timers afterward", async () => {
    const g = createMockGraph();
    plugin.main();

    g.addBlock({ uuid: "blk-esc", content: "Paused [[1 Nephi 3:7]]" });
    g.setEditingUuid("blk-esc");
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-esc", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "edit-block" }
    });
    await flushMicrotasks(200);
    assert.strictEqual(g.blocks.get("blk-esc").content, "Paused [[1 Nephi 3:7]]");

    // Simulate Esc without DB.onChanged or exit-editing-mode command hook
    g.setEditingUuid(null);
    await flushMicrotasks(700);
    assert.strictEqual(
      g.blocks.get("blk-esc").content,
      "Paused [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
    );

    // Verify no polling watcher keeps calling checkEditing() once idle
    let checkCalls = 0;
    g.setCheckEditingImpl(async () => {
      checkCalls++;
      return null;
    });
    await flushMicrotasks(700);
    assert.strictEqual(checkCalls, 0);

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 5: autoLinkOnEdit: false with autoConvertPastedUrls: true converts pasted URLs on block exit", async () => {
    const g = createMockGraph();
    g.settings.autoLinkOnEdit = false;
    g.settings.autoConvertPastedUrls = true;
    plugin.main();

    const rawUrl = "https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21";
    g.addBlock({
      uuid: "blk-url-auto",
      content: `Keep [[1 Nephi 3:7]] raw, convert ${rawUrl}`
    });
    g.dbChangedListeners[0]({
      blocks: [{ uuid: "blk-url-auto", page: { uuid: "page-notes" } }],
      txMeta: { outlinerOp: "save-block" }
    });
    await flushMicrotasks(220);

    assert.strictEqual(
      g.blocks.get("blk-url-auto").content,
      `Keep [[1 Nephi 3:7]] raw, convert [[Alma 32:21]] [📖](${rawUrl})`
    );

    await g.beforeUnloadListeners[0]();
  });

  await runAsyncTest("Regression 6: convert-urls respects opt-out, Org-mode is skipped with toast, and per-block errors do not abort batch scans", async () => {
    const g = createMockGraph();
    const rawUrl = "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7";

    // 1. convert-urls respects scripture-link:: false
    g.addBlock({
      uuid: "blk-url-optout",
      content: `See ${rawUrl}\nscripture-link:: false`
    });
    const optOutUrlRes = await plugin.transformBlockByUuid("blk-url-optout", "convert-urls", false, true);
    assert.strictEqual(optOutUrlRes.changed, false);
    assert.strictEqual(g.blocks.get("blk-url-optout").content, `See ${rawUrl}\nscripture-link:: false`);

    // 2. Org-mode block is skipped with toast on manual command
    g.addBlock({
      uuid: "blk-org",
      format: "org",
      content: "Read [[1 Nephi 3:7]]"
    });
    const orgRes = await plugin.transformBlockByUuid("blk-org", "link", true, true);
    assert.strictEqual(orgRes.changed, false);
    assert.strictEqual(g.blocks.get("blk-org").content, "Read [[1 Nephi 3:7]]");
    assert.strictEqual(g.messages[g.messages.length - 1].msg, "Org-mode blocks are not supported yet.");

    // 3. Per-block error resilience on processCurrentPage and scanRecentJournals
    g.addBlock({ uuid: "blk-bad", content: "[[1 Nephi 3:7]]" });
    g.addBlock({ uuid: "blk-good", content: "[[Alma 32:21]]" });
    const origGetBlock = global.logseq.Editor.getBlock;
    global.logseq.Editor.getBlock = async (uuid) => {
      if (uuid === "blk-bad" || uuid === "blk-j-bad") {
        throw new Error("Simulated malformed block error");
      }
      return origGetBlock(uuid);
    };

    try {
      await plugin.processCurrentPage("link", { triggerMode: "brackets" });
      assert.ok(g.blocks.get("blk-good").content.includes("[[Alma 32:21]] [📖]("));

      const today = new Date();
      const jPage = g.addPage({
        uuid: "j-err",
        name: "dec 4, 2026",
        originalName: "Dec 4, 2026",
        "journal?": true,
        journalDay: formatLocalJournalDay(today)
      });
      g.addBlock({ uuid: "blk-j-bad", content: "[[1 Nephi 3:7]]", page: { uuid: jPage.uuid } });
      g.addBlock({ uuid: "blk-j-good", content: "[[Moroni 10:4]]", page: { uuid: jPage.uuid } });

      const jRes = await plugin.scanRecentJournals(7);
      assert.strictEqual(jRes.count, 1);
      assert.ok(g.blocks.get("blk-j-good").content.includes("[[Moroni 10:4]] [📖]("));
    } finally {
      global.logseq.Editor.getBlock = origGetBlock;
    }
  });

  await runAsyncTest("Regression 7: #[[<uuid>]] DB tag is not rewritten and resolveUuidWikiLinks handles case-insensitive nodePrefix", async () => {
    const g = createMockGraph({ isDbGraph: true });
    const abbrevUuid = "44444444-5555-6666-7777-888888888888";
    const prefixedUuid = "99999999-aaaa-bbbb-cccc-dddddddddddd";
    g.addPage({ uuid: abbrevUuid, name: "1 ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addPage({ uuid: prefixedUuid, name: "scriptures/1 ne. 3:7", originalName: "scriptures/1 Ne. 3:7" });

    g.addBlock({
      uuid: "blk-tag-uuid",
      title: `Tag #[[${abbrevUuid}]] and link [[${abbrevUuid}]].`
    });
    await plugin.transformBlockByUuid("blk-tag-uuid", "link", false, true);
    assert.strictEqual(
      g.blocks.get("blk-tag-uuid").title,
      `Tag #[[${abbrevUuid}]] and link [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).`
    );

    g.settings.nodePrefix = "[[Scriptures/]]";
    const resolved = await plugin.resolveUuidWikiLinks(
      `Read [[${prefixedUuid}]]`,
      "link",
      plugin.getParserOptions()
    );
    assert.strictEqual(resolved.text, "Read [[scriptures/1 Ne. 3:7]]");
    assert.strictEqual(resolved.resolvedByLowerTitle.size, 1);
  });

  await runAsyncTest("Regression 8: DB type: 'journal' & nested children in scanRecentJournals and processCurrentPage, plus 'on this page' no-match toasts", async () => {
    const g = createMockGraph({ isDbGraph: true });
    const today = new Date();

    const dbChild = g.addBlock({
      uuid: "j-child-1",
      title: "Nested [[1 Ne. 3:7]]",
      page: { uuid: "page-child-holder" }
    });
    const dbParent = g.addBlock({
      uuid: "j-parent-1",
      title: "Parent note",
      page: { uuid: "j-db-today" },
      children: [dbChild]
    });
    g.addPage({
      uuid: "j-db-today",
      title: "Dec 4, 2026",
      type: "journal",
      "journal?": false,
      journalDay: formatLocalJournalDay(today),
      blocks: [dbParent]
    });

    const jSummary = await plugin.scanRecentJournals(7);
    assert.strictEqual(jSummary.pagesScanned, 1);
    assert.strictEqual(jSummary.count, 1);
    assert.ok(g.blocks.get("j-child-1").title.includes("[[1 Nephi 3:7]] [📖]("));

    // Nested children on current page + no-match toast wording
    const pageChild = g.addBlock({
      uuid: "p-child-1",
      title: "Child [[Moroni 10:4]]",
      page: { uuid: "page-nested-holder" }
    });
    const pageParent = g.addBlock({
      uuid: "p-parent-1",
      title: "Bare 1 Nephi 3:7",
      page: { uuid: "page-nested" },
      children: [pageChild]
    });
    g.setCurrentPage({
      uuid: "page-nested",
      title: "Nested Page",
      blocks: [pageParent]
    });

    await plugin.processCurrentPage("link", { triggerMode: "brackets" });
    assert.ok(g.blocks.get("p-child-1").title.includes("[[Moroni 10:4]] [📖]("));

    // Running bracketed page link again shows bracketed-hint "on this page" message
    await plugin.processCurrentPage("link", { triggerMode: "brackets" });
    assert.strictEqual(
      g.messages[g.messages.length - 1].msg,
      "No unlinked bracketed ([[...]]) scripture references found on this page."
    );

    // Running smart page link when nothing matches uses "on this page" (not "in this page")
    g.blocks.get("p-parent-1").title = "Plain notes without scriptures";
    await plugin.processCurrentPage("link", { triggerMode: "smart" });
    assert.strictEqual(
      g.messages[g.messages.length - 1].msg,
      "No unlinked scripture references found on this page."
    );
  });

  await runAsyncTest("Regression 9: cleanupOrphanedSourcePages handles DB page.title-only and Markdown name-first queries", async () => {
    // 1. DB graph with page.title only (no name / originalName)
    const gDb = createMockGraph({ isDbGraph: true });
    const dbAbbrevUuid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    gDb.addPage({ uuid: dbAbbrevUuid, title: "1 Ne. 3:7" });
    gDb.addBlock({ uuid: "blk-db-title", title: `See [[${dbAbbrevUuid}]]` });

    const seenDbIdents = [];
    const origDbRefs = global.logseq.Editor.getPageLinkedReferences;
    global.logseq.Editor.getPageLinkedReferences = async (ident) => {
      seenDbIdents.push(ident);
      return origDbRefs.call(global.logseq.Editor, ident);
    };

    await plugin.transformBlockByUuid("blk-db-title", "link", false, true);
    assert.deepStrictEqual(seenDbIdents, [dbAbbrevUuid]);
    assert.deepStrictEqual(gDb.deletedPages, ["1 Ne. 3:7"]);

    // 2. Markdown graph passes page name (not UUID) to getPageLinkedReferences / getPageProperties / getPageBlocksTree
    const gMd = createMockGraph({ isDbGraph: false });
    gMd.addPage({ uuid: "uuid-md-1ne", name: "1 ne. 3:7", originalName: "1 Ne. 3:7" });
    gMd.addBlock({ uuid: "blk-md-name", content: "See [[1 Ne. 3:7]]" });

    const mdCalls = { refs: [], props: [], blocks: [] };
    const origMdRefs = global.logseq.Editor.getPageLinkedReferences;
    const origMdProps = global.logseq.Editor.getPageProperties;
    const origMdBlocks = global.logseq.Editor.getPageBlocksTree;
    global.logseq.Editor.getPageLinkedReferences = async (ident) => {
      mdCalls.refs.push(ident);
      return origMdRefs.call(global.logseq.Editor, ident);
    };
    global.logseq.Editor.getPageProperties = async (ident) => {
      mdCalls.props.push(ident);
      return origMdProps.call(global.logseq.Editor, ident);
    };
    global.logseq.Editor.getPageBlocksTree = async (ident) => {
      mdCalls.blocks.push(ident);
      return origMdBlocks.call(global.logseq.Editor, ident);
    };

    await plugin.transformBlockByUuid("blk-md-name", "link", false, true);
    assert.deepStrictEqual(mdCalls.refs, ["1 Ne. 3:7"]);
    assert.deepStrictEqual(mdCalls.props, ["1 Ne. 3:7"]);
    assert.deepStrictEqual(mdCalls.blocks, ["1 Ne. 3:7"]);
    assert.deepStrictEqual(gMd.deletedPages, ["1 Ne. 3:7"]);
  });

  await runAsyncTest("Regression 10: bulk insert-blocks imports, move/indent ops, and dotted properties are protected", async () => {
    const g = createMockGraph({ isDbGraph: true });
    plugin.main();

    // 1. Bulk insert-blocks batch (blocks.length > 2) while idle (Readwise/Zotero import) is ignored
    const imp1 = g.addBlock({ uuid: "imp-1", title: "Imported [[1 Ne. 3:7]]", page: { uuid: "page-readwise" } });
    const imp2 = g.addBlock({ uuid: "imp-2", title: "Imported [[Alma 32:21]]", page: { uuid: "page-readwise" } });
    const imp3 = g.addBlock({
      uuid: "imp-3",
      title: "https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p4#p4",
      page: { uuid: "page-readwise" }
    });
    g.setEditingUuid(null);
    g.dbChangedListeners[0]({
      blocks: [imp1, imp2, imp3],
      txMeta: { outlinerOp: "insert-blocks" }
    });
    await flushMicrotasks(220);
    assert.strictEqual(g.blocks.get("imp-1").title, "Imported [[1 Ne. 3:7]]");
    assert.strictEqual(g.blocks.get("imp-2").title, "Imported [[Alma 32:21]]");
    assert.ok(!g.blocks.get("imp-3").title.includes("[[Moroni 10:4]]"));

    // 2. Block move/indent/outdent/append ops while idle do not trigger background auto-linking
    for (const op of ["move-blocks", "indent", "outdent", "append"]) {
      const blk = g.addBlock({ uuid: `blk-${op}`, title: "Moved [[1 Ne. 3:7]]", page: { uuid: "page-notes" } });
      g.dbChangedListeners[0]({ blocks: [blk], txMeta: { outlinerOp: op } });
      await flushMicrotasks(180);
      assert.strictEqual(g.blocks.get(`blk-${op}`).title, "Moved [[1 Ne. 3:7]]", `${op} should not auto-link`);
    }

    // 3. Dotted property line (zotero.url::) protects DB UUIDs in resolveUuidWikiLinks
    const zotUuid = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
    g.addPage({ uuid: zotUuid, name: "1 ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addBlock({
      uuid: "blk-zot-prop",
      title: `zotero.url:: [[${zotUuid}]]\nStudy [[${zotUuid}]].`
    });
    await plugin.transformBlockByUuid("blk-zot-prop", "link", false, true);
    assert.strictEqual(
      g.blocks.get("blk-zot-prop").title,
      `zotero.url:: [[${zotUuid}]]\nStudy [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).`
    );

    await g.beforeUnloadListeners[0]();
  });

  console.log("\nAll plugin integration, lifecycle & orphan-cleanup tests passed!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
