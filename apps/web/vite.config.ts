import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiPort = Number(process.env['API_PORT'] ?? 3000)

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  build: {
    // Sounds stay files of their own: inside the script they would delay the first screen.
    assetsInlineLimit: (file) => (file.endsWith('.mp3') ? false : undefined),
    // Most licenses ask for their text in every copy. Not in the default `.vite`, which web servers tend to hide.
    license: { fileName: 'licenses.md' },
  },
  // `vite preview` serves the built client with the same proxy.
  server: { port: 5173, strictPort: true, proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
})
