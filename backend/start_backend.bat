@echo off
echo ============================================
echo   PotholeFinder Backend Server
echo ============================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Python environment...
python --version
if errorlevel 1 (
    echo ERROR: Python not found! Please install Python 3.8+
    pause
    exit /b 1
)

echo.
echo [2/3] Installing dependencies...
pip install -r requirements.txt --quiet

echo.
echo [3/3] Starting server...
echo.
echo ============================================
echo   Server running at: http://localhost:8000
echo   API docs at: http://localhost:8000/docs
echo ============================================
echo.
echo   Now run 'start_ngrok.bat' in another terminal
echo   to get a public URL for your phone!
echo.
echo   Press Ctrl+C to stop the server
echo ============================================
echo.

python -m uvicorn server:app --host 0.0.0.0 --port 8000 --reload

pause
