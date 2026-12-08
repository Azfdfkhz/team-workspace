-- 0014 — Isian khusus tabel Spreadsheet (mis. tabel Script: Definition Of Done, Kebutuhan Implementasi, Kategori)
-- Form Buat tugas menyesuaikan diri dengan tabel yang dipilih; isian tambahan itu disimpan di tautan tugas-sheet
-- supaya sinkron berikutnya (atau percobaan ulang setelah gagal) tetap menulis nilai yang sama ke sheet.
-- SIFAT MIGRATION INI: HANYA MENAMBAH (1 kolom + 1 fungsi). Tidak ada data yang diubah/dihapus. Aman dijalankan ulang.
-- Rollback (manual):
--   drop function if exists set_task_sheet_extra(uuid, jsonb);
--   alter table task_sheet_links drop column if exists extra;

alter table task_sheet_links add column if not exists extra jsonb not null default '{}'::jsonb;

create or replace function set_task_sheet_extra(p_task uuid, p_extra jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks; e jsonb := coalesce(p_extra, '{}'::jsonb); x record;
begin
  select * into k from tasks where id = p_task;
  if not found or not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if jsonb_typeof(e) <> 'object' then raise exception 'Invalid extra'; end if;
  for x in select key, value from jsonb_each(e) loop
    if x.key not in ('dod','impl','category') or jsonb_typeof(x.value) <> 'string' or length(x.value #>> '{}') > 5000 then raise exception 'Invalid extra'; end if;
  end loop;
  update task_sheet_links set extra = e where task_id = p_task;
end $$;

revoke execute on function set_task_sheet_extra(uuid, jsonb) from public, anon;
grant execute on function set_task_sheet_extra(uuid, jsonb) to authenticated;
