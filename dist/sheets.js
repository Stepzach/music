const closing = new WeakMap();

export function isSheetOpen(dialog) {
  return dialog.open && !closing.has(dialog);
}

function handleCancel(event) {
  if (event.defaultPrevented) return;
  event.preventDefault();
  closeSheet(event.currentTarget);
}

export function openSheet(dialog) {
  if (isSheetOpen(dialog)) return;
  dialog.addEventListener("cancel", handleCancel);
  if (closing.delete(dialog)) {
    // History can reverse a dismissal while the sheet is still on screen.
    dialog.style.setProperty("--sheet-start", getComputedStyle(dialog).transform);
    dialog.classList.remove("is-sheet-closing");
    dialog.inert = false;
  } else {
    dialog.style.removeProperty("--sheet-start");
  }
  if (!dialog.open) dialog.showModal();
}

export function closeSheet(dialog, { immediate = false, onClose } = {}) {
  if (!dialog.open || (closing.has(dialog) && !immediate)) return;
  function finish() {
    if (closing.get(dialog) !== finish) return;
    closing.delete(dialog);
    dialog.close();
    dialog.classList.remove("is-sheet-closing");
    dialog.style.removeProperty("--sheet-start");
    dialog.inert = false;
    onClose?.();
  }

  closing.set(dialog, finish);
  if (!immediate && !document.hidden) {
    dialog.style.setProperty("--sheet-start", getComputedStyle(dialog).transform);
    dialog.classList.add("is-sheet-closing");
    dialog.inert = true;
    const exit = dialog.getAnimations?.().find(animation => animation.animationName === "sheet-slide-out");
    if (exit) {
      // Keep native modality until the sheet is off screen. A theme or motion
      // preference change can cancel its animation and still needs to close it.
      exit.finished.then(finish, finish);
      return;
    }
  }
  finish();
}
