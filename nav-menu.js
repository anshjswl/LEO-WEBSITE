(() => {
  "use strict";

  // Hero menu button + full-screen LEO navigation overlay.
  const menu = document.querySelector(".nav-menu");
  const openBtn = document.querySelector(".hero__menu");
  if (!menu || !openBtn) return;

  const closeBtn = menu.querySelector(".nav-menu__close");
  const panel = menu.querySelector(".nav-menu__panel");
  const experience = document.querySelector(".experience");
  const footer = document.querySelector(".footer");
  const cursor = menu.querySelector(".nav-menu__cursor");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let isOpen = false;

  // Closed at start: hidden from focus and from screen readers.
  menu.setAttribute("inert", "");
  menu.setAttribute("aria-hidden", "true");

  function lockScroll(lock) {
    document.documentElement.classList.toggle("menu-open", lock);
    document.body.classList.toggle("menu-open", lock);
  }

  function hideCursor() {
    if (cursor) cursor.classList.remove("is-visible");
  }

  function openMenu() {
    if (isOpen) return;
    isOpen = true;
    menu.removeAttribute("inert");
    menu.setAttribute("aria-hidden", "false");
    menu.classList.add("is-open");
    openBtn.setAttribute("aria-expanded", "true");
    lockScroll(true);
    window.requestAnimationFrame(() => {
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    });
  }

  function closeMenu(restoreFocus) {
    if (!isOpen) return;
    isOpen = false;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    menu.setAttribute("inert", "");
    openBtn.setAttribute("aria-expanded", "false");
    lockScroll(false);
    hideCursor();
    if (restoreFocus !== false) {
      openBtn.focus({ preventScroll: true });
    }
  }

  function scrollToProgress(p) {
    if (!experience) return;
    const overlay = footer ? footer.offsetHeight : 0;
    const scrollable = Math.max(
      1,
      experience.offsetHeight - window.innerHeight - overlay
    );
    window.scrollTo({
      top: Math.max(0, p) * scrollable,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }

  openBtn.addEventListener("click", openMenu);
  if (closeBtn) closeBtn.addEventListener("click", () => closeMenu(true));

  menu.querySelectorAll("[data-goto]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const p = parseFloat(link.getAttribute("data-goto"));
      closeMenu(false);
      // Scroll on the next tick: the page must be scrollable again first.
      if (Number.isFinite(p)) {
        window.setTimeout(() => scrollToProgress(p), 50);
      }
    });
  });

  const endLink = menu.querySelector("[data-menu-end]");
  if (endLink) {
    endLink.addEventListener("click", (event) => {
      event.preventDefault();
      closeMenu(false);
      window.setTimeout(() => {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: reducedMotion.matches ? "auto" : "smooth",
        });
      }, 50);
    });
  }

  // External social links open in a new tab; close the overlay right after.
  menu.querySelectorAll(".nav-menu__social a").forEach((link) => {
    link.addEventListener("click", () => {
      window.setTimeout(() => closeMenu(false), 160);
    });
  });

  // Escape closes. Tab stays inside the open menu.
  document.addEventListener("keydown", (event) => {
    if (!isOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key !== "Tab") return;
    const focusables = Array.from(
      menu.querySelectorAll("a[href], button:not([disabled])")
    ).filter((el) => el.getClientRects().length > 0);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !menu.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !menu.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  });

  // Hand cursor on desktop pointers, like the reference image.
  if (cursor) {
    menu.addEventListener(
      "pointermove",
      (event) => {
        if (!isOpen || !finePointer.matches) return;
        const interactive = event.target.closest("a, button");
        if (!interactive) {
          hideCursor();
          return;
        }
        cursor.style.transform = `translate3d(${event.clientX - 13}px, ${
          event.clientY - 3
        }px, 0)`;
        cursor.classList.add("is-visible");
      },
      { passive: true }
    );

    panel.addEventListener("pointerleave", hideCursor);
    panel.addEventListener("pointercancel", hideCursor);
    menu.addEventListener("pointerdown", hideCursor, { passive: true });
    window.addEventListener("blur", hideCursor);
  }
})();
