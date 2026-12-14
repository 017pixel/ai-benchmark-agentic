import './style.css'
import { PORTRAITS, renderPortrait } from './portraits.js'

const gallery = document.querySelector('#gallery')
const gridToggle = document.querySelector('#gridToggle')

const gridSvg =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M15.5 0H0V15.5' fill='none' stroke='rgba(255,255,255,0.55)' stroke-width='0.7'/%3E%3C/svg%3E"

for (const portrait of PORTRAITS) {
  const card = document.createElement('article')
  card.className = 'card'

  const frame = document.createElement('div')
  frame.className = 'frame'

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', `Pixelporträt: ${portrait.name}, 256 × 256 Pixel`)
  renderPortrait(canvas, portrait)

  const overlay = document.createElement('div')
  overlay.className = 'grid-overlay'
  overlay.style.backgroundImage = `url("${gridSvg}")`
  overlay.setAttribute('aria-hidden', 'true')

  const badge = document.createElement('span')
  badge.className = 'badge'
  badge.textContent = '256 × 256'

  frame.append(canvas, overlay, badge)

  const title = document.createElement('h2')
  title.textContent = portrait.name

  const detail = document.createElement('p')
  detail.className = 'detail'
  detail.textContent = portrait.detail

  const download = document.createElement('button')
  download.type = 'button'
  download.className = 'download'
  download.textContent = 'PNG · 256 × 256 herunterladen'
  download.addEventListener('click', () => {
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `pixelportraet-${portrait.id}-256x256.png`
    a.click()
  })

  card.append(frame, title, detail, download)
  gallery.append(card)
}

// Vergrößerung umschalten (CSS-Variable steuert alle drei Bilder)
const scaleButtons = document.querySelectorAll('[data-scale]')
for (const btn of scaleButtons) {
  btn.addEventListener('click', () => {
    scaleButtons.forEach((b) => b.classList.remove('is-active'))
    btn.classList.add('is-active')
    document.documentElement.style.setProperty('--portrait-size', `${btn.dataset.scale}px`)
  })
}

gridToggle.addEventListener('change', () => {
  document.body.classList.toggle('show-grid', gridToggle.checked)
})
