@echo off
chcp 65001 >nul
title ElectroMarket KP (MongoDB Atlas)
echo Запуск ElectroMarket (Backend + Frontend + MongoDB Atlas)...
start "ElectroMarket Backend (:5000)" cmd /k "cd /d "%~dp0backend" && npm start"
timeout /t 2 /nobreak >nul
start "ElectroMarket Frontend (:5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"
timeout /t 3 /nobreak >nul
start "" http://localhost:5173
echo Сайт открывается по адресу http://localhost:5173
