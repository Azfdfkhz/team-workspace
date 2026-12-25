import { describe, expect, it } from 'vitest';
import { applyBody, taskDraft } from '../../src/lib/ai/schema';
describe('skema AI', () => {
  it('mengisi default', () => expect(taskDraft.parse({ title: 'A' })).toMatchObject({ priority: 'medium', due_date: null, checklist: [] }));
  it('menolak tanggal mustahil', () => expect(taskDraft.safeParse({ title: 'A', due_date: '2026-02-30' }).success).toBe(false));
  it('apply wajib punya key uuid', () => expect(applyBody.safeParse({ items: [{ title: 'A' }] }).success).toBe(false));
});
