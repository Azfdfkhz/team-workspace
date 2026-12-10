import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Test memakai alias "@/..." yang sama dengan tsconfig.json.
export default defineConfig({
  // tsconfig memakai jsx:"preserve" (Next yang mengompilasi); untuk tes, pakai runtime JSX otomatis.
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
