# AI Assistant, irisan pertama
Alur: tempel teks -> draft task -> edit -> Apply. Halaman: /assistant

## Deploy
1. Jalankan supabase/migrations/0025_ai_assistant.sql (uji di staging dulu; belum pernah dijalankan).
2. Isi env: AI_ASSISTANT_ENABLED=true, AI_BASE_URL (mis. .../v1), AI_MODEL_DEFAULT, AI_API_KEY.
3. Tinjau kebijakan data penyedia sebelum memakai data asli.

## Belum ada (lihat PRD)
Rate limit dan batas biaya, percakapan/riwayat, tanya jawab workspace, upload dokumen, pemilihan project/assignee,
dependency/milestone/planner, undo, Tier C, ML, menu navigasi, desktop.
