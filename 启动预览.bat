@echo off
chcp 65001 >nul
title 轻食算记 - 本地预览服务
cd /d "%~dp0"

echo ==========================================
echo   正在启动「轻食算记」本地预览...
echo   正常模式：http://localhost:5173
echo   演示数据：http://localhost:5173/?demo=1
echo   按 Ctrl+C 或关闭本窗口即可停止运行
echo ==========================================
echo.

if not exist "node_modules" (
  echo 未检测到依赖包，正在自动执行 npm install ...
  call npm install
)

call npm run dev -- --open
pause
