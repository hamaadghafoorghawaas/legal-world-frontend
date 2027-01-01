import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { blogPosts, watchGuides } from '../src/website/articles.js'
import { getPageSeo, seoBaseUrl } from '../src/website/seo.js'

// Public addresses and the page key each one uses in src/website/seo.js.
const pages = {
  '/product': 'product', '/solutions': 'solutions', '/pricing': 'pricing', '/blog': 'blog', '/watch-guides': 'watchGuides',
  '/website/about': 'about', '/website/contact': 'contact', '/website/faq': 'faq', '/website/get-started': 'getStarted',
  '/website/privacy-policy': 'privacyPolicy', '/website/terms-of-services': 'termsOfServices', '/website/disclaimer': 'disclaimer',
  '/website/refund-policy': 'refundPolicy', '/website/cookies-policy': 'cookiesPolicy',
  ...Object.fromEntries(blogPosts.map(({ slug }) => [`/blog/${slug}`, 'blogArticle'])),
  ...Object.fromEntries(watchGuides.map(({ slug }) => [`/watch-guides/${slug}`, 'watchGuideDetail'])),
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function replaceOnce(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`page-tags: index.html has no match for ${pattern}`)
  return html.replace(pattern, (_, before, after) => `${before}${escape(value)}${after}`)
}

function withTags(html, { title, description }, url, type) {
  const values = [
    [/(<title>)[^<]*(<\/title>)/, title],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
    ...Object.entries({
      'name="description"': description, 'property="og:type"': type, 'property="og:title"': title, 'property="og:description"': description,
      'property="og:url"': url, 'name="twitter:title"': title, 'name="twitter:description"': description,
    }).map(([key, value]) => [new RegExp(`(<meta ${key} content=")[^"]*(")`), value]),
  ]
  return values.reduce((result, [pattern, value]) => replaceOnce(result, pattern, value), html)
}

/**
 * WhatsApp, Facebook and LinkedIn read the page's HTML without running its script, so
 * the build writes a copy of index.html per public page with that page's own tags:
 * dist/pricing.html, dist/blog/<slug>.html, ... The server has to look for them:
 *   try_files $uri $uri.html /index.html;
 */
export default function pageTags() {
  let outDir
  return {
    name: 'page-tags',
    apply: 'build',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir) },
    // Fetch the first picture of the home page together with the script instead of after it.
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const file = (name) => {
          const asset = Object.values(bundle).find((item) => item.type === 'asset' && item.names?.includes(name))
          if (!asset) throw new Error(`page-tags: ${name} is not in the build`)
          return `/${asset.fileName}`
        }
        const hero = Object.fromEntries(['light', 'dark'].map((theme) => [theme, [file(`hero-${theme}.webp`), file(`hero-mobile-${theme}.webp`)]]))
        const script = `if(location.pathname==='/')(function(h){var t='light';try{if(localStorage.getItem('legal-world-theme')==='dark')t='dark'}catch(e){}`
          + `var l=document.createElement('link');l.rel='preload';l.as='image';l.href=h[t][matchMedia('(max-width: 760px)').matches?1:0];document.head.appendChild(l)})(${JSON.stringify(hero)})`
        return { html, tags: [{ tag: 'script', children: script, injectTo: 'head-prepend' }] }
      },
    },
    async closeBundle() {
      const html = await readFile(path.join(outDir, 'index.html'), 'utf8')
      await Promise.all(Object.entries(pages).map(async ([address, page]) => {
        const file = path.join(outDir, `${address}.html`)
        await mkdir(path.dirname(file), { recursive: true })
        await writeFile(file, withTags(html, getPageSeo(page, address), `${seoBaseUrl}${address}`, page === 'blogArticle' ? 'article' : 'website'))
      }))
    },
  }
}
