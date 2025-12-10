@echo off
echo ============================================
echo   ngrok Tunnel for PotholeFinder
echo ============================================
echo.

REM Check if ngrok is installed
where ngrok >nul 2>nul
if errorlevel 1 (
    echo ngrok not found in PATH!
    echo.
    echo Please install ngrok:
    echo   1. Download from: https://ngrok.com/download
    echo   2. Extract and add to PATH
    echo   3. Run: ngrok config add-authtoken YOUR_TOKEN
    echo.
    echo Or use Chocolatey: choco install ngrok
    echo.
    pause
    exit /b 1
)

echo Starting ngrok tunnel to localhost:8000...
echo.
echo ============================================
echo   IMPORTANT: Copy the https:// URL shown below
echo   and paste it in your phone app's settings!
echo ============================================
echo.

ngrok http 8000

pause
