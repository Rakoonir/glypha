import type { GlyphCharacter } from "./characters";
import { translate, type Language } from "./localization";

type UnicodeRange = [number, number, string];
type UnicodeName = [number, string, string];

export type UnicodeDatabase = {
  version: string;
  blocks: UnicodeRange[];
  scripts: UnicodeRange[];
  categories: UnicodeRange[];
  names: UnicodeName[];
  algorithmicNames: UnicodeRange[];
};

const categoryNames: Record<string, string> = {
  Cc: "Steuerzeichen",
  Cf: "Formatzeichen",
  Co: "Privat verwendbar",
  Ll: "Kleinbuchstabe",
  Lm: "Schriftmodifikator",
  Lo: "Buchstabe",
  Lt: "Titelbuchstabe",
  Lu: "Großbuchstabe",
  Mc: "Abstandszeichen",
  Me: "Kombinierendes Zeichen",
  Mn: "Kombinierendes Zeichen",
  Nd: "Dezimalziffer",
  Nl: "Zahlbuchstabe",
  No: "Zahlzeichen",
  Pc: "Verbindungszeichen",
  Pd: "Bindestrich",
  Pe: "Schließendes Satzzeichen",
  Pf: "Schließendes Anführungszeichen",
  Pi: "Öffnendes Anführungszeichen",
  Po: "Satzzeichen",
  Ps: "Öffnendes Satzzeichen",
  Sc: "Währungssymbol",
  Sk: "Modifizierendes Symbol",
  Sm: "Mathematisches Symbol",
  So: "Symbol",
  Zl: "Zeilentrenner",
  Zp: "Absatztrenner",
  Zs: "Leerzeichen",
};

export async function loadUnicodeDatabase(): Promise<UnicodeDatabase> {
  const response = await fetch("/unicode-17.json");
  if (!response.ok) {
    throw new Error(`Unicode-Daten konnten nicht geladen werden (${response.status}).`);
  }
  return (await response.json()) as UnicodeDatabase;
}

function findRange(ranges: UnicodeRange[], codePoint: number): UnicodeRange | undefined {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const range = ranges[middle];
    if (codePoint < range[0]) high = middle - 1;
    else if (codePoint > range[1]) low = middle + 1;
    else return range;
  }
  return undefined;
}

function findName(names: UnicodeName[], codePoint: number): UnicodeName | undefined {
  let low = 0;
  let high = names.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const entry = names[middle];
    if (codePoint < entry[0]) high = middle - 1;
    else if (codePoint > entry[0]) low = middle + 1;
    else return entry;
  }
  return undefined;
}

function hangulName(codePoint: number): string {
  const leading = [
    "G", "GG", "N", "D", "DD", "R", "M", "B", "BB", "S", "SS", "",
    "J", "JJ", "C", "K", "T", "P", "H",
  ];
  const vowel = [
    "A", "AE", "YA", "YAE", "EO", "E", "YEO", "YE", "O", "WA", "WAE",
    "OE", "YO", "U", "WEO", "WE", "WI", "YU", "EU", "YI", "I",
  ];
  const trailing = [
    "", "G", "GG", "GS", "N", "NJ", "NH", "D", "L", "LG", "LM", "LB",
    "LS", "LT", "LP", "LH", "M", "B", "BS", "S", "SS", "NG", "J", "C",
    "K", "T", "P", "H",
  ];
  const index = codePoint - 0xac00;
  return `Hangul Syllable ${leading[Math.floor(index / 588)]}${vowel[Math.floor((index % 588) / 28)]}${trailing[index % 28]}`;
}

export function getUnicodeCharacter(
  codePoint: number,
  database: UnicodeDatabase,
  language: Language = "de",
): GlyphCharacter | undefined {
  const category = findRange(database.categories, codePoint)?.[2];
  if (!category) return undefined;

  const block = findRange(database.blocks, codePoint)?.[2] ?? "Unicode";
  const script = findRange(database.scripts, codePoint)?.[2];
  const explicitName = findName(database.names, codePoint)?.[1];
  const algorithmic = findRange(database.algorithmicNames, codePoint);
  const name =
    explicitName ??
    (algorithmic?.[2] === "Hangul Syllable"
      ? hangulName(codePoint)
      : algorithmic?.[2].startsWith("CJK Ideograph")
        ? `CJK Unified Ideograph-${codePoint.toString(16).toUpperCase()}`
        : algorithmic
          ? `${algorithmic[2]}-${codePoint.toString(16).toUpperCase()}`
        : translate(language, categoryNames[category] ?? "Unicode-Zeichen"));
  const hex = codePoint.toString(16).toUpperCase().padStart(4, "0");

  return {
    char: String.fromCodePoint(codePoint),
    name,
    category: script ? `${block} · ${script}` : block,
    code: `U+${hex}`,
  };
}

export function findUnicodeCharacters(
  database: UnicodeDatabase,
  query: string,
  blockName: string,
  scriptName: string,
  includeUnassigned: boolean,
  limit = 240,
  language: Language = "de",
): GlyphCharacter[] {
  const term = query.trim().toLocaleLowerCase();
  const selectedBlock = database.blocks.find((block) => block[2] === blockName);
  const selectedScript = scriptName
    ? database.scripts.filter((script) => script[2] === scriptName)
    : [];
  const withinFilters = (codePoint: number) =>
    (!selectedBlock ||
      (codePoint >= selectedBlock[0] && codePoint <= selectedBlock[1])) &&
    (!scriptName || !!findRange(selectedScript, codePoint));

  const match = (character: GlyphCharacter) =>
    !term ||
    character.char.toLocaleLowerCase().includes(term) ||
    character.name.toLocaleLowerCase().includes(term) ||
    character.code.toLocaleLowerCase().includes(term) ||
    character.category.toLocaleLowerCase().includes(term);

  const cpMatch = term.match(/^(?:u\+)?([0-9a-f]{1,6})$/i);
  if (cpMatch) {
    const codePoint = Number.parseInt(cpMatch[1], 16);
    if (codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)) {
      const character = getUnicodeCharacter(codePoint, database, language);
      if (character && withinFilters(codePoint)) {
        return character.category && match(character) ? [character] : [];
      }
      if (includeUnassigned && withinFilters(codePoint)) {
        const hex = codePoint.toString(16).toUpperCase().padStart(4, "0");
        return [{
          char: String.fromCodePoint(codePoint),
          name: translate(language, "Nicht zugewiesener Codepoint"),
          category: findRange(database.blocks, codePoint)?.[2] ?? "Unicode",
          code: `U+${hex}`,
        }];
      }
    }
    return [];
  }

  if (term) {
    const results: GlyphCharacter[] = [];
    for (const [codePoint, name] of database.names) {
      if (!withinFilters(codePoint)) continue;
      const character = getUnicodeCharacter(codePoint, database, language);
      if (character && (name.toLocaleLowerCase().includes(term) || match(character))) {
        results.push({ ...character, name });
        if (results.length >= limit) return results;
      }
    }
    for (const [start, end, label] of database.algorithmicNames) {
      const generatedName =
        label === "Hangul Syllable"
          ? "hangul syllable"
          : label.startsWith("CJK Ideograph")
            ? "cjk unified ideograph"
            : label.toLocaleLowerCase();
      if (!generatedName.includes(term)) continue;
      for (let codePoint = start; codePoint <= end && results.length < limit; codePoint++) {
        if (!withinFilters(codePoint) || findName(database.names, codePoint)) continue;
        const character = getUnicodeCharacter(codePoint, database, language);
        if (character) results.push(character);
      }
      if (results.length >= limit) return results;
    }
    return results;
  }

  const ranges = selectedBlock
    ? [selectedBlock]
    : scriptName
      ? selectedScript
      : database.blocks;
  const results: GlyphCharacter[] = [];
  for (const [start, end] of ranges) {
    for (let codePoint = start; codePoint <= end && results.length < limit; codePoint++) {
      if (scriptName && !withinFilters(codePoint)) continue;
      const character = getUnicodeCharacter(codePoint, database, language);
      if (character) {
        if (character.code === "U+0000" || ["Cc", "Cf", "Cs", "Zl", "Zp"].includes(findRange(database.categories, codePoint)?.[2] ?? "")) {
          continue;
        }
        results.push(character);
      } else if (includeUnassigned && !(codePoint >= 0xd800 && codePoint <= 0xdfff)) {
        const hex = codePoint.toString(16).toUpperCase().padStart(4, "0");
        results.push({
          char: String.fromCodePoint(codePoint),
          name: translate(language, "Nicht zugewiesener Codepoint"),
          category: findRange(database.blocks, codePoint)?.[2] ?? "Unicode",
          code: `U+${hex}`,
        });
      }
    }
    if (results.length >= limit) break;
  }
  return results;
}
