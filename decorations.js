const stickers = [
  ["heart", "💗", "ハート"],
  ["bow", "🎀", "リボン"],
  ["star", "🌟", "星"],
  ["sparkles", "✨", "きらきら"],
  ["flower", "🌸", "さくら"],
  ["music", "🎵", "音符"],
  ["ticket", "🎟️", "チケット"],
  ["disco", "🪩", "ミラーボール"],
];

const paper = document.querySelector("#decoration-paper");
const picker = document.querySelector("#sticker-picker");
const stickerButton = document.querySelector("#open-stickers");
const photoButton = document.querySelector("#add-photo");
const fileInput = document.querySelector("#photo-file");
const removeButton = document.querySelector("#remove-decoration");
const status = document.querySelector("#decoration-status");
const storageKey = "oshikatsutecho.decorations.v1";
let pages = {};
let page;
let selected;
let drag;

try {
  pages = JSON.parse(localStorage.getItem(storageKey)) ?? {};
} catch {
  status.textContent = "保存済みのデコを読み込めませんでした。";
}

function items(current = page) {
  return pages[current] ?? [];
}

function save(current, decorations) {
  const next = { ...pages, [current]: decorations };
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    status.textContent = "デコを保存できませんでした。空き容量やブラウザの保存設定を確認してください。";
    return false;
  }
  pages = next;
  status.textContent = "";
  return true;
}

function select(id) {
  selected = id;
  removeButton.hidden = !id;
  for (const item of paper.querySelectorAll("button")) {
    item.setAttribute("aria-pressed", String(item.dataset.id === id));
  }
}

function position(button, x, y) {
  button.style.setProperty("--x", `${x}%`);
  button.style.setProperty("--y", `${y}%`);
}

function render(focusId) {
  const list = document.createDocumentFragment();
  for (const item of items()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "decoration-item";
    button.dataset.id = item.id;
    if (item.photo) {
      const photo = new Image();
      photo.src = item.photo;
      photo.alt = "";
      photo.draggable = false;
      button.classList.add("decoration-photo");
      button.append(photo);
      button.setAttribute("aria-label", `写真: ${item.name}`);
    } else {
      const sticker = stickers.find(([id]) => id === item.sticker);
      if (!sticker) continue;
      button.textContent = sticker[1];
      button.setAttribute("aria-label", sticker[2]);
    }
    position(button, item.x, item.y);
    list.append(button);
  }
  paper.replaceChildren(list);
  select(selected);
  if (focusId) {
    [...paper.querySelectorAll("button")].find(button => button.dataset.id === focusId)?.focus();
  }
}

function togglePicker(open) {
  picker.hidden = !open;
  stickerButton.setAttribute("aria-expanded", String(open));
}

export function showDecorationPage(nextPage) {
  if (page === nextPage) return;
  if (page) status.textContent = "";
  page = nextPage;
  selected = undefined;
  drag = undefined;
  togglePicker(false);
  render();
}

function add(current, content) {
  const records = items(current);
  const placement = records.length % 12;
  const item = {
    ...content,
    id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
    x: 12 + placement % 4 * 24,
    y: 15 + Math.floor(placement / 4) * 28,
  };
  if (!save(current, [...records, item])) return false;
  if (current === page) {
    selected = item.id;
    render(item.id);
    status.textContent = "デコページに貼りました。";
  }
  return true;
}

for (const [id, icon, label] of stickers) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = icon;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => {
    if (add(page, { sticker: id })) togglePicker(false);
  });
  picker.append(button);
}

stickerButton.addEventListener("click", () => togglePicker(picker.hidden));
photoButton.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  const current = page;
  fileInput.value = "";
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    status.textContent = "20 MB以下の画像を選んでください。";
    return;
  }
  photoButton.disabled = true;
  status.textContent = "写真を読み込んでいます…";
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const saved = add(current, { photo: canvas.toDataURL("image/jpeg", .8), name: file.name });
    if (saved && current !== page) status.textContent = "写真は選択時に開いていたページに保存しました。";
  } catch {
    status.textContent = "写真を読み込めませんでした。JPEGやPNGの画像を選んでください。";
  } finally {
    URL.revokeObjectURL(url);
    photoButton.disabled = false;
  }
});

function move(id, x, y) {
  return save(page, items().map(item => item.id === id ? { ...item, x, y } : item));
}

const clamp = percent => Math.max(0, Math.min(100, percent));

paper.addEventListener("click", event => {
  const button = event.target.closest(".decoration-item");
  if (button) select(button.dataset.id);
});

paper.addEventListener("pointerdown", event => {
  const button = event.target.closest(".decoration-item");
  if (!button || event.button !== 0 || drag) return;
  const item = items().find(item => item.id === button.dataset.id);
  select(item.id);
  button.setPointerCapture(event.pointerId);
  drag = {
    button, id: item.id, pointerId: event.pointerId,
    left: event.clientX, top: event.clientY, startX: item.x, startY: item.y,
    x: item.x, y: item.y,
  };
});

paper.addEventListener("pointermove", event => {
  if (drag?.pointerId !== event.pointerId) return;
  const width = Math.max(1, paper.clientWidth - drag.button.offsetWidth);
  const height = Math.max(1, paper.clientHeight - drag.button.offsetHeight);
  drag.x = clamp(drag.startX + 100 * (event.clientX - drag.left) / width);
  drag.y = clamp(drag.startY + 100 * (event.clientY - drag.top) / height);
  position(drag.button, drag.x, drag.y);
});

function finishDrag(event) {
  if (drag?.pointerId !== event.pointerId) return;
  const { button, id, x, y, startX, startY } = drag;
  drag = undefined;
  if (x === startX && y === startY) return;
  if (event.type !== "pointerup" || !move(id, x, y)) position(button, startX, startY);
}

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  paper.addEventListener(type, finishDrag);
}

const arrows = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
paper.addEventListener("keydown", event => {
  const delta = arrows[event.key];
  const button = event.target.closest(".decoration-item");
  if (!delta || !button) return;
  event.preventDefault();
  const item = items().find(item => item.id === button.dataset.id);
  const x = clamp(item.x + delta[0]);
  const y = clamp(item.y + delta[1]);
  select(item.id);
  if (move(item.id, x, y)) position(button, x, y);
});

removeButton.addEventListener("click", () => {
  if (!selected || !save(page, items().filter(item => item.id !== selected))) return;
  selected = undefined;
  render();
  stickerButton.focus();
  status.textContent = "アイテムを外しました。";
});
