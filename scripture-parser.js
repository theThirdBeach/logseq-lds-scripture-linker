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
    { canonical: "1 Nephi", volume: "bofm", slug: "1-ne", chapters: 22, aliases: ["1 Nephi", "1 Ne", "1st Nephi", "1st Ne", "First Nephi", "I Nephi", "I Ne", "1Nephi", "1Ne"] },
    { canonical: "2 Nephi", volume: "bofm", slug: "2-ne", chapters: 33, aliases: ["2 Nephi", "2 Ne", "2nd Nephi", "2nd Ne", "Second Nephi", "II Nephi", "II Ne", "2Nephi", "2Ne"] },
    { canonical: "Jacob", volume: "bofm", slug: "jacob", chapters: 7, aliases: ["Jacob", "Jac"] },
    { canonical: "Enos", volume: "bofm", slug: "enos", chapters: 1, aliases: ["Enos"] },
    { canonical: "Jarom", volume: "bofm", slug: "jarom", chapters: 1, aliases: ["Jarom", "Jar"] },
    { canonical: "Omni", volume: "bofm", slug: "omni", chapters: 1, aliases: ["Omni"] },
    { canonical: "Words of Mormon", volume: "bofm", slug: "w-of-m", chapters: 1, aliases: ["Words of Mormon", "W. of M.", "W of M", "WofM", "Words of Morm"] },
    { canonical: "Mosiah", volume: "bofm", slug: "mosiah", chapters: 29, aliases: ["Mosiah", "Mos"] },
    { canonical: "Alma", volume: "bofm", slug: "alma", chapters: 63, aliases: ["Alma"] },
    { canonical: "Helaman", volume: "bofm", slug: "hel", chapters: 16, aliases: ["Helaman", "Hel"] },
    { canonical: "3 Nephi", volume: "bofm", slug: "3-ne", chapters: 30, aliases: ["3 Nephi", "3 Ne", "3rd Nephi", "3rd Ne", "Third Nephi", "III Nephi", "III Ne", "3Nephi", "3Ne"] },
    { canonical: "4 Nephi", volume: "bofm", slug: "4-ne", chapters: 1, aliases: ["4 Nephi", "4 Ne", "4th Nephi", "4th Ne", "Fourth Nephi", "IV Nephi", "IV Ne", "4Nephi", "4Ne"] },
    { canonical: "Mormon", volume: "bofm", slug: "morm", chapters: 9, aliases: ["Mormon", "Morm"] },
    { canonical: "Ether", volume: "bofm", slug: "ether", chapters: 15, aliases: ["Ether", "Eth"] },
    { canonical: "Moroni", volume: "bofm", slug: "moro", chapters: 10, aliases: ["Moroni", "Moro", "Mroni"] },

    // --- DOCTRINE AND COVENANTS (dc-testament) ---
    { canonical: "D&C", volume: "dc-testament", slug: "dc", chapters: 138, aliases: ["Doctrine and Covenants", "Doctrine & Covenants", "D&C", "D. & C.", "D.&C.", "D & C", "D and C", "D.C.", "DC"] },
    { canonical: "Official Declaration", volume: "dc-testament", slug: "od", chapters: 2, noVerses: true, aliases: ["Official Declaration", "OD", "O.D."] },

    // --- PEARL OF GREAT PRICE (pgp) ---
    { canonical: "Moses", volume: "pgp", slug: "moses", chapters: 8, aliases: ["Moses"] },
    { canonical: "Abraham", volume: "pgp", slug: "abr", chapters: 5, aliases: ["Abraham", "Abr"] },
    { canonical: "Joseph Smith—Matthew", volume: "pgp", slug: "js-m", chapters: 1, aliases: ["Joseph Smith—Matthew", "Joseph Smith-Matthew", "Joseph Smith Matthew", "JS—M", "JS-M", "JSM"] },
    { canonical: "Joseph Smith—History", volume: "pgp", slug: "js-h", chapters: 1, aliases: ["Joseph Smith—History", "Joseph Smith-History", "Joseph Smith History", "JS—H", "JS-H", "JSH"] },
    { canonical: "Articles of Faith", volume: "pgp", slug: "a-of-f", chapters: 1, maxArticles: 13, aliases: ["Articles of Faith", "Article of Faith", "A. of F.", "A of F", "AofF", "AF"] },

    // --- OLD TESTAMENT (ot) ---
    { canonical: "Genesis", volume: "ot", slug: "gen", chapters: 50, aliases: ["Genesis", "Gen", "Gn"] },
    { canonical: "Exodus", volume: "ot", slug: "ex", chapters: 40, aliases: ["Exodus", "Ex", "Exod"] },
    { canonical: "Leviticus", volume: "ot", slug: "lev", chapters: 27, aliases: ["Leviticus", "Lev"] },
    { canonical: "Numbers", volume: "ot", slug: "num", chapters: 36, aliases: ["Numbers", "Num"] },
    { canonical: "Deuteronomy", volume: "ot", slug: "deut", chapters: 34, aliases: ["Deuteronomy", "Deut", "Deu", "Dt"] },
    { canonical: "Joshua", volume: "ot", slug: "josh", chapters: 24, aliases: ["Joshua", "Josh"] },
    { canonical: "Judges", volume: "ot", slug: "judg", chapters: 21, aliases: ["Judges", "Judg"] },
    { canonical: "Ruth", volume: "ot", slug: "ruth", chapters: 4, aliases: ["Ruth"] },
    { canonical: "1 Samuel", volume: "ot", slug: "1-sam", chapters: 31, aliases: ["1 Samuel", "1 Sam", "1st Samuel", "1st Sam", "First Samuel", "I Samuel", "I Sam", "1Sam"] },
    { canonical: "2 Samuel", volume: "ot", slug: "2-sam", chapters: 24, aliases: ["2 Samuel", "2 Sam", "2nd Samuel", "2nd Sam", "Second Samuel", "II Samuel", "II Sam", "2Sam"] },
    { canonical: "1 Kings", volume: "ot", slug: "1-kgs", chapters: 22, aliases: ["1 Kings", "1 Kgs", "1st Kings", "1st Kgs", "First Kings", "I Kings", "I Kgs", "1Kgs"] },
    { canonical: "2 Kings", volume: "ot", slug: "2-kgs", chapters: 25, aliases: ["2 Kings", "2 Kgs", "2nd Kings", "2nd Kgs", "Second Kings", "II Kings", "II Kgs", "2Kgs"] },
    { canonical: "1 Chronicles", volume: "ot", slug: "1-chr", chapters: 29, aliases: ["1 Chronicles", "1 Chr", "1 Chron", "1st Chronicles", "1st Chr", "First Chronicles", "I Chronicles", "I Chr", "1Chr"] },
    { canonical: "2 Chronicles", volume: "ot", slug: "2-chr", chapters: 36, aliases: ["2 Chronicles", "2 Chr", "2 Chron", "2nd Chronicles", "2nd Chr", "Second Chronicles", "II Chronicles", "II Chr", "2Chr"] },
    { canonical: "Ezra", volume: "ot", slug: "ezra", chapters: 10, aliases: ["Ezra"] },
    { canonical: "Nehemiah", volume: "ot", slug: "neh", chapters: 13, aliases: ["Nehemiah", "Neh"] },
    { canonical: "Esther", volume: "ot", slug: "esth", chapters: 10, aliases: ["Esther", "Esth"] },
    { canonical: "Job", volume: "ot", slug: "job", chapters: 42, aliases: ["Job"] },
    { canonical: "Psalm", volume: "ot", slug: "ps", chapters: 150, aliases: ["Psalms", "Psalm", "Ps", "Psa"] },
    { canonical: "Proverbs", volume: "ot", slug: "prov", chapters: 31, aliases: ["Proverbs", "Prov"] },
    { canonical: "Ecclesiastes", volume: "ot", slug: "eccl", chapters: 12, aliases: ["Ecclesiastes", "Eccl", "Eccles", "Ecc"] },
    { canonical: "Song of Solomon", volume: "ot", slug: "song", chapters: 8, aliases: ["Song of Solomon", "Song of Songs", "Song of Sol", "Song"] },
    { canonical: "Isaiah", volume: "ot", slug: "isa", chapters: 66, aliases: ["Isaiah", "Isa"] },
    { canonical: "Jeremiah", volume: "ot", slug: "jer", chapters: 52, aliases: ["Jeremiah", "Jer"] },
    { canonical: "Lamentations", volume: "ot", slug: "lam", chapters: 5, aliases: ["Lamentations", "Lam"] },
    { canonical: "Ezekiel", volume: "ot", slug: "ezek", chapters: 48, aliases: ["Ezekiel", "Ezek", "Eze"] },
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
    { canonical: "1 Corinthians", volume: "nt", slug: "1-cor", chapters: 16, aliases: ["1 Corinthians", "1 Cor", "1st Corinthians", "1st Cor", "First Corinthians", "I Corinthians", "I Cor", "1Cor"] },
    { canonical: "2 Corinthians", volume: "nt", slug: "2-cor", chapters: 13, aliases: ["2 Corinthians", "2 Cor", "2nd Corinthians", "2nd Cor", "Second Corinthians", "II Corinthians", "II Cor", "2Cor"] },
    { canonical: "Galatians", volume: "nt", slug: "gal", chapters: 6, aliases: ["Galatians", "Gal"] },
    { canonical: "Ephesians", volume: "nt", slug: "eph", chapters: 6, aliases: ["Ephesians", "Eph"] },
    { canonical: "Philippians", volume: "nt", slug: "philip", chapters: 4, aliases: ["Philippians", "Philip", "Phil", "Php"] },
    { canonical: "Colossians", volume: "nt", slug: "col", chapters: 4, aliases: ["Colossians", "Col"] },
    { canonical: "1 Thessalonians", volume: "nt", slug: "1-thes", chapters: 5, aliases: ["1 Thessalonians", "1 Thes", "1 Thess", "1st Thessalonians", "1st Thes", "First Thessalonians", "I Thessalonians", "I Thes", "1Thes"] },
    { canonical: "2 Thessalonians", volume: "nt", slug: "2-thes", chapters: 3, aliases: ["2 Thessalonians", "2 Thes", "2 Thess", "2nd Thessalonians", "2nd Thes", "Second Thessalonians", "II Thessalonians", "II Thes", "2Thes"] },
    { canonical: "1 Timothy", volume: "nt", slug: "1-tim", chapters: 6, aliases: ["1 Timothy", "1 Tim", "1st Timothy", "1st Tim", "First Timothy", "I Timothy", "I Tim", "1Tim"] },
    { canonical: "2 Timothy", volume: "nt", slug: "2-tim", chapters: 4, aliases: ["2 Timothy", "2 Tim", "2nd Timothy", "2nd Tim", "Second Timothy", "II Timothy", "II Tim", "2Tim"] },
    { canonical: "Titus", volume: "nt", slug: "titus", chapters: 3, aliases: ["Titus", "Tit"] },
    { canonical: "Philemon", volume: "nt", slug: "philem", chapters: 1, aliases: ["Philemon", "Philem", "Phlm", "Phm"] },
    { canonical: "Hebrews", volume: "nt", slug: "heb", chapters: 13, aliases: ["Hebrews", "Heb"] },
    { canonical: "James", volume: "nt", slug: "james", chapters: 5, aliases: ["James", "Jas"] },
    { canonical: "1 Peter", volume: "nt", slug: "1-pet", chapters: 5, aliases: ["1 Peter", "1 Pet", "1st Peter", "1st Pet", "First Peter", "I Peter", "I Pet", "1Pet"] },
    { canonical: "2 Peter", volume: "nt", slug: "2-pet", chapters: 3, aliases: ["2 Peter", "2 Pet", "2nd Peter", "2nd Pet", "Second Peter", "II Peter", "II Pet", "2Pet"] },
    { canonical: "1 John", volume: "nt", slug: "1-jn", chapters: 5, aliases: ["1 John", "1 Jn", "1st John", "1st Jn", "First John", "First Jn", "I John", "I Jn", "1Jn"] },
    { canonical: "2 John", volume: "nt", slug: "2-jn", chapters: 1, aliases: ["2 John", "2 Jn", "2nd John", "2nd Jn", "Second John", "Second Jn", "II John", "II Jn", "2Jn"] },
    { canonical: "3 John", volume: "nt", slug: "3-jn", chapters: 1, aliases: ["3 John", "3 Jn", "3rd John", "3rd Jn", "Third John", "Third Jn", "III John", "III Jn", "3Jn"] },
    { canonical: "Jude", volume: "nt", slug: "jude", chapters: 1, aliases: ["Jude"] },
    { canonical: "Revelation", volume: "nt", slug: "rev", chapters: 22, aliases: ["Revelation", "Rev", "Revelations"] }
  ];

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // Ordinary words, first names, and short abbreviations that require a second clue in "smart" mode
  const AMBIGUOUS_ALIASES = new Set([
    "mark", "john", "james", "luke", "ruth", "daniel", "amos", "joel", "jude", "titus",
    "moses", "jacob", "esther", "job", "acts", "numbers", "song", "judges", "ex", "dan", "jon",
    "mic", "mal", "matt", "mat", "mt", "mk", "lk", "jn", "rom", "gal", "col", "tit", "rev",
    "gen", "gn", "num", "esth", "prov", "lam", "hos", "hab", "hag", "af", "od", "eth",
    "hel", "mos", "jac", "jar", "abr", "philip", "php", "phil", "heb", "jas", "nah", "zeph",
    "zech", "obad", "ps", "psa", "ecc", "eccl", "isa", "jer", "ezek", "eze", "neh", "josh",
    "judg", "lev", "deut", "deu", "dt", "exod", "eph", "morm", "moro", "dc"
  ]);

  // Time words immediately after chapter:verse indicate clock time / duration rather than scripture
  const TIME_FOLLOW_REGEX =
    /^\s*(?:a\.?\s*m\.?|p\.?\s*m\.?|o['’]clock|hrs?|hours?|mins?|minutes?|secs?|seconds?)(?![\w])/i;

  const BLOCK_OPT_OUT_REGEX = /^[ \t]*scripture-link::[ \t]*false\b/im;

  // Ultra-short aliases skipped for bare chapter-only matching to prevent false positives (e.g. "Ex 2", "AF 4")
  const AMBIGUOUS_CHAPTER_ONLY_ALIASES = new Set(["ex", "af", "mk", "lk", "jn", "mt", "dt", "gn"]);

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
    // Strip trailing period before adding optional `\.?` so aliases like "D.C." never match "D.C.."
    const baseAlias = alias.replace(/\.+$/, "");
    const pattern = escapeRegex(baseAlias)
      .replace(/\s+/g, "\\s+")
      .replace(/[-—–]/g, "[\\-—–]");
    ALL_ALIASES_REGEX_PARTS.push(pattern + "\\.?");
  }

  const BOOK_PATTERN = ALL_ALIASES_REGEX_PARTS.join("|");
  const MAX_STANDARD_VERSES = 176;
  // Prevent comma verse lists (e.g. "Mos. 2:17, 1 Nephi 3:7" or "1 Nephi 3:1 - 2 Nephi 2:25")
  // from greedily consuming the leading digit of a numbered book or chapter:verse ref.
  const NUMBERED_BOOK_LOOKAHEAD =
    "(?![\\da-zA-Z]|\\s*:|\\s+(?:Nephi|Ne|Samuel|Sam|Kings|Kgs|Chronicles|Chron|Chr|Corinthians|Cor|Thessalonians|Thess|Thes|Timothy|Tim|Peter|Pet|John|Jn)\\b)";
  const VERSE_LIST_PATTERN =
    `\\d+(?:\\s*[\\-—–]\\s*\\d+${NUMBERED_BOOK_LOOKAHEAD})?(?:\\s*,\\s*\\d+${NUMBERED_BOOK_LOOKAHEAD}(?:\\s*[\\-—–]\\s*\\d+${NUMBERED_BOOK_LOOKAHEAD})?)*`;

  function sanitizeLang(lang) {
    const trimmed = typeof lang === "string" ? lang.trim() : "";
    return /^[a-z]{3}$/i.test(trimmed) ? trimmed.toLowerCase() : "eng";
  }

  function sanitizeIcon(icon) {
    const raw = typeof icon === "string" ? icon : "";
    return raw.replace(/[\[\]\r\n]/g, "").trim() || "📖";
  }

  function sanitizeNodePrefix(prefix) {
    return typeof prefix === "string" ? prefix.replace(/[\[\]\r\n]/g, "") : "";
  }

  /**
   * Builds the Gospel Library URL for a given book, chapter, and verse spec.
   * Keeps `#pX` directly in the URL when a verse is present so Gospel Library
   * snaps and highlights directly to the target verse.
   */
  function buildGospelLibraryUrl(book, chapter, verseSpec, lang = "eng", useAppProtocol = false) {
    const cleanLang = sanitizeLang(lang);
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

  function parseUrlVerseToken(token) {
    const trimmed = token.trim();
    const rangeMatch = trimmed.match(/^p(\d+)-p?(\d+)$/i);
    if (rangeMatch) {
      const start = rangeMatch[1];
      const end = rangeMatch[2];
      if (hasInvalidNumberFormat(start) || hasInvalidNumberFormat(end) || Number(end) < Number(start)) {
        return { invalid: true, value: null };
      }
      if (Number(start) === Number(end)) {
        return { invalid: false, value: String(Number(start)) };
      }
      return { invalid: false, value: `${Number(start)}-${Number(end)}` };
    }
    const singleMatch = trimmed.match(/^p(\d+)$/i);
    if (singleMatch) {
      if (hasInvalidNumberFormat(singleMatch[1])) {
        return { invalid: true, value: null };
      }
      return { invalid: false, value: String(Number(singleMatch[1])) };
    }
    return { invalid: false, value: null };
  }

  /**
   * Parses a Gospel Library scripture URL into structured metadata,
   * preserving whether the URL is chapter-only (e.g. Articles of Faith landing page).
   */
  function parseGospelLibraryUrlDetails(url) {
    if (!url || typeof url !== "string") return null;
    const match = url.match(
      /(?:https?:\/\/(?:www\.)?churchofjesuschrist\.org\/study\/scriptures|gospellibrary:\/\/content\/scriptures)\/([^/?#]+)\/([^/?#]+)\/(\d+)\/?(?:\?([^#]*))?(?:#([^#\s]*))?$/i
    );
    if (!match) return null;

    const book = VOLUME_SLUG_MAP.get(`${match[1].toLowerCase()}/${match[2].toLowerCase()}`);
    if (!book) return null;

    const rawChapter = match[3];
    if (hasInvalidNumberFormat(rawChapter)) return null;
    const chapter = String(Number(rawChapter));
    const query = match[4] || "";
    const fragment = match[5] || "";
    const idMatch = query.match(/(?:^|&)id=([^&]+)/i);

    let rawId = null;
    if (idMatch) {
      try {
        rawId = decodeURIComponent(idMatch[1]);
      } catch (_) {
        return null;
      }
    }

    if (book.noVerses) {
      return {
        book,
        chapter,
        verses: null,
        refStr: `${book.canonical} ${chapter}`,
        isChapterOnly: true
      };
    }

    let verses = "";
    if (rawId !== null) {
      const parsedParts = [];
      for (const part of rawId.split(",")) {
        const parsed = parseUrlVerseToken(part);
        if (parsed.invalid) return null;
        if (parsed.value) parsedParts.push(parsed.value);
      }
      verses = parsedParts.join(", ");
    }

    if (!verses && fragment) {
      const parsedFrag = parseUrlVerseToken(fragment);
      if (parsedFrag.invalid) return null;
      if (parsedFrag.value) {
        verses = parsedFrag.value;
      }
    }

    if (!verses) {
      return {
        book,
        chapter,
        verses: null,
        refStr: `${book.canonical} ${chapter}`,
        isChapterOnly: true
      };
    }

    return {
      book,
      chapter,
      verses,
      refStr: `${book.canonical} ${chapter}:${verses}`,
      isChapterOnly: false
    };
  }

  /**
   * Reconstructs a canonical scripture reference from a Gospel Library URL.
   * Used when unlinking/reformatting Logseq DB UUID wikilinks whose label is a UUID.
   */
  function parseGospelLibraryUrl(url) {
    const details = parseGospelLibraryUrlDetails(url);
    return details ? details.refStr : null;
  }

  /**
   * Validates a comma-separated verse/article list for format, upper bound,
   * and strictly ascending order across items. Returns the valid leading
   * portion plus any invalid trailing text (starting at the comma), or null
   * if the first item itself is invalid.
   */
  function validateAndSplitVerseList(verseSpec, maxVerse) {
    if (!verseSpec || typeof verseSpec !== "string") return null;
    const segRegex = /[^,]+/g;
    let m;
    let prevEnd = 0;
    let validEnd = 0;
    let validCount = 0;

    while ((m = segRegex.exec(verseSpec)) !== null) {
      const rawSeg = m[0];
      const trimmed = rawSeg.trim();
      if (!trimmed || hasInvalidNumberFormat(trimmed)) {
        break;
      }
      let start;
      let end;
      const rangeMatch = trimmed.match(/^(\d+)\s*[-—–]\s*(\d+)$/);
      if (rangeMatch) {
        start = Number(rangeMatch[1]);
        end = Number(rangeMatch[2]);
      } else if (/^\d+$/.test(trimmed)) {
        start = Number(trimmed);
        end = start;
      } else {
        break;
      }
      if (start < 1 || end > maxVerse || end < start || start <= prevEnd) {
        break;
      }
      prevEnd = end;
      const trailingWs = rawSeg.length - rawSeg.trimEnd().length;
      validEnd = m.index + rawSeg.length - trailingWs;
      validCount++;
    }

    if (validCount === 0) return null;
    return {
      validSpec: verseSpec.slice(0, validEnd),
      trailingText: verseSpec.slice(validEnd),
      validCount
    };
  }

  /**
   * Formats a validated scripture reference into Hybrid or Direct Markdown.
   */
  function formatSingleReference(book, chapter, verseSpec, endChapter, endVerse, hadOpenBrackets, options = {}) {
    const icon = sanitizeIcon(typeof options.icon === "string" ? options.icon : options.linkIcon);
    const linkStyle = options.linkStyle || "hybrid";
    const lang = sanitizeLang(options.lang);
    const useAppProtocol = Boolean(options.useAppProtocol);
    const nodePrefix = sanitizeNodePrefix(options.nodePrefix);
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

    const useDirect =
      linkStyle === "direct" && (!hadOpenBrackets || triggerMode === "brackets" || Boolean(options.manual));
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

  function hasBlockOptOut(text) {
    const withoutCodeFences = text
      .replace(/```[\s\S]*?```/g, "")
      .replace(/~~~[\s\S]*?~~~/g, "");
    return BLOCK_OPT_OUT_REGEX.test(withoutCodeFences);
  }

  /**
   * Collects character intervals [start, end] that should never be modified:
   * fenced code blocks, inline code, Logseq macros/queries/Org blocks, property lines,
   * HTML tags, hashtag wikilinks, and optionally Markdown links and bare URLs.
   */
  function getProtectedRanges(text, includeLinks = true, includeBareUrls = includeLinks) {
    const ranges = [];
    const patterns = [
      /```[\s\S]*?```/g,
      /~~~[\s\S]*?~~~/g,
      /`[^`\n]+`/g,
      /\{\{[\s\S]*?\}\}/g,
      /#\+BEGIN_(?:QUERY|SRC|QUOTE|EXAMPLE|EXPORT|COMMENT)\b[\s\S]*?#\+END_(?:QUERY|SRC|QUOTE|EXAMPLE|EXPORT|COMMENT)\b/gi,
      /^[ \t]*[A-Za-z0-9_.-]+::.*$/gm,
      /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\/?>/g,
      /#\[\[[^\]]+\]\]/g
    ];
    if (includeLinks) {
      patterns.push(/\[[^\]]*\]\([^)]+\)/g);
    }
    if (includeBareUrls) {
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

    if (hasInvalidNumberFormat(chapter)) return null;

    if (trailingChapterSpec) {
      if (book.maxArticles) {
        const combined = `${chapter}${trailingChapterSpec}`;
        const parsedAoF = validateAndSplitVerseList(combined, book.maxArticles);
        if (!parsedAoF || parsedAoF.trailingText) return null;
        chapter = "1";
        rawVerses = combined;
      } else if (!book.noVerses && book.chapters === 1) {
        const combined = `${chapter}${trailingChapterSpec}`;
        const parsedSingle = validateAndSplitVerseList(combined, MAX_STANDARD_VERSES);
        if (!parsedSingle || parsedSingle.trailingText) return null;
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
    } else if (!rawVerses && !book.noVerses && book.chapters === 1) {
      const num = Number(chapter);
      if (num > 1 && num <= MAX_STANDARD_VERSES) {
        chapter = "1";
        rawVerses = String(num);
      } else if (options.allowSingleChapterShorthand && !options.linkChaptersOnly && num === 1) {
        chapter = "1";
        rawVerses = "1";
      }
    }

    const chapterNum = Number(chapter);
    if (!isValidChapter(book, chapterNum)) return null;

    if (book.noVerses && rawVerses) return null;

    const maxVerse = book.maxArticles ? book.maxArticles : MAX_STANDARD_VERSES;
    if (endChapter) {
      if (
        hasInvalidNumberFormat(rawVerses) ||
        hasInvalidNumberFormat(endChapter) ||
        hasInvalidNumberFormat(endVerse)
      ) {
        return null;
      }
      const endChapterNum = Number(endChapter);
      if (!isValidChapter(book, endChapterNum) || endChapterNum <= chapterNum) return null;
      const v1 = Number(rawVerses);
      const v2 = Number(endVerse);
      if (v1 < 1 || v1 > maxVerse || v2 < 1 || v2 > maxVerse) return null;
    } else if (rawVerses) {
      const parsedVerses = validateAndSplitVerseList(rawVerses, maxVerse);
      if (!parsedVerses || parsedVerses.trailingText) return null;
    }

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
    const cleanPrefix = sanitizeNodePrefix(nodePrefix);
    const prefixPart = cleanPrefix ? `(${escapeRegex(cleanPrefix)})?` : "((?!))?";
    return new RegExp(
      `(\\[\\[\\s*)?${prefixPart}(${BOOK_PATTERN})\\s+(?:` +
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

  function passesBoundaryCheck(before, matchedPrefix, hadOpenBrackets, fullString, offset, openBrackets) {
    if (!hadOpenBrackets) {
      return !/[\w\-/.]$/.test(before);
    }
    if (matchedPrefix) {
      return true;
    }
    const bookStart = offset + (openBrackets ? openBrackets.length : 0);
    return bookStart === 0 || !/\w/.test(fullString[bookStart - 1]);
  }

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
      if (Boolean(m[1]) !== Boolean(m[12])) continue;
      if (m[2] && !m[1]) continue;

      const hadOpenBrackets = Boolean(m[1]);
      const before = text.slice(0, start);
      const after = text.slice(end);
      if (!passesBoundaryCheck(before, m[2], hadOpenBrackets, text, start, m[1])) continue;
      if (!hadOpenBrackets && (/^[\w:]/.test(after) || TIME_FOLLOW_REGEX.test(after))) continue;
      if (hadOpenBrackets && m[11] !== undefined && /^:\d/.test(after)) continue;

      const rawBook = m[3];
      const bookKey = normalizeBookKey(rawBook);
      const book = ALIAS_MAP.get(bookKey);
      if (!book || AMBIGUOUS_ALIASES.has(bookKey)) continue;

      const maxVerse = book.maxArticles ? book.maxArticles : MAX_STANDARD_VERSES;
      const crossChap1 = m[4];
      const stdChap = m[8];
      const bareSpec = m[11];

      if (crossChap1 !== undefined && !book.noVerses) {
        const c1 = Number(crossChap1);
        const c2 = Number(m[6]);
        const v1 = Number(m[5]);
        const v2 = Number(m[7]);
        if (
          !hasInvalidNumberFormat(crossChap1) &&
          !hasInvalidNumberFormat(m[5]) &&
          !hasInvalidNumberFormat(m[6]) &&
          !hasInvalidNumberFormat(m[7]) &&
          isValidChapter(book, c1) &&
          isValidChapter(book, c2) &&
          c2 > c1 &&
          v1 >= 1 &&
          v1 <= maxVerse &&
          v2 >= 1 &&
          v2 <= maxVerse
        ) {
          return true;
        }
      } else if (stdChap !== undefined && !book.noVerses) {
        const cNum = Number(stdChap);
        const parsedVerses = validateAndSplitVerseList(m[9], maxVerse);
        if (
          !hasInvalidNumberFormat(stdChap) &&
          isValidChapter(book, cNum) &&
          parsedVerses &&
          (!parsedVerses.trailingText || !hadOpenBrackets)
        ) {
          return true;
        }
      } else if (bareSpec !== undefined) {
        if (book.noVerses && /^\d+$/.test(bareSpec.trim()) && isValidChapter(book, Number(bareSpec.trim()))) {
          return true;
        }
        if (book.maxArticles) {
          const parsedAoF = validateAndSplitVerseList(bareSpec, book.maxArticles);
          if (parsedAoF && (!parsedAoF.trailingText || !hadOpenBrackets)) {
            return true;
          }
        }
        if (hadOpenBrackets && !book.noVerses && !book.maxArticles && book.chapters === 1) {
          const parsedSingle = validateAndSplitVerseList(bareSpec, MAX_STANDARD_VERSES);
          if (parsedSingle && !parsedSingle.trailingText) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function linkScripturesInText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    if (hasBlockOptOut(text)) {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    const triggerMode = options.triggerMode || "brackets";
    const nodePrefix = sanitizeNodePrefix(options.nodePrefix);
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

        if (!passesBoundaryCheck(before, matchedPrefix, hadOpenBrackets, fullString, offset, openBrackets)) {
          return fullMatch;
        }

        // 2. Skip if already followed by a Gospel Library scripture link (supports both verse and chapter granularity)
        if (
          /^(?::[\d,\s\-—–:]+)?\s*\[[^\]]*\]\((?:https?:\/\/(?:www\.)?churchofjesuschrist\.org\/study\/scriptures\/|gospellibrary:\/\/content\/scriptures\/)/i.test(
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

        const maxVerse = book.maxArticles ? book.maxArticles : MAX_STANDARD_VERSES;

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
          const v1 = Number(crossVerse1);
          const v2 = Number(crossVerse2);
          if (
            !isValidChapter(book, c1) ||
            !isValidChapter(book, c2) ||
            c2 <= c1 ||
            v1 < 1 ||
            v1 > maxVerse ||
            v2 < 1 ||
            v2 > maxVerse
          ) {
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
          if (hasInvalidNumberFormat(stdChap)) {
            return fullMatch;
          }
          const cNum = Number(stdChap);
          if (!isValidChapter(book, cNum) || book.noVerses) {
            return fullMatch;
          }
          const primaryParsed = validateAndSplitVerseList(stdVerses, maxVerse);
          if (!primaryParsed) {
            return fullMatch;
          }
          if (primaryParsed.trailingText && hadOpenBrackets) {
            return fullMatch;
          }

          if (continuations && hadOpenBrackets) {
            const rawParts = continuations.split(";").slice(1);
            const validatedParts = [];
            for (const part of rawParts) {
              const trimmed = part.trim();
              const m = trimmed.match(new RegExp(`^(\\d+):(${VERSE_LIST_PATTERN})$`));
              if (!m || hasInvalidNumberFormat(m[1]) || !isValidChapter(book, Number(m[1]))) {
                return fullMatch;
              }
              const partParsed = validateAndSplitVerseList(m[2], maxVerse);
              if (!partParsed || partParsed.trailingText) {
                return fullMatch;
              }
              validatedParts.push({ chapter: m[1], verses: partParsed.validSpec });
            }

            const primaryFormatted = formatSingleReference(
              book,
              stdChap,
              primaryParsed.validSpec,
              null,
              null,
              hadOpenBrackets,
              options
            );
            const rawTarget = fullMatch.slice(openBrackets.length, fullMatch.length - closeBrackets.length).trim();
            if (rawTarget) {
              replacedPages.push({ rawTarget, newTarget: null });
            }
            count += 1 + validatedParts.length;
            const outputs = [primaryFormatted.markdown];
            for (const p of validatedParts) {
              outputs.push(
                formatSingleReference(book, p.chapter, p.verses, null, null, hadOpenBrackets, options).markdown
              );
            }
            return outputs.join("; ");
          }

          if (continuations && !hadOpenBrackets) {
            if (primaryParsed.trailingText) {
              const hasRangeOrList = /[-—–,]/.test(primaryParsed.validSpec);
              if (!passesSmartCheck(bookKey, rawBook, hasRangeOrList, false)) {
                return fullMatch;
              }
              const primaryFormatted = formatSingleReference(
                book,
                stdChap,
                primaryParsed.validSpec,
                null,
                null,
                false,
                options
              );
              count++;
              return `${primaryFormatted.markdown}${primaryParsed.trailingText}${continuations}`;
            }

            const rawParts = continuations.split(";").slice(1);
            const evaluatedParts = rawParts.map((part) => {
              const trimmed = part.trim();
              const m = trimmed.match(new RegExp(`^(\\d+):(${VERSE_LIST_PATTERN})$`));
              if (m && !hasInvalidNumberFormat(m[1]) && isValidChapter(book, Number(m[1]))) {
                const partParsed = validateAndSplitVerseList(m[2], maxVerse);
                if (partParsed) {
                  return { valid: true, chapter: m[1], validSpec: partParsed.validSpec, trailingText: partParsed.trailingText, trimmed };
                }
              }
              return { valid: false, trimmed };
            });

            const hasRangeOrList = /[-—–,]/.test(primaryParsed.validSpec) || evaluatedParts.some((p) => p.valid);
            if (!passesSmartCheck(bookKey, rawBook, hasRangeOrList, false)) {
              return fullMatch;
            }

            const primaryFormatted = formatSingleReference(
              book,
              stdChap,
              primaryParsed.validSpec,
              null,
              null,
              false,
              options
            );
            count++;
            let out = primaryFormatted.markdown;
            for (let i = 0; i < evaluatedParts.length; i++) {
              const p = evaluatedParts[i];
              if (p.valid) {
                count++;
                out += `; ${formatSingleReference(book, p.chapter, p.validSpec, null, null, false, options).markdown}`;
                if (p.trailingText) {
                  out += p.trailingText;
                  for (let j = i + 1; j < evaluatedParts.length; j++) {
                    out += `; ${evaluatedParts[j].trimmed}`;
                  }
                  break;
                }
              } else {
                out += `; ${p.trimmed}`;
              }
            }
            return out;
          }

          const hasRangeOrList = /[-—–,]/.test(primaryParsed.validSpec);
          if (!passesSmartCheck(bookKey, rawBook, hasRangeOrList, hadOpenBrackets)) {
            return fullMatch;
          }
          const primaryFormatted = formatSingleReference(
            book,
            stdChap,
            primaryParsed.validSpec,
            null,
            null,
            hadOpenBrackets,
            options
          );
          recordBracketReplacement(openBrackets, closeBrackets, fullMatch, primaryFormatted);
          count++;
          return `${primaryFormatted.markdown}${primaryParsed.trailingText}`;
        }

        // Case C: Bare reference without `:` (Official Declaration, Articles of Faith, single-chapter shorthand, or chapter-only)
        if (bareSpec !== undefined) {
          if (hadOpenBrackets && /^:\d/.test(after)) {
            return fullMatch;
          }
          const cleanBare = normalizeVerseDisplay(bareSpec);

          if (book.noVerses) {
            if (hasInvalidNumberFormat(bareSpec)) return fullMatch;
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
            const parsedAoF = validateAndSplitVerseList(bareSpec, book.maxArticles);
            if (!parsedAoF) return fullMatch;
            if (parsedAoF.trailingText && hadOpenBrackets) return fullMatch;
            if (!passesSmartCheck(bookKey, rawBook, /[-—–,]/.test(parsedAoF.validSpec), hadOpenBrackets)) {
              return fullMatch;
            }
            const formatted = formatSingleReference(
              book,
              "1",
              parsedAoF.validSpec,
              null,
              null,
              hadOpenBrackets,
              options
            );
            recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
            count++;
            return `${formatted.markdown}${parsedAoF.trailingText}`;
          }

          if (hadOpenBrackets && book.chapters === 1) {
            if (options.linkChaptersOnly && cleanBare === "1") {
              const formatted = formatSingleReference(book, "1", null, null, null, hadOpenBrackets, options);
              recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
              count++;
              return formatted.markdown;
            }
            const parsedSingleChap = validateAndSplitVerseList(bareSpec, MAX_STANDARD_VERSES);
            if (!parsedSingleChap || parsedSingleChap.trailingText) {
              return fullMatch;
            }
            const formatted = formatSingleReference(
              book,
              "1",
              parsedSingleChap.validSpec,
              null,
              null,
              hadOpenBrackets,
              options
            );
            recordBracketReplacement(openBrackets, closeBrackets, fullMatch, formatted);
            count++;
            return formatted.markdown;
          }

          if (options.linkChaptersOnly) {
            if (hasInvalidNumberFormat(bareSpec)) return fullMatch;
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

  function stripNodePrefix(cleanTarget, nodePrefix) {
    const p = sanitizeNodePrefix(nodePrefix);
    if (p.length > 0 && cleanTarget.slice(0, p.length).toLowerCase() === p.toLowerCase()) {
      return cleanTarget.slice(p.length).trim();
    }
    return cleanTarget.split("/").pop().trim();
  }

  function isAllowedPrefixedBoundary(unmatchedPrefix) {
    return unmatchedPrefix === "" || /[^a-z0-9\s]\s*$/.test(unmatchedPrefix);
  }

  function matchPrefixedLeafToUrlDetails(leaf, details, isChapterGranularity) {
    if (!details) return null;
    const expectedBase = isChapterGranularity
      ? `${details.book.canonical} ${details.chapter}`
      : details.refStr;
    const lowerLeaf = leaf.toLowerCase();
    const lowerBase = expectedBase.toLowerCase();
    if (lowerLeaf.endsWith(lowerBase)) {
      const unmatchedPrefix = lowerLeaf.slice(0, lowerLeaf.length - lowerBase.length);
      if (isAllowedPrefixedBoundary(unmatchedPrefix)) {
        return expectedBase;
      }
    }
    if (!isChapterGranularity && !details.isChapterOnly) {
      const idx = lowerLeaf.lastIndexOf(lowerBase);
      if (idx !== -1) {
        const unmatchedPrefix = lowerLeaf.slice(0, idx);
        if (isAllowedPrefixedBoundary(unmatchedPrefix)) {
          const candidate = leaf.slice(idx);
          if (parseReference(candidate)) {
            return candidate;
          }
        }
      }
    }
    return null;
  }

  function reconstructChapGranRef(parsedFromUrl, chapGranVerses) {
    if (/:\d/.test(parsedFromUrl)) {
      return parsedFromUrl.replace(/:\d+(?:[-—–,]\s*\d+)*$/, `:${chapGranVerses}`);
    }
    return `${parsedFromUrl}:${chapGranVerses}`;
  }

  /**
   * Strips Gospel Library links (both hybrid `[[Ref]] [📖](url)` and direct `[Ref](url)`)
   * back to plain canonical scripture text, preserving protected code/macro/property regions
   * and custom prose links whose label is neither a scripture reference nor a UUID.
   * Falls back to parsing the Gospel Library URL when Logseq DB stores the wikilink as a UUID
   * or when a non-slash nodePrefix has changed or been cleared.
   */
  function unlinkScripturesInText(text, options = {}) {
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
        if (chapGranTarget !== undefined) {
          const cleanTarget = chapGranTarget.trim();
          const leaf = stripNodePrefix(cleanTarget, options.nodePrefix);
          if (UUID_REGEX.test(leaf)) {
            const parsedFromUrl = parseGospelLibraryUrl(chapGranUrl);
            if (parsedFromUrl) {
              count++;
              replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
              return reconstructChapGranRef(parsedFromUrl, chapGranVerses);
            }
            return fullMatch;
          }
          if (parseReference(`${leaf}:${chapGranVerses}`)) {
            count++;
            replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
            return `${leaf}:${chapGranVerses}`;
          }
          const details = parseGospelLibraryUrlDetails(chapGranUrl);
          const matched = matchPrefixedLeafToUrlDetails(leaf, details, true);
          if (matched) {
            count++;
            replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
            return `${matched}:${chapGranVerses}`;
          }
          return fullMatch;
        }
        if (hybridTarget !== undefined) {
          const cleanTarget = hybridTarget.trim();
          const leaf = stripNodePrefix(cleanTarget, options.nodePrefix);
          if (UUID_REGEX.test(leaf)) {
            const parsedFromUrl = parseGospelLibraryUrl(hybridUrl);
            if (!parsedFromUrl) return fullMatch;
            count++;
            replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
            return parsedFromUrl;
          }
          if (parseReference(leaf, { allowSingleChapterShorthand: true })) {
            count++;
            replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
            return leaf;
          }
          const details = parseGospelLibraryUrlDetails(hybridUrl);
          const matched = matchPrefixedLeafToUrlDetails(leaf, details, false);
          if (matched) {
            count++;
            replacedPages.push({ rawTarget: cleanTarget, newTarget: null });
            return matched;
          }
          return fullMatch;
        }
        const trimmedLabel = directLabel.trim();
        if (UUID_REGEX.test(trimmedLabel)) {
          const parsedFromUrl = parseGospelLibraryUrl(directUrl);
          if (!parsedFromUrl) return fullMatch;
          count++;
          return parsedFromUrl;
        }
        if (parseReference(trimmedLabel)) {
          count++;
          return trimmedLabel;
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

  /**
   * Reformats existing Gospel Library scripture links in-place using `options`,
   * preserving unlinked prose, custom prose links, and protected regions.
   */
  function reformatScripturesInText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }
    if (hasBlockOptOut(text)) {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    const protectedRanges = getProtectedRanges(text, false);
    const reformatOptions = { ...options, manual: true };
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

        let oldTarget = null;
        let plainRef = null;
        let chapterOnlyDetails = null;

        if (chapGranTarget !== undefined) {
          oldTarget = chapGranTarget.trim();
          const leaf = stripNodePrefix(oldTarget, options.nodePrefix);
          if (UUID_REGEX.test(leaf)) {
            const parsedFromUrl = parseGospelLibraryUrl(chapGranUrl);
            if (!parsedFromUrl) return fullMatch;
            plainRef = reconstructChapGranRef(parsedFromUrl, chapGranVerses);
          } else if (parseReference(`${leaf}:${chapGranVerses}`, reformatOptions)) {
            plainRef = `${leaf}:${chapGranVerses}`;
          } else {
            const details = parseGospelLibraryUrlDetails(chapGranUrl);
            const matched = matchPrefixedLeafToUrlDetails(leaf, details, true);
            if (!matched) return fullMatch;
            plainRef = `${matched}:${chapGranVerses}`;
          }
        } else if (hybridTarget !== undefined) {
          oldTarget = hybridTarget.trim();
          const leaf = stripNodePrefix(oldTarget, options.nodePrefix);
          if (UUID_REGEX.test(leaf)) {
            const details = parseGospelLibraryUrlDetails(hybridUrl);
            if (!details) return fullMatch;
            if (details.isChapterOnly) {
              if (!isValidChapter(details.book, Number(details.chapter))) return fullMatch;
              chapterOnlyDetails = details;
            } else {
              plainRef = details.refStr;
            }
          } else {
            const directParsed = parseReference(leaf, { ...reformatOptions, allowSingleChapterShorthand: true });
            const details = parseGospelLibraryUrlDetails(hybridUrl);
            if (details && details.isChapterOnly && isValidChapter(details.book, Number(details.chapter))) {
              const matched = matchPrefixedLeafToUrlDetails(leaf, details, false);
              if (matched) {
                chapterOnlyDetails = details;
              }
            }
            if (!chapterOnlyDetails) {
              if (directParsed) {
                plainRef = leaf;
              } else {
                const matched = matchPrefixedLeafToUrlDetails(leaf, details, false);
                if (!matched) return fullMatch;
                plainRef = matched;
              }
            }
          }
        } else {
          const trimmedLabel = directLabel.trim();
          if (UUID_REGEX.test(trimmedLabel)) {
            const details = parseGospelLibraryUrlDetails(directUrl);
            if (!details) return fullMatch;
            if (details.isChapterOnly) {
              if (!isValidChapter(details.book, Number(details.chapter))) return fullMatch;
              chapterOnlyDetails = details;
            } else {
              plainRef = details.refStr;
            }
          } else {
            const details = parseGospelLibraryUrlDetails(directUrl);
            if (
              details &&
              details.isChapterOnly &&
              isValidChapter(details.book, Number(details.chapter)) &&
              trimmedLabel.toLowerCase() === `${details.book.canonical} ${details.chapter}`.toLowerCase()
            ) {
              chapterOnlyDetails = details;
            } else {
              plainRef = trimmedLabel;
            }
          }
        }

        let formatted;
        if (chapterOnlyDetails) {
          formatted = formatSingleReference(
            chapterOnlyDetails.book,
            chapterOnlyDetails.chapter,
            null,
            null,
            null,
            Boolean(oldTarget),
            reformatOptions
          );
        } else {
          const parsed = parseReference(plainRef, reformatOptions);
          if (!parsed) {
            return fullMatch;
          }
          formatted = formatSingleReference(
            parsed.book,
            parsed.chapter,
            parsed.verses,
            parsed.endChapter,
            parsed.endVerse,
            Boolean(oldTarget),
            reformatOptions
          );
        }

        if (formatted.markdown === fullMatch) {
          return fullMatch;
        }

        if (oldTarget && (!formatted.targetPage || oldTarget.toLowerCase() !== formatted.targetPage.toLowerCase())) {
          replacedPages.push({ rawTarget: oldTarget, newTarget: formatted.targetPage || null });
        }

        count++;
        return formatted.markdown;
      }
    );

    return {
      text: updated,
      changed: updated !== text,
      count,
      replacedPages
    };
  }

  /**
   * Checks whether a string (including single-chapter shorthand or bracketed semicolon
   * continuations) represents one or more valid scripture references.
   */
  function isValidScriptureReference(text, options = {}) {
    if (!text || typeof text !== "string") return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (parseReference(trimmed, { ...options, allowSingleChapterShorthand: true })) {
      return true;
    }
    if (trimmed.includes(";")) {
      const probe = `[[${trimmed}]]`;
      const res = linkScripturesInText(probe, { ...options, triggerMode: "brackets" });
      return res.changed;
    }
    return false;
  }

  const BARE_GOSPEL_URL_PATTERN =
    "(?:https?:\\/\\/(?:www\\.)?churchofjesuschrist\\.org\\/study\\/scriptures\\/[^\\s<>\\[\\]()\"'|^]+|gospellibrary:\\/\\/content\\/scriptures\\/[^\\s<>\\[\\]()\"'|^]+)";

  const SELF_LABELED_GOSPEL_LINK_REGEX = new RegExp(
    `\\[(${BARE_GOSPEL_URL_PATTERN})\\]\\((${BARE_GOSPEL_URL_PATTERN})\\)`,
    "gi"
  );

  const BARE_GOSPEL_URL_REGEX = new RegExp(
    `(<)?(${BARE_GOSPEL_URL_PATTERN})(>)?`,
    "gi"
  );

  function formatConvertedGospelUrl(rawUrl, convertOptions) {
    const details = parseGospelLibraryUrlDetails(rawUrl);
    if (!details) return null;

    if (details.isChapterOnly) {
      if (!isValidChapter(details.book, Number(details.chapter))) return null;
      return formatSingleReference(
        details.book,
        details.chapter,
        null,
        null,
        null,
        false,
        convertOptions
      );
    }

    const parsed = parseReference(details.refStr, convertOptions);
    if (!parsed) return null;

    return formatSingleReference(
      parsed.book,
      parsed.chapter,
      parsed.verses,
      parsed.endChapter,
      parsed.endVerse,
      false,
      convertOptions
    );
  }

  /**
   * Converts pasted Gospel Library scripture URLs (bare URLs, `<url>` autolinks, and
   * smart-paste `[url](url)` self-labeled links outside protected code/macro/property
   * and custom markdown-link ranges) into canonical hybrid or direct links.
   */
  function convertGospelLibraryUrlsInText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { text, changed: false, count: 0, replacedPages: [] };
    }
    if (hasBlockOptOut(text)) {
      return { text, changed: false, count: 0, replacedPages: [] };
    }

    const convertOptions = { ...options, manual: true };
    let count = 0;

    // 1. Convert smart-paste `[url](url)` links (while keeping custom `[text](url)` intact)
    const nonLinkProtected = getProtectedRanges(text, false, false);
    SELF_LABELED_GOSPEL_LINK_REGEX.lastIndex = 0;
    let updated = text.replace(SELF_LABELED_GOSPEL_LINK_REGEX, function (fullMatch, labelUrl, hrefUrl, offset) {
      if (isInsideRanges(offset, offset + fullMatch.length, nonLinkProtected)) {
        return fullMatch;
      }
      if (labelUrl.trim().toLowerCase() !== hrefUrl.trim().toLowerCase()) {
        return fullMatch;
      }
      const formatted = formatConvertedGospelUrl(hrefUrl, convertOptions);
      if (!formatted) return fullMatch;
      count++;
      return formatted.markdown;
    });

    // 2. Convert remaining bare URLs & `<url>` autolinks outside protected links/code/macros
    const protectedRanges = getProtectedRanges(updated, true, false);
    BARE_GOSPEL_URL_REGEX.lastIndex = 0;
    updated = updated.replace(BARE_GOSPEL_URL_REGEX, function (fullMatch, openAngle, urlBody, closeAngle, offset) {
      if (isInsideRanges(offset, offset + fullMatch.length, protectedRanges)) {
        return fullMatch;
      }

      const trailingMatch = urlBody.match(/[.,;:!?"'_*~}^=|]+$/);
      const trailing = trailingMatch ? trailingMatch[0] : "";
      const rawUrl = trailing ? urlBody.slice(0, -trailing.length) : urlBody;

      const formatted = formatConvertedGospelUrl(rawUrl, convertOptions);
      if (!formatted) return fullMatch;

      count++;
      if (openAngle && closeAngle) {
        return `${formatted.markdown}${trailing}`;
      }
      return `${openAngle || ""}${formatted.markdown}${trailing}${closeAngle || ""}`;
    });

    return {
      text: updated,
      changed: count > 0 && updated !== text,
      count,
      replacedPages: []
    };
  }

  return {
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
  };
});
