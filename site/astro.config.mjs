import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

const dir = path.dirname(fileURLToPath(import.meta.url))
const lastmodPath = path.join(dir, '../static/config/site-content-lastmod.txt')

function readLastmod() {
  try {
    const raw = fs.readFileSync(lastmodPath, 'utf8').trim()
    const d = new Date(raw)
    return Number.isNaN(d.getTime()) ? undefined : d
  } catch {
    return undefined
  }
}

const siteContentLastmod = readLastmod()

export default defineConfig({
  site: 'https://kids.coptic-world.com.au',
  outDir: '../public',
  publicDir: '../static',
  build: { format: 'file' },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404') && !page.includes('/dev/'),
      namespaces: { news: false, xhtml: false, image: false, video: false },
      serialize(item) {
        if (siteContentLastmod) return { ...item, lastmod: siteContentLastmod }
        return item
      },
    }),
  ],
  vite: {
    resolve: {
      alias: {
        '@data': path.resolve(dir, '../data'),
      },
    },
  },
})