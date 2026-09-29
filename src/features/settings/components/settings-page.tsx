import { useState, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useInRouterContext, useSearchParams } from 'react-router';

import { cn } from '@/utils/cn';

export type SettingsSection = {
  id: string;
  label: string;
  content: ReactNode;
};

type SettingsPageProps = {
  sections: SettingsSection[];
};

const SettingsPageWithRouter = ({ sections }: SettingsPageProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const active =
    sections.find((section) => section.id === urlTab) ?? sections[0];

  const handleSelectTab = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <SettingsLayout
      sections={sections}
      activeId={active?.id}
      onSelectTab={handleSelectTab}
      content={active?.content}
    />
  );
};

const SettingsPageWithoutRouter = ({ sections }: SettingsPageProps) => {
  const [tab, setTab] = useState(sections[0]?.id ?? '');
  const active = sections.find((section) => section.id === tab) ?? sections[0];

  return (
    <SettingsLayout
      sections={sections}
      activeId={active?.id}
      onSelectTab={setTab}
      content={active?.content}
    />
  );
};

type SettingsLayoutProps = {
  sections: SettingsSection[];
  activeId?: string;
  onSelectTab: (id: string) => void;
  content?: ReactNode;
};

const SettingsLayout = ({
  sections,
  activeId,
  onSelectTab,
  content,
}: SettingsLayoutProps) => {
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] sm:p-5">
        <div>
          <h1 className="font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
            System & Application Settings
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Configure surveillance cluster parameters, user roles, and network
            endpoints
          </p>
        </div>

        {/* Tab Navigation */}
        <nav
          className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-white/5"
          aria-label="Settings section tabs"
        >
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]',
                item.id === activeId
                  ? 'bg-[#1b55f5] text-white shadow-[0_1px_2px_0_rgba(27,85,245,0.2)]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#182030] hover:text-slate-900 dark:hover:text-white',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content Container */}
      <div className="max-w-4xl rounded-2xl border border-slate-200/85 bg-white p-6 text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] dark:text-slate-100">
        <ErrorBoundary
          fallbackRender={({ resetErrorBoundary }) => (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900/40 dark:bg-rose-950/20">
              <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                Failed to load this settings section
              </h3>
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                An error occurred while displaying this configuration panel.
              </p>
              <button
                type="button"
                onClick={resetErrorBoundary}
                className="mt-4 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 focus:outline-none"
              >
                Retry
              </button>
            </div>
          )}
        >
          {content}
        </ErrorBoundary>
      </div>
    </div>
  );
};

export const SettingsPage = ({ sections }: SettingsPageProps) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <SettingsPageWithRouter sections={sections} />;
  }
  return <SettingsPageWithoutRouter sections={sections} />;
};
