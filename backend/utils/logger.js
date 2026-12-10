'use strict';
const fs = require('fs');
const path = require('path');

const LOG_DIR = process.env.LOG_DIR || path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');

function ensureLogDir() {
  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
  } catch {
    // Работа только через stdout, если ФС доступна только на чтение
  }
}

ensureLogDir();

function writeLog(level, scope, message) {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level}] [${scope}] ${message}`;
  if (process.env.NODE_ENV !== 'test') {
    if (level === 'ERROR') {
      console.error(line);
    } else if (level === 'WARN') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  try {
    fs.appendFileSync(LOG_FILE, `${line}\n`, 'utf8');
  } catch {
    // Пропуск ошибок записи в файл
  }
}

function readRecentLogs(limit = 30) {
  try {
    if (!fs.existsSync(LOG_FILE)) return [];
    const content = fs.readFileSync(LOG_FILE, 'utf8');
    const lines = content.split(/\r?\n/).filter(Boolean);
    return lines.slice(-Math.min(Math.max(Number(limit) || 30, 1), 200));
  } catch {
    return [];
  }
}

module.exports = {
  LOG_DIR,
  LOG_FILE,
  info: (scope, message) => writeLog('INFO', scope, message),
  warn: (scope, message) => writeLog('WARN', scope, message),
  error: (scope, message) => writeLog('ERROR', scope, message),
  readRecentLogs
};
