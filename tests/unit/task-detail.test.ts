import { describe, it, expect } from 'vitest';
import { stepIndex, ukuranFile, jenisFile, SUMBER_FILE, STEPS } from '@/lib/task-detail';
import { shortActivity } from '@/lib/activity';

describe('stepIndex', () => {
  it('memetakan status ke tahap penunjuk progres', () => {
    expect(STEPS).toHaveLength(4);
    expect(stepIndex('not_started')).toBe(0);
    expect(stepIndex('todo')).toBe(0);
    expect(stepIndex('in_progress')).toBe(1);
    expect(stepIndex('revision')).toBe(1);   // revisi kembali ke "Dikerjakan"
    expect(stepIndex('in_review')).toBe(2);
    expect(stepIndex('completed')).toBe(3);
    expect(stepIndex('cancelled')).toBe(-1);
  });
});

describe('ukuranFile', () => {
  it('memakai koma desimal dan satuan yang sesuai', () => {
    expect(ukuranFile(2.6 * 1024 ** 2)).toBe('2,6 MB');
    expect(ukuranFile(500)).toBe('1 KB');
    expect(ukuranFile(300 * 1024)).toBe('300 KB');
    expect(ukuranFile(1.5 * 1024 ** 3)).toBe('1,5 GB');
    expect(ukuranFile(null)).toBe('');
    expect(ukuranFile('abc')).toBe('');
  });
});

describe('jenisFile / SUMBER_FILE', () => {
  it('mengenali jenis dari ekstensi, mime, atau link', () => {
    expect(jenisFile({ file_name: 'poster-desember-v3.pdf' })).toBe('PDF');
    expect(jenisFile({ file_name: 'a.docx' })).toBe('DOCX');
    expect(jenisFile({ file_name: 'foto', mime_type: 'image/png' })).toBe('IMG');
    expect(jenisFile({ external_url: 'https://figma.com/x' })).toBe('LINK');
    expect(jenisFile({ file_name: 'Teks' })).toBe('FILE');
  });
  it('menyebut sumber berkas', () => {
    expect(SUMBER_FILE({ provider_file_id: 'abc' })).toBe('Google Drive');
    expect(SUMBER_FILE({ storage_path: 'x/y' })).toBe('Penyimpanan tim');
    expect(SUMBER_FILE({})).toBe('');
  });
});

describe('shortActivity', () => {
  it('memberi judul singkat untuk kartu Aktivitas', () => {
    expect(shortActivity({ event_type: 'task.created' })).toBe('Tugas dibuat');
    expect(shortActivity({ event_type: 'task.status_changed', metadata: { from: 'todo', to: 'in_progress' } })).toBe('Tugas dimulai');
    expect(shortActivity({ event_type: 'task.status_changed', metadata: { from: 'completed', to: 'in_progress' } })).toBe('Tugas dibuka kembali');
    expect(shortActivity({ event_type: 'submission.created', metadata: { submission_number: 2 } })).toBe('Submission #2 dikirim');
    expect(shortActivity({ event_type: 'review.revision_requested' })).toBe('Revisi diminta');
    expect(shortActivity({ event_type: 'review.approved' })).toBe('Submission disetujui');
  });
});
