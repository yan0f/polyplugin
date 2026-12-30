(() => {
  const prefs = window.iina.preferences;
  const form = document.getElementById("settings");
  const language = form.elements.targetLang;
  const status = document.getElementById("status");
  const read = key => new Promise(resolve => prefs.get(key, resolve));
  const languages = Object.entries(subtitleLanguages).sort((a, b) => a[1].localeCompare(b[1]));
  for (const [code, label] of languages) {
    for (const select of [language, form.elements.secondaryTargetLang]) {
      select.add(new Option(label, code));
    }
  }

  const fields = Array.from(form.elements).filter(field => field.name);
  const keys = fields.map(field => field.name);
  for (const field of fields) field.disabled = true;
  let revision = -1;
  let editing = null;
  form.addEventListener("input", event => { editing = event.target; });

  function render(values) {
    for (const field of fields) {
      if (field === editing) continue;
      const value = values[field.name];
      if (field.type === "checkbox") field.checked = Boolean(value);
      else if (field.tagName === "SELECT") {
        field.value = value;
        if (field.selectedIndex < 0) field.selectedIndex = 0;
      } else field.value = value ?? "";
      field.disabled = false;
    }
  }

  // IINA exposes preferences directly only in the plugin Settings window.
  async function refresh() {
    const next = await read("settingsRevision");
    if (next === revision) return;
    const entries = await Promise.all(keys.map(async key => [key, await read(key)]));
    if (next < revision) return;
    revision = next;
    render(Object.fromEntries(entries));
  }
  if (prefs?.get) {
    refresh();
    window.setInterval(refresh, 500);
  } else {
    document.body.classList.add("sidebar");
    window.iina.onMessage("ps:settings", render);
    window.iina.postMessage("ps:getSettings", {});
  }
  function save(key, value) {
    if (prefs?.get) {
      prefs.set(key, value);
      revision = Math.max(Date.now(), revision + 1);
      prefs.set("settingsRevision", revision);
    } else {
      window.iina.postMessage("ps:setSetting", { key, value });
    }
  }
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("change", event => {
    const field = event.target;
    if (!field.checkValidity() || (field.type === "number" && !Number.isFinite(field.valueAsNumber))) {
      field.reportValidity();
      status.textContent = "Check the value before saving.";
      return;
    }
    editing = null;
    const value = field.type === "checkbox" ? field.checked :
      field.type === "number" ? field.valueAsNumber : field.value.trim();
    save(field.name, value);
    status.textContent = "Saved";
  });
})();
