import { z } from 'zod';

export const parseCvSchema = z.object({
  uploadId: z.string().uuid(),
  autoFillProfile: z.boolean().optional().default(false),
});

export type ParseCvDto = z.infer<typeof parseCvSchema>;
