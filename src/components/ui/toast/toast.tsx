'use client';

import { Toast } from '@base-ui/react/toast';
import {
  CircleAlert as CircleAlertIcon,
  CircleCheck as CircleCheckIcon,
  Info as InfoIcon,
  LoaderCircle as LoaderCircleIcon,
  TriangleAlert as TriangleAlertIcon,
  X as XIcon,
} from 'lucide-react';
import * as React from 'react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';

// ─── Status Icon Map ────────────────────────────────────────────────────────
const TOAST_ICONS = {
  error: CircleAlertIcon,
  info: InfoIcon,
  loading: LoaderCircleIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
} as const;

// ─── Types ──────────────────────────────────────────────────────────────────
type SwipeDirection = 'up' | 'down' | 'left' | 'right';

export type ToastData = {
  rootProps?: Omit<
    React.ComponentProps<typeof Toast.Root>,
    'children' | 'className' | 'swipeDirection' | 'toast'
  >;
  tooltipStyle?: boolean;
  dismissible?: boolean;
};

export type ToastPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

// ─── Helpers ────────────────────────────────────────────────────────────────

function getSwipeDirection(position: ToastPosition): SwipeDirection[] {
  const verticalDirection: SwipeDirection = position.startsWith('top')
    ? 'up'
    : 'down';

  if (position.includes('center')) {
    return [verticalDirection];
  }

  if (position.includes('left')) {
    return ['left', verticalDirection];
  }

  return ['right', verticalDirection];
}

/**
 * Returns an alternating CSS animation class so that deduplicated (upserted)
 * toasts visibly replay a micro-animation each time they update in place.
 */
function upsertReplayClassName(toast: {
  type?: string;
  updateKey?: number;
}): string | undefined {
  const k = toast.updateKey ?? 0;
  if (k <= 0) return undefined;
  const isEven = k % 2 === 0;
  if (toast.type === 'error') {
    return isEven ? 'animate-toast-error-even' : 'animate-toast-error-odd';
  }
  return isEven ? 'animate-toast-success-even' : 'animate-toast-success-odd';
}

// ─── Stacked Toasts (Viewport-Positioned) ───────────────────────────────────

function Toasts({
  position,
  portalProps,
}: {
  position: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement {
  const { toasts } = Toast.useToastManager();
  const swipeDirection = getSwipeDirection(position);

  return (
    <Toast.Portal data-slot="toast-portal" {...portalProps}>
      <Toast.Viewport
        className="coss-toast-viewport"
        data-position={position}
        data-slot="toast-viewport"
      >
        {toasts.map((toast) => {
          const Icon = toast.type
            ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS]
            : null;
          const toastData = toast.data as ToastData | undefined;

          return (
            <Toast.Root
              key={toast.id}
              className={cn('coss-toast-root', upsertReplayClassName(toast))}
              data-position={position}
              swipeDirection={swipeDirection}
              toast={toast}
              {...toastData?.rootProps}
            >
              <Toast.Content className="coss-toast-content pointer-events-auto relative flex items-center justify-between gap-2 overflow-hidden px-3.5 py-3 pr-8 text-sm">
                <div className="flex min-w-0 gap-2">
                  {Icon && (
                    <div
                      className="flex shrink-0 items-start pt-0.5"
                      data-slot="toast-icon"
                    >
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          toast.type === 'loading' && 'animate-spin opacity-80',
                          toast.type === 'error' && 'text-destructive',
                          toast.type === 'info' && 'text-cyan-500',
                          toast.type === 'success' && 'text-emerald-500',
                          toast.type === 'warning' && 'text-amber-500',
                        )}
                      />
                    </div>
                  )}

                  <div className="flex min-w-0 flex-col gap-0.5">
                    <Toast.Title
                      className="truncate text-sm font-medium leading-tight"
                      data-slot="toast-title"
                    />
                    <Toast.Description
                      className="break-words text-xs leading-normal text-muted-foreground"
                      data-slot="toast-description"
                    />
                  </div>
                </div>
                {toast.actionProps && (
                  <div className="flex shrink-0 items-center">
                    <Toast.Action
                      className={buttonVariants({ size: 'xs' })}
                      data-slot="toast-action"
                    >
                      {toast.actionProps.children}
                    </Toast.Action>
                  </div>
                )}
                {toastData?.dismissible !== false && (
                  <Toast.Close
                    className="absolute right-2 top-2 inline-flex size-5 items-center justify-center rounded text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    data-slot="toast-close"
                    aria-label="Close notification"
                  >
                    <XIcon className="size-3" />
                  </Toast.Close>
                )}
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

// ─── Anchored Toasts (Element-Positioned) ───────────────────────────────────

function AnchoredToasts({
  portalProps,
}: {
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal data-slot="toast-portal-anchored" {...portalProps}>
      <Toast.Viewport
        className="outline-none"
        data-slot="toast-viewport-anchored"
      >
        {toasts.map((toast) => {
          const Icon = toast.type
            ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS]
            : null;
          const toastData = toast.data as ToastData | undefined;
          const tooltipStyle = toastData?.tooltipStyle ?? false;
          const positionerProps = toast.positionerProps;

          if (!positionerProps?.anchor) {
            return null;
          }

          return (
            <Toast.Positioner
              key={toast.id}
              className="z-[60]"
              style={{ maxWidth: 'min(16rem, var(--available-width))' }}
              data-slot="toast-positioner"
              sideOffset={positionerProps.sideOffset ?? 4}
              toast={toast}
            >
              <Toast.Root
                className={cn(
                  'coss-toast-anchored relative text-balance border bg-popover text-popover-foreground text-xs',
                  tooltipStyle
                    ? 'rounded-md shadow-md'
                    : 'rounded-lg shadow-lg',
                  upsertReplayClassName(toast),
                )}
                {...toastData?.rootProps}
                data-slot="toast-popup"
                toast={toast}
              >
                {tooltipStyle ? (
                  <Toast.Content className="pointer-events-auto px-2 py-1">
                    <Toast.Title data-slot="toast-title" />
                  </Toast.Content>
                ) : (
                  <Toast.Content className="pointer-events-auto relative flex items-center justify-between gap-2 overflow-hidden px-3.5 py-3 pr-8 text-sm">
                    <div className="flex min-w-0 gap-2">
                      {Icon && (
                        <div
                          className="flex shrink-0 items-start pt-0.5"
                          data-slot="toast-icon"
                        >
                          <Icon
                            className={cn(
                              'size-4 shrink-0',
                              toast.type === 'loading' &&
                                'animate-spin opacity-80',
                              toast.type === 'error' && 'text-destructive',
                              toast.type === 'info' && 'text-cyan-500',
                              toast.type === 'success' && 'text-emerald-500',
                              toast.type === 'warning' && 'text-amber-500',
                            )}
                          />
                        </div>
                      )}

                      <div className="flex min-w-0 flex-col gap-0.5">
                        <Toast.Title
                          className="truncate text-sm font-medium leading-tight"
                          data-slot="toast-title"
                        />
                        <Toast.Description
                          className="break-words text-xs leading-normal text-muted-foreground"
                          data-slot="toast-description"
                        />
                      </div>
                    </div>
                    {toast.actionProps && (
                      <div className="flex shrink-0 items-center">
                        <Toast.Action
                          className={buttonVariants({ size: 'xs' })}
                          data-slot="toast-action"
                        >
                          {toast.actionProps.children}
                        </Toast.Action>
                      </div>
                    )}
                    {toastData?.dismissible !== false && (
                      <Toast.Close
                        className="absolute right-2 top-2 inline-flex size-5 items-center justify-center rounded text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                        data-slot="toast-close"
                        aria-label="Close notification"
                      >
                        <XIcon className="size-3" />
                      </Toast.Close>
                    )}
                  </Toast.Content>
                )}
              </Toast.Root>
            </Toast.Positioner>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

// ─── Toast Managers (Imperative Singletons) ─────────────────────────────────

export const toastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

export const anchoredToastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

// ─── Provider Components ────────────────────────────────────────────────────

export interface ToastProviderProps extends Toast.Provider.Props {
  position?: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function ToastProvider({
  children,
  position = 'bottom-right',
  portalProps,
  ...props
}: ToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider toastManager={toastManager} {...props}>
      {children}
      <Toasts portalProps={portalProps} position={position} />
    </Toast.Provider>
  );
}

export interface AnchoredToastProviderProps extends Toast.Provider.Props {
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function AnchoredToastProvider({
  children,
  portalProps,
  ...props
}: AnchoredToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider toastManager={anchoredToastManager} {...props}>
      {children}
      <AnchoredToasts portalProps={portalProps} />
    </Toast.Provider>
  );
}

// ─── Primitive Component Wrappers (Shadcn / Coss UI API Reference) ──────────

export const ToastViewport = React.forwardRef<
  React.ElementRef<typeof Toast.Viewport>,
  React.ComponentPropsWithoutRef<typeof Toast.Viewport>
>(({ className, ...props }, ref) => (
  <Toast.Viewport
    ref={ref}
    className={cn('coss-toast-viewport', className)}
    data-slot="toast-viewport"
    {...props}
  />
));
ToastViewport.displayName = 'ToastViewport';

export const ToastItem = React.forwardRef<
  React.ElementRef<typeof Toast.Root>,
  React.ComponentPropsWithoutRef<typeof Toast.Root>
>(({ className, ...props }, ref) => (
  <Toast.Root
    ref={ref}
    className={cn('coss-toast-root', className)}
    data-slot="toast-root"
    {...props}
  />
));
ToastItem.displayName = 'Toast';
export { ToastItem as Toast };

export const ToastTitle = React.forwardRef<
  React.ElementRef<typeof Toast.Title>,
  React.ComponentPropsWithoutRef<typeof Toast.Title>
>(({ className, ...props }, ref) => (
  <Toast.Title
    ref={ref}
    className={cn('font-medium text-sm leading-tight', className)}
    data-slot="toast-title"
    {...props}
  />
));
ToastTitle.displayName = 'ToastTitle';

export const ToastDescription = React.forwardRef<
  React.ElementRef<typeof Toast.Description>,
  React.ComponentPropsWithoutRef<typeof Toast.Description>
>(({ className, ...props }, ref) => (
  <Toast.Description
    ref={ref}
    className={cn('text-xs text-muted-foreground leading-normal', className)}
    data-slot="toast-description"
    {...props}
  />
));
ToastDescription.displayName = 'ToastDescription';

export const ToastAction = React.forwardRef<
  React.ElementRef<typeof Toast.Action>,
  React.ComponentPropsWithoutRef<typeof Toast.Action>
>(({ className, ...props }, ref) => (
  <Toast.Action
    ref={ref}
    className={cn(buttonVariants({ size: 'xs' }), className)}
    data-slot="toast-action"
    {...props}
  />
));
ToastAction.displayName = 'ToastAction';

export const ToastClose = React.forwardRef<
  React.ElementRef<typeof Toast.Close>,
  React.ComponentPropsWithoutRef<typeof Toast.Close>
>(({ className, children, ...props }, ref) => (
  <Toast.Close
    ref={ref}
    className={cn(
      'absolute right-2 top-2 inline-flex size-5 items-center justify-center rounded text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring',
      className,
    )}
    data-slot="toast-close"
    aria-label="Close notification"
    {...props}
  >
    {children ?? <XIcon className="size-3" />}
  </Toast.Close>
));
ToastClose.displayName = 'ToastClose';

// Re-export the headless primitives for advanced use cases
export { Toast as ToastPrimitive };
