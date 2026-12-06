// Kleiner Smoke-Test: führt src/main.js mit einem minimalen DOM-Ersatz aus.
// Prüft, dass die Galerie aufgebaut wird und die Dialog-Steuerung nicht abstürzt.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.attributes = {};
    this.className = '';
    this.textContent = '';
    this.open = false;
  }

  append(...children) {
    this.children.push(...children);
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  getContext() {
    return { putImageData() {}, drawImage() {}, clearRect() {} };
  }

  showModal() {
    this.open = true;
  }

  close() {
    this.open = false;
  }

  fire(type, event = {}) {
    for (const fn of this.listeners[type] ?? []) fn(event);
  }
}

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  },
  createElement(tag) {
    return new Element(tag);
  },
};
globalThis.ImageData = class ImageData {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
};

await import('../src/main.js');

const gallery = document.getElementById('gallery');
const dialog = document.getElementById('lightbox');
const cards = gallery.children;
if (cards.length !== 3) throw new Error(`Erwartet: 3 Karten, gefunden: ${cards.length}`);

cards[0].fire('click');
if (!dialog.open) throw new Error('Dialog wurde nicht geöffnet');
if (document.getElementById('lightbox-name').textContent !== 'Der Mann') throw new Error('Falscher Name im Dialog');

document.getElementById('next').fire('click');
if (document.getElementById('lightbox-name').textContent !== 'Die Frau') throw new Error('Weiter-Schalten fehlgeschlagen');

document.getElementById('prev').fire('click');
document.getElementById('prev').fire('click');
if (document.getElementById('lightbox-name').textContent !== 'Albert Einstein') throw new Error('Umlauf fehlgeschlagen');

document.getElementById('close').fire('click');
if (dialog.open) throw new Error('Dialog wurde nicht geschlossen');

console.log('Smoke-Test bestanden: 3 Karten, Dialog öffnet, wechselt und schließt.');
