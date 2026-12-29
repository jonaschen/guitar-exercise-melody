import { alphaTab } from '@coderline/alphatab-vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // alphaTab 外掛會把字型與音色檔複製到 public/font 與 public/soundfont
  plugins: [react(), alphaTab()],
});
