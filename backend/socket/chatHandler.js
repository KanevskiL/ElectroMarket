'use strict';
const messageStore = require('../data/messageStore');
const { decrementProductStock } = require('../controllers/productsController');
const logger = require('../utils/logger');

const ROOMS = [
  { id: 'general', title: 'Общий зал ElectroMarket', description: 'Общие вопросы, акции и подбор электроники' },
  { id: 'smartphones', title: 'Смартфоны и 5G', description: 'Обсуждение Samsung, Xiaomi, Apple и сравнение камер' },
  { id: 'laptops', title: 'Ноутбуки и ПК', description: 'Подбор ноутбуков для учёбы, разработки и графики' },
  { id: 'audio', title: 'Аудио и аксессуары', description: 'Наушники с ANC, акустика и периферия' },
  { id: 'orders', title: 'Поддержка заказов', description: 'Статусы доставки, резерв на складе и гарантия' }
];

const ROOM_IDS = new Set(ROOMS.map((r) => r.id));
const RATE_LIMIT_WINDOW_MS = 5000;
const RATE_LIMIT_MAX_MESSAGES = 6;
const MAX_MESSAGE_LENGTH = 1000;

function createInitialPoll() {
  return {
    id: 'weekly-promo-v73',
    question: 'Какую модель добавить в акцию недели со скидкой 15%?',
    options: [
      { id: 'opt-s55', label: 'Samsung Galaxy A55 5G', votes: 3 },
      { id: 'opt-lenovo', label: 'Lenovo IdeaPad Slim 5', votes: 5 },
      { id: 'opt-sony', label: 'Sony WH-1000XM5', votes: 4 },
      { id: 'opt-ipad', label: 'Apple iPad Air 11 M2', votes: 2 }
    ],
    voters: {}
  };
}

function registerChatHandlers(io) {
  const connectedUsers = new Map();
  const rateLimiter = new Map();
  const pollState = createInitialPoll();
  const expectedToken = process.env.WS_AUTH_TOKEN || 'electromarket-kp-v73';

  io.use((socket, next) => {
    const auth = socket.handshake.auth || {};
    const token = auth.token || socket.handshake.headers['x-ws-token'];
    if (expectedToken && token && token !== expectedToken) {
      return next(new Error('AUTH_INVALID_TOKEN: Неверный токен подключения к WebSocket-серверу'));
    }

    const rawUsername = String(auth.username || '').trim();
    const username = rawUsername.slice(0, 40) || `Гость_${socket.id.slice(0, 4)}`;
    const role = auth.role === 'Консультант' ? 'Консультант' : 'Покупатель';
    const initialRoom = ROOM_IDS.has(auth.room) ? auth.room : 'general';

    socket.data.user = {
      socketId: socket.id,
      username,
      role,
      room: initialRoom,
      connectedAt: new Date().toISOString()
    };
    return next();
  });

  function checkRateLimit(socketId) {
    const now = Date.now();
    const recent = (rateLimiter.get(socketId) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX_MESSAGES) {
      rateLimiter.set(socketId, recent);
      return false;
    }
    recent.push(now);
    rateLimiter.set(socketId, recent);
    return true;
  }

  function buildRoomsOverview() {
    return ROOMS.map((room) => ({
      ...room,
      onlineCount: Array.from(connectedUsers.values()).filter((u) => u.room === room.id).length
    }));
  }

  function buildPublicPoll() {
    const totalVotes = pollState.options.reduce((sum, opt) => sum + opt.votes, 0);
    return {
      id: pollState.id,
      question: pollState.question,
      totalVotes,
      options: pollState.options.map((opt) => ({
        ...opt,
        percent: totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0
      }))
    };
  }

  function broadcastPresence() {
    io.emit('users online', Array.from(connectedUsers.values()));
    io.emit('rooms list', buildRoomsOverview());
  }

  io.on('connection', async (socket) => {
    const user = socket.data.user;
    connectedUsers.set(socket.id, user);
    socket.join(user.room);

    logger.info('WS', `Подключён: ${user.username} (${user.role}) | id=${socket.id} | room=${user.room}`);

    const history = await messageStore.getRoomHistory(user.room, 40);
    socket.emit('session ready', {
      self: user,
      rooms: buildRoomsOverview(),
      users: Array.from(connectedUsers.values()),
      poll: buildPublicPoll(),
      history
    });

    socket.broadcast.emit('system notification', {
      id: `sys-join-${Date.now()}-${socket.id.slice(0, 4)}`,
      type: 'join',
      room: user.room,
      text: `${user.username} (${user.role}) подключился(ась) к консультанту`,
      timestamp: new Date().toISOString()
    });
    broadcastPresence();

    socket.on('join room', async (targetRoomId, ack) => {
      try {
        if (!ROOM_IDS.has(targetRoomId)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Неизвестная комната' });
          return;
        }
        const prevRoom = user.room;
        if (prevRoom === targetRoomId) {
          const sameHistory = await messageStore.getRoomHistory(targetRoomId, 40);
          if (typeof ack === 'function') ack({ ok: true, room: targetRoomId, history: sameHistory });
          return;
        }
        socket.leave(prevRoom);
        user.room = targetRoomId;
        connectedUsers.set(socket.id, user);
        socket.join(targetRoomId);

        const roomHistory = await messageStore.getRoomHistory(targetRoomId, 40);
        broadcastPresence();
        if (typeof ack === 'function') ack({ ok: true, room: targetRoomId, history: roomHistory });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('chat message', async (payload, ack) => {
      try {
        if (!checkRateLimit(socket.id)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Превышен лимит частоты сообщений' });
          return;
        }
        const text = String(payload?.text || '').trim();
        if (!text || text.length > MAX_MESSAGE_LENGTH) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Некорректная длина сообщения' });
          return;
        }
        const room = ROOM_IDS.has(payload?.room) ? payload.room : user.room;
        const productRef = payload?.productRef
          ? {
              productId: String(payload.productRef._id || payload.productRef.productId || ''),
              name: String(payload.productRef.name || ''),
              brand: String(payload.productRef.brand || ''),
              price: Number(payload.productRef.price || 0),
              currency: String(payload.productRef.currency || 'BYN'),
              category: String(payload.productRef.category || ''),
              totalStock: Number(payload.productRef.totalStock || 0)
            }
          : null;

        const saved = await messageStore.saveMessage({
          room,
          senderName: user.username,
          senderRole: user.role,
          senderSocketId: socket.id,
          isPrivate: false,
          text,
          productRef,
          deliveredAt: new Date()
        });

        io.to(room).emit('chat message', saved);
        if (typeof ack === 'function') ack({ ok: true, messageId: saved._id, deliveredAt: saved.deliveredAt });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    // Приватное сообщение конкретному участнику по socket.id (перенесено из ЛР №7)
    socket.on('private message', async (payload, ack) => {
      try {
        if (!checkRateLimit(socket.id)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Превышен лимит частоты сообщений' });
          return;
        }
        const targetSocketId = String(payload?.toSocketId || '').trim();
        const text = String(payload?.text || '').trim();
        const recipient = connectedUsers.get(targetSocketId);
        if (!recipient || targetSocketId === socket.id) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Получатель не найден в сети' });
          return;
        }
        if (!text || text.length > MAX_MESSAGE_LENGTH) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Некорректная длина личного сообщения' });
          return;
        }
        const saved = await messageStore.saveMessage({
          room: 'private',
          senderName: user.username,
          senderRole: user.role,
          senderSocketId: socket.id,
          isPrivate: true,
          recipientName: recipient.username,
          recipientSocketId: recipient.socketId,
          text,
          deliveredAt: new Date()
        });
        io.to(targetSocketId).emit('private message', saved);
        socket.emit('private message', saved);
        if (typeof ack === 'function') ack({ ok: true, messageId: saved._id });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('typing', (roomId) => {
      const targetRoom = ROOM_IDS.has(roomId) ? roomId : user.room;
      socket.to(targetRoom).emit('user typing', { socketId: socket.id, username: user.username, room: targetRoom });
    });

    socket.on('stop typing', (roomId) => {
      const targetRoom = ROOM_IDS.has(roomId) ? roomId : user.room;
      socket.to(targetRoom).emit('user stop typing', { socketId: socket.id, username: user.username, room: targetRoom });
    });

    socket.on('poll vote', (optionId, ack) => {
      const target = pollState.options.find((opt) => opt.id === optionId);
      if (!target) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Вариант голосования не найден' });
        return;
      }
      const voterKey = user.username.toLowerCase();
      const previousOptionId = pollState.voters[voterKey];
      if (previousOptionId && previousOptionId !== optionId) {
        const prev = pollState.options.find((o) => o.id === previousOptionId);
        if (prev && prev.votes > 0) prev.votes -= 1;
      }
      if (previousOptionId !== optionId) {
        target.votes += 1;
        pollState.voters[voterKey] = optionId;
      }
      const publicPoll = buildPublicPoll();
      io.emit('poll updated', publicPoll);
      if (typeof ack === 'function') ack({ ok: true, poll: publicPoll, selectedOptionId: optionId });
    });

    socket.on('reserve product', async ({ productId, city = 'Минск' } = {}, ack) => {
      try {
        const result = await decrementProductStock(productId, city, -1);
        if (!result) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Товар не найден' });
          return;
        }
        const eventPayload = {
          product: result.product,
          city: result.city,
          delta: -1,
          actor: user.username,
          timestamp: new Date().toISOString()
        };
        io.emit('stock updated', eventPayload);
        if (typeof ack === 'function') ack({ ok: true, product: result.product, city: result.city });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', (reason) => {
      connectedUsers.delete(socket.id);
      rateLimiter.delete(socket.id);
      logger.info('WS', `Отключён: ${user.username} | id=${socket.id} | reason=${reason}`);
      broadcastPresence();
    });
  });

  return {
    getRooms: buildRoomsOverview,
    getOnlineUsers: () => Array.from(connectedUsers.values()),
    getPoll: buildPublicPoll
  };
}

module.exports = { ROOMS, registerChatHandlers };
