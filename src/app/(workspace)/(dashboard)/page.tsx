import Link from 'next/link';
import { requireMember, getProfile, isMgr } from '@/lib/auth/session';
import { ErrorBanner, StatusBadge, arr, isOverdue } from '@/components/ui';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import CheckMark from '@/components/CheckMark';
import LiveClock from '@/components/waktu/LiveClock';
import TimerKontrol from '@/components/waktu/TimerKontrol';
import { mulaiFokus } from '@/app/(workspace)/time/actions';
import PendingButton from '@/components/PendingButton';
import { dueLabel, greeting, todayKey, wibKey } from '@/lib/datetime';
import { ago, colorFor, describeActivity } from '@/lib/activity';
import { ambilTimer, sesiRentang, type Kandidat } from '@/lib/waktu-data';
import { batasIso, jam, perHari } from '@/lib/waktu';
import { awalPekan, tambahHari } from '@/lib/kalender';
import { hariLengkap, kapital, terbilang } from '@/lib/tugas-saya';
import { jamDesimal, kemajuanProject, pekanIni, tugasHariIni } from '@/lib/dashboard';

type SP = { error?: string };
const KARTU = 'rounded-2xl border border-line bg-surface p-5';
const TARGET_JAM = 10; // target fokus per pekan
const JUDUL = 'section-title-sm';

function Kepala({ judul, href, label = 'Lihat semua' }: { judul: string; href?: string; label?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className={JUDUL}>{judul}</h2>
      {href && <Link href={href} className="shrink-0 text-sm font-medium text-primary-dark hover:underline">{label}</Link>}
    </div>);
}
const Kosong = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-muted">{children}</p>;

export default async function Dashboard(props: { searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
  const { sb, user, member } = await requireMember();
  const mgr = isMgr(member.role);const { name } = await getProfile();
  const first = name.split(/\s+/)[0];

  const { data } = await sb.from('tasks').select('id,title,status,priority,due_at,project_id,projects(name),task_assignees(user_id,profiles!user_id(display_name))')
    .is('archived_at', null).order('due_at', { ascending: true, nullsFirst: false }).limit(500);
  const all: any[] = (data ?? []).map((t: any) => ({ ...t, project_name: arr<any>(t.projects)[0]?.name ?? null }));
  const isMine = (t: any) => arr<any>(t.task_assignees).some((a) => a.user_id === user.id);
  const base = mgr ? all : all.filter(isMine);
  const active = base.filter((t) => !['completed', 'cancelled'].includes(t.status));
  const late = active.filter(isOverdue);
  const rev = active.filter((t) => t.status === 'revision');
  const review = active.filter((t) => t.status === 'in_review');

  const hariIniKey = todayKey();
  const hariIni = tugasHariIni(active, hariIniKey);
  const selesaiHariIni = base.filter((t) => t.status === 'completed' && t.due_at && wibKey(t.due_at) === hariIniKey);
  const daftar = [...hariIni, ...selesaiHariIni].slice(0, 5);
  const pekan = pekanIni(base, hariIniKey);
  const agenda = active.filter((t) => t.due_at && !isOverdue(t)).slice(0, 4);
  const proyek = kemajuanProject(base);

  // Fokus: kandidat = tugas milikku yang bisa dikerjakan (Dikerjakan → Revisi → To do → Belum mulai)
  const URUT = ['in_progress', 'revision', 'todo', 'not_started'];
  const kandidat: Kandidat[] = active.filter((t) => isMine(t) && URUT.includes(t.status))
    .sort((a, b) => URUT.indexOf(a.status) - URUT.indexOf(b.status))
    .map((t) => ({ id: t.id, judul: t.title, project: t.project_name }));
  const senin = awalPekan(hariIniKey);const minggu = tambahHari(senin, 6);
  const { dariIso, sampaiIso } = batasIso(senin, minggu);
  const [timer, sesiPekan, { data: anggotaRaw }, { data: logRaw }] = await Promise.all([
    ambilTimer(sb, kandidat),
    sesiRentang(sb, dariIso, sampaiIso),
    sb.from('workspace_members').select('user_id,role,profiles(display_name)').eq('status', 'active').eq('workspace_id', member.workspace_id),
    sb.from('activity_logs').select('event_type,metadata,created_at,actor_id,resource_type,resource_id').order('created_at', { ascending: false }).limit(100),
  ]);
  const terakhir = (uid: string) => {
    const l: any = (logRaw ?? []).find((x: any) => x.actor_id === uid);
    if (!l) return 'Belum ada aktivitas';
    const judul = l.resource_type === 'task' ? all.find((x) => x.id === l.resource_id)?.title : null;
    return `${kapital(describeActivity(l, judul))} · ${ago(l.created_at)}`;
  };
  const fokusHari = perHari(sesiPekan, senin, minggu);
  const totalFokus = fokusHari.reduce((n, h) => n + h.fokus, 0);
  const targetHarian = (TARGET_JAM * 3600) / 5; // dibagi 5 hari kerja
  const maksFokus = Math.max(targetHarian * 1.3, ...fokusHari.map((h) => h.fokus));
  const tim = (anggotaRaw ?? []).map((m: any) => ({
    id: m.user_id as string, nama: (arr<any>(m.profiles)[0]?.display_name ?? 'Tanpa nama') as string, role: m.role as string,
    aktif: all.filter((t) => !['completed', 'cancelled'].includes(t.status) && arr<any>(t.task_assignees).some((a) => a.user_id === m.user_id)).length,
  })).sort((a, b) => b.aktif - a.aktif || a.nama.localeCompare(b.nama)).slice(0, 5);

  const ringkas = mgr
    ? `${kapital(terbilang(active.length))} tugas aktif di workspace, ${terbilang(review.length)} menunggu review${late.length ? ` dan ${terbilang(late.length)} terlambat` : ''}.`
    : `${kapital(terbilang(hariIni.length))} tugas perlu perhatian hari ini${rev.length ? `, ${terbilang(rev.length)} butuh revisi` : ''}.`;

  const t = timer.tugas;
  const dueFokus = all.find((x) => x.id === t?.id)?.due_at;
  const telat = dueFokus && wibKey(dueFokus) < hariIniKey ? Math.round((Date.parse(hariIniKey) - Date.parse(wibKey(dueFokus))) / 86400000) : 0;const berjalan = !!timer.aktif;const istirahat = timer.aktif?.kind === 'break';

  return (
    <div className="space-y-8">
      <ErrorBanner msg={searchParams.error} />
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary-dark">{hariLengkap()}</p>
          <h1 className="page-title mt-2">{greeting()}, {first}</h1>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted md:text-right">{ringkas}</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* FOKUS BERIKUTNYA */}
        <section aria-label="Fokus berikutnya" className="relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-2xl bg-[#43563A] p-6 text-[#F5F6F2] lg:col-span-5">
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/[0.07]" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium"><Icon name="clock" className="h-3.5 w-3.5" />{berjalan ? (istirahat ? 'Sedang istirahat' : 'Sedang dikerjakan') : timer.dijeda ? 'Dijeda' : 'Fokus berikutnya'}</p>
            <h2 className="mt-4 font-serif text-h3 leading-tight !text-[#F5F6F2]">{t ? <Link href={`/tasks/${t.id}`} className="hover:underline">{t.judul}</Link> : 'Belum ada tugas untuk difokuskan'}</h2>
            <p className="mt-2 text-sm text-[#C9D6BE]">{t ? [t.project, telat ? `terlambat ${telat} hari` : null].filter(Boolean).join(' · ') : 'Tugas yang diberikan kepadamu akan muncul di sini.'}</p>
          </div>
          {t && (
            <div className="relative mt-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <LiveClock base={istirahat ? 0 : timer.fokusTotal} since={timer.aktif?.started_at ?? null} className="font-serif text-h1 text-[#F5F6F2]" />
                <p className="mt-1 text-xs text-[#C9D6BE]">{berjalan ? 'Durasi tercatat' : timer.fokusTotal ? 'Total fokus di tugas ini' : 'Belum ada waktu tercatat'}</p>
              </div>
              {timer.aktif ? <TimerKontrol gelap ukuran="kecil" aktif={{ task_id: t.id, kind: timer.aktif.kind }} taskId={t.id} back="/" /> : (
                <form action={mulaiFokus.bind(null, t.id, '/')}>
                  <PendingButton pendingText="…" className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#32422C] hover:bg-[#E2E9DA]">
                    <Icon name="play" className="h-5 w-5" /><span className="sr-only">{timer.dijeda ? 'Lanjutkan' : 'Mulai fokus'}</span>
                  </PendingButton>
                </form>)}
            </div>)}
        </section>

        {/* TUGAS HARI INI */}
        <section aria-label="Tugas hari ini" className={`${KARTU} lg:col-span-7`}>
          <Kepala judul="Tugas hari ini" href="/my-tasks" />
          {daftar.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {daftar.map((x) => {
                const beres = x.status === 'completed';
                const lewat = !beres && wibKey(x.due_at) < hariIniKey;
                const [hari, pukul] = dueLabel(x.due_at).split(', ');
                return (
                <li key={x.id}>
                  <Link href={`/tasks/${x.id}`} className="flex items-center gap-3 py-2.5 hover:bg-sunken/60">
                    <CheckMark on={beres} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm font-medium ${beres ? 'text-faint line-through' : 'text-ink'}`}>{x.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colorFor(x.project_id) }} />
                        <span className="truncate">{x.project_name ?? 'Tanpa project'}</span>
                      </span>
                    </span>
                    <span className={`num shrink-0 text-xs ${lewat ? 'text-bad' : 'text-muted'}`}>{lewat ? hari : pukul}</span>
                    <StatusBadge s={x.status} />
                  </Link>
                </li>); })}
            </ul>) : <Kosong>Tidak ada tugas yang jatuh tempo hari ini.</Kosong>}
        </section>

        {/* JAM FOKUS */}
        <section aria-label="Jam fokus" className={`${KARTU} lg:col-span-4`}>
          <Kepala judul="Jam fokus" href="/time" label="Pekan ini" />
          <p className="font-serif text-h2 leading-none text-ink num">{jamDesimal(totalFokus)}<span className="ml-2 font-sans text-sm text-muted">dari {TARGET_JAM} jam target</span></p>
          <div className="relative mt-5 flex h-24 gap-2" role="img" aria-label={`Fokus pekan ini: ${fokusHari.map((h) => jam(h.fokus)).join(', ')}`}>
            {fokusHari.map((h) => (
              <div key={h.key} className="flex h-full flex-1 flex-col justify-end">
                <span className={`block w-full rounded-t ${h.fokus ? 'bg-primary-deep' : 'bg-sunken'}`} style={{ height: h.fokus ? `${Math.max(4, Math.round((h.fokus / maksFokus) * 100))}%` : '100%' }} />
              </div>))}
            <span className="absolute inset-x-0 border-t border-dashed border-line-strong" style={{ bottom: `${Math.round((targetHarian / maksFokus) * 100)}%` }} />
          </div>
          <div className="mt-2 flex gap-2 text-xs text-muted" aria-hidden>
            {pekan.map((d) => <span key={d.key} className={`flex-1 text-center ${d.hariIni ? 'font-semibold text-ink' : ''}`}>{d.label}</span>)}
          </div>
        </section>

        {/* KEMAJUAN PROJECT */}
        <section aria-label="Kemajuan project" className={`${KARTU} lg:col-span-4`}>
          <Kepala judul="Kemajuan project" href="/projects" />
          {proyek.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {proyek.map((p) => (
                <li key={p.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href="/projects" className="flex min-w-0 items-center gap-2 text-sm font-medium text-ink hover:underline">
                      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorFor(p.id) }} /><span className="truncate">{p.nama}</span></Link>
                    <span className="num text-sm text-muted">{p.persen}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={p.persen} aria-valuemin={0} aria-valuemax={100} aria-label={`Kemajuan ${p.nama}`}>
                    <div className="h-full rounded-full" style={{ width: `${p.persen}%`, background: colorFor(p.id) }} /></div>
                  <p className="mt-1.5 text-xs text-muted">{p.aktif} tugas aktif{p.terlambat ? <span className="text-bad"> · {p.terlambat} terlambat</span> : p.tenggatTerdekat ? ` · tenggat ${dueLabel(p.tenggatTerdekat).split(',')[0].toLowerCase()}` : ''}</p>
                </li>))}
            </ul>) : <Kosong>Belum ada project dengan tugas aktif.</Kosong>}
        </section>

        {/* MENUNGGU REVIEW */}
        <section aria-label="Menunggu review" className={`${KARTU} lg:col-span-4`}>
          <Kepala judul="Menunggu review" href={mgr ? '/tasks?status=in_review' : '/my-tasks?status=direview'} label={`${review.length}`} />
          {review.length ? (
            <ul className="divide-y divide-line">
              {review.slice(0, 4).map((x) => {
                const pic = arr<any>(x.task_assignees).map((a) => arr<any>(a.profiles)[0]?.display_name).filter(Boolean)[0] as string | undefined;
                return (
                  <li key={x.id} className="flex items-center gap-3 py-3">
                    <Avatar name={pic} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{x.title}</span>
                      <span className="block truncate text-xs text-muted">{pic ?? 'Tanpa PIC'}{x.due_at ? ` · ${dueLabel(x.due_at)}` : ''}</span>
                    </span>
                    <Link href={`/tasks/${x.id}`} className="btn btn-sm shrink-0 !rounded-full">{mgr ? 'Tinjau' : 'Lihat'}</Link>
                  </li>); })}
            </ul>) : <Kosong>Tidak ada tugas yang menunggu review.</Kosong>}
        </section>

        {/* PEKAN INI */}
        <section aria-label="Pekan ini" className={`${KARTU} lg:col-span-7`}>
          <Kepala judul="Pekan ini" href="/calendar" label="Buka kalender" />
          <ol className="grid grid-cols-7 gap-1.5">
            {pekan.map((d) => (
              <li key={d.key} aria-current={d.hariIni ? 'date' : undefined}
                className={`flex flex-col items-center rounded py-2.5 ${d.hariIni ? 'bg-primary-deep text-on-primary' : 'text-ink'}`}>
                <span className={`text-xs ${d.hariIni ? 'text-on-primary/80' : 'text-muted'}`}>{d.label}</span>
                <span className="num mt-0.5 text-base font-semibold">{d.tanggal}</span>
                <span className="mt-1 flex h-1.5 gap-0.5" aria-label={d.jumlah ? `${d.jumlah} tenggat` : undefined}>
                  {Array.from({ length: Math.min(d.jumlah, 3) }, (_, i) => <span key={i} className={`h-1.5 w-1.5 rounded-full ${d.hariIni ? 'bg-on-primary' : 'bg-primary'}`} />)}
                </span>
              </li>))}
          </ol>
          {agenda.length ? (
            <ul className="mt-4 divide-y divide-line">
              {agenda.map((x) => (
                <li key={x.id}><Link href={`/tasks/${x.id}`} className="flex items-center gap-3 py-2.5 hover:bg-sunken/60">
                  <span className="num w-16 shrink-0 text-xs text-muted">{dueLabel(x.due_at).startsWith('Hari ini') ? dueLabel(x.due_at).split(', ')[1] : dueLabel(x.due_at).split(',')[0]}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{x.title}</span>
                  <span className="shrink-0 text-xs text-muted">{dueLabel(x.due_at).startsWith('Hari ini') ? 'Hari ini' : x.project_name}</span></Link></li>))}
            </ul>) : <Kosong>Tidak ada tenggat yang akan datang.</Kosong>}
        </section>

        {/* TIM */}
        <section aria-label="Tim" className={`${KARTU} lg:col-span-5`}>
          <Kepala judul="Tim" href="/team" />
          {tim.length ? (
            <ul className="divide-y divide-line">
              {tim.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <Avatar name={m.nama} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{m.nama}</span>
                    <span className="block truncate text-xs text-muted">{terakhir(m.id)}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{m.aktif} tugas</span>
                </li>))}
            </ul>) : <Kosong>Belum ada anggota aktif.</Kosong>}
        </section>
      </div>
    </div>
  );
}
