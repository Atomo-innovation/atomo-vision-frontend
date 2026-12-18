import { z } from 'zod';

import type { CreateDetectionModelDTO } from './types';

export const MODEL_NAME_DEFAULT_TYPES: Record<string, string> = {
  Person: 'person',
  Fire: 'fire',
  'Face detection + recognition': 'face',
  Safety: 'safety',
  Vehicle: 'vehicle',
  Smoke: 'smoke',
};

export const modelFormSchema = z.object({
  model_name: z.string().trim().min(1, 'Model name is required'),
  model_type: z.string().optional().nullable(),
  model_file: z.string().optional().nullable(),
  confidence_threshold: z.coerce
    .number()
    .min(0.01, 'Must be at least 0.01')
    .max(1, 'Cannot exceed 1.0'),
});

export type ModelFormValues = z.infer<typeof modelFormSchema>;

const normalizeNullableString = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const toModelPayload = (
  values: ModelFormValues,
): CreateDetectionModelDTO => ({
  model_name: values.model_name.trim(),
  confidence_threshold: Number(values.confidence_threshold),
  model_type: normalizeNullableString(values.model_type),
  model_file: normalizeNullableString(values.model_file),
});

export const extractApiErrorMessage = (
  error: unknown,
  fallback = 'Unknown error occurred',
): string => {
  if (error && typeof error === 'object' && 'response' in error) {
    const detail = (error as { response?: { data?: { detail?: unknown } } })
      .response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const joined = detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item
            ? String((item as { msg?: unknown }).msg ?? '')
            : '',
        )
        .filter(Boolean)
        .join(', ');
      if (joined) return joined;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
