import { useState, type ReactNode } from 'react';

import { cn } from '@/utils/cn';

export type SettingsSection = {
  id: string;
  label: string;
  content: ReactNode;
};

type SettingsPageProps = {
  sections: SettingsSection[];
};

export const SettingsPage = ({ sections }: SettingsPageProps) => {
  const [tab, setTab] = useState(sections[0]?.id ?? '');
  const active = sections.find((section) => section.id === tab) ?? sections[0];

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] sm:p-5">
        <div>
          <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            System & Application Settings
          </h1>
          <p className="text-xs font-medium text-slate-500">
            Configure surveillance cluster parameters, user roles, and network
            endpoints
          </p>
        </div>

        {/* Tab Navigation */}
        <nav
          className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3"
          aria-label="Settings section tabs"
        >
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'rounded-xl px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-[background-color,color,box-shadow] duration-150 active:scale-[0.97]',
                item.id === active?.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content Container */}
      <div className="max-w-4xl rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)]">
        {active?.content}
      </div>
    </div>
  );
};
