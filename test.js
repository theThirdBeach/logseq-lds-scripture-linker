const assert = require("assert");
const {
  BOOKS,
  UUID_REGEX,
  AMBIGUOUS_ALIASES,
  buildGospelLibraryUrl,
  parseGospelLibraryUrl,
  parseReference,
  isValidScriptureReference,
  linkScripturesInText,
  unlinkScripturesInText,
  reformatScripturesInText,
  convertGospelLibraryUrlsInText
} = require("./scripture-parser");

function runTest(name, fn) {
  fn();
  console.log(`PASS: ${name}`);
}

// 1. Core Standard Works & abbreviations
const basicCases = [
  {
    name: "Single Book of Mormon verse (1 Nephi 3:7)",
    input: "I will go and do as taught in 1 Nephi 3:7.",
    expected:
      "I will go and do as taught in [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  },
  {
    name: "Abbreviated Book of Mormon reference with period (1 Ne. 3:7) canonicalizes node name",
    input: "Nephi's response in 1 Ne. 3:7 shows faith.",
    expected:
      "Nephi's response in [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) shows faith."
  },
  {
    name: "Multi-space alias (1  Nephi 3:7) matches and canonicalizes",
    input: "Read 1  Nephi 3:7 carefully.",
    expected:
      "Read [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) carefully."
  },
  {
    name: "Additional aliases (Mos. 2:17, 1st Cor. 13:4, Song of Songs 2:1, Morm. 7:5)",
    input: "See Mos. 2:17, 1st Cor. 13:4, Song of Songs 2:1, and Morm. 7:5.",
    expected:
      "See [[Mosiah 2:17]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/mosiah/2?lang=eng&id=p17#p17), [[1 Corinthians 13:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/1-cor/13?lang=eng&id=p4#p4), [[Song of Solomon 2:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/song/2?lang=eng&id=p1#p1), and [[Mormon 7:5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/morm/7?lang=eng&id=p5#p5)."
  },
  {
    name: "Removed ambiguous alias 'Mor': Mor. 10:3 does NOT mislink to Mormon",
    input: "Typo check: Mor. 10:3 should not link to Mormon.",
    expected: "Typo check: Mor. 10:3 should not link to Mormon."
  },
  {
    name: "Verse range with hyphen and en-dash (Moroni 10:3-5 and Moroni 10:3–5)",
    input: "Promise in Moroni 10:3-5 and Moroni 10:3–5.",
    expected:
      "Promise in [[Moroni 10:3-5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p3-p5#p3) and [[Moroni 10:3-5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p3-p5#p3)."
  },
  {
    name: "Comma-separated verse list (Alma 32:21, 27)",
    input: "Faith taught in Alma 32:21, 27.",
    expected:
      "Faith taught in [[Alma 32:21, 27]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21,p27#p21)."
  },
  {
    name: "Cross-chapter range (Alma 32:21-33:1)",
    input: "Read Alma 32:21-33:1 together.",
    expected:
      "Read [[Alma 32:21-33:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21) together."
  },
  {
    name: "Semicolon continuation (1 Nephi 3:7; 4:6; 5:1-2)",
    input: "Compare 1 Nephi 3:7; 4:6; 5:1-2.",
    expected:
      "Compare [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7); [[1 Nephi 4:6]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/4?lang=eng&id=p6#p6); [[1 Nephi 5:1-2]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/5?lang=eng&id=p1-p2#p1)."
  },
  {
    name: "Doctrine and Covenants (D&C 88:118)",
    input: "Seek learning by study and also by faith (D&C 88:118).",
    expected:
      "Seek learning by study and also by faith ([[D&C 88:118]] [📖](https://www.churchofjesuschrist.org/study/scriptures/dc-testament/dc/88?lang=eng&id=p118#p118))."
  },
  {
    name: "Official Declarations (Official Declaration 1 and OD 2)",
    input: "See Official Declaration 1 and OD 2.",
    expected:
      "See [[Official Declaration 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/dc-testament/od/1?lang=eng) and [[Official Declaration 2]] [📖](https://www.churchofjesuschrist.org/study/scriptures/dc-testament/od/2?lang=eng)."
  },
  {
    name: "Pearl of Great Price (JS-H 1:17, Moses 1:39, Articles of Faith 4, Article of Faith 13, Articles of Faith 1:4)",
    input: "Compare JS-H 1:17, Moses 1:39, Articles of Faith 4, Article of Faith 13, and Articles of Faith 1:4.",
    expected:
      "Compare [[Joseph Smith—History 1:17]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/js-h/1?lang=eng&id=p17#p17), [[Moses 1:39]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/moses/1?lang=eng&id=p39#p39), [[Articles of Faith 1:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng&id=p4#p4), [[Articles of Faith 1:13]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng&id=p13#p13), and [[Articles of Faith 1:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng&id=p4#p4)."
  },
  {
    name: "Old & New Testament (Isaiah 53:5 and 1 John 4:19)",
    input: "Read Isa. 53:5 and 1 Jn. 4:19.",
    expected:
      "Read [[Isaiah 53:5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/isa/53?lang=eng&id=p5#p5) and [[1 John 4:19]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/1-jn/4?lang=eng&id=p19#p19)."
  },
  {
    name: "Existing [[1 Nephi 3:7]] Logseq node without external link gets 📖 link appended",
    input: "Studying [[1 Nephi 3:7]] today.",
    expected:
      "Studying [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) today."
  }
];

for (const tc of basicCases) {
  runTest(tc.name, () => {
    const res = linkScripturesInText(tc.input, { triggerMode: "all" });
    assert.strictEqual(res.text, tc.expected);
    // Verify idempotency on every linked output
    const second = linkScripturesInText(res.text, { triggerMode: "all" });
    assert.strictEqual(second.changed, false, `Expected idempotency for: ${tc.name}`);
    assert.strictEqual(second.text, res.text);
  });
}

// 1b. Default triggerMode: "brackets" (zero false positives)
runTest("Default triggerMode ('brackets') leaves bare text untouched and links [[...]] refs", () => {
  const bareFalsePositives = [
    "My favorite song 2:30 long.",
    "The ratio of numbers 1:2 is fine.",
    "Meeting with Mark 3:15 tomorrow.",
    "ex 1:2 ratio.",
    "Job 5:30pm interview.",
    "Unbracketed 1 Nephi 3:7 in plain prose."
  ];
  for (const input of bareFalsePositives) {
    const res = linkScripturesInText(input);
    assert.strictEqual(res.changed, false, `Should not auto-link bare text in brackets mode: ${input}`);
    assert.strictEqual(res.text, input);
    assert.deepStrictEqual(res.replacedPages, []);
  }

  const bracketed =
    "Compare [[1 Ne. 3:7]], [[Mark 3:15]], [[Moroni 10:3-5]], [[Alma 32:21, 27]], [[Alma 32:21-33:1]], [[Official Declaration 1]], and [[Articles of Faith 4]].";
  const res = linkScripturesInText(bracketed);
  assert.strictEqual(
    res.text,
    "Compare [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7), " +
      "[[Mark 3:15]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/mark/3?lang=eng&id=p15#p15), " +
      "[[Moroni 10:3-5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p3-p5#p3), " +
      "[[Alma 32:21, 27]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21,p27#p21), " +
      "[[Alma 32:21-33:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21), " +
      "[[Official Declaration 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/dc-testament/od/1?lang=eng), and " +
      "[[Articles of Faith 1:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng&id=p4#p4)."
  );
  assert.deepStrictEqual(res.replacedPages, [
    { rawTarget: "1 Ne. 3:7", newTarget: "1 Nephi 3:7" },
    { rawTarget: "Articles of Faith 4", newTarget: "Articles of Faith 1:4" }
  ]);
  assert.strictEqual(linkScripturesInText(res.text).changed, false);
});

runTest("triggerMode 'brackets' works with direct linkStyle, nodePrefix, and nodeGranularity='chapter'", () => {
  const direct = linkScripturesInText("Read [[1 Ne. 3:7]].", { linkStyle: "direct", triggerMode: "brackets" });
  assert.strictEqual(
    direct.text,
    "Read [1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(direct.replacedPages, [{ rawTarget: "1 Ne. 3:7", newTarget: null }]);

  const prefixed = linkScripturesInText("See [[Scriptures/1 Nephi 3:7]].", {
    nodePrefix: "Scriptures/",
    triggerMode: "brackets"
  });
  assert.strictEqual(
    prefixed.text,
    "See [[Scriptures/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(prefixed.replacedPages, []);

  const chapGran = linkScripturesInText("See [[1 Nephi 3:7]].", {
    nodeGranularity: "chapter",
    triggerMode: "brackets"
  });
  assert.strictEqual(
    chapGran.text,
    "See [[1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(chapGran.replacedPages, [{ rawTarget: "1 Nephi 3:7", newTarget: "1 Nephi 3" }]);
});

// 1c. triggerMode: "smart" and Layer 1 false-positive guards
runTest("triggerMode ('smart') auto-links unambiguous refs while guarding ambiguous names", () => {
  // Ambiguous names without second clue stay untouched
  for (const input of [
    "Mark 3:15 works for me.",
    "The ratio of numbers 1:2 is fine.",
    "ex 1:2 ratio",
    "My favorite song 2:30 long"
  ]) {
    const res = linkScripturesInText(input, { triggerMode: "smart" });
    assert.strictEqual(res.changed, false, `Smart mode should skip ambiguous: ${input}`);
  }

  // Unambiguous names link automatically
  const unambig = linkScripturesInText("See 1 Nephi 3:7 and D&C 88:118.", { triggerMode: "smart" });
  assert.strictEqual(unambig.count, 2);

  // Ambiguous names WITH a second clue link automatically
  const periodClue = linkScripturesInText("Read Matt. 5:48.", { triggerMode: "smart" });
  assert.strictEqual(periodClue.count, 1);

  const rangeClue = linkScripturesInText("Read John 3:16-17.", { triggerMode: "smart" });
  assert.strictEqual(rangeClue.count, 1);

  const blockClue = linkScripturesInText("Compare Alma 32:21 and Mark 3:15.", { triggerMode: "smart" });
  assert.strictEqual(blockClue.count, 2);

  const bracketClue = linkScripturesInText("Study [[Mark 3:15]].", { triggerMode: "smart" });
  assert.strictEqual(bracketClue.count, 1);
});

runTest("Layer 1 false-positive guards reject clock times, zero-padded verses, timestamps, and word boundaries", () => {
  const nonRefs = [
    "Job 5:30pm interview",
    "Job 5:30 pm interview",
    "Mark 3:15 a.m. meeting",
    "Mark 3:05 alarm",
    "Job 3:00 sharp",
    "Acts 1:23:45 timestamp",
    "1 Nephi 3:7a note",
    "1 Nephi 3:10-5 reversed"
  ];
  for (const input of nonRefs) {
    const res = linkScripturesInText(input, { triggerMode: "all" });
    assert.strictEqual(res.changed, false, `Layer 1 should reject: ${input}`);
  }
});

runTest("scripture-link:: false opts out a block from linking", () => {
  const input = "1 Nephi 3:7 and [[1 Ne. 3:7]]\nscripture-link:: false";
  const res = linkScripturesInText(input, { triggerMode: "all" });
  assert.strictEqual(res.changed, false);
  assert.strictEqual(res.text, input);
});

// 2. Chapter & bounds validation
runTest("Chapter/article bounds validation prevents 404 false positives", () => {
  // Obadiah only has 1 chapter, so Obadiah 2:1 must not link; Mark has 16; 1 Nephi has 22; OD has 2; AoF has 13
  for (const input of ["Mark 20:15", "1 Nephi 99:1", "Obadiah 2:1", "Official Declaration 3", "Articles of Faith 14", "AF 4"]) {
    const res = linkScripturesInText(input, { triggerMode: "all" });
    assert.strictEqual(res.changed, false, `Should not link invalid reference: ${input}`);
    assert.strictEqual(res.text, input);
  }
  assert.strictEqual(BOOKS.length, 88);
});

// 3. Protected contexts (code blocks, inline code, macros, properties, broader wikilinks, hashtags, markdown links)
runTest("Protected contexts are never corrupted", () => {
  const input = [
    "title:: 1 Nephi 3:7",
    "Inline code `1 Nephi 3:7` stays untouched.",
    "Macro {{embed [[1 Nephi 3:7]]}} and {{query [[Moroni 10:3-5]]}} stay untouched.",
    "Broader [[Study of 1 Nephi 3:7]] and tag #[[1 Nephi 3:7]] stay untouched.",
    "Existing [read 1 Nephi 3:7](https://example.com) stays untouched.",
    "```markdown\n1 Nephi 3:7\nD&C 88:118\n```",
    "Actual note: 1 Nephi 3:7."
  ].join("\n");

  const expected = [
    "title:: 1 Nephi 3:7",
    "Inline code `1 Nephi 3:7` stays untouched.",
    "Macro {{embed [[1 Nephi 3:7]]}} and {{query [[Moroni 10:3-5]]}} stay untouched.",
    "Broader [[Study of 1 Nephi 3:7]] and tag #[[1 Nephi 3:7]] stay untouched.",
    "Existing [read 1 Nephi 3:7](https://example.com) stays untouched.",
    "```markdown\n1 Nephi 3:7\nD&C 88:118\n```",
    "Actual note: [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  ].join("\n");

  const res = linkScripturesInText(input, { triggerMode: "all" });
  assert.strictEqual(res.text, expected);
  assert.strictEqual(res.count, 1);
  assert.strictEqual(linkScripturesInText(res.text, { triggerMode: "all" }).changed, false);
});

// 4. Formatting options & URL structure
runTest("Direct linkStyle, lang='spa', and useAppProtocol=true with #pX preserved", () => {
  const directRes = linkScripturesInText("See 1 Ne. 3:7 for Nephi's example.", {
    linkStyle: "direct",
    lang: "spa",
    triggerMode: "all"
  });
  assert.strictEqual(
    directRes.text,
    "See [1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=spa&id=p7#p7) for Nephi's example."
  );
  assert.strictEqual(
    linkScripturesInText(directRes.text, { linkStyle: "direct", lang: "spa", triggerMode: "all" }).changed,
    false
  );

  const appRes = linkScripturesInText("Moroni 10:3-5", { useAppProtocol: true, triggerMode: "all" });
  assert.strictEqual(
    appRes.text,
    "[[Moroni 10:3-5]] [📖](gospellibrary://content/scriptures/bofm/moro/10?id=p3-p5#p3)"
  );
  assert.strictEqual(
    linkScripturesInText(appRes.text, { useAppProtocol: true, triggerMode: "all" }).changed,
    false
  );

  // Verify #pX presence on verse URLs and absence on chapter-only / OD URLs
  const verseUrl = buildGospelLibraryUrl(BOOKS[0], "3", "7", "eng", false);
  assert.ok(verseUrl.endsWith("#p7"));
  const odUrl = buildGospelLibraryUrl(BOOKS.find((b) => b.slug === "od"), "1", null, "eng", false);
  assert.strictEqual(odUrl, "https://www.churchofjesuschrist.org/study/scriptures/dc-testament/od/1?lang=eng");
  assert.ok(!odUrl.includes("#"));
});

runTest("nodePrefix ('Scriptures/') and nodeGranularity ('chapter') with idempotency", () => {
  const prefixRes = linkScripturesInText("Read 1 Nephi 3:7.", {
    nodePrefix: "Scriptures/",
    triggerMode: "all"
  });
  assert.strictEqual(
    prefixRes.text,
    "Read [[Scriptures/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.strictEqual(
    linkScripturesInText(prefixRes.text, { nodePrefix: "Scriptures/", triggerMode: "all" }).changed,
    false
  );

  const chapGranRes = linkScripturesInText("Read 1 Nephi 3:7 and Alma 32:21-33:1.", {
    nodePrefix: "Scriptures/",
    nodeGranularity: "chapter",
    linkChaptersOnly: true,
    triggerMode: "all"
  });
  assert.strictEqual(
    chapGranRes.text,
    "Read [[Scriptures/1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and [[Scriptures/Alma 32]]:21-33:1 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)."
  );
  assert.strictEqual(
    linkScripturesInText(chapGranRes.text, {
      nodePrefix: "Scriptures/",
      nodeGranularity: "chapter",
      linkChaptersOnly: true,
      triggerMode: "all"
    }).changed,
    false
  );
});

runTest("linkChaptersOnly links Alma 32 but skips ambiguous 'Ex 2'", () => {
  const res = linkScripturesInText("Study Alma 32 and skip Ex 2.", {
    linkChaptersOnly: true,
    triggerMode: "all"
  });
  assert.strictEqual(
    res.text,
    "Study [[Alma 32]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng) and skip Ex 2."
  );
});

// 5. parseReference consistency
runTest("parseReference handles cross-chapter, OD, and Articles of Faith", () => {
  const cross = parseReference("Alma 32:21-33:1");
  assert.strictEqual(cross.canonicalRef, "Alma 32:21-33:1");
  assert.strictEqual(
    cross.url,
    "https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21"
  );

  const od = parseReference("OD 2");
  assert.strictEqual(od.canonicalRef, "Official Declaration 2");
  assert.strictEqual(
    od.url,
    "https://www.churchofjesuschrist.org/study/scriptures/dc-testament/od/2?lang=eng"
  );

  const aof = parseReference("Articles of Faith 4");
  assert.strictEqual(aof.canonicalRef, "Articles of Faith 1:4");
});

// 6. unlinkScripturesInText and reformatScripturesInText
runTest("unlinkScripturesInText strips hybrid, chapter-granularity, prefix, and direct links while preserving code", () => {
  const input = [
    "Code `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)` untouched.",
    "Hybrid [[Scriptures/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).",
    "Chapter [[1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).",
    "Direct [Moroni 10:3-5](https://www.churchofjesuschrist.org/study/scriptures/bofm/moro/10?lang=eng&id=p3-p5#p3)."
  ].join("\n");

  const res = unlinkScripturesInText(input);
  assert.strictEqual(res.count, 3);
  assert.strictEqual(
    res.text,
    [
      "Code `[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)` untouched.",
      "Hybrid 1 Nephi 3:7.",
      "Chapter 1 Nephi 3:7.",
      "Direct Moroni 10:3-5."
    ].join("\n")
  );
});

runTest("reformatScripturesInText converts hybrid -> direct with new language and icon/prefix options", () => {
  const initial =
    "Read [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and `1 Nephi 3:7`.";

  const toDirect = reformatScripturesInText(initial, { linkStyle: "direct", lang: "spa" });
  assert.strictEqual(
    toDirect.text,
    "Read [1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=spa&id=p7#p7) and `1 Nephi 3:7`."
  );

  const backToHybrid = reformatScripturesInText(toDirect.text, {
    linkStyle: "hybrid",
    lang: "por",
    icon: "🔗",
    nodePrefix: "Scriptures/"
  });
  assert.strictEqual(
    backToHybrid.text,
    "Read [[Scriptures/1 Nephi 3:7]] [🔗](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=por&id=p7#p7) and `1 Nephi 3:7`."
  );
});

runTest("DB UUID wikilinks reconstruct canonical scripture text from URL on unlink and reformat", () => {
  const uuidHybrid =
    "Promise in [[6b0f79e6-6a14-4d41-9521-3fd8bdf1f196]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=eng&id=p18-p20#p18).";
  assert.strictEqual(UUID_REGEX.test("6b0f79e6-6a14-4d41-9521-3fd8bdf1f196"), true);
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=eng&id=p18-p20#p18"),
    "Micah 7:18-20"
  );

  const unlinked = unlinkScripturesInText(uuidHybrid);
  assert.strictEqual(unlinked.text, "Promise in Micah 7:18-20.");

  const reformatted = reformatScripturesInText(uuidHybrid, { linkStyle: "direct", lang: "spa" });
  assert.strictEqual(
    reformatted.text,
    "Promise in [Micah 7:18-20](https://www.churchofjesuschrist.org/study/scriptures/ot/micah/7?lang=spa&id=p18-p20#p18)."
  );
});

// 7. Regression tests for BUG-1, BUG-3, MOD-1..MOD-5, and Product Quick Wins
runTest("BUG-1: [[1 Nephi 3:7; 4:6]] expands continuations safely and rejects partial invalid continuations", () => {
  const res = linkScripturesInText("Compare [[1 Nephi 3:7; 4:6]].");
  assert.strictEqual(
    res.text,
    "Compare [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7); " +
      "[[1 Nephi 4:6]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/4?lang=eng&id=p6#p6)."
  );
  assert.strictEqual(res.count, 2);
  assert.deepStrictEqual(res.replacedPages, [{ rawTarget: "1 Nephi 3:7; 4:6", newTarget: null }]);

  const directRes = linkScripturesInText("Compare [[1 Nephi 3:7; 4:6]].", { linkStyle: "direct" });
  assert.strictEqual(
    directRes.text,
    "Compare [1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7); " +
      "[1 Nephi 4:6](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/4?lang=eng&id=p6#p6)."
  );

  for (const bad of [
    "[[1 Nephi 3:7; 99:1]]",
    "[[1 Nephi 3:7; 4:999]]",
    "[[1 Nephi 3:7; 4:05]]",
    "[[1 Nephi 3:7; 4:10-5]]",
    "[[1 Nephi 3:7; 4:6, 2]]"
  ]) {
    const badRes = linkScripturesInText(bad);
    assert.strictEqual(badRes.changed, false, `Should leave invalid bracketed continuation untouched: ${bad}`);
    assert.strictEqual(badRes.text, bad);
  }
});

runTest("BUG-3: unlink and reformat preserve custom prose links, bare text, opt-out, non-slash nodePrefix, and chapter-only links", () => {
  // Custom prose link preserved on unlink & reformat
  const prose =
    "Read [Nephi's courage](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and " +
    "[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).";
  const unlinkedProse = unlinkScripturesInText(prose);
  assert.strictEqual(unlinkedProse.count, 1);
  assert.strictEqual(
    unlinkedProse.text,
    "Read [Nephi's courage](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and 1 Nephi 3:7."
  );

  // Non-slash nodePrefix stripping & no duplication on reformat
  const hyphenPrefix =
    "See [[Scripture - 1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).";
  const unlinkedPrefix = unlinkScripturesInText(hyphenPrefix, { nodePrefix: "Scripture - " });
  assert.strictEqual(unlinkedPrefix.text, "See 1 Nephi 3:7.");
  const reformattedPrefix = reformatScripturesInText(hyphenPrefix, {
    nodePrefix: "Scripture - ",
    lang: "spa"
  });
  assert.strictEqual(
    reformattedPrefix.text,
    "See [[Scripture - 1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=spa&id=p7#p7)."
  );
  assert.deepStrictEqual(reformattedPrefix.replacedPages, []);

  // Reformat only existing links (bare text & unlinked [[...]] untouched; chapter-only reformatted even when linkChaptersOnly=false)
  const mixed =
    "Bare 1 Nephi 3:7 and [[Mosiah 2:17]] stay; [[Alma 32]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng) reformats.";
  const mixedReformat = reformatScripturesInText(mixed, {
    linkChaptersOnly: false,
    lang: "fra",
    nodePrefix: "Ref/"
  });
  assert.strictEqual(
    mixedReformat.text,
    "Bare 1 Nephi 3:7 and [[Mosiah 2:17]] stay; [[Ref/Alma 32]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=fra) reformats."
  );
  assert.strictEqual(mixedReformat.count, 1);
  assert.deepStrictEqual(mixedReformat.replacedPages, [{ rawTarget: "Alma 32", newTarget: "Ref/Alma 32" }]);

  // Case-insensitive target comparison suppresses unnecessary replacedPages
  const caseOnly =
    "[[1 nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)";
  const caseReformat = reformatScripturesInText(caseOnly, { lang: "spa" });
  assert.deepStrictEqual(caseReformat.replacedPages, []);

  // Block opt-out respected by reformatScripturesInText
  const optedOut =
    "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)\nscripture-link:: false";
  assert.strictEqual(reformatScripturesInText(optedOut, { linkStyle: "direct" }).changed, false);
});

runTest("MOD-1: Range lookahead & comma-list ascending/upper-bound guards", () => {
  const crossBookRange = linkScripturesInText("Read 1 Nephi 3:1 - 2 Nephi 2:25.", { triggerMode: "all" });
  assert.strictEqual(
    crossBookRange.text,
    "Read [[1 Nephi 3:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p1#p1) - " +
      "[[2 Nephi 2:25]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/2-ne/2?lang=eng&id=p25#p25)."
  );

  const twoThings = linkScripturesInText("Remember 1 Nephi 3:7, 2 things today.", { triggerMode: "all" });
  assert.strictEqual(
    twoThings.text,
    "Remember [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7), 2 things today."
  );

  const yearAfter = linkScripturesInText("Alma 32:21, 2024 conference", { triggerMode: "all" });
  assert.strictEqual(
    yearAfter.text,
    "[[Alma 32:21]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21), 2024 conference"
  );

  const partialComma = linkScripturesInText("1 Nephi 3:7, 8, 2 things", { triggerMode: "all" });
  assert.strictEqual(
    partialComma.text,
    "[[1 Nephi 3:7, 8]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7,p8#p7), 2 things"
  );

  assert.strictEqual(linkScripturesInText("[[1 Nephi 3:7, 2]]").changed, false);
  assert.strictEqual(linkScripturesInText("[[Alma 32:21, 2024]]").changed, false);
});

runTest("MOD-2: Verse upper bounds and parseReference number format validation", () => {
  for (const invalid of [
    "1 Nephi 3:999",
    "1 Nephi 3:999-4:1",
    "Articles of Faith 1:14",
    "1 Nephi 03:05",
    "1 Nephi 3:10-5"
  ]) {
    assert.strictEqual(parseReference(invalid), null, `parseReference should reject: ${invalid}`);
    assert.strictEqual(
      linkScripturesInText(invalid, { triggerMode: "all" }).changed,
      false,
      `linkScripturesInText should reject: ${invalid}`
    );
  }
  assert.strictEqual(parseReference("1 Nephi 3:7, 2"), null);
});

runTest("MOD-3: Manual direct linkStyle, icon bracket stripping, and lang validation", () => {
  const autoBracketDirect = linkScripturesInText("[[1 Nephi 3:7]]", {
    linkStyle: "direct",
    triggerMode: "all"
  });
  assert.ok(autoBracketDirect.text.startsWith("[[1 Nephi 3:7]]"));

  const manualBracketDirect = linkScripturesInText("[[1 Nephi 3:7]]", {
    linkStyle: "direct",
    triggerMode: "all",
    manual: true
  });
  assert.strictEqual(
    manualBracketDirect.text,
    "[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
  );

  const sanitizedIcon = linkScripturesInText("[[1 Nephi 3:7]]", { icon: " [🔗] ", lang: "SPA" });
  assert.strictEqual(
    sanitizedIcon.text,
    "[[1 Nephi 3:7]] [🔗](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=spa&id=p7#p7)"
  );

  const emptyIconBadLang = linkScripturesInText("[[1 Nephi 3:7]]", { icon: "[]", lang: "eng&evil=1" });
  assert.strictEqual(
    emptyIconBadLang.text,
    "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
  );
  assert.strictEqual(
    buildGospelLibraryUrl(BOOKS[0], "3", "7", "bad-lang"),
    "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7"
  );
});

runTest("MOD-4: Inequalities, Org blocks, and fenced code block opt-out protection", () => {
  const mathExpr = linkScripturesInText("x < 5 [[1 Nephi 3:7]] y > 2");
  assert.strictEqual(
    mathExpr.text,
    "x < 5 [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) y > 2"
  );

  const orgBlock = "#+BEGIN_QUERY\n1 Nephi 3:7\n#+END_QUERY\nOutside: 1 Nephi 3:7";
  const orgRes = linkScripturesInText(orgBlock, { triggerMode: "all" });
  assert.strictEqual(orgRes.count, 1);
  assert.ok(orgRes.text.startsWith("#+BEGIN_QUERY\n1 Nephi 3:7\n#+END_QUERY\nOutside: [[1 Nephi 3:7]]"));

  const fencedOptOut = "```markdown\nscripture-link:: false\n```\nRead 1 Nephi 3:7.";
  const fencedRes = linkScripturesInText(fencedOptOut, { triggerMode: "all" });
  assert.strictEqual(fencedRes.count, 1);
});

runTest("MOD-5: Boundaries, non-slash nodePrefix, chapter split, GenConf URL, and double period", () => {
  assert.strictEqual(linkScripturesInText("D.C.. 88:118", { triggerMode: "all" }).changed, false);
  assert.strictEqual(linkScripturesInText("2024-1 John 4:19", { triggerMode: "all" }).changed, false);

  const ldsPrefix = linkScripturesInText("[[LDS1 Nephi 3:7]]", { nodePrefix: "LDS" });
  assert.strictEqual(
    ldsPrefix.text,
    "[[LDS1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
  );
  assert.strictEqual(linkScripturesInText(ldsPrefix.text, { nodePrefix: "LDS" }).changed, false);

  const splitChapter = linkScripturesInText("[[1 Nephi 3]]:7", { linkChaptersOnly: true });
  assert.strictEqual(splitChapter.changed, false);

  const genConfFollow = linkScripturesInText(
    "1 Nephi 3:7 [Elder Bednar](https://www.churchofjesuschrist.org/study/general-conference/2024/04/12nelson?lang=eng)",
    { triggerMode: "all" }
  );
  assert.strictEqual(genConfFollow.count, 1);
  assert.ok(genConfFollow.text.startsWith("[[1 Nephi 3:7]] [📖]("));
});

runTest("Product Quick Wins: New aliases, single-chapter verse shorthand, and convertGospelLibraryUrlsInText", () => {
  assert.ok(AMBIGUOUS_ALIASES.has("dt"));
  assert.ok(AMBIGUOUS_ALIASES.has("gn"));

  const aliasCases = [
    ["1st Ne 3:7", "1 Nephi 3:7"],
    ["2nd Ne 2:25", "2 Nephi 2:25"],
    ["3rd Ne 11:10", "3 Nephi 11:10"],
    ["4th Ne 1:15", "4 Nephi 1:15"],
    ["I Ne 3:7", "1 Nephi 3:7"],
    ["II Ne 2:25", "2 Nephi 2:25"],
    ["III Ne 11:10", "3 Nephi 11:10"],
    ["IV Ne 1:15", "4 Nephi 1:15"],
    ["W. of M. 1:5", "Words of Mormon 1:5"],
    ["A. of F. 4", "Articles of Faith 1:4"],
    ["D and C 88:118", "D&C 88:118"],
    ["Eze 37:16", "Ezekiel 37:16"],
    ["Deu 6:4", "Deuteronomy 6:4"],
    ["Dt 6:4", "Deuteronomy 6:4"],
    ["Gn 1:1", "Genesis 1:1"]
  ];
  for (const [raw, expectedCanonical] of aliasCases) {
    const parsed = parseReference(raw);
    assert.ok(parsed, `Expected parseReference to succeed for ${raw}`);
    assert.strictEqual(parsed.canonicalRef, expectedCanonical);
  }

  // Single-chapter verse shorthand inside [[...]]
  const enos = linkScripturesInText("Read [[Enos 4]] and [[Enos 4-5]] and [[W. of M. 5]] and [[Jude 24]].");
  assert.strictEqual(
    enos.text,
    "Read [[Enos 1:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/enos/1?lang=eng&id=p4#p4) and " +
      "[[Enos 1:4-5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/enos/1?lang=eng&id=p4-p5#p4) and " +
      "[[Words of Mormon 1:5]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/w-of-m/1?lang=eng&id=p5#p5) and " +
      "[[Jude 1:24]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/jude/1?lang=eng&id=p24#p24)."
  );
  assert.strictEqual(
    linkScripturesInText("[[Enos 1]]", { linkChaptersOnly: true }).text,
    "[[Enos 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/enos/1?lang=eng)"
  );
  assert.strictEqual(
    linkScripturesInText("[[Enos 1]]", { linkChaptersOnly: false }).text,
    "[[Enos 1:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/enos/1?lang=eng&id=p1#p1)"
  );
  assert.strictEqual(linkScripturesInText("[[Enos 200]]").changed, false);
  assert.strictEqual(linkScripturesInText("[[Enos 4, 2]]").changed, false);

  // convertGospelLibraryUrlsInText
  const urlInput = [
    "Bare: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7.",
    "App: (gospellibrary://content/scriptures/dc-testament/dc/88?id=p118#p118)",
    "Markdown: [Custom](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)",
    "Code: `https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7`",
    "Invalid: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/99?lang=eng"
  ].join("\n");

  const converted = convertGospelLibraryUrlsInText(urlInput);
  assert.strictEqual(converted.count, 2);
  assert.strictEqual(
    converted.text,
    [
      "Bare: [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).",
      "App: ([[D&C 88:118]] [📖](https://www.churchofjesuschrist.org/study/scriptures/dc-testament/dc/88?lang=eng&id=p118#p118))",
      "Markdown: [Custom](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21)",
      "Code: `https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7`",
      "Invalid: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/99?lang=eng"
    ].join("\n")
  );
  assert.strictEqual(convertGospelLibraryUrlsInText(converted.text).changed, false);

  const directConverted = convertGospelLibraryUrlsInText(
    "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7",
    { linkStyle: "direct", lang: "spa" }
  );
  assert.strictEqual(
    directConverted.text,
    "[1 Nephi 3:7](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=spa&id=p7#p7)"
  );
});

runTest("Pass-2 fixes: Psalm singular canonical, single-chapter parseReference, reformat count, unlink guard, smart clues, and <url>", () => {
  // 1. Church Style Guide canonical "Psalm"
  const psRes = linkScripturesInText("Compare [[Psalms 23:1]], [[Ps. 119:105]], and [[Psalm 1:1]].");
  assert.strictEqual(
    psRes.text,
    "Compare [[Psalm 23:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/ps/23?lang=eng&id=p1#p1), " +
      "[[Psalm 119:105]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/ps/119?lang=eng&id=p105#p105), and " +
      "[[Psalm 1:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/ps/1?lang=eng&id=p1#p1)."
  );

  // 2. Single-chapter shorthand in parseReference & isValidScriptureReference
  const enosParsed = parseReference("Enos 4");
  assert.ok(enosParsed);
  assert.strictEqual(enosParsed.canonicalRef, "Enos 1:4");
  assert.strictEqual(isValidScriptureReference("Enos 1"), true);
  assert.strictEqual(isValidScriptureReference("1 Nephi 3:7; 4:6"), true);
  assert.strictEqual(isValidScriptureReference("Random Page"), false);

  // 3. reformatScripturesInText counts only links that actually changed
  const mixedLinks =
    "Keep [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) " +
    "and update [[Alma 32:21]] [🔗](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21).";
  const reformatMixed = reformatScripturesInText(mixedLinks, { linkIcon: "📖" });
  assert.strictEqual(reformatMixed.count, 1);
  assert.strictEqual(reformatMixed.changed, true);

  const reformatNoop = reformatScripturesInText(reformatMixed.text, { linkIcon: "📖" });
  assert.strictEqual(reformatNoop.count, 0);
  assert.strictEqual(reformatNoop.changed, false);

  // 4. unlinkScripturesInText preserves custom [[My Study Topic]] [📖](gospel-url)
  const customHybrid =
    "[[My Study Topic]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and " +
    "[[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)";
  const unlinked = unlinkScripturesInText(customHybrid);
  assert.strictEqual(unlinked.count, 1);
  assert.strictEqual(
    unlinked.text,
    "[[My Study Topic]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and 1 Nephi 3:7"
  );

  // 5. blockHasUnambiguousRef recognizes Official Declaration & Articles of Faith in smart mode
  const odClue = linkScripturesInText("See Official Declaration 1 and Mark 3:15.", { triggerMode: "smart" });
  assert.strictEqual(odClue.count, 2);
  const aofClue = linkScripturesInText("See Articles of Faith 4 and Mark 3:15.", { triggerMode: "smart" });
  assert.strictEqual(aofClue.count, 2);

  // 6. Angle-bracketed URLs in convertGospelLibraryUrlsInText unwrap cleanly without leaving < or >
  const angleUrl =
    "Link: <https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7>.";
  const angleRes = convertGospelLibraryUrlsInText(angleUrl);
  assert.strictEqual(
    angleRes.text,
    "Link: [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );

  // 7. Hash-only #p7 / #p3-p5, trailing slash, and smart-paste self-labeled [url](url) links
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng#p7"),
    "1 Nephi 3:7"
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3/?lang=eng#p3-p5"),
    "1 Nephi 3:3-5"
  );
  const smartPaste =
    "Paste: [https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng#p1](https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng#p1) and " +
    "[Keep Custom](https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng#p1)";
  const smartConverted = convertGospelLibraryUrlsInText(smartPaste);
  assert.strictEqual(smartConverted.count, 1);
  assert.strictEqual(
    smartConverted.text,
    "Paste: [[Genesis 1:1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng&id=p1#p1) and " +
      "[Keep Custom](https://www.churchofjesuschrist.org/study/scriptures/ot/gen/1?lang=eng#p1)"
  );
});

runTest("Pass-3 fixes: Roman aliases, ambiguous aliases, comma backtracking, sanitization, URL hardening, prefix migration, and URL wrappers", () => {
  // 1. Roman-numeral & numbered-book abbreviated aliases
  const romanJohn = linkScripturesInText("See I Jn. 4:19, II Jn. 1:6, and III Jn. 1:4.", { triggerMode: "all" });
  assert.strictEqual(
    romanJohn.text,
    "See [[1 John 4:19]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/1-jn/4?lang=eng&id=p19#p19), " +
      "[[2 John 1:6]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/2-jn/1?lang=eng&id=p6#p6), and " +
      "[[3 John 1:4]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/3-jn/1?lang=eng&id=p4#p4)."
  );

  for (const [raw, expectedRef] of [
    ["First Jn 4:19", "1 John 4:19"],
    ["Second Jn 1:6", "2 John 1:6"],
    ["Third Jn 1:4", "3 John 1:4"],
    ["I Sam. 17:45", "1 Samuel 17:45"],
    ["II Sam. 12:1", "2 Samuel 12:1"],
    ["I Kgs. 19:12", "1 Kings 19:12"],
    ["II Kgs. 6:16", "2 Kings 6:16"],
    ["I Chr. 29:11", "1 Chronicles 29:11"],
    ["II Chr. 7:14", "2 Chronicles 7:14"],
    ["I Cor. 13:4", "1 Corinthians 13:4"],
    ["II Cor. 5:17", "2 Corinthians 5:17"],
    ["I Thes. 5:16", "1 Thessalonians 5:16"],
    ["II Thes. 3:3", "2 Thessalonians 3:3"],
    ["I Tim. 4:12", "1 Timothy 4:12"],
    ["II Tim. 1:7", "2 Timothy 1:7"],
    ["I Pet. 3:15", "1 Peter 3:15"],
    ["II Pet. 1:4", "2 Peter 1:4"]
  ]) {
    const parsed = parseReference(raw);
    assert.ok(parsed, `Expected parseReference to succeed for ${raw}`);
    assert.strictEqual(parsed.canonicalRef, expectedRef);
  }

  // 2. Ambiguous aliases: matt, philip, judges
  assert.ok(AMBIGUOUS_ALIASES.has("matt"));
  assert.ok(AMBIGUOUS_ALIASES.has("philip"));
  assert.ok(AMBIGUOUS_ALIASES.has("judges"));
  assert.strictEqual(linkScripturesInText("Meeting with Matt 5:15", { triggerMode: "smart" }).changed, false);
  assert.strictEqual(linkScripturesInText("Talk with Philip 2:5", { triggerMode: "smart" }).changed, false);
  assert.strictEqual(linkScripturesInText("There were Judges 6:12 today", { triggerMode: "smart" }).changed, false);
  assert.strictEqual(linkScripturesInText("Read Matt. 5:48.", { triggerMode: "smart" }).count, 1);

  // 3. VERSE_LIST_PATTERN multi-digit comma backtracking
  const commaChap = linkScripturesInText("See Alma 32:21, 33:1", { triggerMode: "all" });
  assert.strictEqual(
    commaChap.text,
    "See [[Alma 32:21]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/alma/32?lang=eng&id=p21#p21), 33:1"
  );
  const commaOrdinal = linkScripturesInText("See 1 Nephi 3:7, 12th verse", { triggerMode: "all" });
  assert.strictEqual(
    commaOrdinal.text,
    "See [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7), 12th verse"
  );

  // 4. Sanitization of nodePrefix and linkIcon (strips [], \r, \n)
  const sanitizedPrefixRes = linkScripturesInText("[[1 Nephi 3:7]]", {
    nodePrefix: "[[Scriptures/]]\r\n",
    linkIcon: " [🔗]\r\n "
  });
  assert.strictEqual(
    sanitizedPrefixRes.text,
    "[[Scriptures/1 Nephi 3:7]] [🔗](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
  );
  const existingSanitizedPrefix = linkScripturesInText("[[Scriptures/1 Nephi 3:7]]", {
    nodePrefix: "[[Scriptures/]]\n"
  });
  assert.strictEqual(
    existingSanitizedPrefix.text,
    "[[Scriptures/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)"
  );

  // 5. Hardened parseGospelLibraryUrl & chapter-only Articles of Faith
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7%"),
    null
  );
  const malformedUrlText = "Bad: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7%";
  assert.strictEqual(convertGospelLibraryUrlsInText(malformedUrlText).changed, false);
  assert.strictEqual(convertGospelLibraryUrlsInText(malformedUrlText).text, malformedUrlText);

  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p3-5#p3"),
    "1 Nephi 3:3-5"
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7-p7#p7"),
    "1 Nephi 3:7"
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng#p3-5"),
    "1 Nephi 3:3-5"
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng#p7-p7"),
    "1 Nephi 3:7"
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p10-p5"),
    null
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p05"),
    null
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p0-p3"),
    null
  );
  assert.strictEqual(
    parseGospelLibraryUrl("https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng"),
    "Articles of Faith 1"
  );
  const aofChapterConverted = convertGospelLibraryUrlsInText(
    "https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng"
  );
  assert.strictEqual(
    aofChapterConverted.text,
    "[[Articles of Faith 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng)"
  );

  // 6. Case-insensitive stripNodePrefix & changed/cleared non-slash nodePrefix migration/unlink
  const casePrefixUnlink = unlinkScripturesInText(
    "[[Scripture - 1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)",
    { nodePrefix: "scripture - " }
  );
  assert.strictEqual(casePrefixUnlink.text, "1 Nephi 3:7");

  const clearedPrefixVerse =
    "See [[Scripture - 1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and " +
    "[Nephi's courage](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).";
  const unlinkedClearedVerse = unlinkScripturesInText(clearedPrefixVerse, { nodePrefix: "" });
  assert.strictEqual(unlinkedClearedVerse.count, 1);
  assert.strictEqual(
    unlinkedClearedVerse.text,
    "See 1 Nephi 3:7 and [Nephi's courage](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(unlinkedClearedVerse.replacedPages, [{ rawTarget: "Scripture - 1 Nephi 3:7", newTarget: null }]);

  const migratedVerse = reformatScripturesInText(clearedPrefixVerse, { nodePrefix: "Ref/" });
  assert.strictEqual(migratedVerse.count, 1);
  assert.strictEqual(
    migratedVerse.text,
    "See [[Ref/1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7) and " +
      "[Nephi's courage](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(migratedVerse.replacedPages, [
    { rawTarget: "Scripture - 1 Nephi 3:7", newTarget: "Ref/1 Nephi 3:7" }
  ]);

  const clearedPrefixChapGran =
    "See [[Scripture - 1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7).";
  const unlinkedChapGran = unlinkScripturesInText(clearedPrefixChapGran, { nodePrefix: "" });
  assert.strictEqual(unlinkedChapGran.text, "See 1 Nephi 3:7.");
  assert.deepStrictEqual(unlinkedChapGran.replacedPages, [{ rawTarget: "Scripture - 1 Nephi 3", newTarget: null }]);

  const migratedChapGran = reformatScripturesInText(clearedPrefixChapGran, {
    nodePrefix: "",
    nodeGranularity: "chapter"
  });
  assert.strictEqual(
    migratedChapGran.text,
    "See [[1 Nephi 3]]:7 [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)."
  );
  assert.deepStrictEqual(migratedChapGran.replacedPages, [{ rawTarget: "Scripture - 1 Nephi 3", newTarget: "1 Nephi 3" }]);

  const prefixedAofChapter =
    "[[Scripture - Articles of Faith 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng)";
  const reformatPrefixedAof = reformatScripturesInText(prefixedAofChapter, { nodePrefix: "", lang: "spa" });
  assert.strictEqual(
    reformatPrefixedAof.text,
    "[[Articles of Faith 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=spa)"
  );
  assert.deepStrictEqual(reformatPrefixedAof.replacedPages, [
    { rawTarget: "Scripture - Articles of Faith 1", newTarget: "Articles of Faith 1" }
  ]);

  // 7. convertGospelLibraryUrlsInText opt-out & quote/Markdown wrappers
  const urlOptOut =
    "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7\nscripture-link:: false";
  assert.strictEqual(convertGospelLibraryUrlsInText(urlOptOut).changed, false);
  assert.strictEqual(convertGospelLibraryUrlsInText(urlOptOut).text, urlOptOut);

  const baseUrl = "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7";
  const expectedLink = `[[1 Nephi 3:7]] [📖](${baseUrl})`;
  for (const [wrapped, expected] of [
    [`"${baseUrl}"`, `"${expectedLink}"`],
    [`'${baseUrl}'`, `'${expectedLink}'`],
    [`"<${baseUrl}>"`, `"${expectedLink}"`],
    [`**${baseUrl}**`, `**${expectedLink}**`],
    [`*${baseUrl}*`, `*${expectedLink}*`],
    [`~~${baseUrl}~~`, `~~${expectedLink}~~`],
    [`_${baseUrl}_`, `_${expectedLink}_`],
    [`==${baseUrl}==`, `==${expectedLink}==`],
    [`^^${baseUrl}^^`, `^^${expectedLink}^^`],
    [`|${baseUrl}|`, `|${expectedLink}|`]
  ]) {
    const res = convertGospelLibraryUrlsInText(wrapped);
    assert.strictEqual(res.count, 1, `Expected conversion for ${wrapped}`);
    assert.strictEqual(res.text, expected, `Expected preserved wrapper for ${wrapped}`);
  }

  const hashOnlyUrl = "https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng#p7";
  for (const [wrapped, expected] of [
    [`==${hashOnlyUrl}==`, `==${expectedLink}==`],
    [`^^${hashOnlyUrl}^^`, `^^${expectedLink}^^`],
    [`|${hashOnlyUrl}|`, `|${expectedLink}|`]
  ]) {
    const res = convertGospelLibraryUrlsInText(wrapped);
    assert.strictEqual(res.count, 1, `Expected hash-only conversion for ${wrapped}`);
    assert.strictEqual(res.text, expected, `Expected preserved verse & wrapper for ${wrapped}`);
  }

  // 8. Round-2 polish regressions: direct AoF chapter reformat, UUID unlink on bad URL, and prefix boundary guard
  const directAofChapter =
    "[Articles of Faith 1](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=eng)";
  const reformatDirectAofToHybrid = reformatScripturesInText(directAofChapter, { linkStyle: "hybrid", lang: "spa" });
  assert.strictEqual(reformatDirectAofToHybrid.count, 1);
  assert.strictEqual(
    reformatDirectAofToHybrid.text,
    "[[Articles of Faith 1]] [📖](https://www.churchofjesuschrist.org/study/scriptures/pgp/a-of-f/1?lang=spa)"
  );

  const uuidBadHybrid =
    "[[11111111-2222-3333-4444-555555555555]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7%)";
  const uuidBadDirect =
    "[11111111-2222-3333-4444-555555555555](https://www.churchofjesuschrist.org/study/scriptures/bofm/introduction?lang=eng)";
  assert.strictEqual(unlinkScripturesInText(uuidBadHybrid).changed, false);
  assert.strictEqual(unlinkScripturesInText(uuidBadHybrid).text, uuidBadHybrid);
  assert.strictEqual(unlinkScripturesInText(uuidBadDirect).changed, false);
  assert.strictEqual(unlinkScripturesInText(uuidBadDirect).text, uuidBadDirect);

  const customHybridBookCollision =
    "[[Study of 2 John 1:6]] [📖](https://www.churchofjesuschrist.org/study/scriptures/nt/john/1?lang=eng&id=p6#p6) and " +
    "[[My notes on 1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)";
  assert.strictEqual(unlinkScripturesInText(customHybridBookCollision, { nodePrefix: "" }).changed, false);
  assert.strictEqual(
    reformatScripturesInText(customHybridBookCollision, { nodePrefix: "Ref/", lang: "spa" }).changed,
    false
  );

  // 9. Round-3 conflict hardening: dotted property keys (e.g. zotero.url::, book.ref::) stay protected
  const dottedPropBlock =
    "zotero.url:: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7\n" +
    "book.ref:: [[1 Ne. 3:7]]\n" +
    "Note on [[Alma 32:21]].";
  const linkedDotted = linkScripturesInText(dottedPropBlock);
  assert.strictEqual(linkedDotted.count, 1);
  assert.ok(linkedDotted.text.startsWith(
    "zotero.url:: https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7\nbook.ref:: [[1 Ne. 3:7]]\n"
  ));
  assert.strictEqual(convertGospelLibraryUrlsInText(dottedPropBlock).changed, false);
});

console.log("\nAll scripture auto-linker tests passed!");
