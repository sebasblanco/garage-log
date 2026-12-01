// Tag chips: clicking a chip toggles its hidden checkbox + selected style.
// (the delete "x" button inside a chip is its own click target and must not
// also toggle selection, whether or not its confirm() dialog is accepted)
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", (e) => {
    if (e.target.closest("input, button")) return;
    const box = chip.querySelector('input[type="checkbox"]');
    box.checked = !box.checked;
    chip.classList.toggle("chip-selected", box.checked);
  });
});

// Add a custom service tag as a new chip.
const addTagBtn = document.getElementById("add-tag-btn");
if (addTagBtn) {
  addTagBtn.addEventListener("click", () => {
    const input = document.getElementById("custom-tag-input");
    const tag = input.value.trim().toLowerCase();
    if (!tag) return;
    const existing = Array.from(document.querySelectorAll('#tag-chips input[type="checkbox"]')).find(
      (b) => b.value === tag
    );
    if (existing) {
      existing.checked = true;
      existing.closest(".chip").classList.add("chip-selected");
    } else {
      const label = document.createElement("label");
      label.className = "chip chip-selected";
      label.innerHTML = `<input type="checkbox" name="service_tags" value="${tag}" checked hidden> ${tag}`;
      label.addEventListener("click", (e) => {
        if (e.target.tagName === "INPUT") return;
        const box = label.querySelector('input[type="checkbox"]');
        box.checked = !box.checked;
        label.classList.toggle("chip-selected", box.checked);
      });
      document.getElementById("tag-chips").appendChild(label);
    }
    input.value = "";
  });
}

// Parts editor: add/remove rows.
const partsRows = document.getElementById("parts-rows");
const partTemplate = document.getElementById("part-row-template");
const addPartBtn = document.getElementById("add-part-btn");

function wireRemove(row) {
  row.querySelector(".remove-row").addEventListener("click", () => row.remove());
}

if (partsRows) {
  partsRows.querySelectorAll(".part-row").forEach(wireRemove);
}

if (addPartBtn) {
  addPartBtn.addEventListener("click", () => {
    const node = partTemplate.content.firstElementChild.cloneNode(true);
    wireRemove(node);
    partsRows.appendChild(node);
  });
}
