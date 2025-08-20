# Privacy Policy for Bookmark Sync

Effective Date: Aug 20,2025

## Introduction
- Bookmark Sync is a browser extension that helps you back up and synchronize your bookmarks with a storage provider you choose (WebDAV server or Google Drive).
- The extension operates locally within your browser. It does not send your data to any developer-owned servers.

## Information We Collect
- **Bookmarks data**: The extension reads and writes your browser bookmarks to perform synchronization. This data is stored only on your device and on the storage provider you choose.
- **Extension settings**: We store your chosen storage provider, synchronization preferences (e.g., auto-sync on/off, interval), and provider-specific configuration such as:
  - WebDAV: server URL, username, and password.
  - Google Drive: access token and the authorized account email.
- These settings are stored locally in your browser’s extension storage and used solely to provide the sync functionality.

## How We Use Your Information
- To synchronize your bookmarks to your chosen storage provider and restore them when requested.
- To manage the authorization state (e.g., display the Google account email when authorized).
- To schedule and run automatic synchronization if enabled by you.

## Data Storage and Security
- **Local storage only**: Configuration and tokens are stored in your browser’s extension storage. We do not operate any backend servers to receive or store your data.
- **In transit**: When communicating with Google Drive or your WebDAV server, data is transmitted over HTTPS where supported.
- **Tokens**: OAuth access tokens for Google Drive are retained locally and used only to access the minimum Google Drive scope required to store your bookmarks.

## Data Sharing
- We do not sell or share your data with third parties.
- Your data is transmitted only to the storage provider you explicitly configure:
  - Your own WebDAV server (you control the endpoint).
  - Your Google Drive account (you control the account).
- No analytics, ads, or tracking services are integrated.

## Permissions We Request
- **Bookmarks**: Needed to read and write your browser bookmarks for sync.
- **Storage**: Needed to save extension settings and sync state locally.
- **Identity**: Used to obtain an OAuth token and identify the signed-in Google account email for Drive-based sync.
- **Notifications**: Used to show optional status and error notifications related to sync.
- **Alarms**: Used to schedule automatic synchronization at intervals you configure.
- **Host permissions (http/https/all_urls)**: Needed to connect to the user-specified WebDAV endpoints and Google APIs.

The permissions and OAuth2 scopes declared by the extension are defined in:
- `src/manifest.json`

Google OAuth scopes used:
- `https://www.googleapis.com/auth/drive.file`: Access limited to files the extension creates or opens in your Google Drive.
- `https://www.googleapis.com/auth/userinfo.email`: Used to display which Google account is currently authorized.

## Google Drive Details
- The extension only needs the `drive.file` scope, which limits access to files it creates or opens. The extension stores your bookmarks in a single file named `bookmarks.json` in your Google Drive (root) and reads/writes that file to perform synchronization.
- OAuth flow and token handling are implemented locally in the extension:
  - `src/utils/google-drive-auth.ts`
  - `src/utils/google-drive-service.ts`

## WebDAV Details
- If you choose WebDAV, the extension connects to the URL and credentials you provide. Your credentials are stored locally in the extension storage and used only to access your server for syncing bookmarks.

## Children’s Privacy
- This extension is not intended for children under the age of 13. We do not knowingly collect personal information from children.

## Data Retention and Your Choices
- Data is retained locally for as long as you use the extension or until you clear the extension’s data.
- You can revoke Google Drive access at any time from the extension’s UI, which clears the cached token locally and revokes it server-side.
- You can delete the `bookmarks.json` file from your Google Drive or your WebDAV server at any time.
- You can remove or reset the extension, which will clear all locally stored settings and tokens.

## Your Rights
- You control your data by choosing the storage provider, enabling/disabling auto-sync, and deciding when to upload/download.
- You can revoke access and delete stored data (both locally and on your chosen storage) at any time using your browser and provider account controls.

## Security
- We implement OAuth to securely obtain access tokens for Google Drive.
- We rely on the browser’s extension storage and transport security (HTTPS) when connecting to providers.
- No developer-operated servers receive or store your data.

## Changes to This Policy
- We may update this Privacy Policy as the extension evolves. Material changes will be reflected by updating the Effective Date above. Continued use of the extension after changes constitutes acceptance of the revised policy.

## Contact
- If you have questions or requests related to privacy, please contact: [foxicat911@gmail.com]