import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(), 
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true,
        type: 'module'
      },
      includeAssets: ['favicon.svg', 'logo-pwa.png'],
      manifest: {
        name: 'NagarSetu Civic Reporting',
        short_name: 'NagarSetu',
        description: 'Mumbai citizen reporting and urban maintenance platform',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#1B3A5C',
        background_color: '#ffffff',
        icons: [
          {
            src: 'logo-pwa.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'logo-pwa.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  server: {
    host: true,
    port: 5173,
  },
})
