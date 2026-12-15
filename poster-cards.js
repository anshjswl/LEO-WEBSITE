(() => {
  "use strict";

  // Poster cards: click or Enter opens the full poster, XO, Escape or a
  // click outside closes it again. Same behaviour as the Framer card.
  const roots = Array.from(document.querySelectorAll(".finale__cards .weeknd-root"));
  if (!roots.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  roots.forEach((root) => {
    const poster = root.querySelector(".poster");

    const setOpen = (open) => {
      root.classList.toggle("open", open);
      if (poster) poster.setAttribute("aria-hidden", open ? "false" : "true");
      if (open) {
        root.removeAttribute("role");
        root.removeAttribute("tabindex");
        root.removeAttribute("aria-label");
      } else {
        root.setAttribute("role", "button");
        root.setAttribute("tabindex", "0");
        root.setAttribute("aria-label", "Open poster");
      }
    };

    const isOpen = () => root.classList.contains("open");

    root.addEventListener("click", () => {
      if (!isOpen()) setOpen(true);
    });

    root.addEventListener("keydown", (event) => {
      if (!isOpen() && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        setOpen(true);
      }
    });

    const closeBtn = root.querySelector(".close");
    if (closeBtn) {
      closeBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        setOpen(false);
      });
    }

    const outside = (event) => {
      const target = event.target;
      if (target && !root.contains(target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
  });

  // Reduced motion shows the cards statically (no scroll reveal)
  if (reducedMotion.matches) {
    const layer = document.querySelector(".finale__cards");
    if (layer) layer.classList.add("is-live");
  }
})();
