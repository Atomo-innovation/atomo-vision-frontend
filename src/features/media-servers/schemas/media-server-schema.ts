import { z } from 'zod';

const optionalPort = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  },
  z
    .number({ invalid_type_error: 'Port must be a number' })
    .int('Port must be a whole number')
    .min(1, 'Port must be between 1 and 65535')
    .max(65535, 'Port must be between 1 and 65535')
    .nullable()
    .optional(),
);

const optionalText = z.preprocess((value) => {
  if (typeof value !== 'string') return value ?? null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}, z.string().max(255, 'Must be at most 255 characters').nullable().optional());

export const mediaServerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Server name is required')
    .max(200, 'Must be at most 200 characters'),
  type: z.enum(['mediamtx', 'go2rtc']),
  host: z
    .string()
    .trim()
    .min(1, 'Host is required')
    .max(255, 'Must be at most 255 characters'),
  rtsp_port: optionalPort,
  http_port: optionalPort,
  webrtc_port: optionalPort,
  username: optionalText,
  password: z
    .string()
    .max(255, 'Must be at most 255 characters')
    .optional()
    .nullable(),
});

export type MediaServerFormValues = z.infer<typeof mediaServerFormSchema>;
