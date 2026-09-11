import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/utils/cn';

import { Spinner } from '../spinner';

const buttonVariants = cva(
  'inline-flex cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-xl text-xs font-semibold tracking-tight transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] focus-visible:ring-offset-2 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100',
  {
    variants: {
      variant: {
        default:
          'border border-slate-900 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 text-white shadow-[0_1px_2px_0_rgba(0,0,0,0.08),inset_0_1px_0_0_rgba(255,255,255,0.16)] hover:bg-slate-800 dark:hover:bg-slate-700 hover:shadow-[0_2px_6px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.2)] active:bg-slate-950 dark:active:bg-slate-900',
        brand:
          'border border-[#1b55f5] bg-[#1b55f5] text-white shadow-[0_1px_2px_0_rgba(27,85,245,0.2),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#1545c9] hover:shadow-[0_2px_8px_0_rgba(27,85,245,0.35)] active:bg-[#0f36a5]',
        cta: 'border border-[#ff671d] bg-[#ff671d] text-white shadow-[0_1px_2px_0_rgba(255,103,29,0.2),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#e85610] hover:shadow-[0_2px_8px_0_rgba(255,103,29,0.35)] active:bg-[#cc4706]',
        destructive:
          'border border-red-200/90 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 shadow-sm hover:border-red-600 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 hover:shadow-[0_2px_8px_rgba(220,38,38,0.25)]',
        outline:
          'border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] text-slate-800 dark:text-slate-200 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50 dark:hover:bg-[#202b40] hover:text-slate-900 dark:hover:text-white hover:shadow-sm',
        secondary:
          'border border-slate-200/80 dark:border-white/10 bg-slate-100/90 dark:bg-[#182030] text-slate-800 dark:text-slate-200 hover:border-slate-300 hover:bg-slate-200/90 dark:hover:bg-[#202b40]',
        ghost:
          'text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white active:bg-slate-200/80 dark:active:bg-white/15',
        link: 'text-[#1b55f5] underline-offset-4 hover:underline active:scale-100',
        emerald:
          'border border-emerald-600 bg-emerald-600 text-white shadow-[0_1px_2px_0_rgba(0,0,0,0.08),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-emerald-500 hover:shadow-[0_2px_8px_rgba(16,185,129,0.3)] active:bg-emerald-700',
      },
      size: {
        default: 'h-9 px-4 py-2 text-xs',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-2xl px-6 text-sm',
        icon: 'size-9 rounded-xl',
        'icon-sm': 'size-7 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    isLoading?: boolean;
    icon?: React.ReactNode;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      children,
      isLoading,
      icon,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {isLoading && <Spinner size="sm" className="mr-2 text-current" />}
        {!isLoading && icon && (
          <span className="mr-1.5" aria-hidden="true">
            {icon}
          </span>
        )}
        <span>{children}</span>
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
