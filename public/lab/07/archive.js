const companions = [
  {
    id: "PA.2024.082", name: "Barnaby", collection: "dogs", breed: "Golden Retriever Mix",
    age: "2 years", status: "Adoptable", temperament: "Gentle, sociable", image: "barnaby", crop: "48% 52%",
    note: "Barnaby brings a flower stem or a leaf to the door when he hears footsteps. In the garden he makes one slow circuit of the fence, then sits down beside whoever has the book."
  },
  {
    id: "PA.2024.115", name: "Minerva", collection: "cats", breed: "Domestic Shorthair",
    age: "4 months", status: "Application pending", temperament: "Curious, observant", image: "felis-portrait", crop: "53% 48%",
    note: "Two white paws appear over the ledge just before breakfast. Minerva watches the scoop, the bowl and the person in that order. By afternoon she is asleep in the empty fruit crate."
  },
  {
    id: "PA.2023.942", name: "Thistle", collection: "others", breed: "Dwarf Rabbit",
    age: "1 year", status: "Adoptable", temperament: "Quiet, inquisitive", image: "lepus-portrait", crop: "50% 59%",
    note: "Thistle likes to inspect an open cardboard tunnel from both ends before deciding which way to go. Stand very still and she will come close enough to brush your shoe with her whiskers."
  },
  {
    id: "PA.2024.019", name: "Apollo", collection: "dogs", breed: "German Shepherd",
    age: "8 years", status: "Adopted", temperament: "Steady, attentive", image: "apollo", crop: "52% 43%",
    note: "Apollo always waited by the same gate for his evening walk. His new family sent a photograph of him asleep in their hall, one ear still pointed toward his lead."
  },
  {
    id: "PA.2024.128", name: "Luna", collection: "cats", breed: "Domestic Longhair",
    age: "3 years", status: "Adoptable", temperament: "Playful, affectionate", image: "amber-cat", crop: "52% 45%",
    note: "Luna follows a patch of sunlight across the room one cushion at a time. If it crosses your lap, expect company until the light moves on."
  },
  {
    id: "PA.2024.005", name: "Mochi", collection: "others", breed: "Cockatiel",
    age: "Unknown", status: "In assessment", temperament: "Vocal, watchful", image: "mochi", crop: "50% 48%",
    note: "Mochi answers the squeak of the morning door with two short whistles. The keepers are still learning which sounds earn a reply and which ones get the silent, head-tilted look."
  },
  {
    id: "PA.2023.087", name: "Otis", collection: "dogs", breed: "Pug",
    age: "3 years", status: "Adoptable", temperament: "Easygoing, companionable", image: "canis-portrait", crop: "51% 64%",
    note: "Otis leans his whole weight against the first familiar ankle he finds. His gray sweater lives on the bottom hook, exactly where he can nudge it when he wants to go outside."
  },
  {
    id: "PA.2023.061", name: "Fig", collection: "cats", breed: "Exotic Shorthair",
    age: "5 years", status: "Adopted", temperament: "Patient, independent", image: "felis-landscape", crop: "50% 34%",
    note: "Fig supervised the archive from the windowsill. A postcard from his new home shows an almost identical sill, a different street and the same unhurried expression."
  },
  {
    id: "PA.2023.048", name: "Pip & Pepper", collection: "others", breed: "Bonded Guinea Pigs",
    age: "2 years", status: "Adoptable", temperament: "Social, bright", image: "lepus-landscape", crop: "53% 50%",
    note: "Pip makes the first approach. Pepper waits exactly one paw-length behind. They share the carrot pile, the hay tunnel and a single record in the archive."
  }
];

const collections = {
  dogs: { title: "The Canine File", label: "Canis / Class 01" },
  cats: { title: "Feline Records", label: "Felis / Class 02" },
  others: { title: "Aviary & Others", label: "Others / Class 03" }
};
const byId = new Map(companions.map(pet => [pet.id, pet]));
const latestCount = 6;
const storageKey = "pet-archive.07.saved.v1";
const get = id => document.getElementById(id);
const registry = get("registry");
const title = get("registry-title");
const records = get("records");
const template = get("record-template");
const species = get("species");
const savedButton = get("show-saved");
const allButton = get("all-records");
const profile = get("profile");
const about = get("about");
const menu = document.querySelector(".menu-toggle");
const nav = get("navigation");
const emptyState = get("empty-state");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let openId = null;
let profileImageToken = 0;
let supportsDisplayTransition;
let view = readView();
let saved = readBookmarks() ?? new Set();
let persistentShelf = true;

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
        new Promise(resolve => setTimeout(resolve, 2000))
      ]);
    }
    if (!element.hasAttribute("data-closing")) return;
    element.removeAttribute("data-closing");
  }
  element.close();
}

function replayAnimation(element, className) {
  if (reducedMotion.matches) return;
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  element.addEventListener("animationend", () => element.classList.remove(className), { once: true });
}

function readBookmarks() {
  try {
    const values = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Set(Array.isArray(values) ? values.filter(id => byId.has(id)) : []);
  } catch {
    return null;
  }
}

function readView() {
  const match = /^#registry(?:-(new|saved|dogs|cats|others))?(?:-(dogs|cats|others))?$/.exec(location.hash);
  if (!match) return { mode: "new", species: "all" };
  if (match[1] === "saved") return { mode: "saved", species: match[2] || "all" };
  if (match[1] === "new") return { mode: "new", species: "all" };
  return { mode: "all", species: match[1] || "all" };
}

function viewHash(mode, kind = "all") {
  if (mode === "new") return "#registry-new";
  if (mode === "saved") return kind === "all" ? "#registry-saved" : "#registry-saved-" + kind;
  return kind === "all" ? "#registry" : "#registry-" + kind;
}

function goToView(hash, scroll = false) {
  if (location.hash !== hash) history.pushState(null, "", hash);
  view = readView();
  renderRegistry();
  if (scroll) {
    title.focus({ preventScroll: true });
    registry.scrollIntoView({ block: "start" });
  }
}

function badgeStyle(status) {
  if (status === "Adoptable") return "badge available";
  if (status === "Adopted") return "badge";
  return "badge pending";
}

function setPortrait(img, pet) {
  img.src = "assets/" + pet.image + ".webp";
  img.style.objectPosition = pet.crop;
}

function createRow(pet, index) {
  const row = template.content.firstElementChild.cloneNode(true);
  row.dataset.id = pet.id;
  row.style.setProperty("--row-delay", Math.min(index, 8) * 24 + "ms");
  row.querySelector(".entry-id").textContent = pet.id;
  const nameButton = row.querySelector(".record-name");
  nameButton.setAttribute("aria-label", "Open " + pet.name + "’s companion file");
  nameButton.querySelector("strong").textContent = pet.name;
  nameButton.querySelector("small").textContent = pet.breed + " · " + pet.age;
  setPortrait(nameButton.querySelector("img"), pet);
  row.querySelector(".breed-col").textContent = pet.breed;
  row.querySelector(".age-col").textContent = pet.age;
  const badge = row.querySelector(".badge");
  badge.className = badgeStyle(pet.status);
  badge.textContent = pet.status;
  return row;
}

function renderRegistry() {
  const isSaved = view.mode === "saved";
  const isNew = view.mode === "new";
  const isFull = view.mode === "all" && view.species === "all";
  const rows = (isNew ? companions.slice(0, latestCount) : companions).filter(pet =>
    (view.species === "all" || pet.collection === view.species) && (!isSaved || saved.has(pet.id))
  );
  title.textContent = isNew ? "Newest Arrivals" : isSaved ? "Saved Records" : collections[view.species]?.title || "Companion Registry";
  species.value = view.species;
  allButton.textContent = isFull ? "Newest arrivals" : "View all records";
  savedButton.setAttribute("aria-pressed", String(isSaved));
  get("saved-count").textContent = "(" + saved.size + ")";
  for (const link of nav.querySelectorAll("[data-collection]")) {
    const current = view.mode === "all" && link.dataset.collection === view.species;
    if (current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  records.replaceChildren(...rows.map((pet, index) => createRow(pet, index)));
  emptyState.hidden = rows.length > 0;
  if (!rows.length) {
    get("empty-title").textContent = saved.size ? "No saved records in this collection." : "Your saved shelf is empty.";
    get("empty-copy").textContent = saved.size ? "Choose all species to see the companions you’ve bookmarked." : "Open a companion file and choose Save record to keep it here.";
    get("empty-reset").textContent = saved.size ? "Show all saved records" : "Browse the registry";
    replayAnimation(emptyState, "is-entering");
  } else {
    emptyState.classList.remove("is-entering");
  }
  const count = rows.length + (rows.length === 1 ? " record" : " records");
  get("record-count").textContent = isNew ? "Showing " + latestCount + " of " + companions.length + " records" : count + (isSaved ? " on your shelf" : " in this collection");
}

function updateSaveButton() {
  if (!openId) return;
  const button = get("save-file");
  const isSaved = saved.has(openId);
  button.setAttribute("aria-pressed", String(isSaved));
  button.querySelector("span").textContent = isSaved ? "Unsave record" : "Save record";
}

async function loadProfilePortrait(img, pet) {
  const token = ++profileImageToken;
  const src = "assets/" + pet.image + ".webp";
  const alt = "Photograph of " + pet.name;
  if (img.getAttribute("src") === src && img.complete && img.naturalWidth > 0) {
    img.style.objectPosition = pet.crop;
    img.alt = alt;
    img.classList.remove("is-loading");
    return;
  }
  img.classList.add("is-loading");
  img.alt = alt;
  const loader = new Image();
  loader.src = src;
  try {
    if (typeof loader.decode === "function") {
      await loader.decode();
    } else if (!loader.complete) {
      await new Promise((resolve, reject) => {
        loader.addEventListener("load", resolve, { once: true });
        loader.addEventListener("error", reject, { once: true });
      });
    }
  } catch {
    // Keep going so broken-image alt text is not left hidden.
  }
  if (token !== profileImageToken) return;
  img.src = src;
  img.style.objectPosition = pet.crop;
  try {
    if (typeof img.decode === "function") await img.decode();
  } catch {
    // Keep assigned src.
  }
  if (token !== profileImageToken) return;
  requestAnimationFrame(() => {
    if (token === profileImageToken) img.classList.remove("is-loading");
  });
}

function openProfile(pet) {
  openId = pet.id;
  profile.dataset.collection = pet.collection;
  loadProfilePortrait(get("profile-image"), pet);
  get("profile-class").textContent = collections[pet.collection].label;
  get("profile-id").textContent = pet.id;
  get("profile-name").textContent = pet.name;
  get("profile-breed").textContent = pet.breed;
  get("profile-age").textContent = pet.age;
  get("profile-temper").textContent = pet.temperament;
  get("profile-note").textContent = pet.note;
  const status = get("profile-status");
  status.className = badgeStyle(pet.status);
  status.textContent = pet.status;
  updateSaveButton();
  profile.removeAttribute("data-closing");
  if (!profile.open) profile.showModal();
  profile.querySelector(".profile-layout").scrollTop = 0;
}

async function closeMenu(restoreFocus = false, immediate = false) {
  if (menu.getAttribute("aria-expanded") !== "true") return;
  menu.setAttribute("aria-expanded", "false");
  if (restoreFocus) menu.focus();
  if (immediate || canTransitionDisplay()) {
    nav.removeAttribute("data-closing");
    nav.classList.remove("is-open");
    return;
  }
  nav.setAttribute("data-closing", "");
  const animations = nav.getAnimations();
  if (animations.length > 0) {
    await Promise.race([
      Promise.allSettled(animations.map(a => a.finished)),
      new Promise(resolve => setTimeout(resolve, 600))
    ]);
  }
  if (nav.hasAttribute("data-closing")) {
    nav.removeAttribute("data-closing");
    nav.classList.remove("is-open");
  }
}
menu.addEventListener("click", () => {
  const expanded = menu.getAttribute("aria-expanded") === "true";
  if (expanded) {
    closeMenu();
  } else {
    menu.setAttribute("aria-expanded", "true");
    nav.removeAttribute("data-closing");
    nav.classList.add("is-open");
  }
});
document.addEventListener("click", event => {
  const link = event.target.closest("a[data-collection]");
  if (!event.target.closest(".masthead") || event.target.closest(".masthead a")) closeMenu();
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  goToView(link.hash, true);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMenu(true);
});
nav.addEventListener("focusout", event => {
  if (event.relatedTarget && !event.relatedTarget.closest(".masthead")) closeMenu();
});
matchMedia("(max-width: 59.99rem)").addEventListener("change", () => closeMenu(false, true));

species.addEventListener("change", () => goToView(viewHash(view.mode === "saved" ? "saved" : "all", species.value)));
savedButton.addEventListener("click", () => {
  const nextSaved = view.mode !== "saved";
  goToView(viewHash(nextSaved ? "saved" : "all", view.species));
  if (nextSaved) replayAnimation(savedButton.querySelector(".bookmark"), "is-popping");
});
allButton.addEventListener("click", () => goToView(viewHash(view.mode === "all" && view.species === "all" ? "new" : "all")));
get("empty-reset").addEventListener("click", () => goToView(viewHash(saved.size ? "saved" : "all"), true));
records.addEventListener("click", event => {
  const row = event.target.closest("tr[data-id]");
  if (row) openProfile(byId.get(row.dataset.id));
});
get("save-file").addEventListener("click", () => {
  const next = (persistentShelf ? readBookmarks() : null) ?? new Set(saved);
  const adding = !next.has(openId);
  if (adding) next.add(openId);
  else next.delete(openId);
  saved = next;
  try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch { persistentShelf = false; }
  updateSaveButton();
  if (adding) {
    replayAnimation(get("save-file").querySelector(".bookmark"), "is-popping");
    replayAnimation(savedButton.querySelector(".bookmark"), "is-popping");
  }
  renderRegistry();
});
window.addEventListener("storage", event => {
  if (event.key !== storageKey && event.key !== null) return;
  saved = readBookmarks() ?? saved;
  updateSaveButton();
  renderRegistry();
});
get("about-open").addEventListener("click", () => {
  about.removeAttribute("data-closing");
  if (!about.open) about.showModal();
});
for (const dialog of [profile, about]) {
  dialog.querySelector("[data-dismiss]").addEventListener("click", () => closeTopLayer(dialog));
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeTopLayer(dialog);
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeTopLayer(dialog);
  });
}
profile.addEventListener("close", () => {
  const row = Array.from(records.rows).find(entry => entry.dataset.id === openId);
  (row?.querySelector("button") || savedButton).focus({ preventScroll: true });
  openId = null;
});
window.addEventListener("hashchange", () => {
  view = readView();
  renderRegistry();
  if (location.hash.startsWith("#registry")) registry.scrollIntoView({ block: "start" });
});
renderRegistry();
if (location.hash.startsWith("#registry")) requestAnimationFrame(() => registry.scrollIntoView({ behavior: "instant" }));
