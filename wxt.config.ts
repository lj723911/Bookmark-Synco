import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  extensionApi: 'chrome',
  srcDir: 'src',
  modules: ['@wxt-dev/module-react', '@wxt-dev/auto-icons'],
  manifest: {
    name: "Bookmark Sync",
    description: "__MSG_extensionDescription__",
    default_locale: 'en',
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
