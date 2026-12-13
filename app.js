import { showDecorationPage } from "./decorations.js?v=deco-2";

const pages = {
  profiles: { title: "推し一覧", add: "推しを登録", item: "推し", label: "名前", symbol: "♥", empty: "お気に入りの推しを登録しましょう。" },
  events: { title: "予定カレンダー", add: "予定を追加", item: "予定", label: "予定名", symbol: "✦", empty: "ライブや発売日などの予定を残しましょう。" },
  memories: { title: "思い出", add: "思い出を追加", item: "思い出", label: "タイトル", symbol: "✿", empty: "会えた日や心に残った出来事を記録しましょう。" },
};

const storageKey = "oshikatsutecho.v1";
const entries = document.querySelector("#entries");
const calendar = document.querySelector("#calendar");
const calendarDays = document.querySelector("#calendar-days");
const now = new Date();
const monthFormat = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long" });
let month = new Date(now.getFullYear(), now.getMonth(), 1);
const addButton = document.querySelector("#add");
const notice = document.querySelector("#notice");
const editor = document.querySelector("#editor");
const editorDialog = editor.closest("dialog");
const deleteForm = document.querySelector("#delete-form");
const deleteDialog = deleteForm.closest("dialog");
const dateFormat = new Intl.DateTimeFormat("ja-JP", { dateStyle: "long", timeZone: "UTC" });
let page = "profiles";
let selectedId;
let state = { profiles: [], events: [], memories: [] };

function errorMessage(target, message) {
  target.textContent = message;
  target.hidden = !message;
}

function save(next, target) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    errorMessage(target, "保存できませんでした。ブラウザの保存設定や空き容量を確認してください。");
    return false;
  }
  state = next;
  return true;
}

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (stored && Object.keys(pages).every(key => Array.isArray(stored[key]))) {
    state = stored;
  }
} catch {
  errorMessage(notice, "保存済みの記録を読み込めませんでした。");
}

function renderCalendar() {
  document.querySelector("#calendar-title").textContent = monthFormat.format(month);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const lastDay = new Date(month);
  lastDay.setMonth(monthIndex + 1, 0);
  const days = lastDay.getDate();
  const counts = new Map();
  for (const { date } of state.events) {
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }

  const cells = document.createDocumentFragment();
  for (let i = 0; i < offset; i++) cells.append(document.createElement("span"));
  for (let day = 1; day <= days; day++) {
    const date = [String(year).padStart(4, "0"), monthIndex + 1, day]
      .map(part => String(part).padStart(2, "0")).join("-");
    const count = counts.get(date) ?? 0;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = day;
    button.dataset.date = date;
    button.setAttribute("aria-label", `${monthIndex + 1}月${day}日、予定${count}件。予定を追加`);
    if (count) button.classList.add("has-events");
    if (year === now.getFullYear() && monthIndex === now.getMonth() && day === now.getDate()) {
      button.setAttribute("aria-current", "date");
    }
    button.addEventListener("click", () => openEditor(undefined, date));
    cells.append(button);
  }
  calendarDays.replaceChildren(cells);
}

function changeMonth(delta) {
  month.setMonth(month.getMonth() + delta);
  renderCalendar();
}

function render() {
  const config = pages[page];
  document.querySelector("#page-title").textContent = config.title;
  addButton.textContent = "＋ " + config.add;
  document.querySelectorAll("nav [data-page]").forEach(button => {
    button.setAttribute("aria-pressed", button.dataset.page === page);
  });

  showDecorationPage(page);
  calendar.hidden = page !== "events";
  if (page === "events") renderCalendar();

  const records = [...state[page]];
  if (page === "events") records.sort((a, b) => a.date.localeCompare(b.date));
  if (page === "memories") records.sort((a, b) => b.date.localeCompare(a.date));
  entries.dataset.page = page;
  entries.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    const symbol = document.createElement("span");
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = config.symbol;
    empty.append(symbol, config.empty);
    entries.append(empty);
    return;
  }

  for (const record of records) {
    const entry = document.querySelector("#entry").content.cloneNode(true);
    const profile = state.profiles.find(item => item.id === record.profile);
    const date = record.date && dateFormat.format(new Date(record.date));
    entry.querySelector(".stamp").textContent = config.symbol;
    entry.querySelector("h3").textContent = record.name;
    entry.querySelector(".details").textContent = [date, record.group, profile?.name].filter(Boolean).join(" · ");
    entry.querySelector(".notes").textContent = record.notes;
    entry.querySelector("[data-edit]").addEventListener("click", () => openEditor(record));
    entry.querySelector("[data-delete]").addEventListener("click", () => {
      selectedId = record.id;
      document.querySelector("#delete-name").textContent = record.name;
      errorMessage(document.querySelector("#delete-error"), "");
      deleteDialog.showModal();
    });
    entries.append(entry);
  }
}

function openEditor(record, date = "") {
  selectedId = record?.id;
  const config = pages[page];
  const isProfile = page === "profiles";
  const fields = editor.elements;
  editor.reset();
  document.querySelector("#editor-title").textContent = record ? config.item + "を編集" : config.add;
  document.querySelector("#name-label").textContent = config.label;
  document.querySelector("#date-field").hidden = isProfile;
  document.querySelector("#group-field").hidden = !isProfile;
  document.querySelector("#profile-field").hidden = isProfile;
  fields.date.required = !isProfile;
  fields.profile.replaceChildren(new Option("指定なし", ""));
  for (const profile of state.profiles) {
    fields.profile.add(new Option(profile.name, profile.id));
  }
  for (const key of ["name", "date", "group", "profile", "notes"]) {
    fields.namedItem(key).value = record?.[key] ?? "";
  }
  if (date) fields.date.value = date;
  errorMessage(document.querySelector("#editor-error"), "");
  editorDialog.showModal();
  fields.namedItem("name").focus();
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    page = button.dataset.page;
    render();
  });
});
document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
document.querySelector("#previous-month").addEventListener("click", () => changeMonth(-1));
document.querySelector("#next-month").addEventListener("click", () => changeMonth(1));
addButton.addEventListener("click", () => openEditor());

editor.addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(editor);
  const name = values.get("name").trim();
  const notes = values.get("notes").trim();
  const error = document.querySelector("#editor-error");
  if (!name) {
    errorMessage(error, pages[page].label + "を入力してください。");
    return;
  }
  const record = { id: selectedId ?? crypto.randomUUID(), name, notes };
  if (page === "profiles") {
    record.group = values.get("group").trim();
  } else {
    record.date = values.get("date");
    record.profile = values.get("profile");
  }
  const records = selectedId
    ? state[page].map(item => item.id === selectedId ? record : item)
    : [...state[page], record];
  if (save({ ...state, [page]: records }, error)) {
    if (page === "events") {
      const [year, eventMonth] = record.date.split("-").map(Number);
      month = new Date(0);
      month.setFullYear(year, eventMonth - 1, 1);
    }
    editorDialog.close();
    render();
    addButton.focus();
  }
});

deleteForm.addEventListener("submit", event => {
  event.preventDefault();
  const next = { ...state, [page]: state[page].filter(item => item.id !== selectedId) };
  if (page === "profiles") {
    for (const key of ["events", "memories"]) {
      next[key] = state[key].map(item => item.profile === selectedId ? { ...item, profile: "" } : item);
    }
  }
  if (save(next, document.querySelector("#delete-error"))) {
    deleteDialog.close();
    render();
    addButton.focus();
  }
});

render();
