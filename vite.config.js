import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// base is set to the repo name so GitHub Pages serves assets from /<repo>/.
// For a custom domain or user/org page, set this to "/".
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
})