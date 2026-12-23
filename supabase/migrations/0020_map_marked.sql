-- Tanda hijau "sudah beres" pada kotak peta (tidak mengubah status tugas).
alter table project_map_nodes add column marked boolean not null default false;
