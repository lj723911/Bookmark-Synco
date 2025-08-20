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
    key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmmN4Vb+QbYBjsBybSzNOf8Y0iS9iXpTk9qdp2t3yR5wJ+KFPTOMdnlH6AaPfLwXAYS/Snb/YD+qDMjVm7Imnk5qqaFqEMKpDMjeakipqAOuzyzUD2R9iwCXhO3PQnym+pYgGal7YRlGP27Ut0012D/shvG+srElKUOXFbomWrrO9h7e6rMRODI8cW6ZVb9JqT51CP9ewITtXRvjRe6OvblGYppKo581fr9SGhS4T3CIlnqyOSD0K2Tczf5+xjmpcuLqTfYwQsnaFU0Vmo7wEnWfmdMg/5kyxsKT6kQsEWXNFaxzxDBGLT2eOb6S+kQj8tXINypi+HDxQfcaimkdZvQIDAQAB",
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
      client_id: "159933071879-c7358sl21a8mgbra497rvaplnlnmf6k6.apps.googleusercontent.com",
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
