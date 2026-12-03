/**
 * LDS Gospel Library Scripture Parser & Auto-Linker for Logseq
 * Supports all 5 Standard Works (Old Testament, New Testament, Book of Mormon,
 * Doctrine and Covenants, Pearl of Great Price), common abbreviations,
 * single verses, verse ranges (e.g. 1 Nephi 3:7-8), cross-chapter ranges,
 * comma lists, semicolon continuations, Official Declarations, and Articles of Faith.
 *
 * Output format (Default - Zettelkasten Hybrid):
 *   [[1 Nephi 3:7]] [📖](https://www.churchofjesuschrist.org/study/scriptures/bofm/1-ne/3?lang=eng&id=p7#p7)
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LDSScriptureLinker = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Canonical definitions for all 88 books / declarations across the 5 Standard Works
  const BOOKS = [
    // --- BOOK OF MORMON (bofm) ---
    { canonical: "1 Nephi", volume: "bofm", slug: "1-ne", chapters: 22, aliases: ["1 Nephi", "1 Ne", "1st Nephi", "First Nephi", "I Nephi", "1Nephi", "1Ne"] },
    { canonical: "2 Nephi", volume: "bofm", slug: "2-ne", chapters: 33, aliases: ["2 Nephi", "2 Ne", "2nd Nephi", "Second Nephi", "II Nephi", "2Nephi", "2Ne"] },
    { canonical: "Jacob", volume: "bofm", slug: "jacob", chapters: 7, aliases: ["Jacob", "Jac"] },
    { canonical: "Enos", volume: "bofm", slug: "enos", chapters: 1, aliases: ["Enos"] },
    { canonical: "Jarom", volume: "bofm", slug: "jarom", chapters: 1, aliases: ["Jarom", "Jar"] },
    { canonical: "Omni", volume: "bofm", slug: "omni", chapters: 1, aliases: ["Omni"] },
    { canonical: "Words of Mormon", volume: "bofm", slug: "w-of-m", chapters: 1, aliases: ["Words of Mormon", "W of M", "WofM", "Words of Morm"] },
    { canonical: "Mosiah", volume: "bofm", slug: "mosiah", chapters: 29, aliases: ["Mosiah", "Mos"] },
    { canonical: "Alma", volume: "bofm", slug: "alma", chapters: 63, aliases: ["Alma"] },
    { canonical: "Helaman", volume: "bofm", slug: "hel", chapters: 16, aliases: ["Helaman", "Hel"] },
    { canonical: "3 Nephi", volume: "bofm", slug: "3-ne", chapters: 30, aliases: ["3 Nephi", "3 Ne", "3rd Nephi", "Third Nephi", "III Nephi", "3Nephi", "3Ne"] },
    { canonical: "4 Nephi", volume: "bofm", slug: "4-ne", chapters: 1, aliases: ["4 Nephi", "4 Ne", "4th Nephi", "Fourth Nephi", "IV Nephi", "4Nephi", "4Ne"] },
    { canonical: "Mormon", volume: "bofm", slug: "morm", chapters: 9, aliases: ["Mormon", "Morm"] },
    { canonical: "Ether", volume: "bofm", slug: "ether", chapters: 15, aliases: ["Ether", "Eth"] },
    { canonical: "Moroni", volume: "bofm", slug: "moro", chapters: 10, aliases: ["Moroni", "Moro", "Mroni"] },

    // --- DOCTRINE AND COVENANTS (dc-testament) ---
    { canonical: "D&C", volume: "dc-testament", slug: "dc", chapters: 138, aliases: ["Doctrine and Covenants", "Doctrine & Covenants", "D&C", "D. & C.", "D.&C.", "D & C", "D.C.", "DC"] },
    { canonical: "Official Declaration", volume: "dc-testament", slug: "od", chapters: 2, noVerses: true, aliases: ["Official Declaration", "OD", "O.D."] },

    // --- PEARL OF GREAT PRICE (pgp) ---
    { canonical: "Moses", volume: "pgp", slug: "moses", chapters: 8, aliases: ["Moses"] },
    { canonical: "Abraham", volume: "pgp", slug: "abr", chapters: 5, aliases: ["Abraham", "Abr"] },
    { canonical: "Joseph Smith—Matthew", volume: "pgp", slug: "js-m", chapters: 1, aliases: ["Joseph Smith—Matthew", "Joseph Smith-Matthew", "Joseph Smith Matthew", "JS—M", "JS-M", "JSM"] },
    { canonical: "Joseph Smith—History", volume: "pgp", slug: "js-h", chapters: 1, aliases: ["Joseph Smith—History", "Joseph Smith-History", "Joseph Smith History", "JS—H", "JS-H", "JSH"] },
    { canonical: "Articles of Faith", volume: "pgp", slug: "a-of-f", chapters: 1, maxArticles: 13, aliases: ["Articles of Faith", "Article of Faith", "A of F", "AofF", "AF"] },

    // --- OLD TESTAMENT (ot) ---
    { canonical: "Genesis", volume: "ot", slug: "gen", chapters: 50, aliases: ["Genesis", "Gen"] },
    { canonical: "Exodus", volume: "ot", slug: "ex", chapters: 40, aliases: ["Exodus", "Ex", "Exod"] },
    { canonical: "Leviticus", volume: "ot", slug: "lev", chapters: 27, aliases: ["Leviticus", "Lev"] },
    { canonical: "Numbers", volume: "ot", slug: "num", chapters: 36, aliases: ["Numbers", "Num"] },
    { canonical: "Deuteronomy", volume: "ot", slug: "deut", chapters: 34, aliases: ["Deuteronomy", "Deut"] },
    { canonical: "Joshua", volume: "ot", slug: "josh", chapters: 24, aliases: ["Joshua", "Josh"] },
    { canonical: "Judges", volume: "ot", slug: "judg", chapters: 21, aliases: ["Judges", "Judg"] },
    { canonical: "Ruth", volume: "ot", slug: "ruth", chapters: 4, aliases: ["Ruth"] },
    { canonical: "1 Samuel", volume: "ot", slug: "1-sam", chapters: 31, aliases: ["1 Samuel", "1 Sam", "1st Samuel", "1st Sam", "First Samuel", "I Samuel", "1Sam"] },
    { canonical: "2 Samuel", volume: "ot", slug: "2-sam", chapters: 24, aliases: ["2 Samuel", "2 Sam", "2nd Samuel", "2nd Sam", "Second Samuel", "II Samuel", "2Sam"] },
    { canonical: "1 Kings", volume: "ot", slug: "1-kgs", chapters: 22, aliases: ["1 Kings", "1 Kgs", "1st Kings", "1st Kgs", "First Kings", "I Kings", "1Kgs"] },
    { canonical: "2 Kings", volume: "ot", slug: "2-kgs", chapters: 25, aliases: ["2 Kings", "2 Kgs", "2nd Kings", "2nd Kgs", "Second Kings", "II Kings", "2Kgs"] },
    { canonical: "1 Chronicles", volume: "ot", slug: "1-chr", chapters: 29, aliases: ["1 Chronicles", "1 Chr", "1 Chron", "1st Chronicles", "1st Chr", "First Chronicles", "I Chronicles", "1Chr"] },
    { canonical: "2 Chronicles", volume: "ot", slug: "2-chr", chapters: 36, aliases: ["2 Chronicles", "2 Chr", "2 Chron", "2nd Chronicles", "2nd Chr", "Second Chronicles", "II Chronicles", "2Chr"] },
    { canonical: "Ezra", volume: "ot", slug: "ezra", chapters: 10, aliases: ["Ezra"] },
    { canonical: "Nehemiah", volume: "ot", slug: "neh", chapters: 13, aliases: ["Nehemiah", "Neh"] },
    { canonical: "Esther", volume: "ot", slug: "esth", chapters: 10, aliases: ["Esther", "Esth"] },
    { canonical: "Job", volume: "ot", slug: "job", chapters: 42, aliases: ["Job"] },
    { canonical: "Psalms", volume: "ot", slug: "ps", chapters: 150, aliases: ["Psalms", "Psalm", "Ps", "Psa"] },
    { canonical: "Proverbs", volume: "ot", slug: "prov", chapters: 31, aliases: ["Proverbs", "Prov"] },
    { canonical: "Ecclesiastes", volume: "ot", slug: "eccl", chapters: 12, aliases: ["Ecclesiastes", "Eccl", "Eccles", "Ecc"] },
    { canonical: "Song of Solomon", volume: "ot", slug: "song", chapters: 8, aliases: ["Song of Solomon", "Song of Songs", "Song of Sol", "Song"] },
    { canonical: "Isaiah", volume: "ot", slug: "isa", chapters: 66, aliases: ["Isaiah", "Isa"] },
    { canonical: "Jeremiah", volume: "ot", slug: "jer", chapters: 52, aliases: ["Jeremiah", "Jer"] },
    { canonical: "Lamentations", volume: "ot", slug: "lam", chapters: 5, aliases: ["Lamentations", "Lam"] },
    { canonical: "Ezekiel", volume: "ot", slug: "ezek", chapters: 48, aliases: ["Ezekiel", "Ezek"] },
    { canonical: "Daniel", volume: "ot", slug: "dan", chapters: 12, aliases: ["Daniel", "Dan"] },
    { canonical: "Hosea", volume: "ot", slug: "hosea", chapters: 14, aliases: ["Hosea", "Hos"] },
    { canonical: "Joel", volume: "ot", slug: "joel", chapters: 3, aliases: ["Joel"] },
    { canonical: "Amos", volume: "ot", slug: "amos", chapters: 9, aliases: ["Amos"] },
    { canonical: "Obadiah", volume: "ot", slug: "obad", chapters: 1, aliases: ["Obadiah", "Obad"] },
    { canonical: "Jonah", volume: "ot", slug: "jonah", chapters: 4, aliases: ["Jonah", "Jon"] },
    { canonical: "Micah", volume: "ot", slug: "micah", chapters: 7, aliases: ["Micah", "Mic"] },
    { canonical: "Nahum", volume: "ot", slug: "nahum", chapters: 3, aliases: ["Nahum", "Nah"] },
    { canonical: "Habakkuk", volume: "ot", slug: "hab", chapters: 3, aliases: ["Habakkuk", "Hab"] },
    { canonical: "Zephaniah", volume: "ot", slug: "zeph", chapters: 3, aliases: ["Zephaniah", "Zeph"] },
    { canonical: "Haggai", volume: "ot", slug: "hag", chapters: 2, aliases: ["Haggai", "Hag"] },
    { canonical: "Zechariah", volume: "ot", slug: "zech", chapters: 14, aliases: ["Zechariah", "Zech"] },
    { canonical: "Malachi", volume: "ot", slug: "mal", chapters: 4, aliases: ["Malachi", "Mal"] },

    // --- NEW TESTAMENT (nt) ---
    { canonical: "Matthew", volume: "nt", slug: "matt", chapters: 28, aliases: ["Matthew", "Matt", "Mat", "Mt"] },
    { canonical: "Mark", volume: "nt", slug: "mark", chapters: 16, aliases: ["Mark", "Mk"] },
    { canonical: "Luke", volume: "nt", slug: "luke", chapters: 24, aliases: ["Luke", "Lk"] },
    { canonical: "John", volume: "nt", slug: "john", chapters: 21, aliases: ["John", "Jn"] },
    { canonical: "Acts", volume: "nt", slug: "acts", chapters: 28, aliases: ["Acts"] },
    { canonical: "Romans", volume: "nt", slug: "rom", chapters: 16, aliases: ["Romans", "Rom"] },
    { canonical: "1 Corinthians", volume: "nt", slug: "1-cor", chapters: 16, aliases: ["1 Corinthians", "1 Cor", "1st Corinthians", "1st Cor", "First Corinthians", "I Corinthians", "1Cor"] },
    { canonical: "2 Corinthians", volume: "nt", slug: "2-cor", chapters: 13, aliases: ["2 Corinthians", "2 Cor", "2nd Corinthians", "2nd Cor", "Second Corinthians", "II Corinthians", "2Cor"] },
    { canonical: "Galatians", volume: "nt", slug: "gal", chapters: 6, aliases: ["Galatians", "Gal"] },
    { canonical: "Ephesians", volume: "nt", slug: "eph", chapters: 6, aliases: ["Ephesians", "Eph"] },
    { canonical: "Philippians", volume: "nt", slug: "philip", chapters: 4, aliases: ["Philippians", "Philip", "Phil", "Php"] },
    { canonical: "Colossians", volume: "nt", slug: "col", chapters: 4, aliases: ["Colossians", "Col"] },
    { canonical: "1 Thessalonians", volume: "nt", slug: "1-thes", chapters: 5, aliases: ["1 Thessalonians", "1 Thes", "1 Thess", "1st Thessalonians", "1st Thes", "First Thessalonians", "I Thessalonians", "1Thes"] },
    { canonical: "2 Thessalonians", volume: "nt", slug: "2-thes", chapters: 3, aliases: ["2 Thessalonians", "2 Thes", "2 Thess", "2nd Thessalonians", "2nd Thes", "Second Thessalonians", "II Thessalonians", "2Thes"] },
    { canonical: "1 Timothy", volume: "nt", slug: "1-tim", chapters: 6, aliases: ["1 Timothy", "1 Tim", "1st Timothy", "1st Tim", "First Timothy", "I Timothy", "1Tim"] },
    { canonical: "2 Timothy", volume: "nt", slug: "2-tim", chapters: 4, aliases: ["2 Timothy", "2 Tim", "2nd Timothy", "2nd Tim", "Second Timothy", "II Timothy", "2Tim"] },
    { canonical: "Titus", volume: "nt", slug: "titus", chapters: 3, aliases: ["Titus", "Tit"] },
    { canonical: "Philemon", volume: "nt", slug: "philem", chapters: 1, aliases: ["Philemon", "Philem", "Phlm", "Phm"] },
    { canonical: "Hebrews", volume: "nt", slug: "heb", chapters: 13, aliases: ["Hebrews", "Heb"] },
    { canonical: "James", volume: "nt", slug: "james", chapters: 5, aliases: ["James", "Jas"] },
    { canonical: "1 Peter", volume: "nt", slug: "1-pet", chapters: 5, aliases: ["1 Peter", "1 Pet", "1st Peter", "1st Pet", "First Peter", "I Peter", "1Pet"] },
    { canonical: "2 Peter", volume: "nt", slug: "2-pet", chapters: 3, aliases: ["2 Peter", "2 Pet", "2nd Peter", "2nd Pet", "Second Peter", "II Peter", "2Pet"] },
    { canonical: "1 John", volume: "nt", slug: "1-jn", chapters: 5, aliases: ["1 John", "1 Jn", "1st John", "1st Jn", "First John", "I John", "1Jn"] },
    { canonical: "2 John", volume: "nt", slug: "2-jn", chapters: 1, aliases: ["2 John", "2 Jn", "2nd John", "2nd Jn", "Second John", "II John", "2Jn"] },
    { canonical: "3 John", volume: "nt", slug: "3-jn", chapters: 1, aliases: ["3 John", "3 Jn", "3rd John", "3rd Jn", "Third John", "III John", "3Jn"] },
    { canonical: "Jude", volume: "nt", slug: "jude", chapters: 1, aliases: ["Jude"] },
    { canonical: "Revelation", volume: "nt", slug: "rev", chapters: 22, aliases: ["Revelation", "Rev", "Revelations"] }
  ];

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // Ordinary words, first names, and short abbreviations that require a second clue in "smart" mode
  const AMBIGUOUS_ALIASES = new Set([
    "mark", "john", "james", "luke", "ruth", "daniel", "amos", "joel", "jude", "titus",
    "moses", "jacob", "esther", "job", "acts", "numbers", "song", "ex", "dan", "jon",
    "mic", "mal", "mat", "mt", "mk", "lk", "jn", "rom", "gal", "col", "tit", "rev",
    "gen", "num", "esth", "prov", "lam", "hos", "hab", "hag", "af", "od", "eth",
    "hel", "mos", "jac", "jar", "abr", "php", "phil", "heb", "jas", "nah", "zeph",
    "zech", "obad", "ps", "psa", "ecc", "eccl", "isa", "jer", "ezek", "neh", "josh",
    "judg", "lev", "deut", "exod", "eph", "morm", "moro", "dc"
  ]);

  // Time words immediately after chapter:verse indicate clock time / duration rather than scripture
  const TIME_FOLLOW_REGEX =
    /^\s*(?:a\.?\s*m\.?|p\.?\s*m\.?|o['’]clock|hrs?|hours?|mins?|minutes?|secs?|seconds?)(?![\w])/i;

  const BLOCK_OPT_OUT_REGEX = /^[ \t]*scripture-link::[ \t]*false\b/im;

  // Ultra-short aliases skipped for bare chapter-only matching to prevent false positives (e.g. "Ex 2", "AF 4")
  const AMBIGUOUS_CHAPTER_ONLY_ALIASES = new Set(["ex", "af", "mk", "lk", "jn", "mt"]);

  // Normalize alias for lookup (lowercase, remove periods, normalize dashes and whitespace)
  function normalizeBookKey(str) {
    return str
      .toLowerCase()
      .replace(/\./g, "")
      .replace(/[—–-]/g, "-")
      .replace(/\s+/g, " ")
      .trim();
  }

  const ALIAS_MAP = new Map();
  const VOLUME_SLUG_MAP = new Map();
  const ALL_ALIASES_REGEX_PARTS = [];

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Sort aliases longest-first so "1 Nephi" or "1 John" matches before "John"
  const rawAliases = [];
  for (const book of BOOKS) {
    VOLUME_SLUG_MAP.set(`${book.volume}/${book.slug}`, book);
    for (const alias of book.aliases) {
      ALIAS_MAP.set(normalizeBookKey(alias), book);
      rawAliases.push(alias);
    }
  }
  rawAliases.sort((a, b) => b.length - a.length);

  for (const alias of rawAliases) {
    // Allow optional period after abbreviations and flexible whitespace/dashes
    const pattern = escapeRegex(alias)
      .replace(/\s+/g, "\\s+")
      .replace(/[-—–]/g, "[\\-—–]");
    ALL_ALIASES_REGEX_PARTS.push(pattern + "\\.?");
  }

  const BOOK_PATTERN = ALL_ALIASES_REGEX_PARTS.join("|");
  // Prevent comma verse lists (e.g. "Mos. 2:17, 1 Nephi 3:7" or "Mos. 2:17, 1st Cor. 13:4")
  // from greedily consuming the leading digit of a numbered book or chapter:verse ref.
  const NUMBERED_BOOK_LOOKAHEAD =
    "(?![a-zA-Z]|\\s*:|\\s+(?:Nephi|Ne|Samuel|Sam|Kings|Kgs|Chronicles|Chron|Chr|Corinthians|Cor|Thessalonians|Thess|Thes|Timothy|Tim|Peter|Pet|John|Jn)\\b)";
  const VERSE_LIST_PATTERN =
    `\\d+(?:\\s*[\\-—–]\\s*\\d+)?(?:\\s*,\\s*\\d+${NUMBERED_BOOK_LOOKAHEAD}(?:\\s*[\\-—–]\\s*\\d+${NUMBERED_BOOK_LOOKAHEAD})?)*`;

  /**
   * Builds the Gospel Library URL for a given book, chapter, and verse spec.
   * Keeps `#pX` directly in the URL when a verse is present so Gospel Library
   * snaps and highlights directly to the target verse.
   */
  function buildGospelLibraryUrl(book, chapter, verseSpec, lang = "eng", useAppProtocol = false) {
    const cleanLang = (lang || "eng").trim() || "eng";
    const base = useAppProtocol
      ? `gospellibrary://content/scriptures/${book.volume}/${book.slug}/${chapter}`
      : `https://www.churchofjesuschrist.org/study/scriptures/${book.volume}/${book.slug}/${chapter}`;

    if (!verseSpec) {
      return useAppProtocol ? base : `${base}?lang=${cleanLang}`;
    }

    // Clean up verse spec: normalize en-dash/em-dash to hyphen, strip spaces
    const normalizedVerses = verseSpec
      .replace(/[—–]/g, "-")
      .replace(/\s+/g, "");

    const firstVerseMatch = normalizedVerses.match(/^(\d+)/);
    if (!firstVerseMatch) {
      return useAppProtocol ? base : `${base}?lang=${cleanLang}`;
    }
    const firstVerse = firstVerseMatch[1];

    // Convert "3-5,7" -> "p3-p5,p7"
    const idParam = normalizedVerses
      .split(",")
      .filter(Boolean)
      .map((part) => {
        if (part.includes("-")) {
          const [start, end] = part.split("-");
          return `p${start}-p${end}`;
        }
        return `p${part}`;
      })
      .join(",");

    const queryPrefix = useAppProtocol ? `?id=${idParam}` : `?lang=${cleanLang}&id=${idParam}`;
    return `${base}${queryPrefix}#p${firstVerse}`;
  }

  /**
   * Normalizes verse text for canonical Logseq node titles (e.g. "3–5" -> "3-5")
   */
  function normalizeVerseDisplay(verseSpec) {
    return verseSpec
      .replace(/[—–]/g, "-")
      .replace(/\s*-\s*/g, "-")
      .replace(/\s*,\s*/g, ", ")
      .trim();
  }

  function isValidChapter(book, chapterNum) {
    return Number.isInteger(chapterNum) && chapterNum >= 1 && chapterNum <= book.chapters;
  }

  /**
   * Rejects leading-zero numbers (e.g. "05", "00" as in "3:05" or "3:00")
   * and reversed numeric ranges (e.g. "10-5").
   */
  function hasInvalidNumberFormat(str) {
    if (!str) return false;
    const nums = str.match(/\d+/g);
    if (!nums || nums.length === 0) return true;
    for (const n of nums) {
      if (n.length > 1 && n.startsWith("0")) return true;
      if (Number(n) === 0) return true;
    }
    const rangeRegex = /(\d+)\s*[-—–]\s*(\d+)/g;
    let m;
    while ((m = rangeRegex.exec(str)) !== null) {
      if (Number(m[2]) < Number(m[1])) return true;
    }
    return false;
  }

  /**
   * Reconstructs a canonical scripture reference from a Gospel Library URL.
   * Used when unlinking/reformatting Logseq DB UUID wikilinks whose label is a UUID.
   */
  function parseGospelLibraryUrl(url) {
    if (!url || typeof url !== "string") return null;
    const match = url.match(
      /(?:https?:\/\/(?:www\.)?churchofjesuschrist\.org\/study\/scriptures|gospellibrary:\/\/content\/scriptures)\/([^/?#]+)\/([^/?#]+)\/(\d+)(?:\?([^#]*))?(?:#.*)?$/i
    );
    if (!match) return null;

    const book = VOLUME_SLUG_MAP.get(`${match[1].toLowerCase()}/${match[2].toLowerCase()}`);
    if (!book) return null;

    const chapter = match[3];
    const query = match[4] || "";
    const idMatch = query.match(/(?:^|&)id=([^&]+)/i);
    if (!idMatch || book.noVerses) {
      return `${book.canonical} ${chapter}`;
    }

    const rawId = decodeURIComponent(idMatch[1]);
    const verses = rawId
      .split(",")
      .map((part) => {
        const rangeMatch = part.trim().match(/^p(\d+)-p(\d+)$/i);
        if (rangeMatch) return `${rangeMatch[1]}-${rangeMatch[2]}`;
        const singleMatch = part.trim().match(/^p(\d+)$/i);
        if (singleMatch) return singleMatch[1];
        return null;
      })
      .filter(Boolean)
      .join(", ");

    if (!verses) return `${book.canonical} ${chapter}`;
    return `${book.canonical} ${chapter}:${verses}`;
  }

  function areAllArticleNumbersValid(verseSpec, maxArticles) {
    if (hasInvalidNumberFormat(verseSpec)) return false;
    const nums = verseSpec.match(/\d+/g);
    if (!nums || nums.length === 0) return false;
    return nums.every((n) => {
      const val = Number(n);
      return val >= 1 && val <= maxArticles;
    });
  }

  /**
   * Formats a validated scripture reference into Hybrid or Direct Markdown.
   */
  function formatSingleReference(book, chapter, verseSpec, endChapter, endVerse, hadOpenBrackets, options = {}) {
    const icon = options.icon || "📖";
    const linkStyle = options.linkStyle || "hybrid";
    const lang = options.lang || "eng";
    const useAppProtocol = Boolean(options.useAppProtocol);
    const nodePrefix = typeof options.nodePrefix === "string" ? options.nodePrefix : "";
    const nodeGranularity = options.nodeGranularity === "chapter" ? "chapter" : "verse";
    const triggerMode = options.triggerMode || "brackets";

    const normalizedVerses = verseSpec ? normalizeVerseDisplay(verseSpec) : null;
    const isCrossChapter = Boolean(endChapter && endVerse);

    let canonicalRef;
    if (isCrossChapter) {
      canonicalRef = `${book.canonical} ${chapter}:${normalizedVerses}-${endChapter}:${endVerse}`;
    } else if (normalizedVerses) {
      canonicalRef = `${book.canonical} ${chapter}:${normalizedVerses}`;
    } else {
      canonicalRef = `${book.canonical} ${chapter}`;
    }

    const url = buildGospelLibraryUrl(book, chapter, normalizedVerses, lang, useAppProtocol);

    const useDirect = linkStyle === "direct" && (!hadOpenBrackets || triggerMode === "brackets");
    if (useDirect) {
      return {
        canonicalRef,
        targetPage: null,
        url,
        markdown: `[${canonicalRef}](${url})`
      };
    }

    if (nodeGranularity === "chapter" && normalizedVerses) {
      const targetPage = `${nodePrefix}${book.canonical} ${chapter}`;
      const verseSuffix = isCrossChapter
        ? `:${normalizedVerses}-${endChapter}:${endVerse}`
        : `:${normalizedVerses}`;
      return {
        canonicalRef,
        targetPage,
        url,
        markdown: `[[${targetPage}]]${verseSuffix} [${icon}](${url})`
      };
    }

    const targetPage = `${nodePrefix}${canonicalRef}`;
    return {
      canonicalRef,
      targetPage,
      url,
      markdown: `[[${targetPage}]] [${icon}](${url})`
    };
  }

  /**
   * Collects character intervals [start, end] that should never be modified:
   * fenced code blocks, inline code, Logseq macros/queries, property lines,
   * HTML tags, hashtag wikilinks, and (when linking) existing Markdown links/URLs.
   */
  function getProtectedRanges(text, includeLinks = true) {
    const ranges = [];
    const patterns = [
      /```[\s\S]*?```/g,
      /~~~[\s\S]*?~~~/g,
      /`[^`\n]+`/g,
      /\{\{[\s\S]*?\}\}/g,
      /^[ \t]*[A-Za-z0-9_-]+::.*$/gm,
      /<[^>]+>/g,
      /#\[\[[^\]]+\]\]/g
    ];
    if (includeLinks) {
      patterns.push(/\[[^\]]*\]\([^)]+\)/g);
      patterns.push(/(?:https?:\/\/|gospellibrary:\/\/)[^\s)<>]+/gi);
    }

    for (const pat of patterns) {
      pat.lastIndex = 0;
      let m;
      while ((m = pat.exec(text)) !== null) {
        ranges.push([m.index, m.index + m[0].length]);
      }
    }
    return ranges;
  }

  function isInsideRanges(start, end, ranges) {
    for (let i = 0; i < ranges.length; i++) {
      const [rStart, rEnd] = ranges[i];
      if (start < rEnd && end > rStart) {
        return true;
      }
    }
    return false;
  }

  /**
   * Parses a single scripture reference string (e.g. "1 Ne. 3:7-8", "Alma 32:21-33:1",
   * "Official Declaration 1", or "Articles of Faith 4") and returns structured metadata.
   */
  const SINGLE_REF_REGEX = new RegExp(
    `^\\s*(?:\\[\\[)?(${BOOK_PATTERN})\\s+(\\d+)(?::(${VERSE_LIST_PATTERN})(?:\\s*[\\-—–]\\s*(\\d+):(\\d+))?|((?:\\s*[\\-—–]\\s*\\d+|\\s*,\\s*\\d+)*))?(?:\\]\\])?\\s*$`,
    "i"
  );

  function parseReference(text, options = {}) {
    if (!text || typeof text !== "string") return null;
    const match = text.match(SINGLE_REF_REGEX);
    if (!match) return null;

    const rawBook = match[1];
    let chapter = match[2];
    let rawVerses = match[3] || null;
    const endChapter = match[4] || null;
    const endVerse = match[5] || null;
    const trailingChapterSpec = match[6] ? match[6].trim() : "";

    const book = ALIAS_MAP.get(normalizeBookKey(rawBook));
    if (!book) return null;

    if (trailingChapterSpec) {
      if (book.maxArticles) {
        const combined = `${chapter}${trailingChapterSpec}`;
        if (!areAllArticleNumbersValid(combined, book.maxArticles)) return null;
        chapter = "1";
        rawVerses = combined;
      } else {
        return null;
      }
    } else if (!rawVerses && book.maxArticles) {
      const artNum = Number(chapter);
      if (artNum < 1 || artNum > book.maxArticles) return null;
      chapter = "1";
      rawVerses = String(artNum);
    }

    const chapterNum = Number(chapter);
    if (!isValidChapter(book, chapterNum)) return null;

    if (endChapter) {
      const endChapterNum = Number(endChapter);
      if (!isValidChapter(book, endChapterNum) || endChapterNum <= chapterNum) return null;
    }

    if (book.noVerses && rawVerses) return null;

    const formatted = formatSingleReference(
      book,
      chapter,
      rawVerses,
      endChapter,
      endVerse,
      false,
      options
    );
    const hybridFormatted = formatSingleReference(
      book,
      chapter,
      rawVerses,
      endChapter,
      endVerse,
      false,
      { ...options, linkStyle: "hybrid" }
    );
    const directFormatted = formatSingleReference(
      book,
      chapter,
      rawVerses,
      endChapter,
      endVerse,
      false,
      { ...options, linkStyle: "direct" }
    );

    return {
      book,
      chapter,
      verses: rawVerses ? normalizeVerseDisplay(rawVerses) : null,
      endChapter,
      endVerse,
      canonicalRef: formatted.canonicalRef,
      url: formatted.url,
      hybridMarkdown: hybridFormatted.markdown,
      directMarkdown: directFormatted.markdown,
      formattedMarkdown: formatted.markdown
    };
  }

  /**
   * Combined inline scanner matching (in precedence order):
   *   1. Cross-chapter ranges:           Alma 32:21-33:1
   *   2. Verse refs + ; continuations:   1 Nephi 3:7; 4:6; 5:1-2
   *   3. Bare chapter / OD / AoF refs:   Official Declaration 1, Articles of Faith 4, Alma 32
   */
  const CONTINUATION_PATTERN = `(?:\\s*;\\s*\\d+:${VERSE_LIST_PATTERN})+`;

  function buildInlineScriptureRegex(nodePrefix) {
    const prefixPart = nodePrefix ? `(${escapeRegex(nodePrefix)})?` : "((?!))?";
    return new RegExp(
      `(\\[\\[\\s*)?${prefixPart}\\b(${BOOK_PATTERN})\\s+(?:` +
        `(\\d+):(\\d+)\\s*[\\-—–]\\s*(\\d+):(\\d+)` +
        `|(\\d+):(${VERSE_LIST_PATTERN})(${CONTINUATION_PATTERN})?` +
        `|(${VERSE_LIST_PATTERN})(?!\\s*[:.]\\d)` +
      `)(\\s*\\]\\])?`,
      "gi"
    );
  }

  const DEFAULT_INLINE_SCRIPTURE_REGEX = buildInlineScriptureRegex("");

  const EXISTING_GOSPEL_LINK_REGEX =
    /(?:churchofjesuschrist\.org\/study\/scriptures|gospellibrary:\/\/content\/scriptures)/i;

  function blockHasUnambiguousRef(text, protectedRanges, inlineRegex) {
    if (EXISTING_GOSPEL_LINK_REGEX.test(text)) {
      return true;
    }
    inlineRegex.lastIndex = 0;
    let m;
    while ((m = inlineRegex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (isInsideRanges(start, end, protectedRanges)) continue;
      const rawBook = m[3];
      const bookKey = normalizeBookKey(rawBook);
      const book = ALIAS_MAP.get(bookKey);
      if (!book || AMBIGUOUS_ALIASES.has(bookKey)) continue;

      const crossChap1 = m[4];
      const stdChap = m[8];
      const after = text.slice(end);
      if (!m[1] && (/^[\w:]/.test(after) || TIME_FOLLOW_REGEX.test(after))) continue;

      if (crossChap1 !== undefined && !book.noVerses) {
        const c1 = Number(crossChap1);
        const c2 = Number(m[6]);
        if (
          !hasInvalidNumberFormat(crossChap1) &&
          !hasInvalidNumberFormat(m[5]) &&
          !hasInvalidNumberFormat(m[6]) &&
          !hasInvalidNumberFormat(m[7]) &&
          isValidChapter(book, c1) &&
          isValidChapter(book, c2) &&
          c2 > c1
        ) {
          return true;
        }
      } else if (stdChap !== undefined && !book.noVerses) {
        const cNum = Number(stdChap);
        if (
          !hasInvalidNumberFormat(stdChap) &&
          !hasInvalidNumberFormat(m[9]) &&
          isValidChapter(book, cNum)
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function linkScripturesInText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    if (BLOCK_OPT_OUT_REGEX.test(text)) {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    const triggerMode = options.triggerMode || "brackets";
    const nodePrefix = typeof options.nodePrefix === "string" ? options.nodePrefix : "";
    const inlineRegex = nodePrefix ? buildInlineScriptureRegex(nodePrefix) : DEFAULT_INLINE_SCRIPTURE_REGEX;
    const protectedRanges = getProtectedRanges(text, true);
    const hasUnambiguousInBlock =
      triggerMode === "smart" ? blockHasUnambiguousRef(text, protectedRanges, inlineRegex) : false;

    let count = 0;
    const replacedPages = [];

    function recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted) {
      if (!openBrackets || !closeBrackets) return;
      const rawTarget = fullMatch.slice(openBrackets.length, fullMatch.length - closeBrackets.length).trim();
      const newTarget = formatted.targetPage || null;
      if (rawTarget && (!newTarget || rawTarget.toLowerCase() !== newTarget.toLowerCase())) {
        replacedPages.push({ rawTarget, newTarget });
      }
    }

    function passesSmartCheck(bookKey, rawBook, hasRangeOrList, hadOpenBrackets) {
      if (triggerMode !== "smart" || hadOpenBrackets) return true;
      if (!AMBIGUOUS_ALIASES.has(bookKey)) return true;
      const hasPeriod = /\.$/.test(rawBook.trim());
      return hasPeriod || hasRangeOrList || hasUnambiguousInBlock;
    }

    inlineRegex.lastIndex = 0;
    const updated = text.replace(
      inlineRegex,
      function (
        fullMatch,
        openBrackets,
        matchedPrefix,
        rawBook,
        crossChap1,
        crossVerse1,
        crossChap2,
        crossVerse2,
        stdChap,
        stdVerses,
        continuations,
        bareSpec,
        closeBrackets,
        offset,
        fullString
      ) {
        const matchEnd = offset + fullMatch.length;

        // 1. Skip protected regions (code blocks, inline code, macros, properties, URLs, markdown links)
        if (isInsideRanges(offset, matchEnd, protectedRanges)) {
          return fullMatch;
        }

        // Reject imbalanced brackets like `[[1 Nephi 3:7` without `]]`
        if (Boolean(openBrackets) !== Boolean(closeBrackets)) {
          return fullMatch;
        }

        // Prefix inside regex is only valid when wrapped in [[...]]
        if (matchedPrefix && !openBrackets) {
          return fullMatch;
        }

        const hadOpenBrackets = Boolean(openBrackets);

        // In "brackets" mode, only [[...]]-wrapped references are triggered
        if (triggerMode === "brackets" && !hadOpenBrackets) {
          return fullMatch;
        }

        const before = fullString.slice(0, offset);
        const after = fullString.slice(matchEnd);

        // 2. Skip if already followed by a Gospel Library link (supports both verse and chapter granularity)
        if (
          /^(?::[\d,\s\-—–:]+)?\s*\[[^\]]*\]\((?:https?:\/\/(?:www\.)?churchofjesuschrist\.org|gospellibrary:\/\/)/i.test(
            after
          )
        ) {
          return fullMatch;
        }

        // 3. Do not mutate inside a broader wiki-link (e.g. `[[Study of 1 Nephi 3:7]]` or `[[Scriptures/1 Nephi 3:7]]`)
        const isInsideBroaderWikiLink =
          (/\[\[[^\]]*$/.test(before) && !hadOpenBrackets) ||
          (!closeBrackets && /^[^\[]*\]\]/.test(after));
        if (isInsideBroaderWikiLink) {
          return fullMatch;
        }

        // Layer 1: Reject trailing word/colon characters (e.g., "Job 5:30pm", "1:23:45") and time words
        if (!hadOpenBrackets && (/^[\w:]/.test(after) || TIME_FOLLOW_REGEX.test(after))) {
          return fullMatch;
        }

        const bookKey = normalizeBookKey(rawBook);
        const book = ALIAS_MAP.get(bookKey);
        if (!book) return fullMatch;

        // Case A: Cross-chapter range (e.g. Alma 32:21-33:1)
        if (crossChap1 !== undefined) {
          if (
            hasInvalidNumberFormat(crossChap1) ||
            hasInvalidNumberFormat(crossVerse1) ||
            hasInvalidNumberFormat(crossChap2) ||
            hasInvalidNumberFormat(crossVerse2)
          ) {
            return fullMatch;
          }
          const c1 = Number(crossChap1);
          const c2 = Number(crossChap2);
          if (!isValidChapter(book, c1) || !isValidChapter(book, c2) || c2 <= c1) {
            return fullMatch;
          }
          if (book.noVerses) return fullMatch;
          if (!passesSmartCheck(bookKey, rawBook, true, hadOpenBrackets)) {
            return fullMatch;
          }
          const formatted = formatSingleReference(
            book,
            crossChap1,
            crossVerse1,
            crossChap2,
            crossVerse2,
            hadOpenBrackets,
            options
          );
          recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
          count++;
          return formatted.markdown;
        }

        // Case B: Standard chapter:verses (+ optional semicolon continuations)
        if (stdChap !== undefined) {
          if (hasInvalidNumberFormat(stdChap) || hasInvalidNumberFormat(stdVerses)) {
            return fullMatch;
          }
          const cNum = Number(stdChap);
          if (!isValidChapter(book, cNum) || book.noVerses) {
            return fullMatch;
          }
          const hasRangeOrList = /[-—–,]/.test(stdVerses);
          if (!passesSmartCheck(bookKey, rawBook, hasRangeOrList, hadOpenBrackets)) {
            return fullMatch;
          }

          const primaryFormatted = formatSingleReference(
            book,
            stdChap,
            stdVerses,
            null,
            null,
            hadOpenBrackets,
            options
          );
          recordBracketReplacement(openBrackets, closeBrackets, fullMatch, primaryFormatted);
          count++;

          if (continuations && !hadOpenBrackets) {
            const parts = continuations.split(";").slice(1);
            let out = primaryFormatted.markdown;
            for (const part of parts) {
              const trimmed = part.trim();
              const m = trimmed.match(new RegExp(`^(\\d+):(${VERSE_LIST_PATTERN})$`));
              if (
                m &&
                !hasInvalidNumberFormat(m[1]) &&
                !hasInvalidNumberFormat(m[2]) &&
                isValidChapter(book, Number(m[1]))
              ) {
                count++;
                out += `; ${formatSingleReference(book, m[1], m[2], null, null, false, options).markdown}`;
              } else {
                out += `; ${trimmed}`;
              }
            }
            return out;
          }

          return primaryFormatted.markdown;
        }

        // Case C: Bare reference without `:` (Official Declaration, Articles of Faith, or chapter-only)
        if (bareSpec !== undefined) {
          if (hasInvalidNumberFormat(bareSpec)) {
            return fullMatch;
          }
          const cleanBare = normalizeVerseDisplay(bareSpec);

          if (book.noVerses) {
            if (!/^\d+$/.test(cleanBare) || !isValidChapter(book, Number(cleanBare))) {
              return fullMatch;
            }
            if (!passesSmartCheck(bookKey, rawBook, false, hadOpenBrackets)) {
              return fullMatch;
            }
            const formatted = formatSingleReference(book, cleanBare, null, null, null, hadOpenBrackets, options);
            recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
            count++;
            return formatted.markdown;
          }

          if (book.maxArticles) {
            if (bookKey === "af" && !hadOpenBrackets) return fullMatch;
            if (!areAllArticleNumbersValid(cleanBare, book.maxArticles)) return fullMatch;
            if (!passesSmartCheck(bookKey, rawBook, /[-—–,]/.test(cleanBare), hadOpenBrackets)) {
              return fullMatch;
            }
            const formatted = formatSingleReference(book, "1", cleanBare, null, null, hadOpenBrackets, options);
            recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
            count++;
            return formatted.markdown;
          }

          if (options.linkChaptersOnly) {
            if (AMBIGUOUS_CHAPTER_ONLY_ALIASES.has(bookKey) && !hadOpenBrackets) {
              return fullMatch;
            }
            if (!/^\d+$/.test(cleanBare) || !isValidChapter(book, Number(cleanBare))) {
              return fullMatch;
            }
            if (!passesSmartCheck(bookKey, rawBook, false, hadOpenBrackets)) {
              return fullMatch;
            }
            const formatted = formatSingleReference(book, cleanBare, null, null, null, hadOpenBrackets, options);
            recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
            count++;
            return formatted.markdown;
          }
        }

        return fullMatch;
      }
    );

    return {
      text: updated,
      changed: count > 0 && updated !== text,
      count,
      replacedPages
    };
  }

  const GOSPEL_URL_PATTERN =
    "(?:https?:\\/\\/(?:www\\.)?churchofjesuschrist\\.org\\/study\\/scriptures\\/[^)\\s]+|gospellibrary:\\/\\/content\\/scriptures\\/[^)\\s]+)";

  const UNLINK_REGEX = new RegExp(
    `\\[\\[([^\\]]+)\\]\\]:(${VERSE_LIST_PATTERN}(?:\\s*[\\-—–]\\s*\\d+:\\d+)?)\\s*\\[[^\\]]*\\]\\((${GOSPEL_URL_PATTERN})\\)` +
      `|\\[\\[([^\\]]+)\\]\\]\\s*\\[[^\\]]*\\]\\((${GOSPEL_URL_PATTERN})\\)` +
      `|\\[([^\\]]+)\\]\\((${GOSPEL_URL_PATTERN})\\)`,
    "gi"
  );

  /**
   * Strips Gospel Library links (both hybrid `[[Ref]] [📖](url)` and direct `[Ref](url)`)
   * back to plain canonical scripture text, preserving protected code/macro/property regions.
   * Falls back to parsing the Gospel Library URL when Logseq DB stores the wikilink as a UUID.
   */
  function unlinkScripturesInText(text) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    const protectedRanges = getProtectedRanges(text, false);
    let count = 0;
    const replacedPages = [];

    UNLINK_REGEX.lastIndex = 0;
    const updated = text.replace(
      UNLINK_REGEX,
      function (
        fullMatch,
        chapGranTarget,
        chapGranVerses,
        chapGranUrl,
        hybridTarget,
        hybridUrl,
        directLabel,
        directUrl,
        offset
      ) {
        if (isInsideRanges(offset, offset + fullMatch.length, protectedRanges)) {
          return fullMatch;
        }
        count++;
        if (chapGranTarget !== undefined) {
          const cleanTarget = chapGranTarget.trim();
          replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
          const leaf = cleanTarget.split("/").pop().trim();
          if (UUID_REGEX.test(leaf)) {
            const parsedFromUrl = parseGospelLibraryUrl(chapGranUrl);
            if (parsedFromUrl) {
              return parsedFromUrl.replace(/:\d+(?:[-—–,]\s*\d+)*$/, `:${chapGranVerses}`);
            }
          }
          return `${leaf}:${chapGranVerses}`;
        }
        if (hybridTarget !== undefined) {
          const cleanTarget = hybridTarget.trim();
          replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
          const leaf = cleanTarget.split("/").pop().trim();
          if (UUID_REGEX.test(leaf)) {
            return parseGospelLibraryUrl(hybridUrl) || leaf;
          }
          return leaf;
        }
        if (UUID_REGEX.test(directLabel.trim())) {
          return parseGospelLibraryUrl(directUrl) || directLabel;
        }
        return directLabel;
      }
    );

    return {
      text: updated,
      changed: count > 0 && updated !== text,
      count,
      replacedPages
    };
  }

  /**
   * Unlinks existing Gospel Library scripture links and re-links them using `options`.
   */
  function reformatScripturesInText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }
    const unlinked = unlinkScripturesInText(text);
    const relinked = linkScripturesInText(unlinked.text, { ...options, triggerMode: "all" });

    // Only report previously linked pages as replaced if they are no longer linked in the new output
    const survivingTargets = new Set();
    const wikiScan = /\[\[([^\]]+)\]\]\s*(?::[\d,\s\-—–:]+)?\s*\[[^\]]*\]\((?:https?:\/\/(?:www\.)?churchofjesuschrist\.org\/study\/scriptures|gospellibrary:\/\/content\/scriptures)/gi;
    let wm;
    while ((wm = wikiScan.exec(relinked.text)) !== null) {
      survivingTargets.add(wm[1].trim().toLowerCase());
    }

    const replacedPages = unlinked.replacedPages.filter(
      (entry) => !survivingTargets.has(entry.rawTarget.toLowerCase())
    );

    return {
      text: relinked.text,
      changed: relinked.text !== text,
      count: relinked.count,
      replacedPages
    };
  }

  return {
    BOOKS,
    UUID_REGEX,
    AMBIGUOUS_ALIASES,
    buildGospelLibraryUrl,
    parseGospelLibraryUrl,
    parseReference,
    linkScripturesInText,
    unlinkScripturesInText,
    reformatScripturesInText
  };
});
