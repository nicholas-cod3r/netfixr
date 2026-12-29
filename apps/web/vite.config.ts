import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiPort = Number(process.env['API_PORT'] ?? 3000)

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  // `vite preview` serves the built client with the same proxy.
  server: { port: 5173, strictPort: true, proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
})
