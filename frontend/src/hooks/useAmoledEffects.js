import { useEffect } from 'react';

/**
 * Attaches lightweight IntersectionObserver scroll-reveal classes ONLY when
 * the Nothing AMOLED ('amoled') theme is active and reduced motion is not preferred.
 * Cleans up immediately when switching to any other theme.
 */
export function useAmoledEffects(theme) {
  useEffect(() => {
    if (typeof document === 'undefined' || theme !== 'amoled') {
      return undefined;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof window.IntersectionObserver !== 'function') {
      return undefined;
    }

    const targets = Array.from(document.querySelectorAll('main section, main h1, main h2'));
    if (!targets.length) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('amoled-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const alreadyInView = rect.top < window.innerHeight && rect.bottom > 0;
      el.classList.add('amoled-reveal');
      if (alreadyInView) {
        el.classList.add('amoled-revealed');
      } else {
        observer.observe(el);
      }
    });

    return () => {
      observer.disconnect();
      targets.forEach((el) => {
        el.classList.remove('amoled-reveal', 'amoled-revealed');
      });
    };
  }, [theme]);
}
