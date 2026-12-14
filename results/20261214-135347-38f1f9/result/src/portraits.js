// Prozedurale Pixelporträts: Jedes Bild wird auf 256 x 256 gemalt und
// anschließend in der Farbe reduziert (Bayer-Dither + Quantisierung),
// damit die Pixel im Browser hart und klar erkennbar bleiben.

function mulberry32(seed) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(a, b, t) {
  const A = hexRgb(a)
  const B = hexRgb(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`
}
function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex)
  return `rgba(${r},${g},${b},${alpha})`
}
function shade(hex, amt) {
  // amt > 0 aufhellen, < 0 abdunkeln
  const target = amt >= 0 ? '#ffffff' : '#000000'
  return mix(hex, target, Math.abs(amt))
}

function smoothPath(ctx, pts) {
  const path = new Path2D()
  const n = pts.length
  let mx = (pts[n - 1][0] + pts[0][0]) / 2
  let my = (pts[n - 1][1] + pts[0][1]) / 2
  path.moveTo(mx, my)
  for (let i = 0; i < n; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % n]
    path.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
  }
  path.closePath()
  return path
}

function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D()
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2)
  return p
}

function blob(ctx, cx, cy, rx, ry, color, rot = 0) {
  ctx.save()
  ctx.fillStyle = color
  ctx.fill(ellipsePath(cx, cy, rx, ry, rot))
  ctx.restore()
}

// Weiche Schattierung ueber einen radialen Verlauf (wird spaeter quantisiert)
function softBlob(ctx, cx, cy, rx, ry, hex, alpha, rot = 0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry))
  g.addColorStop(0, rgba(hex, alpha))
  g.addColorStop(1, rgba(hex, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function stroke(ctx, pts, color, width, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length - 2; i += 2) {
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
  }
  if (pts.length > 2) ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1])
  ctx.stroke()
  ctx.restore()
}

// ---------- Gesichtselemente ----------

function drawEye(ctx, cx, cy, w, h, o) {
  const { iris, lookX = 0, lash = '#2a1c12', upperLid = 0.85, female = false, deep = false } = o
  ctx.save()

  // Augenhöhlen-Schatten (wird vor dem Auge gemalt, hier als erste Ebene)
  softBlob(ctx, cx, cy - h * 0.35, w * 0.72, h * 1.05, o.socket || '#8a5f42', deep ? 0.34 : 0.22)

  // Sklera: mandelförmig
  const sclera = new Path2D()
  sclera.moveTo(cx - w / 2, cy)
  sclera.quadraticCurveTo(cx - w * 0.08, cy - h, cx + w / 2, cy - h * 0.12)
  sclera.quadraticCurveTo(cx + w * 0.1, cy + h * 0.72, cx - w / 2, cy)
  sclera.closePath()

  const sg = ctx.createLinearGradient(cx, cy - h, cx, cy + h)
  sg.addColorStop(0, '#f4ead9')
  sg.addColorStop(0.6, '#fdfaf2')
  sg.addColorStop(1, '#e9dcc6')
  ctx.fillStyle = sg
  ctx.fill(sclera)

  // Iris mit Pupille, im Sklera-Rechteck geclippt
  ctx.save()
  ctx.clip(sclera)
  const ix = cx + lookX * w * 0.16
  const ir = h * 0.68
  const ig = ctx.createRadialGradient(ix, cy, ir * 0.15, ix, cy, ir)
  ig.addColorStop(0, shade(iris, 0.55))
  ig.addColorStop(0.55, iris)
  ig.addColorStop(1, shade(iris, -0.45))
  ctx.fillStyle = ig
  ctx.beginPath()
  ctx.arc(ix, cy, ir, 0, Math.PI * 2)
  ctx.fill()
  // Iris-Struktur: kurze radiale Striche
  const rng = mulberry32(Math.round(cx * 31 + cy * 7))
  ctx.lineWidth = 1
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2
    ctx.strokeStyle = rgba(shade(iris, rng() > 0.5 ? 0.4 : -0.35), 0.5)
    ctx.beginPath()
    ctx.moveTo(ix + Math.cos(a) * ir * 0.42, cy + Math.sin(a) * ir * 0.42)
    ctx.lineTo(ix + Math.cos(a) * ir * 0.92, cy + Math.sin(a) * ir * 0.92)
    ctx.stroke()
  }
  ctx.fillStyle = '#120b06'
  ctx.beginPath()
  ctx.arc(ix, cy, ir * 0.46, 0, Math.PI * 2)
  ctx.fill()
  // Lichtpunkte
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(ix - ir * 0.32, cy - ir * 0.34, ir * 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath()
  ctx.arc(ix + ir * 0.3, cy + ir * 0.36, ir * 0.1, 0, Math.PI * 2)
  ctx.fill()
  // Schatten vom Oberlid auf die Iris
  const lidShadow = ctx.createLinearGradient(0, cy - h, 0, cy + h * 0.3)
  lidShadow.addColorStop(0, rgba('#1c1008', 0.38))
  lidShadow.addColorStop(1, rgba('#1c1008', 0))
  ctx.fillStyle = lidShadow
  ctx.fillRect(cx - w / 2, cy - h, w, h * 1.3)
  ctx.restore()

  // Oberlid-Linie + Wimpern
  ctx.save()
  ctx.strokeStyle = lash
  ctx.lineCap = 'round'
  ctx.lineWidth = female ? 2.6 : 2.1
  ctx.globalAlpha = upperLid
  ctx.beginPath()
  ctx.moveTo(cx - w / 2 + 1, cy + 1)
  ctx.quadraticCurveTo(cx - w * 0.06, cy - h * 1.02, cx + w / 2 - 1, cy - h * 0.1)
  ctx.stroke()
  if (female) {
    // Wimpern: kurze Striche nach oben-aussen
    ctx.lineWidth = 1.3
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      const x = cx - w * 0.42 + t * w * 0.84
      const y = cy - h * (0.55 + Math.sin(t * Math.PI) * 0.42)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (t - 0.35) * 5, y - 3.4)
      ctx.stroke()
    }
    // Lidstrich-Schwaenzchen aussen
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx + w / 2 - 2, cy - h * 0.12)
    ctx.lineTo(cx + w / 2 + 5, cy - h * 0.3)
    ctx.stroke()
  }
  ctx.restore()

  // Unterlid
  ctx.save()
  ctx.strokeStyle = rgba(o.socket || '#8a5f42', 0.55)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.36, cy + h * 0.52)
  ctx.quadraticCurveTo(cx, cy + h * 0.78, cx + w * 0.38, cy + h * 0.5)
  ctx.stroke()
  ctx.restore()

  // Lidfalte ueber dem Auge
  ctx.save()
  ctx.strokeStyle = rgba(o.socket || '#8a5f42', deep ? 0.4 : 0.3)
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.4, cy - h * 1.05)
  ctx.quadraticCurveTo(cx, cy - h * 1.5, cx + w * 0.42, cy - h * 1.0)
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

function drawBrow(ctx, x1, y, x2, thick, color, dark, rng, peak = 0.4) {
  // Braue als ueberlappende Kreise entlang einer Kurve (an den Enden duenner)
  const cx = (x1 + x2) / 2
  const cy = y - thick * peak * 2.2
  const pt = (t) => {
    const u = 1 - t
    return [
      u * u * x1 + 2 * u * t * cx + t * t * x2,
      u * u * (y + thick * 0.15) + 2 * u * t * cy + t * t * (y - thick * 0.1),
    ]
  }
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha = 0.96
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const [bx, by] = pt(t)
    const profile = 0.2 + 0.8 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.9)), 0.8)
    ctx.beginPath()
    ctx.arc(bx, by, thick * 0.5 * profile, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  // Einzelhaare entlang der Braue
  for (let i = 0; i < 70; i++) {
    const t = rng()
    const [bx, by] = pt(t)
    const len = 3 + rng() * 5
    const ang = -0.35 + t * 0.7 + (rng() - 0.5) * 0.45
    ctx.strokeStyle = rng() > 0.58 ? rgba(dark, 0.45) : rgba(shade(color, 0.3), 0.5)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len)
    ctx.stroke()
  }
  ctx.restore()
}

function drawNose(ctx, o) {
  // o: {bridgeX, tipX, tipY, w, skin, shadow, light, nostrilSide}
  const { shadow, light } = o
  ctx.save()
  // Schattenseite des Nasenrueckens (abgekehrte Seite dunkler)
  const side = o.shadowSide // -1 links schattig, +1 rechts schattig
  const topX = o.bridgeX
  const tipX = o.tipX
  const tipY = o.tipY
  softBlob(ctx, tipX + side * o.w * 0.32, tipY - 14, o.w * 0.55, 30, shadow, 0.34, side * 0.35)
  // Ruecken-Lichtlinie
  stroke(
    ctx,
    [
      [topX - side * 4, topY(o), topX - side * 3, o.tipY - 34],
      [tipX - side * o.w * 0.22, tipY - 8],
    ],
    rgba(light, 0.5),
    2.2,
  )
  function topY(p) {
    return p.bridgeY
  }
  // Nasenspitze: nur dezentes, weiches Licht (kein heller Ball)
  softBlob(ctx, tipX - side * o.w * 0.08, tipY - 5, o.w * 0.42, o.w * 0.3, light, 0.32)
  // Fluegel + Nasenloecher
  ctx.strokeStyle = rgba(o.deep, 0.75)
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  // ferner Fluegel
  ctx.beginPath()
  ctx.moveTo(tipX - o.w * 0.62, tipY + 2)
  ctx.quadraticCurveTo(tipX - o.w * 0.28, tipY + o.w * 0.3, tipX - o.w * 0.08, tipY + o.w * 0.16)
  ctx.stroke()
  // naher Fluegel
  ctx.beginPath()
  ctx.moveTo(tipX + o.w * 0.66, tipY + 1)
  ctx.quadraticCurveTo(tipX + o.w * 0.34, tipY + o.w * 0.34, tipX + o.w * 0.12, tipY + o.w * 0.18)
  ctx.stroke()
  // Loecher: nahes Loch deutlich, fernes nur angedeutet (3/4-Ansicht)
  const farX = tipX - side * o.w * 0.3
  const nearX = tipX + side * o.w * 0.33
  blob(ctx, farX, tipY + o.w * 0.3, o.w * 0.08, o.w * 0.035, rgba('#241207', 0.3), -side * 0.4)
  blob(ctx, nearX, tipY + o.w * 0.29, o.w * 0.12, o.w * 0.05, rgba('#241207', 0.62), side * 0.4)
  // Schatten unter der Nase
  softBlob(ctx, tipX, tipY + o.w * 0.42, o.w * 0.62, 6, shadow, 0.38)
  ctx.restore()
}

function drawMouth(ctx, cx, cy, w, o) {
  const { lip, dark, smile = 0.4, teeth = false } = o
  ctx.save()
  const h = w * 0.2
  const cornerLift = smile * w * 0.07
  // Mundschatten aussen an den Winkeln (dezent)
  softBlob(ctx, cx - w / 2, cy - cornerLift, 6, 4, dark, 0.16)
  softBlob(ctx, cx + w / 2, cy - cornerLift, 6, 4, dark, 0.16)
  // Lippenform
  const shape = new Path2D()
  shape.moveTo(cx - w / 2, cy - cornerLift)
  shape.quadraticCurveTo(cx - w * 0.24, cy - h * 0.95, cx - w * 0.05, cy - h * 0.42)
  shape.quadraticCurveTo(cx, cy - h * 0.78, cx + w * 0.06, cy - h * 0.4)
  shape.quadraticCurveTo(cx + w * 0.26, cy - h * 0.9, cx + w / 2, cy - cornerLift)
  shape.quadraticCurveTo(cx + w * 0.26, cy + h * 0.95, cx, cy + h * 1.05)
  shape.quadraticCurveTo(cx - w * 0.26, cy + h * 0.95, cx - w / 2, cy - cornerLift)
  shape.closePath()
  const g = ctx.createLinearGradient(0, cy - h, 0, cy + h * 1.2)
  g.addColorStop(0, shade(lip, -0.18))
  g.addColorStop(0.48, lip)
  g.addColorStop(0.62, shade(lip, 0.22))
  g.addColorStop(1, shade(lip, -0.08))
  ctx.fillStyle = g
  ctx.fill(shape)
  if (teeth) {
    ctx.save()
    ctx.clip(shape)
    ctx.fillStyle = '#f7efe0'
    ctx.fillRect(cx - w * 0.22, cy - h * 0.36, w * 0.44, h * 0.62)
    ctx.fillStyle = rgba('#8a5a3c', 0.5)
    for (let i = -1; i <= 1; i++) ctx.fillRect(cx + i * w * 0.11 - 0.5, cy - h * 0.3, 1, h * 0.55)
    ctx.restore()
  }
  // Mundlinie
  ctx.strokeStyle = rgba(dark, 0.85)
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - w / 2 + 1, cy - cornerLift)
  ctx.quadraticCurveTo(cx, cy + h * 0.24 - cornerLift * 0.5, cx + w / 2 - 1, cy - cornerLift)
  ctx.stroke()
  // Licht auf der Unterlippe
  softBlob(ctx, cx, cy + h * 0.55, w * 0.2, h * 0.32, '#ffffff', 0.22)
  ctx.restore()
}

function drawEar(ctx, cx, cy, w, h, skin, shadow, light, flip = 1) {
  ctx.save()
  const outer = ellipsePath(cx, cy, w / 2, h / 2, flip * 0.18)
  const g = ctx.createLinearGradient(cx - w / 2, cy, cx + w / 2, cy)
  g.addColorStop(0, shade(skin, flip > 0 ? -0.12 : 0.08))
  g.addColorStop(1, shade(skin, flip > 0 ? 0.1 : -0.14))
  ctx.fillStyle = g
  ctx.fill(outer)
  // Ohrmuschel-Innenlinien
  ctx.strokeStyle = rgba(shadow, 0.65)
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - flip * w * 0.12, cy - h * 0.3)
  ctx.quadraticCurveTo(cx + flip * w * 0.22, cy - h * 0.05, cx + flip * w * 0.05, cy + h * 0.22)
  ctx.quadraticCurveTo(cx - flip * w * 0.08, cy + h * 0.3, cx - flip * w * 0.16, cy + h * 0.38)
  ctx.stroke()
  ctx.strokeStyle = rgba(light, 0.5)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(cx - flip * w * 0.3, cy - h * 0.34)
  ctx.quadraticCurveTo(cx + flip * w * 0.1, cy - h * 0.42, cx + flip * w * 0.3, cy - h * 0.2)
  ctx.stroke()
  ctx.restore()
}

// Hautkoernung: 1-Pixel-Flecken in der Gesichtsflaeache
function skinGrain(ctx, facePath, seed, count, darkHex, lightHex, alpha = 0.1) {
  const rng = mulberry32(seed)
  ctx.save()
  ctx.clip(facePath)
  for (let i = 0; i < count; i++) {
    const x = 55 + rng() * 150
    const y = 45 + rng() * 165
    ctx.fillStyle = rng() > 0.5 ? rgba(darkHex, alpha * (0.4 + rng())) : rgba(lightHex, alpha * (0.4 + rng()))
    ctx.fillRect(x, y, 1, 1)
  }
  ctx.restore()
}

function drawClothingAndNeck(ctx, cfg) {
  const { skin, cloth, clothDark, clothLight, neckline } = cfg
  const shadow = cfg.skinShadow
  const deep = cfg.skinDeep
  // Schultern / Kleidung
  const shoulders = smoothPath(ctx, [
    [26, 256], [30, 230], [62, 218], [96, 210], [160, 210], [196, 218], [228, 232], [232, 256],
  ])
  const cg = ctx.createLinearGradient(0, 205, 0, 256)
  cg.addColorStop(0, cloth)
  cg.addColorStop(1, clothDark)
  ctx.save()
  ctx.fillStyle = cg
  ctx.fill(shoulders)
  // Falten
  const rng = mulberry32(cfg.seed + 99)
  ctx.clip(shoulders)
  for (let i = 0; i < 26; i++) {
    const x = 35 + rng() * 190
    ctx.strokeStyle = rgba(rng() > 0.5 ? clothDark : clothLight, 0.16 + rng() * 0.14)
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x, 216 + rng() * 8)
    ctx.quadraticCurveTo(x + (rng() - 0.5) * 22, 234, x + (rng() - 0.5) * 30, 256)
    ctx.stroke()
  }
  ctx.restore()

  // Hals
  const neck = smoothPath(ctx, [
    [104, 172], [152, 172], [154, 214], [146, 232], [128, 236], [110, 232], [102, 214],
  ])
  const ng = ctx.createLinearGradient(100, 170, 156, 200)
  ng.addColorStop(0, shade(skin, -0.18))
  ng.addColorStop(0.55, skin)
  ng.addColorStop(1, shade(skin, -0.26))
  ctx.fillStyle = ng
  ctx.fill(neck)
  // Schatten unter dem Kinn auf dem Hals
  softBlob(ctx, 128, 190, 30, 15, deep, 0.5)
  softBlob(ctx, cfg.neckShadowX || 116, 208, 16, 22, shadow, 0.28)

  // Halsausschnitt / Kragen
  if (neckline === 'shirt-v') {
    // Stoff unterhalb der V-Linien fuellen, Hautdreieck bleibt darueber sichtbar
    const below = new Path2D()
    below.moveTo(102, 206)
    below.lineTo(128, 224)
    below.lineTo(154, 206)
    below.lineTo(158, 256)
    below.lineTo(98, 256)
    below.closePath()
    const bg3 = ctx.createLinearGradient(0, 206, 0, 256)
    bg3.addColorStop(0, cloth)
    bg3.addColorStop(1, clothDark)
    ctx.fillStyle = bg3
    ctx.fill(below)
    ctx.strokeStyle = rgba(clothDark, 0.85)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(104, 207)
    ctx.lineTo(128, 224)
    ctx.lineTo(152, 207)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(128, 224)
    ctx.lineTo(128, 250)
    ctx.stroke()
    blob(ctx, 128, 233, 1.8, 1.8, rgba(clothLight, 0.8))
  } else if (neckline === 'scoop') {
    // Kleidung unterhalb der Ausschnittkurve fuellen (Haut bleibt darueber sichtbar)
    ctx.save()
    const below = new Path2D()
    below.moveTo(94, 212)
    below.quadraticCurveTo(128, 244, 162, 212)
    below.lineTo(162, 256)
    below.lineTo(94, 256)
    below.closePath()
    const bg2 = ctx.createLinearGradient(0, 210, 0, 256)
    bg2.addColorStop(0, cloth)
    bg2.addColorStop(1, clothDark)
    ctx.fillStyle = bg2
    ctx.fill(below)
    ctx.strokeStyle = rgba(cfg.blouseTrim || '#8e3a52', 0.9)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(96, 213)
    ctx.quadraticCurveTo(128, 242, 160, 213)
    ctx.stroke()
    ctx.restore()
    softBlob(ctx, 128, 218, 20, 7, shadow, 0.28)
  } else if (neckline === 'sweater-v') {
    // Weiter V-Ausschnitt: Stoff unterhalb der V-Linien, Hautdreieck darueber
    const below = new Path2D()
    below.moveTo(100, 210)
    below.lineTo(128, 236)
    below.lineTo(156, 210)
    below.lineTo(156, 256)
    below.lineTo(100, 256)
    below.closePath()
    const sg2 = ctx.createLinearGradient(0, 208, 0, 256)
    sg2.addColorStop(0, cloth)
    sg2.addColorStop(1, clothDark)
    ctx.fillStyle = sg2
    ctx.fill(below)
    ctx.strokeStyle = rgba(clothDark, 0.9)
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(102, 211)
    ctx.lineTo(128, 236)
    ctx.lineTo(154, 211)
    ctx.stroke()
    // Falten am Hals (altersbedingt)
    stroke(ctx, [[108, 204], [128, 210], [148, 204]], rgba(shadow, 0.5), 1.6)
  }
}

// Gemeinsame Basismalerei: Hintergrund, Hals/Kleidung (unter dem Gesicht), Gesichtsgrundform + Schattierung
function paintBase(ctx, cfg) {
  // Hintergrund mit hellem Feld hinter dem Kopf
  const bg = ctx.createRadialGradient(128, 108, 20, 128, 128, 190)
  bg.addColorStop(0, cfg.bgLight)
  bg.addColorStop(0.55, cfg.bg)
  bg.addColorStop(1, shade(cfg.bg, -0.28))
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 256, 256)
  // Hintergrund-Koernung
  const rngBg = mulberry32(cfg.seed + 7)
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = rngBg() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'
    ctx.fillRect(rngBg() * 256, rngBg() * 256, 1, 1)
  }
}

function paintFaceBase(ctx, cfg) {
  const face = smoothPath(ctx, cfg.facePts)
  const { skin, skinLight, skinShadow, skinDeep, blush } = cfg
  // Grundfarbe mit diagonalem Verlauf (Licht von der nahen Wangenseite)
  const g = ctx.createLinearGradient(cfg.lightFrom[0], cfg.lightFrom[1], 256 - cfg.lightFrom[0], 210)
  g.addColorStop(0, skinLight)
  g.addColorStop(0.45, skin)
  g.addColorStop(1, shade(skin, -0.16))
  ctx.fillStyle = g
  ctx.fill(face)

  ctx.save()
  ctx.clip(face)
  // Ferne Gesichtshaelfte im Schatten
  softBlob(ctx, cfg.farSideX, 128, 46, 96, skinShadow, 0.3)
  // Schlaten-Seite am Kiefer
  softBlob(ctx, cfg.farSideX + (cfg.farSideX < 128 ? 12 : -12), 178, 40, 32, skinShadow, 0.24)
  // Wangenknochen-Licht
  softBlob(ctx, cfg.nearCheek[0], cfg.nearCheek[1], 34, 24, skinLight, 0.5)
  // Stirnlicht
  softBlob(ctx, 128, 72, 44, 22, skinLight, 0.38)
  // Schlaefen-Schatten
  softBlob(ctx, cfg.templeFar[0], cfg.templeFar[1], 20, 30, skinShadow, 0.3)
  softBlob(ctx, cfg.templeNear[0], cfg.templeNear[1], 18, 28, skinShadow, 0.22)
  // Wangensroete
  softBlob(ctx, cfg.blushL[0], cfg.blushL[1], 20, 13, blush, cfg.blushAlpha ?? 0.3)
  softBlob(ctx, cfg.blushR[0], cfg.blushR[1], 22, 14, blush, (cfg.blushAlpha ?? 0.3) * 1.1)
  // Kinn-Schatten unter der Unterlippe spaeter; hier Kieferkante
  softBlob(ctx, cfg.chin[0], cfg.chin[1] - 6, 34, 14, skinShadow, 0.22)
  ctx.restore()

  return face
}

// ---------- Portraet 1: Mann ----------

function paintMan(ctx) {
  const cfg = {
    seed: 101,
    bg: '#2e3947',
    bgLight: '#506278',
    skin: '#c79a72',
    skinLight: '#e3b98d',
    skinShadow: '#8f6440',
    skinDeep: '#6e4a2c',
    blush: '#b06a44',
    blushAlpha: 0.22,
    facePts: [
      [118, 48], [84, 62], [68, 100], [70, 138], [86, 170], [108, 196], [134, 202],
      [162, 188], [184, 158], [192, 118], [184, 78], [152, 54],
    ],
    lightFrom: [190, 60],
    farSideX: 78,
    nearCheek: [158, 138],
    templeFar: [80, 92],
    templeNear: [178, 92],
    blushL: [94, 142],
    blushR: [162, 140],
    chin: [128, 192],
    cloth: '#33414f',
    clothDark: '#1d2732',
    clothLight: '#5a6d80',
    neckline: 'shirt-v',
    neckShadowX: 142,
  }
  paintBase(ctx, cfg)

  // Kurzes Haar hinten (Seiten/Kontur)
  const hairBack = smoothPath(ctx, [
    [68, 124], [62, 78], [82, 42], [118, 28], [156, 30], [184, 52], [194, 88], [192, 124],
    [182, 116], [180, 84], [170, 62], [146, 52], [116, 54], [92, 66], [78, 92], [76, 120],
  ])

  drawClothingAndNeck(ctx, cfg)

  const face = paintFaceBase(ctx, cfg)

  // Nahes Ohr erst nach dem Gesicht (liegt an der Gesichtskante)
  drawEar(ctx, 193, 130, 21, 35, cfg.skin, cfg.skinShadow, cfg.skinLight, 1)

  ctx.save()
  ctx.clip(face)
  // Bartschatten nur auf Kiefer, Kinn und Oberlippe (nicht auf den Wangen)
  const rng = mulberry32(2024)
  for (let i = 0; i < 2400; i++) {
    const x = 74 + rng() * 116
    const y = 158 + rng() * 44
    const dMouth = Math.hypot((x - 122) / 28, (y - 175) / 10)
    if (dMouth < 1.3) continue
    const onJaw = y > 170 || x < 92 || x > 156
    if (!onJaw && rng() > 0.3) continue
    ctx.fillStyle = rgba('#3a2415', 0.06 + rng() * 0.16)
    ctx.fillRect(x, y, 1, 1)
  }
  // Weicher Bartschatten-Grundton an Kinn/Kiefer
  softBlob(ctx, 126, 190, 50, 20, '#4a2e1a', 0.16)
  softBlob(ctx, 90, 174, 20, 22, '#4a2e1a', 0.12)
  softBlob(ctx, 166, 172, 20, 22, '#4a2e1a', 0.14)
  ctx.restore()

  const rngF = mulberry32(555)
  // Brauen
  drawBrow(ctx, 80, 101, 114, 8.5, '#33200f', '#1c0f04', rngF, 0.35)
  drawBrow(ctx, 132, 98, 168, 9.5, '#33200f', '#1c0f04', rngF, 0.45)
  // Augen: fernes kleiner
  drawEye(ctx, 97, 114, 31, 12.5, { iris: '#4c3621', socket: cfg.skinShadow, lookX: -0.5, deep: false })
  drawEye(ctx, 150, 112, 37, 14, { iris: '#4c3621', socket: cfg.skinShadow, lookX: -0.4 })
  // Nase (3/4, Schatten rechts)
  drawNose(ctx, {
    bridgeX: 124, bridgeY: 116, tipX: 117, tipY: 152, w: 30,
    shadow: cfg.skinShadow, light: cfg.skinLight, deep: cfg.skinDeep, shadowSide: 1,
  })
  // Leichte Stirnlinie + Nasolabial andeuten
  stroke(ctx, [[96, 85], [122, 80], [146, 83]], rgba(cfg.skinDeep, 0.17), 1.4)
  stroke(ctx, [[100, 150], [94, 166], [98, 174]], rgba(cfg.skinDeep, 0.3), 1.6)
  stroke(ctx, [[140, 152], [150, 166], [148, 176]], rgba(cfg.skinDeep, 0.28), 1.6)
  // Mund
  drawMouth(ctx, 122, 175, 50, { lip: '#8f4f3a', dark: cfg.skinDeep, smile: 0.38 })
  // Kleiner Leberfleck an der fernen Wange
  blob(ctx, 88, 148, 1.6, 1.3, rgba('#3a2010', 0.72))
  skinGrain(ctx, face, 777, 420, cfg.skinShadow, cfg.skinLight, 0.06)

  // Haar vorn: Kappe mit Stirnlinie und Geheimratsecken
  ctx.fillStyle = shade('#3a2716', 0)
  ctx.fill(hairBack)
  const hairTop = smoothPath(ctx, [
    [70, 118], [63, 80], [82, 44], [116, 30], [152, 30], [182, 50], [194, 84], [193, 112],
    [184, 100], [182, 84], [168, 68], [144, 58], [126, 57], [106, 62], [88, 76], [78, 98], [76, 120],
  ])
  const hg = ctx.createLinearGradient(80, 30, 180, 120)
  hg.addColorStop(0, '#5a4030')
  hg.addColorStop(0.4, '#3a2716')
  hg.addColorStop(1, '#241608')
  ctx.fillStyle = hg
  ctx.fill(hairTop)
  // Schmale, spitz zulaufende Kotelette nur vor dem nahen Ohr (ferne Seite ist abgewandt)
  ctx.save()
  ctx.fillStyle = rgba('#2b1b0e', 0.92)
  ctx.beginPath()
  ctx.moveTo(182, 100)
  ctx.lineTo(192, 102)
  ctx.lineTo(191, 130)
  ctx.lineTo(185, 118)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // Haarstraehnen nach hinten gekaemmt
  ctx.save()
  ctx.clip(hairTop)
  const rngH = mulberry32(31337)
  for (let i = 0; i < 340; i++) {
    const x = 66 + rngH() * 126
    const y = 34 + rngH() * 78
    const back = 14 + rngH() * 30
    const c = rngH()
    ctx.strokeStyle = c > 0.62 ? rgba('#7a5c42', 0.4 + rngH() * 0.35) : c > 0.25 ? rgba('#1d1005', 0.45) : rgba('#8a7156', 0.3)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + back * 0.5, y - 7 - rngH() * 5, x + back, y - 4 - rngH() * 7)
    ctx.stroke()
  }
  // einzelnes Ponyhaar an der Stirn (bleibt im Haar)
  stroke(ctx, [[128, 58], [125, 66], [121, 71]], rgba('#2b1b0e', 0.8), 1.6)
  // Glanzband der nach hinten gekaemmten Haare
  softBlob(ctx, 128, 46, 48, 13, '#9a7a58', 0.28)
  ctx.restore()
}

// ---------- Portraet 2: Frau ----------

function paintWoman(ctx) {
  const cfg = {
    seed: 202,
    bg: '#3a2830',
    bgLight: '#6d4953',
    skin: '#e3b28c',
    skinLight: '#f2cfa9',
    skinShadow: '#bd8a62',
    skinDeep: '#96683f',
    blush: '#d97e6d',
    blushAlpha: 0.38,
    facePts: [
      [136, 50], [168, 66], [184, 102], [183, 140], [168, 172], [144, 196], [120, 200],
      [97, 184], [76, 154], [68, 114], [78, 76], [104, 56],
    ],
    lightFrom: [70, 60],
    farSideX: 176,
    nearCheek: [98, 138],
    templeFar: [176, 92],
    templeNear: [80, 92],
    blushL: [94, 144],
    blushR: [160, 146],
    chin: [130, 192],
    cloth: '#6d2438',
    clothDark: '#451522',
    clothLight: '#9c465f',
    neckline: 'scoop',
    blouseTrim: '#8e3a52',
    neckShadowX: 114,
  }
  paintBase(ctx, cfg)

  // Langes Haar hinter dem Koerper (Rueckenmasse)
  const backHair = smoothPath(ctx, [
    [66, 214], [52, 152], [56, 92], [78, 46], [114, 28], [152, 28], [186, 48], [202, 96],
    [204, 158], [196, 216], [172, 242], [142, 232], [112, 246], [84, 234],
  ])
  const bhg = ctx.createLinearGradient(60, 30, 200, 240)
  bhg.addColorStop(0, '#7c4526')
  bhg.addColorStop(0.5, '#4f2a16')
  bhg.addColorStop(1, '#2e170b')
  ctx.fillStyle = bhg
  ctx.fill(backHair)
  // Wellenstraehnen im Rueckenhaar
  ctx.save()
  ctx.clip(backHair)
  const rngB = mulberry32(4242)
  for (let i = 0; i < 300; i++) {
    const x = 56 + rngB() * 148
    const y = 36 + rngB() * 90
    const len = 60 + rngB() * 120
    const sway = (rngB() - 0.5) * 26
    const c = rngB()
    ctx.strokeStyle =
      c > 0.68 ? rgba('#b67c48', 0.32 + rngB() * 0.3) : c > 0.3 ? rgba('#1d0d04', 0.4) : rgba('#cf9a5e', 0.24)
    ctx.lineWidth = rngB() > 0.85 ? 2 : 1.1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + sway * 0.4, y + len * 0.35, x + sway, y + len * 0.7, x + sway * 0.7, y + len)
    ctx.stroke()
  }
  ctx.restore()

  drawClothingAndNeck(ctx, cfg)

  // Nahes Ohr links teilweise sichtbar + Ohrring-Spitze
  drawEar(ctx, 70, 130, 20, 34, cfg.skin, cfg.skinShadow, cfg.skinLight, -1)
  // Ohrenschmuck unten rechts am Haaransatz andeuten
  blob(ctx, 193, 150, 3, 3, '#e8c26a')
  blob(ctx, 194, 158, 2.4, 4, '#d9a93f')

  const face = paintFaceBase(ctx, cfg)

  // Lidschatten
  softBlob(ctx, 104, 102, 24, 10, '#9c5d6e', 0.34)
  softBlob(ctx, 152, 104, 20, 9, '#9c5d6e', 0.28)

  const rngF = mulberry32(909)
  // Brauen: definierter Bogen
  drawBrow(ctx, 84, 101, 122, 7.5, '#3d2412', '#201005', rngF, 0.5)
  drawBrow(ctx, 136, 104, 170, 7, '#3d2412', '#201005', rngF, 0.45)
  // Augen: nahes groesser, Blick nach rechts oben zum Licht
  drawEye(ctx, 104, 114, 38, 15, { iris: '#3f6d4e', socket: cfg.skinShadow, lookX: 0.55, female: true, lash: '#20100a' })
  drawEye(ctx, 153, 116, 31, 13, { iris: '#3f6d4e', socket: cfg.skinShadow, lookX: 0.5, female: true, lash: '#20100a' })
  // Nase (3/4 zur anderen Seite, Schatten links)
  drawNose(ctx, {
    bridgeX: 132, bridgeY: 118, tipX: 140, tipY: 153, w: 29,
    shadow: cfg.skinShadow, light: cfg.skinLight, deep: cfg.skinDeep, shadowSide: -1,
  })
  // Sommersprossen auf Nase + Wangen (fein und breit gestreut)
  const rngFr = mulberry32(1717)
  for (let i = 0; i < 18; i++) {
    const x = 102 + rngFr() * 68
    const y = 136 + rngFr() * 20 - Math.abs(x - 134) * 0.1
    blob(ctx, x, y, 0.85, 0.7, rgba('#9c5a30', 0.12 + rngFr() * 0.14))
  }
  // Schönheitsfleck am Mundwinkel
  blob(ctx, 117, 183, 1.4, 1.2, rgba('#2e1708', 0.75))
  // Lippen: Rosenholz-Lippenstift, leichtes Laecheln
  drawMouth(ctx, 135, 176, 48, { lip: '#a84e56', dark: '#6e2b22', smile: 0.5, teeth: false })
  // feine Nasen-Lippen-Falten angedeutet
  stroke(ctx, [[156, 154], [163, 168], [161, 178]], rgba(cfg.skinDeep, 0.22), 1.4)
  stroke(ctx, [[116, 156], [111, 168], [113, 176]], rgba(cfg.skinDeep, 0.2), 1.4)

  skinGrain(ctx, face, 888, 340, cfg.skinShadow, cfg.skinLight, 0.05)

  // Vorderhaar: Kappe mit Seitenscheitel + Strähnen ans Gesicht
  const frontHair = smoothPath(ctx, [
    [70, 118], [60, 78], [80, 42], [114, 27], [152, 27], [186, 46], [202, 84], [200, 122],
    [188, 106], [186, 86], [172, 72], [150, 60], [142, 44], [128, 56], [106, 62], [88, 76], [78, 98], [76, 120],
  ])
  const fhg = ctx.createLinearGradient(70, 26, 195, 130)
  fhg.addColorStop(0, '#8a5230')
  fhg.addColorStop(0.45, '#5a3419')
  fhg.addColorStop(1, '#331a0a')
  ctx.fillStyle = fhg
  ctx.fill(frontHair)
  ctx.save()
  ctx.clip(frontHair)
  const rngH = mulberry32(60606)
  for (let i = 0; i < 340; i++) {
    const x = 62 + rngH() * 140
    const y = 30 + rngH() * 80
    const len = 26 + rngH() * 64
    const sway = (x > 142 ? 1 : -1) * (6 + rngH() * 16)
    const c = rngH()
    ctx.strokeStyle =
      c > 0.66 ? rgba('#c98d54', 0.4 + rngH() * 0.3) : c > 0.3 ? rgba('#1d0d04', 0.42) : rgba('#e0aa6e', 0.28)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + sway * 0.4, y + len * 0.5, x + sway, y + len)
    ctx.stroke()
  }
  // Glanzband oben im Haar
  softBlob(ctx, 122, 44, 52, 14, '#c98d54', 0.1)
  ctx.restore()
  // Kurze Scheitel-Linie, nur im Haar selbst
  stroke(ctx, [[142, 38], [139, 47]], rgba('#1d0d04', 0.65), 1.8)

  // Rahmensträhnen beidseits des Gesichts (ueber Kinnpartie)
  const lockL = smoothPath(ctx, [
    [72, 108], [61, 142], [67, 172], [60, 202], [70, 226], [82, 238], [88, 230], [82, 198], [88, 166], [80, 138], [82, 116],
  ])
  const lockR = smoothPath(ctx, [
    [184, 108], [197, 142], [190, 174], [198, 204], [188, 228], [176, 238], [170, 228], [176, 198], [170, 166], [178, 138], [176, 114],
  ])
  for (const lock of [lockL, lockR]) {
    const isLeft = lock === lockL
    ctx.fillStyle = '#4a2812'
    ctx.fill(lock)
    ctx.save()
    ctx.clip(lock)
    const rngL = mulberry32(isLeft ? 111 : 222)
    // (Glanz entsteht allein durch die hellen Einzelstraehnen unten)
    for (let i = 0; i < 170; i++) {
      const x = isLeft ? 62 + rngL() * 26 : 172 + rngL() * 26
      const y = 108 + rngL() * 118
      const c = rngL()
      ctx.strokeStyle =
        c > 0.58 ? rgba('#d09a5c', 0.5) : c > 0.28 ? rgba('#1d0d04', 0.45) : rgba('#e5b57e', 0.32)
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + (rngL() - 0.5) * 10, y + 16, x + (rngL() - 0.5) * 14, y + 30 + rngL() * 20)
      ctx.stroke()
    }
    ctx.restore()
  }
}

// ---------- Portraet 3: Albert Einstein (beruehmte Person) ----------

function paintEinstein(ctx) {
  const cfg = {
    seed: 303,
    bg: '#40463f',
    bgLight: '#717a6c',
    skin: '#d8ab8a',
    skinLight: '#ecc9a8',
    skinShadow: '#a17655',
    skinDeep: '#7d5738',
    blush: '#c27a58',
    blushAlpha: 0.3,
    facePts: [
      [124, 46], [90, 60], [73, 94], [74, 130], [88, 164], [108, 193], [132, 202],
      [158, 192], [178, 164], [188, 126], [183, 84], [154, 54],
    ],
    lightFrom: [180, 55],
    farSideX: 86,
    nearCheek: [156, 140],
    templeFar: [84, 90],
    templeNear: [176, 92],
    blushL: [100, 144],
    blushR: [160, 142],
    chin: [130, 192],
    cloth: '#38383a',
    clothDark: '#202021',
    clothLight: '#5c5c5e',
    neckline: 'sweater-v',
    neckShadowX: 140,
  }
  paintBase(ctx, cfg)

  // Wilder weisser Haarkranz (stachelige Silhouette)
  const rngHalo = mulberry32(195)
  const haloPts = []
  const haloCx = 128
  const haloCy = 96
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2
    // Unten schliessen die Seitenhaare enger an den Kopf an
    const bottomBias = Math.sin(a) > 0.35 ? 0.66 : 1
    const spiky = i % 2 === 0 ? 1.04 + rngHalo() * 0.3 : 0.9 + rngHalo() * 0.1
    const rx = 88 * spiky * bottomBias
    const ry = 68 * spiky * (Math.sin(a) > 0 ? bottomBias : 1)
    haloPts.push([haloCx + Math.cos(a) * rx, haloCy + Math.sin(a) * ry])
  }
  const halo = smoothPath(ctx, haloPts)
  const haloG = ctx.createLinearGradient(40, 10, 220, 160)
  haloG.addColorStop(0, '#f2eee2')
  haloG.addColorStop(0.5, '#cfc9b8')
  haloG.addColorStop(1, '#9d978a')
  ctx.fillStyle = haloG
  ctx.fill(halo)
  // Straehnen aus dem Kranz heraus
  ctx.save()
  ctx.clip(halo)
  const rngS = mulberry32(4711)
  for (let i = 0; i < 420; i++) {
    const a = rngS() * Math.PI * 2
    const r0 = 30 + rngS() * 42
    const x0 = haloCx + Math.cos(a) * r0
    const y0 = haloCy + Math.sin(a) * r0 * 0.82
    const len = 18 + rngS() * 42
    const c = rngS()
    ctx.strokeStyle =
      c > 0.62 ? rgba('#ffffff', 0.55) : c > 0.3 ? rgba('#8f8a7c', 0.5) : rgba('#5d594f', 0.4)
    ctx.lineWidth = rngS() > 0.8 ? 2 : 1.1
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x0 + Math.cos(a + (rngS() - 0.5) * 0.5) * len, y0 + Math.sin(a + (rngS() - 0.5) * 0.5) * len * 0.85)
    ctx.stroke()
  }
  ctx.restore()

  drawClothingAndNeck(ctx, cfg)

  // Abstehende Ohren
  drawEar(ctx, 68, 132, 26, 40, cfg.skin, cfg.skinShadow, cfg.skinLight, -1)
  drawEar(ctx, 191, 130, 26, 40, cfg.skin, cfg.skinShadow, cfg.skinLight, 1)

  const face = paintFaceBase(ctx, cfg)

  // Glänzend hohe Stirn (Glatze)
  softBlob(ctx, 134, 66, 40, 18, cfg.skinLight, 0.55)
  // Stirnfalten (kurz und weich)
  stroke(ctx, [[100, 81], [126, 75], [154, 80]], rgba(cfg.skinDeep, 0.32), 1.7)
  stroke(ctx, [[104, 92], [126, 87], [150, 91]], rgba(cfg.skinDeep, 0.26), 1.5)
  stroke(ctx, [[104, 102], [126, 98], [148, 101]], rgba(cfg.skinDeep, 0.22), 1.3)
  // Zornes-/Sorgenfalte zwischen den Brauen
  stroke(ctx, [[120, 100], [121, 112]], rgba(cfg.skinDeep, 0.45), 1.8)
  stroke(ctx, [[133, 100], [132, 112]], rgba(cfg.skinDeep, 0.45), 1.8)

  const rngF = mulberry32(1910)
  // Buschige weisse Brauen
  drawBrow(ctx, 80, 110, 117, 13, '#efeadb', '#b7b1a0', rngF, 0.12)
  drawBrow(ctx, 137, 108, 174, 13, '#efeadb', '#b7b1a0', rngF, 0.16)
  // Tiefliegende freundliche Augen, leicht nach links blickend
  drawEye(ctx, 100, 121, 35, 13.5, { iris: '#5a4a2f', socket: cfg.skinShadow, lookX: -0.35, deep: true })
  drawEye(ctx, 151, 119, 37, 14, { iris: '#5a4a2f', socket: cfg.skinShadow, lookX: -0.3, deep: true })
  // Traenenbeutel / Augenringe
  softBlob(ctx, 100, 132, 17, 7, cfg.skinShadow, 0.32)
  softBlob(ctx, 151, 130, 18, 7, cfg.skinShadow, 0.3)
  // Kraehenfuesse
  stroke(ctx, [[116, 118], [124, 114]], rgba(cfg.skinDeep, 0.35), 1.3)
  stroke(ctx, [[116, 122], [125, 123]], rgba(cfg.skinDeep, 0.3), 1.3)
  stroke(ctx, [[136, 116], [128, 112]], rgba(cfg.skinDeep, 0.35), 1.3)
  stroke(ctx, [[136, 121], [128, 122]], rgba(cfg.skinDeep, 0.3), 1.3)

  // Breitere aeltere Nase mit roetlicher Spitze
  drawNose(ctx, {
    bridgeX: 127, bridgeY: 118, tipX: 124, tipY: 155, w: 38,
    shadow: cfg.skinShadow, light: cfg.skinLight, deep: cfg.skinDeep, shadowSide: 1,
  })
  softBlob(ctx, 124, 152, 16, 10, '#c47a58', 0.34)

  // Tiefe Nasolabialfalten
  stroke(ctx, [[106, 158], [96, 172], [98, 186]], rgba(cfg.skinDeep, 0.5), 2.2)
  stroke(ctx, [[106, 158], [103, 172], [104, 185]], rgba(cfg.skinLight, 0.4), 1.4)
  stroke(ctx, [[146, 158], [157, 172], [156, 186]], rgba(cfg.skinDeep, 0.5), 2.2)
  stroke(ctx, [[146, 158], [150, 172], [150, 185]], rgba(cfg.skinLight, 0.4), 1.4)

  // Buschiger Schnurrbart (zwei Fluegel) ueber dem Mund
  const mustacheL = smoothPath(ctx, [
    [126, 164], [108, 160], [92, 164], [88, 174], [98, 182], [114, 182], [124, 176],
  ])
  const mustacheR = smoothPath(ctx, [
    [126, 164], [144, 160], [161, 164], [165, 174], [155, 183], [138, 183], [128, 176],
  ])
  for (const m of [mustacheL, mustacheR]) {
    const mg = ctx.createLinearGradient(90, 158, 165, 186)
    mg.addColorStop(0, '#e8e3d3')
    mg.addColorStop(1, '#a8a294')
    ctx.fillStyle = mg
    ctx.fill(m)
    ctx.save()
    ctx.clip(m)
    const rngM = mulberry32(m === mustacheL ? 314 : 271)
    for (let i = 0; i < 160; i++) {
      const x = 88 + rngM() * 78
      const y = 159 + rngM() * 24
      const c = rngM()
      ctx.strokeStyle = c > 0.6 ? rgba('#ffffff', 0.65) : c > 0.3 ? rgba('#8f8a7c', 0.55) : rgba('#5d594f', 0.45)
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (rngM() - 0.5) * 7, y + 5 + rngM() * 7)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Laecheln unter dem Schnurrbart
  drawMouth(ctx, 127, 185, 44, { lip: '#a96a52', dark: cfg.skinDeep, smile: 0.65 })
  // Kinnfalte
  stroke(ctx, [[114, 196], [127, 199], [142, 196]], rgba(cfg.skinDeep, 0.3), 1.5)

  skinGrain(ctx, face, 999, 460, cfg.skinShadow, cfg.skinLight, 0.07)
  // Altersflecken an Den Waangen
  const rngAge = mulberry32(202)
  for (let i = 0; i < 12; i++) {
    blob(ctx, 86 + rngAge() * 86, 126 + rngAge() * 44, 1.6 + rngAge() * 1.6, 1.3 + rngAge(), rgba('#8a5a34', 0.3))
  }

  // Einzelne Haarsträhnen an den Schläfen, die in den Kranz übergehen
  const rngSide = mulberry32(808)
  for (let i = 0; i < 46; i++) {
    const right = i > 23
    const x = right ? 168 + rngSide() * 14 : 72 + rngSide() * 14
    const y = 78 + rngSide() * 34
    ctx.strokeStyle = rngSide() > 0.5 ? rgba('#f4f0e2', 0.75) : rgba('#a39d8d', 0.6)
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(
      x + (right ? 8 : -8) + (rngSide() - 0.5) * 6,
      y - 14,
      x + (right ? 15 : -15) + (rngSide() - 0.5) * 8,
      y - 24 - rngSide() * 12,
    )
    ctx.stroke()
  }
}

// ---------- Nachbearbeitung: Farbreduktion (Pixel-Look) ----------

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

export function quantizePixels(ctx, w, h, step = 17) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4
      const dither = (BAYER[y & 3][x & 3] / 16 - 0.5) * step * 0.25
      for (let c = 0; c < 3; c++) {
        const v = d[idx + c] + dither
        d[idx + c] = Math.max(0, Math.min(255, Math.round(v / step) * step))
      }
    }
  }
  ctx.putImageData(img, 0, 0)
}

function finish(ctx, seed) {
  // dezente Vignette, danach Haertierung zu Pixelstufen
  const v = ctx.createRadialGradient(128, 118, 90, 128, 128, 205)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, 256, 256)
  quantizePixels(ctx, 256, 256, 19)
}

export const PORTRAITS = [
  {
    id: 'mann',
    label: 'Mann',
    name: 'Mann',
    detail: 'Kurzhaar-Frisur · Bartschatten · 3/4-Ansicht nach links',
    paint: paintMan,
  },
  {
    id: 'frau',
    label: 'Frau',
    name: 'Frau',
    detail: 'Langes Haar · Sommersprossen · 3/4-Ansicht nach rechts',
    paint: paintWoman,
  },
  {
    id: 'einstein',
    label: 'Albert Einstein',
    name: 'Albert Einstein',
    detail: 'Berühmte Person · Physiker · wilder Haarkranz & Schnurrbart',
    paint: paintEinstein,
  },
]

export function renderPortrait(canvas, portrait) {
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 256, 256)
  portrait.paint(ctx)
  finish(ctx, portrait.id.length * 131)
}
