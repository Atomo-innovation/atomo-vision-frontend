/**
 * SetupStepper — progress bar at the top of every setup page.
 *
 * Shows:
 *  - "Step X of N · Label"
 *  - Circles for each step (completed = check, active = filled, upcoming = empty)
 *  - Lines between circles that fill when a step is done
 *
 * Step list comes from SETUP_STEPS in config.ts
 */

// Check icon used for completed steps
import { Check } from 'lucide-react';

import { Link } from 'react-router';

// SETUP_STEPS = the wizard steps; SetupStepNumber = 1..6
import {
  SETUP_STEPS,
  type SetupStepNumber,
  readSetupState,
} from '@/features/setup/config';
import { useSetupStatus } from '@/features/setup/api/get-setup-status';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
// cn = merge Tailwind classes (active / completed / upcoming styles)
import { cn } from '@/utils/cn';

type SetupStepperProps = {
  currentStep: SetupStepNumber; // which step the user is on right now
};

export const SetupStepper = ({ currentStep }: SetupStepperProps) => {
  const setupState = readSetupState();
  const localRole = setupState.device?.deviceRole;
  const isSlave = localRole === 'slave';
  
  const { data: setupStatus } = useSetupStatus();
  const { data: currentDevice } = useCurrentDevice();
  const isMasterAlreadyRegistered = 
    setupStatus?.current_role === 'master' && 
    currentDevice?.deviceRole === 'master' &&
    setupStatus?.is_role_configured &&
    setupStatus?.is_device_configured &&
    setupStatus?.is_company_configured &&
    setupStatus?.is_branch_configured &&
    setupStatus?.is_address_configured &&
    setupStatus?.is_user_configured;

  type StepMeta = {
    step: number;
    key: string;
    label: string;
    path: string;
  };

  let activeSteps: StepMeta[] = SETUP_STEPS.map((s) => ({
    step: s.step as SetupStepNumber,
    key: s.key,
    label: s.label,
    path: s.path,
  }));
  if (isSlave) {
    activeSteps = activeSteps.filter((s) => s.key !== 'user');
    // Map remaining steps so they are 1 to 6 visually
    activeSteps = activeSteps.map((s, idx) => ({
      ...s,
      step: idx + 1,
    }));
  }

  // Total number of steps
  const total = activeSteps.length;
  // Find label for current step. Note: Login route passes currentStep=6 for slaves, and 7 for masters.
  // The remapping above means Login is step 6 when isSlave=true, so this matches perfectly!
  const currentMeta = activeSteps.find((s) => s.step === currentStep);

  return (
    // nav = landmark for accessibility ("Setup progress")
    <nav aria-label="Setup progress" className="w-full">
      {/* Top text: "Device setup" + "Step 3 of 5 · Company" */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Node Configuration Wizard
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-bold text-slate-900 dark:text-slate-100">
              Step {currentStep} of {total}
            </span>
            {/* Show current step label if found */}
            {currentMeta ? (
              <span className="text-slate-500 dark:text-slate-400">
                {' '}
                — {currentMeta.label}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {/* Horizontal list of step circles + labels */}
      <ol className="flex w-full items-start">
        {activeSteps.map(({ step, label, path }, index) => {
          const isActive = step === currentStep; // this is the current step
          const isCompleted = step < currentStep; // already finished
          const isUpcoming = step > currentStep; // not reached yet
          const isLast = index === activeSteps.length - 1; // last item (no line after)

          return (
            <li
              key={step}
              className="relative flex min-w-0 flex-1 flex-col items-center"
            >
              {/* Connector line to the NEXT step (skip for last step) */}
              {!isLast ? (
                <div
                  aria-hidden
                  className="absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-4 h-[2px] bg-slate-200/80 dark:bg-white/10"
                >
                  {/* Dark fill grows when this step is completed */}
                  <div
                    className={cn(
                      'h-full bg-slate-900 dark:bg-white transition-all duration-300',
                      isCompleted ? 'w-full' : 'w-0',
                    )}
                  />
                </div>
              ) : null}

              {isMasterAlreadyRegistered ? (
                <div className="flex flex-col items-center opacity-70 cursor-not-allowed">
                  {/* Circle: check / number / empty style */}
                  <span
                    className={cn(
                      'relative z-10 flex size-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-200',
                      isCompleted &&
                        'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.16)]',
                      isActive &&
                        'bg-[#1b55f5] text-white ring-4 ring-[#1b55f5]/20 shadow-[0_1px_3px_0_rgba(27,85,245,0.25)]',
                      isUpcoming &&
                        'border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] text-slate-400 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)]',
                    )}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    {/* Completed steps show a check icon; others show the step number */}
                    {isCompleted ? (
                      <Check
                        className="size-3.5 text-emerald-400 dark:text-emerald-600"
                        strokeWidth={3}
                        aria-hidden
                      />
                    ) : (
                      step
                    )}
                  </span>
  
                  {/* Label under the circle (Login, Company, etc.) */}
                  <span
                    className={cn(
                      'mt-2 max-w-[7rem] truncate text-center text-xs leading-tight sm:max-w-none',
                      isActive && 'font-bold text-slate-900 dark:text-slate-100',
                      isCompleted &&
                        'font-semibold text-slate-600 dark:text-slate-400',
                      isUpcoming &&
                        'font-medium text-slate-400 dark:text-slate-500',
                    )}
                  >
                    {label}
                  </span>
                </div>
              ) : (
                <Link
                  to={path}
                  className="flex flex-col items-center outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md hover:opacity-80 transition-opacity"
                >
                {/* Circle: check / number / empty style */}
                <span
                  className={cn(
                    'relative z-10 flex size-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-200',
                    isCompleted &&
                      'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.12),inset_0_1px_0_0_rgba(255,255,255,0.16)]',
                    isActive &&
                      'bg-[#1b55f5] text-white ring-4 ring-[#1b55f5]/20 shadow-[0_1px_3px_0_rgba(27,85,245,0.25)]',
                    isUpcoming &&
                      'border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] text-slate-400 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)]',
                  )}
                  aria-current={isActive ? 'step' : undefined}
                >
                  {/* Completed steps show a check icon; others show the step number */}
                  {isCompleted ? (
                    <Check
                      className="size-3.5 text-emerald-400 dark:text-emerald-600"
                      strokeWidth={3}
                      aria-hidden
                    />
                  ) : (
                    step
                  )}
                </span>

                {/* Label under the circle (Login, Company, etc.) */}
                <span
                  className={cn(
                    'mt-2 max-w-[7rem] truncate text-center text-xs leading-tight sm:max-w-none',
                    isActive && 'font-bold text-slate-900 dark:text-slate-100',
                    isCompleted &&
                      'font-semibold text-slate-600 dark:text-slate-400',
                    isUpcoming &&
                      'font-medium text-slate-400 dark:text-slate-500',
                  )}
                >
                  {label}
                </span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
