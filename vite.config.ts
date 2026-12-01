import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'

const DEFAULT_SITE_URL = 'https://hooksxknots.com'

function normalizeSiteUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim()
  if (!candidate) return DEFAULT_SITE_URL
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '')
    }
  } catch {
    // Fall back to default production domain when env value is invalid
  }
  return DEFAULT_SITE_URL
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderConfiguredSitemap(sourceXml: string, siteUrl: string): string {
  const safeOrigin = escapeXml(siteUrl)
  return sourceXml.replaceAll(DEFAULT_SITE_URL, safeOrigin)
}

/**
 * Applies VITE_SITE_URL (or SITE_URL) to sitemap.xml during dev and build
 * so deployments can configure their production domain without manual XML edits.
 */
function sitemapDomainPlugin(siteUrl: string): Plugin {
  const publicSitemapPath = path.resolve(import.meta.dirname, './public/sitemap.xml')
  let outDir = path.resolve(import.meta.dirname, './dist')

  return {
    name: 'hooks-knots-sitemap-domain',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use('/sitemap.xml', (_req, res, next) => {
        if (!fs.existsSync(publicSitemapPath)) {
          next()
          return
        }
        const xml = renderConfiguredSitemap(
          fs.readFileSync(publicSitemapPath, 'utf8'),
          siteUrl
        )
        res.setHeader('Content-Type', 'application/xml; charset=utf-8')
        res.end(xml)
      })
    },
    closeBundle() {
      const distSitemapPath = path.resolve(outDir, 'sitemap.xml')
      if (!fs.existsSync(distSitemapPath)) return
      const xml = renderConfiguredSitemap(
        fs.readFileSync(distSitemapPath, 'utf8'),
        siteUrl
      )
      fs.writeFileSync(distSitemapPath, xml, 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL || env.SITE_URL)

  const sharedProxy = {
    '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true },
    '/uploads': { target: 'http://127.0.0.1:5000', changeOrigin: true },
  }

  return {
    plugins: [react(), tailwindcss(), sitemapDomainPlugin(siteUrl)],
    server: {
      allowedHosts: true,
      proxy: sharedProxy,
    },
    preview: {
      allowedHosts: true,
      proxy: sharedProxy,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
