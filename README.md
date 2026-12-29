<div align="center">
  <img src="assets/logo.png" width="110" alt="Authipocket Logo" />

  # 🔐 Authipocket

  **Your authenticator codes, right on your Windows PC.**

  [![Version](https://img.shields.io/github/v/release/Naimur131251/Authipocket)](https://github.com/Naimur131251/Authipocket/releases/latest)
  [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows-0078D6)](#download--installation)
  [![Offline](https://img.shields.io/badge/offline-100%25-green)](#security--privacy)
  [![VirusTotal](https://img.shields.io/badge/VirusTotal-0%2F67%20clean-brightgreen)](https://www.virustotal.com/gui/file/5fa3c4b15692b2fc558c2ab176ddf26012d1fbaf980f2f46d1a28cc19a23e5c0)

  <br />

  [**⬇ Download for Windows**](https://github.com/Naimur131251/Authipocket/releases/latest) • [**🌐 Official Website**](https://authipocket.pages.dev) • [**✅ Verify Safety**](#-is-it-safe-check-it-yourself) • [**📖 Quick Start**](#-quick-start-guide)

  <br />

  <img src="assets/screenshot.png" alt="Authipocket App Screenshot" width="90%" />
</div>

---

## ✨ What is Authipocket?

When you enable two-factor authentication (2FA) on a website, it asks for a 6-digit code that refreshes every 30 seconds. Normally, those codes stay on your phone in apps like Google Authenticator.

**Authipocket brings that exact experience directly to your Windows desktop** — so you don't have to reach for your phone every time you log in.

* **100% Offline:** Works without an internet connection.
* **Zero Tracking:** No sign-ups, no cloud sync, no telemetry, and no ads.
* **Local-First Security:** Your secret keys never leave your computer.

---

## 📥 Download & Installation

1. Visit the [**GitHub Releases**](https://github.com/Naimur131251/Authipocket/releases/latest) page and choose your preferred version:

| Package | File Name | Best For |
| :--- | :--- | :--- |
| **Standard Installer** | `Authipocket-Setup-1.4.0.exe` | Everyday use (adds Start Menu shortcuts & auto-updates) |
| **Portable Version** | `Authipocket-Portable-1.4.0.exe` | Running from a USB drive or without installation |

> ℹ️ **Note:** You only need **one** of these two files. The other files on the release page (`latest.yml`, `.blockmap`, source code) are for auto-updates and developers — you don't need to download them.

2. Run the downloaded file.
3. **Windows SmartScreen Notice:** Because the app is not code-signed yet, Windows may show a blue warning popup that says *"Windows protected your PC"*. This does **not** mean the file has a virus — Windows shows it for any new app it doesn't recognize yet. Click **More info** → **Run anyway** to continue.
4. In the installer, keep **Only for me** selected and click **Next** → **Install**.
5. Launch **Authipocket** — no account setup required! It opens directly, just like Google Authenticator on your phone.

### ✅ Is it safe? Check it yourself

Don't take our word for it — verify before you install:

* **VirusTotal scan (0/67 clean):** The v1.2.0 installer was scanned by 67 antivirus engines — including Microsoft, Kaspersky, Avast, and BitDefender — and **none of them flagged it**: [View the full VirusTotal report for v1.2.0](https://www.virustotal.com/gui/file/5fa3c4b15692b2fc558c2ab176ddf26012d1fbaf980f2f46d1a28cc19a23e5c0) (a fresh scan of the v1.4.0 installer will be linked here after release — you can scan your download yourself below)

* **Scan it again yourself:** Go to [virustotal.com](https://www.virustotal.com), upload the downloaded `.exe`, and see the result with your own eyes. Or right-click the file → **Scan with Microsoft Defender**.
* **Check the file hash:** Every release file shows its SHA-256 hash on the release page. Compare it with your downloaded file in PowerShell:
  ```powershell
  Get-FileHash .\Authipocket-Setup-1.4.0.exe
  ```
* **Read the source code:** Authipocket is 100% open source. Everything the app does is in this repository — there is no hidden server, no analytics, and no tracking code.

> 🔄 **Upgrading from NGuard Authenticator?**
> Authipocket was previously named **NGuard Authenticator**. Your existing accounts, settings, and quick-unlock PIN migrate automatically on first launch, and `.nguardbackup` files remain fully supported.

---

## 🚀 Quick Start Guide

### 1️⃣ Add Your Accounts
Choose whichever import method works best for you:

* **📱 From Google Authenticator:**
  1. Open Google Authenticator on your phone and tap **⋮ → Transfer accounts → Export accounts**.
  2. Screenshot the QR code and transfer the image to your PC.
  3. In Authipocket, go to **Import & backup → Import QR image** and select the file.
  > ⚠️ **Important:** Delete the QR image from both your phone and PC immediately after importing, as it contains unencrypted secret keys.
* **🔑 By Secret Key:** Copy the setup key shown on a website (e.g., `JBSW Y3DP EHPK 3PXP`), click **Add account**, and paste it with the service name.
* **🔗 By Link:** Paste a standard `otpauth://` URI directly into **Add account**.
* **📦 From Other Authenticators:** Easily import exports from **2FAS**, **Aegis**, **Bitwarden**, **Ente**, and **LastPass** via **Import & backup**.
* **🔁 From Another Authipocket:** Paste an Authipocket export link (or its QR image) into **Import & backup → Import from link**. If the export was password-protected, Authipocket asks for that password before adding the accounts.

> 💡 **Pro Tip:** Keep your phone authenticator installed as a secondary backup, and add future 2FA accounts to both devices.

---

### 2️⃣ Everyday Features & Shortcuts

* **One-Click Copy:** Click any account card to copy its 6-digit code — a small **Copied ✓** badge confirms it on the card. Your clipboard automatically clears after **30 seconds**.
* **Next-Code Preview:** View the upcoming code alongside a live 30-second countdown ring.
* **Smart Organization:** Filter accounts by **Favorites (★)**, **Recent**, custom groups, or auto-detected service categories with real brand icons.
* **Privacy Mode:** Toggle **Hide codes** to mask digits until you need them.
* **Trash:** Deleting an account moves it to **Trash** first (with a confirmation popup). Restore it anytime, delete it forever yourself, or let Authipocket permanently delete it automatically after **30 days**.
* **Compact Window:** Shrink the window and the sidebar collapses to a slim icon rail — hover over it to expand and use it, move the mouse away and it tucks back.
* **System Tray Integration:** Closing the window minimizes Authipocket to the system tray for instant access (optional *Start with Windows* available in Settings).

| Shortcut | Action |
| :--- | :--- |
| `Ctrl` + `K` | Quick search accounts |
| `Ctrl` + `N` | Add a new account |
| `Ctrl` + `L` | Lock the vault immediately |

---

## 🛡️ Security & Privacy

* **Hardware-Bound Vault:** Your secrets are encrypted locally and tied to your Windows user profile via Windows DPAPI + AES-256-GCM. Copying the vault file to another PC will not unlock it.
* **App Lock Protection:** Enable a **Master Password** in **App lock**, complete with an optional **Quick-Unlock PIN**, inactivity auto-lock, and automatic lock when Windows sleeps or locks. When you turn it on, Authipocket shows a one-time **recovery key** — save it somewhere safe. Forgot your password? Click **Forgot password?** on the lock screen, enter the recovery key, and set a new master password (you also get a fresh recovery key; the old one stops working). Without the password *or* the recovery key, the vault cannot be opened — encryption is strictly local.
* **Export & Backup:** **Import & backup → Export accounts** lets you tick exactly which accounts to export (or **Select all**), with an **optional password**, as **one QR code plus a copyable link** — scan or paste it into Authipocket on another PC to bring the accounts over. Without a password, anyone who gets that QR or link can use your codes, so never share or screenshot it. You can also set an **auto backup folder** (its path is shown in the panel) for automatic local copies. Older `.authipocketbackup` / `.nguardbackup` files still import via **Import from other app**.
* **Screenshot Protection:** On by default — the Authipocket window appears black in screenshots and screen recordings, so your codes don't leak into a shared screen. Turn it off anytime in **Settings**.
* **Guest Mode:** On someone else's PC, start **Guest mode** (from the lock screen or **Import & backup**) and import your export QR or link to see your codes. Guest accounts live in memory only — nothing is saved to that PC's vault, and closing the app, exiting Guest mode, or locking deletes them. Guest accounts never mix with the PC owner's accounts.
* **Minimal Network Activity:** Authipocket never sends data over the internet. Network access is only used if you allow it to check GitHub Releases for app updates.

---

## ❓ Frequently Asked Questions

<details>
<summary><b>Does Authipocket work without an internet connection?</b></summary>
<br />
Yes, 100%. TOTP codes are calculated mathematically using your computer's local clock and your stored secret keys.
</details>

<details>
<summary><b>Will the generated codes match my phone?</b></summary>
<br />
Yes. As long as both your phone and PC have accurate system clocks, they will generate the exact same 6-digit codes simultaneously.
</details>

<details>
<summary><b>What happens if I lose my PC or reinstall Windows?</b></summary>
<br />
Restore them from an Authipocket export (QR code or link — keep one somewhere safe, ideally password-protected), from your auto backup folder copy, or re-import them from your phone's authenticator app. This is why keeping your phone authenticator as a secondary backup is a good idea.
</details>

<details>
<summary><b>I forgot my master password. What can I do?</b></summary>
<br />
Click <b>Forgot password?</b> on the lock screen and enter the <b>recovery key</b> Authipocket showed when you turned on App lock. You'll set a new master password right away and get a fresh recovery key. If you lost both the password and the recovery key, the vault cannot be opened — there is no server and no reset email, by design. Your accounts can still come back from an export, an auto backup folder copy, or your phone's authenticator app.
</details>

<details>
<summary><b>Why does Windows SmartScreen show a warning?</b></summary>
<br />
Code-signing certificates are expensive for free, open-source indie projects. Because the executable isn't signed yet, Windows shows a standard precaution for apps it doesn't recognize — it does not mean the file is harmful. Click <b>More info → Run anyway</b> to install. Still unsure? The v1.2.0 installer scored <b>0/67 clean on VirusTotal</b> (<a href="https://www.virustotal.com/gui/file/5fa3c4b15692b2fc558c2ab176ddf26012d1fbaf980f2f46d1a28cc19a23e5c0">see the report</a>), and you can re-scan the file yourself or read the full source code in this repository.
</details>

<details>
<summary><b>Is it really completely free?</b></summary>
<br />
Yes! Authipocket is free and open-source software licensed under the MIT License — no subscriptions, no locked features, and no ads.
</details>

---

## 💻 Building from Source (For Developers)

Authipocket is built with **Electron**. Vault secrets remain isolated in the Electron main process, while the renderer UI only receives generated 6-digit codes.

```bash
# 1. Install dependencies
npm install

# 2. Run test suite
npm test

# 3. Start the app in development mode
npm start

# 4. Build Windows Installer & Portable executable
npm run dist
```

> 📁 **Local Storage Path:** Vault data is stored in `%APPDATA%\NGuard Authenticator\vault.json` (the folder keeps the old name so existing vaults still open). Never commit `vault.json` or `*.authipocketbackup` files to version control.

---

## 📝 Changelog

### 1.4.0 — 2026-12-29

- **Guest Mode** — on someone else's PC, import your export QR or link and see your codes without saving anything to that PC. Guest accounts live in memory only and are deleted when the app closes, Guest mode exits, or the app locks. Start it from the lock screen or **Import & backup**.
- **Import & backup page redesign** — Import, Guest mode, and Export & backup are now organized into clear cards that fit the window, wide or narrow.

### 1.3.0 — 2026-12-28

- Export checklist with Select all + optional password → one QR + copyable link; import by QR image or link.
- Trash with 30-day restore, recovery key + **Forgot password?**, screenshot protection (on by default), compact window with hover sidebar, Copied ✓ pill, all-English UI.

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for more information.

<div align="center">
  <br />
  Made with ❤️ by <a href="https://github.com/Naimur131251"><b>MD Naimur Rahman</b></a>
</div>

## Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.
