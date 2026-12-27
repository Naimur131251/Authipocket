<div align="center">

<img src="assets/logo.png" width="120" alt="Authipocket logo" />

# Authipocket

**Your authenticator codes, right on your Windows PC.**

Free · Offline · Open source · No account needed

[Download for Windows](https://github.com/Naimur131251/Authipocket/releases/latest) · [Website](https://authipocket.pages.dev)

</div>

![Authipocket app](assets/screenshot.png)

## What is Authipocket?

When you turn on two-factor authentication (2FA) on a website, it asks
for a 6-digit code that changes every 30 seconds. Normally those codes
live in an app on your phone, like Google Authenticator.

**Authipocket does the same job on your Windows PC** — so when you log
in on your computer, your codes are already there. No need to pick up
your phone every time.

It works completely offline. Your codes never leave your computer:
no account, no cloud, no trackers, no ads.

## Download & install

1. Go to the [Releases page](https://github.com/Naimur131251/Authipocket/releases/latest).
2. Download **`Authipocket-Setup-1.2.0.exe`** and run it.
   - Prefer no installation? Download the **Portable** exe instead and
     just double-click it.
3. Windows may show a blue SmartScreen warning because the app is not
   code-signed yet. Click **More info → Run anyway**.
4. Done — Authipocket opens directly, no sign-up.

## How to use

### Add your first account

Pick whichever way is easiest:

- **From Google Authenticator (phone):** In Google Authenticator tap
  **⋮ → Transfer accounts → Export accounts**, take a screenshot of the
  QR code, send the image to your PC, then in Authipocket go to
  **Import & backup → Import Google QR image** and select it. All your
  accounts come over at once, showing the same codes as your phone.
  ⚠️ Delete the QR image from your phone and PC afterwards — it
  contains your secrets.
- **By secret key:** When a website shows you a setup key (a long code
  like `JBSW Y3DP EHPK 3PXP`), go to **Add account** and paste it with
  the service name.
- **By link:** Paste an `otpauth://` link in **Add account**.
- **From another app:** 2FAS, Aegis, Bitwarden, Ente and LastPass
  exports can be imported in **Import & backup**.

> 💡 Keep your phone authenticator as a backup. When you add a *new*
> account in the future, add it to both your phone and Authipocket.

### Everyday use

- **Click a code** to copy it. The clipboard clears itself after
  30 seconds.
- The small number is the **next code**, and the ring shows how many
  seconds are left.
- **Search** with the top bar or `Ctrl+K`. Add with `Ctrl+N`.
- **★ Star** your most-used accounts, or organize them into groups.
  Recent, Favorites and per-service sections appear automatically.
- **Hide codes** button keeps codes hidden until you need them.
- Closing the window keeps Authipocket in the **system tray** — click
  the tray icon to bring it back. You can also start it with Windows
  (Settings).

## Is it safe?

- Your secrets are stored in an **encrypted vault** on your PC, locked
  to your Windows user account. The file is useless on another computer.
- Want extra protection? Turn on the **App lock** in Settings — a
  master password (with optional quick-unlock PIN, auto-lock, and lock
  when Windows locks or sleeps). If you forget that password, the vault
  cannot be recovered, so keep a backup.
- **Backup:** Export a password-encrypted `.authipocketbackup` file in
  **Import & backup** and keep it somewhere safe. It restores your
  accounts on any PC.
- Authipocket never connects to the internet for your codes. The only
  network use is checking GitHub for app updates.

## FAQ

**Does it work without internet?**
Yes, 100% offline. Codes are generated on your PC.

**Will the codes match my phone?**
Yes — same account, same code, on both devices.

**I lost my PC / reinstalled Windows. What now?**
Restore from your `.authipocketbackup` file, or re-import from your
phone authenticator. This is why keeping the phone app and a backup
matters.

**Why does Windows warn me when installing?**
The app is not code-signed yet, so SmartScreen is cautious. Click
**More info → Run anyway**. The full source code is here for anyone
to check.

**Is it really free?**
Yes — free and open source under the MIT license.

## For developers

```bash
npm install
npm test
npm start        # run the app
npm run dist     # build Windows installer + portable exe
```

Built with Electron. Vault data lives in
`%APPDATA%\Authipocket\vault.json` — never commit `vault.json` or
`*.authipocketbackup` files. Secrets stay in the Electron main
process; the UI only receives generated codes.

> Authipocket was previously named NGuard Authenticator. Old
> `.nguardbackup` files still import, and existing accounts migrate
> automatically on first launch.

## License

[MIT](LICENSE) © MD Naimur Rahman
