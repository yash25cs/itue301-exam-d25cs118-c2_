import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration: the React plugin enables JSX and fast refresh.
// The dev server runs on http://localhost:5173
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
