const projects = [
  {
    id: "chappie",
    name: "CHAPPiE",
    category: "ki",
    categoryLabel: "KI",
    featured: true,
    tagline: "Mein Versuch, eine Simulation eines denkenden Lebewesens zu erschaffen.",
    description:
      "Experimentelle lokale KI-Architektur mit Gedächtnis, Emotionen, Reasoning und autonomem Lernen.",
    detail:
      "CHAPPiE läuft bewusst nicht nur in der Cloud. Die Architektur verbindet Gedächtnis, Emotionen und eigenes Schlussfolgern, damit aus einem Chatbot ein System wird, das sich über die Zeit verändert. Dazu gehört auch die Weiterentwicklung zur Activation-Steering-Forschung, bei der Layerposition, Steuerungsstärke und Antwortqualität lokaler Modelle untersucht werden.",
    language: "Python",
    stars: 4,
    note: "Größtes Forschungsprojekt",
    links: [
      { label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/CHAPPiE" },
      { label: "Live-Version öffnen", href: "https://017pixel.github.io/CHAPPiE/" },
      { label: "Activation Steering", href: "https://github.com/017pixel/chappie-activation-steering" },
    ],
  },
  {
    id: "dailyquest-next",
    name: "DailyQuest Next",
    category: "web",
    categoryLabel: "Web-App",
    tagline: "Die neue Version meiner Fitness-PWA, mit Cloud Sync.",
    description:
      "Besseres Design, Cloud Sync und optimierter Ablauf. Eines meiner Hauptprojekte zurzeit.",
    detail:
      "DailyQuest Next ist der Neustart des ursprünglichen Projekts: gleiches Spielprinzip gegen den inneren Schweinehund, aber mit eigenem Design, Sync über Geräte hinweg und einem Aufbau, der auf dem Handy schnell startet. Die PWA lässt sich wie eine App nutzen, ohne Installation über einen Store.",
    language: "Web-App",
    stars: null,
    note: "Aktuelles Hauptprojekt",
    links: [
      { label: "PWA öffnen", href: "https://dailyquest-next.vercel.app/" },
      { label: "Landingpage ansehen", href: "https://dailyquest-next.vercel.app/landing-page" },
    ],
  },
  {
    id: "dailyquest",
    name: "DailyQuest",
    category: "web",
    categoryLabel: "Web-App",
    tagline: "Sport Tracker nach dem Vorbild von Solo Leveling – täglich, gamified, personalisierbar.",
    description:
      "Gamifizierte Fitness-PWA mit täglichen Übungen. 1. Platz bei Jugend forscht Regional plus Sonderpreis Digitalisierung.",
    detail:
      "Die erste Version von DailyQuest macht aus täglichen Übungen ein Spiel: Aufgaben, Fortschritt und Belohnungen nach dem Muster von Solo Leveling. Bei Jugend forscht erreichte das Projekt den 1. Platz im Regionalwettbewerb und erhielt zusätzlich den Sonderpreis Digitalisierung.",
    language: "JavaScript",
    stars: 6,
    forks: 1,
    note: "1. Platz bei Jugend forscht Regional",
    links: [
      { label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/DailyQuest" },
      { label: "PWA öffnen", href: "https://017pixel.github.io/DailyQuest/" },
    ],
  },
  {
    id: "wrapt",
    name: "Wrapt",
    category: "web",
    categoryLabel: "Entwicklungswerkzeug",
    tagline: "Eine Entwicklungs-Workbench im Browser, selbst gehostet und privat.",
    description:
      "Editor, PTY-Terminals, KI-CLIs, Orbit-Canvas und Tech-News in einer Oberfläche – privat über Tailscale erreichbar.",
    detail:
      "Wrapt bündelt, was ich täglich zum Bauen brauche: Projekte, Terminals, Editoren und Coding-Agents in einer selbst gehosteten Workbench. Weil sie auf dem eigenen Server läuft und nur privat über Tailscale erreichbar ist, bleibt die Kontrolle bei mir statt bei einem fremden Dienst.",
    language: "TypeScript",
    stars: 3,
    note: "React, Fastify, Tailscale",
    links: [{ label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/Wrapt" }],
  },
  {
    id: "sandbox-zerstoerer",
    name: "Sandbox-Zerstörer",
    category: "experiment",
    categoryLabel: "Simulation",
    tagline: "Physikbasierte Sandbox-Simulation im Browser.",
    description:
      "Eine Sandbox zum Bauen, Zerstören und Experimentieren mit Physik – als Web-App spielbar.",
    detail:
      "Der Sandbox-Zerstörer ist mein spielerisches Gegenstück zur KI-Forschung: physikbasierte Simulation, bei der man Sachen stapelt, umwirft und kaputt gehen lässt. Klein gebaut, aber komplett im Browser, ohne Installation.",
    language: "JavaScript",
    stars: 2,
    note: "Physik-Simulation",
    links: [
      { label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/Sandbox--Zerstoerer" },
      { label: "Landingpage ansehen", href: "https://sandbox-zerstoerer.vercel.app/landing-page" },
    ],
  },
  {
    id: "bred",
    name: "Bred",
    category: "ki",
    categoryLabel: "KI",
    tagline: "Schlichte KI-Chat-Oberfläche für eigene API-Keys.",
    description:
      "Clean AI Chatbot UI, bei der die API-Keys bei der Nutzerin oder dem Nutzer bleiben.",
    detail:
      "Bred ist eine bewusst schlanke Chat-Oberfläche: keine Konten, keine fremden Server dazwischen, nur die eigenen API-Keys und ein Chat-Fenster, das auf die Antworten schaut statt auf Dekoration.",
    language: "JavaScript",
    stars: 2,
    note: "Eigene API-Keys",
    links: [{ label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/Bred" }],
  },
  {
    id: "lifetime",
    name: "Lifetime",
    category: "experiment",
    categoryLabel: "Web-App",
    tagline: "Zeigt deine Lebenszeit in Echtzeit.",
    description:
      "Eine PWA, die Lebenszeit als laufende Zahl darstellt – gebaut mit React, TypeScript und Vite.",
    detail:
      "Lifetime macht Zeit sichtbar: Jede Sekunde zählt sichtbar mit. Das Projekt ist klein, aber es zeigt die andere Seite meiner Arbeit – eine ruhige, ehrliche Oberfläche statt noch mehr Funktionen.",
    language: "TypeScript",
    stars: null,
    note: "React, TypeScript, Vite",
    links: [{ label: "Code auf GitHub ansehen", href: "https://github.com/017pixel/Lifetime" }],
  },
];

const listEl = document.getElementById("project-list");
const emptyEl = document.getElementById("empty-state");
const countEl = document.getElementById("result-count");
const searchEl = document.getElementById("project-search");
const filterButtons = [...document.querySelectorAll(".filter")];
const resetButton = document.getElementById("reset-filters");

let activeFilter = "alle";

function matches(project) {
  const query = searchEl.value.trim().toLocaleLowerCase("de");
  const haystack = [
    project.name,
    project.tagline,
    project.description,
    project.detail,
    project.language,
    project.categoryLabel,
    project.note || "",
  ]
    .join(" ")
    .toLocaleLowerCase("de");

  const inCategory = activeFilter === "alle" || project.category === activeFilter;
  return inCategory && (!query || haystack.includes(query));
}

function render() {
  const visible = projects.filter(matches);
  listEl.replaceChildren();

  for (const project of visible) {
    const article = document.createElement("article");
    article.className = project.featured ? "project is-featured" : "project";

    const main = document.createElement("div");
    main.className = "project-main";

    const textWrap = document.createElement("div");
    const heading = document.createElement("h3");
    heading.textContent = project.name;
    const description = document.createElement("p");
    description.className = "project-description";
    description.textContent = project.featured ? project.description : project.tagline;

    const meta = document.createElement("p");
    meta.className = "project-meta";
    const metaParts = [project.categoryLabel, project.language];
    if (project.stars !== null) metaParts.push(`${project.stars} Sterne auf GitHub`);
    if (project.forks) metaParts.push(`${project.forks} Fork`);
    for (const part of metaParts) {
      const span = document.createElement("span");
      span.textContent = part;
      meta.append(span);
    }
    if (project.note) {
      const note = document.createElement("span");
      note.className = "project-since";
      note.textContent = project.note;
      meta.append(note);
    }

    textWrap.append(heading, description, meta);

    const detailsId = `details-${project.id}`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "details-button";
    button.textContent = "Details";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", detailsId);

    const details = document.createElement("div");
    details.className = "project-details";
    details.id = detailsId;
    details.hidden = true;

    const detailText = document.createElement("p");
    detailText.textContent = project.featured
      ? `${project.tagline} ${project.detail}`
      : `${project.description} ${project.detail}`;

    const links = document.createElement("div");
    links.className = "project-links";
    for (const link of project.links) {
      const anchor = document.createElement("a");
      anchor.href = link.href;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      anchor.textContent = link.label;
      links.append(anchor);
    }
    details.append(detailText, links);

    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!open));
      button.textContent = open ? "Details" : "Weniger anzeigen";
      details.hidden = open;
    });

    main.append(textWrap, button);
    article.append(main, details);
    listEl.append(article);
  }

  emptyEl.hidden = visible.length > 0;
  countEl.textContent =
    visible.length === 1
      ? "1 Projekt wird angezeigt"
      : `${visible.length} Projekte werden angezeigt`;
}

function setFilter(filter) {
  activeFilter = filter;
  for (const button of filterButtons) {
    const isActive = button.dataset.filter === filter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
  render();
}

for (const button of filterButtons) {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
}

searchEl.addEventListener("input", render);

resetButton.addEventListener("click", () => {
  searchEl.value = "";
  setFilter("alle");
  searchEl.focus();
});

render();
