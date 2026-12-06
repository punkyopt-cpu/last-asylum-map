import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'

import {APP_CONFIG} from './src/shared/config/index.ts'

export default defineConfig({
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },
    server: {
        port: APP_CONFIG.devPort,
        proxy: APP_CONFIG.apiBaseUrl
            ? {
                  '/api': {
                      target: APP_CONFIG.apiBaseUrl,
                      changeOrigin: true,
                  },
              }
            : undefined,
    },
})
