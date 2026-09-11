import * as React from 'react';
import { memo } from 'react';
import { type UseFormRegisterReturn } from 'react-hook-form';

import { cn } from '@/utils/cn';

import { FieldWrapper, FieldWrapperPassThroughProps } from './field-wrapper';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> &
  FieldWrapperPassThroughProps & {
    className?: string;
    registration: Partial<UseFormRegisterReturn>;
    options: { label: string; value: string }[];
  };

const Select = memo(
  React.forwardRef<HTMLSelectElement, SelectProps>(
    ({ className, label, error, registration, options, ...props }, ref) => {
      return (
        <FieldWrapper label={label} error={error}>
          <select
            className={cn(
              'flex h-9 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0c121e] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-slate-300 dark:hover:border-white/20 focus-visible:border-[#1b55f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20 dark:focus-visible:ring-[#1b55f5]/30 disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400 disabled:opacity-60',
              className,
            )}
            ref={ref}
            {...registration}
            {...props}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FieldWrapper>
      );
    },
  ),
);
Select.displayName = 'Select';

export { Select };
