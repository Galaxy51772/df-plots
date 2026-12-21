const form = document.getElementById("form");
const nameInput = document.getElementById("name");
const idInput = document.getElementById("id");
const list = document.getElementById("list");
const statusText = document.getElementById("status");
let plots = [];

// Falls back to localStorage if the page is opened outside the extension
const store = globalThis.chrome?.storage?.local;

async function load() {
  if (!store) return JSON.parse(localStorage.getItem("plots") || "[]");
  const data = await store.get("plots");
  if (data.plots) return data.plots;
  const old = await chrome.storage.sync.get("plots"); // earlier versions saved here
  return old.plots || [];
}

const say = (text) => { statusText.textContent = text; };

async function save() {
  try {
    if (store) await store.set({ plots });
    else localStorage.setItem("plots", JSON.stringify(plots));
    return true;
  } catch (e) {
    say("Couldn't save. You may have too many plots.");
    return false;
  }
}

function render() {
  list.replaceChildren();
  if (!plots.length) {
    const empty = document.createElement("li");
    empty.textContent = "No plots yet. Add one above.";
    list.append(empty);
  }
  for (const plot of plots) {
    const command = `/join ${plot.id}`;
    const item = document.createElement("li");

    const copy = document.createElement("button");
    copy.className = "plot";
    const title = document.createElement("span");
    title.textContent = plot.name;
    const code = document.createElement("code");
    code.textContent = command;
    copy.append(title, code);
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(command);
        say(`Copied ${command}. Paste it in Minecraft chat.`);
      } catch (e) {
        say("Couldn't copy. Try clicking again.");
      }
    });

    const remove = document.createElement("button");
    remove.className = "remove";
    remove.textContent = "✕";
    remove.setAttribute("aria-label", `Remove ${plot.name}`);
    remove.addEventListener("click", async () => {
      plots = plots.filter((p) => p.id !== plot.id);
      if (await save()) say(`Removed ${plot.name}.`);
      render();
    });

    item.append(copy, remove);
    list.append(item);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // Accepts "38616" or "/join 38616"
  const id = idInput.value.trim().replace(/^\/join\s+/i, "");
  if (!/^\d+$/.test(id)) return say("Enter a number for the plot ID, like 38616.");
  const plot = { id, name: nameInput.value.trim() || `Plot ${id}` };
  const index = plots.findIndex((p) => p.id === id);
  if (index >= 0) plots[index] = plot; else plots.push(plot);
  if (await save()) {
    say(`Saved ${plot.name}.`);
    form.reset();
    nameInput.focus();
  }
  render();
});

async function copyCommand(id) {
  const command = `/join ${id}`;
  try {
    await navigator.clipboard.writeText(command);
    say(`Copied ${command}. Paste it in Minecraft chat.`);
  } catch (e) {
    say("Couldn't copy. Try clicking again.");
  }
}

document.getElementById("random").addEventListener("click", () => {
  // Pick 5 or 6 digits evenly, then a number of that length
  const min = Math.random() < 0.5 ? 10000 : 100000;
  copyCommand(min + Math.floor(Math.random() * min * 9));
});

document.getElementById("random-fav").addEventListener("click", () => {
  if (!plots.length) return say("Add a plot first.");
  copyCommand(plots[Math.floor(Math.random() * plots.length)].id);
});

load()
  .then((saved) => { plots = saved; render(); })
  .catch(() => say("Couldn't load your plots."));

// Keep the popup and the full screen tab from overwriting each other
globalThis.chrome?.storage?.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.plots) return;
  plots = changes.plots.newValue || [];
  render();
});
