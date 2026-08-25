import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * React state backed by localStorage. It listens to both the
 * browser storage event (other tabs) and a scoped same-tab event so screens
 * sharing a preference remain in sync without a global store or infinite loops.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((previous: T) => T)) => void] {
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  const readValue = useCallback((): T => {
    if (typeof window === 'undefined') return initialValueRef.current;

    try {
      const item = window.localStorage.getItem(key);
      return item ? (JSON.parse(item) as T) : initialValueRef.current;
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValueRef.current;
    }
  }, [key]);

  const [storedValue, setStoredValue] = useState<T>(readValue);

  const setValue = useCallback(
    (value: T | ((previous: T) => T)) => {
      if (typeof window === 'undefined') return;

      try {
        setStoredValue((previous) => {
          const nextValue = value instanceof Function ? value(previous) : value;
          const serialized = JSON.stringify(nextValue);
          const currentItem = window.localStorage.getItem(key);

          if (currentItem === serialized) {
            return nextValue;
          }

          window.localStorage.setItem(key, serialized);

          // Dispatch event with key detail so only listeners for this key react
          window.dispatchEvent(
            new CustomEvent('local-storage', { detail: { key } }),
          );
          return nextValue;
        });
      } catch (error) {
        console.warn(`Error setting localStorage key "${key}":`, error);
      }
    },
    [key],
  );

  useEffect(() => {
    const handleStorageChange = (
      event?: StorageEvent | CustomEvent<{ key?: string }>,
    ) => {
      if (event) {
        if ('key' in event && event.key && event.key !== key) return;
        if ('detail' in event && event.detail?.key && event.detail.key !== key)
          return;
      }
      const freshValue = readValue();
      setStoredValue((previous) => {
        if (JSON.stringify(previous) === JSON.stringify(freshValue)) {
          return previous;
        }
        return freshValue;
      });
    };

    window.addEventListener('storage', handleStorageChange as EventListener);
    window.addEventListener(
      'local-storage',
      handleStorageChange as EventListener,
    );
    return () => {
      window.removeEventListener(
        'storage',
        handleStorageChange as EventListener,
      );
      window.removeEventListener(
        'local-storage',
        handleStorageChange as EventListener,
      );
    };
  }, [key, readValue]);

  return [storedValue, setValue];
}
