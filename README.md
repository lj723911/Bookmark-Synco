<p align="center">
  <img src="./images/logo.svg" alt="Bookmark Sync" width="120" />
</p>

<h1 align="center">Bookmark Sync</h1>

A lightweight browser extension to back up and synchronize your bookmarks with the storage provider you choose. Supports WebDAV and Google Drive, with one-click Upload/Download and optional Auto Sync.

## Features
- Multiple storage providers
  - WebDAV: custom server URL, username and password; built-in "Test Connection".
  - Google Drive: OAuth authorization, show authorized account email, revoke at any time.
  - OneCloud: placeholder (not implemented yet).
- One-click sync
  - Upload: export all local bookmarks to a JSON file (bookmarks.json) and upload to your provider.
  - Download: clear local bookmarks, then restore from the remote bookmarks.json.
- Optional Auto Sync
  - Periodically check remote changes and auto download updates.
  - Watch local bookmark changes and auto upload when configuration is complete.
- Notifications and status feedback during upload/download/auto sync.
- Settings page to switch providers, configure WebDAV/Drive, enable Auto Sync and set interval (minutes).
- i18n: English and Chinese.

## How it Works
- Uses the browser Bookmarks API to read and write bookmarks.
- Remote file name is unified as `bookmarks.json`:
  - WebDAV: read/write the file via HTTP `PUT/GET`.
  - Google Drive: create/update/read the file via Drive v3 API in your own Drive (minimum scope).
- Extension settings (provider selection, WebDAV credentials, Google auth info, auto sync switch and interval) are saved in the browser's extension storage. No developer-operated servers.

## Permissions and Data-Use Transparency
We follow the principle of data minimization. Only the permissions strictly necessary for the features are requested:

- bookmarks
  - Purpose: Read and write your browser bookmarks to perform upload/download and restore.
- storage
  - Purpose: Save extension settings, sync state and tokens (e.g., Google access token) locally.
- identity
  - Purpose: Perform Google OAuth sign-in to obtain an access token and show the authorized Google account email.
- notifications
  - Purpose: Display status and error notifications related to sync.
- alarms
  - Purpose: Schedule periodic checks for remote updates and run auto sync at your configured interval.
- webRequest
  - Purpose: Make and handle requests to remote storage and Google APIs; it does not intercept or alter unrelated traffic.
- host_permissions (http/https/<all_urls>)
  - Purpose: Only to connect to the WebDAV endpoint you configure and Google API domains; it does not access other unrelated sites.

Google OAuth scopes used:
- https://www.googleapis.com/auth/drive.file
  - Purpose: Access only the files the extension creates or explicitly opens (bookmarks.json), not your entire Drive.
- https://www.googleapis.com/auth/userinfo.email
  - Purpose: Show which Google account is currently authorized, so you can verify the identity.

Data handling and privacy:
- Your bookmarks only flow between your browser and the storage provider you choose.
- We do not operate backend servers and do not collect or upload your bookmarks.
- Google access tokens and WebDAV credentials are stored locally in your browser and used solely for sync.
- HTTPS is used where supported during transfer.

-For a full policy, see PRIVACY_POLICY.md.
+For a full policy, see the [Privacy Policy](./PRIVACY_POLICY.md).

## Install & Develop
- Development:
  1) Install deps: `npm install`
  2) Start dev: `npm run dev`
- Build & Load:
  1) `npm run build`
  2) In your browser's extensions page, click "Load unpacked" and select `.output/chrome-mv3/`.

## Usage
1) Popup
   - Upload: export all local bookmarks and upload to remote.
   - Download: clear local bookmarks, then restore from remote.
2) Settings
   - Provider: WebDAV or Google Drive.
   - WebDAV: fill server URL (prefer https), username and password; click "Test Connection".
   - Google Drive: click Authorize to sign in; the authorized email will be shown; you can revoke anytime.
   - Auto Sync: enable and set an interval in minutes.
3) First-time tip: perform "Upload" once to create the remote `bookmarks.json`, then you can Download/Auto Sync as needed.

## Troubleshooting
- Google Drive API disabled: enable Google Drive API in your GCP project and try again; or revoke in Settings and re-authorize.
- WebDAV connection failed: ensure the URL includes a valid path (often ends with `/dav/`), credentials are correct, and HTTPS is available.
- Auto Sync not triggered: verify Auto Sync is enabled, the interval is valid, and provider configuration is complete.

## Roadmap
- OneCloud provider support (not implemented yet).

## License
See the LICENSE file in this repository.