# NGuard Authenticator

Offline PC authenticator for Windows. Opens directly like Google
Authenticator, with an optional master-password app lock.

![NGuard Authenticator](assets/screenshot.png)

## Features

- TOTP codes (RFC 6238), next-code preview, countdown, click-to-copy
  with clipboard auto-clear
- Search, hide/show codes, edit/delete accounts, letter avatars
- Add by secret key or `otpauth://` link
- Import Google Authenticator export QR images and single-account QRs
- Password-encrypted `.nguardbackup` export/import, auto-backup folder
- Encrypted vault bound to your Windows account (DPAPI via Electron
  safeStorage); optional master-password lock with auto-lock and
  lock on Windows lock/sleep
- Dark/light theme, keyboard shortcuts (Ctrl+K/N/L)
- No account, no server, no trackers — fully offline
- Windows installer (.exe), system tray, start with Windows
- Import from 2FAS, Aegis, Bitwarden, Ente and LastPass exports
- Quick unlock PIN when app lock is on (5 wrong PINs disables it)

## Run

```bash
npm install
npm test
npm start
```

Vault data lives in `%APPDATA%\NGuard Authenticator\vault.json`.
Never commit `vault.json` or `*.nguardbackup` files.

## Security notes

- Secrets stay in the Electron main process; the UI only receives codes.
- If you enable the master-password lock and forget the password, the
  vault cannot be recovered. Keep your phone authenticator as backup
  and export an encrypted backup.
- Delete Google export QR images after importing — they contain secrets.

Bangla build guide: see `GUIDE-BANGLA.md`.

Download the Windows installer from GitHub Releases.
Windows SmartScreen may warn because the app is not code-signed yet:
choose More info, then Run anyway.
