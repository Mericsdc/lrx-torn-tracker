<p align="center"><img src="assets/logo-512.png" width="150" alt="LRX Torn Tracker"></p>

<h1 align="center">LRX Torn Tracker</h1>

<p align="center">
  A free Windows companion for <a href="https://www.torn.com">Torn City</a>: timers, war targets, travel profit, company stock and display-only Torn helpers, with Torn itself in built-in tabs.
</p>

<p align="center">
  <a href="https://github.com/Mericsdc/lrx-torn-tracker/releases/latest/download/LRX-Torn-Tracker-Setup.exe"><b>Download for Windows</b></a>
  &nbsp;·&nbsp; <a href="https://lrxe8.com/torn-tracker">Website</a>
  &nbsp;·&nbsp; <a href="docs/releases">Release notes</a>
  &nbsp;·&nbsp; <a href="https://github.com/Mericsdc/lrx-torn-tracker/issues">Report a bug</a>
</p>

---

## Get started

1. Download [`LRX-Torn-Tracker-Setup.exe`](https://github.com/Mericsdc/lrx-torn-tracker/releases/latest/download/LRX-Torn-Tracker-Setup.exe) (Windows 10/11).
2. Run the installer (no administrator prompt needed) and launch **LRX Torn Tracker**.
3. Paste your own **Limited Access** Torn API key. The link on the sign-in screen opens Torn's key page with the right options filled in.

Updates install from inside the app: the update button downloads the newest release, checks its SHA-256 and restarts. Your key, settings and data stay where they are. A Mac version is in development.

## Features

| Area | What you get |
| --- | --- |
| **Overview** | Drug, booster, medical and education cooldowns, bars, the 18:00 TCT reset, battle stats with and without the Xanax penalty |
| **War targets** | FFScouter estimates, hospital countdowns, a fair-fight payout ranking (win chance × FF) and your own target groups per faction |
| **Travel** | Profit per hour for every country, stock on arrival, restock times and departure alerts |
| **Company** | Stock against a target cover, daily report, employee addiction alerts and an income statement |
| **Faction** | Your Organized Crime status; with OC permission also members outside an OC, delayed OCs and weekly top-10 tables |
| **Crime Hub** | Shoplifting alerts, money per nerve for every crime, burglary targets and a jail bust tracker |
| **Merits, events, tools** | Missing honors and medals, the Torn calendar, event guides, networth history, gym and level guides, a purchase price guard |
| **Torn in tabs** | Built-in Torn tabs with Profile/Attack shortcuts, Google sign-in through your own Chrome or Edge, and optional TornTools, FF Scouter V2 and TornW3B |
| **Torn page helpers** | Crime XP and $/nerve badges, war and hospital timers, jail bust difficulty, poker odds, below-cost listing warnings, event helpers |
| **Auction House** | WinterValor’s Auction Finder filters active listings by item, seller, bonuses, stats and current bid |

Five themes (Obsidian, Ocean, Forest, Amethyst, Light), English by default with Turkish optional, and a Feedback button that emails the developer (only what you type, the app version and the app language are sent).

**Premium is optional.** It adds advanced workspaces (appearance profiles, helper filters, player comparisons, event goals, travel strategies, merit plans) and is paid with in-game Xanax. Every tool listed above stays free.

## Torn rules and your data

- **Your key stays on your PC.** It is saved in the local `data/` folder, encrypted with Windows DPAPI so that only your Windows account can read it. The other settings in `config.json` stay readable, and the app asks for the key again if the data folder moves to another Windows account or PC. The key is used with the Torn API and FFScouter. With **Settings → App → Premium membership connection** on (the default), it is also sent to lrxe8.com to verify your Torn ID and is not stored there. Turn the setting off and nothing is sent to the membership service.
- **Display only.** Helpers never click, attack, buy or send anything. They add information to the Torn page you are looking at; you press every button.
- **Only the tab you look at.** Helpers run on the focused Torn tab and make no extra requests to Torn's pages.
- **A switch for everything.** Every page, notification, helper, add-on and connection can be turned off in Settings.
- **Log Out** in Settings removes the local key and ends the membership session.

The Companion cards use the saved key with the official Torn API for company comparisons, market listings, trades, personal balances, gyms, inventory and equipment. Public and Minimal selections are used where available. Private trades and balances require Limited Access or the corresponding custom selections. Companion responses are cached in local process memory. Recorded training dates are retained in the existing local company report. The Companion sends its data only to the local Tracker window and reads from Torn. The chat highlighter runs locally on the focused Torn tab, keeps keywords for that page session and shares no chat data. The clipboard receives a trade summary or message when you choose Copy.

Auction Finder uses the saved key through Torn Tracker to read active auctions and the item catalog from the official Torn API. It caches public results in the embedded browser and leaves bidding to the player.

This is an independent project, not an official Torn product. Membership data handling is described in [premium/PRIVACY.md](premium/PRIVACY.md).

## Release notes

Each version has its notes in [`docs/releases/`](docs/releases) and on the [website](https://lrxe8.com/torn-tracker#releases). See [v1.6.23](docs/releases/1.6.23.md) for changes to the navigation, Overview, Premium, and Bazaar.

## Project structure

```
src/
  main/            Electron app: windows, Torn tabs, helpers injection, updater, TornTools, Google sign-in bridge
  server/          Local API server (localhost:3737): Torn API calls, FFScouter, war groups, Premium client
  app-paths.js     Shared app folder, data folder and EN/TR message helper
public/            The app's interface (HTML, CSS, browser JavaScript)
torn-helpers/      Display-only scripts shown on Torn pages
userscripts/       Bundled third-party userscripts with pinned hashes and licenses
userscript-extension/, extension-shim/   How userscripts and TornTools run inside the app
premium/           Optional membership service (runs on the server, not in the app)
assets/            Icons and the crime value snapshot
website/           Source of lrxe8.com/torn-tracker
docs/              Release notes, testing and website guides
tests/             Node, Vitest, Playwright and Electron checks
tools/             Syntax check, update packages and release build
```

## Development

Development and CI use Node 24 (22.14 also works; the local server alone runs on Node 18+).

```bash
npm ci             # install (use --ignore-scripts for tests only, without the Electron download)
npm start          # run the Electron app from source
npm run web        # local server only: http://localhost:3737 (saves keys as plain text: no Windows encryption without Electron)
npm run check      # syntax check
npm run test:all   # all automated tests
```

More in [docs/TESTING.md](docs/TESTING.md). The website is described in [docs/WEBSITE.md](docs/WEBSITE.md) and the membership service in [premium/README.md](premium/README.md).

**Releasing.** Update `package.json` and `package-lock.json`, add `docs/releases/<version>.md`, and push the commit. Push its matching `v<version>` tag or run the *Publish release* workflow from Actions. The workflow verifies the Windows ZIP and update package from that commit before publishing them. To verify a build locally, install the locked build tools with `npm ci --ignore-scripts` and run `python tools/build-release.py`.

The repository contains no API keys or personal data. `data/` and environment files are ignored by Git and never packaged.

## License

New original work, including the website, is under the [Original Additions License](LICENSE): personal use of official releases is allowed; redistribution or commercial reuse needs permission. Earlier MIT releases keep their rights ([legacy MIT terms](LICENSES/LEGACY-MIT.txt)). Third-party components keep their own licenses ([notices](userscripts/NOTICE.txt)).

## Türkçe

LRX Torn Tracker, Torn City için ücretsiz bir Windows uygulamasıdır: süreler, savaş hedefleri, seyahat kârı, şirket stoku ve yalnızca bilgi gösteren Torn yardımcıları tek pencerede. Kurulum dosyasını (`LRX-Torn-Tracker-Setup.exe`) [indir](https://github.com/Mericsdc/lrx-torn-tracker/releases/latest/download/LRX-Torn-Tracker-Setup.exe), kur ve kendi **Limited Access** API key'ini gir. Key bilgisayarında kalır ve Windows DPAPI ile şifreli saklanır, yani yalnızca senin Windows hesabın okuyabilir (veri klasörü başka bir hesaba veya bilgisayara taşınırsa uygulama key'i yeniden ister; yalnızca yerel sunucuyu çalıştıran `npm run web` key'leri düz metin saklar). Yardımcılar hiçbir şeye tıklamaz ve her özellik Ayarlar'dan kapatılabilir. Uygulama dili varsayılan İngilizcedir, üst çubuktaki EN / TR düğmesiyle Türkçeye geçebilirsin. Sürüm notları [`docs/releases/`](docs/releases) klasöründe ve [web sitesinde](https://lrxe8.com/torn-tracker#releases).
