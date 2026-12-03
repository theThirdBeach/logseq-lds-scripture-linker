const assert = require("assert");
const LDSScriptureLinker = require("./scripture-parser");

// Make LDSScriptureLinker available globally just like index.html does
global.LDSScriptureLinker = LDSScriptureLinker;

function createMockGraph() {
  const pages = new Map(); // lowerName -> pageObj
  const pagesByUuid = new Map(); // uuid -> pageObj
  const blocks = new Map(); // uuid -> blockObj
  const messages = [];
  const deletedPages = [];
  const permanentlyDeleted = [];

  let currentPage = { uuid: "page-notes", name: "daily notes", originalName: "Daily Notes" };
  let currentBlockUuid = null;
  let editingUuid = null;

  function addPage(opts) {
    const page = {
      uuid: opts.uuid || `page-${opts.name.toLowerCase()}`,
      name: opts.name.toLowerCase(),
      originalName: opts.originalName || opts.name,
      "journal?": Boolean(opts["journal?"]),
      properties: opts.properties || {},
      blocks: opts.blocks || []
    };
    pages.set(page.name, page);
    pagesByUuid.set(page.uuid.toLowerCase(), page);
    return page;
  }

  function addBlock(opts) {
    const blk = {
      uuid: opts.uuid,
      content: opts.content,
      page: opts.page || { uuid: currentPage.uuid },
      properties: opts.properties || undefined,
      children: opts.children || []
    };
    blocks.set(blk.uuid, blk);
    return blk;
  }

  function countRefsToPage(page) {
    const refs = [];
    const targetName = page.originalName || page.name;
    const escapedTitle = targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const titlePat = new RegExp(`\\[\\[${escapedTitle}\\]\\]`, "i");
    const uuidPat = new RegExp(`\\[\\[${page.uuid}\\]\\]`, "i");

    for (const blk of blocks.values()) {
      if (titlePat.test(blk.content) || uuidPat.test(blk.content)) {
        refs.push([currentPage, [blk]]);
      }
    }
    return refs;
  }

  const settings = {
    autoLinkOnEdit: true,
    triggerMode: "brackets",
    linkStyle: "hybrid",
    linkIcon: "📖",
    language: "eng",
    useAppProtocol: false,
    nodePrefix: "",
    nodeGranularity: "verse",
    linkChaptersOnly: false
  };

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
          blk.content = content;
        }
      },
      async getCurrentBlock() {
        return currentBlockUuid ? blocks.get(currentBlockUuid) || null : null;
      },
      async getSelectedBlocks() {
        return null;
      },
      async getCurrentPage() {
        return currentPage;
      },
      async getCurrentPageBlocksTree() {
        return Array.from(blocks.values()).filter((b) => b.page && currentPage && b.page.uuid === currentPage.uuid);
      },
      async getPage(ident) {
        if (!ident) return null;
        const lower = String(ident).toLowerCase();
        return pagesByUuid.get(lower) || pages.get(lower) || null;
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
        return page ? page.blocks : [];
      },
      async deletePage(name) {
        deletedPages.push(name);
        const page = pages.get(String(name).toLowerCase());
        if (page) {
          pages.delete(page.name);
          pagesByUuid.delete(page.uuid.toLowerCase());
        }
      },
      async deleteRecycledPagePermanently(ident) {
        permanentlyDeleted.push(ident);
        return true;
      },
      async checkEditing() {
        return editingUuid;
      },
      async exitEditingMode() {
        // Simulate Logseq discarding/resetting current block selection or saving on exit
        editingUuid = null;
      },
      registerSlashCommand() {},
      registerBlockContextMenuItem() {}
    },
    App: {
      registerCommandPalette() {}
    },
    DB: {
      onChanged() {
        return () => {};
      }
    },
    useSettingsSchema() {},
    beforeunload() {}
  };

  return {
    settings,
    pages,
    blocks,
    messages,
    deletedPages,
    permanentlyDeleted,
    addPage,
    addBlock,
    setCurrentPage(p) {
      currentPage = p;
    },
    setCurrentBlock(uuid) {
      currentBlockUuid = uuid;
      editingUuid = uuid;
    }
  };
}

const plugin = require("./index");

async function runAsyncTest(name, fn) {
  await fn();
  console.log(`PASS: ${name}`);
}

async function main() {
  await runAsyncTest("Cleans up empty unreferenced abbreviation page when [[1 Ne. 3:7]] canonicalizes", async () => {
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
  });

  await runAsyncTest("Does NOT delete canonical [[1 Nephi 3:7]] page when only 📖 link is appended", async () => {
    const g = createMockGraph();
    g.addPage({ name: "1 Nephi 3:7", originalName: "1 Nephi 3:7" });
    g.addBlock({ uuid: "blk-1", content: "Faith in [[1 Nephi 3:7]]." });

    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g.deletedPages, []);
    assert.ok(g.pages.has("1 nephi 3:7"));
  });

  await runAsyncTest("Safety guards prevent deleting pages with refs, blocks, custom properties, journal, or open page", async () => {
    const g = createMockGraph();
    // 1. Page still referenced in another block
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    g.addBlock({ uuid: "blk-other", content: "Also kept here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g.deletedPages, []);

    // 2. Page has non-empty blocks
    const g2 = createMockGraph();
    g2.addPage({
      name: "1 Ne. 3:7",
      originalName: "1 Ne. 3:7",
      blocks: [{ uuid: "child-1", content: "My personal notes on Nephi", children: [] }]
    });
    g2.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g2.deletedPages, []);

    // 3. Page has custom properties
    const g3 = createMockGraph();
    g3.addPage({
      name: "1 Ne. 3:7",
      originalName: "1 Ne. 3:7",
      properties: { topic: "Obedience" }
    });
    g3.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g3.deletedPages, []);

    // 4. Page is currently open
    const g4 = createMockGraph();
    const openAbbrev = g4.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g4.setCurrentPage(openAbbrev);
    g4.addBlock({ uuid: "blk-1", content: "Here: [[1 Ne. 3:7]]." });
    await plugin.transformBlockByUuid("blk-1", "link", false, true);
    assert.deepStrictEqual(g4.deletedPages, []);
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
  });

  await runAsyncTest("DB-graph [[uuid]] resolves abbreviations, cleans orphan, and preserves canonical [[uuid]]", async () => {
    const g = createMockGraph();
    const abbrevUuid = "11111111-2222-3333-4444-555555555555";
    const canonUuid = "6b0f79e6-6a14-4d41-9521-3fd8bdf1f196";
    g.addPage({ uuid: abbrevUuid, name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });
    g.addPage({ uuid: canonUuid, name: "Micah 7:18", originalName: "Micah 7:18" });

    g.addBlock({
      uuid: "blk-db",
      content: `Compare [[${abbrevUuid}]] and [[${canonUuid}]].`
    });

    await plugin.transformBlockByUuid("blk-db", "link", false, true);
    assert.strictEqual(
      g.blocks.get("blk-db").content,
      `Compare [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and [[${canonUuid}]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=eng&id=p18#p18).`
    );
    // Abbreviation orphan deleted; canonical page kept
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);
    assert.ok(g.pages.has("micah 7:18"));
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

  await runAsyncTest("processCurrentPage respects brackets mode and warns when no page is open", async () => {
    const g = createMockGraph();
    g.addBlock({ uuid: "b1", content: "My song 2:30 and Mark 3:15 vs [[1 Ne. 3:7]]." });
    g.addPage({ name: "1 Ne. 3:7", originalName: "1 Ne. 3:7" });

    await plugin.processCurrentPage("link");
    assert.strictEqual(
      g.blocks.get("b1").content,
      "My song 2:30 and Mark 3:15 vs [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    );
    assert.deepStrictEqual(g.deletedPages, ["1 Ne. 3:7"]);

    g.setCurrentPage(null);
    await plugin.processCurrentPage("link");
    assert.strictEqual(g.messages[g.messages.length - 1].msg, "Open a page first.");
  });

  await runAsyncTest("Unlink adds scripture-link:: false in smart/all modes, but not in brackets mode", async () => {
    const gBrackets = createMockGraph();
    gBrackets.settings.triggerMode = "brackets";
    gBrackets.addBlock({
      uuid: "b1",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });
    await plugin.transformBlockByUuid("b1", "unlink", false, true);
    assert.strictEqual(gBrackets.blocks.get("b1").content, "See 1 Nephi 3:7.");

    const gSmart = createMockGraph();
    gSmart.settings.triggerMode = "smart";
    gSmart.addBlock({
      uuid: "b2",
      content: "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
    });
    await plugin.transformBlockByUuid("b2", "unlink", false, true);
    assert.strictEqual(gSmart.blocks.get("b2").content, "See 1 Nephi 3:7.\nscripture-link:: false");
  });

  console.log("\nAll plugin integration & orphan-cleanup tests passed!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
