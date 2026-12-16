'use strict';
require('dotenv').config();
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

const { connectDatabase, getDbMode, getDbStats, isMongoReady } = require('./config/db');
const fallbackStore = require('./data/fallbackStore');
const messageStore = require('./data/messageStore');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');
const productsRouter = require('./routes/products');
const comparisonsRouter = require('./routes/comparisons');
const ordersRouter = require('./routes/orders');
const { authenticate, authorize } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { registerChatHandlers } = require('./socket/chatHandler');
const logger = require('./utils/logger');

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';
const STARTED_AT = Date.now();
const FRONTEND_DIST_DIR = path.resolve(__dirname, '..', 'frontend', 'dist');

function createServerApp() {
  const app = express();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: CLIENT_ORIGIN,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    },
    maxHttpBufferSize: 1e5,
    pingInterval: 25000,
    pingTimeout: 20000
  });

  app.set('io', io);

  // Базовые заголовки безопасности HTTP (Helmet) и политика CORS
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false
    })
  );
  app.use(
    cors({
      origin: CLIENT_ORIGIN,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Логирование HTTP-запросов в консоль и постоянный том /app/logs
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/health' && res.statusCode === 200) return;
      logger.info('HTTP', `${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start} ms)`);
    });
    next();
  });

  const chatApi = registerChatHandlers(io);
  const hasFrontendBuild =
    process.env.NODE_ENV !== 'test' && fs.existsSync(path.join(FRONTEND_DIST_DIR, 'index.html'));

  // Информационная точка REST API
  const apiInfoHandler = async (_req, res) => {
    const dbStats = await getDbStats();
    res.json({
      name: 'ElectroMarket — Интернет-магазин электроники с фильтрацией и сравнением товаров (КП, Вариант 73)',
      student: 'Чернов Л. А., группа 320603',
      version: '2.0.0',
      containerHostname: os.hostname(),
      port: PORT,
      uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
      database: dbStats,
      endpoints: [
        'GET /health',
        'POST /api/auth/register',
        'POST /api/auth/login',
        'GET /api/auth/me',
        'PATCH /api/auth/profile',
        'GET /api/products (фильтрация, поиск, сортировка, пагинация)',
        'GET /api/products/meta',
        'GET/POST/PUT/DELETE /api/products/:id',
        'POST /api/products/:id/reviews',
        'GET/POST/PUT/DELETE /api/comparisons/:id',
        'GET/POST/PUT/DELETE /api/orders/:id',
        'GET /api/rooms',
        'GET /api/messages'
      ]
    });
  };

  app.get('/api', apiInfoHandler);
  if (!hasFrontendBuild) {
    app.get('/', apiInfoHandler);
  }

  // Эндпоинт проверки работоспособности (Docker Healthcheck / мониторинг)
  const healthHandler = async (_req, res) => {
    const dbStats = await getDbStats();
    const requiresMongo = Boolean(process.env.MONGO_URI);
    const healthy = !requiresMongo || isMongoReady();

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'electromarket-backend',
      project: 'course-project-v73',
      hostname: os.hostname(),
      uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
      database: dbStats,
      onlineUsers: chatApi.getOnlineUsers().length,
      logFile: logger.LOG_FILE,
      timestamp: new Date().toISOString()
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // Просмотр последних записей журнала сервера (только администратор)
  app.get('/api/logs', authenticate, authorize('admin'), (req, res) => {
    const limit = Number(req.query.limit) || 40;
    res.json({
      success: true,
      logFile: logger.LOG_FILE,
      lines: logger.readRecentLogs(limit)
    });
  });

  // Маршруты WebSocket-чата консультанта
  app.get('/api/rooms', (_req, res) => {
    res.json({ success: true, data: chatApi.getRooms() });
  });

  app.get('/api/messages', async (req, res, next) => {
    try {
      const room = req.query.room;
      const limit = Math.min(Number(req.query.limit) || 40, 100);
      const messages = room
        ? await messageStore.getRoomHistory(String(room), limit)
        : await messageStore.getAllRecentMessages(limit);
      res.json({ success: true, count: messages.length, data: messages });
    } catch (err) {
      next(err);
    }
  });

  // Основные функциональные модули REST API
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/comparisons', comparisonsRouter);
  app.use('/api/orders', ordersRouter);

  // Раздача собранного React SPA (для единого облачного деплоя на Render)
  if (hasFrontendBuild) {
    app.use(express.static(FRONTEND_DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/api' || req.path.startsWith('/socket.io')) {
        return next();
      }
      return res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, server, io, chatApi };
}

async function start(customPort = PORT) {
  const { connected } = await connectDatabase();
  if (!connected) {
    fallbackStore.initFallbackStore();
    messageStore.initFallbackMessages();
  }

  const { app, server, io } = createServerApp();

  return new Promise((resolve) => {
    server.listen(customPort, '0.0.0.0', () => {
      logger.info(
        'Server',
        `ElectroMarket API + Socket.IO запущен на порту ${customPort} (host=${os.hostname()}, БД=${getDbMode()})`
      );
      resolve({ app, server, io, port: customPort });
    });
  });
}

if (require.main === module) {
  start();
}

module.exports = { createServerApp, start };
