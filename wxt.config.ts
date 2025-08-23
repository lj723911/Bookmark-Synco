import { defineConfig } from 'wxt';
import '@wxt-dev/auto-icons';

// See https://wxt.dev/api/config.html
export default defineConfig({
  extensionApi: 'chrome',
  srcDir: 'src',
  modules: ['@wxt-dev/module-react', '@wxt-dev/auto-icons'],
  autoIcons: {
    // Disable grayscale for dev icons
    grayscaleOnDevelopment: false,
  },
  manifest: {
    name: "Bookmark Sync",
    description: "__MSG_extensionDescription__",
    default_locale: 'en',
    key: "",
    permissions: [
      "storage",
      "bookmarks",
      "notifications",
      "webRequest",
      "identity",
      "alarms"
    ],
    host_permissions: [
      "http://*/*",
      "https://*/*"
    ],
    optional_host_permissions: [
      "*://*/*"
    ],
    oauth2: {
      client_id: "",
      scopes: [
        "https://www.googleapis.com/auth/drive.file",
        "https://www.googleapis.com/auth/userinfo.email"
      ]
    },
    content_security_policy: {
      extension_pages: "script-src 'self' http://localhost:3000; object-src 'self';"
    }
  },
  vite: () => ({
    build: {
      sourcemap: false
    }
  })
});
