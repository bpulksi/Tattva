@echo off
rem Rebuild the website's data from the engine. Run by the "Tattva data refresh" task after the engine.
cd /d "%~dp0.."
if not exist reports mkdir reports
echo ==== %date% %time% >> reports\refresh.log
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" export.py >> reports\refresh.log 2>&1
