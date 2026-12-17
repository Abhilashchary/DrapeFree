import { brushEditor } from './brush.js'
import { Camera } from './camera.js'
import {
  classify,
  empty,
  fit,
  kinds,
  type Kind,
  type Layer,
  limits,
  recommend,
  starter,
  wear,
  type Piece,
  type Look,
  type Closet,
} from './core.js'
import { backup, canvas, context, decode, garment, store } from './files.js'
import { trackingPath } from './tracker.js'
import { Renderer } from './render.js'
function el<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id)
  if (!node) throw Error(`Missing control ${id}`)
  return node as T
}
const button = (id: string) => el<HTMLButtonElement>(id)
const field = (id: string) => el<HTMLInputElement>(id)
const dialog = (id: string) => el<HTMLDialogElement>(id)
const select = (id: string) => el<HTMLSelectElement>(id)
const node = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const n = document.createElement(tag)
  n.textContent = text
  n.className = cls
  return n
}
const icons: Record<string, string> = {
  dress: 'M8 3h2q2 4 4 0h2l5 4-3 4-2-1 2 11H6l2-11-2 1-3-4z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  spark: 'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9M19 2v6m-3-3h6',
  gear: 'M9 4l1-2h4l1 2 3 2 2-.2 2 3.5-2 2v2l2 2-2 3.4-2-.4-3 2-1 2h-4l-1-2-3-2-2 .4-2-3.4 2-2v-2l-2-2 2-3.5 2 .2zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  heart: 'M12 21C-7 9 6-2 12 6 18-2 31 9 12 21Z',
  moon: 'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  upload: 'M12 15V3M7 8l5-5 5 5M4 16v5h16v-5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  image: 'M3 3h18v18H3zM3 18l5-6 4 4 4-6 5 6M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  plus: 'M5 12h14M12 5v14',
  x: 'M6 6l12 12M6 18 18 6',
  reset: 'M4 10a8 8 0 1 1 1 7m-2-13v6h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  expand: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
  compare: 'M12 2v20M8 5H3v14h5M16 5h5v14h-5',
  record: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  back: 'M9 4l-7 8 7 8M2 12h20',
  switch: 'M3 8h18l-4-4m4 12H3l4 4',
}
function icon(n: HTMLElement, key: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', icons[key])
  svg.append(path)
  n.prepend(svg)
}
document.querySelectorAll<HTMLElement>('[data-icon]').forEach((n) => {
  icon(n, n.dataset.icon ?? '')
})
document.querySelectorAll<HTMLElement>('[data-close]').forEach((n) => {
  n.onclick = () => n.closest('dialog')?.close()
})
function action(text: string, run: () => void, cls = '') {
  const b = node('button', text, cls)
  b.onclick = run
  return b
}
let timer = 0
function notify(message: string) {
  const toast = el('toast')
  toast.textContent = message
  toast.hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    toast.hidden = true
  }, 5200)
}
const error = (e: unknown) =>
  e instanceof Error ? e.message : 'Could not complete the action. Try a smaller file.'
const preview = el<HTMLCanvasElement>('preview')
const renderer = new Renderer(preview)
let closet = empty()
let layers: Layer[] = [{ id: 'breton', ...fit }]
let active = 'breton'
let compare = false
let filter = 'All'
let tab = 'room'
let canPersist = true
const all = () => [...closet.items, ...starter]
const current = () => layers.find((l) => l.id === active)
const piece = (id: string) => all().find((p) => p.id === id)
function paint() {
  if (camera.opening) return
  renderer.draw(
    camera.source,
    camera.mirror,
    camera.sampleMode,
    camera.displayPose,
    all(),
    compare ? [] : layers,
    camera.balanced,
    camera.mode === 'Motion',
  )
}
function refresh() {
  const live = !!camera.stream
  const label = button('camera')
  label.textContent = camera.opening ? 'Cancel' : live ? 'Stop camera' : 'Start camera'
  icon(label, 'camera')
  el('record').hidden = !live
  el('swap').hidden = !live
  el('resetSource').hidden = camera.sampleMode
  el('stage').classList.toggle('actual', !camera.sampleMode)
  el('record').textContent = camera.recordingNow ? 'Stop & save' : 'Record'
  el('record').classList.toggle('active', camera.recordingNow)
  icon(el('record'), 'record')
}
const camera = new Camera(preview, el('tracking'), paint, notify, refresh)
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')
function download(blob: Blob | null, name: string) {
  if (!blob) {
    notify('Export failed. Try using Lite mode.')
    return
  }
  const a = node('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
button('download').onclick = () => preview.toBlob((b) => download(b, `DrapeFree-${stamp()}.png`))
button('record').onclick = () =>
  camera.record((b) =>
    download(
      b,
      `DrapeFree-${stamp()}${b.type.includes('mp4') ? '.mp4' : b.type.includes('msvideo') ? '.avi' : '.webm'}`,
    ),
  )
button('camera').onclick = () => {
  if (camera.stream || camera.opening) camera.sample()
  else camera.open()
}
button('resetSource').onclick = () => camera.sample()
button('swap').onclick = () => camera.open(camera.facing === 'user')
button('photo').onclick = () => field('photoFile').click()
field('photoFile').onchange = async () => {
  const file = field('photoFile').files?.[0]
  field('photoFile').value = ''
  if (!file) return
  try {
    const image = await decode(file, 1600)
    if (tab === 'room') camera.usePhoto(image)
  } catch (e) {
    notify(error(e))
  }
}
button('full').onclick = async () => {
  const stage = el('stage')
  if (document.fullscreenElement) {
    await document.exitFullscreen()
    return
  }
  if (stage.classList.contains('large')) {
    stage.classList.remove('large')
    return
  }
  try {
    await stage.requestFullscreen()
  } catch {
    stage.classList.add('large')
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') el('stage').classList.remove('large')
})
function original(show: boolean) {
  compare = show
  button('before').setAttribute('aria-pressed', String(show))
  paint()
}
button('before').onclick = () => original(!compare)
function show(page: string) {
  if (page !== 'room' && (camera.stream || camera.opening)) camera.sample()
  tab = page
  for (const target of ['room', 'closet', 'stylist']) el(target).hidden = target !== page
  for (const b of document.querySelectorAll<HTMLElement>('[data-page]')) {
    if (b.dataset.page === page) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  if (page === 'closet') library()
  if (page === 'stylist') suggest()
  window.scrollTo(0, 0)
}
document.querySelectorAll<HTMLElement>('[data-page]').forEach((b) => {
  b.onclick = () => show(b.dataset.page ?? 'room')
})
async function persist(next: Closet) {
  if (new Blob([JSON.stringify(next)]).size > 40 * 1024 ** 2)
    throw Error('Wardrobe full. Back up and remove some garments first.')
  const block = (e: BeforeUnloadEvent) => {
    e.preventDefault()
    e.returnValue = true
  }
  window.addEventListener('beforeunload', block)
  try {
    await store(next)
    canPersist = true
  } catch {
    canPersist = false
    notify('Storage unavailable. Changes are temporary. Back up before closing.')
  } finally {
    window.removeEventListener('beforeunload', block)
  }
  closet = next
}
function card(p: Piece, selected = false) {
  const b = action('', () => choose(p), 'card')
  const img = node('img')
  img.src = p.data
  img.alt = ''
  img.loading = 'lazy'
  b.append(img, node('span', p.name))
  b.title = p.name
  b.setAttribute('aria-pressed', String(selected))
  return b
}
function rack() {
  const controls = el('filters')
  controls.replaceChildren()
  for (const k of ['All', ...kinds]) {
    const b = action(k === 'All' || k === 'Outerwear' ? k : k === 'Dress' ? 'Dresses' : `${k}s`, () => {
      filter = k
      el('rack').scrollTop = 0
      rack()
    })
    b.setAttribute('aria-pressed', String(filter === k))
    controls.append(b)
  }
  el('rack').replaceChildren(
    ...all()
      .filter((p) => filter === 'All' || p.kind === filter)
      .map((p) => card(p, p.id === active)),
  )
}
async function choose(p: Piece) {
  try {
    await renderer.prepare([p])
    if (!layers.some((l) => l.id === p.id)) layers = wear(layers, p, all())
    active = p.id
    if (tab !== 'room') {
      filter = 'All'
      show('room')
    }
    update()
  } catch (e) {
    notify(error(e))
  }
}
function update() {
  rack()
  original(false)
  const row = el('layers')
  row.replaceChildren()
  for (const layer of layers) {
    const name = piece(layer.id)?.name ?? ''
    const group = node('div', '', 'row')
    const b = action(name, () => {
      active = layer.id
      update()
    })
    b.setAttribute('aria-pressed', String(active === layer.id))
    const remove = action(
      '',
      () => {
        layers = layers.filter((l) => l !== layer)
        if (!current()) active = layers.at(-1)?.id ?? ''
        update()
      },
      'remove',
    )
    remove.setAttribute('aria-label', `Remove ${name}`)
    icon(remove, 'x')
    group.append(b, remove)
    row.append(group)
  }
  if (!layers.length) row.append(node('small', 'Select a piece to start fitting.'))
  for (const id of ['save', 'reset', 'before', 'savePiece']) button(id).disabled = !layers.length
  sync()
}
const names = { scale: 'Size', opacity: 'Opacity', x: 'Across', y: 'Height', length: 'Length', hue: 'Hue' }
const keys = Object.keys(names) as (keyof typeof names)[]
for (const k of keys) {
  const label = node('label', names[k], 'control')
  const input = node('input')
  input.id = k
  input.type = 'range'
  const [min, max] = limits[k]
  input.min = String(min)
  input.max = String(max)
  input.oninput = () => {
    const layer = current()
    if (layer) {
      layer[k] = Number(input.value)
      original(false)
      sync()
    }
  }
  const value = node('output')
  value.id = `${k}Value`
  label.append(input, value)
  el(k === 'scale' || k === 'opacity' ? 'sliders' : 'more').append(label)
}
function sync() {
  for (const k of keys) {
    const layer = current()
    field(k).disabled = !layer
    field(k).value = String(layer?.[k] ?? fit[k])
    el(`${k}Value`).textContent = field(k).value + (k === 'hue' ? '°' : '%')
  }
}
button('reset').onclick = () => {
  const layer = current()
  if (layer) Object.assign(layer, fit)
  sync()
  original(false)
}
let drag: { px: number; py: number; x: number; y: number } | undefined
preview.onpointerdown = (e) => {
  const layer = current()
  if (!layer) return
  preview.setPointerCapture(e.pointerId)
  drag = { px: e.clientX, py: e.clientY, x: layer.x, y: layer.y }
}
preview.onpointermove = (e) => {
  const layer = current()
  if (!drag || !layer || !preview.hasPointerCapture(e.pointerId)) return
  const ratio = Math.min(preview.clientWidth / preview.width, preview.clientHeight / preview.height)
  const clamp = (v: number) => Math.max(-75, Math.min(75, Math.round(v)))
  layer.x = clamp(drag.x + ((e.clientX - drag.px) * 100) / (preview.width * ratio))
  layer.y = clamp(drag.y + ((e.clientY - drag.py) * 100) / (preview.height * ratio))
  sync()
  original(false)
}
preview.onlostpointercapture = () => {
  drag = undefined
}
let raw: HTMLCanvasElement | undefined
let processed: { data: string; color: string } | undefined
const cutoutCanvas = el<HTMLCanvasElement>('processed')
const loadBrush = brushEditor(
  cutoutCanvas,
  el<HTMLDetailsElement>('touchup'),
  select('brushMode'),
  field('brushSize'),
  button('undoBrush'),
  button('clearBrush'),
  processImage,
)
let importTicket = 0
function processImage() {
  if (!raw) return
  try {
    processed = garment(cutoutCanvas)
    button('importPiece').disabled = false
    el('fileError').textContent = ''
  } catch (e) {
    processed = undefined
    button('importPiece').disabled = true
    el('fileError').textContent = error(e)
  }
}
function importer() {
  dialog('importer').showModal()
  el('editing').hidden = true
  el('fileError').textContent = ''
  field('pieceFile').value = ''
  field('threshold').value = '45'
}
dialog('importer').onclose = () => {
  raw = undefined
  processed = undefined
  importTicket++
  loadBrush()
}
for (const k of kinds) select('kind').add(new Option(k, k))
button('add').onclick = importer
button('addMore').onclick = importer
async function loadPiece(file: File) {
  if (!dialog('importer').open) importer()
  const ticket = ++importTicket
  processed = raw = undefined
  loadBrush()
  select('brushMode').value = 'Erase'
  el('editing').hidden = true
  el('fileError').textContent = 'Reading image…'
  try {
    const img = await decode(file, 960)
    if (!dialog('importer').open || ticket !== importTicket) return
    raw = img
    field('pieceName').value = file.name.replace(/\.[^.]+$/, '').slice(0, 50) || 'My garment'
    select('kind').value = classify(file.name)
    el('editing').hidden = false
    loadBrush(raw, Number(field('threshold').value))
  } catch (e) {
    if (ticket === importTicket) el('fileError').textContent = error(e)
  }
}
field('pieceFile').onchange = () => {
  const f = field('pieceFile').files?.[0]
  if (f) loadPiece(f)
}
field('threshold').oninput = () => loadBrush(raw, Number(field('threshold').value))
document.ondragover = (e) => e.preventDefault()
document.ondrop = (e) => {
  e.preventDefault()
  const file = e.dataTransfer?.files[0]
  if (file) loadPiece(file)
}
document.onpaste = (e) => {
  const file = e.clipboardData?.files[0]
  if (file) {
    e.preventDefault()
    loadPiece(file)
  }
}
button('importPiece').onclick = async () => {
  if (!processed) return
  if (closet.items.length >= 60) {
    el('fileError').textContent = 'Back up and remove a garment before adding another.'
    return
  }
  const p: Piece = {
    ...processed,
    id: `user-${crypto.randomUUID()}`,
    kind: select('kind').value as Kind,
    name: field('pieceName').value.trim() || 'My garment',
    collection: field('collection').value.trim() || 'My pieces',
  }
  button('importPiece').disabled = true
  try {
    await persist({ ...closet, items: [p, ...closet.items] })
    dialog('importer').close()
    filter = 'All'
    el('rack').scrollTop = 0
    await choose(p)
  } catch (e) {
    el('fileError').textContent = error(e)
  } finally {
    button('importPiece').disabled = false
  }
}
button('save').onclick = () => {
  if (closet.looks.length >= 100) {
    notify('Remove a saved outfit before saving another.')
    return
  }
  field('lookName').value = `Look ${closet.looks.length + 1}`
  field('day').value = ''
  dialog('outfit').showModal()
}
button('saveLook').onclick = async () => {
  const look = {
    name: field('lookName').value.trim() || 'Favorite outfit',
    day: field('day').value,
    layers: structuredClone(layers),
  }
  const save = button('saveLook')
  save.disabled = true
  save.textContent = 'Saving…'
  try {
    await persist({ ...closet, looks: [look, ...closet.looks] })
    dialog('outfit').close()
    if (canPersist) notify('Outfit saved to your wardrobe.')
  } catch (e) {
    dialog('outfit').close()
    notify(error(e))
  } finally {
    save.disabled = false
    save.textContent = 'Save to wardrobe'
  }
}
async function apply(look: Look) {
  await renderer.prepare(look.layers.map((l) => piece(l.id)).filter((p): p is Piece => !!p))
  layers = structuredClone(look.layers)
  active = layers.at(-1)?.id ?? ''
  filter = 'All'
  update()
  show('room')
}
async function thumbnail(look: Look, width: number) {
  const c = canvas(width, width * 1.25)
  const r = new Renderer(c)
  await r.prepare(look.layers.map((l) => piece(l.id)).filter((p): p is Piece => !!p))
  r.draw(camera.model, false, true, [], all(), look.layers, true)
  return c
}
const selected = new Set<Look>()
function library() {
  const collections = select('collections'),
    old = collections.value
  collections.replaceChildren(new Option('All collections', ''))
  for (const label of new Set(all().map((p) => p.collection))) collections.add(new Option(label, label))
  collections.value = Array.from(collections.options).some((o) => o.value === old) ? old : ''
  browse()
  selected.clear()
  button('compare').disabled = true
  el('looks').replaceChildren()
  for (const look of closet.looks) {
    const item = node('div')
    const b = action(look.name, () => apply(look), 'card')
    thumbnail(look, 180)
      .then((c) => b.prepend(c))
      .catch(() => notify('Could not load a preview.'))
    const label = node('label', ' Compare'),
      check = node('input')
    check.type = 'checkbox'
    check.onchange = () => {
      if (check.checked) selected.add(look)
      else selected.delete(look)
      if (selected.size > 2) {
        selected.delete(look)
        check.checked = false
        notify('Choose only two looks.')
      }
      button('compare').disabled = selected.size !== 2
    }
    label.prepend(check)
    item.append(
      b,
      node('small', look.day || 'Favorite'),
      label,
      action(
        'Delete',
        async () => {
          if (confirm('Delete this saved look?')) {
            await persist({ ...closet, looks: closet.looks.filter((l) => l !== look) })
            library()
          }
        },
        'link',
      ),
    )
    el('looks').append(item)
  }
  if (!closet.looks.length) el('looks').append(node('small', 'No outfits saved yet.'))
}
button('compare').onclick = async () => {
  const pair = el('pair')
  pair.replaceChildren()
  for (const look of selected) {
    const item = node('div', look.name)
    item.append(await thumbnail(look, 480))
    pair.append(item)
  }
  dialog('comparison').showModal()
}
function browse() {
  const q = field('search').value.toLowerCase()
  const target = el('library')
  target.replaceChildren()
  for (const p of all().filter(
    (p) =>
      (!select('collections').value || p.collection === select('collections').value) &&
      [p.name, p.collection, p.kind].join(' ').toLowerCase().includes(q),
  )) {
    const item = node('div')
    item.append(card(p), node('small', `${p.kind} · ${p.collection}`))
    if (p.id.startsWith('user-'))
      item.append(
        action(
          'Delete',
          async () => {
            if (!confirm('Delete this garment and any saved looks that use it?')) return
            await persist({
              version: 1,
              items: closet.items.filter((v) => v !== p),
              looks: closet.looks.filter((l) => !l.layers.some((t) => t.id === p.id)),
            })
            renderer.images.delete(p.id)
            layers = layers.filter((l) => l.id !== p.id)
            active = layers.at(-1)?.id ?? ''
            update()
            library()
          },
          'link',
        ),
      )
    target.append(item)
  }
  if (!target.children.length) target.append(node('small', 'No matching pieces.'))
}
field('search').oninput = browse
select('collections').onchange = browse
button('export').onclick = () =>
  download(new Blob([JSON.stringify(closet)], { type: 'application/json' }), 'DrapeFree-wardrobe.json')
button('restore').onclick = () => field('backupFile').click()
field('backupFile').onchange = async () => {
  const file = field('backupFile').files?.[0]
  field('backupFile').value = ''
  if (!file) return
  try {
    const data = await backup(file)
    if (
      !confirm(
        `Replace your local wardrobe with ${data.items.length} garments and ${data.looks.length} outfits?`,
      )
    )
      return
    await persist(data)
    renderer.images.clear()
    await renderer.prepare([starter[0]])
    layers = [{ id: 'breton', ...fit }]
    active = 'breton'
    update()
    library()
    if (canPersist) notify('Wardrobe restored.')
  } catch {
    notify('Could not restore. Choose a valid DrapeFree backup up to 40 MiB.')
  }
}
function suggest() {
  const target = el('ideas')
  target.replaceChildren()
  for (const { items, reason } of recommend(
    all(),
    select('occasion').value,
    select('season').value,
    select('palette').value,
  )) {
    const idea = node('div', '', 'idea'),
      row = node('div', '', 'row')
    for (const p of items) {
      const img = node('img')
      img.src = p.data
      img.alt = p.name
      row.append(img)
    }
    const name = items.map((p) => p.name).join(' + ')
    idea.append(
      row,
      node('strong', name),
      node('small', reason),
      action('Try outfit', () => {
        const next = items.reduce<Layer[]>((layers, p) => wear(layers, p, all()), [])
        apply({ name, day: '', layers: next })
      }),
    )
    target.append(idea)
  }
}
for (const key of ['occasion', 'season', 'palette']) select(key).onchange = suggest
function settings() {
  const pose = trackingPath()
  const available = !!navigator.mediaDevices?.getUserMedia
  el('hardware').textContent =
    `${camera.mode === 'Motion' ? 'Motion 2D' : camera.balanced ? 'Balanced' : 'Lite'} active · ${navigator.hardwareConcurrency ?? 'unknown'} logical cores · ${available ? 'Camera API available' : 'Camera API unavailable'} · ${pose === 'worker' ? 'Pose worker available' : pose === 'page' ? 'Reduced tracking on page' : 'Use manual fit'}`
}
function preferences() {
  try {
    localStorage.setItem(
      'drapefree',
      JSON.stringify({
        mode: camera.mode,
        follow: camera.follow,
        dark: document.documentElement.classList.contains('dark'),
      }),
    )
  } catch {
    notify('Your preferences will last for this session only.')
  }
}
button('settings').onclick = () => {
  settings()
  dialog('prefs').showModal()
}
button('theme').onclick = () => {
  document.documentElement.classList.toggle('dark')
  preferences()
}
select('mode').onchange = field('follow').onchange = () => {
  camera.mode = select('mode').value
  camera.follow = field('follow').checked
  preferences()
  settings()
  if (!camera.opening) camera.configure()
}
button('erase').onclick = async () => {
  if (!confirm('Clear all personal pieces, saved looks and preferences on this device?')) return
  camera.sample()
  try {
    await store(empty())
    localStorage.removeItem('drapefree')
    location.reload()
  } catch {
    notify('Could not clear all data. Use your browser’s site data controls.')
  }
}
button('studio').onclick = () => {
  setupStudio()
  el('resultNote').textContent = camera.picture
    ? 'Choose a Studio PNG to see both images.'
    : 'Choose a photo in the fitting room first.'
  field('result').disabled = !camera.picture
  dialog('localAI').showModal()
}
button('savePiece').onclick = () => {
  const img = renderer.images.get(active)
  if (!img) return
  const out = canvas(img.naturalWidth, img.naturalHeight)
  context(out).drawImage(img, 0, 0)
  out.toBlob((b) => download(b, 'garment.png'))
}
field('result').onchange = async () => {
  const file = field('result').files?.[0],
    original = camera.picture
  if (!file || !original) return
  generated = undefined
  el('downloadResult').hidden = true
  try {
    const result = await decode(file, 1600)
    if (!dialog('localAI').open) return
    const images = [original, result].map((c, i) => {
      const img = node('img')
      img.alt = i ? 'Studio result' : 'Original'
      img.src = c.toDataURL()
      return img
    })
    el('stills').replaceChildren(...images)
    el('resultNote').textContent = 'Original on the left, imported result on the right.'
  } catch (e) {
    el('resultNote').textContent = error(e)
  }
}
dialog('localAI').onclose = () => {
  cancelJob()
  generated = undefined
  el('downloadResult').hidden = true
  el('stills').replaceChildren()
  field('result').value = ''
}
function connection() {
  el('connection').textContent = navigator.onLine ? 'On device' : 'Offline'
}
window.addEventListener('offline', connection)
window.addEventListener('online', connection)
connection()
async function cacheApp() {
  const info = el('offline')
  if (!('serviceWorker' in navigator)) {
    info.textContent = 'Offline installation unavailable in this browser.'
    return
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js')
    // A queued progress message can arrive after activation. Only the
    // installing worker can report progress for this scope.
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (registration.installing && e.source === registration.installing && e.data?.progress)
        info.textContent = `Caching app and pose files · ${e.data.progress}%`
    })
    const observe = (worker: ServiceWorker | null) =>
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'redundant')
          info.textContent = 'Offline install interrupted. Reconnect and reload to retry.'
        if (worker.state === 'installed' && registration.active)
          info.textContent = 'Update ready. Close all tabs to activate.'
      })
    observe(registration.installing)
    registration.onupdatefound = () => observe(registration.installing)
    await navigator.serviceWorker.ready
    info.textContent = registration.waiting
      ? 'Update ready. Close all tabs to activate.'
      : 'Offline files ready · app and pose model'
  } catch {
    info.textContent = 'Could not cache offline files. Check storage space and reload.'
  }
}
async function boot() {
  try {
    const p = JSON.parse(localStorage.getItem('drapefree') ?? '{}')
    camera.mode = ['Auto', 'Lite', 'Balanced', 'Motion'].includes(p.mode) ? p.mode : 'Auto'
    select('mode').value = camera.mode
    camera.follow = p.follow !== false
    field('follow').checked = camera.follow
    document.documentElement.classList.toggle(
      'dark',
      p.dark ?? matchMedia('(prefers-color-scheme: dark)').matches,
    )
  } catch {
    notify('Could not load preferences. Using defaults.')
  }
  await Promise.all([camera.model.decode(), renderer.prepare([starter[0]])])
  try {
    closet = await store()
  } catch {
    canPersist = false
    notify('Storage unavailable. Back up changes before closing.')
  }
  camera.configure()
  update()
  cacheApp()
}
boot().catch((e) => notify(`Startup failed. Reload or check the installation. ${error(e)}`))

// Accept only a one-use handoff in the tab explicitly opened on loopback.
// Even an accepted message opens the preview. Saving needs a separate click.
if (location.origin === 'http://127.0.0.1:4173' && /^#import=[a-f0-9-]{36}$/.test(location.hash)) {
  const token = location.hash.slice(8)
  const receive = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.drapefree !== token) return
    window.removeEventListener('message', receive)
    history.replaceState(null, '', location.pathname)
    const { data, type } = event.data
    try {
      if (
        !['image/jpeg', 'image/webp', 'image/png'].includes(type) ||
        typeof data !== 'string' ||
        data.length > 16 * 1024 ** 2
      )
        throw Error('Bad import')
      const bytes = Uint8Array.from(atob(data), (s) => s.charCodeAt(0))
      loadPiece(new File([bytes], 'Imported garment', { type }))
    } catch {
      notify('Direct import unavailable. Save a permitted image and use Add garment.')
    }
  }
  window.addEventListener('message', receive)
}

const localStudio = location.origin === 'http://127.0.0.1:4174'
let jobId = ''
let generated: Blob | undefined
function setupStudio() {
  el('localControls').hidden = !localStudio
  el('jobState').textContent =
    !camera.picture || !active ? 'Select a personal photo and one garment first.' : ''
  button('generate').disabled = !camera.picture || !active
  el('cancelJob').hidden = true
}
function studioRequest(route: string, id: string, data: object = {}) {
  if (!localStudio) throw Error('Start the local Studio server first.')
  return fetch(`/studio/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-DrapeFree': id },
    body: JSON.stringify(data),
    cache: 'no-store',
    mode: 'same-origin',
    credentials: 'omit',
    redirect: 'error',
    keepalive: route === 'cancel',
  })
}
function cancelJob() {
  if (!jobId) return
  const key = jobId
  jobId = ''
  studioRequest('cancel', key).catch(() =>
    notify('Could not contact Studio. Unattended jobs stop after five minutes.'),
  )
  setupStudio()
  el('jobState').textContent = 'Cancellation requested.'
}
button('cancelJob').onclick = cancelJob
window.addEventListener('pagehide', cancelJob)
button('downloadResult').onclick = () => {
  if (generated) download(generated, `DrapeFree-studio-${stamp()}.png`)
}
button('generate').onclick = async () => {
  const original = camera.picture,
    selected = piece(active),
    img = renderer.images.get(active)
  if (!localStudio || !original || !img || !selected || jobId) return
  const job = crypto.randomUUID()
  jobId = job
  const state = el('jobState')
  const start = performance.now()
  button('generate').disabled = true
  el('cancelJob').hidden = false
  field('result').disabled = true
  el('downloadResult').hidden = true
  el('stills').replaceChildren()
  generated = undefined
  try {
    const c = canvas(img.naturalWidth, img.naturalHeight)
    context(c).drawImage(img, 0, 0)
    const category =
      selected.kind === 'Bottom' ? 'bottoms' : selected.kind === 'Dress' ? 'one-pieces' : 'tops'
    state.textContent = 'Checking local Studio…'
    let response = await studioRequest('start', job, {
      person: original.toDataURL('image/jpeg', 0.95),
      garment: c.toDataURL(),
      category,
      steps: Number(select('quality').value),
    })
    if (response.status === 409) throw Error('Another Studio job is running. Wait for it to finish.')
    while (response.status === 202 && job === jobId) {
      state.textContent = `Generating on this computer · ${Math.floor((performance.now() - start) / 1000)} seconds elapsed`
      await new Promise((resolve) => setTimeout(resolve, 2000))
      if (job !== jobId) return
      response = await studioRequest('poll', job)
    }
    if (job !== jobId) return
    if (response.status !== 200 || response.headers.get('content-type') !== 'image/png')
      throw Error('Generation failed. Check Studio setup, weights and available memory.')
    const output = await response.blob()
    const result = await decode(output, 1600)
    if (job !== jobId) return
    generated = output
    el('downloadResult').hidden = false
    state.textContent = 'Generation complete.'
    const images = [original, result].map((image, i) => {
      const view = node('img')
      view.alt = i ? 'Generated still' : 'Original'
      view.src = image.toDataURL()
      return view
    })
    el('stills').replaceChildren(...images)
    el('resultNote').textContent =
      'Original on the left, generated on the right. Check details before relying on this result.'
  } catch (e) {
    if (job === jobId) state.textContent = `${error(e)} You can still use the 2D fitting room.`
  } finally {
    if (jobId === job) {
      jobId = ''
      button('generate').disabled = false
      el('cancelJob').hidden = true
      field('result').disabled = false
    }
  }
}
