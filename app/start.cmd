@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe python -m venv .venv
if not exist .venv\Lib\site-packages\sklearn .venv\Scripts\python -m pip install -r requirements.txt || exit /b 1
if not exist dist\index.html (
 call npm ci || exit /b 1
 call npx vite build || exit /b 1
)
set MODE=demo
set DATABASE_URL=sqlite:///demo.db
.venv\Scripts\python -m uvicorn main:app --port 8765 --host 127.0.0.1
