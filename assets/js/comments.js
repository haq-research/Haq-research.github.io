(() => {
  const container = document.querySelector('#discussion .giscus')
  const { repo, repoId, category, categoryId, term } = container.dataset
  const theme = () => {
    const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    return container.dataset[mode] || mode
  }
  const script = document.createElement('script')
  script.src = 'https://giscus.app/client.js'
  script.async = true
  script.crossOrigin = 'anonymous'
  Object.assign(script.dataset, {
    repo, repoId, category, categoryId, term,
    mapping: 'specific', strict: '1', reactionsEnabled: '1',
    emitMetadata: '0', inputPosition: 'top', lang: 'en',
    loading: 'lazy', theme: theme()
  })
  script.onerror = () => {
    container.textContent = 'Comments could not load. Use the GitHub Discussions link above.'
  }
  function syncTheme() {
    if (script.dataset.theme === theme()) return
    script.dataset.theme = theme()
    container.querySelector('iframe')?.contentWindow?.postMessage(
      { giscus: { setConfig: { theme: theme() } } }, 'https://giscus.app'
    )
  }
  new MutationObserver(syncTheme).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-theme']
  })
  container.append(script)
})()
