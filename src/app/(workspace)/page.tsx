import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember, getProfile, isMgr } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ErrorBanner, StatusBadge, Empty, arr, isOverdue } from '@/components/ui';
import Icon from '@/components/Icon';
import HeroArt from '@/components/HeroArt';
import MiniCalendar from '@/components/MiniCalendar';
import { dueLabel, greeting } from '@/lib/datetime';
import { ago, colorFor, describeActivity, initials } from '@/lib/activity';
import TimerCard, { FokusHariIni } from '@/components/waktu/TimerCard';
import { ambilTimer, sesiRentang, type Kandidat } from '@/lib/waktu-data';
import { batasIso, perHari } from '@/lib/waktu';
import { todayKey } from '@/lib/datetime';
import { tambahHari } from '@/lib/kalender';  

async function startTask(id: string) {
  'use server';
  const { error } = await createClient().rpc('change_task_status', { p_task: id, p_to: 'in_progress' });
  if (error) redirect(`/?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/'); revalidatePath('/my-tasks');
}

const RING: Record<string, string> = { revision: 'border-bad', in_progress: 'border-primary', in_review: 'border-warn' };
type SP = { error?: string; f?: string; m?: string };

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const { sb, user, member } = await requireMember();
  const mgr = isMgr(member.role); const { name } = await getProfile();
  const { data } = await sb.from('tasks').select('id,title,status,priority,due_at,project_id,projects(name),task_assignees(user_id,profiles!user_id(display_name))')
    .is('archived_at', null).order('due_at', { ascending: true, nullsFirst: false }).limit(500);
  const all: any[] = data ?? [];
  const isMine = (t: any) => arr<any>(t.task_assignees).some((a) => a.user_id === user.id);
  const base = mgr ? all : all.filter(isMine);
  const active = base.filter((t) => !['completed', 'cancelled'].includes(t.status));
  const late = active.filter(isOverdue);
  const rev = active.filter((t) => t.status === 'revision');
  const review = active.filter((t) => t.status === 'in_review');
  const doing = active.filter((t) => t.status === 'in_progress');

  const stats = mgr
    ? [['Tugas aktif', active.length, '/tasks', 'list', 'primary'], ['Menunggu review', review.length, '/tasks?status=in_review', 'clock', 'warn'], ['Butuh revisi', rev.length, '/tasks?status=revision', 'refresh', 'warn'], ['Terlambat', late.length, '/tasks?due=overdue', 'alert', 'bad']]
    : [['Tugas aktif', active.length, '/my-tasks', 'list', 'primary'], ['Dikerjakan', doing.length, '/my-tasks', 'clock', 'info'], ['Perlu revisi', rev.length, '/my-tasks', 'refresh', 'warn'], ['Terlambat', late.length, '/my-tasks', 'alert', 'bad']] as const;
  const TONE: Record<string, string> = { primary: 'bg-primary-light text-primary', info: 'bg-[#4f6fe0]/15 text-[#4f6fe0]', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad' };

  // Filter daftar (dari data nyata; tiap pill menampilkan jumlahnya)
  const filters: [string, string, any[]][] = mgr
    ? [['all', 'Semua', active], ['review', 'Review', review], ['revision', 'Revisi', rev], ['late', 'Terlambat', late]]
    : [['all', 'Semua', active], ['doing', 'Dikerjakan', doing], ['revision', 'Revisi', rev], ['late', 'Terlambat', late]];
  const cur = filters.find(([k]) => k === searchParams.f) ?? filters[0];
  const rows = cur[2].slice(0, 8);

  const upNext = active.filter((t) => t.due_at && !isOverdue(t)).slice(0, 2);
  const first = name.split(/\s+/)[0];
  const sub = mgr ? `Ada ${active.length} tugas aktif di workspace, ${review.length} menunggu review.` : `Kamu punya ${active.length} tugas aktif, ${rev.length} butuh revisi.`;

  // "Perlu perhatian": prioritas Member = revisi > terlambat; Management = review > terlambat > revisi
  const order: [string, any[]][] = mgr ? [['review', review], ['late', late], ['revision', rev]] : [['revision', rev], ['late', late]];
  const [kind, list] = order.find(([, l]) => l.length) ?? ['safe', [] as any[]];
  const focus = list[0];
  let fb: { by?: string } = {};
  if (kind === 'revision' && focus) {
    const { data: r } = await sb.from('task_reviews').select('reviewer_id,profiles:reviewer_id(display_name)').eq('task_id', focus.id).eq('decision', 'revision_requested').order('reviewed_at', { ascending: false }).limit(1);
    fb = { by: arr<any>((r as any)?.[0]?.profiles)[0]?.display_name };
  }
  const attn = {
    review: ['menunggu review', 'Buka review'], late: ['tugas terlambat', 'Buka tugas'], revision: [mgr ? 'butuh revisi' : 'revisi diminta', mgr ? 'Buka tugas' : 'Buka revisi'], safe: ['', ''],
  }[kind as 'review'];

  // Calm Productivity: timer fokus + ringkasan 5 hari. Kandidat = tugas milikku yang bisa dikerjakan (Dikerjakan → Revisi → To do → Belum mulai).
  const URUT = ['in_progress', 'revision', 'todo', 'not_started'];
  const kandidat: Kandidat[] = active.filter((t) => isMine(t) && URUT.includes(t.status))
    .sort((a, b) => URUT.indexOf(a.status) - URUT.indexOf(b.status))
    .map((t) => ({ id: t.id, judul: t.title, project: arr<any>(t.projects)[0]?.name ?? null }));
  const hariIniKey = todayKey();
  const { dariIso, sampaiIso } = batasIso(tambahHari(hariIniKey, -4), hariIniKey);
  const [timer, sesi5] = await Promise.all([ambilTimer(sb, kandidat), sesiRentang(sb, dariIso, sampaiIso)]);
  const hari5 = perHari(sesi5, tambahHari(hariIniKey, -4), hariIniKey);

  const { data: logs } = await sb.from('activity_logs').select('id,event_type,resource_type,resource_id,metadata,created_at,profiles:actor_id(display_name)').order('created_at', { ascending: false }).limit(5);
  const titles = new Map(all.map((t) => [t.id, t.title as string]));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-6">
        <ErrorBanner msg={searchParams.error} />
        <section className="relative overflow-hidden rounded-[32px] p-6 md:p-9" style={{ background: 'linear-gradient(135deg, rgb(var(--art-1)), rgb(var(--art-2)))' }}>
          <HeroArt className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] w-full" />
          <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_330px]">
            <div><h1 className="text-3xl font-bold tracking-tight text-ink md:text-[40px] md:leading-tight">{greeting()}, {first}</h1><p className="mt-3 max-w-md text-lg leading-snug text-muted">{sub}</p></div>
            <div className="rounded-[24px] bg-surface p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between"><h2 className="!text-lg !font-bold">Up next</h2><span className="text-sm text-muted">Deadline</span></div>
              {upNext.length ? <ul className="space-y-3">{upNext.map((t) => (
                <li key={t.id}><Link href={`/tasks/${t.id}`} className="flex gap-3"><span className="w-1 shrink-0 rounded-full" style={{ background: colorFor(t.project_id) }} />
                  <span className="min-w-0"><span className="block truncate font-semibold text-ink">{t.title}</span><span className="text-sm text-muted">{dueLabel(t.due_at)}</span></span></Link></li>))}</ul>
                : <p className="text-sm text-muted">Tidak ada deadline mendatang.</p>}
            </div>
          </div>
          <div className="h-16 lg:h-24" aria-hidden />
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <TimerCard s={timer} back="/" />
          <FokusHariIni hari={hari5} />
        </div>

        <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([l, n, h, ic, tone]) => (
            <Link key={l as string} href={h as string} className="flex items-center gap-3 rounded-3xl bg-surface p-4 transition-colors hover:bg-sunken">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${TONE[tone as string]}`}><Icon name={ic as string} className="h-6 w-6" /></span>
              <span><span className="block text-3xl font-bold leading-none text-ink">{n as number}</span><span className="text-sm text-muted">{l as string}</span></span>
            </Link>))}
        </section>

        <section className="rounded-[28px] bg-surface p-5 md:p-7" aria-label={mgr ? 'Tugas workspace' : 'Tugas saya'}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="!text-2xl !font-bold">{mgr ? 'Tugas workspace' : 'Tugas saya'}</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tugas">
              {filters.map(([k, label, l]) => (
                <Link key={k} href={k === 'all' ? '/' : `/?f=${k}`} aria-current={cur[0] === k ? 'true' : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-medium ${cur[0] === k ? 'bg-primary-light text-primary' : 'bg-sunken text-muted hover:text-ink'}`}>{label}{k !== 'all' && l.length > 0 ? ` · ${l.length}` : ''}</Link>))}
            </div>
          </div>
          {!rows.length ? <Empty>{cur[0] === 'all' ? 'Belum ada tugas aktif.' : 'Tidak ada tugas pada filter ini.'}</Empty> : (
            <ul className="divide-y divide-line">{rows.map((t) => {
              const od = isOverdue(t); const mine = isMine(t);
              const ring = od ? 'border-bad' : RING[t.status] ?? 'border-muted';
              const act = mgr
                ? t.status === 'in_review' ? <Link href={`/tasks/${t.id}`} className="btn btn-primary !rounded-2xl">Review</Link> : <Link href={`/tasks/${t.id}`} className="btn !rounded-2xl">Lihat</Link>
                : t.status === 'revision' ? <Link href={`/tasks/${t.id}`} className="btn btn-primary !rounded-2xl">Lihat revisi</Link>
                : t.status === 'in_progress' ? <Link href={`/tasks/${t.id}`} className="btn btn-primary !rounded-2xl">Submit</Link>
                : ['todo', 'not_started'].includes(t.status) && mine ? <form action={startTask.bind(null, t.id)}><button className="btn !rounded-2xl !bg-primary-light !text-primary !border-transparent">Mulai</button></form>
                : <Link href={`/tasks/${t.id}`} className="btn !rounded-2xl">Lihat</Link>;
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-3 py-4">
                  <span aria-hidden className={`h-7 w-7 shrink-0 rounded-full border-2 ${ring}`} />
                  <div className="min-w-0 flex-1 basis-48">
                    <Link href={`/tasks/${t.id}`} className="block truncate text-lg font-semibold text-ink hover:underline">{t.title}</Link>
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      {t.projects?.name && <><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: colorFor(t.project_id) }} />{t.projects.name}<span aria-hidden>·</span></>}
                      {t.due_at ? <span className={od ? 'font-medium text-bad' : ''}>{dueLabel(t.due_at)}{od && ' · Terlambat'}</span> : <span>Tanpa deadline</span>}
                      {t.status === 'in_review' && !mgr && <span>· menunggu review</span>}
                      {mgr && <span>· {arr<any>(t.task_assignees).map((a) => a.profiles?.display_name).filter(Boolean).join(', ') || 'Belum ditugaskan'}</span>}
                    </p>
                  </div>
                  <StatusBadge s={t.status} />{act}
                </li>); })}</ul>)}
          {cur[2].length > rows.length && <Link href={mgr ? '/tasks' : '/my-tasks'} className="mt-3 inline-block text-sm font-medium text-primary">Lihat semua ({cur[2].length})</Link>}
        </section>
      </div>

      <div className="min-w-0 space-y-6">
        <MiniCalendar tasks={active} month={searchParams.m} />
        <section className="relative overflow-hidden rounded-[28px] p-6" style={{ background: 'linear-gradient(160deg, rgb(var(--art-1)), rgb(var(--art-2)))' }}>
          <HeroArt variant="card" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full" />
          <div className="relative z-10 min-h-[200px]">
            <p className="font-medium text-primary">Perlu perhatian</p>
            {kind === 'safe' ? <><p className="mt-1 text-3xl font-bold leading-tight text-ink">Semua aman</p><p className="mt-1 text-sm text-muted">Tidak ada revisi, review, atau tugas terlambat.</p></> : <>
              <p className="mt-1 text-3xl font-bold leading-tight text-ink">{list.length} {attn[0]}</p>
              <p className="mt-1 max-w-[16rem] text-sm text-muted">{focus.title}{fb.by && ` · feedback dari ${fb.by}`}</p>
              <Link href={`/tasks/${focus.id}`} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-surface px-4 py-2.5 text-sm font-semibold text-ink">{attn[1]}<Icon name="right" className="h-4 w-4" /></Link></>}
          </div>
        </section>
        <section className="min-w-0 overflow-hidden rounded-[28px] bg-surface p-6" aria-label="Aktivitas tim">
          <div className="mb-3 flex items-center justify-between"><h2 className="!text-xl !font-bold">Aktivitas tim</h2><Link href="/activity" className="text-sm font-medium text-primary">Lihat semua</Link></div>
          {!logs?.length ? <p className="text-sm text-muted">Belum ada aktivitas.</p> : <ul className="space-y-4">{(logs as any[]).map((l) => {
            const actor = arr<any>(l.profiles)[0]?.display_name ?? 'Sistem';
            return (<li key={l.id} className="flex min-w-0 items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-ink" style={{ background: `${colorFor(actor)}33` }}>{initials(actor)}</span>
              <div className="min-w-0 flex-1"><p className="line-clamp-3 break-words text-[15px] font-medium leading-snug text-ink [overflow-wrap:anywhere]"><span className="font-semibold">{actor}</span> {describeActivity(l, l.resource_type === 'task' ? titles.get(l.resource_id) : null)}</p><p className="text-sm text-muted">{ago(l.created_at)}</p></div></li>); })}</ul>}
        </section>
      </div>
    </div>
  );
}
