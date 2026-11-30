@echo off
cd /d "%~dp0"
echo.
echo CALENDARIO CEAM - AMBIENTE DE TESTE
echo Nenhum codigo aqui muda o site publico.
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js antes de iniciar o teste.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  echo Preparando os arquivos de desenvolvimento...
  call npm ci
  if errorlevel 1 (
    echo Nao foi possivel instalar as dependencias.
    pause
    exit /b 1
  )
)
echo Quando aparecer "Local", abra http://127.0.0.1:5173/ no navegador.
echo Mantenha esta janela aberta enquanto testa.
echo.
call npm run test:site
pause
