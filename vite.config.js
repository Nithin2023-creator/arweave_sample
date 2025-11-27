import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      // Enable polyfills for specific globals and modules
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
      // Enable polyfills for specific Node.js built-in modules
      protocolImports: true,
    }),
  ],
  define: {
    // Additional global polyfills
    'global': 'globalThis',
  },
  resolve: {
    alias: {
      // Fix for some packages that might reference Node.js modules
      buffer: 'buffer',
    },
  },
})
