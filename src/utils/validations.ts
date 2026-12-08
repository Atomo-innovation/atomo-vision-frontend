import { z } from 'zod';

export const commonValidations = {
  name: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  designation: z
    .string()
    .trim()
    .min(2, 'Must be at least 2 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  email: z.string().trim().min(1, 'Required').email('Invalid email'),
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
  password: z
    .string()
    .min(8, 'Must be at least 8 characters')
    .max(32, 'Must be at most 32 characters'),
  stringMin1: z.string().trim().min(1, 'Required'),
  ip: z.string().trim().min(1, 'Required'),
  macId: z.string().trim().min(1, 'Required'),
  serialNo: z.string().trim().min(1, 'Required'),
  deviceRole: z.enum(['standalone', 'master', 'slave']),
  deviceStatus: z.enum(['Active', 'Inactive', 'Maintenance', 'offline']),
};

export const userSchema = z
  .object({
    name: z.string().min(1, 'Required').max(80, 'Too long'),
    email: commonValidations.email,
    password: commonValidations.password,
    confirmPassword: z.string().min(1, 'Required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

export type UserFormInput = z.infer<typeof userSchema>;

export const companySchema = z.object({
  companyName: commonValidations.name,
  companyDescription: z
    .string()
    .trim()
    .max(256, 'Must be at most 256 characters')
    .optional(),
  contactPersonName: commonValidations.name,
  contactPersonDesignation: commonValidations.designation,
  contactPersonEmail: commonValidations.email,
  contactPersonMobile: commonValidations.mobile,
});

export type CompanyFormInput = z.infer<typeof companySchema>;

export const branchSchema = z.object({
  branchName: commonValidations.name,
  branchContactPersonName: commonValidations.name,
  branchContactPersonDesignation: commonValidations.designation,
  branchContactPersonEmail: commonValidations.email,
  branchContactPersonPhone: commonValidations.mobile,
});

export type BranchFormInput = z.infer<typeof branchSchema>;

export const addressSchema = z.object({
  countryId: z.string().min(1, 'Required'),
  stateId: z.string().min(1, 'Required'),
  city: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(64, 'Must be at most 64 characters'),
  area: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  locality: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  landmark: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  street: z
    .string()
    .trim()
    .max(128, 'Must be at most 128 characters')
    .optional(),
  postalCode: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(20, 'Must be at most 20 characters'),
  latitude: z.string().trim().max(64, 'Must be at most 64 characters'),
  longitude: z.string().trim().max(64, 'Must be at most 64 characters'),
});

export type AddressFormInput = z.infer<typeof addressSchema>;

export const deviceFieldsSchema = z.object({
  deviceName: commonValidations.stringMin1,
  ip: commonValidations.ip,
  deviceRole: commonValidations.deviceRole,
  serialNo: commonValidations.serialNo,
  macId: commonValidations.macId,
  manufacturingDate: z.string().optional(),
  dnsName: z.string().optional(),
});

export type DeviceFields = z.infer<typeof deviceFieldsSchema>;

export const deviceSettingsSchema = z.object({
  name: commonValidations.stringMin1,
  ip: commonValidations.ip,
  dnsName: z.string().optional(),
  deviceRole: commonValidations.deviceRole,
  status: commonValidations.deviceStatus,
});

export type DeviceSettingsFields = z.infer<typeof deviceSettingsSchema>;

const optionalCoordinate = (label: string, min: number, max: number) =>
  z.preprocess(
    (value) => {
      if (value === '' || value === null || value === undefined)
        return undefined;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : value;
    },
    z
      .number()
      .min(min, `${label} must be between ${min} and ${max}`)
      .max(max, `${label} must be between ${min} and ${max}`)
      .optional(),
  );
export const cameraFieldsSchema = z.object({
  name: commonValidations.stringMin1,
  companyDeviceId: z.string().trim().min(1, 'Select a device'),
  cameraType: z.enum(['RTSP', 'USB', 'MIPI']).default('RTSP'),
  mediaServerId: z.string().optional().nullable(),
  location: commonValidations.stringMin1,
  zoneId: z.string().optional(),
  zone: z.string().optional(),
  department: z.string().optional(),
  cameraGroup: z.string().optional(),
  latitude: optionalCoordinate('Latitude', -90, 90),
  longitude: optionalCoordinate('Longitude', -180, 180),
});

export type CameraFields = z.infer<typeof cameraFieldsSchema>;

export const editCameraFieldsSchema = cameraFieldsSchema.extend({
  cameraStatus: z.enum(['online', 'offline', 'disconnected']),
});

export type EditCameraFields = z.infer<typeof editCameraFieldsSchema>;
