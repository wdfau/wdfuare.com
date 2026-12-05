import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { syncTraditionalResume } from './scripts/sync-resume.mjs'

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5185,
  },
  preview: {
    host: '127.0.0.1',
    port: 5186,
  },
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'sync-traditional-resume',
      buildStart() {
        syncTraditionalResume()
      },
      configureServer(server) {
        const { externalResumeDir } = syncTraditionalResume()
        server.watcher.add(externalResumeDir)
        const handleChange = (changedPath: string) => {
          if (changedPath.startsWith(externalResumeDir)) {
            syncTraditionalResume()
          }
        }
        server.watcher.on('add', handleChange)
        server.watcher.on('change', handleChange)
        server.watcher.on('unlink', handleChange)
      },
    },
    {
      name: 'open-local-build',
      apply: 'build',
      // Output a classic deferred bundle so dist/index.html can also be opened directly via file://
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html
            .replace(/<script type="module" crossorigin src=/g, '<script defer src=')
            .replace(/<link rel="stylesheet" crossorigin /g, '<link rel="stylesheet" '),
      },
    },
  ],
})
