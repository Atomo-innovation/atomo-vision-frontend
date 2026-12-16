import {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from 'react-hook-form';

import { cn } from '@/utils/cn';

import { MODEL_NAME_DEFAULT_TYPES, ModelFormValues } from '../schemas';
import { MODEL_NAMES, MODEL_TYPE_PRESETS } from '../types';

type ModelFormFieldsProps = {
  register: UseFormRegister<ModelFormValues>;
  watch: UseFormWatch<ModelFormValues>;
  setValue: UseFormSetValue<ModelFormValues>;
  errors: FieldErrors<ModelFormValues>;
  disabled?: boolean;
  idPrefix: string;
  autoSuggestTypeOnPreset?: boolean;
};

const PRESET_DEFAULT_TYPE_VALUES = new Set(
  Object.values(MODEL_NAME_DEFAULT_TYPES),
);

export const ModelFormFields = ({
  register,
  watch,
  setValue,
  errors,
  disabled = false,
  idPrefix,
  autoSuggestTypeOnPreset = false,
}: ModelFormFieldsProps) => {
  const currentName = watch('model_name') ?? '';
  const currentType = watch('model_type') ?? '';
  const rawThreshold = watch('confidence_threshold');
  const numericThreshold = Number(rawThreshold);
  const clampedThreshold = Number.isFinite(numericThreshold)
    ? Math.min(1, Math.max(0.01, numericThreshold))
    : 0.5;
  const percentDisplay = Number.isFinite(numericThreshold)
    ? `${Math.round(clampedThreshold * 100)}%`
    : '—';

  const handleSelectNamePreset = (presetName: string) => {
    setValue('model_name', presetName, {
      shouldDirty: true,
      shouldValidate: true,
    });
    if (autoSuggestTypeOnPreset) {
      const currentTrimmed = (currentType || '').trim();
      const canAutofill =
        !currentTrimmed || PRESET_DEFAULT_TYPE_VALUES.has(currentTrimmed);
      const suggestedType = MODEL_NAME_DEFAULT_TYPES[presetName];
      if (canAutofill && suggestedType) {
        setValue('model_type', suggestedType, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    }
  };

  const nameId = `${idPrefix}_model_name`;
  const typeId = `${idPrefix}_model_type`;
  const fileId = `${idPrefix}_model_file`;
  const thresholdId = `${idPrefix}_confidence_threshold`;

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor={nameId}
          className="mb-1.5 block text-[13px] font-medium text-foreground"
        >
          Model Name <span className="text-destructive">*</span>
        </label>
        <input
          id={nameId}
          type="text"
          disabled={disabled}
          placeholder="e.g. Person, Fire, Vehicle, Safety"
          {...register('model_name')}
          className="block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted/50 disabled:text-muted-foreground"
        />
        {!disabled && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MODEL_NAMES.map((preset) => {
              const isActive =
                currentName.trim().toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectNamePreset(preset)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
                    isActive
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-muted/40 text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        )}
        {errors.model_name && (
          <p className="mt-1.5 text-xs font-medium text-destructive">
            {errors.model_name.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor={typeId}
          className="mb-1.5 block text-[13px] font-medium text-foreground"
        >
          Model Type
        </label>
        <input
          id={typeId}
          type="text"
          disabled={disabled}
          placeholder="e.g. person, face, fire, vehicle, detection"
          {...register('model_type')}
          className="block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted/50 disabled:text-muted-foreground"
        />
        {!disabled && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MODEL_TYPE_PRESETS.map((preset) => {
              const isActive =
                (currentType || '').trim().toLowerCase() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setValue('model_type', preset, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className={cn(
                    'rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors',
                    isActive
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-muted/40 text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        )}
        {errors.model_type && (
          <p className="mt-1.5 text-xs font-medium text-destructive">
            {errors.model_type.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor={fileId}
          className="mb-1.5 block text-[13px] font-medium text-foreground"
        >
          Model File
        </label>
        <input
          id={fileId}
          type="text"
          disabled={disabled}
          placeholder="e.g. yolov8n.pt or models/person.onnx (optional)"
          {...register('model_file')}
          className="block w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground shadow-sm transition-colors placeholder:font-sans placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted/50 disabled:text-muted-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Optional weights filename or path used by inference devices.
        </p>
        {errors.model_file && (
          <p className="mt-1.5 text-xs font-medium text-destructive">
            {errors.model_file.message}
          </p>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor={thresholdId}
            className="text-[13px] font-medium text-foreground"
          >
            Confidence Threshold (0.01 - 1.0){' '}
            <span className="text-destructive">*</span>
          </label>
          <span className="rounded-md bg-muted/60 px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
            {percentDisplay}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min="0.01"
            max="1"
            step="0.01"
            disabled={disabled}
            aria-label="Confidence Threshold Slider"
            value={clampedThreshold}
            onChange={(e) =>
              setValue('confidence_threshold', Number(e.target.value), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            className="h-2 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
          />
          <input
            id={thresholdId}
            type="number"
            step="0.01"
            min="0.01"
            max="1"
            disabled={disabled}
            {...register('confidence_threshold')}
            className="block w-24 rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted/50 disabled:text-muted-foreground"
          />
        </div>
        {errors.confidence_threshold && (
          <p className="mt-1.5 text-xs font-medium text-destructive">
            {errors.confidence_threshold.message}
          </p>
        )}
      </div>
    </div>
  );
};
