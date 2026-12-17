/**
 * JISU Confession — Motion & Smooth Scrolling System
 * Fluid, accessible, and lightweight animation system using CSS variables,
 * native smooth scrolling, and Intersection Observer API.
 */

let revealObserver = null;

/**
 * Initializes the motion system:
 * - Checks user prefers-reduced-motion settings
 * - Adds `js-motion` class to documentElement for progressive enhancement
 * - Configures IntersectionObserver for viewport entrance animations
 * - Sets up smooth anchor scrolling with sticky header offset
 */
export function initPageMotion() {
  if (typeof window === 'undefined') return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    // When reduced motion is preferred, ensure all reveal targets are fully visible immediately
    document.querySelectorAll('.reveal-on-scroll').forEach((el) => {
      el.classList.add('is-revealed');
    });
    return;
  }

  // Progressive enhancement flag for animations
  document.documentElement.classList.add('js-motion');

  // Fallback for environments lacking IntersectionObserver
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal-on-scroll').forEach((el) => {
      el.classList.add('is-revealed');
    });
    return;
  }

  revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          // Unobserve to trigger entrance only once and free resources
          observer.unobserve(entry.target);
        }
      });
    },
    {
      root: null,
      rootMargin: '0px 0px -40px 0px', // trigger slightly before element is centered
      threshold: 0.05,
    }
  );

  // Observe initial DOM elements
  observeNewReveals(document);

  // Initialize smooth anchor scrolling
  initSmoothAnchors();
}

/**
 * Observes any unrevealed elements within a given container
 * (e.g. newly loaded dynamic confession cards).
 * @param {ParentNode} container
 */
export function observeNewReveals(container = document) {
  if (!revealObserver) {
    // If observer isn't initialized (e.g., reduced motion or unsupported), ensure visibility
    if (container.querySelectorAll) {
      container.querySelectorAll('.reveal-on-scroll').forEach((el) => {
        el.classList.add('is-revealed');
      });
    }
    return;
  }

  const elements = container.querySelectorAll('.reveal-on-scroll:not(.is-revealed)');
  elements.forEach((el) => revealObserver.observe(el));
}

/**
 * Sets up lightweight native smooth scrolling for all in-page anchor links (href^="#")
 * without scroll-hijacking or momentum manipulation.
 */
export function initSmoothAnchors() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href || href === '#') return;

    // Skip if external or target is empty
    let target = null;
    try {
      target = document.querySelector(href);
    } catch {
      return;
    }

    if (target) {
      e.preventDefault();
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });

      if (window.history && window.history.pushState) {
        window.history.pushState(null, '', href);
      }
    }
  });
}
