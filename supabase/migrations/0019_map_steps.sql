-- Kotak "Tahapan" di peta: urutan kerja, bukan tugas.
alter table project_map_nodes drop constraint project_map_nodes_node_type_check;
alter table project_map_nodes add constraint project_map_nodes_node_type_check check (node_type in ('task','group','idea','step'));
