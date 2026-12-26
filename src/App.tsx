import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { createPortal } from "react-dom";
import appIcon from "../src-tauri/icons/icon.ico?url";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Copy,
  Grid3X3,
  Layers,
  ListChecks,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings2,
  Smile,
  Star,
  Sun,
  X,
} from "lucide-react";
import {
  categories,
  characters,
  emojiCategories,
  emojiCharacters,
  type GlyphCharacter,
} from "./lib/characters";
import { isGlyphPossiblyMissing } from "./lib/fontSupport";
import { isLanguage, translate, type Language } from "./lib/localization";
import {
  findUnicodeCharacters,
  loadUnicodeDatabase,
  type UnicodeDatabase,
} from "./lib/unicode";

type Theme = "dark" | "light" | "system";
type View = "category" | "favorites" | "history" | "unicode" | "emoji" | "collection";
type GlyphCollection = { id: string; name: string; characters: string[] };
type CharacterMenuState = { character: GlyphCharacter; x: number; y: number };
type PaletteId = "violet" | "ocean" | "mint" | "rose" | "amber" | "custom";
type UpdateStatus = "idle" | "checking" | "available" | "installing" | "up-to-date" | "error";
const palettes: Array<{ id: Exclude<PaletteId, "custom">; name: string; accent: string; accent2: string }> = [
  { id: "violet", name: "Violett", accent: "#a78bfa", accent2: "#8968e8" },
  { id: "ocean", name: "Ozean", accent: "#38bdf8", accent2: "#0284c7" },
  { id: "mint", name: "Minze", accent: "#34d399", accent2: "#059669" },
  { id: "rose", name: "Rose", accent: "#fb7185", accent2: "#e11d48" },
  { id: "amber", name: "Bernstein", accent: "#fbbf24", accent2: "#d97706" },
];
const read = <T,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
};
function isGlyphCollection(value: unknown): value is GlyphCollection {
  if (!value || typeof value !== "object") return false;
  const collection = value as Partial<GlyphCollection>;
  return (
    typeof collection.id === "string" &&
    typeof collection.name === "string" &&
    Array.isArray(collection.characters) &&
    collection.characters.every((character) => typeof character === "string")
  );
}
function loadCollections(): GlyphCollection[] {
  const stored = read<unknown>("glyph-collections", null);
  if (Array.isArray(stored)) {
    const valid = stored.filter(isGlyphCollection);
    if (valid.length) return valid;
  }
  const legacy = read<unknown>("glyph-collection", []);
  const characters = Array.isArray(legacy)
    ? legacy.filter((character): character is string => typeof character === "string")
    : [];
  return [{ id: "default", name: "Meine Sammlung", characters }];
}
function darkenHexColor(color: string): string {
  const channels = color.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (!channels) return "#6843c8";
  const darkened = [0, 2, 4]
    .map((index) => Math.round(Number.parseInt(channels.slice(index, index + 2), 16) * 0.72))
    .map((channel) => channel.toString(16).padStart(2, "0"));
  return `#${darkened.join("")}`;
}
const allCharacters = [...characters, ...emojiCharacters];
const allBlocks = "Alle Blöcke";
const characterFromText = (char: string): GlyphCharacter => {
  const known = allCharacters.find((entry) => entry.char === char);
  if (known) return known;
  const codePoints = Array.from(char).map((part) => part.codePointAt(0) ?? 0);
  return {
    char,
    name: "Unicode-Zeichen",
    category: "Unicode",
    code: codePoints
      .map((codePoint) => `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`)
      .join(" "),
  };
};
const matches = (character: GlyphCharacter, query: string, language: Language): boolean => {
  const term = query.trim().toLocaleLowerCase();
  const localizedName = translate(language, character.name).toLocaleLowerCase();
  const localizedCategory = translate(language, character.category).toLocaleLowerCase();
  return (
    !term ||
    character.char.toLocaleLowerCase().includes(term) ||
    character.name.toLocaleLowerCase().includes(term) ||
    localizedName.includes(term) ||
    character.code.toLocaleLowerCase().includes(term) ||
    character.category.toLocaleLowerCase().includes(term) ||
    localizedCategory.includes(term) ||
    !!character.keywords?.some((keyword) => keyword.toLocaleLowerCase().includes(term))
  );
};

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const stored = read<unknown>("glyph-language", "de");
    return isLanguage(stored) ? stored : "de";
  });
  const [theme, setTheme] = useState<Theme>(() => read<Theme>("glyph-theme", "dark"));
  const [category, setCategory] = useState("Beliebt");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<GlyphCharacter | null>(characters[0]);
  const [favorites, setFavorites] = useState<string[]>(() => read<string[]>("glyph-favorites", []));
  const [history, setHistory] = useState<string[]>(() => read<string[]>("glyph-history", []));
  const [collections, setCollections] = useState<GlyphCollection[]>(loadCollections);
  const [activeCollectionId, setActiveCollectionId] = useState(() => read("glyph-active-collection", "default"));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => read("glyph-sidebar-collapsed", false));
  const [characterMenu, setCharacterMenu] = useState<CharacterMenuState | null>(null);
  const [createCollectionOpen, setCreateCollectionOpen] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [view, setView] = useState<View>("category");
  const [toast, setToast] = useState("");
  const [settings, setSettings] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
  const [updateVersion, setUpdateVersion] = useState("");
  const updateCheckStarted = useRef(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [gridSize, setGridSize] = useState<number>(() => read("glyph-grid-size", 7));
  const [palette, setPalette] = useState<PaletteId>(() => read<PaletteId>("glyph-palette", "violet"));
  const [customAccent, setCustomAccent] = useState(() => read("glyph-custom-accent", "#a78bfa"));
  const [unicodeDatabase, setUnicodeDatabase] = useState<UnicodeDatabase | null>(null);
  const [unicodeError, setUnicodeError] = useState("");
  const [block, setBlock] = useState("Basic Latin");
  const [script, setScript] = useState("");
  const [includeUnassigned, setIncludeUnassigned] = useState(false);
  const [pageSize, setPageSize] = useState(240);
  const activeCollection = collections.find((item) => item.id === activeCollectionId) ?? collections[0];
  const collection = activeCollection.characters;
  const selectedPalette = palettes.find((item) => item.id === palette) ?? palettes[0];
  const t = (text: string, values?: Record<string, string | number>) =>
    translate(language, text, values);
  const numberLocale = language === "en" ? "en-US" : "de-DE";
  const localizeUnicodeError = (message: string) =>
    message.startsWith("Unicode-Daten konnten nicht geladen werden")
      ? message.replace(
          "Unicode-Daten konnten nicht geladen werden",
          t("Unicode-Daten konnten nicht geladen werden"),
        )
      : message;
  const displayCollectionName = (item: GlyphCollection) =>
    item.id === "default" && item.name === "Meine Sammlung"
      ? t("Meine Sammlung")
      : item.name;
  const checkForUpdates = async (automatic = false) => {
    if (!isTauri()) return;
    setUpdateStatus("checking");
    try {
      const update = await check();
      if (!update) {
        setUpdateStatus("up-to-date");
        return;
      }
      setUpdateVersion(update.version);
      setUpdateStatus("available");
      if (!window.confirm(t("Version {version} ist verfügbar. Jetzt herunterladen und installieren?", { version: update.version }))) return;
      setUpdateStatus("installing");
      await update.downloadAndInstall();
      await relaunch();
    } catch (error) {
      console.error("Could not check for or install a Glypha update.", error);
      setUpdateStatus("error");
      if (automatic) setToast(t("Die Updateprüfung ist fehlgeschlagen. Bitte prüfe deine Internetverbindung."));
    }
  };

  useEffect(() => {
    localStorage.setItem("glyph-language", JSON.stringify(language));
    document.documentElement.lang = language;
    const title = language === "en" ? "Glypha – Character Table" : "Glypha – Zeichentabelle";
    document.title = title;
    if ("__TAURI_INTERNALS__" in window) {
      void getCurrentWindow().setTitle(title).catch((error: unknown) => {
        console.error("Could not update the Glypha window title.", error);
      });
    }
  }, [language]);
  useEffect(() => {
    if (updateCheckStarted.current || !isTauri()) return;
    updateCheckStarted.current = true;
    void checkForUpdates(true);
  }, [language]);
  useEffect(() => {
    localStorage.setItem("glyph-theme", JSON.stringify(theme));
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (mediaQuery.matches ? "dark" : "light") : theme;
    };
    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, [theme]);
  useEffect(() => localStorage.setItem("glyph-favorites", JSON.stringify(favorites)), [favorites]);
  useEffect(() => localStorage.setItem("glyph-history", JSON.stringify(history)), [history]);
  useEffect(() => localStorage.setItem("glyph-collections", JSON.stringify(collections)), [collections]);
  useEffect(() => localStorage.setItem("glyph-active-collection", activeCollectionId), [activeCollectionId]);
  useEffect(() => localStorage.setItem("glyph-sidebar-collapsed", JSON.stringify(sidebarCollapsed)), [sidebarCollapsed]);
  useEffect(() => localStorage.setItem("glyph-grid-size", JSON.stringify(gridSize)), [gridSize]);
  useEffect(() => localStorage.setItem("glyph-palette", JSON.stringify(palette)), [palette]);
  useEffect(() => localStorage.setItem("glyph-custom-accent", JSON.stringify(customAccent)), [customAccent]);
  useEffect(() => {
    if (!collections.some((item) => item.id === activeCollectionId)) {
      setActiveCollectionId(collections[0].id);
    }
  }, [collections, activeCollectionId]);
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent", palette === "custom" ? customAccent : selectedPalette.accent);
    root.style.setProperty(
      "--accent2",
      palette === "custom" ? darkenHexColor(customAccent) : selectedPalette.accent2,
    );
  }, [palette, customAccent, selectedPalette]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (view !== "unicode" || unicodeDatabase || unicodeError) return;
    let active = true;
    loadUnicodeDatabase()
      .then((database) => {
        if (active) setUnicodeDatabase(database);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : String(error);
        setUnicodeError(message);
        setToast(localizeUnicodeError(message));
      });
    return () => {
      active = false;
    };
  }, [view, unicodeDatabase, unicodeError, language]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectionMode(false);
        setCharacterMenu(null);
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === "c" && event.shiftKey) {
        event.preventDefault();
        void copyCollection();
      } else if (event.key.toLowerCase() === "c" && selected) {
        event.preventDefault();
        void copy(selected);
      } else if (event.key === "Enter" && selected) {
        event.preventDefault();
        addToCollection(selected);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  const visible = useMemo(() => {
    if (view === "favorites") {
      return favorites
        .map(characterFromText)
        .filter((character) => matches(character, query, language));
    }
    if (view === "history") {
      return history
        .map(characterFromText)
        .filter((character) => matches(character, query, language));
    }
    if (view === "collection") {
      return collection
        .map(characterFromText)
        .filter((character) => matches(character, query, language));
    }
    if (view === "emoji") {
      return emojiCharacters.filter(
        (character) =>
          matches(character, query, language) &&
          (category === "Alle Emojis" || character.category === category),
      );
    }
    if (view === "unicode" && unicodeDatabase) {
      return findUnicodeCharacters(
        unicodeDatabase,
        query,
        block,
        script,
        includeUnassigned,
        pageSize,
        language,
      );
    }
    return view === "category"
      ? characters.filter(
          (character) =>
            (category === "Alle Zeichen" || character.category === category) &&
            matches(character, query, language),
        )
      : [];
  }, [
    view, favorites, query, history, collection, category, unicodeDatabase, block, script,
    includeUnassigned, pageSize, language,
  ]);
  const isFavorite = !!selected && favorites.includes(selected.char);
  const unicodeCodePointCount = unicodeDatabase
    ? unicodeDatabase.categories.reduce(
        (total, [start, end, category]) =>
          total + (category === "Cs" ? 0 : end - start + 1),
        0,
      )
    : 0;
  const blockNames = unicodeDatabase
    ? [...new Set(unicodeDatabase.blocks.map((range) => range[2]))]
    : [];
  const scriptNames = unicodeDatabase
    ? [...new Set(unicodeDatabase.scripts.map((range) => range[2]))].sort()
    : [];
  const pageCanGrow = view === "unicode" && visible.length === pageSize;
  const missingGlyph = selected ? isGlyphPossiblyMissing(selected.char) : false;

  async function copyText(text: string): Promise<boolean> {
    try {
      await writeText(text);
      return true;
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        setToast(t("Kopieren nicht möglich. Bitte prüfe die Zwischenablage-Berechtigung."));
        return false;
      }
    }
  }
  async function copy(character: GlyphCharacter) {
    if (!(await copyText(character.char))) return;
    setHistory((previous) => [character.char, ...previous.filter((char) => char !== character.char)].slice(0, 60));
    setToast(t("{character} kopiert", { character: character.char }));
  }
  async function copyCollection() {
    if (!collection.length) {
      setToast(t("Die Sammlung ist noch leer"));
      return;
    }
    if (!(await copyText(collection.join("")))) return;
    setHistory((previous) => [
      ...collection.slice().reverse().filter((char) => !previous.includes(char)),
      ...previous,
    ].slice(0, 60));
    const name = displayCollectionName(activeCollection);
    setToast(
      collection.length === 1
        ? t("Ein Zeichen aus „{name}“ kopiert", { name })
        : t("{count} Zeichen aus „{name}“ kopiert", {
            count: collection.length.toLocaleString(numberLocale),
            name,
          }),
    );
  }
  function addToCollection(character: GlyphCharacter) {
    toggleCollectionMembership(character, activeCollection.id);
  }
  function toggleCollectionMembership(character: GlyphCharacter, collectionId: string) {
    const target = collections.find((item) => item.id === collectionId);
    if (!target) {
      setToast(t("Die ausgewählte Sammlung ist nicht verfügbar"));
      return;
    }
    const removing = target.characters.includes(character.char);
    setCollections((previous) =>
      previous.map((item) =>
        item.id !== collectionId
          ? item
          : {
              ...item,
              characters: item.characters.includes(character.char)
                ? item.characters.filter((char) => char !== character.char)
                : [...item.characters, character.char],
            },
      ),
    );
    setToast(
      removing
        ? t("Aus „{name}“ entfernt", { name: displayCollectionName(target) })
        : t("Zu „{name}“ hinzugefügt", { name: displayCollectionName(target) }),
    );
  }
  function openCharacterMenu(character: GlyphCharacter, x: number, y: number) {
    const menuWidth = 244;
    const estimatedHeight = Math.min(window.innerHeight - 16, 156 + collections.length * 36);
    setCharacterMenu({
      character,
      x: Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - estimatedHeight - 8)),
    });
  }
  function createCollection() {
    const name = newCollectionName.trim();
    if (!name) {
      setToast(t("Gib einen Namen für die Sammlung ein"));
      return;
    }
    if (collections.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setToast(t("Es gibt bereits eine Sammlung mit diesem Namen"));
      return;
    }
    const newCollection = { id: crypto.randomUUID(), name, characters: [] };
    setCollections((previous) => [...previous, newCollection]);
    setActiveCollectionId(newCollection.id);
    setView("collection");
    setSelectionMode(false);
    setNewCollectionName("");
    setCreateCollectionOpen(false);
    setToast(t("Sammlung „{name}“ angelegt", { name }));
  }
  function toggleFavorite(character: GlyphCharacter) {
    setFavorites((previous) =>
      previous.includes(character.char)
        ? previous.filter((char) => char !== character.char)
        : [character.char, ...previous],
    );
  }
  function openView(nextView: View, nextCategory?: string) {
    setView(nextView);
    setSelectionMode(false);
    if (nextCategory) setCategory(nextCategory);
    setPageSize(240);
  }
  function selectTile(character: GlyphCharacter) {
    if (selectionMode) addToCollection(character);
    else setSelected(character);
  }
  function retryUnicodeLoad() {
    setUnicodeError("");
    setUnicodeDatabase(null);
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className={`sidebar ${sidebarCollapsed ? "is-collapsed" : ""}`}>
        <div className="brand">
          <img className="brand-mark" src={appIcon} alt="Glypha" />
          <div>
            <div className="brand-name">glypha<span>.</span></div>
            <div className="brand-sub">by Rakoonir</div>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? t("Sidebar ausklappen") : t("Sidebar einklappen")}
            title={sidebarCollapsed ? t("Sidebar ausklappen") : t("Sidebar einklappen")}
            aria-expanded={!sidebarCollapsed}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <ChevronRight />
          </button>
        </div>
        <button title={t("Alle Zeichen")} className={`nav-item ${view === "category" ? "active" : ""}`} onClick={() => openView("category", "Beliebt")}>
          <Grid3X3 /> {t("Alle Zeichen")}
        </button>
        <button title="Unicode" className={`nav-item ${view === "unicode" ? "active" : ""}`} onClick={() => openView("unicode")}>
          <span className="nav-symbol">U+</span> Unicode <small>{unicodeDatabase ? unicodeCodePointCount.toLocaleString(numberLocale) : ""}</small>
        </button>
        <button title="Emojis" className={`nav-item ${view === "emoji" ? "active" : ""}`} onClick={() => openView("emoji", emojiCategories[0])}>
          <Smile /> Emojis
        </button>
        <button title={t("Favoriten")} className={`nav-item ${view === "favorites" ? "active" : ""}`} onClick={() => openView("favorites")}>
          <Star /> {t("Favoriten")} <small>{favorites.length}</small>
        </button>
        <button title={t("Sammlungen")} className={`nav-item ${view === "collection" ? "active" : ""}`} onClick={() => openView("collection")}>
          <Layers /> {t("Sammlungen")} <small>{collections.length}</small>
        </button>
        <button title={t("Zuletzt verwendet")} className={`nav-item ${view === "history" ? "active" : ""}`} onClick={() => openView("history")}>
          <Clock3 /> {t("Zuletzt verwendet")}
        </button>
        {view === "emoji" ? (
          <>
            <div className="side-label">{t("EMOJI-UNTERKATEGORIEN")}</div>
            <div className="category-list">
              {emojiCategories.map((emojiCategory) => (
                <button key={emojiCategory} className={`category-item ${category === emojiCategory ? "chosen" : ""}`} onClick={() => setCategory(emojiCategory)}>
                  <i /> {t(emojiCategory)} <ChevronRight />
                </button>
              ))}
            </div>
          </>
        ) : view === "category" ? (
          <>
            <div className="side-label">{t("KATEGORIEN")}</div>
            <div className="category-list">
              {categories.map((item) => (
                <button key={item} className={`category-item ${category === item ? "chosen" : ""}`} onClick={() => { setView("category"); setCategory(item); }}>
                  <i /> {t(item)} <ChevronRight />
                </button>
              ))}
            </div>
          </>
        ) : null}
        <div className="sidebar-bottom">
          <div className="tip-card">
            ✦ <span><b>{t("Schnell kopieren")}</b><p>{t("Doppelklick oder Strg+C kopiert. Rechtsklick öffnet weitere Aktionen.")}</p></span>
          </div>
          <button title={t("Einstellungen")} className="nav-item" onClick={() => setSettings(true)}><Settings2 /> {t("Einstellungen")}</button>
          <div className="version">GLYPHA <span>v0.6.0</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">
            {t("Bibliothek")} <span>/</span>{" "}
            <b>{view === "favorites" ? t("Favoriten") : view === "history" ? t("Zuletzt verwendet") : view === "unicode" ? "Unicode 17.0" : view === "emoji" ? "Emojis" : view === "collection" ? displayCollectionName(activeCollection) : t(category)}</b>
          </div>
          <div className="top-actions">
            <div className="theme-switch">
              {(["light", "dark", "system"] as Theme[]).map((item) => (
                <button key={item} className={theme === item ? "selected" : ""} onClick={() => setTheme(item)} title={t(item === "light" ? "Hell" : item === "dark" ? "Dunkel" : "System")} aria-label={t(item === "light" ? "Hell" : item === "dark" ? "Dunkel" : "System")}>
                  {item === "light" ? <Sun /> : item === "dark" ? <Moon /> : <Monitor />}
                </button>
              ))}
            </div>
            <img className="avatar" src={appIcon} alt="" />
          </div>
        </header>
        <section className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">{view === "unicode" ? `UNICODE ${unicodeDatabase?.version ?? "17.0"} · ${t("KOMPLETTER CODEPOINT-BEREICH")}` : view === "emoji" ? t("EMOJI-BIBLIOTHEK") : t("DEINE UNICODE-BIBLIOTHEK")}</div>
              <h1>{view === "favorites" ? t("Deine Favoriten") : view === "history" ? t("Zuletzt verwendet") : view === "unicode" ? t("Unicode-Datenbank") : view === "emoji" ? t(category) : view === "collection" ? displayCollectionName(activeCollection) : t(category)}</h1>
              <p>{view === "unicode" ? t("Durchsuche Unicode-Blöcke und Schriftsysteme – einschließlich nicht zugewiesener Codepoints.") : view === "collection" ? t("Deine Zeichen-Sammlung – wähle oben eine Sammlung oder lege eine neue an.") : t("Finde das passende Zeichen und kopiere es mit einem Klick.")}</p>
            </div>
            <div className="heading-count">
              <strong>{view === "unicode" && unicodeDatabase ? unicodeCodePointCount.toLocaleString(numberLocale) : visible.length.toLocaleString(numberLocale)}</strong>
              <span>{view === "unicode" ? t("ZUGEWIESENE CODEPOINTS") : t("ZEICHEN")}</span>
            </div>
          </div>
          <div className={`toolbar ${view === "unicode" ? "unicode-toolbar" : ""}`}>
            <div className="search-wrap">
              <Search />
              <input value={query} onChange={(event) => { setQuery(event.target.value); setPageSize(240); }} placeholder={t("Zeichen, Name oder Unicode suchen …")} />
              {query && <button aria-label={t("Suche löschen")} onClick={() => setQuery("")}><X /></button>}
            </div>
            {view === "unicode" && unicodeDatabase && (
              <>
                <div className="unicode-filter">
                  <span className="unicode-filter-label">{t("Unicode-Block")}</span>
                  <SettingsDropdown
                    label={t("Unicode-Block")}
                    value={block}
                    options={[
                      { value: allBlocks, label: t("Alle Blöcke") },
                      ...blockNames.map((name) => ({ value: name, label: name })),
                    ]}
                    onChange={(value) => { setBlock(value); setPageSize(240); }}
                  />
                </div>
                <div className="unicode-filter">
                  <span className="unicode-filter-label">{t("Schriftsystem")}</span>
                  <SettingsDropdown
                    label={t("Schriftsystem")}
                    value={script}
                    options={[
                      { value: "", label: t("Alle Schriftsysteme") },
                      ...scriptNames.map((name) => ({ value: name, label: name })),
                    ]}
                    onChange={(value) => { setScript(value); setBlock(allBlocks); setPageSize(240); }}
                  />
                </div>
                <label className="unassigned-toggle" title={t("Auch noch nicht zugewiesene Werte im ausgewählten Bereich anzeigen")}>
                  <input type="checkbox" checked={includeUnassigned} onChange={(event) => { setIncludeUnassigned(event.target.checked); setPageSize(240); }} />
                  <span>{t("Alle Codepoints")}</span>
                </label>
              </>
            )}
            {view !== "unicode" && (
              <button className={`grid-control ${selectionMode ? "control-active" : ""}`} onClick={() => setSelectionMode((enabled) => !enabled)} title={t("Mehrfachauswahl umschalten")}>
                <ListChecks /> {selectionMode ? t("Auswahl aktiv") : t("Mehrfachauswahl")}
              </button>
            )}
            {view === "collection" && (
              <>
                <select
                  className="filter-select collection-select"
                  aria-label={t("Sammlung auswählen")}
                  value={activeCollection.id}
                  onChange={(event) => setActiveCollectionId(event.target.value)}
                >
                  {collections.map((item) => <option key={item.id} value={item.id}>{displayCollectionName(item)}</option>)}
                </select>
                <button className="grid-control" onClick={() => setCreateCollectionOpen(true)}><Plus /> {t("Neue Sammlung")}</button>
                <button className="grid-control" onClick={() => void copyCollection()}><Copy /> {t("Sammlung kopieren")}</button>
              </>
            )}
            <button className="grid-control grid-only" onClick={() => setGridSize((size) => (size >= 9 ? 5 : size + 1))}><Grid3X3 /> {t("Raster")}</button>
          </div>
          {view === "unicode" && !unicodeDatabase && (
            <div className="database-message">
              {unicodeError ? <><AlertTriangle /><span>{localizeUnicodeError(unicodeError)}</span><button onClick={retryUnicodeLoad}>{t("Erneut versuchen")}</button></> : <span>{t("Unicode-Datenbank wird geladen …")}</span>}
            </div>
          )}
          {selectionMode && <div className="selection-banner">{collection.length === 1 ? t("Ein Zeichen in „{name}“ · Klicke weitere Zeichen zum Hinzufügen oder Entfernen.", { name: displayCollectionName(activeCollection) }) : t("{count} Zeichen in „{name}“ · Klicke weitere Zeichen zum Hinzufügen oder Entfernen.", { count: collection.length.toLocaleString(numberLocale), name: displayCollectionName(activeCollection) })}<button onClick={() => openView("collection")}>{t("Sammlung öffnen")}</button></div>}
          {visible.length ? (
            <>
              <div className="character-grid" style={{ gridTemplateColumns: `repeat(${gridSize},minmax(0,1fr))` }}>
                {visible.map((character, index) => (
                  <button
                    key={`${character.char}-${index}`}
                    className={`glyph-tile ${view === "unicode" ? "unicode-tile" : ""} ${selected?.char === character.char ? "is-selected" : ""} ${collection.includes(character.char) ? "in-collection" : ""}`}
                    aria-label={`${t(character.name)} ${character.code}`}
                    onClick={() => selectTile(character)}
                    onDoubleClick={() => void copy(character)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      openCharacterMenu(character, event.clientX, event.clientY);
                    }}
                    title={`${t(character.name)} · ${character.code}${collection.includes(character.char) ? ` · ${t("In Sammlung")}` : ""}`}
                  >
                    <span className="glyph">{character.char}</span>
                    {view === "unicode" && <span className="unicode-name">{t(character.name)}</span>}
                    <span className="glyph-code">{character.code}</span>
                    {favorites.includes(character.char) && <Star className="tile-star" />}
                    {selectionMode && collection.includes(character.char) && <Check className="tile-check" />}
                  </button>
                ))}
              </div>
              {pageCanGrow && <button className="load-more" onClick={() => setPageSize((size) => size + 240)}>{t("Weitere Codepoints laden")}</button>}
            </>
          ) : view === "unicode" && !unicodeDatabase && !unicodeError ? null : (
            <div className="empty">
              <Search /><h3>{view === "collection" && !collection.length ? t("Deine Sammlung ist leer") : t("Keine Zeichen gefunden")}</h3>
              <p>{view === "collection" && !collection.length ? t("Aktiviere die Mehrfachauswahl und füge Zeichen hinzu.") : t("Versuche einen anderen Suchbegriff oder wähle eine andere Kategorie.")}</p>
              <button onClick={() => { setQuery(""); openView(view === "emoji" ? "emoji" : "category", view === "emoji" ? emojiCategories[0] : "Beliebt"); }}>{t("Suche zurücksetzen")}</button>
            </div>
          )}
          <div className="list-footer">
            <span>{language === "en" ? `${visible.length.toLocaleString(numberLocale)} ${visible.length === 1 ? "character" : "characters"} shown` : `${visible.length.toLocaleString(numberLocale)} Zeichen angezeigt`}{view === "unicode" ? ` · Unicode ${unicodeDatabase?.version ?? "17.0"}` : ""}</span>
            <span>Unicode · UTF-8</span>
          </div>
        </section>
      </main>

      <aside className="detail-panel">
        <div className="detail-head">{t("ZEICHENDETAILS")}<button aria-label={t("Auswahl schließen")} onClick={() => setSelected(null)}><X /></button></div>
        {selected ? (
          <>
            <div className="preview-card">
              <div className="preview-char">{selected.char}</div><b>{t(selected.name)}</b><small>{t(selected.category)}</small>
            </div>
            <div className="detail-actions">
              <button className="copy-button" onClick={() => void copy(selected)}><Copy /> {t("Zeichen kopieren")}</button>
              <button
                className={`favorite-button ${isFavorite ? "favorited" : ""}`}
                aria-label={isFavorite ? t("Favorit entfernen") : t("Zu Favoriten hinzufügen")}
                onClick={() => toggleFavorite(selected)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  openCharacterMenu(selected, event.clientX, event.clientY);
                }}
              >
                <Star fill={isFavorite ? "currentColor" : "none"} />
              </button>
              <button
                className={`favorite-button ${collection.includes(selected.char) ? "favorited" : ""}`}
                aria-label={t("Sammlung auswählen")}
                title={t("Zu einer Sammlung hinzufügen")}
                onClick={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  openCharacterMenu(selected, bounds.left, bounds.bottom);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  openCharacterMenu(selected, event.clientX, event.clientY);
                }}
              >
                <Layers />
              </button>
            </div>
            <div className={`font-support ${missingGlyph ? "font-missing" : ""}`}>
              {missingGlyph ? <AlertTriangle /> : <Check />}
              {missingGlyph ? t("Glyph möglicherweise nicht verfügbar") : t("Glyph in der Systemschrift erkannt")}
            </div>
            <div className="detail-section">
              <div className="section-title">{t("INFORMATIONEN")}</div>
              <Info label="Unicode" value={selected.code} onCopy={copyText} copyTitle={t("Wert kopieren")} />
              <Info label={t("Zeichenwert")} value={selected.char} onCopy={copyText} copyTitle={t("Wert kopieren")} />
              <Info label="HTML Entity" value={`&#${selected.char.codePointAt(0)};`} onCopy={copyText} copyTitle={t("Wert kopieren")} />
              <Info label="HTML Hex" value={`&#x${(selected.char.codePointAt(0) || 0).toString(16).toUpperCase()};`} onCopy={copyText} copyTitle={t("Wert kopieren")} />
              <Info label={t("Dezimal")} value={String(selected.char.codePointAt(0))} onCopy={copyText} copyTitle={t("Wert kopieren")} />
              <Info label="UTF-8" value={Array.from(new TextEncoder().encode(selected.char)).map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ")} onCopy={copyText} copyTitle={t("Wert kopieren")} />
            </div>
            <p className="detail-hint">{t("Doppelklick oder Strg+C kopiert. Rechtsklick öffnet Aktionen für Favoriten und Sammlungen. Strg+Shift+C kopiert die Sammlung.")}</p>
          </>
        ) : <p className="no-selection">{t("Wähle ein Zeichen aus, um seine Details anzuzeigen.")}</p>}
      </aside>

      {characterMenu && (
        <div
          className="character-menu-backdrop"
          onPointerDown={() => setCharacterMenu(null)}
          onContextMenu={(event) => { event.preventDefault(); setCharacterMenu(null); }}
        >
          <div
            className="character-context-menu"
            role="menu"
            aria-label={t("Aktionen für {name}", { name: t(characterMenu.character.name) })}
            style={{ left: characterMenu.x, top: characterMenu.y }}
            onPointerDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div className="character-context-title">
              <span>{t(characterMenu.character.name)}</span>
              <small>{characterMenu.character.code}</small>
            </div>
            <button role="menuitem" onClick={() => { void copy(characterMenu.character); setCharacterMenu(null); }}>
              <Copy /> {t("Zeichen kopieren")}
            </button>
            <button role="menuitem" onClick={() => { toggleFavorite(characterMenu.character); setCharacterMenu(null); }}>
              <Star /> {favorites.includes(characterMenu.character.char) ? t("Aus Favoriten entfernen") : t("Zu Favoriten hinzufügen")}
            </button>
            <div className="character-context-divider" />
            <div className="character-context-label">{t("Sammlung auswählen")}</div>
            {collections.map((item) => {
              const containsCharacter = item.characters.includes(characterMenu.character.char);
              return (
                <button
                  role="menuitem"
                  key={item.id}
                  onClick={() => {
                    toggleCollectionMembership(characterMenu.character, item.id);
                    setCharacterMenu(null);
                  }}
                >
                  {containsCharacter ? <Check /> : <Layers />}
                  <span>{displayCollectionName(item)}</span>
                  <small>{containsCharacter ? t("Entfernen") : t("Hinzufügen")}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {settings && (
        <div className="modal-backdrop" onClick={() => setSettings(false)}>
          <div className="settings-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><h2>{t("Einstellungen")}</h2><p>{t("Darstellung, Updates und Design-System anpassen.")}</p></div><button aria-label={t("Schließen")} onClick={() => setSettings(false)}><X /></button></div>
            <div className="settings-section-label">{t("DESIGN-SYSTEM")}</div>
            <div className="setting-row">
              <span><b>{t("Darstellung")}</b><small>{t("Hell, dunkel oder dem System folgen")}</small></span>
              <SettingsDropdown
                label={t("Darstellung")}
                value={theme}
                options={[{ value: "dark", label: t("Dunkel") }, { value: "light", label: t("Hell") }, { value: "system", label: t("System") }]}
                onChange={setTheme}
              />
            </div>
            <div className="setting-row">
              <span><b>{t("Sprache")}</b><small>{t("Anzeigesprache der Anwendung")}</small></span>
              <SettingsDropdown
                label={t("Sprache")}
                value={language}
                options={[{ value: "de", label: "Deutsch" }, { value: "en", label: "English" }]}
                onChange={setLanguage}
              />
            </div>
            {isTauri() && (
              <div className="setting-row">
                <span>
                  <b>{t("Softwareupdates")}</b>
                  <small>{updateStatus === "idle" ? t("Beim Start automatisch nach Updates suchen") : t(updateStatus === "checking" ? "Suche nach Updates …" : updateStatus === "available" ? "Version {version} ist verfügbar" : updateStatus === "installing" ? "Update wird heruntergeladen und installiert …" : updateStatus === "up-to-date" ? "Du verwendest die neueste Version" : "Update fehlgeschlagen. Bitte versuche es erneut.", { version: updateVersion })}</small>
                </span>
                <button onClick={() => void checkForUpdates()} disabled={updateStatus === "checking" || updateStatus === "installing"}>
                  {t("Nach Updates suchen")}
                </button>
              </div>
            )}
            <div className="setting-row">
              <span><b>{t("Farbpalette")}</b><small>{t("Akzentfarben für Bedienelemente")}</small></span>
              <SettingsDropdown
                label={t("Farbpalette")}
                value={palette}
                options={[...palettes.map((item) => ({ value: item.id, label: t(item.name) })), { value: "custom", label: t("Eigene Farbe") }]}
                onChange={setPalette}
              />
            </div>
            <label className="setting-row color-setting">
              <span><b>{t("Eigene Akzentfarbe")}</b><small>{t("Wird als eigene Palette gespeichert")}</small></span>
              <span className="color-control">
                <span>{customAccent.toUpperCase()}</span>
                <input
                  type="color"
                  aria-label={t("Eigene Akzentfarbe")}
                  value={customAccent}
                  onChange={(event) => { setCustomAccent(event.target.value); setPalette("custom"); }}
                />
              </span>
            </label>
            <div className="palette-preview" aria-label={t("Vorschau der aktiven Akzentfarben")}>
              <span className="palette-preview-primary" />
              <span className="palette-preview-secondary" />
              <span className="palette-preview-surface" />
              <small>{palette === "custom" ? t("Eigene Palette") : t(selectedPalette.name)}</small>
            </div>
            <div className="settings-section-label settings-section-spaced">{t("WEITERE EINSTELLUNGEN")}</div>
            <div className="setting-row"><span><b>{t("Rastergröße")}</b><small>{t("Zeichen pro Zeile")}</small></span><SettingsDropdown label={t("Rastergröße")} value={gridSize} options={[{ value: 5, label: t("Klein (5)") }, { value: 7, label: t("Normal (7)") }, { value: 9, label: t("Groß (9)") }]} onChange={setGridSize} placement="top" /></div>
            <div className="setting-row"><span><b>{t("Globale Tastenkombination")}</b><small>{t("Programmfenster öffnen oder fokussieren")}</small></span><kbd>{t("Strg + Shift + Leertaste")}</kbd></div>
            <div className="setting-row"><span><b>{t("Verlauf löschen")}</b><small>{t("Zuletzt kopierte Zeichen entfernen")}</small></span><button className="danger" onClick={() => { setHistory([]); setSettings(false); }}>{t("Leeren")}</button></div>
            <footer>Glypha · Version 0.6.0</footer>
          </div>
        </div>
      )}
      {createCollectionOpen && (
        <div className="modal-backdrop" onClick={() => setCreateCollectionOpen(false)}>
          <form
            className="collection-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => { event.preventDefault(); createCollection(); }}
          >
            <div className="modal-title">
              <div><h2>{t("Neue Sammlung")}</h2><p>{t("Gib deiner Zeichen-Sammlung einen Namen.")}</p></div>
              <button type="button" aria-label={t("Schließen")} onClick={() => setCreateCollectionOpen(false)}><X /></button>
            </div>
            <label className="collection-name-label" htmlFor="collection-name">{t("Name")}</label>
            <input
              id="collection-name"
              className="collection-name-input"
              autoFocus
              maxLength={36}
              value={newCollectionName}
              onChange={(event) => setNewCollectionName(event.target.value)}
              placeholder={t("z. B. Mathe-Symbole")}
            />
            <div className="collection-modal-actions">
              <button type="button" className="grid-control" onClick={() => setCreateCollectionOpen(false)}>{t("Abbrechen")}</button>
              <button type="submit" className="copy-button"><Plus /> {t("Sammlung anlegen")}</button>
            </div>
          </form>
        </div>
      )}
      {toast && <div className="toast"><Check />{toast}</div>}
    </div>
  );
}

function Info({ label, value, onCopy, copyTitle }: { label: string; value: string; onCopy: (text: string) => Promise<boolean>; copyTitle: string }) {
  return (
    <div className="info-row">
      <span>{label}</span>
      <button title={copyTitle} onClick={() => void onCopy(value)}>{value}<Copy /></button>
    </div>
  );
}

function SettingsDropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placement = "bottom",
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  placement?: "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, options.findIndex((option) => option.value === value)),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  useEffect(() => {
    if (!open) return;
    const updateMenuPosition = () => {
      const bounds = triggerRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const estimatedHeight = Math.min(240, options.length * 38);
      const spaceBelow = window.innerHeight - bounds.bottom - 12;
      const spaceAbove = bounds.top - 12;
      const opensAbove =
        placement === "top" ||
        (spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
      const availableHeight = opensAbove ? spaceAbove : spaceBelow;
      const maxHeight = Math.max(72, Math.min(estimatedHeight, availableHeight));
      const width = Math.min(bounds.width, window.innerWidth - 24);
      const left = Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12));
      const top = opensAbove
        ? Math.max(12, bounds.top - maxHeight - 6)
        : Math.min(window.innerHeight - maxHeight - 12, bounds.bottom + 6);
      setMenuPosition({ top, left, width, maxHeight });
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) setOpen(false);
    };
    updateMenuPosition();
    document.addEventListener("pointerdown", closeOnOutsideClick);
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, options.length, placement]);
  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  function choose(index: number) {
    onChange(options[index].value);
    setOpen(false);
    triggerRef.current?.focus();
  }
  function moveSelection(direction: number) {
    const next = (activeIndex + direction + options.length) % options.length;
    setActiveIndex(next);
  }
  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(selectedIndex);
      setOpen(true);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }
  function onOptionKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(index);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div className={`settings-dropdown ${placement === "top" ? "opens-up" : ""}`} ref={rootRef}>
      <button
        className="settings-dropdown-trigger"
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setActiveIndex(selectedIndex);
          setOpen((currentlyOpen) => !currentlyOpen);
        }}
        onKeyDown={onTriggerKeyDown}
        ref={triggerRef}
      >
        {options[selectedIndex]?.label ?? String(value)}
        <ChevronDown />
      </button>
      {open && menuPosition && createPortal(
        <div
          className="settings-dropdown-menu"
          role="listbox"
          aria-label={label}
          ref={menuRef}
          style={{
            top: menuPosition.top,
            left: menuPosition.left,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
          }}
        >
          {options.map((option, index) => (
            <button
              className={`settings-dropdown-option ${option.value === value ? "selected" : ""}`}
              type="button"
              role="option"
              aria-selected={option.value === value}
              key={option.value}
              onClick={() => choose(index)}
              onKeyDown={(event) => onOptionKeyDown(event, index)}
              ref={(element) => { optionRefs.current[index] = element; }}
              tabIndex={activeIndex === index ? 0 : -1}
            >
              <span>{option.label}</span>
              {option.value === value && <Check />}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
