# Import tugas dari template (menggantikan AI Assistant)
1. Hapus file AI lama:  rm -rf src/lib/ai src/app/api/ai "src/app/(workspace)/assistant" tests/unit/ai-schema.test.ts supabase/migrations/0025_ai_assistant.sql CHANGES-ai-assistant.md
2. Salin isi zip ke root project.
3. Jalankan supabase/migrations/0026_task_import.sql di SQL Editor.
4. Hapus baris AI_* dari .env.local dan revoke API key Groq.
5. Buka menu "Import Tugas".
