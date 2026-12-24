// KSOS — Capture des aperçus de jeux (tools/capture.mjs)
// Ouvre chaque jeu listé dans data.json (champ "image") dans Chrome headless
// et enregistre la capture WebP correspondante. Zéro dépendance npm.
//
// Usage :
//   node tools/capture.mjs              # tous les jeux
//   node tools/capture.mjs redflag      # un ou plusieurs ids (sous-chaîne acceptée)
//
// Prérequis : Chrome ou Edge installé (ou variable CHROME_PATH).

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const VIEWPORT = { width: 1280, height: 800 };
const QUALITY = 80;
const DEFAULT_WAIT = 4500;

// Étapes spécifiques pour les jeux dont l'écran d'accueil n'est pas représentatif.
// Chaque étape : { eval: "code JS" } ou { wait: ms }.
const STEPS = {
  // CarDle (ex-VroomDle) : une modale de connexion masque le jeu au chargement.
  // On la masque pour la capture, puis on joue un essai (Ferrari F40) pour montrer la grille.
  "albarkun222-cardle": [
    { wait: 1200 },
    { eval: `(() => { const m = document.getElementById('authModal'); if (m) m.style.display = 'none'; })()` },
    {
      eval: `(() => {
        const input = document.querySelector('input[placeholder^="Tapez"]');
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        input.focus();
        setter.call(input, 'Ferrari');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`,
    },
    { wait: 500 },
    { eval: `document.querySelector('.suggestion')?.click()` },
    { wait: 2200 },
  ],
  // Top Ten : l'accueil (logo + créer/rejoindre un salon) est plus parlant que
  // la modale de règles qui s'ouvre automatiquement au bout de quelques secondes.
  "infinity974-top-ten": [{ wait: 2800 }],
  // AllVerse : l'accueil est vide, l'onglet TIRAGES montre les bannières du jeu.
  "albarkun222-allverse": [
    { wait: 1500 },
    {
      eval: `(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'TIRAGES');
        if (btn) btn.click();
      })()`,
    },
    { wait: 1400 },
  ],
};

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error("Chrome/Edge introuvable. Définis CHROME_PATH vers le binaire du navigateur.");
  }
  return found;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function launchChrome(profileDir) {
  const child = spawn(
    findChrome(),
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  return {
    child,
    async endpoint() {
      const portFile = path.join(profileDir, "DevToolsActivePort");
      for (let i = 0; i < 150; i++) {
        if (existsSync(portFile)) {
          const port = readFileSync(portFile, "utf8").split(/\r?\n/)[0].trim();
          if (port) return port;
        }
        await sleep(100);
      }
      throw new Error("Chrome n'a pas exposé son port de débogage.");
    },
  };
}

async function connect(port) {
  let wsUrl = null;
  for (let i = 0; i < 50 && !wsUrl; i++) {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`);
    const targets = await res.json();
    const page = targets.find((t) => t.type === "page");
    if (page) wsUrl = page.webSocketDebuggerUrl;
    else await sleep(100);
  }
  if (!wsUrl) throw new Error("Aucune cible de page trouvée dans Chrome.");

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message || "CDP error"}`));
      else resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  return { ws, send };
}

async function captureGame(send, game) {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await send("Page.navigate", { url: game.url });
  // Attendre la fin du chargement (readyState complete) puis les polices.
  for (let i = 0; i < 200; i++) {
    const { result } = await send("Runtime.evaluate", { expression: "document.readyState" });
    if (result?.value === "complete") break;
    await sleep(100);
  }
  await send("Runtime.evaluate", { expression: "document.fonts?.ready", awaitPromise: true });

  for (const step of STEPS[game.id] || []) {
    if (step.wait) await sleep(step.wait);
    if (step.eval) {
      const out = await send("Runtime.evaluate", { expression: step.eval, awaitPromise: true });
      if (out.exceptionDetails) {
        console.warn(`  étape ignorée pour ${game.id} : ${out.exceptionDetails.text}`);
      }
    }
  }
  if (!STEPS[game.id]) await sleep(DEFAULT_WAIT);

  const shot = await send("Page.captureScreenshot", { format: "webp", quality: QUALITY });
  const outPath = path.join(ROOT, game.image);
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, Buffer.from(shot.data, "base64"));
  return outPath;
}

async function main() {
  const filters = process.argv.slice(2);
  const data = JSON.parse(readFileSync(path.join(ROOT, "data.json"), "utf8"));
  const games = (data.games || []).filter(
    (g) => g.image && (filters.length === 0 || filters.some((f) => g.id.includes(f))),
  );

  if (games.length === 0) {
    console.log("Aucun jeu à capturer (vérifie les ids ou le champ 'image' dans data.json).");
    return;
  }

  const profileDir = mkdtempSync(path.join(tmpdir(), "ksos-capture-"));
  const chrome = launchChrome(profileDir);

  try {
    const port = await chrome.endpoint();
    const { ws, send } = await connect(port);

    for (const game of games) {
      try {
        const out = await captureGame(send, game);
        console.log(`✓ ${game.id} → ${path.relative(ROOT, out)}`);
      } catch (err) {
        console.error(`✗ ${game.id} : ${err.message}`);
      }
    }
    ws.close();
  } finally {
    chrome.child.kill();
    await sleep(300);
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
