import {
  BrainCircuit,
  FileCode2,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

import { DetectionModel } from '../types';
import { getModelIcon } from '../utils/icons';

type ModelsListProps = {
  models: DetectionModel[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpenDetails: (model: DetectionModel) => void;
  onAdd: () => void;
  onDelete: (model: DetectionModel) => void;
  canMutate: boolean;
  isDeleting?: boolean;
};

export const ModelsList = ({
  models,
  selectedId,
  onSelect,
  onOpenDetails,
  onAdd,
  onDelete,
  canMutate,
  isDeleting,
}: ModelsListProps) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredModels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return models;
    return models.filter(
      (model) =>
        model.model_name.toLowerCase().includes(query) ||
        (model.model_type && model.model_type.toLowerCase().includes(query)) ||
        (model.model_file && model.model_file.toLowerCase().includes(query)),
    );
  }, [models, searchQuery]);

  return (
    <section className="card-elevation-light dark:card-elevation-dark flex flex-col rounded-xl transition-colors">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Detection Models
            </h2>
            <span className="inline-flex items-center rounded-full border border-border bg-muted/40 px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground">
              {models.length}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your AI detection models, model types, files, and thresholds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {models.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search models..."
                aria-label="Search models"
                className="h-9 w-52 rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-64"
              />
            </div>
          )}
          {canMutate && (
            <Button
              type="button"
              onClick={onAdd}
              className="shadow-sm transition-all active:scale-[0.97]"
            >
              <Plus className="mr-1.5 size-4" /> Add Model
            </Button>
          )}
        </div>
      </header>

      {models.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm ring-1 ring-border">
            <BrainCircuit className="size-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            No models found
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Get started by adding a new AI detection model to enhance your
            surveillance capabilities.
          </p>
          {canMutate && (
            <Button
              type="button"
              onClick={onAdd}
              className="mt-6 shadow-sm transition-all active:scale-[0.97]"
              variant="outline"
            >
              <Plus className="mr-1.5 size-4" /> Add Model
            </Button>
          )}
        </div>
      ) : filteredModels.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <p className="text-sm font-medium text-foreground">
            No models match &ldquo;{searchQuery}&rdquo;
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSearchQuery('')}
            className="mt-3"
          >
            Clear search
          </Button>
        </div>
      ) : (
        <div className="max-h-[600px] divide-y divide-border overflow-y-auto bg-card/50">
          {filteredModels.map((model) => {
            const isSelected = selectedId === model.model_id;
            const Icon = getModelIcon(model.model_name);
            return (
              <div
                key={model.model_id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(model.model_id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(model.model_id);
                  }
                }}
                className={cn(
                  'group flex cursor-pointer items-center justify-between gap-4 p-5 outline-none transition-all hover:bg-muted/30 focus-visible:bg-muted/30',
                  isSelected && 'bg-primary/5 hover:bg-primary/5',
                  model.is_deleted && 'opacity-65',
                )}
              >
                <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                  <div
                    className={cn(
                      'flex size-11 shrink-0 items-center justify-center rounded-xl border shadow-sm transition-colors',
                      isSelected
                        ? 'border-primary/20 bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground group-hover:border-primary/30 group-hover:text-foreground',
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={cn(
                          'truncate text-sm font-semibold transition-colors',
                          isSelected
                            ? 'text-primary'
                            : 'text-foreground group-hover:text-primary',
                        )}
                      >
                        {model.model_name}
                      </h3>
                      {model.model_type && (
                        <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                          {model.model_type}
                        </span>
                      )}
                      {model.is_deleted && (
                        <span className="inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                          Deleted
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 px-2 py-0.5">
                        <span className="opacity-75">Threshold</span>
                        <span className="font-semibold text-foreground">
                          {(model.confidence_threshold * 100).toFixed(0)}%
                        </span>
                      </span>
                      {model.model_file && (
                        <>
                          <span className="opacity-40">•</span>
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                            <FileCode2 className="size-3.5 shrink-0 opacity-75" />
                            <span className="max-w-[220px] truncate">
                              {model.model_file}
                            </span>
                          </span>
                        </>
                      )}
                      <span className="opacity-40">•</span>
                      <span>
                        Created{' '}
                        {new Date(model.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 sm:opacity-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 bg-card shadow-sm transition-all active:scale-[0.97]"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDetails(model);
                    }}
                  >
                    <MoreHorizontal className="mr-1.5 size-4" />
                    Details
                  </Button>

                  {canMutate && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Delete ${model.model_name}`}
                      disabled={isDeleting}
                      className="size-8 bg-card text-destructive shadow-sm transition-all hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive active:scale-[0.97] disabled:opacity-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(model);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
