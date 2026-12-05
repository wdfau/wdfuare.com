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
const hero = document.querySelector("#hero");
const analysis = document.querySelector("#analysis");
const gear = document.querySelector("#gear");
const compact = window.matchMedia("(max-width: 1024px)");
const hover = window.matchMedia("(hover: hover)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let selected = "obsidian-ridge";
let preview = selected;

// Decode before swapping so a quick sweep down the list never flashes a blank photo.
async function showPhoto(id) {
  preview = id;
  const src = "assets/" + id + ".jpg";
  if (hero.getAttribute("src") === src) return;
  const next = new Image();
  next.src = src;
  try {
    await next.decode();
  } catch {
    return;
  }
  if (preview === id) {
    hero.src = src;
    hero.alt = sites[id].alt;
  }
}

function selectSite(button) {
  selected = button.dataset.site;
  const site = sites[selected];
  const isRidge = selected === "obsidian-ridge";
  const name = button.querySelector(".location-name").textContent;
  const [profile, coordinates] = button.querySelector(".location-meta").textContent.split(" • ");

  for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
  document.querySelector("#site-name").textContent = isRidge ? "Obsidian Ridge" : name;
  document.querySelector("#ridge-details").hidden = !isRidge;
  document.querySelector("#site-details").hidden = isRidge;
  document.querySelector("#site-profile").textContent = profile;
  document.querySelector("#site-coordinates").textContent = coordinates;
  document.querySelector("#station").hidden = !isRidge;
  document.querySelector("#latitude").textContent = "LAT: " + site.lat;
  document.querySelector("#longitude").textContent = "LNG: " + site.lon;
  document.querySelector("#map-link").href =
    "https://www.openstreetmap.org/?mlat=" + site.lat + "&mlon=" + site.lon + "#map=14/" + site.lat + "/" + site.lon;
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

document.querySelector("#show-gear").addEventListener("click", () => gear.showModal());
gear.addEventListener("click", event => {
  if (event.target !== gear) return;
  const { left, right, top, bottom } = gear.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    gear.close();
  }
});

let dotFrame = 0;
let pointerX = 0;
let pointerY = 0;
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
