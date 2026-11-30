const WHATSAPP_NUMBER = "917200505408";
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  const polyfill = document.createElement("script");
  polyfill.type = "module";
  polyfill.src = "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
  document.head.appendChild(polyfill);
}

function initFooterYear() {
  const yearEl = document.getElementById("current-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

/* 1. Responsive Popover Navbar (follows modern-web-guidance navbar pattern) */
function initResponsiveNavbar() {
  const header = document.querySelector(".site-header");
  const inner = document.querySelector(".header-inner");
  const menuButton = document.querySelector(".menu-button");
  const siteMenu = document.getElementById("site-menu");

  if (!header || !inner || !menuButton || !siteMenu) return;

  let lastCollapsedWidth = 0;

  function syncMenuLayout() {
    const isCurrentlyWide = header.classList.contains("is-wide");
    const currentWidth = header.clientWidth;

    if (!isCurrentlyWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen =
      !isCurrentlyWide &&
      typeof siteMenu.matches === "function" &&
      (siteMenu.matches(":popover-open") || siteMenu.classList.contains(":popover-open"));

    header.classList.add("is-measuring", "is-wide");
    if (wasOpen && typeof siteMenu.hidePopover === "function") {
      try {
        siteMenu.hidePopover();
      } catch {
        // Ignore if already closed
      }
    }
    siteMenu.removeAttribute("popover");

    const fitsInline = inner.scrollWidth <= inner.clientWidth;

    if (fitsInline) {
      lastCollapsedWidth = 0;
      menuButton.setAttribute("aria-expanded", "false");
    } else {
      header.classList.remove("is-wide");
      siteMenu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof siteMenu.showPopover === "function") {
        siteMenu.showPopover();
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
      document.documentElement.style.setProperty("--scroll-offset", `${header.offsetHeight}px`);
    });
  }

  siteMenu.addEventListener("toggle", (event) => {
    const isOpen = event.newState === "open";
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  // Fallback anchor positioning for mobile menu popover when anchor() is unsupported
  if (!CSS.supports("inset-block-start: anchor(--menu-button bottom)")) {
    siteMenu.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open" && !header.classList.contains("is-wide")) {
        const rect = menuButton.getBoundingClientRect();
        siteMenu.style.insetBlockStart = `${Math.round(rect.bottom + 8)}px`;
        siteMenu.style.insetInlineEnd = "0.75rem";
      }
    });
  }

  // Close mobile popover smoothly when navigating to an anchor or menu action
  siteMenu.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    if (!header.classList.contains("is-wide") && typeof siteMenu.hidePopover === "function") {
      try {
        siteMenu.hidePopover();
      } catch {
        // Ignore if already closed
      }
    }
  });

  const resizeObserver = new ResizeObserver(() => syncMenuLayout());
  resizeObserver.observe(header);
  resizeObserver.observe(siteMenu);

  if (document.fonts && typeof document.fonts.ready?.then === "function") {
    document.fonts.ready.then(() => syncMenuLayout());
  }

  syncMenuLayout();
}

/* 2. Sticky Header State Fallback (complements CSS @container scroll-state) */
function initStickyHeaderState() {
  const sentinel = document.querySelector(".sticky-sentinel");
  const container = document.querySelector(".sticky-header-container");
  if (!sentinel || !container) return;

  if (CSS.supports("container-type: scroll-state")) {
    return;
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      container.classList.toggle("is-stuck", !entry.isIntersecting);
    },
    { threshold: 0 }
  );

  observer.observe(sentinel);
}

/* 3. Active Navigation Link Indicator via Intersection Observer */
function initActiveSectionIndicator() {
  const navLinks = [...document.querySelectorAll(".site-menu a[href^='#']")];
  if (navLinks.length === 0) return;

  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute("href")?.slice(1);
      const section = id ? document.getElementById(id) : null;
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  function setActiveLink(targetLink) {
    for (const { link } of sections) {
      if (link === targetLink) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (!visible) return;
      const match = sections.find((item) => item.section === visible.target);
      if (match) {
        setActiveLink(match.link);
      }
    },
    {
      rootMargin: "-25% 0px -55% 0px",
      threshold: [0.1, 0.35, 0.6],
    }
  );

  for (const { section } of sections) {
    observer.observe(section);
  }
}

/* 4. Intersection Observer Scroll Animations + sibling-index fallback */
function initScrollRevealAnimations() {
  const revealNodes = [...document.querySelectorAll(".reveal")];
  if (revealNodes.length === 0) return;

  if (!CSS.supports("animation-delay: calc(sibling-index() * 0.1s)")) {
    document.querySelectorAll(".stagger-group").forEach((group) => {
      [...group.children].forEach((child, idx) => {
        child.style.setProperty("--sibling-index", String(idx));
      });
    });
  }

  if (prefersReducedMotion.matches) {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  document.documentElement.classList.add("js-reveal-ready");

  const observer = new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting && entry.boundingClientRect.top >= window.innerHeight) continue;
        entry.target.classList.add("is-visible");
        setTimeout(() => entry.target.classList.add("is-settled"), 900);
        obs.unobserve(entry.target);
      }
    },
    {
      threshold: 0.14,
      rootMargin: "0px 0px -48px 0px",
    }
  );

  revealNodes.forEach((node) => observer.observe(node));

  prefersReducedMotion.addEventListener("change", () => {
    if (prefersReducedMotion.matches) {
      document.documentElement.classList.remove("js-reveal-ready");
      revealNodes.forEach((node) => {
        node.classList.add("is-visible", "is-settled");
      });
    }
  });

  document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("animations-paused", document.hidden);
  });
}

/* 5. Menu Category Filtering with Smooth Re-Stagger */
function initMenuFilters() {
  const filterButtons = [...document.querySelectorAll(".filter-chip")];
  const cards = [...document.querySelectorAll("#food-grid .food-card")];
  if (filterButtons.length === 0 || cards.length === 0) return;

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selected = btn.dataset.filter || "all";

      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      let visibleIndex = 0;
      cards.forEach((card) => {
        const matches = selected === "all" || card.dataset.category === selected;
        card.hidden = !matches;
        if (matches) {
          card.style.setProperty("--sibling-index", String(visibleIndex));
          card.classList.add("is-visible", "is-settled");
          visibleIndex += 1;
        }
      });
    });
  });
}

/* 6. Accessible Looping Gallery Carousel with Autoplay & Pause on Hover/Toggle */
function initGalleryCarousel() {
  const carousel = document.querySelector(".carousel");
  const track = carousel?.querySelector(".carousel-track");
  const prevBtn = carousel?.querySelector('[data-direction="previous"]');
  const nextBtn = carousel?.querySelector('[data-direction="next"]');
  const pauseBtn = document.getElementById("carousel-autoplay-toggle");
  const markersNav = carousel?.querySelector(".carousel-markers");
  const statusEl = carousel?.querySelector(".carousel-status");

  if (!carousel || !track || !prevBtn || !nextBtn || !markersNav || !statusEl) return;

  const slides = [...track.children];
  const slideCount = slides.length;
  if (slideCount === 0) return;

  if (!CSS.supports("order: sibling-count()")) {
    track.style.setProperty("--children-count", String(slideCount));
  }

  // Build marker buttons
  const markerButtons = slides.map((slide, index) => {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.setAttribute("aria-label", slide.dataset.markerName || `Go to slide ${index + 1}`);
    markerButtonsAppend(markersNav, marker);
    return marker;
  });

  function markerButtonsAppend(nav, btn) {
    nav.appendChild(btn);
  }

  let currentIndex = 0;
  let settledIndex = 0;
  let pendingTargetIndex = null;
  let pendingScrollFrom = null;
  let queuedSteps = 0;
  let isHoveredOrFocused = false;
  let isUserPaused = prefersReducedMotion.matches;
  let autoplayTimer = null;
  let rafId = null;
  let settleRestoreRaf1 = null;
  let settleRestoreRaf2 = null;

  function clearPendingLocks() {
    if (settleRestoreRaf1 !== null) {
      cancelAnimationFrame(settleRestoreRaf1);
      settleRestoreRaf1 = null;
    }
    if (settleRestoreRaf2 !== null) {
      cancelAnimationFrame(settleRestoreRaf2);
      settleRestoreRaf2 = null;
    }
    track.style.scrollBehavior = "";
    track.style.scrollSnapType = "";
    track.style.overflowX = "";
  }

  function getVisualSlides() {
    return [...track.children].sort((a, b) => {
      const orderA = Number(getComputedStyle(a).order) || 0;
      const orderB = Number(getComputedStyle(b).order) || 0;
      if (orderA !== orderB) return orderA - orderB;
      return slides.indexOf(a) - slides.indexOf(b);
    });
  }

  function getSlideCenterOffset(slide) {
    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
    return slideCenter - trackCenter;
  }

  function getNearestSlideIndex() {
    let bestIndex = 0;
    let bestDist = Infinity;
    slides.forEach((slide, idx) => {
      const dist = Math.abs(getSlideCenterOffset(slide));
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = idx;
      }
    });
    return bestIndex;
  }

  function updateMarkers(activeIdx) {
    markerButtons.forEach((btn, idx) => {
      if (idx === activeIdx) {
        btn.setAttribute("aria-current", "true");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
  }

  function applyParkingAndCompensate(targetIdx, { lockOverflow = true } = {}) {
    clearPendingLocks();
    const activeSlide = slides[targetIdx];
    const beforeOffset = activeSlide.offsetLeft;
    const wasInitial = track.style.getPropertyValue("--current") === "initial";
    const prevSnap = track.style.scrollSnapType;
    const prevBehavior = track.style.scrollBehavior;

    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";
    if (lockOverflow) {
      track.style.overflowX = "hidden";
    }

    if (targetIdx === null) {
      track.style.removeProperty("--current");
    } else {
      track.style.setProperty("--current", String(targetIdx));
    }

    const afterOffset = activeSlide.offsetLeft;
    const delta = wasInitial ? getSlideCenterOffset(activeSlide) : afterOffset - beforeOffset;
    if (delta !== 0) {
      track.scrollLeft += delta;
      void track.scrollLeft;
    }

    settleRestoreRaf1 = requestAnimationFrame(() => {
      settleRestoreRaf1 = null;
      track.style.scrollSnapType = prevSnap || "";
      track.style.scrollBehavior = prevBehavior || "";
      if (lockOverflow) {
        settleRestoreRaf2 = requestAnimationFrame(() => {
          settleRestoreRaf2 = null;
          track.style.overflowX = "";
        });
      }
    });
  }

  function scrollToSlideElement(slide) {
    clearPendingLocks();
    const delta = getSlideCenterOffset(slide);
    if (Math.abs(delta) < 1) {
      handleScrollSettle();
      return;
    }
    track.scrollBy({
      left: delta,
      behavior: prefersReducedMotion.matches ? "auto" : "smooth",
    });
  }

  function navigateRelative(step) {
    const baseIdx = pendingTargetIndex ?? getNearestSlideIndex();
    const visualSlides = getVisualSlides();
    const baseVisualPos = visualSlides.indexOf(slides[baseIdx]);
    const nextVisualPos = baseVisualPos + step;

    if (nextVisualPos < 0 || nextVisualPos >= visualSlides.length) {
      queuedSteps += step;
      return;
    }

    const targetSlide = visualSlides[nextVisualPos];
    const targetIdx = slides.indexOf(targetSlide);
    pendingTargetIndex = targetIdx;
    pendingScrollFrom = track.scrollLeft;
    updateMarkers(targetIdx);
    scrollToSlideElement(targetSlide);
  }

  function navigateToMarker(targetIdx) {
    if (targetIdx === currentIndex && pendingTargetIndex === null) return;

    clearPendingLocks();
    queuedSteps = 0;

    // Reset parking to DOM order for direct marker trips while keeping current slide visually stable
    const currentVisualIdx = pendingTargetIndex ?? getNearestSlideIndex();
    const currentSlide = slides[currentVisualIdx];
    const beforeLeft = currentSlide.offsetLeft;
    const prevSnap = track.style.scrollSnapType;
    const prevBehavior = track.style.scrollBehavior;

    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";
    track.style.setProperty("--current", "initial");
    const afterLeft = currentSlide.offsetLeft;
    const delta = afterLeft - beforeLeft;
    if (delta !== 0) {
      track.scrollLeft += delta;
      void track.scrollLeft;
    }
    track.style.scrollBehavior = prevBehavior || "";
    track.style.scrollSnapType = prevSnap || "";

    pendingTargetIndex = targetIdx;
    pendingScrollFrom = track.scrollLeft;
    updateMarkers(targetIdx);
    scrollToSlideElement(slides[targetIdx]);
  }

  function handleScrollSettle({ silent = false } = {}) {
    if (
      pendingTargetIndex !== null &&
      pendingScrollFrom !== null &&
      Math.abs(track.scrollLeft - pendingScrollFrom) < 2 &&
      Math.abs(getSlideCenterOffset(slides[pendingTargetIndex])) > 8
    ) {
      return;
    }

    const nearestIdx = getNearestSlideIndex();
    const previousCurrent = currentIndex;
    currentIndex = nearestIdx;
    pendingTargetIndex = null;
    pendingScrollFrom = null;

    if (nearestIdx !== previousCurrent || track.style.getPropertyValue("--current") !== String(nearestIdx)) {
      applyParkingAndCompensate(nearestIdx, { lockOverflow: queuedSteps === 0 });
    }

    updateMarkers(nearestIdx);

    if (!silent && nearestIdx !== settledIndex) {
      settledIndex = nearestIdx;
      statusEl.textContent = `Slide ${nearestIdx + 1} of ${slideCount}`;
    }

    if (queuedSteps !== 0) {
      const dir = Math.sign(queuedSteps);
      const visualSlides = getVisualSlides();
      const baseVisualPos = visualSlides.indexOf(slides[nearestIdx]);
      const available = queuedSteps > 0
        ? visualSlides.length - 1 - baseVisualPos
        : baseVisualPos;
      const stepToRun = available > 0
        ? (queuedSteps > 0 ? Math.min(queuedSteps, available) : -Math.min(-queuedSteps, available))
        : dir;
      queuedSteps -= stepToRun;
      navigateRelative(stepToRun);
    }
  }

  prevBtn.addEventListener("click", () => {
    navigateRelative(-1);
    startAutoplay();
  });
  nextBtn.addEventListener("click", () => {
    navigateRelative(1);
    startAutoplay();
  });

  markerButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      navigateToMarker(idx);
      startAutoplay();
    });
  });

  track.addEventListener("scroll", () => {
    if (pendingTargetIndex !== null) return;
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const nearest = getNearestSlideIndex();
      if (nearest !== currentIndex) {
        updateMarkers(nearest);
      }
    });
  }, { passive: true });

  if ("onscrollend" in window) {
    track.addEventListener("scrollend", () => handleScrollSettle());
  } else {
    let scrollDebounce = null;
    track.addEventListener("scroll", () => {
      clearTimeout(scrollDebounce);
      scrollDebounce = setTimeout(() => handleScrollSettle(), 140);
    }, { passive: true });
  }

  function updatePauseButtonUI() {
    if (!pauseBtn) return;
    pauseBtn.textContent = isUserPaused ? "Play" : "Pause";
  }

  function stopAutoplay() {
    if (autoplayTimer !== null) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
  }

  function startAutoplay() {
    stopAutoplay();
    if (isUserPaused || isHoveredOrFocused || prefersReducedMotion.matches) return;
    autoplayTimer = setInterval(() => {
      if (!document.hidden) {
        navigateRelative(1);
      }
    }, 4500);
  }

  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => {
      isUserPaused = !isUserPaused;
      updatePauseButtonUI();
      if (isUserPaused) {
        stopAutoplay();
      } else {
        startAutoplay();
      }
    });
  }

  carousel.addEventListener("pointerenter", () => {
    isHoveredOrFocused = true;
    stopAutoplay();
  });

  carousel.addEventListener("pointerleave", () => {
    isHoveredOrFocused = false;
    startAutoplay();
  });

  carousel.addEventListener("focusin", () => {
    isHoveredOrFocused = true;
    stopAutoplay();
  });

  carousel.addEventListener("focusout", (event) => {
    if (!carousel.contains(event.relatedTarget)) {
      isHoveredOrFocused = false;
      startAutoplay();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAutoplay();
    } else {
      startAutoplay();
    }
  });

  prefersReducedMotion.addEventListener("change", () => {
    isUserPaused = prefersReducedMotion.matches;
    updatePauseButtonUI();
    if (isUserPaused) {
      stopAutoplay();
    } else {
      startAutoplay();
    }
  });

  // Re-center active slide cleanly on orientation change or viewport resize
  if ("ResizeObserver" in window) {
    const trackResizeObserver = new ResizeObserver(() => {
      if (pendingTargetIndex !== null) return;
      const snapPrev = track.style.scrollSnapType;
      const behaviorPrev = track.style.scrollBehavior;
      track.style.scrollSnapType = "none";
      track.style.scrollBehavior = "auto";
      track.scrollLeft += getSlideCenterOffset(slides[currentIndex]);
      requestAnimationFrame(() => {
        track.style.scrollSnapType = snapPrev || "";
        track.style.scrollBehavior = behaviorPrev || "";
      });
    });
    trackResizeObserver.observe(track);
  }

  // Initial silent sync: park slide 6 before slide 1 and center slide 1 without smooth scroll
  const prevSnap = track.style.scrollSnapType;
  const prevBehavior = track.style.scrollBehavior;
  track.style.scrollSnapType = "none";
  track.style.scrollBehavior = "auto";
  track.style.setProperty("--current", "0");
  track.scrollLeft += getSlideCenterOffset(slides[0]);
  requestAnimationFrame(() => {
    track.style.scrollSnapType = prevSnap || "";
    track.style.scrollBehavior = prevBehavior || "";
  });
  updateMarkers(0);
  updatePauseButtonUI();
  startAutoplay();

  // Eagerly preload all horizontal carousel slides once the gallery nears the viewport
  const preloadCarouselSlides = () => {
    carousel.querySelectorAll("img[loading='lazy']").forEach((img) => {
      img.loading = "eager";
    });
  };
  if ("IntersectionObserver" in window) {
    const galleryPreloadObserver = new IntersectionObserver(
      (entries, obs) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          preloadCarouselSlides();
          obs.disconnect();
        }
      },
      { rootMargin: "250px 0px" }
    );
    galleryPreloadObserver.observe(carousel);
  } else {
    preloadCarouselSlides();
  }
}

/* 7. WhatsApp Instant Quote Builder */
function initBookingForm() {
  const form = document.getElementById("booking-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const eventType = String(data.get("eventType") || "").trim();
    const guests = String(data.get("guests") || "").trim();
    const eventDate = String(data.get("eventDate") || "Flexible").trim() || "Flexible";
    const notes = String(data.get("notes") || "").trim();

    const lines = [
      "Vanakkam Vedha Catering!",
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Event: ${eventType}`,
      `Estimated Guests: ${guests}`,
      `Preferred Date: ${eventDate}`,
    ];
    if (notes) {
      lines.push(`Preferences: ${notes}`);
    }

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  });
}

initFooterYear();
initResponsiveNavbar();
initStickyHeaderState();
initActiveSectionIndicator();
initScrollRevealAnimations();
initMenuFilters();
initGalleryCarousel();
initBookingForm();
