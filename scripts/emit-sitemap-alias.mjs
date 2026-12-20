#!/usr/bin/env node
/**
 * Astro emits sitemap-index.xml + sitemap-N.xml.
 * Crawlers and robots.txt use /sitemap.xml, so that file must be a urlset
 * of page URLs — never a sitemap index.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')
const aliasPath = path.join(publicDir, 'sitemap.xml')

const chunkFiles = fs
  .readdirSync(publicDir, { withFileTypes: true })
  .filter((e) => e.isFile() && /^sitemap-\d+\.xml$/.test(e.name))
  .map((e) => e.name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

if (chunkFiles.length === 0) {
  console.error('emit-sitemap-alias: no sitemap-N.xml urlset found (run build first)')
  process.exit(1)
}

const urlEntries = []
for (const name of chunkFiles) {
  const xml = fs.readFileSync(path.join(publicDir, name), 'utf8')
  if (xml.includes('<sitemapindex')) {
    console.error(`emit-sitemap-alias: ${name} is a sitemap index, expected a urlset`)
    process.exit(1)
  }
  const matches = xml.match(/<url>[\s\S]*?<\/url>/g)
  if (!matches?.length) {
    console.error(`emit-sitemap-alias: ${name} has no <url> entries`)
    process.exit(1)
  }
  urlEntries.push(...matches)
}

const sitemapXml =
  '<?xml version="1.0" encoding="UTF-8"?>' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  urlEntries.join('') +
  '</urlset>\n'

fs.writeFileSync(aliasPath, sitemapXml)

const written = fs.readFileSync(aliasPath, 'utf8')
if (!written.includes('<urlset') || written.includes('<sitemapindex')) {
  console.error('emit-sitemap-alias: public/sitemap.xml is not a urlset')
  process.exit(1)
}

console.log(
  `emit-sitemap-alias: wrote public/sitemap.xml urlset (${urlEntries.length} URLs from ${chunkFiles.join(', ')})`,
)
