// KSOS — Portail de jeux (app.js)
"use strict";

const SVG_NS = "http://www.w3.org/2000/svg";
const AVATAR_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='32' fill='%2312101d'/%3E%3Cpath d='M32 34c8.3 0 15 6.7 15 15H17c0-8.3 6.7-15 15-15zm0-18a9 9 0 110 18 9 9 0 010-18z' fill='%239b98ad'/%3E%3C/svg%3E";

const THEME_KEY = "theme";
const NEW_ITEM_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;
// Dimensions des captures dans assets/shots (ratio 16:10)
const SHOT_WIDTH = 1280;
const SHOT_HEIGHT = 800;

function clearElement(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function safeExternalUrl(url) {
  try {
    const parsed = new URL(url, window.location.href);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch (_) {}
  return "#";
}

// N'accepte que des chemins relatifs internes au site (pas d'URL externe).
function safeLocalImagePath(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(trimmed)) return null;
  return trimmed;
}

function parseItemDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(timestamp);
}

function isRecent(timestamp) {
  return timestamp !== null && Date.now() - timestamp <= NEW_ITEM_THRESHOLD_MS;
}

function pluralize(count, singular) {
  if (count <= 1) return `${count} ${singular}`;
  const exceptions = { jeu: "jeux" };
  return `${count} ${exceptions[singular] || `${singular}s`}`;
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function createGithubIcon() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute(
    "d",
    "M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22",
  );
  svg.appendChild(path);
  return svg;
}

function createMemberBadge(member) {
  const username = /^[a-zA-Z0-9-]{1,39}$/.test(member.github)
    ? member.github
    : null;

  const link = document.createElement("a");
  link.href = username ? `https://github.com/${username}` : "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = "member-pill";

  const avatar = document.createElement("span");
  avatar.className = "member-avatar";

  const img = document.createElement("img");
  img.src = username ? `https://github.com/${username}.png` : AVATAR_FALLBACK;
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.width = 30;
  img.height = 30;
  img.addEventListener("error", () => { img.src = AVATAR_FALLBACK; }, { once: true });
  avatar.appendChild(img);

  const name = document.createElement("span");
  name.textContent = member.name || "Membre";

  link.appendChild(avatar);
  link.appendChild(name);
  return link;
}

// Visuel de carte : capture d'écran du jeu si disponible, sinon tuile emoji.
function createShot(item, eager) {
  const figure = document.createElement("figure");
  figure.className = "card-shot";
  const emoji = item.icon || "🧩";

  const showFallback = () => {
    figure.classList.add("card-shot--fallback");
    clearElement(figure);
    const big = document.createElement("span");
    big.className = "card-shot-emoji";
    big.setAttribute("aria-hidden", "true");
    big.textContent = emoji;
    figure.appendChild(big);
  };

  const src = safeLocalImagePath(item.image);
  if (!src) {
    showFallback();
    return figure;
  }

  const img = document.createElement("img");
  img.src = src;
  img.alt = item.imageAlt || `Aperçu du jeu ${item.title || ""}`.trim();
  img.width = SHOT_WIDTH;
  img.height = SHOT_HEIGHT;
  img.loading = eager ? "eager" : "lazy";
  img.decoding = "async";
  if (eager) img.fetchPriority = "high";
  img.addEventListener("error", showFallback, { once: true });
  figure.appendChild(img);

  // Pastille emoji discrète par-dessus la capture (identité du jeu)
  const chip = document.createElement("span");
  chip.className = "card-icon";
  chip.setAttribute("aria-hidden", "true");
  chip.textContent = emoji;
  figure.appendChild(chip);

  return figure;
}

function createCard(item, { featured = false, eager = false } = {}) {
  const card = document.createElement("article");
  card.className = featured ? "card card--featured" : "card";

  const actionLabel = "Jouer";
  const titleText = item.title || "Jeu";

  const shot = createShot(item, eager);
  if (featured) {
    const flag = document.createElement("span");
    flag.className = "card-flag";
    flag.textContent = "À la une";
    shot.appendChild(flag);
  }
  card.appendChild(shot);

  const content = document.createElement("div");
  content.className = "card-content";

  const top = document.createElement("div");
  top.className = "card-top";

  const titleWrap = document.createElement("div");
  titleWrap.className = "card-titlewrap";

  const heading = document.createElement("h3");
  heading.className = "card-heading";

  const titleLink = document.createElement("a");
  titleLink.href = safeExternalUrl(item.url);
  titleLink.target = "_blank";
  titleLink.rel = "noopener noreferrer";
  titleLink.className = "card-title";
  titleLink.textContent = titleText;
  titleLink.title = `${actionLabel} ${titleText}`;
  heading.appendChild(titleLink);

  const author = document.createElement("p");
  author.className = "card-author";
  author.textContent = `par ${item.author || "inconnu"}`;

  titleWrap.appendChild(heading);
  titleWrap.appendChild(author);

  const meta = document.createElement("div");
  meta.className = "card-meta";

  const badge = document.createElement("span");
  badge.className = "card-badge";
  badge.textContent = item.tagText || "Jeu";
  meta.appendChild(badge);

  // Date discrète + état « Nouveau »
  const created = parseItemDate(item.createdAt);
  if (created !== null) {
    const recent = isRecent(created);
    const datePill = document.createElement("span");
    datePill.className = recent ? "card-date is-new" : "card-date";
    datePill.textContent = recent ? "Nouveau" : formatDate(created);
    meta.appendChild(datePill);
  }

  top.appendChild(titleWrap);
  top.appendChild(meta);
  content.appendChild(top);

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = item.desc || "";
  content.appendChild(desc);

  const bottom = document.createElement("div");
  bottom.className = "card-bottom";

  // Infos pratiques (nombre de joueurs) à la place des tags techniques redondants
  if (item.players) {
    const facts = document.createElement("div");
    facts.className = "card-facts";
    const players = document.createElement("span");
    players.className = "card-fact";
    players.textContent = item.players;
    facts.appendChild(players);
    bottom.appendChild(facts);
  }

  const links = document.createElement("div");
  links.className = "card-links";

  const playLink = document.createElement("a");
  playLink.href = safeExternalUrl(item.url);
  playLink.target = "_blank";
  playLink.rel = "noopener noreferrer";
  playLink.className = "card-link card-link--primary";
  playLink.setAttribute("aria-label", `${actionLabel} ${titleText}`);
  playLink.title = `${actionLabel} ${titleText}`;
  playLink.textContent = `${actionLabel} →`;

  const codeLink = document.createElement("a");
  codeLink.href = safeExternalUrl(item.github);
  codeLink.target = "_blank";
  codeLink.rel = "noopener noreferrer";
  codeLink.className = "card-link";
  codeLink.setAttribute("aria-label", `Voir le code de ${titleText}`);
  codeLink.title = `Voir le code de ${titleText}`;
  codeLink.appendChild(createGithubIcon());
  codeLink.appendChild(document.createTextNode("Code"));

  links.appendChild(playLink);
  links.appendChild(codeLink);
  bottom.appendChild(links);
  content.appendChild(bottom);

  card.appendChild(content);
  return card;
}

// Jeu mis en avant : le plus récent (en cas d'égalité, le dernier de la liste).
function findFeatured(games) {
  let best = null;
  let bestTime = -Infinity;
  games.forEach((item) => {
    const created = parseItemDate(item.createdAt);
    if (created !== null && created >= bestTime) {
      bestTime = created;
      best = item;
    }
  });
  return best;
}

function sortGames(games, featured, sortKey) {
  const others = games.filter((item) => item !== featured);
  others.sort((a, b) => {
    if (sortKey === "az") {
      return String(a.title || "").localeCompare(String(b.title || ""), "fr", {
        sensitivity: "base",
      });
    }
    const dateA = parseItemDate(a.createdAt) ?? 0;
    const dateB = parseItemDate(b.createdAt) ?? 0;
    return dateB - dateA;
  });
  return featured && games.includes(featured) ? [featured, ...others] : others;
}

function matchesQuery(item, query) {
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = normalizeText(
    [
      item.title,
      item.desc,
      item.author,
      item.tagText,
      item.players,
      ...(Array.isArray(item.techs) ? item.techs : []),
    ].join(" "),
  );
  return tokens.every((token) => haystack.includes(token));
}

let themeMode = "auto";
const themeMedia = window.matchMedia("(prefers-color-scheme: light)");

function resolvedTheme() {
  return themeMode === "light" || (themeMode === "auto" && themeMedia.matches)
    ? "light"
    : "dark";
}

function applyTheme() {
  const theme = resolvedTheme();
  document.documentElement.setAttribute("data-theme", theme);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#f5f6fb" : "#08080d");

  const toggle = document.getElementById("theme-toggle");
  if (toggle) {
    const labels = {
      auto: "Thème automatique — cliquer pour le thème clair",
      light: "Thème clair — cliquer pour le thème sombre",
      dark: "Thème sombre — cliquer pour le thème automatique",
    };
    toggle.textContent = themeMode === "auto" ? "🌓" : themeMode === "light" ? "☀️" : "🌙";
    toggle.setAttribute("aria-label", labels[themeMode]);
    toggle.title = labels[themeMode];
    toggle.dataset.themeMode = themeMode;
  }
}

function initTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY) || localStorage.getItem("ksos-theme");
    if (stored === "light" || stored === "dark" || stored === "auto") themeMode = stored;
  } catch (_) {}

  applyTheme();
  themeMedia.addEventListener("change", applyTheme);

  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    themeMode = themeMode === "auto" ? "light" : themeMode === "light" ? "dark" : "auto";
    try {
      localStorage.setItem(THEME_KEY, themeMode);
      localStorage.removeItem("ksos-theme");
    } catch (_) {}
    applyTheme();
  });
}

function initSpotlight() {
  const glow = document.querySelector(".cursor-glow");
  if (!glow) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let frame = 0;
  let x = 0;
  let y = 0;

  window.addEventListener(
    "mousemove",
    (event) => {
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        document.documentElement.style.setProperty("--mx", `${x}px`);
        document.documentElement.style.setProperty("--my", `${y}px`);
      });
    },
    { passive: true },
  );
}

async function init() {
  const membersContainer = document.getElementById("members-container");
  const gamesContainer = document.getElementById("games-container");
  const gamesCount = document.getElementById("games-count");
  const footerLinks = document.getElementById("footer-links");
  const currentYear = document.getElementById("current-year");
  const searchInput = document.getElementById("games-search");
  const filtersContainer = document.getElementById("member-filters");
  const sortSelect = document.getElementById("games-sort");
  const randomBtn = document.getElementById("random-game");

  if (!gamesContainer || !currentYear) return;

  currentYear.textContent = String(new Date().getFullYear());

  let appData;
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw new Error("data.json injoignable");
    appData = await response.json();
  } catch (_) {
    clearElement(gamesContainer);

    const message = document.createElement("div");
    message.className = "empty-state";

    const text = document.createElement("p");
    text.className = "empty-message";
    text.textContent =
      window.location.protocol === "file:"
        ? "index.html a été ouvert directement : le navigateur bloque la lecture de data.json en file://. Lance un serveur local dans ce dossier (python -m http.server 8000) puis ouvre http://localhost:8000."
        : "Impossible de charger les données. Réessaie dans un instant.";

    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "retry-btn";
    retry.textContent = "Réessayer";
    retry.addEventListener("click", () => init());

    message.appendChild(text);
    message.appendChild(retry);
    gamesContainer.appendChild(message);
    return;
  }

  const members = Array.isArray(appData.members) ? appData.members : [];
  const games = Array.isArray(appData.games) ? appData.games : [];
  const featured = findFeatured(games);

  // Membres (hero)
  if (membersContainer) {
    members.forEach((member, index) => {
      const badge = createMemberBadge(member);
      badge.style.setProperty("--i", String(index));
      membersContainer.appendChild(badge);
    });
  }

  // Footer (liens GitHub directs)
  if (footerLinks) {
    members.forEach((member, index) => {
      if (index > 0) footerLinks.appendChild(document.createTextNode("·"));
      const link = document.createElement("a");
      link.href = safeExternalUrl(`https://github.com/${member.github || ""}`);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = member.name || "Membre";
      footerLinks.appendChild(link);
    });
  }

  const state = { query: "", member: "all", sort: "recent" };
  let visibleGames = [];
  let lastRandomUrl = null;

  function renderGames() {
    const filtered = games.filter((item) => {
      const authorMatch =
        state.member === "all" ||
        String(item.author || "").toLowerCase() === state.member.toLowerCase();
      return authorMatch && matchesQuery(item, state.query);
    });
    visibleGames = sortGames(filtered, featured, state.sort);

    clearElement(gamesContainer);

    if (visibleGames.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const text = document.createElement("p");
      text.className = "empty-message";
      text.textContent = "Aucun jeu ne correspond à cette recherche.";
      const reset = document.createElement("button");
      reset.type = "button";
      reset.className = "retry-btn";
      reset.textContent = "Réinitialiser les filtres";
      reset.addEventListener("click", () => {
        state.query = "";
        state.member = "all";
        if (searchInput) searchInput.value = "";
        syncChips();
        renderGames();
      });
      empty.appendChild(text);
      empty.appendChild(reset);
      gamesContainer.appendChild(empty);
    } else {
      visibleGames.forEach((item, index) => {
        const card = createCard(item, {
          featured: item === featured,
          eager: index === 0,
        });
        card.style.setProperty("--i", String(index));
        gamesContainer.appendChild(card);
      });
    }

    if (gamesCount) {
      const shown = visibleGames.length;
      gamesCount.textContent =
        shown === games.length
          ? pluralize(games.length, "jeu")
          : `${pluralize(shown, "jeu")} sur ${games.length}`;
    }
    if (randomBtn) randomBtn.disabled = visibleGames.length === 0;
  }

  // Filtres par membre
  function syncChips() {
    if (!filtersContainer) return;
    filtersContainer.querySelectorAll(".chip").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.member === state.member));
    });
  }

  if (filtersContainer) {
    clearElement(filtersContainer);
    const options = [{ name: "Tous", member: "all" }, ...members.map((m) => ({ name: m.name, member: m.name }))];
    options.forEach((option) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dataset.member = option.member;
      chip.textContent = option.name;
      chip.setAttribute("aria-pressed", String(option.member === state.member));
      chip.addEventListener("click", () => {
        state.member = option.member;
        syncChips();
        renderGames();
      });
      filtersContainer.appendChild(chip);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.query = searchInput.value;
      renderGames();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      state.sort = sortSelect.value;
      renderGames();
    });
  }

  // Jeu au hasard parmi les jeux actuellement affichés
  if (randomBtn) {
    randomBtn.addEventListener("click", () => {
      if (visibleGames.length === 0) return;
      let pool = visibleGames;
      if (pool.length > 1 && lastRandomUrl) {
        pool = pool.filter((item) => item.url !== lastRandomUrl);
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const url = safeExternalUrl(pick.url);
      if (url === "#") return;
      lastRandomUrl = pick.url;
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
    });
  }

  renderGames();
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initSpotlight();
  init();
});
