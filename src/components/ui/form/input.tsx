/**
 * INPUT = ready-made text box for forms
 *
 * It shows 3 things:
 *   1. Label (example: First Name)
 *   2. Input box (where user types)
 *   3. Error (red text if something is wrong)
 *
 * Parent uses it like this:
 *   <Input
 *     label="First Name"
 *     registration={register('firstName')}
 *     error={formState.errors['firstName']}
 *   />
 */

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
// Type for register('fieldName') — connects input to the form
import { type UseFormRegisterReturn } from 'react-hook-form';

// Join CSS classes together
import { cn } from '@/utils/cn';

// Puts label + input + error together
import { FieldWrapper, FieldWrapperPassThroughProps } from './field-wrapper';

// What you can pass to Input:
// - normal input things (type, placeholder, ...)
// - label + error
// - registration (links to form)
type InputProps = React.InputHTMLAttributes<HTMLInputElement> &
  FieldWrapperPassThroughProps & {
    className?: string;
    // Links this box to React Hook Form
    registration: Partial<UseFormRegisterReturn>;
  };

// Build the Input component
// forwardRef = parent can point to this input if needed
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, label, error, registration, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);
    const isPassword = type === 'password';
    const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

    return (
      // Outside: label on top, error at bottom
      <FieldWrapper label={label} error={error}>
        <div className="relative">
          <input
            // Box type: text, email, password...
            type={inputType}
          // Look/style of the box
          className={cn(
            'flex h-9 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0c121e] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 shadow-sm transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-slate-300 dark:hover:border-white/20 focus-visible:border-[#1b55f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20 dark:focus-visible:ring-[#1b55f5]/30 disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400 disabled:opacity-60',
            className,
          )}
          // Point to the real HTML input
          ref={ref}
          // Connect to form (saves what user types)
          {...registration}
          // Extra props from parent (autoComplete, etc.)
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
            onClick={() => setShowPassword(!showPassword)}
            tabIndex={-1}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
        </div>
      </FieldWrapper>
    );
  },
);

// Name shown in React DevTools
Input.displayName = 'Input';

export { Input };
