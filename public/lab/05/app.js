"use strict";

const sites = {
  "obsidian-ridge": {
    lat: "44.1432", lon: "-121.7821",
    alt: "A snow-covered ridge rising above a sea of clouds at sunset"
  },
  "harbor-district": {
    lat: "51.50", lon: "0.01",
    alt: "Steel and glass towers seen from below under a gray sky"
  },
  "fog-valley": {
    lat: "37.81", lon: "-122.47",
    alt: "The Golden Gate Bridge crossing blue water under streaks of cloud"
  },
  "mesa-redonda": {
    lat: "34.05", lon: "-118.24",
    alt: "A path lined with dark trees receding into warm late light"
  },
  "steel-glass": {
    lat: "40.71", lon: "-74.00",
    alt: "Sunlight between the towers of a dense city skyline"
  }
};

const list = document.querySelector(".locations");
const buttons = [...list.querySelectorAll("button")];
const heroFrame = document.querySelector("#hero-frame");
const hero = document.querySelector("#hero");
const ridgeDetails = document.querySelector("#ridge-details");
const siteDetails = document.querySelector("#site-details");
const analysis = document.querySelector("#analysis");
const gear = document.querySelector("#gear");
const compact = window.matchMedia("(max-width: 1024px)");
const hover = window.matchMedia("(hover: hover)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let selected = "obsidian-ridge";
let photoToken = 0;

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
}

async function closeTopLayer(element) {
  if (!element.open) return;
  if (!supportsTopLayerExit()) {
    if (element.hasAttribute("data-closing")) return;
    element.setAttribute("data-closing", "");
    const animations = element.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map(a => a.finished)),
        new Promise(resolve => setTimeout(resolve, 600))
      ]);
    }
    if (!element.hasAttribute("data-closing")) return;
    element.removeAttribute("data-closing");
  }
  element.close();
}

function clearGhosts() {
  for (const ghost of heroFrame.querySelectorAll(".hero-ghost")) ghost.remove();
}

function animatePanel(panel) {
  if (reducedMotion.matches) return;
  panel.classList.remove("is-entering");
  void panel.offsetWidth;
  panel.classList.add("is-entering");
  panel.addEventListener("animationend", () => panel.classList.remove("is-entering"), { once: true });
}

// Decode before crossfading so rapid hover sweeps never flash a blank photo or race out of order.
async function showPhoto(id) {
  const token = ++photoToken;
  const src = "assets/" + id + ".jpg";
  const alt = sites[id].alt;
  const ghosts = heroFrame.querySelectorAll(".hero-ghost");
  const topSrc = ghosts.length ? ghosts[ghosts.length - 1].getAttribute("src") : hero.getAttribute("src");
  if (topSrc === src) return;

  const next = new Image();
  next.src = src;
  try {
    await next.decode();
  } catch {
    return;
  }
  if (token !== photoToken) return;

  if (reducedMotion.matches) {
    clearGhosts();
    hero.src = src;
    hero.alt = alt;
    return;
  }

  const existingGhosts = heroFrame.querySelectorAll(".hero-ghost");
  if (existingGhosts.length > 3) {
    for (let i = 0; i < existingGhosts.length - 3; i++) existingGhosts[i].remove();
  }

  const ghost = document.createElement("img");
  ghost.className = "hero-ghost";
  ghost.src = src;
  ghost.alt = "";
  ghost.width = 1200;
  ghost.height = 900;
  ghost.setAttribute("aria-hidden", "true");
  heroFrame.appendChild(ghost);
  hero.alt = alt;

  getComputedStyle(ghost).opacity;
  ghost.classList.add("is-visible");

  const animations = ghost.getAnimations();
  if (animations.length > 0) {
    await Promise.race([
      Promise.allSettled(animations.map(a => a.finished)),
      new Promise(resolve => setTimeout(resolve, 650))
    ]);
  }
  if (token !== photoToken) return;

  hero.src = src;
  try {
    await hero.decode();
  } catch {
    // Keep assigned src if decode rejects after ghost completion.
  }
  if (token === photoToken) clearGhosts();
}

function selectSite(button) {
  const nextId = button.dataset.site;
  const changed = nextId !== selected;
  selected = nextId;
  const site = sites[selected];
  const isRidge = selected === "obsidian-ridge";
  const name = button.querySelector(".location-name").textContent;
  const [profile, coordinates] = button.querySelector(".location-meta").textContent.split(" • ");

  for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
  document.querySelector("#site-name").textContent = isRidge ? "Obsidian Ridge" : name;
  ridgeDetails.hidden = !isRidge;
  siteDetails.hidden = isRidge;
  document.querySelector("#site-profile").textContent = profile;
  document.querySelector("#site-coordinates").textContent = coordinates;
  document.querySelector("#station").hidden = !isRidge;
  document.querySelector("#latitude").textContent = "LAT: " + site.lat;
  document.querySelector("#longitude").textContent = "LNG: " + site.lon;
  document.querySelector("#map-link").href =
    "https://www.openstreetmap.org/?mlat=" + site.lat + "&mlon=" + site.lon + "#map=14/" + site.lat + "/" + site.lon;
  if (changed) animatePanel(isRidge ? ridgeDetails : siteDetails);
  showPhoto(selected);

  if (compact.matches) {
    document.querySelector("#analysis-title").focus({ preventScroll: true });
    analysis.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
  }
}

for (const button of buttons) {
  button.addEventListener("pointerenter", () => {
    if (hover.matches) showPhoto(button.dataset.site);
  });
  button.addEventListener("focus", () => {
    if (button.matches(":focus-visible")) showPhoto(button.dataset.site);
  });
  button.addEventListener("click", () => selectSite(button));
}
list.addEventListener("pointerleave", () => showPhoto(selected));
list.addEventListener("focusout", event => {
  if (!list.contains(event.relatedTarget)) showPhoto(selected);
});

document.querySelector("#show-gear").addEventListener("click", () => {
  gear.removeAttribute("data-closing");
  if (!gear.open) gear.showModal();
});
gear.addEventListener("cancel", event => {
  event.preventDefault();
  closeTopLayer(gear);
});
gear.querySelector('form[method="dialog"]')?.addEventListener("submit", event => {
  event.preventDefault();
  closeTopLayer(gear);
});
gear.addEventListener("click", event => {
  if (event.target !== gear) return;
  const { left, right, top, bottom } = gear.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    closeTopLayer(gear);
  }
});

let dotFrame = 0;
let pointerX = 0;
let pointerY = 0;
function resetDotGrid() {
  if (dotFrame) {
    cancelAnimationFrame(dotFrame);
    dotFrame = 0;
  }
  document.body.style.setProperty("--dot-x", "0px");
  document.body.style.setProperty("--dot-y", "0px");
}
if (reducedMotion.matches) resetDotGrid();
reducedMotion.addEventListener("change", event => {
  if (event.matches) resetDotGrid();
});
document.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || reducedMotion.matches) return;
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (dotFrame) return;
  dotFrame = requestAnimationFrame(() => {
    document.body.style.setProperty("--dot-x", (pointerX / window.innerWidth * 20) + "px");
    document.body.style.setProperty("--dot-y", (pointerY / window.innerHeight * 20) + "px");
    dotFrame = 0;
  });
});
