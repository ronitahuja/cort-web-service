import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      // Enable React Fast Refresh
      fastRefresh: true,
    })
  ],
  build: {
    // Enable minification
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info', 'console.debug'],
        passes: 2
      },
      mangle: true
    },
    // Optimize chunk size
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Split vendor chunks
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'react-vendor';
            }
            if (id.includes('lucide-react')) {
              return 'icons';
            }
            if (id.includes('axios')) {
              return 'api';
            }
            return 'vendor';
          }
        }
      }
    },
    // Disable source maps
    sourcemap: false,
    // Chunk size warnings
    chunkSizeWarningLimit: 1000,
    // Target modern browsers
    target: 'esnext',
    // Reduce CSS code splitting
    cssCodeSplit: true,
    // Aggressive minification
    assetsInlineLimit: 4096,
    reportCompressedSize: false
  },
  // Optimize dependencies
  optimizeDeps: {
    include: ['react', 'react-dom', 'axios', 'lucide-react'],
    exclude: []
  },
  server: {
    // Enable compression
    compress: true
  }
})
