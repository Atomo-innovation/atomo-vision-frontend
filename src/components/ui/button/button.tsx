import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/utils/cn';

import { Spinner } from '../spinner';

const buttonVariants = cva(
  'inline-flex cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-full text-xs font-semibold tracking-tight transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-spring focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100',
  {
    variants: {
      variant: {
        default:
          'border border-[#1b55f5] bg-[#1b55f5] text-white shadow-[0_1px_2px_0_rgba(27,85,245,0.2),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#1545c9] hover:shadow-[0_2px_8px_0_rgba(27,85,245,0.35)] active:bg-[#0f36a5]',
        dark:
          'border border-slate-900 bg-slate-900 text-white shadow-[0_1px_2px_0_rgba(0,0,0,0.08),inset_0_1px_0_0_rgba(255,255,255,0.16)] hover:bg-slate-800 hover:shadow-[0_2px_6px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.2)] active:bg-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:active:bg-slate-900',
        brand:
          'border border-[#1b55f5] bg-[#1b55f5] text-white shadow-[0_1px_2px_0_rgba(27,85,245,0.2),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#1545c9] hover:shadow-[0_2px_8px_0_rgba(27,85,245,0.35)] active:bg-[#0f36a5]',
        cta: 'border border-[#ff671d] bg-[#ff671d] text-white shadow-[0_1px_2px_0_rgba(255,103,29,0.2),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-[#e85610] hover:shadow-[0_2px_8px_0_rgba(255,103,29,0.35)] active:bg-[#cc4706]',
        destructive:
          'border border-red-200/90 bg-red-50 text-red-700 shadow-sm hover:border-red-600 hover:bg-red-600 hover:text-white hover:shadow-[0_2px_8px_rgba(220,38,38,0.25)] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-600',
        outline:
          'border border-slate-200/90 bg-white text-slate-800 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm dark:border-white/10 dark:bg-[#182030] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-[#202b40] dark:hover:text-white',
        secondary:
          'border border-slate-200/80 bg-slate-100/90 text-slate-800 hover:border-slate-300 hover:bg-slate-200/90 dark:border-white/10 dark:bg-[#182030] dark:text-slate-200 dark:hover:bg-[#202b40]',
        ghost:
          'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 active:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15',
        link: 'text-[#1b55f5] underline-offset-4 hover:underline active:scale-100',
        emerald:
          'border border-emerald-600 bg-emerald-600 text-white shadow-[0_1px_2px_0_rgba(0,0,0,0.08),inset_0_1px_0_0_rgba(255,255,255,0.2)] hover:bg-emerald-500 hover:shadow-[0_2px_8px_rgba(16,185,129,0.3)] active:bg-emerald-700',
      },
      size: {
        default: 'h-9 px-4 py-2 text-xs rounded-full',
        sm: 'hit-target h-8 rounded-full px-3 text-xs',
        xs: 'hit-target h-7 rounded-full px-2.5 text-xs',
        lg: 'h-11 rounded-full px-6 text-sm',
        icon: 'hit-target size-9 rounded-full',
        'icon-sm': 'hit-target size-7 rounded-full',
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
        disabled={isLoading || props.disabled}
        {...props}
      >
        {isLoading && <Spinner size="sm" className="mr-2 text-current" />}
        {!isLoading && icon && (
          <span className="mr-1.5" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className='flex'>{children}</span>
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
