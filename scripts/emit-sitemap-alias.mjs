#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')
const indexPath = path.join(publicDir, 'sitemap-index.xml')
const aliasPath = path.join(publicDir, 'sitemap.xml')

const chunkFiles = fs
  .readdirSync(publicDir, { withFileTypes: true })
  .filter((e) => e.isFile() && /^sitemap-\d+\.xml$/.test(e.name))
  .map((e) => e.name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

if (chunkFiles.length === 1) {
  fs.copyFileSync(path.join(publicDir, chunkFiles[0]), aliasPath)
  console.log(`emit-sitemap-alias: wrote public/sitemap.xml from ${chunkFiles[0]}`)
} else if (fs.existsSync(indexPath)) {
  fs.copyFileSync(indexPath, aliasPath)
  console.log('emit-sitemap-alias: wrote public/sitemap.xml from sitemap-index.xml')
} else {
  console.warn('emit-sitemap-alias: no sitemap output found (run build first)')
  process.exit(0)
}