@echo off
rem Upravena ceska verze. Nejdriv zavre spusteny Mr. Mak, pak otevre tuhle.
setlocal
set "MRMAK_ROOT=%~dp0"
set "MRMAK_EXE=%MRMAK_ROOT%.mrmak\program\mrmak-workspace.exe"
if not exist "%MRMAK_EXE%" (
  echo Chybi soubor %MRMAK_EXE%
  pause
  exit /b 1
)
start "" /wait "%MRMAK_EXE%" --quit
ping -n 5 127.0.0.1 >nul
start "" "%MRMAK_EXE%" --repo "%MRMAK_ROOT%."
