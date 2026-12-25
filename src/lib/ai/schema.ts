import { z } from 'zod';
export const taskDraft = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).default(''),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !isNaN(+t) && t.toISOString().startsWith(d); }).nullable().default(null),
  checklist: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
});
export const draftResult = z.object({ tasks: z.array(taskDraft).max(20), missing_information: z.array(z.string().max(300)).max(10).default([]) });
export const applyBody = z.object({ items: z.array(taskDraft.extend({ key: z.string().uuid() })).min(1).max(20) });
export type DraftResult = z.infer<typeof draftResult>;
