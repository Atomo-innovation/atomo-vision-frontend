/**
 * Legacy notification container — now a no-op.
 *
 * Toast rendering is handled by ToastProvider and AnchoredToastProvider
 * via Base UI portals mounted in provider.tsx. This component is kept
 * for import compatibility only.
 */
export const Notifications = () => null;
