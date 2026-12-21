import Link from 'next/link';
import type { ReactNode } from 'react';
import Icon from './Icon';

export const arr = <T,>(x: T | T[] | null | undefined): T[] =>
  x == null ? [] : Array.isArray(x) ? x : [x];

// "cls" = warna lencana, "dot" = warna titik kecil di dalamnya.
// Nama warna (neutral-soft, ok-soft, dst.) didefinisikan di globals.css
// sehingga otomatis ikut berubah di mode gelap.
export const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  not_started: { label: 'Belum mulai',  cls: 'bg-neutral-soft text-muted',    dot: 'bg-muted' },
  todo:        { label: 'To do',         cls: 'bg-neutral-soft text-ink',      dot: 'bg-muted' },
  in_progress: { label: 'Dikerjakan',    cls: 'bg-info-soft text-info',        dot: 'bg-info' },
  in_review:   { label: 'Direview',      cls: 'bg-warn-soft text-warn',        dot: 'bg-warn' },
  revision:    { label: 'Revisi',        cls: 'bg-bad-soft text-bad',          dot: 'bg-bad' },
  completed:   { label: 'Selesai',       cls: 'bg-ok-soft text-ok',            dot: 'bg-ok' },
  cancelled:   { label: 'Dibatalkan',    cls: 'bg-neutral-soft text-muted',    dot: 'bg-line-strong' },
};

export const PRIORITY: Record<string, string> = {
  low: 'Rendah', medium: 'Sedang', high: 'Tinggi', urgent: 'Mendesak',
};

export const PRIORITY_CLS: Record<string, string> = {
  low:    'text-muted',
  medium: 'text-primary-dark',
  high:   'text-warn',
  urgent: 'text-bad font-semibold',
};

export const fmt = (d?: string | null) =>
  d
    ? new Date(d).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

export const isOverdue = (t: any) =>
  !!t.due_at &&
  new Date(t.due_at) < new Date() &&
  !['completed', 'cancelled'].includes(t.status);

/* ── Status badge ──────────────────────────────────────── */
export const StatusBadge = ({ s }: { s: string }) => {
  const st = STATUS[s];
  return (
    <span className={`badge ${st?.cls ?? 'bg-neutral-soft text-muted'}`}>
      <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full ${st?.dot ?? 'bg-muted'}`} />
      {st?.label ?? s}
    </span>
  );
};

/* ── List header (judul bagian + garis tegas) ──────────── */
/** Pola judul bagian: judul serif, jumlah kecil, tautan "Lihat semua", lalu garis tegas yang membuka daftar baris. */
export const ListHeader = ({ title, count, href, linkLabel = 'Lihat semua' }: { title: string; count?: string; href?: string; linkLabel?: string }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-3">
    <div className="flex min-w-0 items-baseline gap-4">
      <h2 className="section-title-sm !text-[28px] !leading-[34px] !font-normal">{title}</h2>
      {count && <span className="num text-sm text-faint">{count}</span>}
    </div>
    {href && <Link href={href} className="shrink-0 text-sm font-medium text-primary-dark underline underline-offset-4 hover:text-forest">{linkLabel}</Link>}
  </div>
);

/* ── Page hero (Phase 03): eyebrow kecil · judul serif besar · kalimat pengantar italic · aksi di kanan ── */
export const PageHero = ({ eyebrow, title, lead, action, id }: { eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; action?: ReactNode; id?: string }) => (
  <header className="mb-10 md:mb-12">
    {eyebrow && <p className="mb-4 text-sm font-medium text-primary-dark">{eyebrow}</p>}
    <h1 id={id} className="page-title">{title}</h1>
    {(lead || action) && (
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        {lead ? <p className="max-w-3xl font-serif text-xl italic leading-8 text-muted md:text-lead">{lead}</p> : <span />}
        {action && <div className="flex flex-wrap items-center gap-3">{action}</div>}
      </div>)}
  </header>
);

/* ── Page header ───────────────────────────────────────── */
export const PageHeader = ({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) => (
  <div className="mb-8 flex flex-wrap items-start justify-between gap-4 md:mb-12">
    <div className="min-w-0">
      <h1 className="page-title">{title}</h1>
      {sub && <p className="page-sub">{sub}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

/* ── Empty state ───────────────────────────────────────── */
export const Empty = ({ children, icon, action }: { children: ReactNode; icon?: string; action?: ReactNode }) => (
  <div className="card flex flex-col items-center gap-3 border-dashed bg-sunken px-4 py-12 text-center shadow-none sm:py-14">
    {icon && <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-muted"><Icon name={icon} className="h-6 w-6" /></span>}
    <p className="max-w-md text-sm leading-6 text-muted">{children}</p>
    {action}
  </div>
);

/* ── Error state (halaman gagal dimuat) ────────────────── */
/** Menjelaskan apa yang terjadi dan memberi jalan keluar: coba lagi, atau kembali ke Dashboard. */
export const ErrorState = ({ title = 'Halaman tidak dapat dimuat', children, onRetry }: { title?: string; children?: ReactNode; onRetry?: () => void }) => (
  <div role="alert" className="card mx-auto mt-10 flex max-w-lg flex-col items-center gap-3 px-6 py-12 text-center">
    <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bad-soft text-bad"><Icon name="alert" className="h-6 w-6" /></span>
    <h1 className="text-lg font-semibold text-ink">{title}</h1>
    <p className="max-w-md text-sm leading-6 text-muted">{children ?? 'Terjadi kendala saat mengambil data. Data Anda tidak berubah.'}</p>
    <div className="mt-2 flex flex-wrap justify-center gap-2">
      {onRetry && <button type="button" onClick={onRetry} className="btn btn-primary"><Icon name="refresh" className="h-4 w-4" />Coba lagi</button>}
      <Link href="/" className="btn">Kembali ke Dashboard</Link>
    </div>
  </div>
);

/* ── Banners (galat / peringatan) ──────────────────────── */
/** Kerangka bersama banner. Nama kelas ditulis utuh (bukan disusun dari teks) supaya Tailwind tidak membuangnya saat build. */
const BANNER_TONE = { bad: 'banner banner-bad', warn: 'banner banner-warn', ok: 'banner banner-ok' } as const;
const Banner = ({ tone, role, icon, msg }: { tone: 'bad' | 'warn' | 'ok'; role: 'alert' | 'status'; icon: string; msg?: string }) =>
  msg ? (
    <div role={role} className={`${BANNER_TONE[tone]} mb-4`}>
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0 break-words">{msg}</span>
    </div>
  ) : null;

export const ErrorBanner = ({ msg }: { msg?: string }) => <Banner tone="bad" role="alert" icon="alert" msg={msg} />;

/** Peringatan (kuning): hal yang berhasil, tetapi ada bagian yang perlu perhatian. */
/** Konfirmasi tindakan berhasil (hijau). Satu bentuk untuk semua halaman. */
export const SuccessBanner = ({ msg }: { msg?: string }) => <Banner tone="ok" role="status" icon="check" msg={msg} />;

export const NoticeBanner = ({ msg }: { msg?: string }) => <Banner tone="warn" role="status" icon="info" msg={msg} />;

/* ── Task row (list view) ──────────────────────────────── */
export function TaskRow({ t }: { t: any }) {
  const names = arr<any>(t.task_assignees)
    .map((a) => a.profiles?.display_name)
    .filter(Boolean)
    .join(', ');
  const overdue = isOverdue(t);
  return (
    <Link
      href={`/tasks/${t.id}`}
      className="card flex flex-wrap items-center justify-between gap-3 transition-colors hover:border-line-strong hover:bg-sunken"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{t.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className={`text-xs ${PRIORITY_CLS[t.priority]}`}>{PRIORITY[t.priority]}</span>
          {names && <span className="text-xs text-muted">· {names}</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
        {t.due_at && (
          <span
            className={`rounded px-2 py-0.5 ${
              overdue ? 'bg-bad-soft font-medium text-bad' : 'bg-sunken text-muted'
            }`}
          >
            {overdue ? 'Terlambat · ' : ''}{fmt(t.due_at)}
          </span>
        )}
        <StatusBadge s={t.status} />
      </div>
    </Link>
  );
}

/* ── File/media preview ────────────────────────────────── */
export function Preview({
  url,
  mime,
  name,
}: {
  url?: string | null;
  mime?: string | null;
  name?: string | null;
}) {
  if (!url) return <span className="text-xs text-muted">Tidak tersedia</span>;
  if (mime?.startsWith('image/'))
    return (
      <img
        src={url}
        alt={name ?? ''}
        loading="lazy"
        className="max-h-72 rounded-lg border border-line object-contain"
      />
    );
  if (mime === 'application/pdf')
    return (
      <iframe
        src={url}
        title={name ?? 'PDF'}
        className="h-96 w-full rounded-lg border border-line"
      />
    );
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-2 hover:underline"
    >
      <Icon name="external" className="h-4 w-4" />Buka / unduh {name}
    </a>
  );
}