(() => {
  const article = document.querySelector('.post-single .post-content')
  const link = document.getElementById('reading-progress')
  if (!article || !link) return

  // PaperMod handles #top navigation, including reduced motion and URL cleanup.
  document.getElementById('top-link')?.removeAttribute('accesskey')
  link.accessKey = 'g'
  document.documentElement.classList.add('has-reading-progress')
  const arc = link.querySelector('.reading-arc')
  const label = link.querySelector('.reading-percent')
  const details = link.querySelector('strong')
  const minutes = Number(document.currentScript.dataset.minutes)
  let pending = false
  let previous = -1

  function update() {
    pending = false
    const { top, height, bottom } = article.getBoundingClientRect()
    // Measure the distance from article start to the last viewport of text.
    const distance = height - window.innerHeight
    const ratio = distance > 0 ? Math.min(1, Math.max(0, -top / distance)) : Number(bottom <= window.innerHeight)
    const percent = ratio === 1 ? 100 : Math.floor(ratio * 100)
    link.hidden = percent < 5 || window.scrollY < 1
    if (percent === previous) return
    previous = percent
    const left = Math.ceil(minutes * (100 - percent) / 100)
    const remaining = percent === 100 ? 'Article complete' : left + ' min left'
    arc.style.strokeDashoffset = 100 - percent
    link.classList.toggle('complete', percent === 100)
    label.textContent = percent + '%'
    details.textContent = remaining
    link.setAttribute('aria-label', percent + '% read, ' + remaining + '. Back to top')
  }

  function schedule() {
    if (pending) return
    pending = true
    requestAnimationFrame(update)
  }
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  window.addEventListener('pageshow', schedule)
  new ResizeObserver(schedule).observe(article)
  update()
})()
