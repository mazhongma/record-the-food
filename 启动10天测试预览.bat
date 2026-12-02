@echo off
chcp 65001 >nul
title 轻食算记 - 10天记录测试预览版
cd /d "%~dp0"

echo ==================================================
echo   正在启动「轻食算记」10 天记录测试版...
echo   启动后会自动打开统计圆盘图页面（含 10 天模拟数据）
echo   地址：http://localhost:5173/?demo=1^&tab=stats
echo   按 Ctrl+C 或关闭本窗口即可停止运行
echo ==================================================
echo.

if not exist "node_modules" (
  echo 未检测到依赖包，正在自动执行 npm install ...
  call npm install
)

start "" "http://localhost:5173/?demo=1&tab=stats"
call npm run dev
pause
