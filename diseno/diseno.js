// Prototipo de la propuesta de diseño. Datos de ejemplo; no usa la base de datos de la app.
;(() => {
  'use strict'

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const EASE = 'cubic-bezier(0.2, 0.75, 0, 1)'
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  // ---------- Vocabulario (igual que src/domain) ----------
  const CATEGORIES = [
    ['tshirt', 'Camiseta', 'Camisetas'],
    ['shirt', 'Camisa', 'Camisas'],
    ['sweater', 'Jersey', 'Jerséis'],
    ['jacket', 'Chaqueta', 'Chaquetas'],
    ['coat', 'Abrigo', 'Abrigos'],
    ['trousers', 'Pantalones', 'Pantalones'],
    ['shoes', 'Zapatos', 'Zapatos'],
  ]
  const CAT = Object.fromEntries(CATEGORIES.map(([id, one]) => [id, one]))
  const COLORS = {
    black: ['Negro', '#111111'],
    white: ['Blanco', '#f4f4f2'],
    grey: ['Gris', '#8c8c8c'],
    beige: ['Beige', '#d8c4a0'],
    brown: ['Marrón', '#6b4528'],
    red: ['Rojo', '#b3261e'],
    orange: ['Naranja', '#e07a1f'],
    yellow: ['Amarillo', '#e8c92f'],
    green: ['Verde', '#3f7d44'],
    blue: ['Azul', '#2f62b5'],
    navy: ['Marino', '#1c2b4d'],
    purple: ['Morado', '#6b3fa0'],
    pink: ['Rosa', '#e58fb2'],
  }
  const OCCASIONS = { casual: 'Casual', dinner: 'Cena', business: 'Business' }
  const SEASONS = { spring: 'Primavera', summer: 'Verano', autumn: 'Otoño', winter: 'Invierno' }
  const SLOTS = [
    ['coat', 'Abrigo', ['coat']],
    ['jacket', 'Chaqueta', ['jacket', 'sweater']],
    ['top', 'Parte de arriba', ['tshirt', 'shirt', 'sweater']],
    ['bottom', 'Pantalón', ['trousers']],
    ['shoes', 'Zapatos', ['shoes']],
  ]
  const SLOT_LABEL = Object.fromEntries(SLOTS.map(([id, l]) => [id, l]))

  // ---------- Prendas: recortes reales de refs/fotos-prueba; colores detectados por la app; resto de ejemplo ----------
  const ALL = [
    { id: 'camiseta-verde', category: 'tshirt', colors: ['green', 'black'], occasions: ['casual'], seasons: ['spring', 'summer'] },
    { id: 'lakers', category: 'tshirt', colors: ['yellow', 'orange'], occasions: ['casual'], seasons: ['summer'] },
    { id: 'jersey', category: 'sweater', colors: ['blue'], occasions: ['casual', 'dinner', 'business'], seasons: ['autumn', 'winter'] },
    { id: 'chaqueta', category: 'jacket', colors: ['black', 'grey', 'navy'], occasions: ['casual'], seasons: ['autumn', 'winter'] },
    { id: 'north-face', category: 'jacket', colors: ['black', 'grey', 'navy'], occasions: ['casual'], seasons: ['winter'] },
    { id: 'vaqueros', category: 'trousers', colors: ['grey', 'beige', 'navy'], occasions: ['casual', 'dinner'], seasons: [] },
    { id: 'pantalones-beige', category: 'trousers', colors: ['grey'], occasions: ['casual', 'business', 'dinner'], seasons: [] },
    { id: 'pantalon-lentejuelas', category: 'trousers', colors: ['navy', 'black', 'grey'], occasions: ['dinner'], seasons: ['winter'] },
    { id: 'pantalon-infantil', category: 'trousers', colors: ['brown'], occasions: ['casual'], seasons: ['autumn', 'winter'] },
    { id: 'botas', category: 'shoes', colors: ['brown'], occasions: ['casual'], seasons: ['autumn', 'winter'] },
    { id: 'mocasines-pelo', category: 'shoes', colors: ['black', 'grey'], occasions: ['casual', 'dinner', 'business'], seasons: ['autumn', 'winter'] },
    { id: 'gabardina', category: 'coat', colors: ['beige'], occasions: ['business', 'casual'], seasons: ['autumn', 'spring'], photo: '../refs/fotos-prueba/gabardina.jpg' },
  ]
  const byId = new Map(ALL.map((g) => [g.id, g]))
  const src = (id) => `prendas/${id}.webp`
  // La gabardina entra con la demostración de "Procesando"
  const PENDING = 'gabardina'

  const state = {
    route: 'armario',
    wardrobe: ALL.filter((g) => g.id !== PENDING).map((g) => g.id).reverse(),
    category: null,
    colors: [],
    occasions: [],
    cols: 3,
    processing: null,
    mode: 'suggest',
    bOccasion: null, // filtros de Sugerencias
    bSeason: null,
    buildOccasion: null, // categoría del outfit que se está montando
    buildSeason: null, // etiqueta de temporada del outfit que se está montando
    bf: { occasions: [], season: null, colors: [] }, // filtro de prendas en Crea el tuyo
    bfOpen: false,
    picked: {},
    suggestions: [
      { ids: ['camiseta-verde', 'vaqueros', 'botas'], reason: 'Neutros con un toque de verde' },
      { ids: ['jersey', 'pantalon-infantil', 'botas', 'north-face'], reason: 'Neutros con un toque de azul' },
      { ids: ['lakers', 'vaqueros', 'mocasines-pelo'], reason: 'Neutros con un toque de amarillo' },
      { ids: ['camiseta-verde', 'pantalones-beige', 'mocasines-pelo', 'chaqueta'], reason: 'Neutros con un toque de verde' },
      { ids: ['jersey', 'pantalones-beige', 'mocasines-pelo'], reason: 'Neutros con un toque de azul' },
      { ids: ['camiseta-verde', 'pantalon-infantil', 'botas'], reason: 'Verde y marrón, colores que se llevan bien' },
      { ids: ['lakers', 'pantalones-beige', 'botas', 'chaqueta'], reason: 'Neutros con un toque de amarillo' },
    ],
    saved: [
      { id: 's1', name: 'Oficina', occasion: 'business', season: 'autumn', date: '20 dic', ids: ['jersey', 'pantalones-beige', 'mocasines-pelo'] },
      { id: 's2', name: 'Cena del viernes', occasion: 'dinner', season: 'winter', date: '19 dic', ids: ['chaqueta', 'camiseta-verde', 'pantalon-lentejuelas', 'mocasines-pelo'] },
      { id: 's3', name: '', occasion: 'casual', date: '18 dic', ids: ['lakers', 'pantalon-infantil', 'botas'] },
    ],
  }

  const phone = $('#phone')

  // ================= Navegación =================
  const ROUTES = ['armario', 'outfit', 'guardados']
  function go(route, { first = false } = {}) {
    if (!ROUTES.includes(route)) route = 'armario'
    const prev = state.route
    state.route = route
    phone.dataset.route = route
    $('#tabs').style.setProperty('--i', ROUTES.indexOf(route))
    $$('#tabs a').forEach((a) => (a.dataset.route === route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
    for (const r of ROUTES) {
      const s = $(`#screen-${r}`)
      s.hidden = r !== route
      if (r === route && (prev !== route || first)) {
        s.classList.remove('is-entering')
        void s.offsetWidth
        if (!first) s.classList.add('is-entering')
        onScroll(s)
      }
    }
    if (route === 'outfit') requestAnimationFrame(() => updateCarousel())
    if (route === 'armario') requestAnimationFrame(placeIndexLine)
  }
  window.addEventListener('hashchange', () => go(location.hash.slice(1)))

  // La barra de arriba marca su borde en cuanto hay contenido debajo
  function onScroll(screen) {
    phone.toggleAttribute('data-scrolled', screen.scrollTop > 4)
  }
  $$('.screen').forEach((s) => s.addEventListener('scroll', () => onScroll(s), { passive: true }))

  // ================= Armario =================
  const visible = () =>
    state.wardrobe
      .map((id) => byId.get(id))
      .filter((g) => (!state.category || g.category === state.category) && state.colors.every((c) => g.colors.includes(c)) && state.occasions.every((o) => g.occasions.includes(o)))

  function renderIndex() {
    const counts = {}
    for (const id of state.wardrobe) counts[byId.get(id).category] = (counts[byId.get(id).category] || 0) + 1
    const items = [[null, 'Todo', state.wardrobe.length], ...CATEGORIES.filter(([id]) => counts[id]).map(([id, , many]) => [id, many, counts[id]])]
    const line = $('#index-line')
    $('#index').innerHTML = items
      .map(([id, label, n]) => `<button type="button" data-cat="${id ?? ''}" aria-pressed="${state.category === id}">${label}<sup>${n}</sup></button>`)
      .join('')
    $('#index').prepend(line)
    placeIndexLine()
  }
  function placeIndexLine() {
    const b = $('#index button[aria-pressed="true"]')
    if (!b) return
    const line = $('#index-line')
    line.style.width = `${b.offsetWidth}px`
    line.style.transform = `translateX(${b.offsetLeft}px)`
  }

  function renderFilterRows() {
    $('#occasion-row').innerHTML = Object.entries(OCCASIONS)
      .map(([id, l]) => `<button type="button" class="label" data-occ="${id}" aria-pressed="${state.occasions.includes(id)}">${l}</button>`)
      .join('')
    $('#color-row').innerHTML = Object.entries(COLORS)
      .map(
        ([id, [l, hex]]) =>
          `<button type="button" class="label" data-color="${id}" aria-pressed="${state.colors.includes(id)}" ${state.colors.length >= 3 && !state.colors.includes(id) ? 'disabled style="opacity:.3"' : ''}><span class="swatch" style="background:${hex}"></span>${l}</button>`,
      )
      .join('')
    const n = state.colors.length + state.occasions.length
    $('#filter-toggle').textContent = n ? `Filtrar (${n})` : 'Filtrar'
  }

  function cellHTML(g, k) {
    return `<li data-id="${g.id}" style="--k:${k}"><button type="button" class="cell" data-open="${g.id}" aria-label="${CAT[g.category]}"><img src="${src(g.id)}" alt="" decoding="async" /></button></li>`
  }

  /** Pinta la rejilla. Con `flip`, las prendas que siguen se deslizan desde su sitio anterior. */
  function renderGrid({ flip = false } = {}) {
    const grid = $('#grid')
    const before = new Map()
    const had = new Set($$('li[data-id]', grid).map((li) => li.dataset.id))
    if (flip && !reduced) $$('li[data-id]', grid).forEach((li) => before.set(li.dataset.id, li.getBoundingClientRect()))
    grid.style.setProperty('--cols', state.cols)
    const items = visible()
    let html = `<li data-id="__add" style="--k:0"><button type="button" class="cell cell--add" id="add"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M14 2v24M2 14h24"/></svg><span class="label">Añadir</span></button></li>`
    if (state.processing) {
      const g = byId.get(state.processing.id)
      const done = state.processing.done
      html += `<li data-id="__proc" style="--k:1"><div class="cell ${done ? 'cell--done' : 'cell--processing'}" role="status" aria-label="${done ? 'Prenda lista' : 'Procesando'}"><img src="${done ? src(g.id) : g.photo}" alt="" />${done ? '' : '<span class="cell__tag label">Procesando</span>'}</div></li>`
    }
    html += items.map((g, i) => cellHTML(g, i + 2)).join('')
    if (!items.length) html += `<li class="empty">Ninguna prenda coincide con los filtros.</li>`
    grid.innerHTML = html
    $('#garment-count').textContent = state.wardrobe.length
    $('#clear-filters').hidden = !(state.category || state.colors.length || state.occasions.length)
    // Solo entran con animación las celdas nuevas
    $$('li[data-id]', grid).forEach((li) => had.has(li.dataset.id) && li.dataset.id !== '__proc' && (li.style.animation = 'none'))

    if (before.size) {
      $$('li[data-id]', grid).forEach((li) => {
        const old = before.get(li.dataset.id)
        if (!old) return
        li.style.animation = 'none'
        const now = li.getBoundingClientRect()
        const dx = old.left - now.left
        const dy = old.top - now.top
        const sx = old.width / now.width
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) return
        li.style.transformOrigin = 'top left'
        li.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx})` }, { transform: 'none' }], { duration: 560, easing: EASE })
      })
    }
  }

  $('#index').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]')
    if (!b) return
    state.category = b.dataset.cat || null
    $$('#index button').forEach((x) => x.setAttribute('aria-pressed', x === b))
    placeIndexLine()
    b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
    renderGrid({ flip: true })
  })
  $('#clear-filters').addEventListener('click', () => {
    state.category = null
    state.colors = []
    state.occasions = []
    renderIndex()
    renderFilterRows()
    renderGrid({ flip: true })
    $('#index').scrollTo({ left: 0, behavior: reduced ? 'auto' : 'smooth' })
    $('#filter-toggle').focus({ preventScroll: true })
  })
  $('#filter-toggle').addEventListener('click', (e) => {
    const open = e.currentTarget.getAttribute('aria-expanded') !== 'true'
    e.currentTarget.setAttribute('aria-expanded', open)
    $('#filter-panel').hidden = !open
  })
  $('#filter-panel').addEventListener('click', (e) => {
    const c = e.target.closest('button[data-color]')
    const o = e.target.closest('button[data-occ]')
    if (c && !c.disabled) {
      const id = c.dataset.color
      state.colors = state.colors.includes(id) ? state.colors.filter((x) => x !== id) : [...state.colors, id].slice(0, 3)
    } else if (o) {
      const id = o.dataset.occ
      state.occasions = state.occasions.includes(id) ? state.occasions.filter((x) => x !== id) : [...state.occasions, id]
    } else return
    renderFilterRows()
    renderGrid({ flip: true })
  })
  $('.density').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cols]')
    if (!b) return
    state.cols = Number(b.dataset.cols)
    $$('.density button').forEach((x) => x.setAttribute('aria-pressed', x === b))
    renderGrid({ flip: true })
  })

  // ---------- Ficha de prenda (transición compartida con la celda) ----------
  let returnFocus = null
  function withTransition(fn) {
    if (!document.startViewTransition || reduced) return fn()
    document.startViewTransition(fn)
  }
  function openDetail(id, fromImg) {
    const g = byId.get(id)
    returnFocus = document.activeElement
    const layer = $('#detail')
    if (fromImg) fromImg.style.viewTransitionName = 'garment'
    withTransition(() => {
      if (fromImg) fromImg.style.viewTransitionName = ''
      layer.innerHTML = `
        <div class="layer__bar"><button type="button" class="label back" data-close-layer>‹ Armario</button></div>
        <div class="detail__photo"><img src="${src(g.id)}" alt="${CAT[g.category]}" style="view-transition-name: garment" /></div>
        <div class="detail__body">
          <h2 class="detail__name">${CAT[g.category]}</h2>
          <dl class="facts">
            <div><dt class="label">Color</dt><dd>${g.colors.map((c) => `<span class="chip label"><span class="swatch" style="background:${COLORS[c][1]}"></span>${COLORS[c][0]}</span>`).join('')}</dd></div>
            <div><dt class="label">Categoría</dt><dd>${g.occasions.map((o) => `<span class="chip label">${OCCASIONS[o]}</span>`).join('') || '<span class="mute">Sin categoría</span>'}</dd></div>
            <div><dt class="label">Temporada</dt><dd>${g.seasons.map((s) => `<span class="chip label">${SEASONS[s]}</span>`).join('') || '<span class="mute">Todo el año</span>'}</dd></div>
          </dl>
          <div class="detail__actions"><button type="button" class="btn label">Editar</button><button type="button" class="btn label">Borrar</button></div>
        </div>`
      layer.hidden = false
      layer.scrollTop = 0
    })
    setTimeout(() => $('[data-close-layer]', layer)?.focus({ preventScroll: true }), 30)
  }
  function closeLayer(layer) {
    const garment = layer.id === 'detail'
    const name = garment ? 'garment' : 'outfit'
    const source = $(`[style*="view-transition-name"]`, layer)
    const target = garment ? $(`#grid li[data-id="${layer.dataset.id}"] img`) : $(`[data-outfit="${layer.dataset.id}"] .board`)
    withTransition(() => {
      if (source) source.style.viewTransitionName = ''
      if (target) target.style.viewTransitionName = name
      layer.hidden = true
    })
    setTimeout(() => {
      if (target) target.style.viewTransitionName = ''
      returnFocus?.focus({ preventScroll: true })
    }, 520)
  }
  $('#grid').addEventListener('click', (e) => {
    const cell = e.target.closest('[data-open]')
    if (cell) {
      $('#detail').dataset.id = cell.dataset.open
      openDetail(cell.dataset.open, $('img', cell))
    }
    if (e.target.closest('#add')) openAddSheet()
  })
  phone.addEventListener('click', (e) => {
    const b = e.target.closest('[data-close-layer]')
    if (b) closeLayer(b.closest('.layer'))
  })

  // ---------- Alta: hoja, pregunta de alisar y "Procesando" ----------
  function openSheet(html) {
    returnFocus = returnFocus || document.activeElement
    $('#sheet-body').innerHTML = html
    $('#sheet').hidden = false
    $('#sheet-body button')?.focus({ preventScroll: true })
  }
  function closeSheet() {
    $('#sheet').hidden = true
    returnFocus?.focus({ preventScroll: true })
    returnFocus = null
  }
  function openAddSheet() {
    returnFocus = document.activeElement
    openSheet(`
      <p class="label sheet__title" id="sheet-title">Añadir prenda</p>
      <button type="button" class="btn btn--block label" data-pick="camera">Hacer foto</button>
      <button type="button" class="btn btn--block label" data-pick="gallery">Elegir de la galería</button>`)
  }
  $('#sheet').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeSheet()
    const pick = e.target.closest('[data-pick]')
    if (pick) {
      openSheet(`
        <p class="label sheet__title" id="sheet-title">¿Alisar la prenda?</p>
        <button type="button" class="btn btn--solid btn--block label" data-smooth="no">Solo quitar fondo</button>
        <button type="button" class="btn btn--block label" data-smooth="yes">Alisar y quitar fondo</button>`)
      return
    }
    if (e.target.closest('[data-smooth]')) {
      closeSheet()
      startProcessing()
    }
  })
  function startProcessing() {
    if (state.processing || state.wardrobe.includes(PENDING)) {
      toast('En la propuesta solo hay una foto de ejemplo para esta demostración.')
      return
    }
    state.category = null
    state.colors = []
    state.occasions = []
    renderIndex()
    renderFilterRows()
    state.processing = { id: PENDING, done: false }
    renderGrid({ flip: true })
    setTimeout(() => {
      state.processing.done = true
      renderGrid()
      setTimeout(() => {
        state.processing = null
        state.wardrobe.unshift(PENDING)
        renderIndex()
        renderGrid()
        bumpNumber($('#garment-count'))
        toast('Gabardina añadida al armario')
      }, 1300)
    }, reduced ? 600 : 3200)
  }

  // ================= Construye tu outfit =================
  function slotOf(g, taken) {
    if (g.category === 'sweater') return taken.has('top') ? 'jacket' : 'top'
    return SLOTS.find(([, , cats]) => cats.includes(g.category))[0]
  }
  function assign(ids) {
    const m = new Map()
    const gs = ids.map((id) => byId.get(id))
    // primero lo que solo tiene un hueco posible
    for (const g of gs.filter((g) => g.category !== 'sweater')) m.set(slotOf(g, m), g)
    for (const g of gs.filter((g) => g.category === 'sweater')) m.set(slotOf(g, new Set(m.keys())), g)
    return m
  }

  /** Flat lay: mismas composiciones que OutfitBoard. `full` muestra siempre los cinco huecos. */
  function boardHTML(ids, { full = false, arriving = false } = {}) {
    const m = ids instanceof Map ? ids : assign(ids)
    const outers = ['coat', 'jacket'].filter((s) => m.has(s))
    const variant = full || outers.length === 2 ? 'full' : outers.length ? 'outer' : 'plain'
    const shown = SLOTS.map(([id]) => id).filter((s) => full || m.has(s))
    const alt = [...m.values()].map((g) => CAT[g.category]).join(', ') || 'Outfit vacío'
    return `<div class="board board--${variant}${arriving ? ' is-arriving' : ''}" role="img" aria-label="${esc(alt)}">${shown
      .map((s) => {
        const g = m.get(s)
        const area = variant === 'outer' && (s === 'coat' || s === 'jacket') ? 'outer' : s
        return `<div class="board__cell" data-slot="${s}" style="grid-area:${area}">${g ? `<img src="${src(g.id)}" alt="" />` : `<span class="board__empty label">${SLOT_LABEL[s]}</span>`}</div>`
      })
      .join('')}</div>`
  }

  function renderBuilderFilters() {
    const row = (map, sel, key) =>
      Object.entries(map)
        .map(([id, l]) => `<button type="button" class="label" data-${key}="${id}" aria-pressed="${sel === id}">${l}</button>`)
        .join('')
    $('#b-occasion-row').innerHTML = row(OCCASIONS, state.bOccasion, 'bocc')
    $('#b-season-row').innerHTML = row(SEASONS, state.bSeason, 'bseason')
    $('#builder-clear').hidden = !(state.bOccasion || state.bSeason)
    $('#builder-chips').innerHTML = [state.bOccasion && OCCASIONS[state.bOccasion], state.bSeason && SEASONS[state.bSeason]]
      .filter(Boolean)
      .map((t) => `<span class="chip label">${t}</span>`)
      .join('')
  }
  $('#builder-clear').addEventListener('click', () => {
    state.bOccasion = null
    state.bSeason = null
    renderBuilderFilters()
    renderCarousel()
    $('#builder-filter-toggle').focus({ preventScroll: true })
  })
  $('#builder-filter-toggle').addEventListener('click', (e) => {
    const open = e.currentTarget.getAttribute('aria-expanded') !== 'true'
    e.currentTarget.setAttribute('aria-expanded', open)
    $('#builder-filters').hidden = !open
  })
  $('#builder-filters').addEventListener('click', (e) => {
    const o = e.target.closest('[data-bocc]')
    const s = e.target.closest('[data-bseason]')
    if (o) state.bOccasion = state.bOccasion === o.dataset.bocc ? null : o.dataset.bocc
    else if (s) state.bSeason = state.bSeason === s.dataset.bseason ? null : s.dataset.bseason
    else return
    renderBuilderFilters()
    renderCarousel()
  })

  // ---------- Modo ----------
  $('#mode').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]')
    if (!b || b.dataset.mode === state.mode) return
    state.mode = b.dataset.mode
    $('#mode').style.setProperty('--i', state.mode === 'suggest' ? 0 : 1)
    $$('#mode button').forEach((x) => x.setAttribute('aria-pressed', x === b))
    $('#suggest-view').hidden = state.mode !== 'suggest'
    $('#build-view').hidden = state.mode !== 'build'
    const view = state.mode === 'suggest' ? $('#suggest-view') : $('#build-view')
    view.classList.remove('is-entering')
    void view.offsetWidth
    view.classList.add('screen-swap')
    if (!reduced) view.animate([{ opacity: 0, transform: 'translateX(' + (state.mode === 'build' ? 24 : -24) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE })
    if (state.mode === 'build') renderBuild()
    else updateCarousel()
  })

  // ---------- Sugerencias ----------
  /** Una sugerencia pasa el filtro si todas sus prendas valen para esa categoría y temporada. */
  const fitsSuggestion = (s) =>
    s.ids.every((id) => {
      const g = byId.get(id)
      return (!state.bOccasion || g.occasions.includes(state.bOccasion)) && (!state.bSeason || !g.seasons.length || g.seasons.includes(state.bSeason))
    })
  function renderCarousel() {
    const list = $('#carousel')
    const shown = state.suggestions.filter(fitsSuggestion)
    if (!shown.length) {
      list.innerHTML = `<li class="empty" style="flex:1">${state.suggestions.length ? 'Ninguna sugerencia con estos filtros.' : 'No quedan combinaciones nuevas con estas prendas.'}</li>`
      updateCarousel()
      return
    }
    list.scrollLeft = 0
    list.innerHTML = shown
      .map(
        (s, i) => `<li class="slide" data-i="${state.suggestions.indexOf(s)}" aria-label="Sugerencia ${i + 1} de ${shown.length}">
          ${boardHTML(s.ids)}
          <div class="slide__actions">
            <button type="button" class="btn label" data-act="discard">Descartar</button>
            <button type="button" class="btn btn--solid label" data-act="save">Guardar</button>
          </div>
        </li>`,
      )
      .join('')
    updateCarousel()
  }
  let raf = 0
  function updateCarousel() {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      const list = $('#carousel')
      const slides = $$('.slide:not(.is-gone)', list)
      const n = slides.length
      if (!n) {
        $('#progress-fill').style.setProperty('--f', 0)
        $('#progress-text').textContent = ''
        return
      }
      const pad = parseFloat(getComputedStyle(list).paddingLeft)
      const w = slides[0].offsetWidth + 12
      let current = 0
      let best = Infinity
      slides.forEach((s, i) => {
        const d = Math.max(-1, Math.min(1, (s.offsetLeft - pad - list.scrollLeft) / w))
        if (Math.abs(d) < best) (best = Math.abs(d)), (current = i)
        if (!reduced) {
          s.style.setProperty('--d', d.toFixed(3))
          s.style.setProperty('--ad', Math.abs(d).toFixed(3))
        }
      })
      $('#progress-fill').style.setProperty('--f', ((current + 1) / n).toFixed(3))
      $('#progress-text').textContent = `${current + 1} / ${n}`
    })
  }
  $('#carousel').addEventListener('scroll', updateCarousel, { passive: true })

  $('#carousel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (!b) return
    const slide = b.closest('.slide')
    const s = state.suggestions[Number(slide.dataset.i)]
    $$('button', slide).forEach((x) => (x.disabled = true))
    if (b.dataset.act === 'save') {
      const outfit = { id: `n${Date.now()}`, name: '', occasion: state.bOccasion, season: state.bSeason, date: 'Hoy', ids: s.ids, fresh: true }
      flyTo($('.board', slide), $('#tabs a[data-route="guardados"]'), () => {
        state.saved.unshift(outfit)
        renderSaved()
        bumpNumber($('#tab-count'))
        toast('Outfit guardado', { label: 'Ver', action: () => (location.hash = 'guardados') })
      })
      $('.board', slide).style.visibility = 'hidden'
      collapse(slide, s)
    } else {
      slide.classList.add('is-discarding')
      setTimeout(() => collapse(slide, s), reduced ? 0 : 260)
    }
  })
  function collapse(slide, s) {
    slide.classList.add('is-gone')
    setTimeout(
      () => {
        state.suggestions = state.suggestions.filter((x) => x !== s)
        renderCarousel()
        $('#carousel .slide .btn--solid')?.focus({ preventScroll: true })
      },
      reduced ? 0 : 420,
    )
    setTimeout(updateCarousel, 50)
  }

  /** Copia del elemento que viaja hasta el destino, encogiéndose. */
  function flyTo(el, target, done) {
    if (reduced) return done()
    const a = el.getBoundingClientRect()
    const b = target.getBoundingClientRect()
    const fly = el.cloneNode(true)
    fly.classList.add('flyer')
    fly.classList.remove('is-arriving')
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: 0 })
    document.body.append(fly)
    const scale = Math.min(b.height / a.height, 0.12)
    const tx = b.left + b.width / 2 - a.left - (a.width * scale) / 2
    const ty = b.top + b.height / 2 - a.top - (a.height * scale) / 2
    const anim = fly.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${tx * 0.35}px, ${ty * 0.15 - 30}px) scale(0.6)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${tx}px, ${ty}px) scale(${scale})`, opacity: 0.4 },
      ],
      { duration: 820, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
    )
    anim.onfinish = () => {
      fly.remove()
      done()
    }
  }
  function bumpNumber(el) {
    el.classList.remove('is-bumping')
    void el.offsetWidth
    el.classList.add('is-bumping')
  }

  // ---------- Crea el tuyo ----------
  const PICK_ORDER = ['top', 'bottom', 'shoes', 'jacket', 'coat']
  /** Filtro de prendas de Crea el tuyo. */
  const fitsBuild = (g) =>
    state.bf.occasions.every((o) => g.occasions.includes(o)) &&
    (!state.bf.season || !g.seasons.length || g.seasons.includes(state.bf.season)) &&
    state.bf.colors.every((c) => g.colors.includes(c))
  const bfCount = () => state.bf.occasions.length + (state.bf.season ? 1 : 0) + state.bf.colors.length

  function renderBuild() {
    const box = $('#build')
    const m = new Map(Object.entries(state.picked).map(([s, id]) => [s, byId.get(id)]))
    box.innerHTML = `
      <div class="build__preview">
        ${boardHTML(m, { full: true })}
        <div class="build__side">
          <fieldset class="tagbox">
            <legend class="visually-hidden">Categoría</legend>
            <div class="tagbox__row tagbox__row--3">${Object.entries(OCCASIONS)
              .map(([id, l]) => `<button type="button" class="label" data-occasion="${id}" aria-pressed="${state.buildOccasion === id}">${l}</button>`)
              .join('')}</div>
          </fieldset>
          <fieldset class="tagbox">
            <legend class="visually-hidden">Temporada</legend>
            <div class="tagbox__row tagbox__row--2">${Object.entries(SEASONS)
              .map(([id, l]) => `<button type="button" class="label" data-season="${id}" aria-pressed="${state.buildSeason === id}">${l}</button>`)
              .join('')}</div>
          </fieldset>
          <button type="button" class="btn btn--solid btn--block label" data-save-build ${m.size < 2 ? 'disabled' : ''}>Guardar outfit</button>
        </div>
      </div>
      <div class="build__filters">
        <div class="tools">
          <span class="tools__left">
            <button type="button" class="label" data-bf-toggle aria-expanded="${state.bfOpen}" aria-controls="bf-panel">Filtrar${bfCount() ? ` (${bfCount()})` : ''}</button>
            <button type="button" class="label clear" data-bf-clear ${bfCount() ? '' : 'hidden'}>Limpiar</button>
          </span>
        </div>
        <div id="bf-panel" ${state.bfOpen ? '' : 'hidden'}>
          <div class="color-row" role="group" aria-label="Categoría">${Object.entries(OCCASIONS)
            .map(([id, l]) => `<button type="button" class="label" data-bf-occ="${id}" aria-pressed="${state.bf.occasions.includes(id)}">${l}</button>`)
            .join('')}</div>
          <div class="color-row" role="group" aria-label="Temporada">${Object.entries(SEASONS)
            .map(([id, l]) => `<button type="button" class="label" data-bf-season="${id}" aria-pressed="${state.bf.season === id}">${l}</button>`)
            .join('')}</div>
          <div class="color-row" role="group" aria-label="Color">${Object.entries(COLORS)
            .map(([id, [l, hex]]) => {
              const off = state.bf.colors.length >= 3 && !state.bf.colors.includes(id)
              return `<button type="button" class="label" data-bf-color="${id}" aria-pressed="${state.bf.colors.includes(id)}" ${off ? 'disabled' : ''}><span class="swatch" style="background:${hex}"></span>${l}</button>`
            })
            .join('')}</div>
        </div>
      </div>
      ${PICK_ORDER.map((slot) => {
        const cats = SLOTS.find(([id]) => id === slot)[2]
        const all = state.wardrobe.map((id) => byId.get(id)).filter((g) => cats.includes(g.category))
        const options = all.filter(fitsBuild)
        if (!options.length)
          return `<fieldset class="picker"><legend class="label"><span>${SLOT_LABEL[slot]}</span><span class="mute">0</span></legend><p class="picker__none mute">${all.length ? 'Ninguna con estos filtros.' : 'No tienes ninguna.'}</p></fieldset>`
        return `<fieldset class="picker"><legend class="label"><span>${SLOT_LABEL[slot]}</span><span class="mute">${options.length}</span></legend>
          <div class="picker__row${state.thumbsIn ? ' is-in' : ''}">${options
            .map(
              (g) =>
                `<button type="button" class="thumb" data-slot="${slot}" data-g="${g.id}" aria-pressed="${state.picked[slot] === g.id}" aria-label="${CAT[g.category]}, ${g.colors.map((c) => COLORS[c][0]).join(' y ')}"><img src="${src(g.id)}" alt="" /></button>`,
            )
            .join('')}</div></fieldset>`
      }).join('')}`
  }
  function refreshBuildPreview() {
    // Solo se vuelve a pintar la parte de arriba y el estado de las miniaturas: el scroll de las filas se conserva
    const scrolls = $$('#build .picker__row').map((r) => r.scrollLeft)
    const y = $('#screen-outfit').scrollTop
    renderBuild()
    $$('#build .picker__row').forEach((r, i) => (r.scrollLeft = scrolls[i]))
    $('#screen-outfit').scrollTop = y
  }
  $('#build').addEventListener('click', (e) => {
    const t = e.target.closest('.thumb')
    if (t) {
      const { slot, g } = t.dataset
      const adding = state.picked[slot] !== g
      const next = {}
      for (const [s, id] of Object.entries(state.picked)) if (id !== g) next[s] = id
      if (adding) next[slot] = g
      const cell = $(`#build .board__cell[data-slot="${slot}"]`)
      if (adding && !reduced && cell) {
        cell.classList.add('is-target')
        flyImage($('img', t), cell, () => {
          state.picked = next
          refreshBuildPreview()
          $(`#build .board__cell[data-slot="${slot}"] img`)?.animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1.14)' }], { duration: 400, easing: EASE })
          $(`#build .thumb[data-g="${g}"][data-slot="${slot}"]`)?.focus({ preventScroll: true })
        })
      } else {
        state.picked = next
        refreshBuildPreview()
        $(`#build .thumb[data-g="${g}"][data-slot="${slot}"]`)?.focus({ preventScroll: true })
      }
    }
    const occasion = e.target.closest('[data-occasion]')
    if (occasion) {
      state.buildOccasion = state.buildOccasion === occasion.dataset.occasion ? null : occasion.dataset.occasion
      refreshBuildPreview()
      $(`#build [data-occasion="${occasion.dataset.occasion}"]`)?.focus({ preventScroll: true })
      return
    }
    const season = e.target.closest('[data-season]')
    if (season) {
      state.buildSeason = state.buildSeason === season.dataset.season ? null : season.dataset.season
      refreshBuildPreview()
      $(`#build [data-season="${season.dataset.season}"]`)?.focus({ preventScroll: true })
      return
    }
    if (e.target.closest('[data-bf-toggle]')) {
      state.bfOpen = !state.bfOpen
      refreshBuildPreview()
      $('#build [data-bf-toggle]').focus({ preventScroll: true })
      return
    }
    const occ = e.target.closest('[data-bf-occ]')
    const bfs = e.target.closest('[data-bf-season]')
    const col = e.target.closest('[data-bf-color]')
    const clear = e.target.closest('[data-bf-clear]')
    if (occ || bfs || col || clear) {
      const bf = state.bf
      if (occ) bf.occasions = bf.occasions.includes(occ.dataset.bfOcc) ? bf.occasions.filter((x) => x !== occ.dataset.bfOcc) : [...bf.occasions, occ.dataset.bfOcc]
      if (bfs) bf.season = bf.season === bfs.dataset.bfSeason ? null : bfs.dataset.bfSeason
      if (col) bf.colors = bf.colors.includes(col.dataset.bfColor) ? bf.colors.filter((x) => x !== col.dataset.bfColor) : [...bf.colors, col.dataset.bfColor].slice(0, 3)
      if (clear) state.bf = { occasions: [], season: null, colors: [] }
      const key = occ ? `[data-bf-occ="${occ.dataset.bfOcc}"]` : bfs ? `[data-bf-season="${bfs.dataset.bfSeason}"]` : col ? `[data-bf-color="${col.dataset.bfColor}"]` : '[data-bf-toggle]'
      state.thumbsIn = true
      refreshBuildPreview()
      state.thumbsIn = false
      $(`#build ${key}`)?.focus({ preventScroll: true })
      return
    }
    if (e.target.closest('[data-save-build]')) {
      const ids = Object.values(state.picked)
      flyTo($('#build .board'), $('#tabs a[data-route="guardados"]'), () => {
        state.saved.unshift({ id: `n${Date.now()}`, name: '', occasion: state.buildOccasion, season: state.buildSeason, date: 'Hoy', ids, fresh: true })
        renderSaved()
        bumpNumber($('#tab-count'))
        toast('Outfit guardado', { label: 'Ver', action: () => (location.hash = 'guardados') })
      })
    }
  })
  function flyImage(img, cell, done) {
    const a = img.getBoundingClientRect()
    const b = cell.getBoundingClientRect()
    const fly = document.createElement('div')
    fly.className = 'flyer'
    fly.innerHTML = `<img src="${img.src}" alt="" style="filter: drop-shadow(0 10px 12px rgba(0,0,0,.2))" />`
    Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` })
    document.body.append(fly)
    const s = Math.min(b.width / a.width, b.height / a.height)
    const tx = b.left + (b.width - a.width * s) / 2 - a.left
    const ty = b.top + (b.height - a.height * s) / 2 - a.top
    fly.animate(
      [
        { transform: 'translate(0,0) scale(1)' },
        { transform: `translate(${tx * 0.5}px, ${ty * 0.5 - 40}px) scale(${(1 + s) / 2 + 0.1})`, offset: 0.5 },
        { transform: `translate(${tx}px, ${ty}px) scale(${s})` },
      ],
      { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' },
    ).onfinish = () => {
      fly.remove()
      done()
    }
  }

  // ================= Guardados =================
  function renderSaved() {
    $('#outfits').innerHTML = state.saved
      .map(
        (o, i) => `<li style="--k:${i}" class="${o.fresh ? 'is-new' : ''}"><button type="button" class="outfit-card" data-outfit="${o.id}">
          ${boardHTML(o.ids)}
          <span class="outfit-card__meta"><span class="outfit-card__name">${esc(o.name || o.date)}</span><span class="label mute">${[o.occasion && OCCASIONS[o.occasion], o.season && SEASONS[o.season]].filter(Boolean).join(' · ')}</span></span>
        </button></li>`,
      )
      .join('')
    state.saved.forEach((o) => delete o.fresh)
    $('#saved-count').textContent = state.saved.length
    $('#tab-count').textContent = state.saved.length
  }
  $('#outfits').addEventListener('click', (e) => {
    const card = e.target.closest('[data-outfit]')
    if (!card) return
    const o = state.saved.find((x) => x.id === card.dataset.outfit)
    returnFocus = card
    const board = $('.board', card)
    board.style.viewTransitionName = 'outfit'
    const layer = $('#outfit-detail')
    layer.dataset.id = o.id
    withTransition(() => {
      board.style.viewTransitionName = ''
      layer.innerHTML = `
        <div class="layer__bar"><button type="button" class="label back" data-close-layer>‹ Guardados</button></div>
        <div style="view-transition-name: outfit">${boardHTML(o.ids)}</div>
        <div class="detail__body">
          <h2 class="detail__name">${esc(o.name || 'Sin nombre')}</h2>
          <dl class="facts">
            <div><dt class="label">Categoría</dt><dd>${o.occasion ? `<span class="chip label">${OCCASIONS[o.occasion]}</span>` : '<span class="mute">Sin categoría</span>'}</dd></div>
            <div><dt class="label">Temporada</dt><dd>${o.season ? `<span class="chip label">${SEASONS[o.season]}</span>` : '<span class="mute">Sin temporada</span>'}</dd></div>
            <div><dt class="label">Prendas</dt><dd>${o.ids.map((id) => `<span class="chip label">${CAT[byId.get(id).category]}</span>`).join('')}</dd></div>
            <div><dt class="label">Guardado</dt><dd>${esc(o.date)}</dd></div>
          </dl>
          <button type="button" class="btn btn--block label">Borrar outfit</button>
        </div>`
      layer.hidden = false
      layer.scrollTop = 0
    })
    setTimeout(() => $('[data-close-layer]', layer)?.focus({ preventScroll: true }), 30)
  })

  // ================= Aviso =================
  let toastTimer = 0
  function toast(text, action) {
    const t = $('#toast')
    clearTimeout(toastTimer)
    t.hidden = true
    void t.offsetWidth
    t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" class="label">${action.label}</button>` : ''}`
    t.hidden = false
    if (action) $('button', t).onclick = () => ((t.hidden = true), action.action())
    toastTimer = setTimeout(() => (t.hidden = true), 3200)
  }

  // ================= Teclado =================
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (!$('#sheet').hidden) return closeSheet()
    const open = $$('.layer').find((l) => !l.hidden)
    if (open) closeLayer(open)
  })

  // ================= Arranque =================
  renderIndex()
  renderFilterRows()
  $(`.density button[data-cols="${state.cols}"]`).setAttribute('aria-pressed', 'true')
  $$('.density button:not([aria-pressed])').forEach((b) => b.setAttribute('aria-pressed', 'false'))
  renderGrid()
  renderBuilderFilters()
  renderCarousel()
  renderSaved()
  go(location.hash.slice(1) || 'armario', { first: true })

  const splash = $('#splash')
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve()
  Promise.all([fonts, new Promise((r) => setTimeout(r, reduced ? 200 : 1700))]).then(() => {
    splash.classList.add('is-leaving')
    setTimeout(() => (splash.hidden = true), reduced ? 0 : 950)
    requestAnimationFrame(placeIndexLine)
  })
})()
