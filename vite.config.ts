import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    host: true
  },
  build: {
    rollupOptions: {
      output: {
        // Keep the vendor code in separate, cacheable chunks instead of one
        // ~900 kB bundle that is re-downloaded on every app change.
        // Vite 8 / Rolldown requires the function form.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@supabase')) return 'supabase';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('/react') || id.includes('react-dom') || id.includes('/scheduler/')) {
            return 'react';
          }
          return 'vendor';
        }
      }
    }
  }
});
