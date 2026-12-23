# YuriMusic-Desktop

**YuriMusic Desktop** is a PC port of [YuriMusic](https://github.com/myzert/YuriMusic) — an ad-free YouTube Music & Music Video player — built with **React Native** (`react-native-web`) and **Rust** (**Tauri v2**).

Manga black & white with a lime accent, inspired by *The Guy She Was Interested in Wasn't a Guy at All*.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI / Frontend** | React Native (`react-native-web`), React 18, TypeScript, Vite |
| **Desktop Shell & Backend** | Rust, **Tauri v2** (`tauri`, `tauri-plugin-shell`) |
| **YouTube Music & Streams** | InnerTube (`WEB_REMIX`, `WEB`, `ANDROID_VR`) in Rust via `reqwest` |
| **Lyrics & Translation** | LRCLIB synced `.lrc` + YTM fallback + Google Translate / Romaji |
| **Audio Engine & EQ** | HTML5 Media + Web Audio API (`BiquadFilterNode` 5-band EQ, `GainNode` Normalizer, A-B Loop, Nightcore/Slowed speed) |
| **Discord Rich Presence** | Discord Gateway v10 WebSocket (`tokio-tungstenite`) + External Assets |

---

## Features

- **Home Feed & Moods**: Greeting, mood presets, Daily Mix card, Quick picks, and YouTube Music shelves.
- **Search & History**: Live suggestions, filters (All, Songs, Music Videos, YT Videos, Artists, Albums, Playlists), and Spotify-style Direct Search History.
- **Videos**: Browse music videos, live stages, anime MVs, or paste any YouTube video URL/ID.
- **Full Player**: Song ↔ Video mode switch, synced lyrics with tap-to-seek, Romaji & 10-language translation, Copy Lyrics, 5-band Parametric EQ + presets, Nightcore/Slowed speed, A-B Loop, and Sleep Timer.
- **Library & Offline Downloads**: Liked Songs, Offline Downloads (saved locally in app data), Recently Played, Followed Artists, Local Playlists, and Playlist Importer (YouTube, Spotify, Deezer).
- **Discord Rich Presence & Privacy**: Optional Gateway v10 status with Private Session toggle.
- **Themes**: Dark screentone & Manga Paper Light mode, plus 10 accent presets or custom `#RRGGBB`.

---

## Building from Source

### Prerequisites
- **Node.js** 20+
- **Rust** (stable)
- **Tauri v2 system dependencies** (on Linux: `libwebkit2gtk-4.1-dev`, `build-essential`, `curl`, `wget`, `file`, `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`)

### Development & Build
```bash
npm install
npm run tauri dev      # Run in development mode
npm run tauri build    # Build native desktop installer
```

---

## License

Licensed under the **GNU General Public License v3.0 or later** (`GPL-3.0-or-later`). See [LICENSE](./LICENSE).
