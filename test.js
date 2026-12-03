const assert = require("assert");
const {
  BOOKS,
  UUID_REGEX,
  buildGospelLibraryUrl,
  parseGospelLibraryUrl,
  parseReference,
  linkScripturesInText,
  unlinkScripturesInText,
  reformatScripturesInText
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
  const invalidInputs = [
    "Mark 20:15",
    "1 Nephi 99:1",
    "Official Declaration 3",
    "Articles of Faith 14",
    "AF 4",
    "Job 14:30 in time format? Wait: Job has 42 chapters, check Obadiah 2:1 instead -> Obadiah 2:1"
  ];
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

console.log("\nAll scripture auto-linker tests passed!");
