import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function buildId(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ')
  }
}

const precacheGlob = [
  '**/*.{js,css,html,ico,png,svg,webp,jpg,jpeg,gif,glb,mp3,ogg,wav,woff,woff2,ttf,otf,json,webmanifest}',
]

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: false,
      includeManifestIcons: false,
      injectManifest: {
        globPatterns: precacheGlob,
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        dontCacheBustURLsMatching: /\/assets\/[^/]+-[\w-]+\.(?:js|css)$/,
      },
    }),
  ],
  define: {
    __BUILD_ID__: JSON.stringify(buildId()),
  },
  base: process.env.GITHUB_ACTIONS ? '/SPACEFORCE/' : '/',
  server: {
    host: true,
    port: 5173,
  },
})
