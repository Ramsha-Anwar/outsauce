import { z } from 'zod';

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), 'URL must use HTTP or HTTPS');
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

const jobFieldsSchema = z.object({
  title: z.string().trim().min(1).max(255),
  company_name: z.string().trim().min(1).max(255),
  description: z.string().trim().min(1).max(20000),
  location: optionalText(255),
  work_mode: z
    .enum(['remote', 'onsite', 'hybrid', 'unknown'])
    .default('unknown'),
  employment_type: z
    .enum([
      'full_time',
      'part_time',
      'contract',
      'internship',
      'temporary',
      'unknown',
    ])
    .default('unknown'),
  seniority: optionalText(100),
  categories: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  contact_email: z.string().trim().email().max(320).optional().nullable(),
  apply_url: httpUrl.optional().nullable(),
});

export const createJobSchema = jobFieldsSchema.refine(
  (value) => Boolean(value.contact_email || value.apply_url),
  {
    message: 'Provide a valid contact_email or apply_url',
    path: ['contact_email'],
  },
);

export const updateJobSchema = jobFieldsSchema.partial();

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
