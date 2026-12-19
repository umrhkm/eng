import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { twinApi } from './server/twinApi.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), twinApi()],
  // allow access through a Cloudflare quick tunnel (https://*.trycloudflare.com)
  preview: { allowedHosts: ['.trycloudflare.com'] },
  server: { allowedHosts: ['.trycloudflare.com'] },
})
