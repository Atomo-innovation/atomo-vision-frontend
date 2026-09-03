import { Info, CircleAlert, CircleX, CircleCheck, X } from 'lucide-react';
import { useEffect } from 'react';

import { cn } from '@/utils/cn';

const icons = {
  info: <Info className="size-5 text-cyan-600" aria-hidden="true" />,
  success: (
    <CircleCheck className="size-5 text-emerald-600" aria-hidden="true" />
  ),
  warning: <CircleAlert className="size-5 text-amber-600" aria-hidden="true" />,
  error: <CircleX className="size-5 text-red-600" aria-hidden="true" />,
};

const badgeStyles = {
  info: 'bg-cyan-50 border-cyan-200/80',
  success: 'bg-emerald-50 border-emerald-200/80',
  warning: 'bg-amber-50 border-amber-200/80',
  error: 'bg-red-50 border-red-200/80',
};

export type NotificationProps = {
  notification: {
    id: string;
    type: keyof typeof icons;
    title: string;
    message?: string;
  };
  onDismiss: (id: string) => void;
};

export const Notification = ({
  notification: { id, type, title, message },
  onDismiss,
}: NotificationProps) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(id);
    }, 3000);

    return () => clearTimeout(timer);
  }, [id, onDismiss]);

  return (
    <div className="flex w-full flex-col items-center space-y-4 sm:items-end">
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_8px_30px_rgb(0,0,0,0.08)] backdrop-blur-md transition-all duration-200 ease-out animate-in fade-in-0 slide-in-from-top-2">
        <div role="alert" aria-label={title}>
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-xl border',
                badgeStyles[type] || 'bg-slate-50 border-slate-200',
              )}
            >
              {icons[type]}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-xs font-bold tracking-tight text-slate-900">
                {title}
              </p>
              {message ? (
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-500">
                  {message}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0">
              <button
                type="button"
                className="inline-flex size-6 items-center justify-center rounded-lg text-slate-400 transition-[background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 active:scale-95"
                onClick={() => {
                  onDismiss(id);
                }}
                aria-label="Close notification"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
