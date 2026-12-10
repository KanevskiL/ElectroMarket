import { useEffect, useRef, useState } from 'react';
import { productsApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { createChatSocket } from '../socket.js';

export default function ChatPage() {
  const { user } = useAuth();
  const socketRef = useRef(null);

  const [connectionState, setConnectionState] = useState('disconnected');
  const [username, setUsername] = useState(user?.fullName || 'Гость ElectroMarket');
  const [role, setRole] = useState(user?.role === 'admin' ? 'Консультант' : 'Покупатель');
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState('general');
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [poll, setPoll] = useState(null);
  const [votedOption, setVotedOption] = useState(null);
  const [products, setProducts] = useState([]);
  const [attachedProduct, setAttachedProduct] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [typingUsers, setTypingUsers] = useState([]);
  const [privateTarget, setPrivateTarget] = useState(null);
  const [selfSocketId, setSelfSocketId] = useState('');
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;

  useEffect(() => {
    productsApi
      .list({ limit: 8 })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.fullName) {
      setUsername(user.fullName);
      setRole(user.role === 'admin' ? 'Консультант' : 'Покупатель');
    }
  }, [user]);

  useEffect(() => {
    const socket = createChatSocket({
      username: user?.fullName || 'Покупатель ElectroMarket',
      role: user?.role === 'admin' ? 'Консультант' : 'Покупатель',
      room: 'general'
    });
    socketRef.current = socket;
    setConnectionState('connecting');

    socket.on('connect', () => {
      setConnectionState('connected');
      setError('');
    });

    socket.on('session ready', (payload) => {
      setSelfSocketId(payload.self.socketId || socket.id || '');
      setActiveRoom(payload.self.room);
      setRooms(payload.rooms || []);
      setUsers(payload.users || []);
      setPoll(payload.poll || null);
      setMessages(payload.history || []);
    });

    socket.on('rooms list', (list) => setRooms(list));
    socket.on('users online', (list) => setUsers(list));
    socket.on('poll updated', (updated) => setPoll(updated));

    socket.on('chat message', (msg) => {
      if (msg.room !== activeRoomRef.current) return;
      setMessages((prev) => [...prev, msg]);
    });

    socket.on('private message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on('user typing', ({ socketId, username: typingName, room }) => {
      if (room !== activeRoomRef.current) return;
      setTypingUsers((prev) => (prev.some((u) => u.socketId === socketId) ? prev : [...prev, { socketId, username: typingName }]));
    });

    socket.on('user stop typing', ({ socketId }) => {
      setTypingUsers((prev) => prev.filter((u) => u.socketId !== socketId));
    });

    socket.on('stock updated', ({ product }) => {
      if (!product?._id) return;
      setProducts((prev) => prev.map((p) => (String(p._id) === String(product._id) ? product : p)));
    });

    socket.on('connect_error', (err) => {
      setConnectionState('disconnected');
      setError(`Ошибка WebSocket: ${err.message}`);
    });

    socket.on('disconnect', () => setConnectionState('disconnected'));

    socket.connect();
    return () => socket.disconnect();
  }, [user?.fullName, user?.role]);

  function handleJoinRoom(roomId) {
    const socket = socketRef.current;
    if (!socket || roomId === activeRoom) return;
    socket.emit('join room', roomId, (ack) => {
      if (ack?.ok) {
        setActiveRoom(ack.room);
        setMessages(ack.history || []);
      }
    });
  }

  function handleTextChange(nextVal) {
    setText(nextVal);
    const socket = socketRef.current;
    if (!socket || connectionState !== 'connected' || privateTarget) return;
    if (!isTypingRef.current && nextVal.trim()) {
      isTypingRef.current = true;
      socket.emit('typing', activeRoom);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        socket.emit('stop typing', activeRoom);
      }
    }, 1400);
  }

  function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !socketRef.current) return;
    if (isTypingRef.current) {
      isTypingRef.current = false;
      socketRef.current.emit('stop typing', activeRoom);
    }
    if (privateTarget) {
      socketRef.current.emit(
        'private message',
        { toSocketId: privateTarget.socketId, text: trimmed },
        (ack) => {
          if (ack?.ok) {
            setText('');
            setError('');
          } else {
            setError(ack?.error || 'Не удалось отправить личное сообщение');
          }
        }
      );
      return;
    }
    socketRef.current.emit('chat message', { room: activeRoom, text: trimmed, productRef: attachedProduct }, (ack) => {
      if (ack?.ok) {
        setText('');
        setAttachedProduct(null);
        setError('');
      } else {
        setError(ack?.error || 'Не удалось отправить сообщение');
      }
    });
  }

  function handleVote(optionId) {
    socketRef.current?.emit('poll vote', optionId, (ack) => {
      if (ack?.ok) setVotedOption(ack.selectedOptionId);
    });
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Онлайн-консультант ElectroMarket (WebSocket / Socket.IO)</h1>
          <p className="muted">
            Интегрированный модуль реального времени: тематические комнаты, личные сообщения, индикатор набора,
            прикрепление карточек товаров, опрос недели и мгновенное обновление остатков.
          </p>
        </div>
        <span className={`status-pill status-pill--${connectionState === 'connected' ? 'confirmed' : 'new'}`}>
          {connectionState === 'connected' ? `Подключено · ${username} (${role})` : 'Подключение…'}
        </span>
      </div>

      {error && <div className="state-box state-box--error">{error}</div>}

      <div className="chat-grid">
        <aside className="card">
          <h3>Тематические комнаты</h3>
          <div className="chat-rooms">
            {rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className={`room-btn ${room.id === activeRoom ? 'room-btn--active' : ''}`}
                onClick={() => handleJoinRoom(room.id)}
              >
                <div>
                  <strong>{room.title}</strong>
                  <div className="muted">{room.description}</div>
                </div>
                <span className="nav-badge">{room.onlineCount}</span>
              </button>
            ))}
          </div>

          <h3 style={{ marginTop: 18 }}>Сейчас онлайн ({users.length})</h3>
          <p className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
            Нажмите на собеседника для отправки личного сообщения.
          </p>
          <ul className="online-list">
            {users.map((u) => {
              const isSelf = u.socketId === selfSocketId;
              const isSelected = privateTarget?.socketId === u.socketId;
              return (
                <li
                  key={u.socketId}
                  style={{
                    cursor: isSelf ? 'default' : 'pointer',
                    fontWeight: isSelected ? 700 : 400
                  }}
                  onClick={() => {
                    if (!isSelf) setPrivateTarget(isSelected ? null : u);
                  }}
                  title={isSelf ? 'Вы' : 'Отправить личное сообщение'}
                >
                  <span className="online-dot" />
                  <span>{u.username}{isSelf ? ' (вы)' : ''}</span>
                  <span className="muted">({u.role})</span>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="card chat-main">
          <div className="chat-messages">
            {messages.map((msg, idx) => (
              <div key={msg._id || idx} className="chat-bubble">
                <div className="chat-bubble__head">
                  <strong>{msg.senderName}</strong>
                  <span className="pill">{msg.isPrivate ? `Лично → ${msg.recipientName}` : msg.senderRole}</span>
                  <span className="muted">
                    {new Date(msg.createdAt || msg.deliveredAt || Date.now()).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                <p>{msg.text}</p>
                {msg.productRef?.name && (
                  <div className="attached-chip">
                    Товар: <strong>{msg.productRef.name}</strong> · {msg.productRef.price} {msg.productRef.currency}
                  </div>
                )}
              </div>
            ))}
          </div>

          {typingUsers.length > 0 && (
            <div className="muted" style={{ fontSize: 12, padding: '4px 0' }}>
              {typingUsers.map((u) => u.username).join(', ')} печатает…
            </div>
          )}

          {privateTarget && (
            <div className="attached-chip">
              Личное сообщение для: <strong>{privateTarget.username}</strong>
              <button type="button" className="btn-link" onClick={() => setPrivateTarget(null)}>
                В общий чат
              </button>
            </div>
          )}

          {attachedProduct && !privateTarget && (
            <div className="attached-chip">
              Прикреплён товар: <strong>{attachedProduct.name}</strong>
              <button type="button" className="btn-link" onClick={() => setAttachedProduct(null)}>
                Убрать
              </button>
            </div>
          )}

          <form className="chat-form" onSubmit={handleSend}>
            <input
              type="text"
              placeholder={
                privateTarget
                  ? `Личное сообщение для ${privateTarget.username}…`
                  : 'Напишите вопрос консультанту о выборе техники…'
              }
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
            />
            <button type="submit" className="btn btn--primary" disabled={connectionState !== 'connected'}>
              Отправить
            </button>
          </form>
        </section>

        <aside className="chat-right">
          {poll && (
            <div className="card">
              <h3>Опрос недели (Live)</h3>
              <p className="muted">{poll.question}</p>
              <div className="poll-list">
                {poll.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`poll-option ${votedOption === opt.id ? 'poll-option--selected' : ''}`}
                    onClick={() => handleVote(opt.id)}
                  >
                    <div className="poll-option__top">
                      <span>{opt.label}</span>
                      <strong>{opt.percent}%</strong>
                    </div>
                    <div className="poll-bar">
                      <div className="poll-bar__fill" style={{ width: `${opt.percent}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3>Быстро прикрепить товар</h3>
            <div className="mini-catalog">
              {products.slice(0, 5).map((p) => (
                <div key={p._id} className="mini-catalog__item">
                  <div>
                    <strong>{p.name}</strong>
                    <div className="muted">
                      {p.price} BYN · остаток {p.totalStock} шт.
                    </div>
                  </div>
                  <button type="button" className="btn btn--outline btn--xs" onClick={() => setAttachedProduct(p)}>
                    В чат
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
