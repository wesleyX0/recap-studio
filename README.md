# Recap Studio

App de desktop para criar vídeos de recap de manhwa (Windows).

- `backend/`: servidor Python (FastAPI) e a interface (`static/`).
- `app/`: janela do app (Electron).
- `updates/manifest.json`: o que o botão "Verificar atualizações" do app lê.

Cada nova versão: atualize os arquivos, rode `python3 tools/make_manifest.py <versão> "nota 1" "nota 2"` e envie para `main`.
