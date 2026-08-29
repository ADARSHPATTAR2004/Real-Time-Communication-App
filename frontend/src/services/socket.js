import { io } from "socket.io-client";

const backendHost = window.location.hostname;

const SOCKET_SERVER_URL =
  `http://${backendHost}:5000`;

const socket = io(SOCKET_SERVER_URL, {
  autoConnect: false,

  transports: [
    "websocket",
    "polling",
  ],

  reconnection: true,

  reconnectionAttempts: 10,

  reconnectionDelay: 1000,

  timeout: 15000,
});

socket.on("connect", () => {
  console.log(
    "Socket.IO connected:",
    socket.id
  );
});

socket.on("connect_error", (error) => {
  console.error(
    "Socket.IO connection failed:",
    error.message
  );
});

socket.on("disconnect", (reason) => {
  console.log(
    "Socket.IO disconnected:",
    reason
  );
});

export function connectSocket() {
  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function disconnectSocket() {
  if (socket.connected) {
    socket.disconnect();
  }
}

export default socket;