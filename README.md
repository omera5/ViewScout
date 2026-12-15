<div align="center">

# OpenScout

**A fast, local-first viral content radar for YouTube Shorts.**

Discover breakout videos from small channels, inspect full channel analytics with interactive breakout charts, copy clean transcripts in one click, and download videos directly.

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-None-2373F4?style=flat-square)](#setup)
[![10 Languages](https://img.shields.io/badge/UI-10%20Languages-16A34A?style=flat-square)](#settings-and-languages)
[![Open Source](https://img.shields.io/badge/Open%20Source-omera5-131C2E?style=flat-square)](#developer)

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Ömer%20Alıcı-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/omera5/)
[![GitHub](https://img.shields.io/badge/GitHub-omera5-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/omera5)
[![Web](https://img.shields.io/badge/Web-komenga.com-2373F4?style=flat-square&logo=googlechrome&logoColor=white)](https://komenga.com/)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-omera5-FFDD00?style=flat-square&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/omeralici6r)

[Features](#features) • [Channel Analytics](#channel-deep-dive-analytics) • [Mobile](#mobile-ui) • [Setup](#setup) • [Security](#security)

<br>

<img src="docs/media/desktop-home.png" alt="OpenScout Home" width="100%">

</div>

---

## What Does It Do?

- **Finds breakout videos:** Scores every video out of **%500** using views-to-subscribers ratio, daily velocity, and like rate.
- **Always brings fresh results:** If a scan finds no new videos, it silently advances to next pages/rotations until fresh clips appear with a **NEW** badge. Toggle **Hide older** to focus strictly on newly discovered videos.
- **Deep channel validation:** Checks the **Last 10** uploads and opens an embedded **Channel Deep-Dive** view with interactive **Chart.js** breakout timelines, monthly bars, and **HIT / HIT+** distribution.
- **Full state persistence:** Your active tab (`?tab=`), open channel (`?channel=`), and selected video (`?v=`) stay synced in the URL across page refreshes.
- **100% local:** Everything stays on your machine with zero npm install steps, no cloud, and no subscriptions.

---

## Why OpenScout?

| Old Way | With OpenScout |
| :--- | :--- |
| ❌ Getting buried under huge channels | ✅ Highlights small-channel breakouts with a **%500** score |
| ❌ Chasing a lucky one-off viral video | ✅ Measures **HIT / HIT+** consistency across <kbd>Last 10</kbd> & full channel history |
| ❌ Jumping between sites for scripts & downloads | ✅ Clean transcript, inline player, and download in one drawer |
| ❌ Monthly SaaS fees and cloud lock-in | ✅ Zero dependencies, local SQLite, and encrypted API vault |

---

## Features

### Channel Deep-Dive Analytics

Click **More details** inside **Last 10** to open a dedicated channel analytics view right inside the main workspace (with **Back to search** to return anytime):

- **Color-coded KPIs & tooltips:** Avg. views, Median views, Hit rate, Peak breakout date, Avg. like rate, and Upload cadence, colored green/amber/red by performance.
- **Interactive Breakout Timeline:** Powered by locally vendored **Chart.js 4** with **Uploads** / **Full history** range toggle, light tooltips, and click-to-open any point in the left drawer.
- **Clickable Monthly Views & Hit Breakdown:** Click any monthly bar or **HIT+ / HIT / Normal** row to filter the channel's videos below.

<div align="center">
  <img src="docs/media/desktop-channel.png" alt="OpenScout Channel Deep-Dive Analytics" width="100%">
</div>

### Video Details, Player, Transcript & Last 10

Copy title, description, and tags in one click, watch or download inside the app, grab timestamp-free transcripts, and inspect the channel's last 10 uploads.

| Video Details | Player & Transcript | Channel Last 10 |
| :---: | :---: | :---: |
| ![Video Details](docs/media/crops/crop-drawer-detail.png) | ![Player and Transcript](docs/media/crops/crop-drawer-transcript.png) | ![Channel Last 10](docs/media/crops/crop-drawer-recent.png) |

### Filters, Saved & Hidden

Filter by subscribers, views, date, category, and duration; bookmark favorites or hide unwanted clips.

<div align="center">
  <img src="docs/media/crops/crop-filters.png" alt="Filters" width="100%">
</div>

<br>

| Saved | Hidden |
| :---: | :---: |
| ![Saved](docs/media/crops/crop-saved.png) | ![Hidden](docs/media/crops/crop-hidden.png) |

### Settings and Languages

Add multiple YouTube API keys to scale your daily quota, track remaining searches, and switch the entire UI (including Settings, Filters, and Channel Analytics) across 10 languages.

| Scan Settings | API Keys |
| :---: | :---: |
| ![Scan Settings](docs/media/crops/crop-settings-scan.png) | ![API Keys](docs/media/crops/crop-settings-api.png) |

| Daily Quota | 10 Languages |
| :---: | :---: |
| ![Daily Quota](docs/media/crops/crop-quota.png) | ![10 Languages](docs/media/crops/crop-languages.png) |

---

## Mobile UI

| Discover | Details | Transcript | Last 10 |
| :---: | :---: | :---: | :---: |
| ![Mobile Discover](docs/media/mobile-home.png) | ![Mobile Details](docs/media/mobile-detail.png) | ![Mobile Transcript](docs/media/mobile-transcript.png) | ![Mobile Last 10](docs/media/mobile-recent.png) |

---

## Setup

1. Make sure **Node.js 22+** is installed.
2. Start the server in the project folder:
   ```bash
   node server.mjs
   ```
3. Open `http://127.0.0.1:8766` in your browser and add your YouTube Data API v3 key under **Settings → API**.

> **Optional (Video Download):** To use the Download button, install `yt-dlp` and `ffmpeg` (`winget install yt-dlp.yt-dlp Gyan.FFmpeg` or `pip install yt-dlp`).

---

## Security

- Binds strictly to `127.0.0.1` and validates `Host` and `Origin` headers.
- API keys are encrypted with Windows DPAPI inside `.userdata/` and masked to their last 3 characters in the UI.
- All clips and caches live in a local SQLite database; nothing is sent externally.

---

## Developer

<div align="center">

☕ **I'm planning to build a much more advanced, pro version of OpenScout.** If you find this project useful, you can support it on **Buy Me a Coffee**, thank you in advance!

<br>

**Built by Ömer Alıcı (`omera5`) · Open Source**

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Ömer%20Alıcı-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/omera5/)
[![GitHub](https://img.shields.io/badge/GitHub-omera5-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/omera5)
[![komenga.com](https://img.shields.io/badge/Site-komenga.com-2373F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://komenga.com/)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Support-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/omeralici6r)

</div>
