import { MoreHorizontal, Trash2, Plus, BrainCircuit } from 'lucide-react';
import React from 'react';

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
  return (
    <section className="card-elevation-light dark:card-elevation-dark flex flex-col rounded-xl transition-colors">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Detection Models
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your AI detection models and thresholds.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
              onClick={onAdd}
              className="mt-6 shadow-sm transition-all active:scale-[0.97]"
              variant="outline"
            >
              <Plus className="mr-1.5 size-4" /> Add Model
            </Button>
          )}
        </div>
      ) : (
        <div className="max-h-[600px] divide-y divide-border overflow-y-auto bg-card/50">
          {models.map((model) => {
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
                  'group flex cursor-pointer items-center justify-between p-5 transition-all outline-none focus-visible:bg-muted/30 hover:bg-muted/30',
                  isSelected && 'bg-primary/5 hover:bg-primary/5',
                )}
              >
                <div className="flex items-center gap-5">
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
                  <div>
                    <h3
                      className={cn(
                        'text-sm font-semibold transition-colors',
                        isSelected
                          ? 'text-primary'
                          : 'text-foreground group-hover:text-primary',
                      )}
                    >
                      {model.model_name}
                    </h3>
                    <div className="mt-1 flex items-center gap-2.5 text-[13px] font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 px-2 py-0.5">
                        <span className="opacity-75">Threshold</span>
                        <span className="font-semibold text-foreground">
                          {(model.confidence_threshold * 100).toFixed(0)}%
                        </span>
                      </span>
                      <span className="opacity-40">•</span>
                      <span>
                        Created{' '}
                        {new Date(model.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 sm:opacity-100">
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
