# DOPPELTON

Webseite für ein fiktives Studio für Zweifarbdruck. Die gesamte sichtbare Gestaltung nutzt genau zwei Farben:

| Rolle  | HEX       | Verwendung                          |
| ------ | --------- | ----------------------------------- |
| Tinte  | `#101014` | Flächen, Schrift, Rahmen            |
| Signal | `#FF5C28` | Flächen, Schrift, Rahmen, Akzente   |

Keine weiteren Farben, keine Verläufe, keine Transparenz, keine Bilder mit zusätzlichen Farben. Ein Button tauscht die beiden Rollen, mehr nicht.

## Start

```bash
npm install
npm run dev
```

Danach `http://localhost:5173` öffnen (Port über `PORT` änderbar).

Es gibt keine Abhängigkeiten; `npm install` legt nur die Lockfile an, `npm run dev` startet einen kleinen statischen Server (`server.js`).
