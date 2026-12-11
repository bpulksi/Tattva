@echo off
rem Tattva Research on this PC: rebuild today's data, then open the site. Close this window to stop it.
cd /d "%~dp0"
echo Refreshing data from the engine...
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" export.py
start "" http://127.0.0.1:8790/
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -m http.server 8790 --bind 127.0.0.1 --directory site
