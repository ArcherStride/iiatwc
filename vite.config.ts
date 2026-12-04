// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          vendor: ['class-variance-authority', 'clsx', 'lucide-react', 'tailwind-merge'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
  },
})