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
      "notifications"
    ],
    host_permissions: [
      "http://*/*",
      "https://*/*"
    ],
    optional_host_permissions: [
      "*://*/*"
    ]
  },
  vite: () => ({
    build: {
      sourcemap: false
    }
  })
});
