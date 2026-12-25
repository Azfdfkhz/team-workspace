import { describe, expect, it } from 'vitest';
import { TEMPLATE, parseImport } from '../../src/lib/task-import';
const t = (id: string, after: string[] = []) => ({ id, title: id, after });
describe('import tugas', () => {
  it('membaca contoh di template', () => expect(parseImport(TEMPLATE).map((x) => x.level)).toEqual([0, 1]));
  it('menolak dependency melingkar', () => expect(() => parseImport(JSON.stringify({ tasks: [t('a', ['b']), t('b', ['a'])] }))).toThrow('melingkar'));
  it('menolak id yang tidak ada', () => expect(() => parseImport(JSON.stringify({ tasks: [t('a', ['z'])] }))).toThrow('tidak ada'));
});
