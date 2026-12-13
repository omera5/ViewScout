@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title ViewScout

echo.
echo   ViewScout - Starting...
echo.

set "NODE_OK=0"
where node >nul 2>&1
if %errorlevel%==0 (
  for /f %%v in ('node -p "process.versions.node.split('.')[0]" 2^>nul') do (
    if %%v GEQ 22 (
      set "NODE_OK=1"
      for /f "delims=" %%f in ('node -v 2^>nul') do echo   [OK] Node.js %%f
    )
  )
)

if "%NODE_OK%"=="0" (
  echo   [!] Node.js 22+ not found. Attempting to install...
  where winget >nul 2>&1
  if %errorlevel%==0 (
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    call :refresh_path
  )
  where node >nul 2>&1
  if %errorlevel%==0 (
    for /f %%v in ('node -p "process.versions.node.split('.')[0]" 2^>nul') do (
      if %%v GEQ 22 set "NODE_OK=1"
    )
  )
  if "%NODE_OK%"=="0" (
    echo.
    echo   [ERROR] Could not install Node.js 22+.
    echo   Please download and install Node.js LTS from https://nodejs.org/
    echo.
    pause
    exit /b 1
  )
)

set "HAS_YTDLP=0"
where yt-dlp >nul 2>&1
if %errorlevel%==0 (
  set "HAS_YTDLP=1"
  echo   [OK] yt-dlp
) else (
  echo   [-] yt-dlp not found ^(optional, only for video downloads^)
)

set "HAS_FFMPEG=0"
where ffmpeg >nul 2>&1
if %errorlevel%==0 (
  set "HAS_FFMPEG=1"
  echo   [OK] ffmpeg
) else (
  echo   [-] ffmpeg not found ^(optional, only for video downloads^)
)

if /i "%~1"=="--check-only" exit /b 0

if "%HAS_YTDLP%"=="1" if "%HAS_FFMPEG%"=="1" goto :launch_direct

echo.
echo   Launching ViewScout immediately: http://127.0.0.1:8766
start "" /b node server.mjs

:menu_missing
echo.
echo   ------------------------------------------------------------
echo   Video download tools are missing ^(the app works fine without them^).
echo   You can install them now if you want:
echo.
echo   [1] Install missing download tools ^(yt-dlp / ffmpeg^)
echo   [2] Stop server and exit
echo   ------------------------------------------------------------
set "CHOICE="
set /p "CHOICE=  Your choice [1/2]: "
if "%CHOICE%"=="1" goto :install_optional
if "%CHOICE%"=="2" goto :stop_and_exit
goto :menu_missing

:install_optional
if "%HAS_YTDLP%"=="0" (
  echo.
  echo   [*] Installing yt-dlp...
  set "YTDLP_DONE=0"
  where python >nul 2>&1
  if %errorlevel%==0 (
    python -m pip install -U yt-dlp >nul 2>&1
    if !errorlevel!==0 set "YTDLP_DONE=1"
  )
  if "!YTDLP_DONE!"=="0" (
    where py >nul 2>&1
    if %errorlevel%==0 (
      py -m pip install -U yt-dlp >nul 2>&1
      if !errorlevel!==0 set "YTDLP_DONE=1"
    )
  )
  if "!YTDLP_DONE!"=="0" (
    where winget >nul 2>&1
    if %errorlevel%==0 (
      winget install --id yt-dlp.yt-dlp -e --accept-source-agreements --accept-package-agreements
    )
  )
)

if "%HAS_FFMPEG%"=="0" (
  where winget >nul 2>&1
  if %errorlevel%==0 (
    echo   [*] Installing ffmpeg...
    winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements
  )
)

call :refresh_path
call :stop_server
echo.
echo   [OK] Tools updated, restarting server with updated PATH...
:launch_direct
echo.
echo   Server running: http://127.0.0.1:8766
echo   Close this window or press Ctrl+C to stop.
echo.
node server.mjs
if %errorlevel% neq 0 (
  echo.
  echo   [ERROR] Server exited unexpectedly.
  pause
)
exit /b %errorlevel%

:stop_and_exit
call :stop_server
exit /b 0

:stop_server
for /f "tokens=5" %%P in ('netstat -ano 2^>nul ^| findstr ":8766 " ^| findstr "LISTENING"') do (
  taskkill /PID %%P /F >nul 2>&1
)
exit /b 0

:refresh_path
for /f "tokens=2*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%B"
for /f "tokens=2*" %%A in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USR_PATH=%%B"
if defined SYS_PATH if defined USR_PATH (
  set "PATH=%SYS_PATH%;%USR_PATH%"
) else if defined SYS_PATH (
  set "PATH=%SYS_PATH%"
)
exit /b 0
