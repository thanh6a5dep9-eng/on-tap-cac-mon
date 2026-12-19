@echo off
chcp 65001 >nul
cd /d "%~dp0"
title On tap cac mon - Server
where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Tai tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)
echo Dang khoi dong trang On tap cac mon...
echo Trinh duyet se mo http://localhost:3000
echo De chia se trong cung mang Wi-Fi/LAN, xem dong "Chia se trong mang LAN" ben duoi.
echo Muon ban be ngoai mang vao duoc: can trien khai len host cong khai, xem README.md.
echo Dong cua so nay la tat server.
start "" http://localhost:3000
node server.js
echo.
echo Server da dung hoac gap loi. Xem thong bao phia tren.
pause
