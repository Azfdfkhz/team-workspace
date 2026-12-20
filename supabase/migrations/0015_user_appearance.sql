-- 0015 — Preferensi tampilan per pengguna (Pengaturan > Tampilan): mode, tema, warna aksen, kepadatan.
-- 1) Tabel user_appearance: satu baris per pengguna. Hanya pemiliknya yang bisa membaca (RLS); tidak ada akses tulis langsung.
-- 2) set_appearance(prefs): satu-satunya jalan menulis; semua nilai divalidasi di server.
-- Sengaja BUKAN kolom di profiles: profiles bisa dibaca anggota satu workspace, sedangkan preferensi tampilan bersifat pribadi.
-- SIFAT: tidak mengubah tabel atau kebijakan yang ada. Aman dijalankan ulang.
-- Rollback: drop function if exists set_appearance(jsonb); drop table if exists user_appearance;

create table if not exists user_appearance (
  user_id uuid primary key references profiles(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb check (jsonb_typeof(prefs) = 'object'),
  updated_at timestamptz not null default now()
);
alter table user_appearance enable row level security;
drop policy if exists ua_read on user_appearance;
create policy ua_read on user_appearance for select using (user_id = auth.uid());
revoke all on user_appearance from anon, authenticated;
grant select on user_appearance to authenticated;

create or replace function set_appearance(p_prefs jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare m text; pr text; ac text; d text;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' then raise exception 'Pengaturan tampilan tidak valid'; end if;
  m := p_prefs->>'mode'; pr := p_prefs->>'preset'; ac := p_prefs->>'accent'; d := p_prefs->>'density';
  if m is null or m not in ('light','dark','system') then raise exception 'Mode tampilan tidak dikenal'; end if;
  if pr is null or pr not in ('sage','ocean','terracotta','plum','slate','custom') then raise exception 'Tema tidak dikenal'; end if;
  if d is null or d not in ('comfortable','compact') then raise exception 'Kepadatan tidak dikenal'; end if;
  if pr = 'custom' then
    if ac is null or ac !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Warna aksen harus berformat #RRGGBB'; end if;
    ac := upper(ac);
  else ac := null; end if;
  insert into user_appearance (user_id, prefs) values (auth.uid(), jsonb_build_object('mode', m, 'preset', pr, 'accent', ac, 'density', d))
  on conflict (user_id) do update set prefs = excluded.prefs, updated_at = now();
end $$;
revoke execute on function set_appearance(jsonb) from public, anon;
grant execute on function set_appearance(jsonb) to authenticated;
