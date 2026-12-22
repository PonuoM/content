import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/postcss'
import autoprefixer from 'autoprefixer'

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/backend': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (path) => `/content${path}`,
        cookieDomainRewrite: 'localhost',
        cookiePathRewrite: '/',
        timeout: 300000,         // 5 min timeout for large uploads
        proxyTimeout: 300000,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            // Remove default body size limit
          })
        },
      },
      // Profile pictures uploaded while testing locally live in the local uploads folder
      '/uploads/avatars': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (path) => `/content${path}`,
      },
      // UPLOADS_FROM_PROD=1 npm run dev → thumbnails/files come from the live host
      // (the local uploads folder only has a partial copy)
      '/uploads': process.env.UPLOADS_FROM_PROD
        ? { target: 'https://content.tracker.prima49.com', changeOrigin: true, secure: true }
        : {
            target: 'http://localhost',
            changeOrigin: true,
            rewrite: (path) => `/content${path}`,
          },
    },
    // Allow large request bodies through Vite
    hmr: { overlay: true },
  },
})
