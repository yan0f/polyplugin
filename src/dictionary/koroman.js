// node_modules/koroman/src/koroman.core.js
const CHO = [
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
const JUNG = [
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
const JONG = [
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
const ZWSP = "\u200A";
const CASING_ALIASES = {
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
  if (opt === null || opt === void 0) return "lowercase";
  const key = String(opt).toLowerCase();
  return CASING_ALIASES[key] ?? "lowercase";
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
const N_INSERTION_TRIGGERS = new Set(["\uC78E"]);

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
const ROMAN_MAP_STD = {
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
const ROMAN_MAP_LITERAL = {
  ...ROMAN_MAP_STD,
  "\u11AE": "d",
  "\u11C2": "h"
};

function applyRomanMapping(jamoStr, map = ROMAN_MAP_STD) {
  return [...jamoStr].map((ch) => {
    return map[ch] ?? ch;
  }).join("");
}
const CHO_RANGE = [4352, 4370];
const JUNG_RANGE = [4449, 4469];
const JONG_RANGE = [4520, 4546];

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
  if (g.type === "syllable") {
    return (map[g.cho] ?? "") + (map[g.jung] ?? "") + (g.jong ? map[g.jong] ?? "" : "");
  }
  return map[g.char] ?? g.char;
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
const DICT_MARK = "";
const DICT_PATTERN = /\u0001(\d+)\u0001/g;
const _customDictionaryStore = {};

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

export { romanize };
