@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo 未检测到 Node.js，请先安装 Node.js 或运行 pnpm dev 启动项目。
    pause
    exit /b 1
)
if not exist "dist\index.html" (
    echo 未找到 dist 目录，正在执行 pnpm build 构建...
    call pnpm build
)
node serve-offline.mjs
pause
