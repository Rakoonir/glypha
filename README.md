<div align="center">

<h1>✦ Glypha</h1>

<p><strong>Find it. Inspect it. Copy it.</strong></p>
<p>A polished desktop character table for Unicode, symbols, and emoji.</p>

<p>
  <a href="https://github.com/Rakoonir/glypha">
    <img alt="Version 0.4.0" src="https://img.shields.io/badge/version-0.4.0-8B5CF6?style=for-the-badge">
  </a>
  <a href="https://tauri.app/">
    <img alt="Built with Tauri 2" src="https://img.shields.io/badge/Tauri-2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white">
  </a>
  <a href="https://react.dev/">
    <img alt="Built with React" src="https://img.shields.io/badge/React-18-149ECA?style=for-the-badge&logo=react&logoColor=white">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img alt="Written in TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  </a>
</p>

<p>
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#get-started">Get started</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#unicode-data">Unicode data</a>
</p>

</div>

> [!NOTE]
> The interface starts in **German**; switch between German and English in Settings. This README is written in English.

<a id="features"></a>
## ✨ Features

| Explore | What you can do |
| --- | --- |
| **Character library** | Browse useful symbols grouped into categories: popular characters, arrows, mathematics, currency, punctuation, geometry, stars and hearts, and Greek letters. |
| **Unicode 17.0** | Search characters by glyph, name, or code point. Filter by Unicode block or script, include unassigned code points, and load more results as needed. |
| **Emoji** | Browse a curated selection of emoji organized into categories. |
| **Favorites & history** | Save favorite characters and quickly revisit recently copied ones. |
| **Collections** | Create named collections, add or remove characters, and copy a complete collection as text. |

### Inspect every detail

Select any character to see its glyph and useful representations:

- Unicode code point
- HTML decimal and hexadecimal entities
- Decimal code point value
- UTF-8 bytes
- A best-effort check for missing system-font glyphs

### Make it yours

- Switch the interface between **German** and **English** in Settings.
- Choose **light**, **dark**, or **system** appearance.
- Pick a preset accent palette or choose a custom color.
- Adjust the character grid density.
- Collapse the sidebar to make more room for browsing.

Your favorites, history, collections, and appearance preferences are stored locally in the app.

<a id="screenshots"></a>
## 🖼️ Screenshots

<p align="center">
  <img src="docs/screenshots/main-window.png" alt="Glypha's character library with a selected character and its Unicode details" width="100%">
</p>
<p align="center"><em>The character library: browse a category, search, then inspect or copy a character.</em></p>

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/screenshots/unicode-browser.png">
        <img src="docs/screenshots/unicode-browser.png" alt="Unicode browser with block and script filters" width="100%">
      </a>
      <br><sub><strong>Unicode browser</strong><br>Search Unicode 17.0 and filter by block or script.</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/screenshots/settings.png">
        <img src="docs/screenshots/settings.png" alt="Glypha appearance and grid settings" width="100%">
      </a>
      <br><sub><strong>Personalize Glypha</strong><br>Choose a theme, accent color, and grid size.</sub>
    </td>
  </tr>
</table>

<a id="get-started"></a>
## 🚀 Get started

### Requirements

- [Node.js](https://nodejs.org/) and npm
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- The native build prerequisites for Tauri on your operating system

> [!TIP]
> Follow the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/) for platform-specific dependencies.

### Run the desktop app

```bash
npm install
npm run tauri dev
```

### Build an installer

```bash
npm run tauri build
```

Tauri creates the platform-specific application bundle or installer. Available formats depend on your operating system and installed build prerequisites.

## 🔄 Automatic updates and releases

Glypha checks for updates when the desktop app starts and asks before downloading and installing one. You can also check manually in **Settings → Software updates**. Updates are signed and distributed through GitHub Releases.

### Configure release signing (maintainers)

1. Keep the updater private key (`glypha-updater.key`) outside the repository and never commit or share it.
2. In the repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Create a secret named `TAURI_SIGNING_PRIVATE_KEY` and paste in the contents of the private key file. The current key has no password configured.

### Publish a release

1. Set the same new version in `package.json` and `package-lock.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`.
2. Commit and push those changes to `main`.
3. Create and push a matching semantic version tag, for example:

   ```bash
   git tag v0.3.0
   git push origin v0.3.0
   ```

The **Publish release** workflow checks that the tag and all three manifest versions match, builds the Windows x64 NSIS installer, signs the updater artifacts, and publishes them with `latest.json` to a GitHub Release. The workflow requires the `TAURI_SIGNING_PRIVATE_KEY` repository secret above.

<details>
  <summary><strong>Run only the web frontend</strong></summary>

  ```bash
  npm run dev
  ```

  This starts the Vite development server without launching the native Tauri window.
</details>

## 🧭 Using Glypha

1. Pick a section in the sidebar: **All Characters**, **Unicode**, **Emojis**, **Favorites**, **Collections**, or **Recently Used**.
2. Select a category or type in the search field. In the Unicode browser, search by name or enter a code point such as `U+03C0`.
3. Select a tile to open its details. Click **Copy Character** or double-click the tile to copy it.
4. Click the star to favorite a character. Use the collection action or right-click menu to add it to a collection.
5. Open **Settings** to adjust the theme, colors, grid size, language, and (in the desktop app) check for updates.

By default, the Unicode browser shows assigned characters. Turn on **All Codepoints** to include unassigned values in the selected range. Rendering depends on the fonts available on your system, so some glyphs may look different or be unavailable.

<a id="keyboard-shortcuts"></a>
## ⌨️ Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+C` / `⌘+C` | Copy the selected character |
| `Ctrl+Enter` / `⌘+Enter` | Add or remove the selected character from the active collection |
| `Ctrl+Shift+C` / `⌘+Shift+C` | Copy the active collection |
| `Ctrl+Shift+Space` | Open or focus the Glypha window |
| `Double-click` a character | Copy it |
| `Right-click` a character | Open character actions |
| `Esc` | Close the character menu or exit selection mode |

<a id="unicode-data"></a>
## 🔤 Unicode data

The Unicode browser uses the bundled **Unicode 17.0** dataset at [`public/unicode-17.json`](public/unicode-17.json), derived from the Unicode Character Database.

> [!IMPORTANT]
> Unicode data has its own attribution and terms of use. See [`public/UNICODE-DATA-NOTICE.txt`](public/UNICODE-DATA-NOTICE.txt) and the [Unicode terms of use](https://www.unicode.org/terms_of_use.html).

## 🧰 Built with

- [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/) for the interface
- [Tauri 2](https://tauri.app/) for the desktop application, clipboard, and global shortcut
- [Vite](https://vite.dev/) for frontend development and bundling

## 🤖 AI-assisted development

Glypha was developed with the assistance of AI tools. Its author maintains the project and is responsible for reviewing and validating changes to the code and application.

<div align="center">
  <sub>Made for all the characters your keyboard forgot.</sub>
</div>
