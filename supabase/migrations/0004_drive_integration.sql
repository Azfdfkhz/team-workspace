-- 0004 — Koneksi Google Drive tim (PRD §6.10, matriks izin 'integration.configure' = Leader)
--
-- SIFAT MIGRATION INI: HANYA MENAMBAH. Tidak mengubah atau menghapus tabel/fungsi yang sudah ada.
-- Aman dijalankan ulang (create ... if not exists / create or replace).
--
-- Cara kerja:
--   * Refresh token Google disimpan TERENKRIPSI (dienkripsi di server aplikasi, kuncinya ada di
--     INTEGRATION_TOKEN_ENCRYPTION_KEY dan tidak pernah masuk database).
--   * Tabel tidak bisa dibaca/ditulis langsung dari browser (RLS aktif, tanpa policy, hak tabel dicabut).
--     Semua akses lewat 4 fungsi di bawah, yang memeriksa keanggotaan dan role di sisi database.
--
-- CARA MEMBATALKAN (rollback), jalankan manual bila perlu:
--   drop function if exists drive_status(), get_drive_connection(), save_drive_connection(text, text, text), disconnect_drive();
--   drop table if exists workspace_integrations;

create table if not exists workspace_integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  provider text not null check (provider in ('google_drive')),
  account_email text,
  encrypted_refresh_token text not null,
  root_folder_id text,
  connected_by uuid references profiles,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider)
);

alter table workspace_integrations enable row level security;
-- Sengaja TANPA policy: tidak ada akses langsung dari anon/authenticated.
revoke all on workspace_integrations from anon, authenticated;

-- Status koneksi untuk UI. Tidak pernah mengembalikan token.
create or replace function drive_status()
returns table (connected boolean, account_email text, connected_at timestamptz, root_folder_id text)
language plpgsql stable security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members where user_id = auth.uid() and status = 'active' limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  return query
    select true, i.account_email, i.connected_at, i.root_folder_id
    from workspace_integrations i where i.workspace_id = ws and i.provider = 'google_drive';
  if not found then
    return query select false, null::text, null::timestamptz, null::text;
  end if;
end $$;

-- Dipakai SERVER saat upload (anggota aktif mana pun). Mengembalikan token yang MASIH TERENKRIPSI.
create or replace function get_drive_connection()
returns table (encrypted_refresh_token text, root_folder_id text, account_email text)
language plpgsql stable security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members where user_id = auth.uid() and status = 'active' limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  return query
    select i.encrypted_refresh_token, i.root_folder_id, i.account_email
    from workspace_integrations i where i.workspace_id = ws and i.provider = 'google_drive';
end $$;

-- Hanya Leader: simpan / ganti koneksi.
create or replace function save_drive_connection(p_email text, p_encrypted_token text, p_root_folder text)
returns void language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members
    where user_id = auth.uid() and status = 'active' and role = 'leader' limit 1;
  if ws is null then raise exception 'Only the Leader can configure integrations'; end if;
  if coalesce(trim(p_encrypted_token), '') = '' then raise exception 'Token is required'; end if;
  insert into workspace_integrations (workspace_id, provider, account_email, encrypted_refresh_token, root_folder_id, connected_by)
    values (ws, 'google_drive', p_email, p_encrypted_token, p_root_folder, auth.uid())
  on conflict (workspace_id, provider) do update
    set account_email = excluded.account_email,
        encrypted_refresh_token = excluded.encrypted_refresh_token,
        -- akun/folder baru boleh menimpa; bila folder tidak dikirim, pertahankan yang lama hanya jika akun sama
        root_folder_id = case when workspace_integrations.account_email is not distinct from excluded.account_email
                              then coalesce(excluded.root_folder_id, workspace_integrations.root_folder_id)
                              else excluded.root_folder_id end,
        connected_by = auth.uid(), connected_at = now(), updated_at = now();
  perform _log(ws, 'integration.drive_connected', 'workspace', ws);
end $$;

-- Hanya Leader: putuskan koneksi (file yang sudah ada di Drive tidak dihapus).
create or replace function disconnect_drive()
returns void language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members
    where user_id = auth.uid() and status = 'active' and role = 'leader' limit 1;
  if ws is null then raise exception 'Only the Leader can configure integrations'; end if;
  delete from workspace_integrations where workspace_id = ws and provider = 'google_drive';
  perform _log(ws, 'integration.drive_disconnected', 'workspace', ws);
end $$;

revoke execute on function drive_status(), get_drive_connection(), save_drive_connection(text, text, text), disconnect_drive()
  from public, anon;
grant execute on function drive_status(), get_drive_connection(), save_drive_connection(text, text, text), disconnect_drive()
  to authenticated;