import { defineConfig } from 'vite'
import path from 'node:path'
import tailwind from '@tailwindcss/vite'
export default defineConfig(({ mode }) => ({
  root: 'web',
  plugins: [tailwind()],
  define: { __PLAYGROUND__: JSON.stringify(mode === 'playground') },
  server: {
    cors: false,
    fs: { strict: true, allow: ['web', 'shared', 'node_modules'].map((s) => path.resolve(s)) },
  },
  build: {
    outDir: mode === 'playground' ? '../dist-preview' : '../dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      onwarn(warning, report) {
        // This is a browser-only bundle. No React server components are shipped.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client'))
          return
        report(warning)
      },
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'schema', test: /node_modules[\\/]zod[\\/]/ },
          ],
        },
      },
    },
  },
}))
