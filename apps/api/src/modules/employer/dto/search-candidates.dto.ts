import { z } from 'zod';

const skillsSchema = z.preprocess(
  (value) => {
    if (Array.isArray(value))
      return value.flatMap((entry) => String(entry).split(',')).map((entry) => entry.trim()).filter(Boolean);
    if (typeof value === 'string') return value.split(',').map((entry) => entry.trim()).filter(Boolean);
    return value;
  },
  z.array(z.string().trim().min(1).max(100)).max(20).optional(),
);

export const searchCandidatesSchema = z.object({
  q: z.string().trim().max(300).optional().default(''),
  skills: skillsSchema,
  location: z.string().trim().max(200).optional(),
  workMode: z.enum(['remote', 'onsite', 'hybrid']).optional(),
  page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(20).optional().default(10),
});

export type SearchCandidatesDto = z.infer<typeof searchCandidatesSchema>;
