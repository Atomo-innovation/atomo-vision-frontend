import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/utils/cn';

import { Spinner } from '../spinner';

const buttonVariants = cva(
  'inline-flex cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-xl text-xs font-semibold tracking-tight transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100',
  {
    variants: {
      variant: {
        default:
          'border border-slate-900 bg-slate-900 text-white shadow-[0_1px_2px_0_rgba(0,0,0,0.08),inset_0_1px_0_0_rgba(255,255,255,0.16)] hover:bg-slate-800 hover:shadow-[0_2px_6px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.2)] active:bg-slate-950',
        destructive:
          'border border-red-200/90 bg-red-50 text-red-700 shadow-sm hover:border-red-600 hover:bg-red-600 hover:text-white hover:shadow-[0_2px_8px_rgba(220,38,38,0.25)]',
        outline:
          'border border-slate-200/90 bg-white text-slate-800 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm',
        secondary:
          'border border-slate-200/80 bg-slate-100/90 text-slate-800 hover:border-slate-300 hover:bg-slate-200/90',
        ghost:
          'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 active:bg-slate-200/80',
        link: 'text-slate-900 underline-offset-4 hover:underline active:scale-100',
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
