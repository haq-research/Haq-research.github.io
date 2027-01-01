const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(process.argv[2])
const origin = 'http://127.0.0.1:4173'
const errors = new Set()
const ids = new Map()

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(10000)
    // Only exercise the build under test. Do not contact live comment or font services.
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (![origin, 'https://haq-research.github.io'].includes(url.origin)) return route.abort()
      const target = path.join(root, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '')
      if (!target.startsWith(root + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile())
        return route.fulfill({ status: 404, body: '' })
      return route.fulfill({ path: target })
    })
    page.on('pageerror', error => errors.add(page.url() + ': ' + error.message))
    const pages = fs.readdirSync(root, { recursive: true }).filter(file =>
      file.endsWith('.html') && !/http-equiv=["']?refresh/i.test(fs.readFileSync(path.join(root,file),'utf8')))
    for (const file of pages) {
      await page.goto(origin + '/' + file.replace(/index\.html$/, ''))
      const { links, id } = await page.evaluate(() => ({
        links: [...document.querySelectorAll('a[href],link[rel=stylesheet][href],img[src],script[src]')].map(el => el.href || el.src).filter(link => typeof link === "string"),
        id: document.querySelector('.giscus')?.dataset.term
      }))
      for (const link of links) {
        const url = new URL(link)
        if (![origin, 'https://haq-research.github.io'].includes(url.origin)) continue
        const target = path.join(root, decodeURIComponent(url.pathname))
        if (!fs.existsSync(target) || (fs.statSync(target).isDirectory() && !fs.existsSync(path.join(target,'index.html'))))
          errors.add(file + ': missing ' + url.pathname)
      }
      if (id) {
        if (ids.has(id)) errors.add('Duplicate discussion ID ' + id + ' on ' + file + ' and ' + ids.get(id))
        ids.set(id,file)
      }
      if (file !== 'index.html' && !file.startsWith('blogs/') && file !== 'posts/index.html') continue
      if (file.startsWith('blogs/')) {
        const result = await page.evaluate(() => {
          const label = document.querySelector('.post-single .post-meta')?.textContent
          const expected = label?.match(/\b(\d+)\s+min\b/)?.[1]
          const actual = document.querySelector('script[data-minutes]')?.dataset.minutes
          return { expected, actual }
        })
        if (result.expected && result.expected !== result.actual)
          errors.add(file + ': reading progress time differs from article metadata')
      }
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 850 })
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth ||
          [...document.querySelectorAll('.example-tables > div')].some(el => el.scrollWidth > el.clientWidth + 1))
        if (overflow) errors.add(file + ': horizontal overflow at ' + width)
      }
    }
    if (!ids.size) errors.add('No article discussions rendered')
    console.log('Checked', pages.length, 'pages and', ids.size, 'discussions')
  } finally { await browser.close() }
  if (errors.size) throw Error([...errors].join('\n'))
}
check().catch(error => { console.error(error); process.exitCode = 1 })
