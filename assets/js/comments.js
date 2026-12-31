(() => {
  const root = document.querySelector('#discussion')
  const find = selector => root.querySelector(selector)
  const url = root.dataset.api + '/api/comments/' + root.dataset.post
  const form = find('form'), fields = form.elements
  const status = find('[role=status]'), sort = find('select'), retry = find('.retry')
  const target = find('.reply-target'), submit = find('[type=submit]')
  let comments = [], parent = null, widget, token, pendingId
  function element(tag, text, style) {
    const node = document.createElement(tag)
    node.textContent = text
    if (style) node.className = style
    return node
  }
  function replyTo(comment) {
    parent = comment?.id ?? null
    target.hidden = !parent
    target.querySelector('span').textContent = parent ? 'Replying to ' + comment.author : ''
    submit.textContent = parent ? 'Post reply' : 'Post comment'
    pendingId = null
  }
  target.querySelector('button').onclick = () => replyTo(null)
  form.oninput = () => {
    pendingId = null
    find('.counter').textContent = fields.message.value.length + ' / 2000'
  }
  function render() {
    const list = find('.threads')
    list.replaceChildren()
    find('.sorting').hidden = !comments.length
    find('h3').textContent = 'Comments (' + comments.length + ')'
    if (!comments.length) list.append(element('p','Be the first to comment.'))
    const threads = new Map()
    const ordered = [...comments].sort((a,b) => Date.parse(a.created_at)-Date.parse(b.created_at))
    for (const c of ordered) {
      if (!c.parent_id) threads.set(c.id, [])
    }
    for (const c of ordered) threads.get(c.parent_id)?.push(c)
    if (sort.value === '-1') ordered.reverse()
    function entry(c, style) {
      const box = element('div','',style)
      const line = element('div','','byline')
      const initials = c.author.split(/\s+/).slice(0,2).map(s => [...s][0]).join('').toUpperCase()
      const avatar = element('span',initials,'avatar')
      avatar.setAttribute('aria-hidden','true')
      line.append(avatar,element('strong',c.author))
      if (c.is_author) line.append(element('span','Author','badge'))
      const date = new Date(c.created_at)
      const time = element('time',date.toLocaleDateString(undefined,{dateStyle:'medium'}))
      time.dateTime = c.created_at
      time.title = date.toLocaleString()
      line.append(time)
      box.append(line,element('p',c.message))
      return box
    }
    for (const c of ordered.filter(c => !c.parent_id)) {
      const box = entry(c,'thread')
      const reply = element('button','Reply')
      reply.onclick = () => {
        if (submit.disabled) return
        replyTo(c)
        form.scrollIntoView({block:'center'})
        fields.message.focus({preventScroll:true})
      }
      box.append(reply)
      for (const child of threads.get(c.id)) box.append(entry(child,'response'))
      list.append(box)
    }
  }
  sort.onchange = render
  async function load() {
    retry.hidden = true
    status.textContent = 'Loading comments…'
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(15000)})
      if (!response.ok) throw Error()
      comments = (await response.json()).comments
      render()
      status.textContent = ''
      form.hidden = false
    } catch {
      status.textContent = 'Could not load comments.'
      retry.hidden = false
    }
  }
  retry.onclick = load
  form.addEventListener('focusin', function challenge() {
    if (widget !== undefined) return
    widget = 'loading'
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onerror = () => {
      widget = undefined
      status.textContent = 'Verification could not load. Check your connection and focus the form again.'
    }
    script.onload = () => {
      widget = turnstile.render(find('.challenge'), {
        sitekey: root.dataset.key, size:'flexible',
        callback: value => { token = value; if (status.textContent === 'Please complete verification first.') status.textContent = '' },
        'expired-callback': () => { token = null },
        'error-callback': () => { token = null; status.textContent = 'Verification failed. Please retry.' }
      })
    }
    document.head.append(script)
  })
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    const author = fields.displayName.value.trim(), message = fields.message.value.trim()
    if (!author || !message) return void (status.textContent = 'Enter your name and a comment.')
    if (!token) return void (status.textContent = 'Please complete verification first.')
    pendingId ??= crypto.randomUUID()
    for (const field of fields) field.disabled = true
    status.textContent = 'Posting…'
    try {
      const response = await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({author,message,parent_id:parent,token,id:pendingId}),signal:AbortSignal.timeout(25000)})
      const result = await response.json()
      if (!response.ok) {
        status.textContent = result.error || 'Could not post. Please try again.'
        return
      }
      comments = result.comments
      fields.message.value = ''
      replyTo(null)
      form.oninput()
      render()
      status.textContent = 'Your comment is published.'
    } catch {
      status.textContent = 'Publication could not be confirmed. Retry with the same text.'
    } finally {
      for (const field of fields) field.disabled = false
      token = null
      turnstile.reset(widget)
    }
  }
  load()
})()
