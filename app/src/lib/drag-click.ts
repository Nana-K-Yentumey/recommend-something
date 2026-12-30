/**
 * Call when a drag starts. After a drag with a mouse, a browser also clicks what
 * is under it, which would press the button or open the card that was dragged.
 */
export function ignoreClickAfterDrag(): void {
  const ignore = (event: MouseEvent) => event.stopPropagation();
  window.addEventListener("click", ignore, { capture: true });
  const stop = () => {
    window.removeEventListener("pointerup", stop, { capture: true });
    window.removeEventListener("pointercancel", stop, { capture: true });
    // The click comes right after the release, before any timer.
    setTimeout(() => window.removeEventListener("click", ignore, { capture: true }), 0);
  };
  window.addEventListener("pointerup", stop, { capture: true });
  window.addEventListener("pointercancel", stop, { capture: true });
}
