-- Penanda kotak peta: sedang dikerjakan atau selesai.
alter table project_map_nodes add column progress text check (progress in ('doing','done'));
update project_map_nodes set progress = 'done' where marked;
