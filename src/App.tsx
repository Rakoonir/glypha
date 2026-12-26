import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createPortal } from "react-dom";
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
  searchCharacters,
  type GlyphCharacter,
} from "./lib/characters";
import { isGlyphPossiblyMissing } from "./lib/fontSupport";
import {
  findUnicodeCharacters,
  getUnicodeCharacter,
  loadUnicodeDatabase,
  type UnicodeDatabase,
} from "./lib/unicode";

type Theme = "dark" | "light" | "system";
type View = "category" | "favorites" | "history" | "unicode" | "emoji" | "collection";
type GlyphCollection = { id: string; name: string; characters: string[] };
type CharacterMenuState = { character: GlyphCharacter; x: number; y: number };
type PaletteId = "violet" | "ocean" | "mint" | "rose" | "amber" | "custom";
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
const matches = (character: GlyphCharacter, query: string): boolean => {
  const term = query.trim().toLocaleLowerCase();
  return (
    !term ||
    character.char.toLocaleLowerCase().includes(term) ||
    character.name.toLocaleLowerCase().includes(term) ||
    character.code.toLocaleLowerCase().includes(term) ||
    character.category.toLocaleLowerCase().includes(term) ||
    !!character.keywords?.some((keyword) => keyword.toLocaleLowerCase().includes(term))
  );
};

export default function App() {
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
        setToast(message);
      });
    return () => {
      active = false;
    };
  }, [view, unicodeDatabase, unicodeError]);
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
      return favorites.map(characterFromText).filter((character) => matches(character, query));
    }
    if (view === "history") {
      return history.map(characterFromText).filter((character) => matches(character, query));
    }
    if (view === "collection") {
      return collection.map(characterFromText).filter((character) => matches(character, query));
    }
    if (view === "emoji") {
      return emojiCharacters.filter((character) => matches(character, query) && (category === "Alle Emojis" || character.category === category));
    }
    if (view === "unicode" && unicodeDatabase) {
      return findUnicodeCharacters(
        unicodeDatabase,
        query,
        block,
        script,
        includeUnassigned,
        pageSize,
      );
    }
    return view === "category" ? searchCharacters(query, category) : [];
  }, [
    view, favorites, query, history, collection, category, unicodeDatabase, block, script,
    includeUnassigned, pageSize,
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
        setToast("Kopieren nicht möglich. Bitte prüfe die Zwischenablage-Berechtigung.");
        return false;
      }
    }
  }
  async function copy(character: GlyphCharacter) {
    if (!(await copyText(character.char))) return;
    setHistory((previous) => [character.char, ...previous.filter((char) => char !== character.char)].slice(0, 60));
    setToast(`${character.char} kopiert`);
  }
  async function copyCollection() {
    if (!collection.length) {
      setToast("Die Sammlung ist noch leer");
      return;
    }
    if (!(await copyText(collection.join("")))) return;
    setHistory((previous) => [
      ...collection.slice().reverse().filter((char) => !previous.includes(char)),
      ...previous,
    ].slice(0, 60));
    setToast(`${collection.length} Zeichen aus „${activeCollection.name}“ kopiert`);
  }
  function addToCollection(character: GlyphCharacter) {
    toggleCollectionMembership(character, activeCollection.id);
  }
  function toggleCollectionMembership(character: GlyphCharacter, collectionId: string) {
    const target = collections.find((item) => item.id === collectionId);
    if (!target) {
      setToast("Die ausgewählte Sammlung ist nicht verfügbar");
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
        ? `Aus „${target.name}“ entfernt`
        : `Zu „${target.name}“ hinzugefügt`,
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
      setToast("Gib einen Namen für die Sammlung ein");
      return;
    }
    if (collections.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setToast("Es gibt bereits eine Sammlung mit diesem Namen");
      return;
    }
    const newCollection = { id: crypto.randomUUID(), name, characters: [] };
    setCollections((previous) => [...previous, newCollection]);
    setActiveCollectionId(newCollection.id);
    setView("collection");
    setSelectionMode(false);
    setNewCollectionName("");
    setCreateCollectionOpen(false);
    setToast(`Sammlung „${name}“ angelegt`);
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
          <div className="brand-mark">G</div>
          <div>
            <div className="brand-name">glypha<span>.</span></div>
            <div className="brand-sub">by Rakoonir</div>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? "Sidebar ausklappen" : "Sidebar einklappen"}
            title={sidebarCollapsed ? "Sidebar ausklappen" : "Sidebar einklappen"}
            aria-expanded={!sidebarCollapsed}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <ChevronRight />
          </button>
        </div>
        <button title="Alle Zeichen" className={`nav-item ${view === "category" ? "active" : ""}`} onClick={() => openView("category", "Beliebt")}>
          <Grid3X3 /> Alle Zeichen
        </button>
        <button title="Unicode" className={`nav-item ${view === "unicode" ? "active" : ""}`} onClick={() => openView("unicode")}>
          <span className="nav-symbol">U+</span> Unicode <small>{unicodeDatabase ? unicodeCodePointCount.toLocaleString("de-DE") : ""}</small>
        </button>
        <button title="Emojis" className={`nav-item ${view === "emoji" ? "active" : ""}`} onClick={() => openView("emoji", emojiCategories[0])}>
          <Smile /> Emojis
        </button>
        <button title="Favoriten" className={`nav-item ${view === "favorites" ? "active" : ""}`} onClick={() => openView("favorites")}>
          <Star /> Favoriten <small>{favorites.length}</small>
        </button>
        <button title="Sammlungen" className={`nav-item ${view === "collection" ? "active" : ""}`} onClick={() => openView("collection")}>
          <Layers /> Sammlungen <small>{collections.length}</small>
        </button>
        <button title="Zuletzt verwendet" className={`nav-item ${view === "history" ? "active" : ""}`} onClick={() => openView("history")}>
          <Clock3 /> Zuletzt verwendet
        </button>
        {view === "emoji" ? (
          <>
            <div className="side-label">EMOJI-UNTERKATEGORIEN</div>
            <div className="category-list">
              {emojiCategories.map((emojiCategory) => (
                <button key={emojiCategory} className={`category-item ${category === emojiCategory ? "chosen" : ""}`} onClick={() => setCategory(emojiCategory)}>
                  <i /> {emojiCategory} <ChevronRight />
                </button>
              ))}
            </div>
          </>
        ) : view === "category" ? (
          <>
            <div className="side-label">KATEGORIEN</div>
            <div className="category-list">
              {categories.map((item) => (
                <button key={item} className={`category-item ${category === item ? "chosen" : ""}`} onClick={() => { setView("category"); setCategory(item); }}>
                  <i /> {item} <ChevronRight />
                </button>
              ))}
            </div>
          </>
        ) : null}
        <div className="sidebar-bottom">
          <div className="tip-card">
            ✦ <span><b>Schnell kopieren</b><p>Doppelklick oder Strg+C kopiert. Rechtsklick öffnet weitere Aktionen.</p></span>
          </div>
          <button title="Einstellungen" className="nav-item" onClick={() => setSettings(true)}><Settings2 /> Einstellungen</button>
          <div className="version">GLYPHA <span>v0.2.0</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">
            Bibliothek <span>/</span>{" "}
            <b>{view === "favorites" ? "Favoriten" : view === "history" ? "Zuletzt verwendet" : view === "unicode" ? "Unicode 17.0" : view === "emoji" ? "Emojis" : view === "collection" ? activeCollection.name : category}</b>
          </div>
          <div className="top-actions">
            <div className="theme-switch">
              {(["light", "dark", "system"] as Theme[]).map((item) => (
                <button key={item} className={theme === item ? "selected" : ""} onClick={() => setTheme(item)} title={item}>
                  {item === "light" ? <Sun /> : item === "dark" ? <Moon /> : <Monitor />}
                </button>
              ))}
            </div>
            <div className="avatar">G</div>
          </div>
        </header>
        <section className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">{view === "unicode" ? `UNICODE ${unicodeDatabase?.version ?? "17.0"} · KOMPLETTER CODEPOINT-BEREICH` : view === "emoji" ? "EMOJI-BIBLIOTHEK" : "DEINE UNICODE-BIBLIOTHEK"}</div>
              <h1>{view === "favorites" ? "Deine Favoriten" : view === "history" ? "Zuletzt verwendet" : view === "unicode" ? "Unicode-Datenbank" : view === "emoji" ? category : view === "collection" ? activeCollection.name : category}</h1>
              <p>{view === "unicode" ? "Durchsuche Unicode-Blöcke und Schriftsysteme – einschließlich nicht zugewiesener Codepoints." : view === "collection" ? "Deine Zeichen-Sammlung – wähle oben eine Sammlung oder lege eine neue an." : "Finde das passende Zeichen und kopiere es mit einem Klick."}</p>
            </div>
            <div className="heading-count">
              <strong>{view === "unicode" && unicodeDatabase ? unicodeCodePointCount.toLocaleString("de-DE") : visible.length}</strong>
              <span>{view === "unicode" ? "ZUGEWIESENE CODEPOINTS" : "ZEICHEN"}</span>
            </div>
          </div>
          <div className="toolbar">
            <div className="search-wrap">
              <Search />
              <input value={query} onChange={(event) => { setQuery(event.target.value); setPageSize(240); }} placeholder="Zeichen, Name oder Unicode suchen …" />
              {query && <button aria-label="Suche löschen" onClick={() => setQuery("")}><X /></button>}
            </div>
            {view === "unicode" && unicodeDatabase && (
              <>
                <select className="filter-select" aria-label="Unicode-Block" value={block} onChange={(event) => { setBlock(event.target.value); setPageSize(240); }}>
                  <option value={allBlocks}>Alle Blöcke</option>
                  {blockNames.map((name) => <option key={name}>{name}</option>)}
                </select>
                <select className="filter-select" aria-label="Schriftsystem" value={script} onChange={(event) => { setScript(event.target.value); setBlock(allBlocks); setPageSize(240); }}>
                  <option value="">Alle Schriftsysteme</option>
                  {scriptNames.map((name) => <option key={name}>{name}</option>)}
                </select>
                <label className="unassigned-toggle" title="Auch noch nicht zugewiesene Werte im ausgewählten Bereich anzeigen">
                  <input type="checkbox" checked={includeUnassigned} onChange={(event) => { setIncludeUnassigned(event.target.checked); setPageSize(240); }} />
                  <span>Alle Codepoints</span>
                </label>
              </>
            )}
            {view !== "unicode" && (
              <button className={`grid-control ${selectionMode ? "control-active" : ""}`} onClick={() => setSelectionMode((enabled) => !enabled)} title="Mehrfachauswahl umschalten">
                <ListChecks /> {selectionMode ? "Auswahl aktiv" : "Mehrfachauswahl"}
              </button>
            )}
            {view === "collection" && (
              <>
                <select
                  className="filter-select collection-select"
                  aria-label="Sammlung auswählen"
                  value={activeCollection.id}
                  onChange={(event) => setActiveCollectionId(event.target.value)}
                >
                  {collections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <button className="grid-control" onClick={() => setCreateCollectionOpen(true)}><Plus /> Neue Sammlung</button>
                <button className="grid-control" onClick={() => void copyCollection()}><Copy /> Sammlung kopieren</button>
              </>
            )}
            <button className="grid-control grid-only" onClick={() => setGridSize((size) => (size >= 9 ? 5 : size + 1))}><Grid3X3 /> Raster</button>
          </div>
          {view === "unicode" && !unicodeDatabase && (
            <div className="database-message">
              {unicodeError ? <><AlertTriangle /><span>{unicodeError}</span><button onClick={retryUnicodeLoad}>Erneut versuchen</button></> : <span>Unicode-Datenbank wird geladen …</span>}
            </div>
          )}
          {selectionMode && <div className="selection-banner">{collection.length} Zeichen in „{activeCollection.name}“ · Klicke weitere Zeichen zum Hinzufügen oder Entfernen. <button onClick={() => openView("collection")}>Sammlung öffnen</button></div>}
          {visible.length ? (
            <>
              <div className="character-grid" style={{ gridTemplateColumns: `repeat(${gridSize},minmax(0,1fr))` }}>
                {visible.map((character, index) => (
                  <button
                    key={`${character.char}-${index}`}
                    className={`glyph-tile ${selected?.char === character.char ? "is-selected" : ""} ${collection.includes(character.char) ? "in-collection" : ""}`}
                    onClick={() => selectTile(character)}
                    onDoubleClick={() => void copy(character)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      openCharacterMenu(character, event.clientX, event.clientY);
                    }}
                    title={`${character.name} · ${character.code}${collection.includes(character.char) ? " · In Sammlung" : ""}`}
                  >
                    <span className="glyph">{character.char}</span>
                    <span className="glyph-code">{character.code}</span>
                    {favorites.includes(character.char) && <Star className="tile-star" />}
                    {selectionMode && collection.includes(character.char) && <Check className="tile-check" />}
                  </button>
                ))}
              </div>
              {pageCanGrow && <button className="load-more" onClick={() => setPageSize((size) => size + 240)}>Weitere Codepoints laden</button>}
            </>
          ) : view === "unicode" && !unicodeDatabase && !unicodeError ? null : (
            <div className="empty">
              <Search /><h3>{view === "collection" && !collection.length ? "Deine Sammlung ist leer" : "Keine Zeichen gefunden"}</h3>
              <p>{view === "collection" && !collection.length ? "Aktiviere die Mehrfachauswahl und füge Zeichen hinzu." : "Versuche einen anderen Suchbegriff oder wähle eine andere Kategorie."}</p>
              <button onClick={() => { setQuery(""); openView(view === "emoji" ? "emoji" : "category", view === "emoji" ? emojiCategories[0] : "Beliebt"); }}>Suche zurücksetzen</button>
            </div>
          )}
          <div className="list-footer">
            <span>{visible.length} Zeichen angezeigt{view === "unicode" ? ` · Unicode ${unicodeDatabase?.version ?? "17.0"}` : ""}</span>
            <span>Unicode · UTF-8</span>
          </div>
        </section>
      </main>

      <aside className="detail-panel">
        <div className="detail-head">ZEICHENDETAILS<button aria-label="Auswahl schließen" onClick={() => setSelected(null)}><X /></button></div>
        {selected ? (
          <>
            <div className="preview-card">
              <div className="preview-char">{selected.char}</div><b>{selected.name}</b><small>{selected.category}</small>
            </div>
            <div className="detail-actions">
              <button className="copy-button" onClick={() => void copy(selected)}><Copy /> Zeichen kopieren</button>
              <button
                className={`favorite-button ${isFavorite ? "favorited" : ""}`}
                aria-label={isFavorite ? "Favorit entfernen" : "Zu Favoriten hinzufügen"}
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
                aria-label="Sammlung auswählen"
                title="Zu einer Sammlung hinzufügen"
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
              {missingGlyph ? "Glyph möglicherweise nicht verfügbar" : "Glyph in der Systemschrift erkannt"}
            </div>
            <div className="detail-section">
              <div className="section-title">INFORMATIONEN</div>
              <Info label="Unicode" value={selected.code} onCopy={copyText} />
              <Info label="Zeichen" value={selected.char} onCopy={copyText} />
              <Info label="HTML Entity" value={`&#${selected.char.codePointAt(0)};`} onCopy={copyText} />
              <Info label="HTML Hex" value={`&#x${(selected.char.codePointAt(0) || 0).toString(16).toUpperCase()};`} onCopy={copyText} />
              <Info label="Dezimal" value={String(selected.char.codePointAt(0))} onCopy={copyText} />
              <Info label="UTF-8" value={Array.from(new TextEncoder().encode(selected.char)).map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ")} onCopy={copyText} />
            </div>
            <p className="detail-hint">Doppelklick oder Strg+C kopiert. Rechtsklick öffnet Aktionen für Favoriten und Sammlungen. Strg+Shift+C kopiert die Sammlung.</p>
          </>
        ) : <p className="no-selection">Wähle ein Zeichen aus, um seine Details anzuzeigen.</p>}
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
            aria-label={`Aktionen für ${characterMenu.character.name}`}
            style={{ left: characterMenu.x, top: characterMenu.y }}
            onPointerDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div className="character-context-title">
              <span>{characterMenu.character.name}</span>
              <small>{characterMenu.character.code}</small>
            </div>
            <button role="menuitem" onClick={() => { void copy(characterMenu.character); setCharacterMenu(null); }}>
              <Copy /> Zeichen kopieren
            </button>
            <button role="menuitem" onClick={() => { toggleFavorite(characterMenu.character); setCharacterMenu(null); }}>
              <Star /> {favorites.includes(characterMenu.character.char) ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen"}
            </button>
            <div className="character-context-divider" />
            <div className="character-context-label">Sammlung auswählen</div>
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
                  <span>{item.name}</span>
                  <small>{containsCharacter ? "Entfernen" : "Hinzufügen"}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {settings && (
        <div className="modal-backdrop" onClick={() => setSettings(false)}>
          <div className="settings-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-title"><div><h2>Einstellungen</h2><p>Darstellung und Design-System anpassen.</p></div><button aria-label="Schließen" onClick={() => setSettings(false)}><X /></button></div>
            <div className="settings-section-label">DESIGN-SYSTEM</div>
            <div className="setting-row">
              <span><b>Darstellung</b><small>Hell, dunkel oder dem System folgen</small></span>
              <SettingsDropdown
                label="Darstellung"
                value={theme}
                options={[{ value: "dark", label: "Dunkel" }, { value: "light", label: "Hell" }, { value: "system", label: "System" }]}
                onChange={setTheme}
              />
            </div>
            <div className="setting-row">
              <span><b>Farbpalette</b><small>Akzentfarben für Bedienelemente</small></span>
              <SettingsDropdown
                label="Farbpalette"
                value={palette}
                options={[...palettes.map((item) => ({ value: item.id, label: item.name })), { value: "custom", label: "Eigene Farbe" }]}
                onChange={setPalette}
              />
            </div>
            <label className="setting-row color-setting">
              <span><b>Eigene Akzentfarbe</b><small>Wird als eigene Palette gespeichert</small></span>
              <span className="color-control">
                <span>{customAccent.toUpperCase()}</span>
                <input
                  type="color"
                  aria-label="Eigene Akzentfarbe"
                  value={customAccent}
                  onChange={(event) => { setCustomAccent(event.target.value); setPalette("custom"); }}
                />
              </span>
            </label>
            <div className="palette-preview" aria-label="Vorschau der aktiven Akzentfarben">
              <span className="palette-preview-primary" />
              <span className="palette-preview-secondary" />
              <span className="palette-preview-surface" />
              <small>{palette === "custom" ? "Eigene Palette" : selectedPalette.name}</small>
            </div>
            <div className="settings-section-label settings-section-spaced">WEITERE EINSTELLUNGEN</div>
            <div className="setting-row"><span><b>Rastergröße</b><small>Zeichen pro Zeile</small></span><SettingsDropdown label="Rastergröße" value={gridSize} options={[{ value: 5, label: "Klein (5)" }, { value: 7, label: "Normal (7)" }, { value: 9, label: "Groß (9)" }]} onChange={setGridSize} placement="top" /></div>
            <div className="setting-row"><span><b>Globale Tastenkombination</b><small>Programmfenster öffnen oder fokussieren</small></span><kbd>Strg + Shift + Leertaste</kbd></div>
            <div className="setting-row"><span><b>Verlauf löschen</b><small>Zuletzt kopierte Zeichen entfernen</small></span><button className="danger" onClick={() => { setHistory([]); setSettings(false); }}>Leeren</button></div>
            <footer>Glypha · Version 0.2.0</footer>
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
              <div><h2>Neue Sammlung</h2><p>Gib deiner Zeichen-Sammlung einen Namen.</p></div>
              <button type="button" aria-label="Schließen" onClick={() => setCreateCollectionOpen(false)}><X /></button>
            </div>
            <label className="collection-name-label" htmlFor="collection-name">Name</label>
            <input
              id="collection-name"
              className="collection-name-input"
              autoFocus
              maxLength={36}
              value={newCollectionName}
              onChange={(event) => setNewCollectionName(event.target.value)}
              placeholder="z. B. Mathe-Symbole"
            />
            <div className="collection-modal-actions">
              <button type="button" className="grid-control" onClick={() => setCreateCollectionOpen(false)}>Abbrechen</button>
              <button type="submit" className="copy-button"><Plus /> Sammlung anlegen</button>
            </div>
          </form>
        </div>
      )}
      {toast && <div className="toast"><Check />{toast}</div>}
    </div>
  );
}

function Info({ label, value, onCopy }: { label: string; value: string; onCopy: (text: string) => Promise<boolean> }) {
  return (
    <div className="info-row">
      <span>{label}</span>
      <button title="Wert kopieren" onClick={() => void onCopy(value)}>{value}<Copy /></button>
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
