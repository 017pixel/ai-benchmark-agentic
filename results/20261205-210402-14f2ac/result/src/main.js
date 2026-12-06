import { portraits } from './portraits.js';

const SIZE = 256;
const gallery = document.getElementById('gallery');
const dialog = document.getElementById('lightbox');
const lightCanvas = document.getElementById('lightbox-canvas');
const lightCtx = lightCanvas.getContext('2d');
const nameEl = document.getElementById('lightbox-name');
const metaEl = document.getElementById('lightbox-meta');
const prevButton = document.getElementById('prev');
const nextButton = document.getElementById('next');
const closeButton = document.getElementById('close');

const canvases = [];
let current = 0;

portraits.forEach((portrait, index) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'card';
  card.setAttribute('aria-label', `${portrait.name} in großer Ansicht öffnen`);

  const frame = document.createElement('span');
  frame.className = 'frame';

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Pixelporträt von ${portrait.name}`);
  const context = canvas.getContext('2d');
  context.putImageData(new ImageData(portrait.render(), SIZE, SIZE), 0, 0);
  canvases.push(canvas);

  frame.append(canvas);

  const caption = document.createElement('span');
  caption.className = 'caption';
  const label = document.createElement('strong');
  label.textContent = portrait.name;
  const meta = document.createElement('span');
  meta.textContent = '256 × 256';
  caption.append(label, meta);

  card.append(frame, caption);
  card.addEventListener('click', () => openLightbox(index));
  gallery.append(card);
});

function openLightbox(index) {
  current = (index + portraits.length) % portraits.length;
  lightCtx.clearRect(0, 0, SIZE, SIZE);
  lightCtx.drawImage(canvases[current], 0, 0);
  nameEl.textContent = portraits[current].name;
  metaEl.textContent = `256 × 256 Pixel · ${current + 1} / ${portraits.length}`;
  if (!dialog.open) dialog.showModal();
}

prevButton.addEventListener('click', () => openLightbox(current - 1));
nextButton.addEventListener('click', () => openLightbox(current + 1));
closeButton.addEventListener('click', () => dialog.close());

dialog.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') openLightbox(current - 1);
  if (event.key === 'ArrowRight') openLightbox(current + 1);
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
