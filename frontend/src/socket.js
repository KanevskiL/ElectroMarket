import { io } from 'socket.io-client';

export const SERVER_URL = import.meta.env.VITE_API_URL || '';
export const WS_TOKEN = import.meta.env.VITE_WS_TOKEN || 'electromarket-kp-v73';

export function createChatSocket({ username, role, room }) {
  return io(SERVER_URL || undefined, {
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
    auth: {
      token: WS_TOKEN,
      username,
      role,
      room
    }
  });
}
