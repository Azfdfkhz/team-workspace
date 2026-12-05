-- 0008 — Simpan tugas ke Google Spreadsheet
-- Saat membuat tugas, Leader/Management bisa memilih sebuah Google Sheets (dari halaman Dokumen) + tab-nya.
-- Tugas lalu menjadi satu baris di sheet itu, dan baris tersebut diperbarui saat status berubah / hasil dikirim.
-- Tabel ini hanya menyimpan "tugas ini ada di sheet mana, tab apa, baris berapa". Isi sheet tetap di Google.
-- SIFAT MIGRATION INI: HANYA MENAMBAH (1 tabel baru + 4 fungsi). Tidak ada data yang diubah/dihapus. Aman dijalankan ulang.
-- Rollback (manual):
--   drop function if exists link_task_sheet(uuid,uuid,text), unlink_task_sheet(uuid), record_task_sheet_row(uuid,int,text), record_task_sheet_error(uuid,text);
--   drop table if exists task_sheet_links;

create table if not exists task_sheet_links (
  task_id uuid primary key references tasks on delete cascade,
  workspace_id uuid not null references workspaces on delete cascade,
  document_id uuid not null references documents on delete cascade,
  tab_title text not null check (length(tab_title) between 1 and 100),
  row_number int check (row_number is null or row_number between 1 and 100000),   -- null = baris belum dibuat
  row_title text,                                                                  -- judul yang terakhir ditulis ke sheet (untuk memastikan baris yang benar)
  last_error text,                                                                 -- galat sinkron terakhir (ditampilkan di halaman tugas)
  last_synced_at timestamptz,
  created_by uuid references profiles,
  created_at timestamptz not null default now()
);
create index if not exists task_sheet_links_doc_idx on task_sheet_links (document_id);

alter table task_sheet_links enable row level security;
drop policy if exists tsl_read on task_sheet_links;
create policy tsl_read on task_sheet_links for select using (can_view_task(task_id));
revoke all on task_sheet_links from anon, authenticated;
grant select on task_sheet_links to authenticated;

-- Hanya Leader/Management (yang membuat tugas) boleh menautkan tugas ke sheet. Sheet harus dokumen di workspace yang sama.
create or replace function link_task_sheet(p_task uuid, p_document uuid, p_tab text) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks; d documents;
begin
  select * into k from tasks where id = p_task;
  if not found or not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  select * into d from documents where id = p_document and workspace_id = k.workspace_id;
  if not found or d.kind <> 'sheet' then raise exception 'Document not found'; end if;
  if coalesce(trim(p_tab),'') = '' or length(p_tab) > 100 then raise exception 'Tab is required'; end if;
  insert into task_sheet_links (task_id, workspace_id, document_id, tab_title, created_by)
    values (p_task, k.workspace_id, p_document, p_tab, auth.uid())
  on conflict (task_id) do update set document_id = excluded.document_id, tab_title = excluded.tab_title,
    row_number = null, row_title = null, last_error = null;
  perform _log(k.workspace_id, 'task.sheet_linked', 'task', p_task, jsonb_build_object('document', d.title, 'tab', p_tab));
end $$;

create or replace function unlink_task_sheet(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks;
begin
  select * into k from tasks where id = p_task;
  if not found or not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  delete from task_sheet_links where task_id = p_task;      -- baris di sheet tidak dihapus
end $$;

-- Dipanggil server setelah baris sheet berhasil ditulis. Boleh oleh siapa pun yang melihat tugas
-- (mis. PIC yang mengirim hasil), karena server yang menulis ke Google, bukan pengguna.
create or replace function record_task_sheet_row(p_task uuid, p_row int, p_title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_view_task(p_task) then raise exception 'Task not found'; end if;
  update task_sheet_links set row_number = p_row, row_title = left(p_title, 200), last_error = null, last_synced_at = now() where task_id = p_task;
end $$;

create or replace function record_task_sheet_error(p_task uuid, p_error text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_view_task(p_task) then raise exception 'Task not found'; end if;
  update task_sheet_links set last_error = left(p_error, 500) where task_id = p_task;
end $$;

revoke execute on function link_task_sheet(uuid,uuid,text), unlink_task_sheet(uuid), record_task_sheet_row(uuid,int,text), record_task_sheet_error(uuid,text) from public, anon;
grant execute on function link_task_sheet(uuid,uuid,text), unlink_task_sheet(uuid), record_task_sheet_row(uuid,int,text), record_task_sheet_error(uuid,text) to authenticated;
