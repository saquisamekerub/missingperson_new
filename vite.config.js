import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/', // Ensure this is set to '/' for local development and deployment
  plugins: [react()],
  build: {
    outDir: 'dist', // Ensure the build output is inside the current directory
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'], // Split vendor libraries
        },
      },
    },
    chunkSizeWarningLimit: 1000, // Increase the warning limit (optional)
  },
})
