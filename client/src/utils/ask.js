// A styled replacement for window.confirm and window.prompt.
// Resolves to null when cancelled, otherwise true, or the typed text when input is set.
export default function ask(title, { confirmLabel = "Confirm", input = false, danger = false } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl backdrop:bg-black/50";
    dialog.innerHTML = `<form method="dialog">
      <p class="font-medium"></p>
      ${input ? '<textarea name="note" rows="3" maxlength="500" required class="form-input mt-3"></textarea>' : ""}
      <div class="mt-5 flex justify-end gap-2">
        <button value="cancel" formnovalidate class="rounded-lg border border-gray-300 px-4 py-2 text-sm">Go back</button>
        <button value="ok" class="rounded-lg ${danger ? "bg-red-600" : "bg-brand"} px-4 py-2 text-sm font-medium text-white"></button>
      </div>
    </form>`;
    dialog.querySelector("p").textContent = title;
    dialog.querySelector('[value="ok"]').textContent = confirmLabel;
    dialog.setAttribute("aria-label", title);
    dialog.addEventListener("close", () => {
      const note = dialog.querySelector("textarea")?.value.trim();
      dialog.remove();
      resolve(dialog.returnValue === "ok" ? (input ? note || null : true) : null);
    });
    document.body.append(dialog);
    dialog.showModal();
    if (!input) dialog.querySelector('[value="cancel"]').focus();
  });
}
