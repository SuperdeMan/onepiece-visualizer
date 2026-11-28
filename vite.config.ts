import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'atlas-data', test: /[/\\]src[/\\]data[/\\]index\.ts/ },
            {
              name: 'react-vendor',
              test: /[/\\]node_modules[/\\](?:react|react-dom|scheduler)[/\\]/,
            },
            {
              name: 'd3-vendor',
              test: /[/\\]node_modules[/\\](?:d3[^/\\]*|internmap)[/\\]/,
            },
          ],
        },
      },
    },
  },
});
