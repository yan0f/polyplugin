(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // src/generated/language-tables.js
  var require_language_tables = __commonJS({
    "src/generated/language-tables.js"(exports, module) {
      (function initPolyscriptLanguageTables(global) {
        function trim(value) {
          return String(value == null ? "" : value).trim();
        }
        function getLanguageLabel(code) {
          const raw = trim(code);
          if (!raw) return "";
          if (Object.prototype.hasOwnProperty.call(subtitleLanguages, raw)) return subtitleLanguages[raw];
          const lower = raw.toLowerCase();
          const entry = Object.entries(subtitleLanguages).find(([c]) => c.toLowerCase() === lower);
          return entry ? entry[1] : raw;
        }
        function isGoogleTranslateLanguage(code) {
          const raw = trim(code);
          if (!raw) return false;
          if (Object.prototype.hasOwnProperty.call(subtitleLanguages, raw)) return true;
          const lower = raw.toLowerCase();
          return Object.keys(subtitleLanguages).some((c) => c.toLowerCase() === lower);
        }
        function resolveLanguageInput2(input) {
          const raw = trim(input);
          if (!raw) return null;
          const lower = raw.toLowerCase();
          if (Object.prototype.hasOwnProperty.call(subtitleLanguages, raw)) return raw;
          const exact = Object.entries(subtitleLanguages).find(
            ([code, name]) => code.toLowerCase() === lower || String(name).toLowerCase() === lower
          );
          if (exact) return exact[0];
          const partial = Object.entries(subtitleLanguages).find(
            ([, name]) => String(name).toLowerCase().includes(lower)
          );
          return partial ? partial[0] : null;
        }
        const api = {
          GOOGLE_TRANSLATE_LANGS: subtitleLanguages,
          getLanguageLabel,
          isGoogleTranslateLanguage,
          resolveLanguageInput: resolveLanguageInput2
        };
        if (global) {
          global.PolyscriptLanguageTables = global.PolyscriptLanguageTables || api;
        }
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : null);
    }
  });

  // src/generated/translation-helpers.js
  var require_translation_helpers = __commonJS({
    "src/generated/translation-helpers.js"(exports, module) {
      (function initPolyscriptTranslationHelpers(global) {
        const GOOGLE_TRANSLATE_SEPARATOR = "\n\u27EA\xA7\xA7\xA7PS99991\xA7\xA7\xA7\u27EB\n";
        const GOOGLE_TRANSLATE_URL_CAP = 1800;
        const GOOGLE_TRANSLATE_CLIENT2 = "dict-chrome-ex";
        function trim(value) {
          return String(value == null ? "" : value).trim();
        }
        function sanitizeTranslatedText(text) {
          return trim(
            String(text || "").replace(/<\s*[|!/iIlL]?\s*polyscript-[^>\n]{0,120}>?/gi, " ").replace(/\|\s*polyscript-[^\s<>{}[\]]+/gi, " ").replace(/[⟪《【\[]?\s*(?:§\s*)*P\s*S\s*9\s*9\s*9\s*9\s*1\s*(?:§\s*)*[⟫》】\]]?/gi, " ").replace(/\s{2,}/g, " ")
          );
        }
        function whitespaceTolerantMarker(marker) {
          const pattern = String(marker || "").trim().split("").map((character) => character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*");
          return pattern ? new RegExp(pattern, "g") : null;
        }
        function splitBulkTranslationByMarkers(combinedTranslation, separator, expectedCount) {
          const source = String(combinedTranslation || "");
          if (!source) return [];
          const exactSplit = source.split(separator).map((part) => sanitizeTranslatedText(part));
          if (exactSplit.length === expectedCount) return exactSplit;
          const spaced = whitespaceTolerantMarker(separator);
          const markerNormalized = source.replace(spaced || /$^/g, separator).replace(/<\s*[|!/iIlL]?\s*polyscript-[^>\n]{0,120}>?/gi, separator).replace(/\|\s*polyscript-[^\s<>{}[\]]+/gi, separator);
          const markerSplit = markerNormalized.split(separator).map((part) => sanitizeTranslatedText(part)).filter((part) => part.length > 0);
          if (markerSplit.length === expectedCount) return markerSplit;
          return exactSplit;
        }
        const GOOGLE_SOURCE_LANGS = {
          zh: "zh-CN",
          "zh-cn": "zh-CN",
          "zh-hans": "zh-CN",
          cmn: "zh-CN",
          "zh-tw": "zh-TW",
          "zh-hant": "zh-TW",
          "zh-hk": "zh-TW",
          yue: "zh-TW",
          "zh-yue": "zh-TW"
        };
        function googleSourceLang(sourceLang) {
          const tag = String(sourceLang || "").trim().toLowerCase().replace(/_/g, "-");
          if (!tag || tag === "auto") return "auto";
          if (GOOGLE_SOURCE_LANGS[tag]) return GOOGLE_SOURCE_LANGS[tag];
          const base = tag.split("-")[0];
          return GOOGLE_SOURCE_LANGS[base] || base || "auto";
        }
        function buildGoogleTranslateUrl(text, targetLang2, sourceLang) {
          return `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT2}&sl=${encodeURIComponent(googleSourceLang(sourceLang))}&tl=${encodeURIComponent(targetLang2 || "en")}&dt=t&dt=rm&q=${encodeURIComponent(String(text || ""))}`;
        }
        function parseGoogleTranslatePayload(text) {
          try {
            const data = JSON.parse(String(text || ""));
            let translation = "";
            if (Array.isArray(data && data[0])) {
              data[0].forEach((segment) => {
                if (segment && Array.isArray(segment) && segment[0]) {
                  translation += segment[0];
                }
              });
            }
            return sanitizeTranslatedText(translation);
          } catch (_) {
            return "";
          }
        }
        function parseGoogleRomanizationPayload(text) {
          try {
            const data = JSON.parse(String(text || ""));
            if (Array.isArray(data && data[0])) {
              for (let i = data[0].length - 1; i >= 0; i -= 1) {
                const segment = data[0][i];
                if (segment && Array.isArray(segment) && (segment[0] === null || segment[0] === void 0) && typeof segment[3] === "string" && segment[3].trim()) {
                  return segment[3];
                }
              }
            }
          } catch (_) {
          }
          return "";
        }
        function chunkTextsForGoogle(texts, urlCap = GOOGLE_TRANSLATE_URL_CAP) {
          const list = Array.isArray(texts) ? texts : [];
          const chunks = [];
          let current = [];
          let currentLen = 0;
          for (const text of list) {
            const encodedLength = encodeURIComponent(String(text || "")).length;
            if (current.length && currentLen + encodedLength + GOOGLE_TRANSLATE_SEPARATOR.length > urlCap) {
              chunks.push({ texts: current, combined: current.join(GOOGLE_TRANSLATE_SEPARATOR) });
              current = [];
              currentLen = 0;
            }
            current.push(text);
            currentLen += encodedLength + GOOGLE_TRANSLATE_SEPARATOR.length;
          }
          if (current.length) {
            chunks.push({ texts: current, combined: current.join(GOOGLE_TRANSLATE_SEPARATOR) });
          }
          return chunks;
        }
        const api = {
          GOOGLE_TRANSLATE_SEPARATOR,
          GOOGLE_TRANSLATE_URL_CAP,
          sanitizeTranslatedText,
          splitBulkTranslationByMarkers,
          buildGoogleTranslateUrl,
          parseGoogleTranslatePayload,
          parseGoogleRomanizationPayload,
          chunkTextsForGoogle
        };
        if (global) {
          global.PolyscriptTranslationHelpers = global.PolyscriptTranslationHelpers || api;
        }
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : null);
    }
  });

  // node_modules/koroman/src/koroman.core.js
  var CHO = [
    "\u1100",
    "\u1101",
    "\u1102",
    "\u1103",
    "\u1104",
    "\u1105",
    "\u1106",
    "\u1107",
    "\u1108",
    "\u1109",
    "\u110A",
    "\u110B",
    "\u110C",
    "\u110D",
    "\u110E",
    "\u110F",
    "\u1110",
    "\u1111",
    "\u1112"
  ];
  var JUNG = [
    "\u1161",
    "\u1162",
    "\u1163",
    "\u1164",
    "\u1165",
    "\u1166",
    "\u1167",
    "\u1168",
    "\u1169",
    "\u116A",
    "\u116B",
    "\u116C",
    "\u116D",
    "\u116E",
    "\u116F",
    "\u1170",
    "\u1171",
    "\u1172",
    "\u1173",
    "\u1174",
    "\u1175"
  ];
  var JONG = [
    "",
    "\u11A8",
    "\u11A9",
    "\u11AA",
    "\u11AB",
    "\u11AC",
    "\u11AD",
    "\u11AE",
    "\u11AF",
    "\u11B0",
    "\u11B1",
    "\u11B2",
    "\u11B3",
    "\u11B4",
    "\u11B5",
    "\u11B6",
    "\u11B7",
    "\u11B8",
    "\u11B9",
    "\u11BA",
    "\u11BB",
    "\u11BC",
    "\u11BD",
    "\u11BE",
    "\u11BF",
    "\u11C0",
    "\u11C1",
    "\u11C2"
  ];
  var ZWSP = "\u200A";
  var CASING_ALIASES = {
    "lowercase": "lowercase",
    "lower": "lowercase",
    "l": "lowercase",
    "lc": "lowercase",
    "0": "lowercase",
    "uppercase": "uppercase",
    "upper": "uppercase",
    "u": "uppercase",
    "uc": "uppercase",
    "1": "uppercase",
    "capitalize-line": "capitalize-line",
    "cap-line": "capitalize-line",
    "cline": "capitalize-line",
    "cl": "capitalize-line",
    "2": "capitalize-line",
    "capitalize-word": "capitalize-word",
    "cap-word": "capitalize-word",
    "cword": "capitalize-word",
    "cw": "capitalize-word",
    "3": "capitalize-word"
  };
  function normalizeCasingOption(opt) {
    var _a5;
    if (opt === null || opt === void 0) return "lowercase";
    const key = String(opt).toLowerCase();
    return (_a5 = CASING_ALIASES[key]) != null ? _a5 : "lowercase";
  }
  function formatRoman(str, casingOption = "lowercase") {
    switch (normalizeCasingOption(casingOption)) {
      case "uppercase":
        return str.toUpperCase();
      case "capitalize-line":
        return str.split("\n").map((line) => line.length > 0 ? line.charAt(0).toUpperCase() + line.slice(1) : "").join("\n");
      case "capitalize-word":
        return str.split("\n").map((line) => line.split(" ").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")).join("\n");
      default:
        return str.toLowerCase();
    }
  }
  function splitHangulToJamos(str) {
    const result = [];
    let jamoString = "";
    let plainJamoString = "";
    for (let char of str) {
      const code = char.charCodeAt(0);
      if (code < 44032 || code > 55203) {
        result.push({ char, type: "non-hangul" });
        jamoString += char;
        plainJamoString += char;
        continue;
      }
      const syllableIndex = code - 44032;
      const cho = Math.floor(syllableIndex / (21 * 28));
      const jung = Math.floor(syllableIndex % (21 * 28) / 28);
      const jong = syllableIndex % 28;
      const jamo = { \uCD08\uC131: CHO[cho], \uC911\uC131: JUNG[jung], \uC885\uC131: JONG[jong] || null };
      result.push(jamo);
      jamoString += jamo.\uCD08\uC131 + jamo.\uC911\uC131 + (jamo.\uC885\uC131 || "");
      plainJamoString += jamo.\uCD08\uC131 + ZWSP + jamo.\uC911\uC131;
      if (jamo.\uC885\uC131) plainJamoString += ZWSP + jamo.\uC885\uC131;
    }
    return { jamoArray: result, jamoString, plainJamoString };
  }
  var N_INSERTION_TRIGGERS = /* @__PURE__ */ new Set(["\uC78E"]);
  function hangulSyllableIndices(ch) {
    const n = ch.charCodeAt(0) - 44032;
    return {
      cho: Math.floor(n / (21 * 28)),
      jung: Math.floor(n % (21 * 28) / 28),
      jong: n % 28
    };
  }
  function composeHangulSyllable(cho, jung, jong = 0) {
    return String.fromCharCode(44032 + (cho * 21 + jung) * 28 + jong);
  }
  function applyNInsertionTriggers(text) {
    return text.replace(/[\uAC00-\uD7A3]+/g, (word) => {
      const chars = [...word];
      if (chars.length < 2) return word;
      const last = chars[chars.length - 1];
      if (!N_INSERTION_TRIGGERS.has(last)) return word;
      const prev = chars[chars.length - 2];
      const prevParts = hangulSyllableIndices(prev);
      if (prevParts.jong === 0) return word;
      const lastParts = hangulSyllableIndices(last);
      if (lastParts.cho !== 11) return word;
      const nip = composeHangulSyllable(2, lastParts.jung, lastParts.jong);
      return chars.slice(0, -1).join("") + nip;
    });
  }
  function applyPronunciationRules(jamoStr) {
    const replaceArr = [
      // ==============================
      // 1. 무효화 처리
      // ==============================
      { p: /\u11a7/g, r: "" },
      // 'ᆧ'(U+11A7) → 제거 (사용되지 않는 종성)
      // ==============================
      // 2. 비음화 (ㄴ, ㅁ, ㅇ)
      // ==============================
      { p: /[\u11b8\u11c1\u11b9\u11b2\u11b5](?=[\u1102\u1106])/g, r: "\u11B7" },
      // 종성 'ᆸ(ㅂ)' 'ᇁ(ㅍ)' 'ᆹ(ㅂㅅ)' 'ᆲ(ㄹㅂ)' 'ᆵ(ㄹㅍ)' + 다음 초성 'ᄂ(ㄴ)' or 'ᄆ(ㅁ)' → 'ᆷ'
      { p: /[\u11ae\u11c0\u11bd\u11be\u11ba\u11bb\u11c2](?=[\u1102\u1106])/g, r: "\u11AB" },
      // 종성 'ᆮ(ㄷ)' 'ᇀ(ㅌ)' 'ᆽ(ㅈ)' 'ᆾ(ㅊ)' 'ᆺ(ㅅ)' 'ᆻ(ㅆ)' 'ᇂ(ㅎ)' + 다음 초성 'ᄂ(ㄴ)' or 'ᄆ(ㅁ)' → 'ᆫ'
      { p: /[\u11a8\u11a9\u11bf\u11aa\u11b0](?=[\u1102\u1106])/g, r: "\u11BC" },
      // 종성 'ᆨ(ㄱ)' 'ᆩ(ㄲ)' 'ᆿ(ㅋ)' 'ᆪ(ㄱㅅ)' 'ᆰ(ㄹㄱ)' + 다음 초성 'ᄂ'/'ᄆ' → 'ᆼ'
      // ==============================
      // 3. 연음/연철
      // ==============================
      { p: /\u11a8\u110b(?=[\u1163\u1164\u1167\u1168\u116d\u1172])/g, r: "\u11BC\u1102" },
      // 'ᆨ' + 'ᄋ' + 중성 'ㅑㅒㅕㅖㅛㅠ' → 'ᆼᄂ' (연음화)
      { p: /\u11af\u110b(?=[\u1163\u1164\u1167\u1168\u116d\u1172])/g, r: "\u11AF\u1105" },
      // 'ᆯ' + 'ᄋ' + 중성 위와 같음 → 'ᆯᄅ'
      { p: /[\u11a8\u11bc]\u1105/g, r: "\u11BC\u1102" },
      // 'ᆨ(ㄱ)', 'ᆼ(ㅇ)' + 'ᄅ(ㄹ)' → 'ᆼᄂ'
      { p: /\u11ab\u1105(?=\u1169)/g, r: "\u11AB\u1102" },
      // 'ᆫ(ㄴ)' + 'ᄅ' + 중성 'ㅗ' → 'ᆫᄂ'
      { p: /\u11af\u1102|\u11ab\u1105/g, r: "\u11AF\u1105" },
      // 'ᆯ(ㄹ)' + 'ᄂ(ㄴ)', 'ᆫ(ㄴ)' + 'ᄅ(ㄹ)' → 'ᆯᄅ'
      { p: /[\u11b7\u11b8]\u1105/g, r: "\u11B7\u1102" },
      // 'ᆷ(ㅁ)', 'ᆸ(ㅂ)' + 'ᄅ' → 'ᆷᄂ'
      { p: /\u11b0\u1105/g, r: "\u11A8\u1105" },
      // 'ᆰ(ㄹㄱ)' + 'ᄅ' → 'ᆨᄅ'
      // ==============================
      // 4. 격음화 / 자음군 분해
      // ==============================
      { p: /\u11a8\u110f/g, r: "\u11A8-\u110F" },
      // 'ᆨ' + 'ᄏ' → 'ᆨ-ᄏ'
      { p: /\u11b8\u1111/g, r: "\u11B8-\u1111" },
      // 'ᆸ' + 'ᄑ' → 'ᆸ-ᄑ'
      { p: /\u11ae\u1110/g, r: "\u11AE-\u1110" },
      // 'ᆮ' + 'ᄐ' → 'ᆮ-ᄐ'
      // ==============================
      // 5. 복합 종성(자음군) + 'ᄋ' 모음 연음 처리 (표준발음법 14항)
      //    뒤 자음만 다음 음절 초성으로 옮겨감. 분해보다 먼저 적용해야
      //    이중종성 dedup 규칙으로 자음이 잘못 사라지지 않는다.
      //    예: 닭이[달기] → ᆰᄋ → ᆯᄀ → "dalgi"
      //        잃어[이러] → ᆶᄋ → ᆯᄋ → 후속 연음으로 ᄅ → "ireo"
      //    (된소리는 표기에 반영하지 않음 — 넋이[넉씨] → "neoksi")
      // ==============================
      { p: /\u11aa\u110b/g, r: "\u11A8\u1109" },
      // ᆪ + 'ᄋ' → ᆨ + 'ᄉ' (넋이 → 넉시)
      { p: /\u11ac\u110b/g, r: "\u11AB\u110C" },
      // ᆬ + 'ᄋ' → ᆫ + 'ᄌ' (앉아 → 안자)
      { p: /\u11ad\u110b/g, r: "\u11AB\u110B" },
      // ᆭ + 'ᄋ' → ᆫ + 'ᄋ' (ㅎ만 탈락; 일관성)
      { p: /\u11b0\u110b/g, r: "\u11AF\u1100" },
      // ᆰ + 'ᄋ' → ᆯ + 'ᄀ' (닭이 → 달기)
      { p: /\u11b1\u110b/g, r: "\u11AF\u1106" },
      // ᆱ + 'ᄋ' → ᆯ + 'ᄆ' (삶이 → 살미)
      { p: /\u11b2\u110b/g, r: "\u11AF\u1107" },
      // ᆲ + 'ᄋ' → ᆯ + 'ᄇ' (밟아 → 발바)
      { p: /\u11b3\u110b/g, r: "\u11AF\u1109" },
      // ᆳ + 'ᄋ' → ᆯ + 'ᄉ' (곬이 → 골시)
      { p: /\u11b4\u110b/g, r: "\u11AF\u1110" },
      // ᆴ + 'ᄋ' → ᆯ + 'ᄐ' (핥아 → 할타)
      { p: /\u11b5\u110b/g, r: "\u11AF\u1111" },
      // ᆵ + 'ᄋ' → ᆯ + 'ᄑ' (읊어 → 을퍼)
      { p: /\u11b6\u110b/g, r: "\u11AF\u110B" },
      // ᆶ + 'ᄋ' → ᆯ + 'ᄋ' (잃어 → 이러; ㅎ만 탈락)
      { p: /\u11b9\u110b/g, r: "\u11B8\u1109" },
      // ᆹ + 'ᄋ' → ᆸ + 'ᄉ' (값이 → 갑시)
      // ==============================
      // 5b. 밟- 어간 예외 (표준발음법 제10항 예외)
      //    'ㄼ' 받침은 일반적으로 [ㄹ]로 발음되지만, '밟-' 어간은 자음 앞에서 [ㅂ]로 발음.
      //    예: 밟다[밥따] → bapda, 밟지[밥찌] → bapji, 밟고[밥꼬] → bapgo, 밟는[밤는] → bamneun (비음화 우선)
      //    위 5번 규칙으로 'ᆲ+ᄋ' (밟아) 케이스는 이미 처리됨.
      // ==============================
      { p: /\u1107\u1161\u11b2(?=[\u1100-\u110A\u110C-\u1112])/g, r: "\u1107\u1161\u11B8" },
      // ==============================
      // 6. 복합 종성 분해 (자음군 단순화)
      //    분해 순서: 받침 위치에서 [표준 발음법상 남는 자음]을 첫 자모로 둠.
      //    뒤이은 이중종성 dedup 규칙으로 두 번째 자모가 떨어져 나가도록 함.
      //    (예: 흙[흑] → ᆨᆯ → ᆨ, 삶[삼] → ᆷᆯ → ᆷ, 읊[읍] → ᇁᆯ → ᇁ)
      // ==============================
      { p: /\u11aa/g, r: "\u11A8\u11BA" },
      // 'ᆪ(ㄱㅅ)' → [ㄱ] 우세
      { p: /\u11ac/g, r: "\u11AB\u11BD" },
      // 'ᆬ(ㄴㅈ)' → [ㄴ] 우세
      { p: /\u11ad/g, r: "\u11AB\u11C2" },
      // 'ᆭ(ㄴㅎ)' → [ㄴ] 우세
      { p: /\u11b0/g, r: "\u11A8\u11AF" },
      // 'ᆰ(ㄹㄱ)' → [ㄱ] 우세 (예: 흙→heuk)
      { p: /\u11b1/g, r: "\u11B7\u11AF" },
      // 'ᆱ(ㄹㅁ)' → [ㅁ] 우세 (예: 삶→sam)
      { p: /\u11b2/g, r: "\u11AF\u11B8" },
      // 'ᆲ(ㄹㅂ)' → [ㄹ] 우세 (밟- 예외 [ㅂ]는 형태소 정보 필요)
      { p: /\u11b3/g, r: "\u11AF\u11BA" },
      // 'ᆳ(ㄹㅅ)' → [ㄹ] 우세
      { p: /\u11b4/g, r: "\u11AF\u11C0" },
      // 'ᆴ(ㄹㅌ)' → [ㄹ] 우세
      { p: /\u11b5/g, r: "\u11C1\u11AF" },
      // 'ᆵ(ㄹㅍ)' → [ㅂ] 우세 (예: 읊→eup)
      { p: /\u11b6/g, r: "\u11AF\u11C2" },
      // 'ᆶ(ㄹㅎ)' → [ㄹ] 우세 (모음 앞은 위 5단계에서 선처리)
      { p: /\u11b9/g, r: "\u11B8\u11BA" },
      // 'ᆹ(ㅂㅅ)' → [ㅂ] 우세
      // ==============================
      // 7. 구개음화 (ㄷ/ㅌ + ᄋㅣ → 지/치) + ㄷ+ㅎ+ㅣ → 치 (격음화+구개음화 통합)
      // ==============================
      { p: /\u11ae\u110b\u1175/g, r: "\u110C\u1175" },
      // 'ᆮ' + 'ᄋ' + 'ᅵ' → '지'
      { p: /\u11c0\u110b\u1175/g, r: "\u110E\u1175" },
      // 'ᇀ' + 'ᄋ' + 'ᅵ' → '치'
      // ==============================
      // 7b. ㄷ + ㅎ + ㅣ → 치 (받침 ㄷ + 초성 ㅎ + 중성 ㅣ: 격음화 결과인 ㅌ가 다시 구개음화)
      //     예: 굳히다 → 구치다, 닫히다 → 다치다
      { p: /\u11ae\u1112\u1175/g, r: "\u110E\u1175" },
      // ==============================
      // 8. 연음 / 이음자 제거 (받침 + ᄋ)
      // ==============================
      { p: /\u11a8\u110b/g, r: "\u1100" },
      // 'ᆨ' + 'ᄋ' → 'ᄀ'
      { p: /\u11a9\u110b/g, r: "\u1101" },
      // 'ᆩ' + 'ᄋ' → 'ᄁ'
      { p: /\u11ae\u110b/g, r: "\u1103" },
      // 'ᆮ' + 'ᄋ' → 'ᄃ'
      { p: /\u11af\u110b/g, r: "\u1105" },
      // 'ᆯ' + 'ᄋ' → 'ᄅ'
      { p: /\u11b8\u110b/g, r: "\u1107" },
      // 'ᆸ' + 'ᄋ' → 'ᄇ'
      { p: /\u11ba\u110b/g, r: "\u1109" },
      // 'ᆺ' + 'ᄋ' → 'ᄉ'
      { p: /\u11bb\u110b/g, r: "\u110A" },
      // 'ᆻ' + 'ᄋ' → 'ᄊ'
      { p: /\u11bd\u110b/g, r: "\u110C" },
      // 'ᆽ' + 'ᄋ' → 'ᄌ'
      { p: /\u11be\u110b/g, r: "\u110E" },
      // 'ᆾ' + 'ᄋ' → 'ᄎ'
      { p: /\u11c2\u110b/g, r: "" },
      // 'ᇂ' + 'ᄋ' → 제거
      // ==============================
      // 9. 거센소리되기 (Aspiration) — ROMANIZE_RULE 4 기본 정책
      //    체언 예외(묵호→Mukho, 집현전→Jiphyeonjeon)는 형태소 분석 없이는 분리 불가하므로
      //    일관되게 단일 격음(k/t/p/ch)으로 처리. 표준 발음 결과 기준.
      // ==============================
      { p: /\u11c2\u1100|\u11a8\u1112/g, r: "\u110F" },
      // 'ᇂ'+'ᄀ' or 'ᆨ'+'ᄒ' → 'ᄏ' (좋고→joko)
      { p: /\u11c2\u1103|\u11ae\u1112/g, r: "\u1110" },
      // 'ᇂ'+'ᄃ' or 'ᆮ'+'ᄒ' → 'ᄐ' (놓다→nota)
      { p: /\u11c2\u110c|\u11bd\u1112/g, r: "\u110E" },
      // 'ᇂ'+'ᄌ' or 'ᆽ'+'ᄒ' → 'ᄎ' (낳지→nachi, 맞히다→machida)
      { p: /\u11c2\u1107/g, r: "\u1107" },
      // 'ᇂ'+'ᄇ' → 'ᄇ'
      { p: /\u11b8\u1112/g, r: "\u1111" },
      // 'ᆸ'+'ᄒ' → 'ᄑ' (잡혀→japyeo)
      // ==============================
      // 10. 특수 처리 및 최종 정리
      // ==============================
      { p: /\u11af\u1105/g, r: "ll" },
      // 'ᆯ' + 'ᄅ' → ll
      { p: /\u11c2(?!\s|$)/g, r: "" },
      // 'ᇂ' (종성) 단독 → 제거
      { p: /([\u11a8-\u11c2])([\u11a8-\u11c2])/g, r: "$1" }
      // 이중 종성 제거 (자음군 단순화 마무리)
    ];
    for (const { p, r } of replaceArr) {
      jamoStr = jamoStr.replace(p, r);
    }
    return jamoStr;
  }
  var ROMAN_MAP_STD = {
    "\u1100": "g",
    "\u1101": "kk",
    "\u1102": "n",
    "\u1103": "d",
    "\u1104": "tt",
    "\u1105": "r",
    "\u1106": "m",
    "\u1107": "b",
    "\u1108": "pp",
    "\u1109": "s",
    "\u110A": "ss",
    "\u110B": "",
    "\u110C": "j",
    "\u110D": "jj",
    "\u110E": "ch",
    "\u110F": "k",
    "\u1110": "t",
    "\u1111": "p",
    "\u1112": "h",
    "\u1161": "a",
    "\u1162": "ae",
    "\u1163": "ya",
    "\u1164": "yae",
    "\u1165": "eo",
    "\u1166": "e",
    "\u1167": "yeo",
    "\u1168": "ye",
    "\u1169": "o",
    "\u116A": "wa",
    "\u116B": "wae",
    "\u116C": "oe",
    "\u116D": "yo",
    "\u116E": "u",
    "\u116F": "wo",
    "\u1170": "we",
    "\u1171": "wi",
    "\u1172": "yu",
    "\u1173": "eu",
    "\u1174": "ui",
    "\u1175": "i",
    "\u11A8": "k",
    "\u11A9": "k",
    "\u11AA": "k",
    "\u11AB": "n",
    "\u11AC": "n",
    "\u11AD": "n",
    "\u11AE": "t",
    "\u11AF": "l",
    "\u11B0": "k",
    "\u11B1": "m",
    "\u11B2": "p",
    "\u11B3": "t",
    "\u11B4": "t",
    "\u11B5": "p",
    "\u11B6": "l",
    "\u11B7": "m",
    "\u11B8": "p",
    "\u11B9": "p",
    "\u11BA": "t",
    "\u11BB": "t",
    "\u11BC": "ng",
    "\u11BD": "t",
    "\u11BE": "t",
    "\u11BF": "k",
    "\u11C0": "t",
    "\u11C1": "p",
    "\u11C2": "t"
  };
  var ROMAN_MAP_LITERAL = {
    ...ROMAN_MAP_STD,
    "\u11AE": "d",
    "\u11C2": "h"
  };
  function applyRomanMapping(jamoStr, map = ROMAN_MAP_STD) {
    return [...jamoStr].map((ch) => {
      var _a5;
      return (_a5 = map[ch]) != null ? _a5 : ch;
    }).join("");
  }
  var CHO_RANGE = [4352, 4370];
  var JUNG_RANGE = [4449, 4469];
  var JONG_RANGE = [4520, 4546];
  function inRange(code, [lo, hi]) {
    return code >= lo && code <= hi;
  }
  function regroupJamosToSyllables(jamoStr) {
    const groups = [];
    let i = 0;
    while (i < jamoStr.length) {
      const ch = jamoStr[i];
      const code = ch.charCodeAt(0);
      if (inRange(code, CHO_RANGE) && i + 1 < jamoStr.length && inRange(jamoStr.charCodeAt(i + 1), JUNG_RANGE)) {
        const cho = ch;
        const jung = jamoStr[i + 1];
        let jong = "";
        let step = 2;
        if (i + 2 < jamoStr.length && inRange(jamoStr.charCodeAt(i + 2), JONG_RANGE)) {
          jong = jamoStr[i + 2];
          step = 3;
        }
        groups.push({ type: "syllable", cho, jung, jong });
        i += step;
        continue;
      }
      groups.push({ type: "other", char: ch });
      i++;
    }
    return groups;
  }
  function romanizeGroup(g, map) {
    var _a5, _b, _c, _d;
    if (g.type === "syllable") {
      return ((_a5 = map[g.cho]) != null ? _a5 : "") + ((_b = map[g.jung]) != null ? _b : "") + (g.jong ? (_c = map[g.jong]) != null ? _c : "" : "");
    }
    return (_d = map[g.char]) != null ? _d : g.char;
  }
  function needsHyphen(prev, cur) {
    if (!prev || !cur || prev.type !== "syllable" || cur.type !== "syllable") return false;
    const prevJong = prev.jong;
    const curCho = cur.cho;
    if (prevJong === "\u11BC" && curCho === "\u110B") return true;
    if (prevJong === "\u11AB" && curCho === "\u1100") return true;
    if (!prevJong && curCho === "\u110B") return true;
    return false;
  }
  function applyRomanMappingWithHyphen(jamoStr, map = ROMAN_MAP_STD) {
    const groups = regroupJamosToSyllables(jamoStr);
    let out = "";
    for (let i = 0; i < groups.length; i++) {
      const cur = groups[i];
      if (i > 0 && needsHyphen(groups[i - 1], cur)) {
        if (!out.endsWith("-")) out += "-";
      }
      out += romanizeGroup(cur, map);
    }
    return out;
  }
  var DICT_MARK = "";
  var DICT_PATTERN = /\u0001(\d+)\u0001/g;
  var _customDictionaryStore = {};
  function _isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function applyCustomDictionary(text, dict) {
    if (!dict) return { text, values: [] };
    const keys = Object.keys(dict).filter((k) => k && k.length > 0).sort((a, b) => b.length - a.length);
    if (keys.length === 0) return { text, values: [] };
    const values = [];
    for (const key of keys) {
      const value = dict[key];
      let pos = 0;
      while (true) {
        const idx = text.indexOf(key, pos);
        if (idx === -1) break;
        const placeholder = `${DICT_MARK}${values.length}${DICT_MARK}`;
        values.push(value);
        text = text.slice(0, idx) + placeholder + text.slice(idx + key.length);
        pos = idx + placeholder.length;
      }
    }
    return { text, values };
  }
  function restoreCustomDictionary(text, values) {
    if (!values || values.length === 0) return text;
    return text.replace(DICT_PATTERN, (_, n) => {
      const i = parseInt(n, 10);
      return i >= 0 && i < values.length ? values[i] : "";
    });
  }
  function _resolveEffectiveDictionary(useCustomDictionary, customDictionary) {
    const internal = useCustomDictionary ? _customDictionaryStore : null;
    if (!internal && !_isPlainObject(customDictionary)) return null;
    const out = internal ? { ...internal } : {};
    if (_isPlainObject(customDictionary)) Object.assign(out, customDictionary);
    return out;
  }
  function romanize(str, {
    usePronunciationRules = true,
    casingOption = "lowercase",
    useHyphen = false,
    useCustomDictionary = true,
    customDictionary
  } = {}) {
    const effectiveDict = _resolveEffectiveDictionary(useCustomDictionary, customDictionary);
    const { text: prepped, values } = applyCustomDictionary(str, effectiveDict);
    const textForJamo = usePronunciationRules ? applyNInsertionTriggers(prepped) : prepped;
    const { jamoString } = splitHangulToJamos(textForJamo);
    const replaced = usePronunciationRules ? applyPronunciationRules(jamoString) : jamoString;
    const map = usePronunciationRules ? ROMAN_MAP_STD : ROMAN_MAP_LITERAL;
    const romanized = useHyphen ? applyRomanMappingWithHyphen(replaced, map) : applyRomanMapping(replaced, map);
    const cased = formatRoman(romanized, casingOption);
    return restoreCustomDictionary(cased, values);
  }

  // src/index.js
  var {
    core,
    event,
    input,
    console,
    menu,
    mpv,
    overlay,
    sidebar,
    http,
    file,
    utils,
    preferences
  } = iina;
  var GOOGLE_TRANSLATE_CLIENT = "dict-chrome-ex";
  console.log("Polyscript Plugin: Restoring to the last working state.");
  var lastSubtitleText = "";
  var overlayLoaded = false;
  var iinaWindowLoaded = false;
  var translatingFile = false;
  var googleTranslationCooldownUntil = 0;
  var GOOGLE_TRANSLATION_COOLDOWN_MS = 2 * 60 * 1e3;
  var retranslateWhenFree = false;
  var lastRenderedText = "";
  var lastOriginalText = "";
  var lastOriginalCueToken = "";
  var lastOriginalSourceText = "";
  var showTransliteration = true;
  var translitCache = /* @__PURE__ */ new Map();
  var translitPending = /* @__PURE__ */ new Set();
  var translitTokenUpgradeAttempted = /* @__PURE__ */ new Set();
  var translitCharCache = /* @__PURE__ */ new Map();
  var translitPrefetchRunning = false;
  var lastAnimatedCueToken = "";
  var dictCache = /* @__PURE__ */ new Map();
  var dictPending = /* @__PURE__ */ new Set();
  var wordInfoQueue = [];
  var wordInfoActive = 0;
  var WORD_INFO_CONCURRENCY = 1;
  var DICT_PREFETCH_LIMIT = 4;
  var lineTranslationCache = /* @__PURE__ */ new Map();
  var lineTranslationPending = /* @__PURE__ */ new Set();
  var lineTranslationQueue = [];
  var lineTranslationQueued = /* @__PURE__ */ new Set();
  var lineTranslationActive = 0;
  var lineTranslationGeneration = 0;
  var secondaryTranslationCache = /* @__PURE__ */ new Map();
  var secondaryTranslationPending = /* @__PURE__ */ new Set();
  var exactTimelineWindowGeneration = 0;
  var exactTimelineWindowAnchorIndex = -1;
  var exactTimelineWindowActive = false;
  var exactTimelineFullFileTranslationRequestKey = "";
  var usingFullFileTranslation = false;
  var showedLineTranslateOsd = false;
  var targetLang = preferences && typeof preferences.get === "function" && preferences.get("targetLang") || "en";
  var _a;
  var secondaryTargetLang = String(((_a = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a.call(preferences, "secondaryTargetLang")) || "").trim();
  var sentenceMode = coerceBoolean(
    preferences && typeof preferences.get === "function" && preferences.get("sentenceMode") || false,
    false
  );
  var subtitleEntries = null;
  var sourceSubtitleEntries = null;
  var lastActiveSubtitleIndex = -1;
  var lastSourceSubtitleIndex = -1;
  var _a2;
  var polyscriptEnabledRaw = (_a2 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a2.call(preferences, "polyscriptEnabled");
  var polyscriptEnabled = coerceBoolean(polyscriptEnabledRaw, true);
  var subtitlePollTimer = null;
  var subtitleEntriesSourceKey = "";
  var sourceSubtitleEntriesSourceKey = "";
  var BASE_MIN_SUB_DISPLAY_MS = 800;
  var PER_CHAR_MS = 30;
  var MAX_MIN_SUB_DISPLAY_MS = 3500;
  var FILE_TIMELINE_SUBTITLE_POLL_MS = 8;
  var FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS = 120;
  var LIVE_SUBTITLE_POLL_MS = 100;
  function contentAwareMinDisplay(text) {
    const len = (text || "").length;
    return Math.min(BASE_MIN_SUB_DISPLAY_MS + len * PER_CHAR_MS, MAX_MIN_SUB_DISPLAY_MS);
  }
  function hashString(value) {
    const input = String(value || "");
    let hash = 5381;
    for (let i = 0; i < input.length; i += 1) {
      hash = (hash << 5) + hash ^ input.charCodeAt(i);
    }
    return (hash >>> 0).toString(36);
  }
  function preparedTranslationIsUntranslated(cachedEntries, sourceEntries) {
    var _a5, _b;
    const compared = Math.min(cachedEntries.length, sourceEntries.length);
    if (compared < 8) return false;
    let identical = 0;
    let counted = 0;
    for (let index = 0; index < compared; index += 1) {
      const cached = String(((_a5 = cachedEntries[index]) == null ? void 0 : _a5.content) || "").trim();
      const source = String(((_b = sourceEntries[index]) == null ? void 0 : _b.content) || "").trim();
      if (source.length < 12) continue;
      counted += 1;
      if (cached === source) identical += 1;
    }
    return counted >= 8 && identical / counted > 0.8;
  }
  function preparedTranslationLooksCorrupt(text) {
    const raw = String(text || "");
    if (!raw) return false;
    return /<\s*\|\s*p\s*s\s*_\s*l\s*i\s*n\s*e\s*\|\s*>/i.test(raw) || /P\s*S\s*9\s*9\s*9\s*9\s*1/i.test(raw);
  }
  function buildPreparedSubtitleCachePath(sourceKey) {
    return `/tmp/polyscript_prepared_${hashString(sourceKey)}.srt`;
  }
  var subFirstShownAt = 0;
  var subLastDisplayedText = "";
  var subLastDisplayedSub = null;
  var liveCueSequence = 0;
  var liveCueActive = false;
  var subLastDisplayedCueToken = "";
  var lastSourceOverlayText = "";
  var lastCueSecondarySourceText = "";
  var lastRenderedSourceText = "";
  var lastRenderedCueToken = "";
  var lastNativeSubId = null;
  var pendingRenderText = null;
  var pendingRenderSourceText = "";
  var pendingRenderCueToken = "";
  var renderScheduled = false;
  var currentTranslateJobId = 0;
  var originalSubVisibility = { captured: false, primary: null, secondary: null };
  var lastNativeSubtitleSuppressionMode = "none";
  var lastClickedWord = "";
  var lastOverlayInteractionAt = 0;
  var sentenceResumeTimer = null;
  var sentencePauseToken = 0;
  var sentencePausedByPlugin = false;
  var lastPausedSentenceIndex = -1;
  var sentenceLiveMode = false;
  var sentenceLiveIndex = 0;
  var sentenceLivePendingAccept = false;
  var lastTimePos = null;
  var sourceTrackAutoSelectedForFile = false;
  var sourceTrackSelectionAttempts = 0;
  var lastSourceTrackSelectionAttemptAt = 0;
  var sourceTrackAutoSelectRetryTimer = null;
  var primarySubtitleSelectionVerificationTimer = null;
  var sourceTrackAutoProbeRetryTimer = null;
  var sourceTrackAutoRejectedIds = /* @__PURE__ */ new Set();
  var sourceTrackAutoProbePendingId = null;
  var lastSourceSubId = null;
  var autoPickSourceSubtitlesEnabled = (() => {
    var _a5;
    const raw = (_a5 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a5.call(preferences, "autoPickSourceSubtitles");
    return coerceBoolean(raw, true);
  })();
  var segmentationEnabledSetting = (() => {
    var _a5;
    const raw = (_a5 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a5.call(preferences, "segmentationEnabled");
    return coerceBoolean(raw, true);
  })();
  var hideNativeSubtitleRendering = coerceBoolean(preferences.get("hideNativeSubtitleRendering"), true);
  var showSourceSubtitles = (() => {
    var _a5;
    const raw = (_a5 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a5.call(preferences, "showSourceSubtitles");
    return coerceBoolean(raw, false);
  })();
  var menuForceUpdateScheduled = false;
  function requestMenuForceUpdate() {
    if (menuForceUpdateScheduled) return;
    menuForceUpdateScheduled = true;
    setTimeout(() => {
      menuForceUpdateScheduled = false;
      try {
        menu.forceUpdate();
      } catch (e) {
        console.log(`POLYSCRIPT-ERROR: menu.forceUpdate failed: ${e.message}`);
      }
    }, 0);
  }
  function coerceBoolean(raw, fallback = false) {
    if (typeof raw === "boolean") return raw;
    if (typeof raw === "number") {
      if (raw === 1) return true;
      if (raw === 0) return false;
    }
    if (typeof raw === "string") {
      const normalized = raw.trim().toLowerCase();
      if (!normalized) return false;
      if (normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on") return true;
      if (normalized === "false" || normalized === "0" || normalized === "no" || normalized === "off") return false;
    }
    return fallback;
  }
  function isSafeHttpRequestUrl(raw) {
    const value = String(raw || "").trim();
    if (!value || /\s/.test(value)) return false;
    return /^(https?):\/\/[^\/\s?#]+(?:[\/?#]|$)/i.test(value);
  }
  function safeHttpGet(url, options) {
    const normalized = String(url || "").trim();
    if (!http || !isSafeHttpRequestUrl(normalized)) {
      throw new Error(`Invalid HTTP GET URL: ${normalized}`);
    }
    return http.get(normalized, options);
  }
  function normalizeSentenceSettings(raw = {}) {
    const delay = Number(raw.delay);
    return {
      autoResume: coerceBoolean(raw.autoResume, false),
      delay: Number.isFinite(delay) ? Math.max(0, Math.min(15, delay)) : 2,
    };
  }
  function loadSentenceSettingsFromPreferences() {
    var _a5, _b, _c;
    return normalizeSentenceSettings({
      autoResume: (_a5 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a5.call(preferences, "sentenceAutoResume"),
      delay: (_b = preferences == null ? void 0 : preferences.get) == null ? void 0 : _b.call(preferences, "sentenceAutoResumeDelay"),
    });
  }
  function safeLoadFromPreferences(loader, fallback) {
    try {
      const value = loader();
      return value == null ? fallback : value;
    } catch (e) {
      console.log(`POLYSCRIPT-ERROR: Failed to load settings from preferences: ${e.message}`);
      return fallback;
    }
  }
  var sentenceSettingsCache = safeLoadFromPreferences(loadSentenceSettingsFromPreferences, normalizeSentenceSettings({}));
  var autoLoadSubtitlesEnabled = (() => {
    var _a5;
    const raw = (_a5 = preferences == null ? void 0 : preferences.get) == null ? void 0 : _a5.call(preferences, "autoLoadSubtitles");
    return coerceBoolean(raw, false);
  })();
  var useNativeSubsWhenAvailable = coerceBoolean(preferences.get("useNativeSubsWhenAvailable"), true);
  var usingNativeTargetSubs = false;
  var DICT_LANG = "en";
  var { GOOGLE_TRANSLATE_LANGS, getLanguageLabel: sharedGetLanguageLabel, resolveLanguageInput: sharedResolveLanguageInput } = require_language_tables();
  var {
    GOOGLE_TRANSLATE_SEPARATOR: SHARED_GT_SEPARATOR,
    splitBulkTranslationByMarkers: sharedSplitBulkTranslation,
    chunkTextsForGoogle: sharedChunkTextsForGoogle
  } = require_translation_helpers();
  if (!GOOGLE_TRANSLATE_LANGS[targetLang]) {
    targetLang = "en";
  }
  function getLangLabel(code) {
    return sharedGetLanguageLabel(code);
  }
  function resolveLanguageInput(input) {
    return sharedResolveLanguageInput(input);
  }
  function isSegmentationEnabled() {
    return segmentationEnabledSetting;
  }
  function subtitleColor(property, fallback) {
    const value = safeGetString(property);
    if (!value) return fallback;
    if (/^#[0-9a-f]{8}$/i.test(value)) return "#" + value.slice(3) + value.slice(1, 3);
    if (/^#[0-9a-f]{6}$/i.test(value)) return value;
    const channels = value.split("/").map(Number);
    if ((channels.length === 3 || channels.length === 4) &&
        channels.every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
      const rgb = channels.slice(0, 3).map(n => Math.round(n * 255));
      return 'rgba(' + rgb.join(', ') + ', ' + (channels.length === 4 ? channels[3] : 1) + ')';
    }
    return fallback;
  }
  function subtitleFontFamily() {
    const family = safeGetString("sub-font");
    const fallback = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    if (!family || /[`$\\\x00-\x1f]/.test(family)) return fallback;
    if (/^(sans-serif|serif|monospace|system-ui)$/i.test(family)) return family;
    return '"' + family.replace(/"/g, "") + '", ' + fallback;
  }
  function readPlayerAppearance() {
    const size = safeGetNumber("sub-font-size");
    const scale = safeGetNumber("sub-scale");
    const fontSize = size * (scale > 0 ? scale : 1);
    // mpv's scaled pixels are relative to a 720-pixel-high window.
    const fixed = safeGetBoolean("sub-scale-by-window") === false;
    const length = n => fixed ? n + "px" : Number((n / 7.2).toFixed(5)) + "vh";
    const style = safeGetString("sub-border-style");
    const outline = subtitleColor("sub-outline-color", "#000000");
    const back = subtitleColor("sub-back-color", "transparent");
    const shadow = subtitleColor("sub-shadow-color", back);
    const offset = safeGetNumber("sub-shadow-offset") || 0;
    const width = Math.max(0, safeGetNumber("sub-outline-size") || 0);
    const box = style === "opaque-box" || style === "background-box";
    const position = safeGetNumber("sub-pos");
    const margin = length(safeGetNumber("sub-margin-y") || 0);
    const align = safeGetString("sub-align-y");
    let placement = "";
    if (Number.isFinite(position)) {
      const shift = Number((100 - position).toFixed(4));
      if (align === "top") placement = `top:max(0px, calc(${margin} - ${shift}vh));bottom:auto;`;
      else if (align === "center") placement = `top:${50 - shift}vh;bottom:auto;transform:translateY(-50%);`;
      else placement = `bottom:calc(${shift}vh + ${margin});top:auto;`;
    }
    const horizontal = safeGetString("sub-align-x");
    // mpv defaults the secondary track to 0. Keep the paired overlay layout
    // there, and honor a custom vertical position from IINA.
    const second = safeGetNumber("secondary-sub-pos");
    const secondaryPlacement = second > 0 && second <= 100
      ? `position:fixed; top:${second}vh; transform:translateY(-${second}%); max-width:100%;`
      : "";
    return {
      primary: size > 0 ? length(fontSize) : "inherit", translit: size > 0 ? length(fontSize * 0.4) : "0.4em",
      family: subtitleFontFamily(),
      weight: safeGetBoolean("sub-bold") ? 700 : 400,
      italic: safeGetBoolean("sub-italic") ? "italic" : "normal",
      color: subtitleColor("sub-color", "#ffffff"),
      background: box ? back : "transparent",
      stroke: style === "opaque-box" ? "0 transparent" : length(width * 2) + " " + outline,
      shadow: offset ? `${length(offset)} ${length(offset)} 0 ${shadow}` : "none",
      placement, secondaryPlacement,
      align: horizontal === "left" || horizontal === "right" ? horizontal : "center",
      marginX: length(safeGetNumber("sub-margin-x") || 0)
    };
  }
  function applyAppearanceSettings() {
    showTransliteration = coerceBoolean(preferences.get("showTransliteration"), true);
    const playerStyle = readPlayerAppearance();
    const { align } = playerStyle;
    overlay.setStyle(`
      .ps-container {
        position: fixed;
        ${playerStyle.placement || "bottom:0;"}
        left: ${playerStyle.marginX};
        right: ${playerStyle.marginX};
        display: flex;
        flex-direction: column;
        align-items: ${align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center"};
        gap: 2px;
        text-align: ${align};
        font-size: ${playerStyle.primary};
        font-family: ${playerStyle.family};
        font-weight: ${playerStyle.weight};
        font-style: ${playerStyle.italic};
        color: ${playerStyle.color};
        text-shadow: ${playerStyle.shadow};
        -webkit-text-stroke: ${playerStyle.stroke};
        paint-order: stroke fill;
        /* Avoid WebKit miter spikes on sharp glyphs such as w and и. */
        stroke-linejoin: round;
        stroke-miterlimit: 1;
        pointer-events: none;
        user-select: text;
      }
      /* One shared backdrop for the whole cue stack (primary + secondary lines) instead of
         a separate pill per line: stable edges within a cue, softer presence over picture. */
      .ps-backdrop {
        background: ${playerStyle.background};
        display: flex;
        flex-direction: column;
        align-items: ${align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center"};
        gap: 6px;
        max-width: 100%;
        pointer-events: auto;
      }
      @keyframes ps-cue-in {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .ps-backdrop.ps-enter {
        animation: ps-cue-in 140ms ease-out;
      }
      @media (prefers-reduced-motion: reduce) {
        .ps-backdrop.ps-enter { animation: none; }
      }
      .ps-line {
        display: block;
        width: fit-content;
        background: transparent;
        padding: 0;
        margin: 0;
        border-radius: 6px;
        pointer-events: auto;
        cursor: default;
      }
      .ps-definition-subtitle { ${playerStyle.secondaryPlacement} }
      .ps-line-source {
        white-space: pre-line;
        font-size: 0.82em;
        opacity: 0.88;
      }
      .ps-word-container {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        margin: 0 2px;
        vertical-align: bottom;
        position: relative;
        pointer-events: auto;
      }
      /* Segmentation OFF: word containers remain for click/dictionary interaction, but all
         visual grouping is removed so the line reads as natural, unbroken subtitles. */
      .ps-container[data-segmentation="off"] .ps-word-container {
        margin: 0;
      }
      .ps-container[data-segmentation="off"] .ps-word {
        padding: 0;
      }
      .ps-word-container[data-open="true"]::before {
        content: "";
        position: absolute;
        left: -18px;
        right: -18px;
        bottom: 100%;
        height: 18px;
        pointer-events: auto;
      }
      .ps-transliteration {
        font-size: ${playerStyle.translit};
        color: #fcd34d;
        /* Match ruby rt line-height exactly: flat words and ruby words sit in the same line,
           and differing line boxes made their readings jump up/down relative to each other.
           Fixed height reserves the reading row even when empty/hidden, so a late-arriving
           reading fills in place instead of shifting the base text. */
        line-height: 1.15;
        height: 1.15em;
        overflow: hidden;
        /* No bottom margin: pill readings must share ruby rt's exact baseline, or
           flat-only words (e.g. \u6211\u4EEC -> w\u01D2men) visibly float above their neighbours. */
        margin-bottom: 0;
        font-weight: 500;
        opacity: 0.9;
        display: ${showTransliteration ? "block" : "none"};
      }
      /* Per-character ruby: reading sits directly above each character,
         matching the amber transliteration color the plugin has always used. */
      .ps-speaker {
        appearance: none; display: inline-flex; vertical-align: middle;
        width: max(14px, 1.15em); height: max(14px, 1.15em);
        margin: 0 0 0 0.22em; padding: 0; border: 0;
        color: inherit; background: transparent; font: inherit;
        cursor: pointer; pointer-events: auto;
      }
      .ps-tooltip .ps-speaker *, .ps-speaker * { pointer-events: none; }
      .ps-speaker svg { width: 100%; height: 100%; }
      .ps-word ruby { ruby-align: center; }
      .ps-word ruby rt {
        font-size: ${playerStyle.translit};
        color: #fcd34d;
        /* The subtitle's own emphasis wraps the whole word, ruby included. The reading is ours,
           not the author's, and italic romanisation at this size is hard to scan \u2014 opt it out. */
        font-style: normal;
        font-weight: 500;
        opacity: 0.9;
        line-height: 1.15;
        display: ${showTransliteration ? "ruby-text" : "none"};
      }
      .ps-word {
        cursor: pointer;
        padding: 0 2px;
        border-radius: 2px;
        position: relative;
        display: inline-block;
      }
      .ps-tooltip {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-style: normal;
        font-weight: 500;
        text-shadow: none;
        -webkit-text-stroke: 0;
        position: absolute;
        bottom: 110%;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(15, 15, 15, 0.95);
        color: #f8fafc;
        padding: 10px 12px;
        border-radius: 8px;
        font-size: 12px;
        line-height: 1.3;
        min-width: 180px;
        max-width: 320px;
        max-height: min(62vh, 520px);
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        overflow: auto;
        transition: opacity 0.14s ease, visibility 0.14s ease;
        z-index: 9999;
        text-align: left;
        border: 1px solid rgba(148, 163, 184, 0.35);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
        overscroll-behavior: contain;
      }
      .ps-tooltip * {
        pointer-events: auto;
      }
      .ps-word-container[data-open="true"] .ps-tooltip {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
      }
      .ps-word-container[data-open="true"] .ps-word {
        background: rgba(255,255,255,0.2);
        color: #4ade80;
      }
      .ps-dict-word {
        font-size: 14px;
        font-weight: 700;
        color: #f8fafc;
      }
      .ps-dict-translit {
        font-size: 12px;
        font-style: italic;
        color: #fcd34d;
        margin-top: 2px;
      }
      .ps-dict-section {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid rgba(148, 163, 184, 0.2);
      }
      .ps-dict-pos {
        font-size: 10px;
        font-weight: 700;
        color: #9ca3af;
        text-transform: uppercase;
        margin-top: 6px;
        margin-bottom: 2px;
      }
      .ps-dict-def {
        font-size: 12px;
        color: #e5e7eb;
        margin-top: 2px;
      }
      .ps-dict-example {
        font-size: 11px;
        font-style: italic;
        color: #94a3b8;
        margin-top: 2px;
        margin-left: 8px;
        border-left: 2px solid rgba(148, 163, 184, 0.3);
        padding-left: 6px;
      }
      .ps-dict-translation {
        font-size: 12px;
        color: #93c5fd;
        font-weight: 600;
        margin-top: 4px;
      }
      .ps-dict-details-body {
        margin-top: 8px;
      }
      .ps-dict-links {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }
      .ps-dict-link {
        display: inline-flex;
        align-items: center;
        padding: 4px 8px;
        border-radius: 999px;
        background: rgba(255,255,255,0.08);
        border: 1px solid rgba(148, 163, 184, 0.24);
        color: #e2e8f0;
        font-size: 10px;
        font-weight: 700;
        text-decoration: none;
        white-space: nowrap;
      }
      .ps-dict-link:hover {
        background: rgba(99, 102, 241, 0.18);
        border-color: rgba(129, 140, 248, 0.42);
        color: #ffffff;
      }
      .ps-muted { color: #aaa; }
    `);
  }
  function clearTranslationCaches() {
    translitCache.clear();
    translitPending.clear();
    dictCache.clear();
    dictPending.clear();
    lineTranslationCache.clear();
    lineTranslationPending.clear();
    lineTranslationQueue.length = 0;
    lineTranslationQueued.clear();
    secondaryTranslationCache.clear();
    secondaryTranslationPending.clear();
    lineTranslationGeneration += 1;
    exactTimelineWindowGeneration += 1;
    exactTimelineWindowAnchorIndex = -1;
    exactTimelineWindowActive = false;
    exactTimelineFullFileTranslationRequestKey = "";
    if (Array.isArray(subtitleEntries)) {
      subtitleEntries.forEach((entry) => {
        if (entry && typeof entry === "object") {
          delete entry.translatedContent;
        }
      });
    }
    resetCueTracking();
    lastRenderedText = "";
    lastRenderedSourceText = "";
    lastRenderedCueToken = "";
    lastOriginalText = "";
    lastOriginalCueToken = "";
    lastOriginalSourceText = "";
    showedLineTranslateOsd = false;
    usingNativeTargetSubs = false;
  }
  var MAIN_PUMP_INTERVAL_MS = 16;
  var pumpRenderDueAt = 0;
  var pumpTranslitSaveDueAt = 0;
  var pumpDictRefreshDueAt = 0;
  var pumpSleepers = [];
  function runMainPump() {
    const now = Date.now();
    if (pumpRenderDueAt && now >= pumpRenderDueAt) {
      pumpRenderDueAt = 0;
      try {
        runPendingRender();
      } catch (error) {
        console.log(`POLYSCRIPT-WARN: pump render failed: ${String((error == null ? void 0 : error.message) || error)}`);
      }
    }
    if (pumpDictRefreshDueAt && now >= pumpDictRefreshDueAt) {
      pumpDictRefreshDueAt = 0;
      try {
        if (lastRenderedText && Date.now() - lastOverlayInteractionAt >= 320) {
          scheduleRender(lastRenderedText);
        }
      } catch (_) {
      }
    }
    if (pumpTranslitSaveDueAt && now >= pumpTranslitSaveDueAt) {
      pumpTranslitSaveDueAt = 0;
      try {
        saveTranslitCachesNow();
      } catch (_) {
      }
    }
    if (pumpSleepers.length) {
      for (let i = pumpSleepers.length - 1; i >= 0; i -= 1) {
        if (now >= pumpSleepers[i].dueAt) {
          const [sleeper] = pumpSleepers.splice(i, 1);
          try {
            sleeper.resolve();
          } catch (_) {
          }
        }
      }
    }
  }
  setInterval(runMainPump, MAIN_PUMP_INTERVAL_MS);
  function runPendingRender() {
    renderScheduled = false;
    const toRender = pendingRenderText;
    const sourceText = pendingRenderSourceText;
    const cueToken = pendingRenderCueToken;
    pendingRenderText = null;
    pendingRenderSourceText = "";
    pendingRenderCueToken = "";
    if (cueToken && cueToken !== subLastDisplayedCueToken) return;
    if (toRender) renderSubtitleOverlay(toRender, sourceText);
  }
  function scheduleRender(text, options = {}) {
    if (!text) return;
    const textString = String(text || "");
    pendingRenderText = text;
    pendingRenderSourceText = typeof options.sourceText === "string" ? options.sourceText : textString === lastRenderedText ? lastRenderedSourceText : "";
    pendingRenderCueToken = typeof options.cueToken === "string" ? options.cueToken : textString === lastRenderedText ? lastRenderedCueToken : "";
    if (renderScheduled) return;
    renderScheduled = true;
    const delayMs = hasExactSubtitleTimeline() ? 0 : 80;
    pumpRenderDueAt = Date.now() + delayMs;
  }
  function scheduleDictionaryOverlayRefresh() {
    if (!lastRenderedText) return;
    const now = Date.now();
    const elapsed = now - lastOverlayInteractionAt;
    if (elapsed >= 320) {
      scheduleRender(lastRenderedText);
      return;
    }
    pumpDictRefreshDueAt = now + (340 - elapsed);
  }
  function enqueueWordInfo(word) {
    const key = normalizeWord(word);
    if (!key) return;
    if (dictCache.has(key) || dictPending.has(key)) return;
    wordInfoQueue.push(key);
    pumpWordInfoQueue();
  }
  function pumpWordInfoQueue() {
    if (wordInfoActive >= WORD_INFO_CONCURRENCY) return;
    const next = wordInfoQueue.shift();
    if (!next) return;
    wordInfoActive += 1;
    fetchWordInfo(next).catch(() => {
    }).finally(() => {
      wordInfoActive -= 1;
      pumpWordInfoQueue();
    });
  }
  function safeGetNumber(prop) {
    try {
      if (typeof mpv.getNumber === "function") {
        const val = mpv.getNumber(prop);
        return typeof val === "number" ? val : null;
      }
    } catch {
    }
    return null;
  }
  function safeGetBoolean(prop) {
    try {
      if (typeof mpv.getFlag === "function") {
        const val = mpv.getFlag(prop);
        if (typeof val === "boolean") return val;
      }
    } catch {
    }
    try {
      if (typeof mpv.getString === "function") {
        const raw = mpv.getString(prop);
        if (typeof raw === "string" && raw.trim()) {
          return coerceBoolean(raw, null);
        }
      }
    } catch {
    }
    return null;
  }
  function safeGetString(prop) {
    try {
      if (typeof mpv.getString === "function") {
        const raw = mpv.getString(prop);
        return typeof raw === "string" && raw.length ? raw : null;
      }
    } catch {
    }
    return null;
  }
  function safeSetBoolean(prop, value) {
    try {
      if (typeof mpv.set === "function") {
        mpv.set(prop, value ? "yes" : "no");
        return true;
      }
    } catch {
    }
    try {
      if (typeof mpv.set === "function") {
        mpv.set(prop, !!value);
        return true;
      }
    } catch {
    }
    return false;
  }
  function captureSubVisibility() {
    if (originalSubVisibility.captured) return;
    originalSubVisibility.primary = safeGetBoolean("sub-visibility");
    originalSubVisibility.secondary = safeGetBoolean("secondary-sub-visibility");
    originalSubVisibility.captured = true;
  }
  function restoreSubVisibility() {
    if (!originalSubVisibility.captured) return;
    safeSetBoolean("sub-visibility", originalSubVisibility.primary !== false);
    safeSetBoolean("secondary-sub-visibility", originalSubVisibility.secondary !== false);
    originalSubVisibility.captured = false;
  }
  function pickSecondarySourceTrack(excludedTrackId = null) {
    const tracks = listSubtitleTracks().filter((track) => track.id !== excludedTrackId);
    const candidate = pickBestSourceSubtitleTrack(tracks, void 0, { honorSelected: false });
    return candidate && typeof candidate.id === "number" ? candidate : null;
  }
  function syncSourceSubtitleTrack() {
    // IINA owns secondary-sid. Its decoder must stay selected for secondary-sub-text.
    if (!hasExactSubtitleTimeline() || !(showSourceSubtitles || getSecondaryTargetLang())) {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return;
    }
    void ensureSourceSubtitleEntries().then(ok => {
      if (ok && lastRenderedText) pollForSubtitleChanges();
    }).catch(() => {});
  }
  function shouldHideNativeSubtitleRendering() {
    return polyscriptEnabled && overlayLoaded && hideNativeSubtitleRendering;
  }
  var __lastSuppressionResyncAt = 0;
  var __suppressionSettled = false;
  function resetSuppressionResync() {
    __suppressionSettled = false;
    __lastSuppressionResyncAt = 0;
  }
  function maybeResyncNativeSubtitleVisibility() {
    if (__suppressionSettled) return;
    const now = Date.now();
    if (now - __lastSuppressionResyncAt < 1500) return;
    __lastSuppressionResyncAt = now;
    try {
      syncNativeSubtitleVisibility();
      if (lastNativeSubtitleSuppressionMode !== "none") __suppressionSettled = true;
    } catch (_) {
    }
  }
  function syncNativeSubtitleVisibility() {
    // sub-text remains available while hidden. Never overwrite the user's style.
    if (shouldHideNativeSubtitleRendering()) {
      captureSubVisibility();
      lastNativeSubtitleSuppressionMode = "visibility";
      safeSetBoolean("sub-visibility", false);
      safeSetBoolean("secondary-sub-visibility", false);
    } else if (originalSubVisibility.captured) {
      restoreSubVisibility();
      lastNativeSubtitleSuppressionMode = "none";
    }
    if (polyscriptEnabled) syncSourceSubtitleTrack();
  }
  function parseJsonPayload(raw) {
    if (!raw) return null;
    if (typeof raw === "object") return raw;
    try {
      return JSON.parse(String(raw));
    } catch {
      return null;
    }
  }
  async function openUrlExternal(url) {
    const target = String(url || "").trim();
    if (!target || !(utils == null ? void 0 : utils.exec)) return false;
    try {
      await utils.exec("/usr/bin/open", [target]);
      return true;
    } catch {
      return false;
    }
  }
  let pronunciationRequest = 0;
  let pronunciationPlayback = Promise.resolve();
  async function pronounceReading(word) {
    const text = getSpeakableText(word);
    const language = getEffectiveTargetLang();
    if (!text || !polyscriptEnabled) return;
    const id = ++pronunciationRequest;
    const current = () => id === pronunciationRequest && polyscriptEnabled &&
      language === getEffectiveTargetLang();
    const path = `@tmp/reading-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`;
    const url = "https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=" +
      encodeURIComponent(language) + "&q=" + encodeURIComponent(text);
    try {
      await http.download(url, path, {});
      pronunciationPlayback = pronunciationPlayback.catch(() => {}).then(async () => {
        if (!current()) return;
        const result = await utils.exec("/usr/bin/afplay", [utils.resolvePath(path)]);
        if (result.status !== 0) throw Error("Audio playback failed");
      });
      await pronunciationPlayback;
    } catch {
      if (current()) core.osd("Pronunciation unavailable", 1800);
    } finally {
      if (file.exists(path)) file.delete(path);
    }
  }
  function getSentenceSettings() {
    return { ...sentenceSettingsCache };
  }
  function clearSentenceAutoResume(resetPauseState = true) {
    if (sentenceResumeTimer) {
      clearTimeout(sentenceResumeTimer);
      sentenceResumeTimer = null;
    }
    if (resetPauseState) {
      sentencePausedByPlugin = false;
    }
  }
  function handleSentencePause(index) {
    if (!sentenceMode) return;
    if (index === lastPausedSentenceIndex) return;
    lastPausedSentenceIndex = index;
    sentencePauseToken += 1;
    const token = sentencePauseToken;
    sentencePausedByPlugin = true;
    core.pause();
    const settings = getSentenceSettings();
    if (!settings.autoResume) return;
    clearSentenceAutoResume(false);
    const delayMs = Math.max(0, settings.delay * 1e3);
    sentenceResumeTimer = setTimeout(() => {
      var _a5;
      if (token !== sentencePauseToken) return;
      if (!sentenceMode) return;
      if (!sentencePausedByPlugin) return;
      if (!mpv.getFlag("pause")) {
        sentencePausedByPlugin = false;
        return;
      }
      (_a5 = core.resume) == null ? void 0 : _a5.call(core);
      sentencePausedByPlugin = false;
    }, delayMs);
  }
  function setPolyscriptEnabled(nextEnabled, persist = true) {
    var _a5, _b, _c, _d, _e, _f;
    polyscriptEnabled = !!nextEnabled;
    if (persist) saveMenuSetting("polyscriptEnabled", polyscriptEnabled);
    if (!polyscriptEnabled) {
      usingFullFileTranslation = false;
      subtitleEntries = null;
      lastSubtitleText = "";
      lastOriginalText = "";
      lastRenderedText = "";
      resetCueTracking();
      currentTranslateJobId += 1;
      clearSubtitleOverlay();
      try {
        if (lastNativeSubId != null) {
          setPrimarySubtitleTrack(lastNativeSubId);
        }
      } catch {
      }
      syncNativeSubtitleVisibility();
      try {
        (_c = overlay == null ? void 0 : overlay.setOpacity) == null ? void 0 : _c.call(overlay, 0);
        (_d = overlay == null ? void 0 : overlay.hide) == null ? void 0 : _d.call(overlay);
      } catch {
      }
    } else {
      ensureOverlayLoaded();
      if (overlayLoaded) applyAppearanceSettings();
      (_e = overlay == null ? void 0 : overlay.show) == null ? void 0 : _e.call(overlay);
      (_f = overlay == null ? void 0 : overlay.setOpacity) == null ? void 0 : _f.call(overlay, 1);
      syncNativeSubtitleVisibility();
      translateCurrentSubtitleFile();
    }
    core.osd(`POLYSCRIPT: Subtitles ${polyscriptEnabled ? "On" : "Off"}`, 1500);
    buildMenu();
  }
  function toggleSentenceModeSimple() {
    sentenceMode = !sentenceMode;
    saveMenuSetting("sentenceMode", sentenceMode);
    if (!sentenceMode) {
      sentenceLiveMode = false;
      sentenceLivePendingAccept = false;
    }
    clearSentenceAutoResume();
    core.osd(`POLYSCRIPT: Sentence Mode ${sentenceMode ? "On" : "Off"}`, 1500);
    buildMenu();
  }
  function buildMenu() {
    menu.removeAllItems();
    menu.addItem(
      menu.item(`Polyscript Subtitles (${polyscriptEnabled ? "On" : "Off"})`, () => {
        setPolyscriptEnabled(!polyscriptEnabled);
      })
    );
    menu.addItem(
      menu.item(`Sentence Mode (${sentenceMode ? "On" : "Off"})`, () => {
        toggleSentenceModeSimple();
      }, { keyBinding: "cmd+shift+s" })
    );
    menu.addItem(
      menu.item("Re-translate Subtitles", () => {
        translateCurrentSubtitleFile();
      }, { keyBinding: "cmd+shift+r" })
    );
    requestMenuForceUpdate();
  }
  function escapeHtml(text) {
    return String(text != null ? text : "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
  }
  var LOOKAHEAD_COUNT = 8;
  var PREFETCH_INITIAL_COUNT = 24;
  var EXACT_TIMELINE_WINDOW_LOOKAHEAD = 40;
  var EXACT_TIMELINE_WINDOW_REFRESH_DISTANCE = 12;
  var lastLookaheadIndex = -1;
  function prefetchUpcomingTranslations(currentText) {
    if (!subtitleEntries || !subtitleEntries.length) return;
    if (usingFullFileTranslation) return;
    if (hasExactSubtitleTimeline()) return;
    const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
    let idx = -1;
    if (typeof timePos === "number") {
      const result = findEntryAtTime(subtitleEntries, subtitleTimeMs(timePos), lastLookaheadIndex > 0 ? lastLookaheadIndex - 1 : 0);
      idx = result.index;
    }
    if (idx < 0 && currentText) {
      const trimmed = currentText.trim();
      for (let i = Math.max(0, lastLookaheadIndex - 2); i < subtitleEntries.length; i++) {
        if (subtitleEntries[i].content && subtitleEntries[i].content.trim() === trimmed) {
          idx = i;
          break;
        }
      }
    }
    if (idx < 0) return;
    lastLookaheadIndex = idx;
    for (let i = 1; i <= LOOKAHEAD_COUNT; i++) {
      const next = idx + i;
      if (next >= subtitleEntries.length) break;
      const nextText = subtitleEntries[next].content;
      if (nextText && !lineTranslationCache.has(nextText)) {
        translateLine(nextText);
      }
      if (nextText && getSecondaryTargetLang()) {
        ensureSecondarySubtitleTranslation(nextText);
      }
    }
  }
  function prefetchFirstLines() {
    if (!subtitleEntries || !subtitleEntries.length) return;
    if (usingFullFileTranslation) {
      if (hasExactSubtitleTimeline()) {
        void prefetchSecondarySubtitleWindow(0, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
        });
      }
      return;
    }
    if (hasExactSubtitleTimeline()) {
      maybeStartExactTimelineFullFileTranslation("prefetch");
      if (translatingFile) return;
      void ensureExactTimelineTranslationWindow(0).catch(() => {
      });
      void prefetchSecondarySubtitleWindow(0, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
      });
      return;
    }
    const count = Math.min(PREFETCH_INITIAL_COUNT, subtitleEntries.length);
    for (let i = 0; i < count; i++) {
      const text = subtitleEntries[i].content;
      if (text && !lineTranslationCache.has(text)) {
        translateLine(text);
      }
      if (text && getSecondaryTargetLang()) {
        ensureSecondarySubtitleTranslation(text);
      }
    }
  }
  function prefetchExactTimelineTranslations(activeEntry, reason = "playback") {
    if (!hasExactSubtitleTimeline()) return;
    if (!Array.isArray(subtitleEntries) || !subtitleEntries.length) return;
    if (translatingFile) return;
    const anchorIndex = Number(activeEntry == null ? void 0 : activeEntry.index);
    if (!Number.isFinite(anchorIndex) || anchorIndex < 0 || anchorIndex >= subtitleEntries.length) return;
    const entry = activeEntry == null ? void 0 : activeEntry.entry;
    const sourceText = String((entry == null ? void 0 : entry.sourceContent) || (entry == null ? void 0 : entry.content) || "").trim();
    if (getSecondaryTargetLang()) {
      void prefetchSecondarySubtitleWindow(anchorIndex, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
      });
    }
    if (usingFullFileTranslation || usingNativeTargetSubs) return;
    const currentNeedsTranslation = !!sourceText && !String((entry == null ? void 0 : entry.translatedContent) || "").trim() && !String(lineTranslationCache.get(sourceText) || "").trim();
    const currentNeedsSecondary = !!sourceText && getSecondarySubtitleState(sourceText, String((entry == null ? void 0 : entry.translatedContent) || lineTranslationCache.get(sourceText) || "")).required && !getSecondarySubtitleState(sourceText, String((entry == null ? void 0 : entry.translatedContent) || lineTranslationCache.get(sourceText) || "")).ready;
    const shouldRefreshWindow = currentNeedsTranslation || currentNeedsSecondary || exactTimelineWindowAnchorIndex < 0 || anchorIndex < exactTimelineWindowAnchorIndex || anchorIndex >= exactTimelineWindowAnchorIndex + EXACT_TIMELINE_WINDOW_REFRESH_DISTANCE;
    if (!shouldRefreshWindow) return;
    if (exactTimelineWindowActive && exactTimelineWindowAnchorIndex === anchorIndex) return;
    console.log(`POLYSCRIPT: Prefetching exact subtitle window (${reason}) at ${anchorIndex}.`);
    void ensureExactTimelineTranslationWindow(anchorIndex).catch((error) => {
      console.log(`POLYSCRIPT-ERROR: Exact subtitle window prefetch failed: ${String((error == null ? void 0 : error.message) || error)}`);
    });
  }
  async function translateLine(text) {
    if (!text) return "";
    if (lineTranslationCache.has(text)) return lineTranslationCache.get(text);
    if (lineTranslationPending.has(text) || lineTranslationQueued.has(text)) return null;
    lineTranslationQueue.push(text);
    lineTranslationQueued.add(text);
    pumpLineTranslationQueue();
    return null;
  }
  function getLineTranslationConcurrency() {
    return 3;
  }
  function pumpLineTranslationQueue() {
    const maxConcurrency = getLineTranslationConcurrency();
    while (lineTranslationActive < maxConcurrency && lineTranslationQueue.length > 0) {
      const text = lineTranslationQueue.shift();
      if (!text) continue;
      lineTranslationQueued.delete(text);
      if (lineTranslationPending.has(text)) continue;
      const generation = lineTranslationGeneration;
      lineTranslationPending.add(text);
      lineTranslationActive += 1;
      translateLineNow(text, generation).catch(() => {
      }).finally(() => {
        lineTranslationActive = Math.max(0, lineTranslationActive - 1);
        lineTranslationPending.delete(text);
        pumpLineTranslationQueue();
      });
    }
  }
  async function translateLineNow(text, generation) {
    const effectiveTarget = getEffectiveTargetLang();
    try {
      if (!showedLineTranslateOsd) {
        showedLineTranslateOsd = true;
        core.osd("POLYSCRIPT: Line-by-line translation active", 2e3);
      }
      const translation = await translateText(text, effectiveTarget);
      if (generation !== lineTranslationGeneration) return;
      if (translation) {
        lineTranslationCache.set(text, translation);
      } else {
        lineTranslationCache.set(text, text);
      }
    } catch (e) {
      if (generation !== lineTranslationGeneration) return;
      lineTranslationCache.set(text, text);
    } finally {
      if (generation === lineTranslationGeneration && lastOriginalText === text && lastOriginalCueToken && lastOriginalCueToken === subLastDisplayedCueToken) {
        const translatedLine = lineTranslationCache.get(text);
        if (translatedLine) {
          const secondaryState = getSecondarySubtitleState(text, translatedLine);
          ensureSecondarySubtitleTranslation(text, lastOriginalCueToken);
          scheduleRender(translatedLine, {
            sourceText: secondaryState.text || (!secondaryState.required ? lastOriginalSourceText : ""),
            cueToken: lastOriginalCueToken
          });
        }
      }
    }
  }
  function getSecondaryTranslationCacheKey(text, target = getSecondaryTargetLang()) {
    const source = String(text || "").trim();
    const lang = normalizeSubtitleTargetLang(target);
    if (!source || !lang) return "";
    return JSON.stringify([lang, source]);
  }
  function getSecondarySubtitleState(sourceText, primaryText = "") {
    const target = getSecondaryTargetLang();
    const source = String(sourceText || "").trim();
    if (!target || !source) {
      return { required: false, ready: true, text: "" };
    }
    if (normalizeSubtitleComparisonText(target) === normalizeSubtitleComparisonText(getEffectiveTargetLang())) {
      return { required: false, ready: true, text: "" };
    }
    const key = getSecondaryTranslationCacheKey(source, target);
    if (!key) {
      return { required: false, ready: true, text: "" };
    }
    if (secondaryTranslationCache.has(key)) {
      const text = getDistinctSecondarySubtitleText(secondaryTranslationCache.get(key), primaryText);
      return {
        required: true,
        ready: true,
        text,
        // Cached but identical to the primary line — the secondary language is the source
        // language, or a name/number both languages share. The pair is complete; there is
        // simply no distinct second line to show, so this must not block rendering (which
        // previously left the previous cue's pair frozen on screen until the next cue).
        duplicate: !text
      };
    }
    ensureSecondarySubtitleTranslation(source);
    return { required: true, ready: false, text: "" };
  }
  function isSecondarySubtitleSatisfied(state) {
    if (!(state == null ? void 0 : state.required)) return true;
    return !!state.ready && (!!String(state.text || "").trim() || !!state.duplicate);
  }
  function ensureSecondarySubtitleTranslation(sourceText, cueToken = subLastDisplayedCueToken) {
    const target = getSecondaryTargetLang();
    const source = String(sourceText || "").trim();
    const key = getSecondaryTranslationCacheKey(source, target);
    if (!key || secondaryTranslationCache.has(key) || secondaryTranslationPending.has(key)) return;
    secondaryTranslationPending.add(key);
    translateText(source, target).then((translated) => {
      const text = String(translated || "").trim();
      secondaryTranslationCache.set(key, text || source);
    }).catch(() => {
      secondaryTranslationCache.set(key, source);
    }).finally(() => {
      secondaryTranslationPending.delete(key);
    }).then(() => {
      maybeScheduleRenderForCompletedSecondary();
    });
  }
  function maybeScheduleRenderForCompletedSecondary() {
    const source = String(lastCueSecondarySourceText || "").trim();
    if (!source || !lastRenderedText) return;
    if (!lastRenderedCueToken || lastRenderedCueToken !== subLastDisplayedCueToken) return;
    const secondaryState = getSecondarySubtitleState(source, lastRenderedText);
    if (!isSecondarySubtitleSatisfied(secondaryState) || secondaryState.text === lastRenderedSourceText) return;
    scheduleRender(lastRenderedText, {
      sourceText: secondaryState.text || "",
      cueToken: subLastDisplayedCueToken
    });
  }
  async function prefetchSecondarySubtitleWindow(anchorIndex, count = EXACT_TIMELINE_WINDOW_LOOKAHEAD) {
    var _a5, _b;
    if (translatingFile) return false;
    const target = getSecondaryTargetLang();
    if (!target || !Array.isArray(subtitleEntries) || !subtitleEntries.length) return false;
    if (normalizeSubtitleComparisonText(target) === normalizeSubtitleComparisonText(getEffectiveTargetLang())) return false;
    if (!Number.isFinite(Number(anchorIndex)) || anchorIndex < 0 || anchorIndex >= subtitleEntries.length) return false;
    const start = Math.max(0, Number(anchorIndex) - 2);
    const end = Math.min(subtitleEntries.length, Number(anchorIndex) + count);
    const batch = [];
    for (let i = start; i < end; i += 1) {
      const source = String(((_a5 = subtitleEntries[i]) == null ? void 0 : _a5.sourceContent) || ((_b = subtitleEntries[i]) == null ? void 0 : _b.content) || "").trim();
      const key = getSecondaryTranslationCacheKey(source, target);
      if (!key || secondaryTranslationCache.has(key) || secondaryTranslationPending.has(key)) continue;
      secondaryTranslationPending.add(key);
      batch.push({ key, source });
    }
    if (!batch.length) return true;
    try {
      const texts = batch.map((item) => item.source.replace(/\n/g, " <|ps_line|> "));
      const translated = await translateBatch(texts, target);
      batch.forEach((item, index) => {
        const restored = restoreLineBreaks(translated[index]).trim();
        secondaryTranslationCache.set(item.key, restored || item.source);
      });
      return true;
    } catch (error) {
      batch.forEach((item) => {
        secondaryTranslationCache.set(item.key, item.source);
      });
      console.log(`POLYSCRIPT-WARN: Secondary subtitle prefetch failed: ${String((error == null ? void 0 : error.message) || error)}`);
      return false;
    } finally {
      batch.forEach((item) => {
        secondaryTranslationPending.delete(item.key);
      });
      maybeScheduleRenderForCompletedSecondary();
    }
  }
  function getExactTimelineFullFileTranslationRequestKey() {
    if (!polyscriptEnabled || usingFullFileTranslation || usingNativeTargetSubs) return "";
    if (!subtitleEntriesSourceKey) return "";
    if (!hasExactSubtitleTimeline()) return "";
    return JSON.stringify([
      subtitleEntriesSourceKey,
      getEffectiveTargetLang(),
      "google",
      "full-file"
    ]);
  }
  function maybeStartExactTimelineFullFileTranslation(reason = "exact-timeline") {
    const requestKey = getExactTimelineFullFileTranslationRequestKey();
    if (!requestKey) return false;
    if (translatingFile) return false;
    if (exactTimelineFullFileTranslationRequestKey === requestKey) return false;
    exactTimelineFullFileTranslationRequestKey = requestKey;
    console.log(`POLYSCRIPT: Starting full-file translation for exact timeline (${reason}).`);
    void translateCurrentSubtitleFile();
    return true;
  }
  async function ensureExactTimelineTranslationWindow(anchorIndex) {
    if (translatingFile || !hasExactSubtitleTimeline() || usingFullFileTranslation || usingNativeTargetSubs) return false;
    if (!Array.isArray(subtitleEntries) || !subtitleEntries.length) return false;
    if (!Number.isFinite(Number(anchorIndex)) || anchorIndex < 0 || anchorIndex >= subtitleEntries.length) return false;
    const windowStart = Math.max(0, Number(anchorIndex) - 2);
    const windowEnd = Math.min(subtitleEntries.length, Number(anchorIndex) + EXACT_TIMELINE_WINDOW_LOOKAHEAD);
    const entriesToTranslate = subtitleEntries.slice(windowStart, windowEnd).filter((entry) => {
      const source = String((entry == null ? void 0 : entry.content) || "").trim();
      return source && !String((entry == null ? void 0 : entry.translatedContent) || "").trim();
    });
    if (!entriesToTranslate.length) {
      exactTimelineWindowAnchorIndex = Number(anchorIndex);
      return true;
    }
    if (exactTimelineWindowAnchorIndex === Number(anchorIndex) && exactTimelineWindowActive) {
      return false;
    }
    const effectiveTarget = getEffectiveTargetLang();
    const batchSize = 18;
    const generation = ++exactTimelineWindowGeneration;
    exactTimelineWindowAnchorIndex = Number(anchorIndex);
    exactTimelineWindowActive = true;
    try {
      for (let i = 0; i < entriesToTranslate.length; i += batchSize) {
        if (generation !== exactTimelineWindowGeneration) return false;
        const batch = entriesToTranslate.slice(i, i + batchSize);
        const batchTexts = batch.map((entry) => stripSubtitleFormatting(entry.content).replace(/\n/g, " <|ps_line|> "));
        const translations = await translateBatch(batchTexts, effectiveTarget);
        if (generation !== exactTimelineWindowGeneration) return false;
        batch.forEach((entry, index) => {
          const restored = restoreLineBreaks(translations[index]).trim();
          entry.translatedContent = restored;
          if (entry.content && entry.translatedContent) {
            lineTranslationCache.set(entry.content, entry.translatedContent);
          }
        });
        const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
        const timeMs = subtitleTimeMs(timePos);
        const activeEntry = timeMs != null ? findEntryAtTime(subtitleEntries, timeMs, lastActiveSubtitleIndex) : { entry: null, index: -1 };
        if ((activeEntry == null ? void 0 : activeEntry.entry) && batch.includes(activeEntry.entry)) {
          const scene = composeSubtitleScene({
            activeEntry,
            timePos,
            rawCurrentText: getLiveSubtitleText(),
            exactTimelineMode: true
          });
          if (scene.hasRenderableCue) {
            scheduleRender(scene.currentText, { sourceText: scene.sourceText, cueToken: scene.cueToken });
          }
        }
      }
      return true;
    } catch (error) {
      console.log(`POLYSCRIPT-ERROR: Exact timeline window translation failed: ${String((error == null ? void 0 : error.message) || error)}`);
      return false;
    } finally {
      if (generation === exactTimelineWindowGeneration) {
        exactTimelineWindowActive = false;
      }
    }
  }
  var PS_LINE_PLACEHOLDER = "<|ps_line|>";
  var PS_LINE_PLACEHOLDER_PATTERN = new RegExp(
    "\\s*" + PS_LINE_PLACEHOLDER.split("").map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*") + "\\s*",
    "gi"
  );
  function restoreLineBreaks(text) {
    return String(text || "").replace(PS_LINE_PLACEHOLDER_PATTERN, "\n");
  }
  var translitTokensCache = /* @__PURE__ */ new Map();
  var TRANSLIT_CACHE_FILE = "@data/translit-cache-v2.json";
  var translitCacheLang = null;
  var TRANSLIT_CACHE_LIMITS = { translit: 5e3, tokens: 3e3, dict: 500 };
  function trimMapToLimit(map, limit) {
    while (map.size > limit) {
      const oldest = map.keys().next().value;
      map.delete(oldest);
    }
  }
  function loadPersistedTranslitCaches() {
    try {
      if (!file || typeof file.read !== "function") return;
      if (typeof file.exists === "function" && !file.exists(TRANSLIT_CACHE_FILE)) return;
      const raw = file.read(TRANSLIT_CACHE_FILE);
      if (!raw) return;
      const data = JSON.parse(raw);
      translitCacheLang = typeof data.lang === "string" ? data.lang : null;
      for (const [k, v] of Object.entries(data.translit || {})) {
        if (typeof v === "string" && v) translitCache.set(k, v);
      }
      for (const [k, v] of Object.entries(data.tokens || {})) {
        if (Array.isArray(v) && v.length) {
          translitTokensCache.set(k, v);
          indexTranslitTokens(v);
        }
      }
      for (const [k, v] of Object.entries(data.dict || {})) {
        if (v && typeof v === "object" && !dictCache.has(k)) dictCache.set(k, v);
      }
      console.log(`POLYSCRIPT: Loaded persisted caches (translit=${translitCache.size} tokens=${translitTokensCache.size} dict=${dictCache.size})`);
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: Failed to load persisted translit caches: ${String((error == null ? void 0 : error.message) || error)}`);
    }
  }
  function saveTranslitCachesNow() {
    try {
      if (!file || typeof file.write !== "function") return;
      trimMapToLimit(translitCache, TRANSLIT_CACHE_LIMITS.translit);
      trimMapToLimit(translitTokensCache, TRANSLIT_CACHE_LIMITS.tokens);
      trimMapToLimit(dictCache, TRANSLIT_CACHE_LIMITS.dict);
      const data = { lang: String(translitCacheLang || ""), translit: {}, tokens: {}, dict: {} };
      for (const [k, v] of translitCache) {
        if (typeof v === "string" && v) data.translit[k] = v;
      }
      for (const [k, v] of translitTokensCache) {
        if (Array.isArray(v) && v.length) data.tokens[k] = v;
      }
      for (const [k, v] of dictCache) {
        if (v && (v.translation || v.translit || Array.isArray(v.dictionary) && v.dictionary.length)) {
          data.dict[k] = v;
        }
      }
      file.write(TRANSLIT_CACHE_FILE, JSON.stringify(data));
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: Failed to save translit caches: ${String((error == null ? void 0 : error.message) || error)}`);
    }
  }
  function scheduleTranslitCacheSave() {
    pumpTranslitSaveDueAt = Date.now() + 3e3;
  }
  loadPersistedTranslitCaches();
  function readingSourceLang() {
    return normalizeLangForSubtitleMatch(getEffectiveTargetLang() || "");
  }
  function ensureTranslitCacheMatchesLanguage() {
    const lang = String(readingSourceLang() || "");
    if (translitCacheLang === lang) return;
    if (translitCacheLang !== null) {
      console.log(`POLYSCRIPT: Reading language changed (${translitCacheLang} -> ${lang}); clearing cached readings.`);
      translitCache.clear();
      translitTokensCache.clear();
      translitPending.clear();
      translitTokenUpgradeAttempted.clear();
      translitCharCache.clear();
    }
    translitCacheLang = lang;
  }
  function isKoreanReadingLanguage(language = readingSourceLang()) {
    const normalized = normalizeLangForSubtitleMatch(language || "");
    return normalized === "ko" || normalized.startsWith("ko-");
  }
  function getLocalKoreanRomanization(text) {
    const value = String(text || "").trim();
    if (!value || !/[\p{Script=Hangul}]/u.test(value)) return "";
    try {
      const romanized = romanize(value, {
        usePronunciationRules: true,
        useHyphen: true
      });
      return String(romanized || "").trim();
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: Local Korean romanization failed: ${String((error == null ? void 0 : error.message) || error)}`);
      return "";
    }
  }
  async function fetchTransliterationBatch(texts) {
    var _a5;
    ensureTranslitCacheMatchesLanguage();
    const wanted = Array.from(new Set((texts || []).map((t) => String(t || "")).filter(Boolean))).filter((t) => !translitTokensCache.has(t) && !translitPending.has(t)).slice(0, 40);
    if (!wanted.length) return;
    wanted.forEach((t) => translitPending.add(t));
    let anyStored = false;
    try {
      if (isKoreanReadingLanguage()) {
        wanted.forEach((text) => {
          const reading = getLocalKoreanRomanization(text);
          if (!reading) return;
          translitTokensCache.set(text, [{ t: text, r: reading }]);
          translitCache.set(normalizeWord(text), reading);
          anyStored = true;
        });
        if (anyStored) return;
      }
      for (let start = 0; start < wanted.length; start += 4) {
        await Promise.all(wanted.slice(start, start + 4).map(async (text) => {
          try {
            const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(readingSourceLang())}&tl=${encodeURIComponent(DICT_LANG)}&dt=rm&q=${encodeURIComponent(text)}`;
            const res = await safeHttpGet(url);
            const data = res.data;
            let translit = "";
            if (data && data[0] && data[0][data[0].length - 1] && data[0][data[0].length - 1][3]) {
              translit = data[0][data[0].length - 1][3] || "";
            }
            if (translit) {
              translitCache.set(normalizeWord(text), normalizeReadingCasing(translit, text));
              anyStored = true;
            }
          } catch (_) {
          }
        }));
      }
    } finally {
      wanted.forEach((t) => {
        const key = normalizeWord(t);
        if (!translitTokensCache.has(t) && !translitCache.has(key)) {
          translitCache.set(key, "");
        }
        translitPending.delete(t);
      });
      if (anyStored) {
        scheduleTranslitCacheSave();
        if (lastRenderedText) scheduleRender(lastRenderedText);
      }
    }
  }
  var TRANSLIT_PREFETCH_CUES = 30;
  function prefetchUpcomingTransliterations() {
    if (!showTransliteration || !Array.isArray(subtitleEntries) || !subtitleEntries.length) return;
    let nowMs = null;
    try {
      const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
      if (Number.isFinite(timePos)) nowMs = subtitleTimeMs(timePos);
    } catch (_) {
    }
    if (nowMs == null) return;
    const segs = /* @__PURE__ */ new Set();
    let taken = 0;
    for (const entry of subtitleEntries) {
      if (taken >= TRANSLIT_PREFETCH_CUES || segs.size >= 240) break;
      const start = Number(entry == null ? void 0 : entry.startMs);
      if (!Number.isFinite(start) || start < nowMs) continue;
      taken += 1;
      const text = String(entry.translatedContent || entry.content || "").replace(/\\n|\\N/g, "\n");
      for (const line of text.split("\n")) {
        const lang = detectSegmentationLangForText(line);
        if (!lang) continue;
        for (const seg of segmentText(line, lang, true)) {
          const segText = seg.text || "";
          if (!seg.isWord || !segText.trim()) continue;
          if (!shouldTransliterate(segText) && isSegmentationEnabled()) continue;
          if (translitTokensCache.has(segText) || translitCache.has(normalizeWord(segText))) continue;
          segs.add(segText);
          if (segs.size >= 240) break;
        }
      }
    }
    if (segs.size && !translitPrefetchRunning) {
      const all = Array.from(segs);
      translitPrefetchRunning = true;
      void (async () => {
        try {
          for (let i = 0; i < all.length; i += 40) {
            await fetchTransliterationBatch(all.slice(i, i + 40));
          }
        } catch (_) {
        } finally {
          translitPrefetchRunning = false;
        }
      })();
    }
  }
  function normalizeReadingCasing(reading, baseText) {
    const value = String(reading || "");
    return value && /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(String(baseText || "")) ? value.toLocaleLowerCase("en-US") : value;
  }
  function syntheticTokensFromFlatUnits(segText, flatReading) {
    const chars = Array.from(String(segText || ""));
    const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
    const hanCount = chars.filter((ch) => hanRe.test(ch)).length;
    if (!hanCount) return null;
    const syllables = String(flatReading || "").trim().split(/\s+/).filter(Boolean);
    if (syllables.length !== hanCount) return null;
    let i = 0;
    return chars.map((ch) => hanRe.test(ch) ? { t: ch, r: normalizeReadingCasing(syllables[i++], ch) } : { t: ch, r: "" });
  }
  function indexTranslitTokens(tokens) {
    const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
    for (const tok of tokens || []) {
      const t = String((tok == null ? void 0 : tok.t) || "");
      const r = String((tok == null ? void 0 : tok.r) || "").trim();
      if (!r || Array.from(t).length !== 1 || !hanRe.test(t)) continue;
      if (!translitCharCache.has(t)) translitCharCache.set(t, normalizeReadingCasing(r, t));
    }
  }
  function tokensFromCharCache(segText) {
    const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
    const chars = Array.from(String(segText || ""));
    if (!chars.length || !chars.some((ch) => hanRe.test(ch))) return null;
    if (!chars.every((ch) => !hanRe.test(ch) || translitCharCache.has(ch))) return null;
    return chars.map((ch) => hanRe.test(ch) ? { t: ch, r: translitCharCache.get(ch) } : { t: ch, r: "" });
  }
  // Keep the entire button as the hit target for IINA, including the SVG paths.
  const speakerButton = `<button type="button" class="ps-speaker" data-clickable
    title="Listen to pronunciation" aria-label="Listen to pronunciation"
    onclick="event.stopPropagation(); const word = this.closest('.ps-word-container').querySelector('.ps-word'); window.iina.postMessage('ps:pronounce',{text:word.getAttribute('data-word')});">
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M3 9h4l6-5v16l-6-5H3z"/>
      <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg></button>`;
  function buildWordRubyHtml(word, tokens) {
    const list = Array.isArray(tokens) ? tokens : [];
    const concat = list.map((t) => String((t == null ? void 0 : t.t) || "")).join("");
    if (!concat || concat.replace(/\s+/g, "") !== String(word).replace(/\s+/g, "")) return "";
    let html = "";
    for (const tok of list) {
      const bare = String((tok == null ? void 0 : tok.t) || "");
      if (!bare) continue;
      const readingRaw = String((tok == null ? void 0 : tok.r) || "").trim();
      const reading = normalizeReadingCasing(readingRaw, bare);
      html += reading ? `<ruby>${escapeHtml(bare)}<rt>${escapeHtml(reading)}</rt></ruby>` : escapeHtml(bare);
    }
    const end = html.lastIndexOf("</rt>");
    return end < 0 ? html : html.slice(0, end) + speakerButton + html.slice(end);
  }
  function cleanWord(word) {
    return String(word || "").replace(/\p{P}+/gu, "").trim();
  }
  function normalizeWord(word) {
    return cleanWord(word).toLowerCase();
  }
  function getSpeakableText(text) {
    const raw = String(text || "");
    try {
      const trimmed = raw.replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "").trim();
      return trimmed || raw.trim();
    } catch {
      return cleanWord(raw) || raw.trim();
    }
  }
  function shouldTransliterate(word) {
    if (!word || word.length > 20) return false;
    if (/^[a-zA-Z0-9\s.,!?'"-]+$/.test(word)) return false;
    return true;
  }
  function shouldLookup(word) {
    if (!word || word.length > 24) return false;
    if (/^\s+$/.test(word)) return false;
    return true;
  }
  function parseDictionary(data) {
    if (!data || !data[12]) return [];
    return data[12].map((posEntry) => ({
      pos: posEntry[0],
      definitions: (posEntry[1] || []).map((defEntry) => ({
        def: defEntry[0],
        example: defEntry[2] || null
      }))
    }));
  }
  function normalizeLookupInfo(data) {
    let translation = "";
    if (data && data[0]) {
      data[0].forEach((seg) => {
        if (seg[0]) translation += seg[0];
      });
    }
    let translit = "";
    if (data && data[0] && data[0][data[0].length - 1] && data[0][data[0].length - 1][3]) {
      translit = data[0][data[0].length - 1][3] || "";
    }
    return {
      translation,
      translit,
      dictionary: parseDictionary(data),
    };
  }
  function truncateLookupCopy(text, maxLength = 180) {
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    if (!normalized || normalized.length <= maxLength) return normalized;
    const sliced = normalized.slice(0, maxLength);
    const boundary = sliced.lastIndexOf(" ");
    return `${(boundary > 80 ? sliced.slice(0, boundary) : sliced).trim()}\u2026`;
  }
  function hasExpandedLookupDetails(info) {
    const dictionaryEntries = Array.isArray(info == null ? void 0 : info.dictionary) ? info.dictionary : [];
    const hasDenseDictionary = dictionaryEntries.some((entry) => {
      const definitions = Array.isArray(entry == null ? void 0 : entry.definitions) ? entry.definitions : [];
      return definitions.length > 1 || definitions.some((definition) => String((definition == null ? void 0 : definition.def) || "").trim().length > 180);
    });
    return hasDenseDictionary;
  }
  function inferLookupLanguage(word, info = null) {
    const selectedTrack = getSelectedSubTrack();
    const selectedTrackLang = normalizeLangForSubtitleMatch((selectedTrack == null ? void 0 : selectedTrack.lang) || (selectedTrack == null ? void 0 : selectedTrack.language) || "");
    if (selectedTrackLang === "la") return "lat";
    const sourceText = String(word || "");
    if (/[\u1F00-\u1FFF]/u.test(sourceText)) return "grc";
    return "";
  }
  function buildLookupLinks(word, info = null) {
    const term = cleanWord(word);
    if (!term) return [];
    const lookupLanguage = inferLookupLanguage(term, info);
    const encodedWord = encodeURIComponent(term);
    const googleSourceLanguage = lookupLanguage === "lat" ? "la" : "auto";
    const links = [
      {
        label: "Google Translate",
        href: `https://translate.google.com/?sl=${googleSourceLanguage}&tl=en&text=${encodedWord}&op=translate`
      }
    ];
    if (lookupLanguage === "grc" || lookupLanguage === "lat") {
      links.push(
        {
          label: "Logeion",
          href: `https://logeion.uchicago.edu/${encodedWord}`
        },
        {
          label: "Wiktionary",
          href: `https://en.wiktionary.org/wiki/${encodedWord}`
        }
      );
    }
    links.push({
      label: "Search",
      href: `https://www.google.com/search?q=define+${encodedWord}`
    });
    return links;
  }
  function buildLookupLinksHtml(word, info = null) {
    const links = buildLookupLinks(word, info);
    if (!links.length) return "";
    const openLink = "event.stopPropagation(); if (window.iina && window.iina.postMessage) { event.preventDefault(); window.iina.postMessage('ps:lookup', { label: this.textContent }); }";
    return `<div class="ps-dict-links">${links.map((link) => `<a class="ps-dict-link" data-clickable onclick="${openLink}" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`).join("")}</div>`;
  }
  async function fetchWordInfo(word) {
    const key = normalizeWord(word);
    if (!key || dictCache.has(key) || dictPending.has(key)) return;
    if (!shouldLookup(key)) return;
    dictPending.add(key);
    try {
      if (isKoreanReadingLanguage()) {
        const translation = await translateTextGoogle(key, DICT_LANG, "ko");
        const info2 = {
          translation: String(translation || "").trim(),
          translit: getLocalKoreanRomanization(key),
          dictionary: [],
        };
        dictCache.set(key, info2);
        if (info2.translit) translitCache.set(key, info2.translit);
        scheduleTranslitCacheSave();
        return;
      }
      const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(readingSourceLang())}&tl=${encodeURIComponent(DICT_LANG)}&dt=t&dt=rm&dt=md&dt=ex&q=${encodeURIComponent(key)}`;
      const translationResp = await safeHttpGet(url);
      const info = normalizeLookupInfo(translationResp.data);
      dictCache.set(key, info);
      const { translit } = info;
      if (translit) translitCache.set(key, translit);
      scheduleTranslitCacheSave();
    } catch (e) {
      dictCache.set(key, { translation: "", translit: "", dictionary: [] });
    } finally {
      dictPending.delete(key);
      scheduleDictionaryOverlayRefresh();
    }
  }
  function segmentText(text, lang, forceSegmentation = false) {
    if (!isSegmentationEnabled() && !forceSegmentation) {
      return text.split(/(\s+)/).filter((t) => t.length > 0).map((t) => ({
        text: t,
        isWord: !/^\s+$/.test(t)
      }));
    }
    const needsSegmentation = ["th", "zh", "ja", "lo", "km", "my"].some(
      (l) => lang && lang.startsWith(l)
    );
    if (needsSegmentation && typeof Intl !== "undefined" && Intl.Segmenter) {
      try {
        const segmenter = new Intl.Segmenter(lang, { granularity: "word" });
        return Array.from(segmenter.segment(text)).map((s) => ({
          text: s.segment,
          isWord: !!s.isWordLike
        }));
      } catch (e) {
      }
    }
    return text.split(/(\s+)/).filter((t) => t.length > 0).map((t) => ({
      text: t,
      isWord: !/^\s+$/.test(t)
    }));
  }
  function buildTooltipHtml(wordKey, displayWord) {
    var _a5;
    const info = dictCache.get(wordKey);
    if (!info) return "";
    const parts = [];
    const headerWord = String(displayWord || wordKey || "").trim();
    if (headerWord) {
      parts.push(`<div class="ps-dict-word">${escapeHtml(headerWord)}</div>`);
    }
    if (info.translit) {
      parts.push(`<div class="ps-dict-translit">${escapeHtml(normalizeReadingCasing(info.translit, displayWord))}${speakerButton}</div>`);
    }
    if (info.translation) {
      parts.push(`<div class="ps-dict-translation">${escapeHtml(info.translation)}</div>`);
    }
    if (info.dictionary && info.dictionary.length) {
      const section = [];
      info.dictionary.slice(0, 1).forEach((pos) => {
        section.push(`<div class="ps-dict-pos">${escapeHtml(pos.pos)}</div>`);
        pos.definitions.slice(0, 1).forEach((def) => {
          section.push(`<div class="ps-dict-def">- ${escapeHtml(truncateLookupCopy(def.def, 220))}</div>`);
        });
      });
      if (section.length) {
        parts.push(`<div class="ps-dict-section">${section.join("")}</div>`);
      }
    }
    if (hasExpandedLookupDetails(info)) {
      const expandedSection = [];
      if (Array.isArray(info.dictionary) && info.dictionary.length) {
        const dictionaryRows = [];
        info.dictionary.forEach((pos) => {
          dictionaryRows.push(`<div class="ps-dict-pos">${escapeHtml(pos.pos)}</div>`);
          pos.definitions.forEach((def) => {
            dictionaryRows.push(`<div class="ps-dict-def">- ${escapeHtml(def.def)}</div>`);
            if (def.example) {
              dictionaryRows.push(`<div class="ps-dict-example">e.g. "${escapeHtml(def.example)}"</div>`);
            }
          });
        });
        if (dictionaryRows.length) {
          expandedSection.push(`<div class="ps-dict-section">${dictionaryRows.join("")}</div>`);
        }
      }
      if (expandedSection.length) {
        parts.push(`<div class="ps-dict-details-body">${expandedSection.join("")}</div>`);
      }
    }
    parts.push(buildLookupLinksHtml(displayWord || wordKey, info));
    return parts.join("");
  }
  function describeTranslationError(error) {
    if (!error) return "unknown error";
    if (typeof error === "string") return error;
    const fields = ["message", "localizedDescription", "description", "code", "statusCode", "status"];
    const details = fields.map((field) => {
      var _a5;
      return `${field}=${String((_a5 = error[field]) != null ? _a5 : "").trim()}`;
    }).filter((field) => !field.endsWith("="));
    if (details.length) return details.join(", ");
    try {
      const encoded = JSON.stringify(error);
      if (encoded && encoded !== "{}") return encoded;
    } catch (_) {
    }
    return String(error);
  }
  async function translateTextGoogle(text, target, source = "auto") {
    const remainingCooldown = googleTranslationCooldownUntil - Date.now();
    if (remainingCooldown > 0) {
      throw new Error(`Google Translate is temporarily rate-limited; retry in ${Math.ceil(remainingCooldown / 1e3)}s`);
    }
    const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(source || "auto")}&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text)}`;
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const resp = await safeHttpGet(url);
        const status = Number(resp == null ? void 0 : resp.statusCode);
        if (Number.isFinite(status) && status >= 400) {
          throw new Error(`Google Translate returned HTTP ${status}`);
        }
        const data = typeof (resp == null ? void 0 : resp.data) === "string" ? parseJsonPayload(resp.data) : (resp == null ? void 0 : resp.data) || parseJsonPayload(resp == null ? void 0 : resp.text);
        let translation = "";
        if (Array.isArray(data == null ? void 0 : data[0])) {
          data[0].forEach((seg) => {
            if (seg == null ? void 0 : seg[0]) translation += seg[0];
          });
        }
        if (translation.trim()) return translation;
        throw new Error("Google Translate returned no translated text");
      } catch (error) {
        lastError = error;
        if (/\b429\b/.test(describeTranslationError(error))) break;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
    if (/\b429\b/.test(describeTranslationError(lastError))) {
      googleTranslationCooldownUntil = Date.now() + GOOGLE_TRANSLATION_COOLDOWN_MS;
      notifyTranslationFallback("POLYSCRIPT: Google is temporarily rate-limited; showing original subtitles.");
    }
    throw lastError;
  }
  function getEffectiveTargetLang() {
    return targetLang;
  }
  function normalizeSubtitleTargetLang(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return resolveLanguageInput(raw) || raw;
  }
  function getSecondaryTargetLang() {
    return normalizeSubtitleTargetLang(secondaryTargetLang);
  }
  function getSegmentationLang() {
    const lang = targetLang || "";
    if (/^[a-z]{2,3}(-[A-Za-z]{2})?$/.test(lang)) {
      return lang;
    }
    return "en";
  }
  function detectSegmentationLangForText(text) {
    const value = String(text || "");
    if (!value) return "";
    if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value)) return "ja";
    if (/[\p{Script=Han}]/u.test(value)) return "zh";
    if (/[\p{Script=Thai}]/u.test(value)) return "th";
    if (/[\p{Script=Lao}]/u.test(value)) return "lo";
    if (/[\p{Script=Khmer}]/u.test(value)) return "km";
    if (/[\p{Script=Myanmar}]/u.test(value)) return "my";
    return "";
  }
  var shownTranslationFallbacks = /* @__PURE__ */ new Set();
  function notifyTranslationFallback(message) {
    if (shownTranslationFallbacks.has(message)) return;
    shownTranslationFallbacks.add(message);
    core.osd(message, 2500);
  }
  async function translateText(text, target) {
    return translateTextGoogle(text, target);
  }
  function getSynchronizedSourceSubtitleText({ activeEntry = null, timePos = null } = {}) {
    var _a5;
    if (!showSourceSubtitles && !getSecondaryTargetLang() || !hasExactSubtitleTimeline()) return "";
    if (usingFullFileTranslation && (activeEntry == null ? void 0 : activeEntry.entry)) {
      const indexedSource = typeof activeEntry.index === "number" ? String(((_a5 = sourceSubtitleEntries == null ? void 0 : sourceSubtitleEntries[activeEntry.index]) == null ? void 0 : _a5.content) || "").trim() : "";
      if (indexedSource) return indexedSource;
      const directSource = String(activeEntry.entry.sourceContent || "").trim();
      if (directSource) return directSource;
    }
    if (!Array.isArray(sourceSubtitleEntries) || !sourceSubtitleEntries.length || !Number.isFinite(timePos)) {
      return "";
    }
    // A separate file has its own clock. Translations of the primary cue above
    // share its timing and must not be shifted a second time.
    const sourceMs = subtitleTimeMs(timePos, "secondary-sub-delay");
    const sourceMatch = findEntryAtTime(sourceSubtitleEntries, sourceMs, lastSourceSubtitleIndex);
    if (sourceMatch == null ? void 0 : sourceMatch.entry) {
      lastSourceSubtitleIndex = sourceMatch.index;
      return String(sourceMatch.entry.content || "").trim();
    }
    if (typeof (sourceMatch == null ? void 0 : sourceMatch.index) === "number" && sourceMatch.index >= 0) {
      lastSourceSubtitleIndex = Math.max(0, sourceMatch.index - 1);
    }
    return "";
  }
  function resetCueTracking() {
    liveCueActive = false;
    subLastDisplayedCueToken = "";
    subLastDisplayedSub = null;
    subLastDisplayedText = "";
    subFirstShownAt = 0;
    lastCueSecondarySourceText = "";
  }
  function buildSubtitleCueToken({ exactTimelineMode, activeEntry, currentText }) {
    if (exactTimelineMode && (activeEntry == null ? void 0 : activeEntry.entry)) {
      const entry = activeEntry.entry;
      const start = Number(entry == null ? void 0 : entry.startMs);
      const end = Number(entry == null ? void 0 : entry.endMs);
      const index = String((entry == null ? void 0 : entry.index) || activeEntry.index || "");
      return JSON.stringify([
        index,
        Number.isFinite(start) ? start : "",
        Number.isFinite(end) ? end : "",
        String(currentText || "")
      ]);
    }
    return JSON.stringify(["live", liveCueSequence, currentText]);
  }
  function normalizeSubtitleComparisonText(text) {
    return String(text || "").replace(/\\n|\\N/g, "\n").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function getDistinctSecondarySubtitleText(sourceText, targetText) {
    const source = String(sourceText || "").trim();
    if (!source) return "";
    return normalizeSubtitleComparisonText(source) !== normalizeSubtitleComparisonText(targetText) ? source : "";
  }
  function composeSubtitleScene({ activeEntry, rawCurrentText, timePos, exactTimelineMode }) {
    const exactEntry = exactTimelineMode && (activeEntry == null ? void 0 : activeEntry.entry) ? activeEntry.entry : null;
    if (!exactEntry) {
      const currentText2 = String(rawCurrentText || "");
      const plainCurrentText = stripSubtitleFormatting(currentText2);
      const secondaryState2 = getSecondarySubtitleState(plainCurrentText, plainCurrentText);
      if (plainCurrentText && getSecondaryTargetLang()) {
        ensureSecondarySubtitleTranslation(plainCurrentText);
      }
      return {
        currentText: currentText2,
        sourceText: secondaryState2.text,
        secondarySourceText: plainCurrentText,
        cueToken: buildSubtitleCueToken({ exactTimelineMode: false, currentText: currentText2 }),
        hasRenderableCue: !!plainCurrentText.trim()
      };
    }
    const sourceText = getSynchronizedSourceSubtitleText({ activeEntry, timePos }) || String(exactEntry.sourceContent || "").trim();
    const entryContent = String(exactEntry.content || "").trim();
    const sourceContent = String(exactEntry.sourceContent || "").trim();
    let currentText = "";
    if (usingFullFileTranslation || usingNativeTargetSubs) {
      currentText = entryContent;
    } else {
      const translatedText = String(exactEntry.translatedContent || "").trim();
      const cachedText = lineTranslationCache.get(sourceContent || entryContent);
      currentText = translatedText || String(cachedText || "").trim() || sourceContent || entryContent;
      if (!translatedText && !String(cachedText || "").trim() && (sourceContent || entryContent)) {
        translateLine(sourceContent || entryContent);
      }
    }
    const cueSourceText = sourceContent || entryContent;
    const secondarySourceText = usingNativeTargetSubs ? cueSourceText || sourceText : cueSourceText;
    const secondaryState = getSecondarySubtitleState(secondarySourceText, currentText);
    const renderSourceText = secondaryState.text || (!secondaryState.required && showSourceSubtitles ? getDistinctSecondarySubtitleText(sourceText, currentText) : "");
    const cueToken = buildSubtitleCueToken({
      exactTimelineMode: true,
      activeEntry,
      currentText
    });
    return {
      currentText,
      sourceText: renderSourceText,
      secondarySourceText,
      cueToken,
      hasRenderableCue: !!currentText
    };
  }
  function shouldJoinSubtitleLines(lineTexts) {
    return Array.isArray(lineTexts) && lineTexts.length > 1 && !lineTexts.some((t) => /^\s*-/.test(String(t || "")));
  }
  function subtitleLineJoiner(prevText, nextText) {
    const prev = String(prevText || "").trimEnd();
    const next = String(nextText || "").trimStart();
    if (!prev || !next) return "";
    const cjk = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}\u3000-\u303F\u3040-\u30FF\uAC00-\uD7A3]/u;
    return cjk.test(prev[prev.length - 1]) && cjk.test(next[0]) ? "" : " ";
  }
  let definitionOpen = false;
  let deferredDefinitionRender = null;
  function refreshDefinitionSubtitle() {
    if (!definitionOpen || !overlayLoaded || !polyscriptEnabled) return;
    const track = Number(safeGetString("secondary-sid"));
    // mpv already applies secondary-sub-delay, including during paused playback.
    const raw = track > 0 ? safeGetString("secondary-sub-text") : "";
    const formatted = parseInlineSubtitleFormatting(String(raw || "").replace(/\\n|\\N/g, "\n"));
    const distinct = getDistinctSecondarySubtitleText(formatted.text, lastRenderedText);
    overlay.postMessage("ps:definitionSubtitle", {
      html: distinct ? formattedSubtitleToHtml(formatted) : ""
    });
  }
  function finishDefinition(payload) {
    const resume = definitionOpen && payload?.resume === true;
    definitionOpen = false;
    if (resume && polyscriptEnabled) core.resume();
    const pending = deferredDefinitionRender;
    deferredDefinitionRender = null;
    if (pending && pending.cueToken === subLastDisplayedCueToken) {
      scheduleRender(pending.text, pending);
    }
  }
  function renderSubtitleOverlay(rawText, sourceText = lastSourceOverlayText) {
    // Replacing the document while a lookup is open would destroy the card.
    if (definitionOpen && lastRenderedCueToken === subLastDisplayedCueToken &&
        stripSubtitleFormatting(rawText) === lastRenderedText) {
      deferredDefinitionRender = { text: rawText, sourceText, cueToken: lastRenderedCueToken };
      return;
    }
    definitionOpen = false;
    deferredDefinitionRender = null;
    const formatted = parseInlineSubtitleFormatting((rawText || "").replace(/\\n|\\N/g, "\n"));
    const text = formatted.text;
    const sourceFormatted = parseInlineSubtitleFormatting(String(sourceText || "").replace(/\\n|\\N/g, "\n"));
    const sourceLineText = getDistinctSecondarySubtitleText(sourceFormatted.text, text);
    // A synchronous poll can beat the queued translation to the same frame.
    if (pendingRenderCueToken === subLastDisplayedCueToken && pendingRenderText === rawText &&
        pendingRenderSourceText === sourceText) {
      pendingRenderText = null;
    }
    subLastDisplayedSub = text;
    lastRenderedText = text;
    lastRenderedSourceText = sourceLineText;
    lastRenderedCueToken = subLastDisplayedCueToken || "";
    const sourceLineHtml = sourceLineText ? `<div class="ps-line ps-line-source">${sourceLineText === sourceFormatted.text ? formattedSubtitleToHtml(sourceFormatted) : escapeHtml(sourceLineText)}</div>` : "";
    // The overlay is a separate document. Keep one close handler per open card.
    const toggleCardJs = `
      const card = this.closest('.ps-word-container');
      const doc = card.ownerDocument;
      const wasOpen = card.hasAttribute('data-open');
      if (doc._psCloseCard) doc._psCloseCard(wasOpen);
      if (wasOpen) return;
      const tooltip = card.querySelector('.ps-tooltip');
      if (tooltip) {
        // IINA checks only the element directly under the pointer.
        tooltip.querySelectorAll('*').forEach(el => el.setAttribute('data-clickable', ''));
        const bridge = window.iina;
        const backdrop = card.closest('.ps-backdrop');
        const normalLine = backdrop.querySelector('.ps-line-source');
        const extra = doc.createElement('div');
        extra.className = 'ps-line ps-line-source ps-definition-subtitle';
        function showSecondary(data) {
          if (normalLine) normalLine.style.display = data && data.html ? 'none' : '';
          if (data && data.html) {
            extra.innerHTML = data.html;
            if (!extra.isConnected) backdrop.appendChild(extra);
          } else extra.remove();
        }
        if (bridge && bridge.onMessage) bridge.onMessage('ps:definitionSubtitle', showSecondary);
        // A new line can move the word away from a stationary pointer.
        // Wait for actual pointer movement before starting the leave timer.
        const afterShift = () => {
          doc.removeEventListener('mousemove', afterShift);
          if (!card.matches(':hover') && !card.querySelector(':hover')) card._psLeave();
        };
        card._psLeave = () => {
          clearTimeout(card._psCloseTimer);
          card._psCloseTimer = setTimeout(closeCard, 900);
        };
        card._psPointerLeft = () => {
          if (extra.isConnected) doc.addEventListener('mousemove', afterShift);
          else card._psLeave();
        };
        const outside = e => { if (!card.contains(e.target)) closeCard(); };
        const escape = e => { if (e.key === 'Escape') closeCard(); };
        const removed = new MutationObserver(() => { if (!card.isConnected) closeCard(); });
        function closeCard(resume = false) {
          removed.disconnect();
          showSecondary(null);
          if (bridge && bridge.onMessage) bridge.onMessage('ps:definitionSubtitle', null);
          if (bridge && bridge.postMessage) bridge.postMessage('ps:definitionClosed', {resume: resume === true});
          if (bridge && bridge.onMessage) bridge.onMessage('ps:closeCard', null);
          clearTimeout(card._psCloseTimer);
          card.removeAttribute('data-open');
          doc.removeEventListener('click', outside, true);
          doc.removeEventListener('keydown', escape, true);
          window.removeEventListener('blur', closeCard);
          delete doc._psCloseCard;
          doc.removeEventListener('mousemove', afterShift);
          delete card._psLeave;
          delete card._psPointerLeft;
        }
        doc._psCloseCard = closeCard;
        if (bridge && bridge.onMessage) bridge.onMessage('ps:closeCard', data => {
          if (data && data.videoClick && (card.matches(':hover') || card.querySelector(':hover'))) return;
          closeCard();
        });
        removed.observe(doc.body, { childList: true, subtree: true });
        doc.addEventListener('click', outside, true);
        doc.addEventListener('keydown', escape, true);
        window.addEventListener('blur', closeCard);
        card.setAttribute('data-open', 'true');
      }
    `;
    const scheduleCloseJs = "if (this._psPointerLeft) this._psPointerLeft();";
    const formattedLines = splitFormattedSubtitleLines(formatted);
    const wordsToTranslit = /* @__PURE__ */ new Set();
    const segmentsToTranslit = /* @__PURE__ */ new Set();
    const lineInners = formattedLines.map(({ text: line, masks: lineMasks }) => {
      let styleOffset = 0;
      const detectedSegLang = detectSegmentationLangForText(line);
      const segments = segmentText(
        line,
        detectedSegLang || getSegmentationLang(),
        Boolean(detectedSegLang)
      );
      const words = segments.map((seg) => {
        const segText = seg.text || "";
        const segStart = styleOffset;
        styleOffset += segText.length;
        if (!segText) return "";
        const segMask = subtitleStyleMaskForRange(lineMasks, segStart, styleOffset);
        if (!seg.isWord || /^\s+$/.test(segText)) {
          return wrapSubtitleStyleMask(escapeHtml(segText), segMask);
        }
        const key = normalizeWord(segText);
        const cachedTranslit = translitCache.get(key);
        const segmentationOn = isSegmentationEnabled();
        if (shouldLookup(key) && !dictCache.has(key)) {
          wordsToTranslit.add(key);
        }
        const segHasHanEarly = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(segText);
        const flatSynthOk = !segmentationOn && segHasHanEarly && cachedTranslit && syntheticTokensFromFlatUnits(segText, cachedTranslit);
        const wantsTokenUpgrade = !segmentationOn && segHasHanEarly && cachedTranslit && !flatSynthOk && !translitTokenUpgradeAttempted.has(segText);
        if (showTransliteration && (shouldTransliterate(segText) || !segmentationOn && segText.trim()) && !translitTokensCache.has(segText) && (!translitCache.has(key) || wantsTokenUpgrade)) {
          if (translitCache.has(key)) translitTokenUpgradeAttempted.add(segText);
          segmentsToTranslit.add(segText);
        }
        const cachedTokens = translitTokensCache.get(key) || translitTokensCache.get(segText);
        const segHasHan = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(segText);
        const segIsHanWord = segHasHan && Array.from(segText).every((ch) => /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(ch));
        const effectiveTokens = cachedTokens || (segHasHan ? tokensFromCharCache(segText) : null);
        let wordRubyHtml = "";
        if (showTransliteration && effectiveTokens) {
          if (segmentationOn && segIsHanWord) {
            const joined = effectiveTokens.map((t) => normalizeReadingCasing((t == null ? void 0 : t.r) || "", (t == null ? void 0 : t.t) || segText)).filter(Boolean).join("");
            if (joined) {
              wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt>${escapeHtml(joined)}${speakerButton}</rt></ruby>`;
            }
          } else {
            wordRubyHtml = buildWordRubyHtml(segText, effectiveTokens);
          }
        }
        if (!wordRubyHtml && showTransliteration && cachedTranslit) {
          const synthTokens = !segmentationOn && segHasHan ? syntheticTokensFromFlatUnits(segText, cachedTranslit) : null;
          if (synthTokens) {
            wordRubyHtml = buildWordRubyHtml(segText, synthTokens);
          } else {
            const flatReading = normalizeReadingCasing(cachedTranslit, segText);
            const joinedFlat = segmentationOn && segIsHanWord ? flatReading.split(/\s+/).join("") : flatReading;
            wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt>${escapeHtml(joinedFlat)}${speakerButton}</rt></ruby>`;
          }
        }
        if (!wordRubyHtml && showTransliteration && shouldTransliterate(segText)) {
          wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt style="visibility:hidden"> </rt></ruby>`;
        }
        const translitHtml = `<span class="ps-transliteration" style="display:none"></span>`;
        const tooltipHtml = buildTooltipHtml(key, segText);
        const tooltip = tooltipHtml ? `<div class="ps-tooltip" data-clickable onclick="event.stopPropagation();" onmousedown="event.stopPropagation();" onmouseup="event.stopPropagation();" onwheel="event.stopPropagation();">${tooltipHtml}</div>` : "";
        const wordAttrs = `data-clickable data-word="${escapeHtml(segText)}" onclick="event.stopPropagation(); ${toggleCardJs} if (window.iina && window.iina.postMessage){window.iina.postMessage('ps:select',{kind:'word',text:this.getAttribute('data-word'),hasCard:!!tooltip});} else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iina){window.webkit.messageHandlers.iina.postMessage({name:'ps:select',data:{kind:'word',text:this.getAttribute('data-word'),hasCard:!!tooltip}});} "`;
        const wordInnerHtml = wrapSubtitleStyleMask(wordRubyHtml || escapeHtml(segText), segMask);
        return `<span class="ps-word-container" onmouseenter="clearTimeout(this._psCloseTimer);" onmouseleave="${scheduleCloseJs}">${translitHtml}<span class="ps-word" ${wordAttrs}>${wordInnerHtml}</span>${tooltip}</span>`;
      }).join("");
      return words;
    });
    const lineTexts = formattedLines.map((entry) => entry.text);
    let htmlLines = "";
    if (shouldJoinSubtitleLines(lineTexts)) {
      let joined = "";
      lineInners.forEach((inner, idx) => {
        if (idx > 0) joined += subtitleLineJoiner(lineTexts[idx - 1], lineTexts[idx]);
        joined += inner;
      });
      htmlLines = `<div class="ps-line">${joined}</div>`;
    } else {
      htmlLines = lineInners.map(inner => `<div class="ps-line">${inner}</div>`).join("");
    }
    const cueAnimKey = `${text}|${sourceLineText}`;
    const backdropEnterClass = cueAnimKey !== lastAnimatedCueToken ? " ps-enter" : "";
    lastAnimatedCueToken = cueAnimKey;
    overlay.setContent(`
    <div class="ps-container" data-segmentation="${isSegmentationEnabled() ? "on" : "off"}">
      <div class="ps-backdrop${backdropEnterClass}">
        ${htmlLines || '<div class="ps-line ps-muted">Listening for subtitles...</div>'}
        ${sourceLineHtml}
      </div>
    </div>
  `);
    if (wordsToTranslit.size > 0) {
      let count = 0;
      wordsToTranslit.forEach((w) => {
        if (count >= DICT_PREFETCH_LIMIT) return;
        enqueueWordInfo(w);
        count += 1;
      });
    }
    if (segmentsToTranslit.size > 0) {
      void fetchTransliterationBatch(Array.from(segmentsToTranslit));
    }
    prefetchUpcomingTransliterations();
    return true;
  }
  function clearSubtitleOverlay() {
    definitionOpen = false;
    deferredDefinitionRender = null;
    subLastDisplayedSub = null;
    lastRenderedText = "";
    lastRenderedSourceText = "";
    lastRenderedCueToken = "";
    pendingRenderText = null;
    pendingRenderSourceText = "";
    pendingRenderCueToken = "";
    overlay.setContent(`<div class="ps-container"></div>`);
  }
  function ensureOverlayLoaded() {
    if (overlayLoaded || !polyscriptEnabled || !iinaWindowLoaded) return;
    try {
      overlay.simpleMode();
      applyAppearanceSettings();
      if (typeof overlay.setClickable === "function") {
        overlay.setClickable(true);
      }
      if (typeof overlay.onMessage === "function") {
        overlay.onMessage("ps:lookup", (payload) => {
          if (!lastClickedWord || !payload) return;
          // Resolve the destination locally instead of accepting URLs from the web view.
          const info = dictCache.get(normalizeWord(lastClickedWord));
          const link = buildLookupLinks(lastClickedWord, info).find(item => item.label === payload.label);
          if (link) void openUrlExternal(link.href);
        });
        overlay.onMessage("ps:pronounce", (payload) => {
          if (!payload || typeof payload.text !== "string") return;
          lastOverlayInteractionAt = Date.now();
          void pronounceReading(payload.text);
        });
        overlay.onMessage("ps:definitionClosed", finishDefinition);
        overlay.onMessage("ps:select", (payload) => {
          if (!payload || typeof payload !== "object") return;
          lastOverlayInteractionAt = Date.now();
          if (payload.kind === "word") {
            lastClickedWord = payload.text || "";
            clearSentenceAutoResume();
            if (safeGetBoolean("pause") !== true) core.pause();
            definitionOpen = !!payload.hasCard;
            refreshDefinitionSubtitle();
          }
        });
      }
      overlay.show();
      overlay.setOpacity(1);
      overlayLoaded = true;
      syncNativeSubtitleVisibility();
    } catch (e) {
      console.log(`POLYSCRIPT-ERROR: Failed to load overlay: ${e.message}`);
    }
  }
  function pollForSubtitleChanges() {
    try {
      if (typeof mpv.getString !== "function" || !polyscriptEnabled) {
        return;
      }
      const currentSourceKey = getSelectedSubtitleSourceKey();
      if (subtitleEntries && subtitleEntriesSourceKey && currentSourceKey && subtitleEntriesSourceKey !== currentSourceKey) {
        usingFullFileTranslation = false;
        usingNativeTargetSubs = false;
        primeSubtitleEntriesForSelectedTrack("track-change");
        return;
      }
      if (!getSelectedSubTrack()) {
        maybeAutoSelectSourceSubtitleTrack("poll");
      }
      maybeResyncNativeSubtitleVisibility();
      const exactTimelineMode = hasExactSubtitleTimeline();
      const rawCurrentText = exactTimelineMode ? "" : getLiveSubtitleText();
      // A gap separates identical live cues even while the old line is held on screen.
      const liveActive = !!rawCurrentText.trim();
      if (liveActive && !liveCueActive) liveCueSequence++;
      liveCueActive = liveActive;
      const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
      const isPaused = typeof mpv.getFlag === "function" ? mpv.getFlag("pause") : false;
      const tMs = subtitleTimeMs(timePos);
      const activeEntry = subtitleEntries && tMs != null ? findEntryAtTime(subtitleEntries, tMs, lastActiveSubtitleIndex) : { entry: null, index: -1 };
      if (typeof (activeEntry == null ? void 0 : activeEntry.index) === "number") {
        if (activeEntry.entry) {
          lastActiveSubtitleIndex = activeEntry.index;
        } else if (activeEntry.index >= 0) {
          lastActiveSubtitleIndex = Math.max(0, activeEntry.index - 1);
        }
      } else if (!(activeEntry == null ? void 0 : activeEntry.entry)) {
        lastActiveSubtitleIndex = -1;
      }
      if (exactTimelineMode && (activeEntry == null ? void 0 : activeEntry.entry)) {
        prefetchExactTimelineTranslations(activeEntry, "poll");
      }
      const subtitleScene = composeSubtitleScene({
        activeEntry,
        rawCurrentText,
        timePos,
        exactTimelineMode
      });
      const currentText = subtitleScene.currentText;
      const sourceChanged = exactTimelineMode && showSourceSubtitles &&
        !getSecondaryTargetLang() && subtitleScene.sourceText !== lastSourceOverlayText;
      lastSourceOverlayText = subtitleScene.sourceText;
      // A queued dictionary refresh can still contain the previous secondary cue.
      if (sourceChanged && pendingRenderCueToken === subtitleScene.cueToken) {
        pendingRenderSourceText = lastSourceOverlayText;
      }
      const cueToken = subtitleScene.cueToken;
      if (typeof timePos === "number") {
        if (lastTimePos != null && timePos < lastTimePos - 0.5) {
          lastPausedSentenceIndex = -1;
        }
        lastTimePos = timePos;
      }
      if (sentenceMode && (activeEntry == null ? void 0 : activeEntry.entry) && tMs != null) {
        const { entry, index } = activeEntry;
        if (entry && entry.endMs != null) {
          const pauseLeadMs = exactTimelineMode ? FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS : 250;
          if (tMs >= entry.endMs - pauseLeadMs && !isPaused) {
            handleSentencePause(index);
          }
        }
      }
      if (sentenceMode && sentenceLiveMode && lastSubtitleText && currentText !== lastSubtitleText) {
        if (sentenceLivePendingAccept && !isPaused) {
          sentenceLivePendingAccept = false;
        } else if (!isPaused) {
          sentenceLiveIndex += 1;
          sentenceLivePendingAccept = true;
          handleSentencePause(sentenceLiveIndex);
          return;
        } else {
          return;
        }
      }
      const now = Date.now();
      const trimmedText = currentText.trim();
      const hasRenderableCue = subtitleScene.hasRenderableCue;
      const elapsed = subFirstShownAt ? now - subFirstShownAt : Infinity;
      const needsMinHold = !!subLastDisplayedSub && elapsed < contentAwareMinDisplay(subLastDisplayedText);
      const useDisplaySmoothing = !exactTimelineMode;
      if (!exactTimelineMode && !usingFullFileTranslation && !usingNativeTargetSubs && trimmedText) {
        translateLine(currentText);
        ensureSecondarySubtitleTranslation(currentText, cueToken);
        prefetchUpcomingTranslations(currentText);
      }
      if (hasRenderableCue) {
        const changed = cueToken !== subLastDisplayedCueToken;
        if (changed) {
          subFirstShownAt = now;
          subLastDisplayedText = currentText;
          subLastDisplayedCueToken = cueToken;
          lastSubtitleText = currentText;
          lastOriginalText = currentText;
          lastOriginalCueToken = cueToken;
          lastOriginalSourceText = lastSourceOverlayText;
          lastCueSecondarySourceText = subtitleScene.secondarySourceText || "";
          console.log(`POLYSCRIPT: New subtitle: ${currentText}`);
        }
        if (overlayLoaded && (changed || sourceChanged || lastRenderedCueToken !== cueToken)) {
          if (usingFullFileTranslation || usingNativeTargetSubs || exactTimelineMode) {
            renderSubtitleOverlay(currentText, lastSourceOverlayText);
            if (exactTimelineMode && !usingFullFileTranslation && !usingNativeTargetSubs) {
              maybeStartExactTimelineFullFileTranslation("playback");
            }
          } else {
            const cached = lineTranslationCache.get(currentText);
            if (cached) {
              const secondary = getSecondarySubtitleState(currentText, cached);
              renderSubtitleOverlay(cached, secondary.text);
            } else if (lastRenderedText) {
              clearSubtitleOverlay();
            }
          }
        }
      } else {
        if (useDisplaySmoothing && needsMinHold) {
          return;
        }
        subLastDisplayedText = "";
        subLastDisplayedCueToken = "";
        lastCueSecondarySourceText = "";
        subFirstShownAt = 0;
        subLastDisplayedSub = null;
        if (lastSubtitleText) {
          lastSubtitleText = "";
          lastOriginalText = "";
          lastOriginalCueToken = "";
          lastOriginalSourceText = "";
          clearSubtitleOverlay();
        }
      }
    } catch (e) {
      console.log(`POLYSCRIPT-ERROR: Polling failed: ${e.message}`);
    }
  }
  var cachedTrackList = null;
  var cachedTrackListAt = 0;
  var TRACK_LIST_CACHE_MS = 1500;
  function invalidateTrackListCache() {
    cachedTrackList = null;
    cachedTrackListAt = 0;
  }
  function readTrackList() {
    const now = Date.now();
    if (cachedTrackList && now - cachedTrackListAt < TRACK_LIST_CACHE_MS) return cachedTrackList;
    try {
      const tracks = typeof mpv.getNative === "function" ? mpv.getNative("track-list") : null;
      if (Array.isArray(tracks)) {
        cachedTrackList = tracks;
        cachedTrackListAt = now;
        return tracks;
      }
    } catch (_) {
    }
    return cachedTrackList || [];
  }
  function getSelectedSubTrack() {
    try {
      const tracks = readTrackList();
      if (Array.isArray(tracks)) {
        const sid = typeof (mpv == null ? void 0 : mpv.getString) === "function" ? String(mpv.getString("sid") || "") : "";
        const sidNumber = Number(sid);
        if (sidNumber > 0) {
          return tracks.find((t) => t.type === "sub" && Number(t.id) === sidNumber) || null;
        }
        const secondaryId = Number(safeGetString("secondary-sid"));
        return tracks.find(t => t.type === "sub" && t.selected && Number(t.id) !== secondaryId) || null;
      }
    } catch {
    }
    return null;
  }
  function getSubtitleTrackById(id) {
    try {
      const tracks = readTrackList();
      if (!Array.isArray(tracks)) return null;
      return tracks.find((t) => t && t.type === "sub" && Number(t.id) === Number(id)) || null;
    } catch {
      return null;
    }
  }
  function isPrimarySubtitleTrackSelected(id) {
    var _a5;
    const desiredId = Number(id);
    if (!Number.isFinite(desiredId)) return false;
    try {
      const coreSubtitleId = (_a5 = core == null ? void 0 : core.subtitle) == null ? void 0 : _a5.id;
      if (Number(coreSubtitleId) === desiredId) return true;
    } catch {
    }
    const selected = getSelectedSubTrack();
    if (selected && Number(selected.id) === desiredId) return true;
    try {
      const sid = typeof mpv.getString === "function" ? mpv.getString("sid") : "";
      return String(sid) === String(desiredId);
    } catch {
      return false;
    }
  }
  function setPrimarySubtitleTrack(id) {
    const desiredId = id == null || id === "no" ? null : Number(id);
    try {
      if ((core == null ? void 0 : core.subtitle) && Number.isFinite(desiredId)) {
        core.subtitle.id = desiredId;
      }
    } catch {
    }
    try {
      if (Number.isFinite(desiredId)) {
        mpv.command("set", ["sid", String(desiredId)]);
      } else {
        mpv.command("set", ["sid", "no"]);
      }
    } catch {
    }
    try {
      if (Number.isFinite(desiredId)) {
        mpv.set("sid", desiredId);
      } else {
        mpv.set("sid", "no");
      }
    } catch {
    }
  }
  function findSubtitleTrackByExternalPath(path) {
    const target = String(path || "").trim();
    if (!target) return null;
    try {
      const tracks = readTrackList();
      if (!Array.isArray(tracks)) return null;
      return tracks.find((track) => {
        if (!track || track.type !== "sub") return false;
        const externalPath = String(track["external-filename"] || track["external_filename"] || "").trim();
        return externalPath === target;
      }) || null;
    } catch {
      return null;
    }
  }
  function isAutoSourceSubtitleSelectionEnabled() {
    return autoPickSourceSubtitlesEnabled;
  }
  function listSubtitleTracks() {
    try {
      const tracks = readTrackList();
      if (!Array.isArray(tracks)) return [];
      return tracks.filter((t) => t && t.type === "sub" && typeof t.id === "number").filter((t) => {
        const title = String(t.title || "").toLowerCase();
        const forced = !!t.forced;
        if (forced) return false;
        if (title.includes("forced")) return false;
        return true;
      });
    } catch {
      return [];
    }
  }
  var SUBTITLE_DEBUG_PREFIX = "/tmp/psdebug_";
  var SUBTITLE_DEBUG_MAX_LINES = 240;
  var SUBTITLE_DEBUG_ENABLED = false;
  var subtitleDebugLines = [];
  var subtitleDebugSequence = 0;
  function sanitizeSubtitleTrackForDebug(track) {
    if (!track || typeof track !== "object") return null;
    return {
      id: track.id,
      type: track.type,
      selected: !!track.selected,
      default: !!track.default,
      forced: !!track.forced,
      title: String(track.title || ""),
      lang: String(track.lang || track.language || ""),
      external: !!(track["external-filename"] || track["external_filename"]),
      codec: String(track.codec || ""),
      dependent: !!track.dependent,
      image: !!track.image
    };
  }
  function writeSubtitleDebugSnapshot(reason, extra = {}) {
    if (!SUBTITLE_DEBUG_ENABLED) return;
    try {
      const snapshot = {
        at: (/* @__PURE__ */ new Date()).toISOString(),
        reason: String(reason || ""),
        // What the reader asked for.
        targetLang: getEffectiveTargetLang(),
        // How the plugin decided to answer, which is where the bugs live.
        usingNativeTargetSubs,
        usingFullFileTranslation,
        translatingFile,
        polyscriptEnabled,
        useNativeSubsWhenAvailable,
        entries: Array.isArray(subtitleEntries) ? subtitleEntries.length : 0,
        ...extra
      };
      const line = JSON.stringify(snapshot);
      subtitleDebugLines.push(line);
      while (subtitleDebugLines.length > SUBTITLE_DEBUG_MAX_LINES) {
        subtitleDebugLines.shift();
      }
      subtitleDebugSequence += 1;
      file.write(`${SUBTITLE_DEBUG_PREFIX}${String(subtitleDebugSequence).padStart(4, "0")}.json`, `${line}
`);
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: Subtitle debug snapshot failed: ${String((error == null ? void 0 : error.message) || error)}`);
    }
  }
  var NATIVE_SUBTITLE_LANG_ALIASES = {
    iw: "he",
    jw: "jv",
    in: "id",
    mo: "ro",
    sh: "sr",
    eng: "en",
    spa: "es",
    fra: "fr",
    fre: "fr",
    deu: "de",
    ger: "de",
    ita: "it",
    por: "pt",
    rus: "ru",
    jpn: "ja",
    kor: "ko",
    zho: "zh",
    chi: "zh",
    ell: "el",
    gre: "el",
    heb: "he",
    ara: "ar",
    hin: "hi",
    nld: "nl",
    dut: "nl",
    nor: "no-family",
    nob: "no-family",
    nno: "no-family",
    fil: "fil",
    tgl: "fil",
    lat: "la"
  };
  function normalizeLangForSubtitleMatch(code) {
    const raw = String(code || "").trim().toLowerCase().replace(/_/g, "-");
    if (!raw) return "";
    const zhSimplified = ["zh", "zh-cn", "zh-sg", "zh-my", "zh-hans"];
    if (zhSimplified.includes(raw) || raw.startsWith("zh-hans-") || raw.startsWith("zh-cn-") || raw.startsWith("zh-sg-")) {
      return "zh-hans";
    }
    const zhTraditional = ["zh-tw", "zh-hk", "zh-mo", "zh-hant"];
    if (zhTraditional.includes(raw) || raw.startsWith("zh-hant-") || raw.startsWith("zh-tw-") || raw.startsWith("zh-hk-")) {
      return "zh-hant";
    }
    if (raw === "no" || raw === "nb" || raw === "nn") return "no-family";
    if (raw === "tl" || raw === "fil") return "fil";
    if (NATIVE_SUBTITLE_LANG_ALIASES[raw]) return NATIVE_SUBTITLE_LANG_ALIASES[raw];
    const [base, ...rest] = raw.split("-");
    const canonicalBase = NATIVE_SUBTITLE_LANG_ALIASES[base] || base;
    if (canonicalBase === "no-family" || canonicalBase === "fil" || canonicalBase === "zh-hans" || canonicalBase === "zh-hant") {
      return canonicalBase;
    }
    return rest.length ? `${canonicalBase}-${rest.join("-")}` : canonicalBase;
  }
  function normalizeBaseLang(langCode) {
    const normalized = normalizeLangForSubtitleMatch(langCode);
    if (!normalized) return "";
    if (normalized === "zh-hans" || normalized === "zh-hant" || normalized === "no-family" || normalized === "fil") {
      return normalized;
    }
    return normalized.split(/[-_]/)[0];
  }
  function langMatchesTarget(trackLang, target) {
    const available = normalizeLangForSubtitleMatch(trackLang);
    const requested = normalizeLangForSubtitleMatch(target);
    if (!available || !requested) return false;
    if (available === requested) return true;
    if (available.startsWith(requested + "-")) return true;
    if (requested.startsWith(available + "-")) return true;
    return normalizeBaseLang(available) === normalizeBaseLang(requested);
  }
  function getLanguageSearchTokens(value) {
    const tokens = /* @__PURE__ */ new Set();
    const raw = String(value || "").trim();
    if (!raw) return tokens;
    const resolvedCode = resolveLanguageInput(raw);
    const normalizedCode = normalizeLangForSubtitleMatch(resolvedCode || raw);
    const baseCode = normalizeBaseLang(normalizedCode);
    const displayName = resolvedCode ? getLangLabel(resolvedCode) : "";
    [raw, resolvedCode, normalizedCode, baseCode, displayName].forEach((candidate) => {
      const normalized = String(candidate || "").trim().toLowerCase();
      if (normalized) tokens.add(normalized);
    });
    return tokens;
  }
  function primaryTrackCandidates() {
    const secondary = Number(safeGetString("secondary-sid"));
    return listSubtitleTracks().filter(track => track.id !== secondary);
  }
  function findNativeTargetTrack(target) {
    const tracks = primaryTrackCandidates();
    const targetTokens = getLanguageSearchTokens(target);
    for (const track of tracks) {
      const lang = track.lang || track.language || "";
      if (langMatchesTarget(lang, target)) {
        return track;
      }
      const title = String(track.title || "").toLowerCase().trim();
      if (!title) continue;
      const standaloneLabel = title.replace(/^[\[\(\{\s]+|[\]\)\}\s]+$/g, "").trim();
      if ([...targetTokens].some((token) => token && standaloneLabel === token)) {
        return track;
      }
    }
    return null;
  }
  function primeSubtitleEntriesForSelectedTrack(reason = "selected-track", options = {}) {
    clearSubtitleEntriesState();
    void ensureSentenceEntries().then((ok) => {
      if (!ok) {
        console.log(`POLYSCRIPT: No parsed subtitle entries available for ${reason}.`);
        syncNativeSubtitleVisibility();
        if (options.autoSourceTrackId != null) {
          handleAutoSourceTrackProbeFailure(options.autoSourceTrackId, reason);
        }
        return;
      }
      if (options.autoSourceTrackId != null) {
        confirmAutoSourceTrack(options.autoSourceTrackId);
      }
      maybeStartExactTimelineFullFileTranslation(reason);
      restartSubtitlePoller();
      syncNativeSubtitleVisibility();
      prefetchUpcomingTransliterations();
    }).catch((error) => {
      console.log(`POLYSCRIPT-ERROR: Failed to prepare subtitle entries for ${reason}: ${String((error == null ? void 0 : error.message) || error)}`);
      syncNativeSubtitleVisibility();
      if (options.autoSourceTrackId != null) {
        handleAutoSourceTrackProbeFailure(options.autoSourceTrackId, reason);
      }
    });
  }
  function tryUseNativeTargetSubtitles() {
    if (!useNativeSubsWhenAvailable || !polyscriptEnabled) {
      writeSubtitleDebugSnapshot("try-native-target-disabled", {
        useNativeSubsWhenAvailable,
        polyscriptEnabled
      });
      return false;
    }
    const effectiveTarget = getEffectiveTargetLang();
    if (!effectiveTarget) {
      writeSubtitleDebugSnapshot("try-native-target-no-target");
      return false;
    }
    writeSubtitleDebugSnapshot("try-native-target-start", {
      effectiveTarget
    });
    let nativeTrack = null;
    try {
      nativeTrack = findNativeTargetTrack(effectiveTarget);
    } catch (error) {
      writeSubtitleDebugSnapshot("try-native-target-error", {
        effectiveTarget,
        error: String((error == null ? void 0 : error.message) || error)
      });
      console.log(`POLYSCRIPT-WARN: Native target subtitle probe failed for ${effectiveTarget}: ${String((error == null ? void 0 : error.message) || error)}`);
      return false;
    }
    writeSubtitleDebugSnapshot("try-native-target", {
      effectiveTarget,
      nativeCandidate: sanitizeSubtitleTrackForDebug(nativeTrack)
    });
    if (!nativeTrack || typeof nativeTrack.id !== "number") return false;
    const current = getSelectedSubTrack();
    if (current && current.id === nativeTrack.id && usingNativeTargetSubs) return true;
    return requestPrimarySubtitleTrackSelection(
      nativeTrack,
      "native-target",
      () => {
        var _a5;
        lastNativeSubId = nativeTrack.id;
        usingFullFileTranslation = false;
        usingNativeTargetSubs = true;
        sourceTrackAutoSelectedForFile = true;
        const sourceCandidate = pickSecondarySourceTrack(nativeTrack.id);
        lastSourceSubId = (_a5 = sourceCandidate == null ? void 0 : sourceCandidate.id) != null ? _a5 : null;
        primeSubtitleEntriesForSelectedTrack("native-target");
        const label = String(nativeTrack.title || nativeTrack.lang || nativeTrack.language || nativeTrack.id);
        core.osd(`POLYSCRIPT: Using native ${label} subtitles`, 2e3);
        console.log(`POLYSCRIPT: Switched to native target-language subtitle track id=${nativeTrack.id} lang=${label}`);
      },
      () => {
        console.log(`POLYSCRIPT-ERROR: Failed to verify native target subtitle selection id=${nativeTrack.id}`);
        scheduleAutoSelectSourceSubtitleRetry("native-target-verify-failed");
      }
    );
  }
  var LANGUAGE_ROUTING_MATRIX = { "en": ["de", "nl", "no", "sv", "es", "fr", "da", "en"], "es": ["pt", "fr", "it", "en", "gl", "ca", "de"], "fr": ["es", "pt", "it", "en", "de", "ca", "ru"], "de": ["en", "nl", "no", "da", "sv", "ru", "fr"], "it": ["es", "fr", "pt", "en", "de", "ca", "ru"], "pt": ["es", "fr", "it", "en", "gl", "ca", "de"], "ru": ["uk", "pl", "en", "cs", "de", "es", "fr"], "ja": ["en", "de", "zh", "fr", "ko", "es", "ru"], "ko": ["en", "ja", "de", "zh", "ru", "es", "fr"], "zh": ["en", "de", "es", "ru", "fr", "ja", "pt"], "ar": ["he", "en", "es", "fr", "de", "ru", "it"], "hi": ["ur", "en", "de", "es", "ru", "fr", "pt"], "bn": ["en", "de", "ru", "fr", "es", "hi", "nl"], "tr": ["en", "de", "es", "fr", "ja", "ru", "he"], "pl": ["ru", "cs", "uk", "en", "de", "es", "fr"], "nl": ["de", "en", "no", "sv", "es", "da", "fr"], "sv": ["en", "de", "da", "no", "nl", "ru", "es"], "da": ["en", "de", "sv", "no", "nl", "ru", "fr"], "no": ["en", "de", "da", "sv", "nl", "ru", "es"], "fi": ["en", "es", "ru", "de", "fr", "pt", "it"], "cs": ["ru", "pl", "en", "uk", "de", "es", "fr"], "el": ["en", "es", "de", "ru", "fr", "it", "pt"], "he": ["en", "es", "fr", "de", "ru", "pt", "it"], "hu": ["fi", "en", "de", "es", "fr", "ru", "pt"], "ro": ["es", "fr", "it", "pt", "en", "de", "ru"], "th": ["en", "fr", "es", "de", "ru", "he", "pt"], "vi": ["en", "fr", "es", "de", "ru", "he", "pt"], "id": ["ms", "en", "fr", "es", "de", "ru", "he"], "ms": ["id", "en", "fr", "es", "de", "ru", "he"], "uk": ["ru", "pl", "en", "de", "cs", "fr", "es"], "bg": ["ru", "en", "pl", "uk", "es", "de", "cs"], "hr": ["ru", "en", "pl", "uk", "de", "es", "cs"], "sr": ["ru", "en", "pl", "uk", "de", "es", "cs"], "sk": ["ru", "cs", "pl", "en", "uk", "de", "es"], "sl": ["ru", "pl", "en", "uk", "cs", "de", "es"], "et": ["fi", "en", "es", "de", "ru", "fr", "pt"], "lv": ["ru", "en", "de", "pl", "uk", "fr", "cs"], "lt": ["ru", "en", "pl", "cs", "de", "uk", "es"], "ka": ["en", "de", "es", "fr", "ru", "nl", "pt"], "ur": ["hi", "en", "es", "de", "ru", "fr", "pt"], "ta": ["en", "de", "ja", "es", "fr", "ru", "zh"], "te": ["en", "de", "ja", "es", "fr", "ru", "zh"], "ml": ["en", "ja", "de", "zh", "ru", "fr", "es"], "kn": ["en", "ja", "de", "es", "fr", "ru", "zh"], "gu": ["hi", "en", "de", "es", "ru", "fr", "it"], "mr": ["en", "de", "fr", "hi", "ru", "es", "nl"], "pa": ["en", "de", "ru", "es", "fr", "hi", "pl"], "af": ["de", "en", "nl", "no", "fr", "sv", "da"], "ca": ["es", "pt", "fr", "it", "en", "gl", "de"], "eu": ["en", "es", "fr", "de", "ru", "he", "pt"], "gl": ["es", "pt", "fr", "it", "en", "ca", "de"], "la": ["it", "es", "pt", "fr", "en", "de", "ru"], "tl": ["en", "es", "fr", "ru", "ms", "de", "pt"], "iw": ["he", "en", "es", "fr", "de", "ru", "pt"], "jw": ["ms", "en", "id", "fr", "de", "es", "ru"], "lzh": ["zh", "ja", "ko", "en", "de", "es", "ru"] };
  LANGUAGE_ROUTING_MATRIX.grc = ["es", "en", "la", "el", "it", "fr", "de"];
  function getTrackLanguageHint(track) {
    const direct = String((track == null ? void 0 : track.lang) || (track == null ? void 0 : track.language) || "").trim();
    if (direct) return direct;
    const title = String((track == null ? void 0 : track.title) || "").trim();
    if (!title) return "";
    const titleTokens = title.toLowerCase().split(/[^a-z\u00c0-\u024f\u0370-\u03ff]+/u).filter(Boolean);
    const titleTokenSet = new Set(titleTokens);
    for (const [code, name] of Object.entries(GOOGLE_TRANSLATE_LANGS)) {
      const normalizedCode = normalizeBaseLang(code);
      const normalizedName = String(name || "").toLowerCase();
      if (titleTokenSet.has(String(code).toLowerCase()) || titleTokenSet.has(normalizedCode) || titleTokenSet.has(normalizedName)) {
        return code;
      }
    }
    return "";
  }
  function getRoutingTargetCode(targetLanguage) {
    const normalized = normalizeSubtitleComparisonText(targetLanguage);
    if (normalized === "ancient greek" || normalized === "grc") return "grc";
    return normalizeBaseLang(targetLanguage);
  }
  function getOptimalSourceLang(targetLanguage, availableLangs) {
    if (!availableLangs || availableLangs.length === 0) return { lang: null, reason: "no_captions" };
    if (!targetLanguage) return { lang: availableLangs[0], reason: "no_target" };
    let targetCode = getRoutingTargetCode(targetLanguage);
    const idealSources = (LANGUAGE_ROUTING_MATRIX[targetCode] || ["en"]).slice();
    if (!idealSources.includes(targetCode)) {
      idealSources.unshift(targetCode);
    }
    for (const preferred of idealSources) {
      for (const avail of availableLangs) {
        const baseAvail = normalizeBaseLang(avail);
        if (baseAvail === preferred) {
          let reason = "routing_matrix";
          if (preferred === targetCode) reason = "direct_match";
          else if (preferred === "en") reason = "fallback_english";
          return { lang: avail, reason, preferred };
        }
      }
    }
    const enTrack = availableLangs.find((l) => normalizeBaseLang(l) === "en");
    if (enTrack) return { lang: enTrack, reason: "absolute_fallback_en" };
    return { lang: availableLangs[0], reason: "last_resort" };
  }
  function pickBestSourceSubtitleTrack(tracks, targetLangOverride, options = {}) {
    var _a5, _b;
    if (!Array.isArray(tracks) || !tracks.length) return null;
    const availableLangs = tracks.map(getTrackLanguageHint).filter(Boolean);
    const effectiveTarget = targetLangOverride || getEffectiveTargetLang();
    const routing = availableLangs.length > 1 ? getOptimalSourceLang(effectiveTarget, availableLangs) : null;
    const scored = tracks.map((track) => {
      let score = 0;
      if (options.honorSelected !== false && track.selected) score += 1e4;
      if (track.default) score += 400;
      if (track["external-filename"] || track["external_filename"]) score += 120;
      const title = String(track.title || "").toLowerCase();
      if (title.includes("sdh") || title.includes("hearing") || title.includes("commentary")) {
        score -= 60;
      }
      if (title.includes("sign")) {
        score -= 25;
      }
      if (routing && routing.lang) {
        const trackLang = normalizeBaseLang(getTrackLanguageHint(track));
        const routedLang = normalizeBaseLang(routing.lang);
        if (trackLang && routedLang && trackLang === routedLang) {
          score += 500;
        }
      }
      return { track, score };
    });
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return Number(a.track.id) - Number(b.track.id);
    });
    if (routing) {
      const winner = (_a5 = scored[0]) == null ? void 0 : _a5.track;
      const winnerLang = winner ? getTrackLanguageHint(winner) || "?" : "?";
      console.log(`POLYSCRIPT: Source language routing: target=${effectiveTarget}, optimal=${routing.lang} (${routing.reason}), selected=${winnerLang}`);
    }
    return ((_b = scored[0]) == null ? void 0 : _b.track) || null;
  }
  var AUTO_SOURCE_TRACK_MAX_ATTEMPTS = 36;
  var AUTO_SOURCE_TRACK_RETRY_MS = 900;
  function clearAutoSelectSourceSubtitleRetry() {
    if (sourceTrackAutoSelectRetryTimer) {
      clearTimeout(sourceTrackAutoSelectRetryTimer);
      sourceTrackAutoSelectRetryTimer = null;
    }
  }
  function clearPrimarySubtitleSelectionVerification() {
    if (primarySubtitleSelectionVerificationTimer) {
      clearTimeout(primarySubtitleSelectionVerificationTimer);
      primarySubtitleSelectionVerificationTimer = null;
    }
  }
  function clearAutoSourceProbeRetry() {
    if (sourceTrackAutoProbeRetryTimer) {
      clearTimeout(sourceTrackAutoProbeRetryTimer);
      sourceTrackAutoProbeRetryTimer = null;
    }
  }
  function scheduleAutoSelectSourceSubtitleRetry(reason = "retry", delayMs = AUTO_SOURCE_TRACK_RETRY_MS) {
    if (sourceTrackAutoSelectRetryTimer) return;
    if (primarySubtitleSelectionVerificationTimer) return;
    if (!polyscriptEnabled || !isAutoSourceSubtitleSelectionEnabled()) return;
    if (getSelectedSubTrack()) return;
    if (sourceTrackAutoSelectedForFile) return;
    if (sourceTrackSelectionAttempts >= AUTO_SOURCE_TRACK_MAX_ATTEMPTS) return;
    sourceTrackAutoSelectRetryTimer = setTimeout(() => {
      sourceTrackAutoSelectRetryTimer = null;
      if (!getSelectedSubTrack()) {
        maybeAutoSelectSourceSubtitleTrack(reason);
      }
    }, delayMs);
  }
  function getAutoSelectableSourceTracks() {
    return primaryTrackCandidates().filter(track => !sourceTrackAutoRejectedIds.has(track.id));
  }
  function confirmAutoSourceTrack(trackId) {
    if (typeof trackId === "number") {
      lastNativeSubId = trackId;
      lastSourceSubId = trackId;
    }
    sourceTrackAutoProbePendingId = null;
    clearAutoSelectSourceSubtitleRetry();
    clearAutoSourceProbeRetry();
    sourceTrackAutoSelectedForFile = true;
  }
  function handleAutoSourceTrackProbeFailure(trackId, reason = "auto-source") {
    if (typeof trackId === "number") {
      sourceTrackAutoRejectedIds.add(trackId);
    }
    sourceTrackAutoProbePendingId = null;
    clearSubtitleEntriesState();
    sourceTrackAutoSelectedForFile = false;
    const remaining = getAutoSelectableSourceTracks();
    if (!remaining.length) {
      sourceTrackAutoSelectedForFile = true;
      console.log(`POLYSCRIPT-WARN: No usable subtitle source track found after trying ${sourceTrackAutoRejectedIds.size} tracks.`);
      core.osd("POLYSCRIPT: No usable subtitle track found", 2200);
      return;
    }
    setPrimarySubtitleTrack("no");
    sourceTrackAutoProbeRetryTimer = setTimeout(() => {
      sourceTrackAutoProbeRetryTimer = null;
      maybeAutoSelectSourceSubtitleTrack(`${reason}-next-track`);
    }, 250);
  }
  function requestPrimarySubtitleTrackSelection(track, reason, onConfirmed, onRejected) {
    if (!track || typeof track.id !== "number") return false;
    clearPrimarySubtitleSelectionVerification();
    try {
      writeSubtitleDebugSnapshot(`${reason}-set-before`, {
        candidate: sanitizeSubtitleTrackForDebug(track)
      });
      if (!shouldHideNativeSubtitleRendering()) safeSetBoolean("sub-visibility", true);
      setPrimarySubtitleTrack(track.id);
      const immediateSelected = isPrimarySubtitleTrackSelected(track.id);
      writeSubtitleDebugSnapshot(`${reason}-set-immediate`, {
        candidate: sanitizeSubtitleTrackForDebug(track),
        immediateSelected
      });
      if (immediateSelected) {
        onConfirmed == null ? void 0 : onConfirmed(track, "immediate");
        return true;
      }
      primarySubtitleSelectionVerificationTimer = setTimeout(() => {
        primarySubtitleSelectionVerificationTimer = null;
        const confirmed = isPrimarySubtitleTrackSelected(track.id);
        writeSubtitleDebugSnapshot(`${reason}-set-verified`, {
          candidate: sanitizeSubtitleTrackForDebug(track),
          confirmed
        });
        if (confirmed) {
          onConfirmed == null ? void 0 : onConfirmed(track, "verified");
        } else {
          onRejected == null ? void 0 : onRejected(track);
        }
      }, 300);
      return true;
    } catch (error) {
      writeSubtitleDebugSnapshot(`${reason}-set-error`, {
        candidate: sanitizeSubtitleTrackForDebug(track),
        error: String((error == null ? void 0 : error.message) || error)
      });
      onRejected == null ? void 0 : onRejected(track);
      return false;
    }
  }
  function maybeAutoSelectSourceSubtitleTrack(reason = "unknown") {
    try {
      return maybeAutoSelectSourceSubtitleTrackUnsafe(reason);
    } catch (error) {
      writeSubtitleDebugSnapshot(`auto-select-fatal:${reason}`, {
        error: String((error == null ? void 0 : error.message) || error),
        stack: String((error == null ? void 0 : error.stack) || "")
      });
      console.log(`POLYSCRIPT-ERROR: Auto-select subtitle track crashed: ${String((error == null ? void 0 : error.message) || error)}`);
      scheduleAutoSelectSourceSubtitleRetry(`${reason}-fatal`);
      return false;
    }
  }
  function maybeAutoSelectSourceSubtitleTrackUnsafe(reason = "unknown") {
    if (!polyscriptEnabled) {
      writeSubtitleDebugSnapshot(`auto-select-disabled:${reason}`, { polyscriptEnabled });
      return false;
    }
    if (!isAutoSourceSubtitleSelectionEnabled()) {
      writeSubtitleDebugSnapshot(`auto-select-disabled:${reason}`, { autoPickSourceSubtitlesEnabled });
      return false;
    }
    writeSubtitleDebugSnapshot(`auto-select-start:${reason}`);
    try {
      if (tryUseNativeTargetSubtitles()) return true;
    } catch (error) {
      writeSubtitleDebugSnapshot(`auto-select-native-error:${reason}`, {
        error: String((error == null ? void 0 : error.message) || error)
      });
      console.log(`POLYSCRIPT-WARN: Native subtitle probing failed; falling back to source auto-select: ${String((error == null ? void 0 : error.message) || error)}`);
    }
    writeSubtitleDebugSnapshot(`auto-select-after-native:${reason}`);
    const selected = getSelectedSubTrack();
    if (selected && typeof selected.id === "number") {
      if (sourceTrackAutoProbePendingId === selected.id) {
        writeSubtitleDebugSnapshot(`auto-select-probe-pending:${reason}`, {
          selected: sanitizeSubtitleTrackForDebug(selected)
        });
        return false;
      }
      const preferredTrack = pickBestSourceSubtitleTrack(getAutoSelectableSourceTracks(), void 0, { honorSelected: false });
      if (preferredTrack && preferredTrack.id !== selected.id) {
        console.log(`POLYSCRIPT: Switching source subtitle from track ${selected.id} to preferred track ${preferredTrack.id}.`);
      } else {
        writeSubtitleDebugSnapshot(`auto-select-existing:${reason}`, {
          selected: sanitizeSubtitleTrackForDebug(selected)
        });
        clearAutoSelectSourceSubtitleRetry();
        lastNativeSubId = selected.id;
        lastSourceSubId = selected.id;
        sourceTrackAutoSelectedForFile = true;
        if (!(Array.isArray(subtitleEntries) && subtitleEntries.length)) {
          primeSubtitleEntriesForSelectedTrack("auto-source-existing", { autoSourceTrackId: selected.id });
        }
        return false;
      }
    }
    if (sourceTrackAutoSelectedForFile) {
      writeSubtitleDebugSnapshot(`auto-select-already-done:${reason}`);
      return false;
    }
    if (sourceTrackSelectionAttempts >= AUTO_SOURCE_TRACK_MAX_ATTEMPTS) {
      writeSubtitleDebugSnapshot(`auto-select-max-attempts:${reason}`);
      return false;
    }
    const now = Date.now();
    writeSubtitleDebugSnapshot(`auto-select-before-attempt:${reason}`, {
      lastSourceTrackSelectionAttemptAt,
      sinceLastAttemptMs: now - lastSourceTrackSelectionAttemptAt
    });
    if (now - lastSourceTrackSelectionAttemptAt < AUTO_SOURCE_TRACK_RETRY_MS) {
      writeSubtitleDebugSnapshot(`auto-select-cooldown:${reason}`, {
        lastSourceTrackSelectionAttemptAt,
        sinceLastAttemptMs: now - lastSourceTrackSelectionAttemptAt
      });
      scheduleAutoSelectSourceSubtitleRetry(`${reason}-cooldown`);
      return false;
    }
    lastSourceTrackSelectionAttemptAt = now;
    sourceTrackSelectionAttempts += 1;
    const tracks = getAutoSelectableSourceTracks();
    if (!tracks.length) {
      writeSubtitleDebugSnapshot(`auto-select-no-tracks:${reason}`);
      if (sourceTrackAutoRejectedIds.size > 0) {
        sourceTrackAutoSelectedForFile = true;
        core.osd("POLYSCRIPT: No usable subtitle track found", 2200);
      } else {
        scheduleAutoSelectSourceSubtitleRetry(`${reason}-tracks-pending`);
      }
      return false;
    }
    const candidate = pickBestSourceSubtitleTrack(tracks, void 0, { honorSelected: false });
    if (!candidate || typeof candidate.id !== "number") {
      writeSubtitleDebugSnapshot(`auto-select-no-candidate:${reason}`, {
        filteredTracks: tracks.map(sanitizeSubtitleTrackForDebug)
      });
      scheduleAutoSelectSourceSubtitleRetry(`${reason}-no-candidate`);
      return false;
    }
    try {
      writeSubtitleDebugSnapshot(`auto-select-candidate:${reason}`, {
        candidate: sanitizeSubtitleTrackForDebug(candidate),
        filteredTracks: tracks.map(sanitizeSubtitleTrackForDebug)
      });
      return requestPrimarySubtitleTrackSelection(
        candidate,
        `auto-select:${reason}`,
        (confirmedTrack, confirmationMode) => {
          clearAutoSelectSourceSubtitleRetry();
          lastNativeSubId = confirmedTrack.id;
          lastSourceSubId = confirmedTrack.id;
          sourceTrackAutoProbePendingId = confirmedTrack.id;
          const label = String(confirmedTrack.title || confirmedTrack.lang || confirmedTrack.language || confirmedTrack.id);
          core.osd(`POLYSCRIPT: Trying subtitles (${label})`, 1200);
          console.log(`POLYSCRIPT: Trying source subtitle track id=${confirmedTrack.id} reason=${reason} mode=${confirmationMode}`);
          writeSubtitleDebugSnapshot(`auto-select-applied:${reason}`, {
            candidate: sanitizeSubtitleTrackForDebug(confirmedTrack),
            confirmationMode
          });
          primeSubtitleEntriesForSelectedTrack("auto-source", { autoSourceTrackId: confirmedTrack.id });
        },
        (rejectedTrack) => {
          console.log(`POLYSCRIPT-WARN: Auto-select subtitle track did not stick id=${rejectedTrack.id} reason=${reason}`);
          writeSubtitleDebugSnapshot(`auto-select-rejected:${reason}`, {
            candidate: sanitizeSubtitleTrackForDebug(rejectedTrack)
          });
          scheduleAutoSelectSourceSubtitleRetry(`${reason}-verify-failed`);
        }
      );
    } catch (e) {
      console.log(`POLYSCRIPT-ERROR: Auto-select subtitle track failed: ${e.message}`);
      scheduleAutoSelectSourceSubtitleRetry(`${reason}-set-failed`);
      return false;
    }
  }
  function getSubtitleFilePath() {
    try {
      const track = getSelectedSubTrack();
      if (!track) return null;
      return track["external-filename"] || track["external_filename"] || null;
    } catch {
      return null;
    }
  }
  function getSubtitleFilePathForTrack(track) {
    try {
      if (!track) return null;
      return track["external-filename"] || track["external_filename"] || null;
    } catch {
      return null;
    }
  }
  function getEmbeddedSubTrackIndexForTrack(track) {
    try {
      if (!track || track.external) return null;
      const tracks = readTrackList();
      if (Array.isArray(tracks)) {
        const embeddedSubs = tracks.filter((t) => t && t.type === "sub" && !t.external).sort((a, b) => Number(a.id) - Number(b.id));
        const position = embeddedSubs.findIndex((t) => Number(t.id) === Number(track.id));
        if (position >= 0) return position;
      }
      const id = Number(track.id);
      return Number.isFinite(id) && id >= 1 ? id - 1 : null;
    } catch {
      return null;
    }
  }
  function getEmbeddedSubTrackIndex() {
    try {
      const track = getSelectedSubTrack();
      return getEmbeddedSubTrackIndexForTrack(track);
    } catch {
      return null;
    }
  }
  function getVideoPath() {
    try {
      const path = mpv.getString("path");
      if (!path || path.startsWith("http://") || path.startsWith("https://")) return null;
      return path;
    } catch {
      return null;
    }
  }
  function getSelectedSubtitleSourceKey() {
    var _a5, _b;
    try {
      const track = getSelectedSubTrack();
      if (!track) return "";
      const externalPath = String(track["external-filename"] || track["external_filename"] || "").trim();
      const ffIndex = (_b = (_a5 = track["ff-index"]) != null ? _a5 : track["ff_index"]) != null ? _b : "";
      const trackId = typeof track.id === "number" ? track.id : "";
      const videoPath = String(getVideoPath() || "").trim();
      return JSON.stringify([trackId, externalPath, ffIndex, videoPath]);
    } catch {
      return "";
    }
  }
  function hasTimedSubtitleEntry(entry) {
    return !!entry && Number.isFinite(entry.startMs) && Number.isFinite(entry.endMs);
  }
  function hasExactSubtitleTimeline() {
    return Array.isArray(subtitleEntries) && subtitleEntries.length > 0 && subtitleEntries.some((entry) => hasTimedSubtitleEntry(entry)) && !sentenceLiveMode;
  }
  function clearSubtitleEntriesState() {
    resetSuppressionResync();
    subtitleEntries = null;
    sourceSubtitleEntries = null;
    subtitleEntriesSourceKey = "";
    sourceSubtitleEntriesSourceKey = "";
    lastActiveSubtitleIndex = -1;
    lastSourceSubtitleIndex = -1;
    lastPausedSentenceIndex = -1;
    sentenceLiveMode = false;
    sentenceLivePendingAccept = false;
    lastSourceOverlayText = "";
  }
  function getSubtitlePollIntervalMs() {
    return hasExactSubtitleTimeline() ? FILE_TIMELINE_SUBTITLE_POLL_MS : LIVE_SUBTITLE_POLL_MS;
  }
  function stableStringHash(value) {
    let h = 5381;
    const str = String(value || "");
    for (let i = 0; i < str.length; i += 1) {
      h = (h << 5) + h + str.charCodeAt(i) >>> 0;
    }
    return h.toString(36);
  }
  var FFMPEG_CANDIDATE_PATHS = [
    "/opt/homebrew/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
    "/usr/bin/ffmpeg"
  ];
  function resolveFfmpegBinary() {
    for (const candidate of FFMPEG_CANDIDATE_PATHS) {
      try {
        if (file.exists(candidate)) return candidate;
      } catch (_) {
      }
    }
    try {
      if (utils && typeof utils.fileInPath === "function" && utils.fileInPath("ffmpeg")) return "ffmpeg";
    } catch (_) {
    }
    return null;
  }
  var CONVERTIBLE_SUBTITLE_EXTENSIONS = [".ass", ".ssa", ".vtt", ".sub", ".sbv", ".smi"];
  function isConvertibleSubtitlePath(path) {
    const lower = String(path || "").toLowerCase();
    return CONVERTIBLE_SUBTITLE_EXTENSIONS.some((ext) => lower.endsWith(ext));
  }
  async function convertExternalSubtitleToSrt(sourcePath) {
    if (!utils || typeof utils.exec !== "function") return null;
    const ffmpegBin = resolveFfmpegBinary();
    if (!ffmpegBin) return null;
    const source = String(sourcePath || "").trim();
    if (!source) return null;
    const outPath = `/tmp/polyscript_external_${stableStringHash(source)}.srt`;
    try {
      if (typeof (file == null ? void 0 : file.exists) === "function" && file.exists(outPath)) return outPath;
      const result = await utils.exec(ffmpegBin, ["-y", "-i", source, outPath], null, null, null);
      if (result && result.status === 0 && file.exists(outPath)) {
        console.log(`POLYSCRIPT: converted subtitle ${source} -> ${outPath}`);
        return outPath;
      }
      console.log(`POLYSCRIPT-WARN: could not convert subtitle ${source}`);
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: subtitle conversion failed: ${String((error == null ? void 0 : error.message) || error)}`);
    }
    return null;
  }
  async function extractEmbeddedSubToSrt() {
    if (!utils || typeof utils.exec !== "function") {
      return null;
    }
    const ffmpegBin = resolveFfmpegBinary();
    if (!ffmpegBin) return null;
    const videoPath = getVideoPath();
    const ffIndex = getEmbeddedSubTrackIndex();
    if (!videoPath || ffIndex == null) return null;
    const outPath = `/tmp/polyscript_embedded_${stableStringHash(videoPath)}_s${ffIndex}.srt`;
    if (typeof (file == null ? void 0 : file.exists) === "function" && file.exists(outPath)) return outPath;
    const args = ["-y", "-i", videoPath, "-map", `0:s:${ffIndex}`, outPath];
    const result = await utils.exec(ffmpegBin, args, null, null, null);
    if (result && result.status === 0 && file.exists(outPath)) {
      return outPath;
    }
    return null;
  }
  async function extractEmbeddedSubToSrtForTrack(track) {
    if (!utils || typeof utils.exec !== "function") {
      return null;
    }
    const ffmpegBin = resolveFfmpegBinary();
    if (!ffmpegBin) return null;
    const videoPath = getVideoPath();
    const ffIndex = getEmbeddedSubTrackIndexForTrack(track);
    if (!videoPath || ffIndex == null) return null;
    const outPath = `/tmp/polyscript_embedded_${stableStringHash(videoPath)}_s${ffIndex}.srt`;
    if (typeof (file == null ? void 0 : file.exists) === "function" && file.exists(outPath)) return outPath;
    const args = ["-y", "-i", videoPath, "-map", `0:s:${ffIndex}`, outPath];
    const result = await utils.exec(ffmpegBin, args, null, null, null);
    if (result && result.status === 0 && file.exists(outPath)) {
      return outPath;
    }
    return null;
  }
  function stripUnrenderedSubtitleTags(value) {
    return String(value || "").replace(/<\/?font\b[^>]*>/gi, "").replace(/[ \t]{2,}/g, " ");
  }
  function stripAssOverrideTags(value) {
    return String(value || "").replace(/\{\\[^}]*\}/g, "").replace(/\{an\d\}/gi, "").replace(/[ \t]{2,}/g, " ");
  }
  var PS_STYLE_ITALIC = 1;
  var PS_STYLE_BOLD = 2;
  var PS_STYLE_UNDERLINE = 4;
  var PS_STYLE_BITS = [PS_STYLE_ITALIC, PS_STYLE_BOLD, PS_STYLE_UNDERLINE];
  function subtitleStyleBitFor(name) {
    const key = String(name || "").toLowerCase();
    if (key === "i" || key === "em") return PS_STYLE_ITALIC;
    if (key === "b" || key === "strong") return PS_STYLE_BOLD;
    if (key === "u") return PS_STYLE_UNDERLINE;
    return 0;
  }
  var PS_SUBTITLE_TAG_RE = /\{\\([ibu])([01])\}|<\s*(\/?)\s*(i|b|u|em|strong|font)\b[^>]*>|<\s*br\s*\/?\s*>|\{\\[^}]*\}|\{an\d\}/gi;
  function parseInlineSubtitleFormatting(value) {
    const raw = String(value || "");
    let text = "";
    const masks = [];
    let mask = 0;
    const depth = new Map(PS_STYLE_BITS.map((bit) => [bit, 0]));
    const applyDepth = () => {
      mask = 0;
      for (const bit of PS_STYLE_BITS) {
        if (depth.get(bit) > 0) mask |= bit;
      }
    };
    const push = (chunk) => {
      for (let i = 0; i < chunk.length; i += 1) {
        text += chunk[i];
        masks.push(mask);
      }
    };
    let cursor = 0;
    let match;
    PS_SUBTITLE_TAG_RE.lastIndex = 0;
    while (match = PS_SUBTITLE_TAG_RE.exec(raw)) {
      push(raw.slice(cursor, match.index));
      cursor = match.index + match[0].length;
      if (match[1]) {
        const bit = subtitleStyleBitFor(match[1]);
        if (bit) {
          depth.set(bit, match[2] === "1" ? depth.get(bit) + 1 : 0);
          applyDepth();
        }
        continue;
      }
      if (match[4]) {
        const bit = subtitleStyleBitFor(match[4]);
        if (!bit) continue;
        depth.set(bit, match[3] ? Math.max(0, depth.get(bit) - 1) : depth.get(bit) + 1);
        applyDepth();
        continue;
      }
      if (/^<\s*br/i.test(match[0])) {
        push("\n");
        continue;
      }
    }
    push(raw.slice(cursor));
    for (let i = text.length - 1; i > 0; i -= 1) {
      if (/[ \t]/.test(text[i]) && /[ \t]/.test(text[i - 1])) {
        text = text.slice(0, i) + text.slice(i + 1);
        masks.splice(i, 1);
      }
    }
    return { text, masks };
  }
  function stripSubtitleFormatting(value) {
    return parseInlineSubtitleFormatting(value).text;
  }
  function subtitleTimeMs(timePos, delayProperty = "sub-delay") {
    if (!Number.isFinite(timePos)) return null;
    const delay = safeGetNumber(delayProperty);
    return Math.round((timePos - (Number.isFinite(delay) ? delay : 0)) * 1e3);
  }
  function getLiveSubtitleText() {
    if (typeof mpv.getString !== "function") return "";
    return mpv.getString("sub-text") || "";
  }
  function splitFormattedSubtitleLines(formatted) {
    const text = String((formatted == null ? void 0 : formatted.text) || "");
    const masks = Array.isArray(formatted == null ? void 0 : formatted.masks) ? formatted.masks : [];
    const lines = [];
    let start = 0;
    for (let i = 0; i <= text.length; i += 1) {
      if (i === text.length || text[i] === "\n") {
        lines.push({ text: text.slice(start, i), masks: masks.slice(start, i) });
        start = i + 1;
      }
    }
    return lines;
  }
  function wrapSubtitleStyleMask(html, mask) {
    let out = String(html || "");
    if (mask & PS_STYLE_UNDERLINE) out = `<u>${out}</u>`;
    if (mask & PS_STYLE_BOLD) out = `<b>${out}</b>`;
    if (mask & PS_STYLE_ITALIC) out = `<i>${out}</i>`;
    return out;
  }
  function formattedSubtitleToHtml(formatted) {
    const text = String((formatted == null ? void 0 : formatted.text) || "");
    const masks = Array.isArray(formatted == null ? void 0 : formatted.masks) ? formatted.masks : [];
    let html = "";
    let runStart = 0;
    const maskAt = (index) => Number(masks[index]) || 0;
    for (let i = 1; i <= text.length; i += 1) {
      if (i === text.length || maskAt(i) !== maskAt(runStart)) {
        html += wrapSubtitleStyleMask(escapeHtml(text.slice(runStart, i)), maskAt(runStart));
        runStart = i;
      }
    }
    return html;
  }
  function subtitleStyleMaskForRange(masks, start, end) {
    for (let i = start; i < end && i < masks.length; i += 1) {
      const mask = Number(masks[i]) || 0;
      if (mask) return mask;
    }
    return 0;
  }
  function parseSrt(text) {
    const blocks = text.replace(/\r/g, "").split(/\n\n+/);
    const entries = [];
    for (const block of blocks) {
      const lines = block.split("\n").filter(Boolean);
      if (lines.length < 2) continue;
      const index = lines[0].trim();
      const time = lines[1].trim();
      const timeMatch = time.match(
        /(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/
      );
      let startMs = null;
      let endMs = null;
      if (timeMatch) {
        const toMs = (h, m, s, ms) => (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1e3 + Number(ms);
        startMs = toMs(timeMatch[1], timeMatch[2], timeMatch[3], timeMatch[4]);
        endMs = toMs(timeMatch[5], timeMatch[6], timeMatch[7], timeMatch[8]);
      }
      const content = stripUnrenderedSubtitleTags(
        stripAssOverrideTags(lines.slice(2).join("\n"))
      ).trim();
      entries.push({ index, time, content, startMs, endMs });
    }
    // Binary lookup requires chronological order. Keep untimed rows for translation.
    return entries.sort((a, b) => (a.startMs == null ? Infinity : a.startMs) - (b.startMs == null ? Infinity : b.startMs));
  }
  function msToSrtTimestamp(ms) {
    const h = Math.floor(ms / 36e5);
    const m = Math.floor(ms % 36e5 / 6e4);
    const s = Math.floor(ms % 6e4 / 1e3);
    const f = ms % 1e3;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(f).padStart(3, "0")}`;
  }
  function enforceMinCueDuration(entries) {
    if (!entries || !entries.length) return entries;
    if (entries.some((entry) => hasTimedSubtitleEntry(entry))) {
      return entries;
    }
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.startMs == null || e.endMs == null) continue;
      const minDur = contentAwareMinDisplay(e.content);
      const dur = e.endMs - e.startMs;
      if (dur >= minDur) continue;
      let newEnd = e.startMs + minDur;
      if (i + 1 < entries.length && entries[i + 1].startMs != null) {
        newEnd = Math.min(newEnd, entries[i + 1].startMs);
      }
      if (newEnd > e.endMs) {
        e.endMs = newEnd;
        e.time = `${msToSrtTimestamp(e.startMs)} --> ${msToSrtTimestamp(e.endMs)}`;
      }
    }
    return entries;
  }
  async function ensureSentenceEntries() {
    const currentSourceKey = getSelectedSubtitleSourceKey();
    if (subtitleEntries && subtitleEntries.length && subtitleEntriesSourceKey === currentSourceKey) {
      sentenceLiveMode = false;
      sentenceLivePendingAccept = false;
      return true;
    }
    clearSubtitleEntriesState();
    let path = getSubtitleFilePath();
    if (path && !path.toLowerCase().endsWith(".srt")) {
      path = isConvertibleSubtitlePath(path) ? await convertExternalSubtitleToSrt(path) : null;
    }
    if (!path) {
      path = await extractEmbeddedSubToSrt();
    }
    if (!path) return false;
    try {
      const raw = file.read(path);
      if (!raw) return false;
      subtitleEntries = parseSrt(raw);
      subtitleEntriesSourceKey = currentSourceKey || path;
      sentenceLiveMode = false;
      sentenceLivePendingAccept = false;
      return !!subtitleEntries.length;
    } catch {
      clearSubtitleEntriesState();
      return false;
    }
  }
  async function ensureSourceSubtitleEntries() {
    var _a5;
    if (!showSourceSubtitles && !getSecondaryTargetLang() || !hasExactSubtitleTimeline()) {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return false;
    }
    if (usingFullFileTranslation && Array.isArray(subtitleEntries) && subtitleEntries.length) {
      const sourceKey2 = `translated:${subtitleEntriesSourceKey}`;
      if (sourceSubtitleEntriesSourceKey === sourceKey2 && (sourceSubtitleEntries == null ? void 0 : sourceSubtitleEntries.length)) {
        return true;
      }
      sourceSubtitleEntries = subtitleEntries.map((entry) => ({
        index: entry.index,
        time: entry.time,
        content: String(entry.sourceContent || "").trim(),
        startMs: entry.startMs,
        endMs: entry.endMs
      })).filter((entry) => entry.content);
      sourceSubtitleEntriesSourceKey = sourceKey2;
      lastSourceSubtitleIndex = -1;
      return sourceSubtitleEntries.length > 0;
    }
    if (!usingNativeTargetSubs) {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return false;
    }
    const selectedTrack = getSelectedSubTrack();
    const selectedId = selectedTrack && typeof selectedTrack.id === "number" ? selectedTrack.id : null;
    const sourceTrack = lastSourceSubId != null && lastSourceSubId !== selectedId ? getSubtitleTrackById(lastSourceSubId) : pickSecondarySourceTrack(selectedId);
    if (!sourceTrack || typeof sourceTrack.id !== "number") {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return false;
    }
    lastSourceSubId = sourceTrack.id;
    const sourceKey = JSON.stringify([sourceTrack.id, getSubtitleFilePathForTrack(sourceTrack) || "", (_a5 = getEmbeddedSubTrackIndexForTrack(sourceTrack)) != null ? _a5 : "", String(getVideoPath() || "").trim()]);
    if (sourceSubtitleEntriesSourceKey === sourceKey && (sourceSubtitleEntries == null ? void 0 : sourceSubtitleEntries.length)) {
      return true;
    }
    let path = getSubtitleFilePathForTrack(sourceTrack);
    if (path && !path.toLowerCase().endsWith(".srt")) {
      path = isConvertibleSubtitlePath(path) ? await convertExternalSubtitleToSrt(path) : null;
    }
    if (!path) {
      path = await extractEmbeddedSubToSrtForTrack(sourceTrack);
    }
    if (!path) {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return false;
    }
    try {
      const raw = file.read(path);
      if (!raw) return false;
      sourceSubtitleEntries = parseSrt(raw);
      sourceSubtitleEntriesSourceKey = sourceKey;
      lastSourceSubtitleIndex = -1;
      return !!sourceSubtitleEntries.length;
    } catch {
      sourceSubtitleEntries = null;
      sourceSubtitleEntriesSourceKey = "";
      lastSourceSubtitleIndex = -1;
      lastSourceOverlayText = "";
      return false;
    }
  }
  function buildSrt(entries) {
    return entries.map((e) => `${e.index}
${e.time}
${e.content}
`).join("\n");
  }
  function findEntryAtTime(entries, tMs, lastIndex) {
    if (!entries || !entries.length || !Number.isFinite(tMs)) return { entry: null, index: -1 };
    const previous = entries[lastIndex];
    const next = entries[lastIndex + 1];
    if (hasTimedSubtitleEntry(previous) && tMs >= previous.startMs && tMs < previous.endMs &&
        (!hasTimedSubtitleEntry(next) || tMs < next.startMs)) {
      return { entry: previous, index: lastIndex };
    }
    // Upper bound gives the next cue in a gap and the latest start in an overlap.
    let low = 0;
    let high = entries.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const entry = entries[mid];
      if (hasTimedSubtitleEntry(entry) && entry.startMs <= tMs) low = mid + 1;
      else high = mid;
    }
    if (low > 0 && tMs < entries[low - 1].endMs) {
      return { entry: entries[low - 1], index: low - 1 };
    }
    return { entry: null, index: hasTimedSubtitleEntry(entries[low]) ? low : -1 };
  }
  async function translateBatch(texts, targetLang2) {
    const chunks = sharedChunkTextsForGoogle(texts);
    const results = new Array(chunks.length);
    let nextChunk = 0;
    const workerCount = Math.min(1, chunks.length);
    const worker = async () => {
      while (nextChunk < chunks.length) {
        const index = nextChunk;
        nextChunk += 1;
        const chunk = chunks[index];
        const combinedTranslation = await translateText(chunk.combined, targetLang2);
        const translatedTexts = sharedSplitBulkTranslation(
          combinedTranslation,
          SHARED_GT_SEPARATOR,
          chunk.texts.length
        );
        results[index] = chunk.texts.map((source, lineIndex) => translatedTexts[lineIndex] || source);
        if (nextChunk < chunks.length) await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    };
    await Promise.all(Array.from({ length: workerCount }, worker));
    return results.flat();
  }
  async function translatePreparedSubtitleEntries(entries, targetLang2) {
    const texts = entries.map((entry) => String((entry == null ? void 0 : entry.content) || "").replace(/\n/g, " <|ps_line|> "));
    if (!texts.length) return [];
    return translateBatch(texts, targetLang2);
  }
  function getPreparedSubtitleTranslationKey(sourcePath, targetLang2) {
    return JSON.stringify([
      String(sourcePath || "").trim(),
      String(getVideoPath() || "").trim(),
      String(targetLang2 || "").trim(),
      "google",
    ]);
  }
  async function activatePreparedSubtitleTrack(outPath, entries) {
    let selectedTrack = findSubtitleTrackByExternalPath(outPath);
    if (!selectedTrack) {
      mpv.command("sub-add", [outPath, "select"]);
      await new Promise((resolve) => setTimeout(resolve, 300));
      selectedTrack = findSubtitleTrackByExternalPath(outPath);
    }
    if (!selectedTrack || typeof selectedTrack.id !== "number") {
      throw new Error("Prepared translated subtitle track was not added to mpv.");
    }
    setPrimarySubtitleTrack(selectedTrack.id);
    usingFullFileTranslation = true;
    usingNativeTargetSubs = false;
    subtitleEntries = entries;
    subtitleEntriesSourceKey = JSON.stringify([selectedTrack.id, outPath, "", String(getVideoPath() || "").trim()]);
    exactTimelineFullFileTranslationRequestKey = "";
    restartSubtitlePoller();
    syncNativeSubtitleVisibility();
  }
  function activatePreparedSubtitleTimeline(entries, sourceKey) {
    usingFullFileTranslation = true;
    usingNativeTargetSubs = false;
    subtitleEntries = entries;
    subtitleEntriesSourceKey = String(sourceKey || getSelectedSubtitleSourceKey() || "").trim();
    sourceSubtitleEntries = entries.map((entry) => ({
      index: entry.index,
      time: entry.time,
      content: String(entry.sourceContent || "").trim(),
      startMs: entry.startMs,
      endMs: entry.endMs
    })).filter((entry) => entry.content);
    sourceSubtitleEntriesSourceKey = `prepared:${subtitleEntriesSourceKey}`;
    lastSourceSubtitleIndex = -1;
    exactTimelineFullFileTranslationRequestKey = "";
    restartSubtitlePoller();
    syncNativeSubtitleVisibility();
  }
  async function translateCurrentSubtitleFile() {
    var _a5, _b;
    console.log(`POLYSCRIPT: Translation requested (enabled=${polyscriptEnabled}, active=${translatingFile}).`);
    if (!polyscriptEnabled) return;
    invalidateTrackListCache();
    if (translatingFile) {
      retranslateWhenFree = true;
      return;
    }
    if (tryUseNativeTargetSubtitles()) return;
    const jobId = ++currentTranslateJobId;
    let path = getSubtitleFilePath();
    if (path && !path.toLowerCase().endsWith(".srt")) {
      path = isConvertibleSubtitlePath(path) ? await convertExternalSubtitleToSrt(path) : null;
      if (!path) console.log("POLYSCRIPT: subtitle file is not SRT and could not be converted");
    }
    if (!path) {
      const embeddedPath = await extractEmbeddedSubToSrt();
      if (embeddedPath) {
        path = embeddedPath;
      } else {
        console.log("POLYSCRIPT: No subtitle file available for full translation.");
        return;
      }
    }
    translatingFile = true;
    writeSubtitleDebugSnapshot("translate-start", { path });
    core.osd("POLYSCRIPT: Translating subtitles...", 3e3);
    try {
      const raw = file.read(path);
      if (!raw) throw new Error("Could not read subtitle file.");
      const entries = parseSrt(raw);
      const sourceSelectionKey = getSelectedSubtitleSourceKey() || path;
      const usePreparedOverlayTimeline = entries.some((entry) => hasTimedSubtitleEntry(entry));
      const effectiveTarget = getEffectiveTargetLang();
      const cachePath = buildPreparedSubtitleCachePath(getPreparedSubtitleTranslationKey(path, effectiveTarget));
      if (file.exists(cachePath)) {
        const cachedRaw = file.read(cachePath);
        writeSubtitleDebugSnapshot("translate-cache-hit", { cachePath });
        if (cachedRaw && preparedTranslationLooksCorrupt(cachedRaw)) {
          console.log("POLYSCRIPT: Prepared translation contains our own markers; discarding it and translating again.");
          try {
            (_a5 = file.delete) == null ? void 0 : _a5.call(file, cachePath);
          } catch (_) {
          }
        } else if (cachedRaw) {
          const cachedEntries = parseSrt(cachedRaw).map((entry, index) => {
            var _a6;
            return {
              ...entry,
              sourceContent: String(((_a6 = entries[index]) == null ? void 0 : _a6.content) || "")
            };
          });
          if (jobId !== currentTranslateJobId) return;
          if (preparedTranslationIsUntranslated(cachedEntries, entries)) {
            console.log(
              "POLYSCRIPT: Prepared translation is the source text; discarding it and translating again."
            );
            writeSubtitleDebugSnapshot("translate-cache-untranslated", { cachePath });
            try {
              (_b = file.delete) == null ? void 0 : _b.call(file, cachePath);
            } catch (_) {
            }
          } else if (usePreparedOverlayTimeline) {
            activatePreparedSubtitleTimeline(cachedEntries, sourceSelectionKey);
            core.osd("POLYSCRIPT: Loaded prepared translated timeline.", 2500);
          } else {
            await activatePreparedSubtitleTrack(cachePath, cachedEntries);
            core.osd("POLYSCRIPT: Loaded prepared translated subtitles.", 2500);
          }
          return;
        }
      }
      const translations = await translatePreparedSubtitleEntries(entries, effectiveTarget);
      if (jobId !== currentTranslateJobId) return;
      translations.forEach((t, i) => {
        entries[i].sourceContent = entries[i].content;
        const restored = restoreLineBreaks(t).trim();
        entries[i].content = restored || entries[i].content;
      });
      enforceMinCueDuration(entries);
      const untranslated = preparedTranslationIsUntranslated(
        entries.map((entry) => ({ content: entry.content })),
        entries.map((entry) => ({ content: entry.sourceContent }))
      );
      if (untranslated) {
        console.log(
          `POLYSCRIPT-WARN: Translation into ${effectiveTarget} came back as the source text; not caching it.`
        );
        writeSubtitleDebugSnapshot("translate-result-untranslated", { target: effectiveTarget });
        core.osd(`POLYSCRIPT: ${effectiveTarget} translation failed \u2014 showing the original.`, 4e3);
      }
      const translatedSrt = buildSrt(entries);
      const outPath = cachePath;
      if (!untranslated) file.write(outPath, translatedSrt);
      const prevTrack = getSelectedSubTrack();
      const prevId = prevTrack && typeof prevTrack.id === "number" ? prevTrack.id : null;
      if (prevId != null) {
        lastNativeSubId = prevId;
        lastSourceSubId = prevId;
      }
      if (usePreparedOverlayTimeline) {
        activatePreparedSubtitleTimeline(entries, sourceSelectionKey);
        core.osd("POLYSCRIPT: Translated timeline ready.", 3e3);
      } else if (!untranslated) {
        await activatePreparedSubtitleTrack(outPath, entries);
        core.osd("POLYSCRIPT: Translated subtitles loaded.", 3e3);
      }
      writeSubtitleDebugSnapshot("translate-complete", {
        path,
        target: effectiveTarget,
        translatedLines: entries.filter(
          (entry) => normalizeSubtitleComparisonText(entry.content) !== normalizeSubtitleComparisonText(entry.sourceContent)
        ).length
      });
    } catch (e) {
      exactTimelineFullFileTranslationRequestKey = "";
      const error = describeTranslationError(e);
      console.log(`POLYSCRIPT-ERROR: Subtitle translation failed: ${error}`);
      writeSubtitleDebugSnapshot("translate-failed", { path, error });
      core.osd(
        /temporarily rate-limited/.test(error) ? "POLYSCRIPT: Google is temporarily rate-limited; showing original subtitles." : "POLYSCRIPT: Subtitle translation failed.",
        3e3
      );
    } finally {
      translatingFile = false;
      if (retranslateWhenFree) {
        retranslateWhenFree = false;
        void Promise.resolve().then(() => translateCurrentSubtitleFile());
      }
    }
  }
  function restartSubtitlePoller() {
    if (subtitlePollTimer) {
      clearInterval(subtitlePollTimer);
    }
    subtitlePollTimer = setInterval(pollForSubtitleChanges, getSubtitlePollIntervalMs());
  }
  function initializeSubtitleSystem() {
    core.osd("Polyscript is active.", 5e3);
    if (polyscriptEnabled) {
      ensureOverlayLoaded();
      syncNativeSubtitleVisibility();
      maybeAutoSelectSourceSubtitleTrack("initialize");
      ensureSentenceEntries().then((ok) => {
        if (ok) {
          maybeStartExactTimelineFullFileTranslation("initialize");
          prefetchFirstLines();
          restartSubtitlePoller();
        }
      }).catch(() => {
      });
    }
    restartSubtitlePoller();
  }
  function dismissDictionaryCard(videoClick = false) {
    if (polyscriptEnabled && overlayLoaded && typeof overlay.postMessage === "function") {
      overlay.postMessage("ps:closeCard", { videoClick });
    }
  }
  // Video clicks bypass the overlay DOM. Observe before IINA handles the click.
  if (input && typeof input.onMouseDown === "function") {
    input.onMouseDown(input.MOUSE, () => {
      dismissDictionaryCard(true);
      return false;
    }, input.PRIORITY_HIGH);
  }
  const appearanceProperties = [
    "sub-font", "sub-font-size", "sub-scale", "sub-scale-by-window",
    "sub-bold", "sub-italic", "sub-color", "sub-outline-size", "sub-outline-color",
    "sub-border-style", "sub-back-color", "sub-shadow-color", "sub-shadow-offset",
    "sub-pos", "secondary-sub-pos", "sub-margin-x", "sub-margin-y", "sub-align-x", "sub-align-y"
  ];
  function refreshPlayerAppearance() {
    if (overlayLoaded && polyscriptEnabled) applyAppearanceSettings();
  }
  for (const property of appearanceProperties) {
    event.on("mpv." + property + ".changed", refreshPlayerAppearance);
  }
  event.on("mpv.pause.changed", () => {
    if (safeGetBoolean("pause") === false) dismissDictionaryCard();
    else refreshDefinitionSubtitle();
  });
  event.on("mpv.secondary-sid.changed", refreshDefinitionSubtitle);
  event.on("mpv.secondary-sub-text.changed", refreshDefinitionSubtitle);
  event.on("mpv.secondary-sub-delay.changed", () => {
    refreshDefinitionSubtitle();
    if (polyscriptEnabled && showSourceSubtitles && hasExactSubtitleTimeline()) {
      pollForSubtitleChanges();
    }
  });
  event.on("iina.file-loaded", () => {
    definitionOpen = false;
    deferredDefinitionRender = null;
    refreshPlayerAppearance();
    invalidateTrackListCache();
    usingFullFileTranslation = false;
    usingNativeTargetSubs = false;
    clearSubtitleEntriesState();
    lastTimePos = null;
    sourceTrackAutoSelectedForFile = false;
    sourceTrackSelectionAttempts = 0;
    lastSourceTrackSelectionAttemptAt = 0;
    sourceTrackAutoRejectedIds = /* @__PURE__ */ new Set();
    sourceTrackAutoProbePendingId = null;
    clearAutoSelectSourceSubtitleRetry();
    clearPrimarySubtitleSelectionVerification();
    clearAutoSourceProbeRetry();
    clearSentenceAutoResume();
    currentTranslateJobId += 1;
    resetCueTracking();
    lastLookaheadIndex = -1;
    syncNativeSubtitleVisibility();
    setTimeout(() => maybeAutoSelectSourceSubtitleTrack("file-loaded"), 450);
    setTimeout(initializeSubtitleSystem, 1500);
    if (autoLoadSubtitlesEnabled) {
      setTimeout(translateCurrentSubtitleFile, 2e3);
    }
  });
  // Expose only form fields to the sidebar, never arbitrary stored preferences.
  const sidebarKeys = [
    "polyscriptEnabled", "targetLang", "secondaryTargetLang",
    "showSourceSubtitles", "useNativeSubsWhenAvailable", "autoPickSourceSubtitles",
    "autoLoadSubtitles", "hideNativeSubtitleRendering", "showTransliteration",
    "segmentationEnabled", "sentenceMode", "sentenceAutoResume",
    "sentenceAutoResumeDelay"
  ];
  let sidebarReady = false;
  function sendSidebarSettings() {
    if (!sidebarReady) return;
    const values = {};
    for (const key of sidebarKeys) values[key] = preferences.get(key);
    try {
      sidebar.postMessage("ps:settings", values);
    } catch (error) {
      console.log("Polyscript sidebar update failed: " + error.message);
    }
  }
  function saveSetting(key, value) {
    preferences.set(key, value);
    const revision = Math.max(Date.now(), Number(preferences.get("settingsRevision") || 0) + 1);
    preferences.set("settingsRevision", revision);
    preferences.sync();
    return revision;
  }
  function saveMenuSetting(key, value) {
    settingsRevision = saveSetting(key, value);
    sendSidebarSettings();
  }
  function setupSettingsSidebar() {
    if (!sidebar) return;
    sidebarReady = false;
    // IINA clears all sidebar listeners inside loadFile. Register after navigation starts.
    sidebar.loadFile("dist/settings/index.html");
    sidebar.onMessage("ps:getSettings", () => {
      sidebarReady = true;
      sendSidebarSettings();
    });
    sidebar.onMessage("ps:setSetting", payload => {
      if (!payload || !sidebarKeys.includes(payload.key)) return;
      saveSetting(payload.key, payload.value);
      refreshPluginSettings();
    });
  }
  // The settings webview shares preferences with each player but has no change event.
  var settingsRevision = preferences.get("settingsRevision");
  function refreshPluginSettings() {
    if (!iinaWindowLoaded) return;
    const revision = preferences.get("settingsRevision");
    if (revision === settingsRevision) return;
    const flag = (key, fallback = false) => coerceBoolean(preferences.get(key), fallback);
    const language = preferences.get("targetLang");
    const primary = GOOGLE_TRANSLATE_LANGS[language] ? language : "en";
    const preferNative = flag("useNativeSubsWhenAvailable", true);
    const retranslate = primary !== targetLang ||
      preferNative !== useNativeSubsWhenAvailable;
    const autoPick = flag("autoPickSourceSubtitles", true);
    const enableAutoPick = autoPick && !autoPickSourceSubtitlesEnabled;
    targetLang = primary;
    secondaryTargetLang = preferences.get("secondaryTargetLang") || "";
    useNativeSubsWhenAvailable = preferNative;
    autoLoadSubtitlesEnabled = flag("autoLoadSubtitles");
    autoPickSourceSubtitlesEnabled = autoPick;
    hideNativeSubtitleRendering = flag("hideNativeSubtitleRendering", true);
    showSourceSubtitles = flag("showSourceSubtitles");
    segmentationEnabledSetting = flag("segmentationEnabled", true);
    sentenceMode = flag("sentenceMode");
    sentenceSettingsCache = loadSentenceSettingsFromPreferences();
    if (!sentenceMode || !sentenceSettingsCache.autoResume) clearSentenceAutoResume();
    if (!sentenceMode) {
      sentenceLiveMode = false;
      sentenceLivePendingAccept = false;
    }
    settingsRevision = revision;
    sendSidebarSettings();
    if (retranslate) {
      currentTranslateJobId++;
      clearTranslationCaches();
      usingFullFileTranslation = false;
      usingNativeTargetSubs = false;
      clearSubtitleEntriesState();
      resetCueTracking();
      restartSubtitlePoller();
    }
    const enabled = flag("polyscriptEnabled", true);
    if (enabled && enableAutoPick) maybeAutoSelectSourceSubtitleTrack("settings");
    if (enabled !== polyscriptEnabled) {
      setPolyscriptEnabled(enabled, false);
      return;
    }
    if (enabled) {
      syncNativeSubtitleVisibility();
      if (overlayLoaded) applyAppearanceSettings();
      lastRenderedCueToken = "";
      if (retranslate) translateCurrentSubtitleFile();
      else pollForSubtitleChanges();
    }
    buildMenu();
  }
  setInterval(refreshPluginSettings, 500);
  event.on("iina.window-loaded", () => {
    iinaWindowLoaded = true;
    try {
      setupSettingsSidebar();
    } catch (error) {
      console.log("Polyscript sidebar unavailable: " + error.message);
    }
    refreshPluginSettings();
    buildMenu();
    ensureOverlayLoaded();
    syncNativeSubtitleVisibility();
  });
})();
