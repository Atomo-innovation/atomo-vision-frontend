import { useEffect, useRef, useState } from 'react';

type UseInViewportOptions = {
  rootMargin?: string;
  threshold?: number;
};

export const useInViewport = <T extends HTMLElement>({
  rootMargin = '120px',
  threshold = 0.2,
}: UseInViewportOptions = {}) => {
  const ref = useRef<T | null>(null);
  const [isInViewport, setIsInViewport] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInViewport(entry.isIntersecting);
      },
      { rootMargin, threshold },
    );

    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [rootMargin, threshold]);

  return { ref, isInViewport };
};
