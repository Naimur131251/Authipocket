# NGuard Authenticator — Electron Guide (Bangla)

Electron tomar kache notun, kintu chinta-ta tomar jana web project-er motoi.
Shudhu client ar server ekhon ek app-er bhetore, internet chara.

## Tin-ta ongsho

| Ongsho | Web project-e ja chilo | Ekhane kaj |
|---|---|---|
| Renderer (`src/renderer/`) | Next.js client | Screen: HTML/CSS/JS, button, code card. Secret kokhono pabe na |
| Main (`src/main.js`) | Express server | Window khola, file, crypto, secret, code toiri |
| Preload (`src/preload.js`) | API route | Screen theke main-e jaoar ekmatro setu, shudhu onumodito function |

Database MongoDB na — encrypted vault file thakbe
`%APPDATA%\NGuard Authenticator\vault.json`-e. Server, port, hosting kichui nei.

## Build sequence (phase by phase)

1. **Step 1 — Setup test:** khali window + logo, screen theke main-e
   message giye uttor asha (ping test). ← ekhon ekhane
2. **Step 2 — Lock + vault:** master password toiri, encrypted vault
   save, unlock/lock.
3. **Step 3 — Code engine:** TOTP code toiri, test account diye phone-er
   code-er sathe miliye dekha.
4. **Step 4 — Account:** manual secret / otpauth link diye add, search,
   code hide/copy, countdown.
5. **Step 5 — Import + backup:** Google Authenticator export QR image
   import, encrypted backup export/import.
6. **Step 6 — Settings + polish:** auto-lock, dark/light, shortcut,
   shesh test. Phase 2-te .exe installer, Windows Hello, tray.

Proti step-e: ami code pack dibo → tumi run kore screenshot/result diba →
ki holo bujhiye dibo → porer step. Line by line na, flow dhore.

## Step 1 chalano

1. Zip-ta G drive-e extract koro (C drive-e jayga kom), jemon
   `G:\NGuard-Authenticator`
2. Oi folder-e terminal khule:
   - `npm install` — prothombar Electron download hobe, pray 150–250 MB
     jayga lagbe project folder-e; official npm package thekei ashbe
   - `npm start` — desktop window khulbe, browser na
3. **Test connection** button-e click koro. "Main process connected"
   lekha ashle Step 1 pass. Screenshot pathao.

App cholle RAM pray 150–250 MB lagte pare, tomar 16 GB-te somossa na.
Bad dite chaile project folder delete korlei hobe; Step 2-er por vault
data `%APPDATA%\NGuard Authenticator\`-e thakbe, seta alada kore
delete na korle account data theke jabe.

## Security-r mul kotha

- Secret shudhu main process-e thake, screen shudhu toiri code pay
- Vault AES-256-GCM diye encrypted, master password theke scrypt key
- Kono server/cloud/tracker nei, puropuri offline
- Master password bhule gele recovery nei — phone-er Google
  Authenticator backup hishebe thakbe

## Step 2 — Lock + vault

Flow: master password → scrypt diye key → AES-256-GCM diye vault file
encrypt. Unlock-e ulto pothe khule; bhul password hole file khule na.
Vault thake `%APPDATA%\NGuard Authenticator\vault.json`-e, project
folder-e na — tai GitHub-e jaoar bhoy nei, tobuo `.gitignore`-e
`vault.json` ar `*.nguardbackup` rakha ache.

Test: app bondho kore Step 2 pack extract kore file replace koro →
`npm test` → `npm start` → master password toiri → Lock → bhul
password diye dekho error ashe kina → sothik password diye unlock →
app bondho kore abar khule unlock screen ashe kina dekho.

**Master password bhule gele recovery nei.** Account add korar age
porjonto bhul hole vault file delete kore notun kore shuru kora jay,
kintu account add-er por seta korle account hariye jabe.

### Step 2 bodol — direct open, lock optional

Coder-er siddhanto: authenticator Google-er moto direct khulbe.
Tai default mode-e vault key Windows account-er key diye wrap thake
(safeStorage/DPAPI) — password lagbe na, kintu vault file onno PC ba
onno Windows user khulte parbe na. Settings-er "App lock" theke
master password lock chalu/bondho kora jay; chalu thakle app khulle
password chaibe. Backup export-e (Step 5) alada password thakbe.

Test: Step 2 v2 pack replace → `npm test` → `npm start` → password
chara direct "Vault open" → app bondho kore abar khulo, abar direct →
Settings theke lock chalu kore Lock now → bhul password error →
sothik password unlock → lock bondho kore abar direct open.

## Step 3 — Code engine

TOTP (RFC 6238): secret + 30 second-er somoy-ghor -> HMAC -> 6-digit
code. Ek-i secret hole phone ar PC-te ek-i code, internet lage na,
shudhu PC-r ghori thik thakte hobe. Screen shudhu code pay, secret
main process-ei thake. Official RFC test vector diye test kora ache.

Test: Step 3 pack replace -> `npm test` (5/5) -> `npm start` ->
Add account-e Issuer `Test`, Account `coder`, Secret
`JBSWY3DPEHPK3PXP` (eta public test secret, real account na) ->
code card-e 6-digit code, next code ar countdown bar dekhabe.
Chaile phone-er Google Authenticator-eo ek-i secret manually add
kore miliye dekho — dui jaygay ek-i code ashar kotha. Test seshe
card-er Delete diye test account muche dio. Real account ekhono
add koro na, Step 4/5-e search/copy/QR import ashbe.

## Step 4 — Search, copy, hide, otpauth link

- Search box-e issuer/account likhlei card filter (Ctrl+K)
- Code-e click korle copy, 30 second por clipboard nije muche jay
  (majhe onno kichu copy korle seta muchbe na)
- Hide codes button-e code blur, choice vault-e save thake
- otpauth:// link paste kore account add (QR-er bhetorer link tai)
- Card-e rongin letter avatar, Edit (issuer/account), Delete-e
  age "Sure?" confirm. Shortcut: Ctrl+K search, Ctrl+N add,
  Ctrl+L lock (lock chalu thakle)

Test: Step 4 pack replace -> `npm test` (7/7) -> `npm start` ->
code-e click kore onno jaygay paste -> Hide/Show -> search-e "test"
-> link add: otpauth://totp/LinkTest:coder?secret=JBSWY3DPEHPK3PXP&issuer=LinkTest
-> Edit kore nam bodlao -> Delete Sure? diye muche dao.

## Step 5 — Google QR import + encrypted backup

Google Authenticator export QR-er bhetore otpauth-migration link
thake, tar bhetore protobuf-e shob account-er secret. App image
theke QR pore (jsQR, main process-e), account-gulo vault-e merge
kore, duplicate skip kore. Single account QR-o cholbe.

Phone theke ana: Google Authenticator -> menu -> Transfer accounts
-> Export accounts -> account select -> QR ashbe. Screenshot niye
PC-te ano (USB/cable bhalo), app-e Import QR image diye select koro.
Account beshi hole ekadhik QR ashte pare, prottekta import koro.
**Import shesh hole QR image phone ar PC du jayga thekei delete
koro, kauke pathio na, chat-eo na — otay shob secret ache.**
Phone-er Google Authenticator backup hishebe rekhe dao.

Backup: backup password diye `.nguardbackup` export, jekono PC-te
import. Auto backup folder set korle prottek change-e vault-er copy
shei folder-e jabe (device mode-e copy-ta shudhu ei Windows user-ei
khulbe; onno PC-r jonno password backup-i bhorosa).

Test: Step 5 pack replace -> `npm test` (9/9) -> `npm start` ->
age backup export kore test account delete kore import diye ferot
ano -> tarpor asol Google QR import -> phone ar PC-r code miliye
dekho -> QR image delete.

## Step 6 — Settings, auto-lock, polish (Phase 1 shesh)

- Theme dark/light, account order (added / name A-Z)
- Auto-lock: App lock chalu thakle 1/5/15/30 minute idle hole lock;
  Windows lock ba sleep holeo lock hoye jabe
- Master password change (App lock panel theke)
- README.md jog hoyeche GitHub-er jonno

Test: final pack replace -> `npm test` (9/9) -> `npm start` ->
theme bodle app bondho kore abar khulo (theme thakbe) -> App lock
chalu kore auto-lock 1 minute diye 1 minute haat na diye dekho lock
hoy kina -> password change kore notun password diye unlock ->
lock bondho kore direct open-e fire jao.

Phase 1 ekhanei shesh. Phase 2: .exe installer (electron-builder),
Windows Hello unlock, system tray, onno authenticator theke import.

# Phase 2

Dhapa: 1) .exe installer 2) Tray + start with Windows
3) Onno authenticator theke import 4) Windows Hello / quick unlock
5) GitHub Release v1.0.0 + post.

## Phase 2 Step 1 — .exe installer

electron-builder diye NSIS installer. Install folder nije beche
neya jabe (G drive), desktop + Start Menu shortcut hobe, uninstall
Windows Settings thekei. Vault `%APPDATA%\NGuard Authenticator\`-ei
thakbe, tai install korle ager account-gulo-i pawa jabe, data harabe
na. Uninstall korleo vault data theke jay.

Build: pack replace -> `npm install` (electron-builder download
hobe) -> `npm test` -> `npm run dist` -> `dist` folder-e
`NGuard-Authenticator-Setup-1.0.0.exe` (pray 80-120 MB).

Install test: exe double click -> Windows SmartScreen warning
ashte pare (app code-signed na bole) -> More info -> Run anyway ->
install folder G drive beche nao -> shortcut theke khule dekho
account/code thik ache kina -> screenshot.

## Phase 2 Step 2 — Tray + start with Windows

- Close (X) korle app tray-te (clock-er pashe icon) theke jay,
  tray icon click korle abar khule, right click-e Open / Lock now /
  Quit. Settings theke bondho kora jay.
- "Windows shuru hole app chalu hobe" on korle PC on hole app
  tray-te chalu hoye thakbe, window khulbe na.
- App ekbare ekta-i cholbe, shortcut abar click korle ager
  window-i samne ashbe.

Test: pack replace -> `npm start` -> X diye bondho kore tray icon
dekho -> click kore khulo -> right click Quit. Installed version-e
pete hole `npm run dist` diye abar install korte hobe.

## Phase 2 Step 3 — Onno app theke import

Backup panel-e "Import from other app" button: 2FAS, Aegis
(unencrypted), Bitwarden, Ente (otpauth line), LastPass
Authenticator export file (.json/.txt) theke account ashe,
duplicate bad jay. Encrypted export khola jay na, plain export
nite hobe. Import sheshe export file delete — otay secret thake.

Test: pack replace -> `npm test` (14/14) -> `npm start` ->
sample-2fas-export.json import -> SampleApp card ashbe -> delete.

## Phase 2 Step 4 — Quick unlock PIN

Windows Hello Electron-e sorasori nai, native package lagbe ja
ekhono jhukipurno. Tar bodle Proton-style quick unlock PIN:
App lock chalu thakle Settings theke 6-8 digit PIN set kora jay,
unlock screen-e master password-er bodle PIN diye khola jay.
5 bar bhul PIN dile quick unlock nije bondho hoye jay, tokhon
master password lagbe. App lock bondho korle PIN-o muche jay.

Test: pack replace -> `npm start` -> App lock chalu -> master
password + PIN diye Set quick unlock PIN -> Lock now -> PIN diye
unlock -> bhul PIN diyeo ekbar dekho.

## Phase 2 Step 5 — Release v1.0.0 (shesh)

1. Final pack replace -> `npm test` (14/14) -> `npm run dist`
2. Notun exe ager folder-ei install kore tray/import/PIN dekho
3. `git status` dekhe nishchit hou `NGuard Authenticator/`,
   `dist/`, `node_modules/` uthche na, tarpor commit + push
4. GitHub repo -> Releases -> Draft a new release -> tag `v1.0.0`
   -> release notes paste -> `dist`-er exe attach -> Publish

# Phase 3

Promo video/post pore. Baki sob: professional UI, LICENSE,
README screenshot, custom icon, group/favorite, drag order,
QR export, Bangla/English toggle, auto update, portable exe,
landing page.

## Phase 3 Step 1 — Professional UI + LICENSE

Boro window (1080x720), bame sidebar (Accounts / Add account /
Import & backup / App lock / Settings), upore search bar,
account card grid akare. Lock screen majhkhane card. Dark/light
dui theme-i ache. LICENSE (MIT) jog holo.

Test: pack replace -> `npm start` -> prottek sidebar tab ghure
dekho, search/hide/code copy ager moto chole kina, theme bodle
dekho, screenshot pathao.

## Phase 3 Step 2 — Section: Recent / Favorites / Group / Issuer

Accounts page-er upore section chip: All, Recent (code copy
korlei ekhane ashbe, shesh copy age), Favorites (card-er star),
group (Add/Edit-e group dile, jemon Google/Work), ar issuer
onujayi auto section (Google, GitHub...). Search section-er
bhetorei kaj kore.

## Phase 3 Step 3 — Custom icon + README screenshot

Card-er Icon button-e nijer chobi (PNG/JPG/WebP, 256KB-r
niche) dile setai account icon hobe; Icon-e right-click
korle default letter icon fire ashbe. README-te app
screenshot jog hoyeche (assets/screenshot.png).

Account-er issuer onujayi auto service icon boshe (Google,
GitHub, Facebook, Instagram, LinkedIn, Microsoft, Apple,
Amazon, X, YouTube, Discord, Telegram, WhatsApp, GitLab,
npm, Vercel, Render, Cloudflare, Proton, PayPal, Stripe,
Binance, Coinbase, Dropbox, Slack, Notion, Figma,
WordPress, Steam, Twitch, Reddit, TikTok, Spotify, Netflix,
Adobe, DigitalOcean, Heroku, Supabase, Firebase, MongoDB
shoho). Icon offline bundled, internet lage na. Nijer
custom icon dile setai age dekhabe.

## Phase 3 Step 4 — Drag reorder

All section-e (search chara) card drag kore onno card-er
upore charlei order bodle save hobe.

## Phase 3 Step 5 — Account QR export

Card-er QR button-e account-er QR dekhabe, phone
authenticator diye scan kore account phone-e neya jabe.
QR-e secret ache: scan korei Close, screenshot/share na.

## Phase 3 Step 6 — Auto update (v1.1.0)

Installed app kholar 8 second por GitHub Release-e notun
version ache kina check korbe. Thakle Download/Later
dialog, download shesh hole Restart now/Later.

Release korar somoy dist folder theke 3ta file-i attach
korte hobe: Setup exe, latest.yml, .blockmap file.
latest.yml na dile auto update kaj korbe na.

## Phase 3 Step 7 — Portable exe

npm run dist dile installer + portable duitai ashbe dist
folder-e. Shudhu portable chaile: npm run dist:portable
Portable exe install charai chole; vault eki
%APPDATA%\NGuard Authenticator jaygay thake.

## Phase 3 Step 8 — Landing page

docs/index.html GitHub Pages-e cholbe. Push-er por repo
Settings > Pages > Branch: main, Folder: /docs > Save.
Link: https://naimur131251.github.io/NGuard-Authenticator/
