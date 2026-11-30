@echo off
chcp 65001 >nul
title Actualizador Automatico HablandoContigo -> Servidor 192.168.220.77
cd /d "%~dp0"

echo ============================================================================
echo   ACTUALIZANDO SERVIDOR HABLANDOCONTIGO (192.168.220.77 -> /opt/climaLBR)
echo ============================================================================
echo.
echo [1/3] Empaquetando archivos actualizados de tu PC Windows (v1.1)...
tar -czf actualizacion_v11.tar.gz frontend/src backend/src docker/init/01-init.sql
if errorlevel 1 (
    echo [ERROR] No se pudo crear el paquete tar.gz.
    pause
    exit /b 1
)
echo       Paquete creado correctamente: actualizacion_v11.tar.gz
echo.
echo [2/3] Enviando paquete al servidor 192.168.220.77 (Ingresa la clave root cuando la pida)...
scp -o StrictHostKeyChecking=no actualizacion_v11.tar.gz root@192.168.220.77:/opt/climaLBR/
if errorlevel 1 (
    echo [ERROR] Fallo el envio por SCP. Verifica la contrasena de root.
    pause
    exit /b 1
)
echo.
echo [3/3] Descomprimiendo y reconstruyendo contenedores Docker en el servidor...
echo       (Ingresa nuevamente la clave root para iniciar la compilacion en el servidor)
ssh -o StrictHostKeyChecking=no root@192.168.220.77 "cd /opt/climaLBR && tar -xzf actualizacion_v11.tar.gz && rm -f actualizacion_v11.tar.gz && grep VERSION_APP frontend/src/Config/versionApp.ts && docker compose build --no-cache backend frontend && docker compose up -d --force-recreate backend frontend"

del /f /q actualizacion_v11.tar.gz >nul 2>&1

echo.
echo ============================================================================
echo   ACTUALIZACION COMPLETADA EXITOSAMENTE A LA VERSION 1.1
echo   Ahora abre el navegador y presiona Ctrl + F5
echo ============================================================================
pause
