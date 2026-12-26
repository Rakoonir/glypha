# Glypha

Glypha is a desktop character table for quickly finding, inspecting, and copying Unicode characters, symbols, and emoji. It is built with React, TypeScript, and Tauri.

> **Current interface language:** German. The descriptions and setup instructions in this README are in English.

## Screenshots

Add screenshots to `docs/screenshots/` and replace these placeholders with the corresponding image files:

<!-- Replace each placeholder path with a screenshot committed to docs/screenshots/. -->

![Glypha main window: character library and character details](docs/screenshots/main-window.png)

![Glypha Unicode browser with block and script filters](docs/screenshots/unicode-browser.png)

![Glypha settings and appearance options](docs/screenshots/settings.png)

## Features

- **Character library:** Browse common symbols grouped into categories such as popular characters, arrows, mathematics, currency, punctuation, geometry, stars and hearts, and Greek letters.
- **Unicode browser:** Search Unicode 17.0 character data by character, name, or code point. Filter by Unicode block or script, optionally include unassigned code points, and load more results as needed.
- **Emoji library:** Browse a curated selection of emoji grouped into categories.
- **Character details:** Inspect a selected character's Unicode code point, HTML decimal and hexadecimal entities, decimal value, and UTF-8 bytes. Glypha also indicates when a glyph may not be available in the system font.
- **Copy actions:** Copy a character from its detail panel or by double-clicking its tile. Right-click a character for additional actions. Copy a complete collection with **Ctrl+Shift+C**.
- **Favorites and history:** Keep frequently used characters in Favorites and revisit recently copied characters in the history.
- **Collections:** Create multiple named collections, add or remove characters, and copy a collection as a string.
- **Search and layout controls:** Search by character, name, Unicode code, category, or keyword. Adjust the character grid density.
- **Appearance settings:** Choose light, dark, or system appearance; select an accent-color palette or a custom color.
- **Keyboard shortcuts:** **Ctrl+C** copies the selected character, **Ctrl+Enter** adds or removes it from the active collection, and **Ctrl+Shift+Space** opens or focuses the Glypha window. On macOS, the character-copy shortcut also responds to **Command+C**.
- **Persistent preferences:** Favorites, history, collections, theme, grid size, and appearance settings are saved locally in the app's web storage.

## Using the app

1. Choose a section from the sidebar: **All Characters**, **Unicode**, **Emojis**, **Favorites**, **Collections**, or **Recently Used**.
2. Select a category or use the search field. In the Unicode browser, narrow results by block or script, or search for a code point such as `U+03C0`.
3. Select a tile to show its details. Use the copy button, double-click the tile, or use the keyboard shortcut.
4. Use the star to manage favorites. Use the collection action or right-click menu to add or remove a character from a collection.
5. Open **Settings** to customize appearance, accent color, and grid size.

The Unicode browser initially displays assigned characters. Enable **All Codepoints** to include unassigned code points in the selected range. Some characters may render differently or be unavailable depending on the fonts installed on your system.

## Development

### Requirements

- Node.js and npm
- Rust toolchain (stable)
- The native build prerequisites for Tauri on your operating system

See the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/) for platform-specific setup instructions.

### Run locally

```sh
npm install
npm run tauri dev
```

### Build a distributable

```sh
npm run tauri build
```

The Tauri bundler creates installers or app bundles for the target platform. Build prerequisites and output formats vary by operating system.

### Web development

To run only the Vite frontend in a browser:

```sh
npm run dev
```

## Technology and data

- [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/) power the user interface.
- [Tauri 2](https://tauri.app/) packages the app as a desktop application and provides clipboard and global-shortcut integrations.
- The Unicode browser uses bundled Unicode 17.0 data in `public/unicode-17.json`.
- Unicode data is derived from the Unicode Character Database. See [`public/UNICODE-DATA-NOTICE.txt`](public/UNICODE-DATA-NOTICE.txt) and the [Unicode terms of use](https://www.unicode.org/terms_of_use.html) for attribution and licensing information.

## AI-assisted development

Glypha was created with the assistance of AI tools. The project is maintained by its author, who is responsible for reviewing and validating changes to the code and application.
