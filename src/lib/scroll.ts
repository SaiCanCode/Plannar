/**
 * Smoothly scrolls to a dashboard section and flashes a soft accent ring so
 * the click visibly lands somewhere.
 */
export function flashElement(el: Element) {
  el.classList.remove("anchor-flash");
  // Force a reflow so the animation restarts when clicked repeatedly.
  void (el as HTMLElement).offsetWidth;
  el.classList.add("anchor-flash");
  window.setTimeout(() => el.classList.remove("anchor-flash"), 1500);
}

export function scrollToAnchor(id: string): boolean {
  if (typeof document === "undefined") return false;
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  flashElement(el);
  return true;
}
