-- 0006 — Halaman Dokumen (menggantikan halaman "Files")
-- Isi:
--   1) documents    : daftar Google Docs / Google Sheets yang tampil di halaman Dokumen
--                     (ditambah lewat link, atau ditemukan otomatis dari folder Drive tim).
--   2) file_folders : folder file (Dokumen, Poster & Visual, ...) + kolom task_attachments.folder_id.
-- SIFAT MIGRATION INI: HANYA MENAMBAH (tabel baru + 1 kolom nullable). Tidak ada data yang diubah/dihapus. Aman dijalankan ulang.
-- Semua penulisan lewat RPC security definer: otorisasi dan activity log dibuat di DATABASE.
-- Rollback (manual):
--   drop function if exists add_document(text,text,text,text,uuid,text), sync_documents(jsonb), set_document_meta(uuid,timestamptz,text), remove_document(uuid), log_document_edit(uuid,int),
--     ensure_default_folders(), create_folder(text,text), rename_folder(uuid,text), delete_folder(uuid), move_attachment_to_folder(uuid,uuid);
--   alter table task_attachments drop column if exists folder_id; drop table if exists file_folders; drop table if exists documents;

/* ───────────── documents ───────────── */
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  project_id uuid,
  provider_file_id text not null check (provider_file_id ~ '^[A-Za-z0-9_-]{6,120}$'),
  kind text not null check (kind in ('doc','sheet')),
  title text not null check (length(trim(title)) between 1 and 200),
  doc_type text not null default 'Dokumen' check (length(doc_type) between 1 and 40),   -- "jenis": GDD, Asset Game, ...
  view_mode text not null default 'view' check (view_mode in ('view','input_output')),
  source text not null default 'link' check (source in ('link','drive')),               -- link = ditambah manual, drive = ditemukan di folder Drive
  added_by uuid references profiles,
  modified_at timestamptz, modified_by text,                                             -- cache info Google ("diperbarui 10 mnt lalu oleh ...")
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider_file_id),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references projects (id, workspace_id),
  check (view_mode = 'view' or kind = 'sheet')                                           -- Input & Output hanya untuk Sheets
);
create index if not exists documents_ws_idx on documents (workspace_id, updated_at desc);

alter table documents enable row level security;
drop policy if exists doc_read on documents;
create policy doc_read on documents for select using (is_active_member(workspace_id));
revoke all on documents from anon, authenticated;
grant select on documents to authenticated;

create or replace function _my_ws() returns uuid language sql stable security definer set search_path = public as $$
  select workspace_id from workspace_members where user_id = auth.uid() and status = 'active' limit 1 $$;

-- Tambah dokumen dari link. Anggota aktif mana pun boleh. Dokumen yang sudah ada hanya bisa diubah penambahnya,
-- Leader/Management, atau bila baris itu hasil temuan otomatis dari Drive (belum ada pemiliknya).
create or replace function add_document(p_file_id text, p_kind text, p_title text, p_doc_type text, p_project uuid, p_mode text)
returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid := _my_ws(); ex documents; did uuid;
begin
  if ws is null then raise exception 'Not allowed'; end if;
  if p_kind not in ('doc','sheet') then raise exception 'Invalid document kind'; end if;
  if coalesce(p_mode,'view') not in ('view','input_output') or (p_mode = 'input_output' and p_kind <> 'sheet') then raise exception 'Invalid view mode'; end if;
  if coalesce(trim(p_title),'') = '' or length(trim(p_title)) > 200 then raise exception 'Title is required (max 200 characters)'; end if;
  if p_project is not null and not exists (select 1 from projects where id = p_project and workspace_id = ws) then raise exception 'Project not found'; end if;
  select * into ex from documents where workspace_id = ws and provider_file_id = p_file_id;
  if found then
    if not (ex.source = 'drive' or ex.added_by = auth.uid() or has_role(ws, array['leader','management']::member_role[])) then
      raise exception 'Document already added by someone else';
    end if;
    update documents set title = trim(p_title), doc_type = coalesce(nullif(trim(p_doc_type),''), doc_type), project_id = p_project,
      view_mode = coalesce(p_mode,'view'), source = 'link', added_by = coalesce(added_by, auth.uid()), updated_at = now()
      where id = ex.id returning id into did;
  else
    insert into documents (workspace_id, project_id, provider_file_id, kind, title, doc_type, view_mode, source, added_by)
      values (ws, p_project, p_file_id, p_kind, trim(p_title), coalesce(nullif(trim(p_doc_type),''), 'Dokumen'), coalesce(p_mode,'view'), 'link', auth.uid())
      returning id into did;
  end if;
  perform _log(ws, 'document.added', 'document', did, jsonb_build_object('title', trim(p_title), 'kind', p_kind));
  return did;
end $$;

-- Dokumen yang ditemukan di folder Drive tim didaftarkan otomatis (hanya menambah baris baru;
-- judul baris hasil temuan ikut berubah bila judul di Drive berubah). Judul baris yang ditambah manual tidak disentuh.
create or replace function sync_documents(p_items jsonb) returns void language plpgsql security definer set search_path = public as $$
declare ws uuid := _my_ws(); it jsonb;
begin
  if ws is null then raise exception 'Not allowed'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 then raise exception 'Invalid items'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    continue when coalesce(it->>'id', '') !~ '^[A-Za-z0-9_-]{6,120}$' or coalesce(it->>'kind', '') not in ('doc','sheet') or coalesce(trim(it->>'name'), '') = '';
    insert into documents (workspace_id, provider_file_id, kind, title, doc_type, source, modified_at, modified_by)
      values (ws, it->>'id', it->>'kind', left(trim(it->>'name'), 200), coalesce(nullif(left(trim(it->>'doc_type'), 40), ''), 'Dokumen'), 'drive',
              nullif(it->>'modified_at', '')::timestamptz, nullif(left(it->>'modified_by', 120), ''))
    on conflict (workspace_id, provider_file_id) do update
      set title = case when documents.source = 'drive' then excluded.title else documents.title end,
          modified_at = excluded.modified_at, modified_by = excluded.modified_by;
  end loop;
end $$;

-- Menyimpan info "terakhir diubah" dari Google (hanya cache tampilan; tidak memengaruhi izin apa pun).
create or replace function set_document_meta(p_id uuid, p_at timestamptz, p_by text) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = p_id;
  if not found or not is_active_member(d.workspace_id) then raise exception 'Document not found'; end if;
  update documents set modified_at = p_at, modified_by = nullif(left(p_by, 120), '') where id = p_id;
end $$;

create or replace function remove_document(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = p_id;
  if not found or not is_active_member(d.workspace_id) then raise exception 'Document not found'; end if;
  if not (d.added_by = auth.uid() or has_role(d.workspace_id, array['leader','management']::member_role[])) then raise exception 'Not allowed'; end if;
  delete from documents where id = p_id;     -- hanya dari daftar; dokumen di Google tidak disentuh
  perform _log(d.workspace_id, 'document.removed', 'document', d.id, jsonb_build_object('title', d.title));
end $$;

-- Dipanggil server setelah sel Sheets berhasil ditulis (mode Input & Output).
create or replace function log_document_edit(p_id uuid, p_cells int) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = p_id;
  if not found or not is_active_member(d.workspace_id) then raise exception 'Document not found'; end if;
  update documents set updated_at = now() where id = p_id;
  perform _log(d.workspace_id, 'document.sheet_updated', 'document', d.id, jsonb_build_object('title', d.title, 'cells', greatest(coalesce(p_cells,0),0)));
end $$;

/* ───────────── folder file ───────────── */
create table if not exists file_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  tone text not null default 'gray' check (tone in ('green','orange','blue','purple','gray')),
  position int not null default 0,
  created_by uuid references profiles,
  created_at timestamptz not null default now(),
  unique (id, workspace_id), unique (workspace_id, name)
);
alter table file_folders enable row level security;
drop policy if exists ff_read on file_folders;
create policy ff_read on file_folders for select using (is_active_member(workspace_id));
revoke all on file_folders from anon, authenticated;
grant select on file_folders to authenticated;

-- File lama (tanpa folder) tetap tampil sebagai "Belum dikelompokkan" di aplikasi; tidak ada yang dipindahkan otomatis.
alter table task_attachments add column if not exists folder_id uuid references file_folders on delete set null;
create index if not exists task_attachments_folder_idx on task_attachments (folder_id);

create or replace function ensure_default_folders() returns void language plpgsql security definer set search_path = public as $$
declare ws uuid := _my_ws();
begin
  if ws is null then raise exception 'Not allowed'; end if;
  if exists (select 1 from file_folders where workspace_id = ws) then return; end if;
  insert into file_folders (workspace_id, name, tone, position) values
    (ws, 'Dokumen', 'green', 1), (ws, 'Poster & Visual', 'orange', 2), (ws, 'Wireframe & UI', 'blue', 3),
    (ws, 'Moodboard & Referensi', 'purple', 4), (ws, 'Riset', 'gray', 5)
  on conflict (workspace_id, name) do nothing;
end $$;

create or replace function create_folder(p_name text, p_tone text) returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid; fid uuid;
begin
  select workspace_id into ws from workspace_members where user_id = auth.uid() and status = 'active' and role in ('leader','management') limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_name),'') = '' or length(trim(p_name)) > 60 then raise exception 'Folder name is required (max 60 characters)'; end if;
  if exists (select 1 from file_folders where workspace_id = ws and lower(name) = lower(trim(p_name))) then raise exception 'Folder name already exists'; end if;
  insert into file_folders (workspace_id, name, tone, position, created_by)
    values (ws, trim(p_name), case when p_tone in ('green','orange','blue','purple','gray') then p_tone else 'gray' end,
            coalesce((select max(position) from file_folders where workspace_id = ws), 0) + 1, auth.uid())
    returning id into fid;
  return fid;
end $$;

create or replace function rename_folder(p_id uuid, p_name text) returns void language plpgsql security definer set search_path = public as $$
declare f file_folders;
begin
  select * into f from file_folders where id = p_id;
  if not found or not has_role(f.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_name),'') = '' or length(trim(p_name)) > 60 then raise exception 'Folder name is required (max 60 characters)'; end if;
  if exists (select 1 from file_folders where workspace_id = f.workspace_id and id <> f.id and lower(name) = lower(trim(p_name))) then raise exception 'Folder name already exists'; end if;
  update file_folders set name = trim(p_name) where id = p_id;
end $$;

-- File di dalam folder TIDAK dihapus: folder_id menjadi null (kembali ke "Belum dikelompokkan").
create or replace function delete_folder(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare f file_folders;
begin
  select * into f from file_folders where id = p_id;
  if not found or not has_role(f.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  delete from file_folders where id = p_id;
end $$;

create or replace function move_attachment_to_folder(p_attachment uuid, p_folder uuid) returns void language plpgsql security definer set search_path = public as $$
declare a task_attachments;
begin
  select * into a from task_attachments where id = p_attachment;
  if not found or not can_view_task(a.task_id) then raise exception 'File not found'; end if;
  if not (a.uploaded_by = auth.uid() or has_role(a.workspace_id, array['leader','management']::member_role[])) then raise exception 'Not allowed'; end if;
  if p_folder is not null and not exists (select 1 from file_folders where id = p_folder and workspace_id = a.workspace_id) then raise exception 'Folder not found'; end if;
  update task_attachments set folder_id = p_folder where id = p_attachment;
end $$;

/* ───────────── grants ───────────── */
revoke execute on function _my_ws(), add_document(text,text,text,text,uuid,text), sync_documents(jsonb), set_document_meta(uuid,timestamptz,text), remove_document(uuid), log_document_edit(uuid,int),
  ensure_default_folders(), create_folder(text,text), rename_folder(uuid,text), delete_folder(uuid), move_attachment_to_folder(uuid,uuid) from public, anon;
grant execute on function add_document(text,text,text,text,uuid,text), sync_documents(jsonb), set_document_meta(uuid,timestamptz,text), remove_document(uuid), log_document_edit(uuid,int),
  ensure_default_folders(), create_folder(text,text), rename_folder(uuid,text), delete_folder(uuid), move_attachment_to_folder(uuid,uuid) to authenticated;
