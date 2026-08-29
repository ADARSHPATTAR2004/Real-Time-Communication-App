const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const { Server } = require("socket.io");

dotenv.config();

const authRoutes = require("./routes/authRoutes");
const fileRoutes = require("./routes/fileRoutes");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

/* =========================================================
   CORS CONFIGURATION
========================================================= */

function isAllowedOrigin(origin) {
  // Allow requests without an Origin header,
  // such as Postman and backend requests.
  if (!origin) {
    return true;
  }

  const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    process.env.CLIENT_URL,
  ].filter(Boolean);

  if (allowedOrigins.includes(origin)) {
    return true;
  }

  // Allow private Wi-Fi network addresses.
  const privateNetworkPattern =
    /^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):5173$/;

  return privateNetworkPattern.test(origin);
}

const corsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      console.log(
        `Blocked CORS origin: ${origin}`
      );

      callback(
        new Error(
          "This frontend address is not allowed."
        )
      );
    }
  },

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],

  credentials: true,
};

/* =========================================================
   EXPRESS MIDDLEWARE
========================================================= */

app.use(cors(corsOptions));

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

/* =========================================================
   API ROUTES
========================================================= */

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message:
      "Real-Time Communication App API is running.",
  });
});

app.use("/api/auth", authRoutes);

app.use("/api/files", fileRoutes);

/* =========================================================
   SOCKET.IO
========================================================= */

const io = new Server(server, {
  cors: corsOptions,

  transports: [
    "websocket",
    "polling",
  ],
});

/* =========================================================
   ACTIVE MEETING ROOMS
========================================================= */

const meetingRooms = new Map();

function getRoomParticipants(roomId) {
  const room = meetingRooms.get(roomId);

  if (!room) {
    return [];
  }

  return Array.from(room.values());
}

/* =========================================================
   REMOVE PARTICIPANT
========================================================= */

function removeParticipant(socket) {
  const roomId = socket.data.roomId;

  if (!roomId) {
    return;
  }

  const room = meetingRooms.get(roomId);

  if (!room) {
    socket.data.roomId = null;
    return;
  }

  room.delete(socket.id);

  socket.to(roomId).emit(
    "participant-left",
    {
      socketId: socket.id,
    }
  );

  if (room.size === 0) {
    meetingRooms.delete(roomId);
  } else {
    io.to(roomId).emit(
      "room-participants",
      getRoomParticipants(roomId)
    );
  }

  socket.leave(roomId);

  socket.data.roomId = null;
  socket.data.user = null;
}

/* =========================================================
   SOCKET.IO EVENTS
========================================================= */

io.on("connection", (socket) => {
  console.log(
    `Socket connected: ${socket.id}`
  );

  /* ---------------------------------------------------------
     JOIN MEETING ROOM
  --------------------------------------------------------- */

  socket.on(
    "join-room",
    ({ roomId, user }) => {
      try {
        const cleanRoomId = String(
          roomId || ""
        )
          .trim()
          .toUpperCase();

        if (
          !cleanRoomId ||
          !user ||
          !user.name
        ) {
          socket.emit("meeting-error", {
            message:
              "Room ID and user details are required.",
          });

          return;
        }

        // Remove the socket from its previous room.
        if (
          socket.data.roomId &&
          socket.data.roomId !== cleanRoomId
        ) {
          removeParticipant(socket);
        }

        socket.join(cleanRoomId);

        if (
          !meetingRooms.has(cleanRoomId)
        ) {
          meetingRooms.set(
            cleanRoomId,
            new Map()
          );
        }

        const participant = {
          socketId: socket.id,

          userId:
            user.id ||
            user.userId ||
            socket.id,

          name:
            String(user.name).trim() ||
            "Participant",

          microphoneEnabled: true,

          cameraEnabled: true,

          screenSharing: false,
        };

        const room =
          meetingRooms.get(cleanRoomId);

        const existingParticipants =
          Array.from(room.values());

        room.set(
          socket.id,
          participant
        );

        socket.data.roomId =
          cleanRoomId;

        socket.data.user =
          participant;

        socket.emit(
          "existing-participants",
          existingParticipants
        );

        socket
          .to(cleanRoomId)
          .emit(
            "participant-joined",
            participant
          );

        io.to(cleanRoomId).emit(
          "room-participants",
          getRoomParticipants(
            cleanRoomId
          )
        );

        console.log(
          `${participant.name} joined room ${cleanRoomId}`
        );

        console.log(
          `Participants in ${cleanRoomId}:`,
          getRoomParticipants(
            cleanRoomId
          ).map(
            (currentParticipant) =>
              currentParticipant.name
          )
        );
      } catch (error) {
        console.error(
          "Join-room error:",
          error
        );

        socket.emit("meeting-error", {
          message:
            "Unable to join the meeting.",
        });
      }
    }
  );

  /* ---------------------------------------------------------
     WEBRTC OFFER
  --------------------------------------------------------- */

  socket.on(
    "webrtc-offer",
    ({ targetSocketId, offer }) => {
      if (
        !targetSocketId ||
        !offer
      ) {
        return;
      }

      io.to(targetSocketId).emit(
        "webrtc-offer",
        {
          senderSocketId:
            socket.id,

          offer,

          user:
            socket.data.user,
        }
      );
    }
  );

  /* ---------------------------------------------------------
     WEBRTC ANSWER
  --------------------------------------------------------- */

  socket.on(
    "webrtc-answer",
    ({ targetSocketId, answer }) => {
      if (
        !targetSocketId ||
        !answer
      ) {
        return;
      }

      io.to(targetSocketId).emit(
        "webrtc-answer",
        {
          senderSocketId:
            socket.id,

          answer,
        }
      );
    }
  );

  /* ---------------------------------------------------------
     WEBRTC ICE CANDIDATE
  --------------------------------------------------------- */

  socket.on(
    "webrtc-ice-candidate",
    ({
      targetSocketId,
      candidate,
    }) => {
      if (
        !targetSocketId ||
        !candidate
      ) {
        return;
      }

      io.to(targetSocketId).emit(
        "webrtc-ice-candidate",
        {
          senderSocketId:
            socket.id,

          candidate,
        }
      );
    }
  );

  /* ---------------------------------------------------------
     MEDIA STATUS
  --------------------------------------------------------- */

  socket.on(
    "media-status",
    ({
      roomId,
      microphone,
      camera,
    }) => {
      const cleanRoomId = String(
        roomId || socket.data.roomId || ""
      )
        .trim()
        .toUpperCase();

      if (!cleanRoomId) {
        return;
      }

      const room =
        meetingRooms.get(cleanRoomId);

      const participant =
        room?.get(socket.id);

      if (participant) {
        participant.microphoneEnabled =
          Boolean(microphone);

        participant.cameraEnabled =
          Boolean(camera);
      }

      socket
        .to(cleanRoomId)
        .emit(
          "participant-media-status",
          {
            socketId: socket.id,

            microphone:
              Boolean(microphone),

            camera:
              Boolean(camera),
          }
        );
    }
  );

  /* ---------------------------------------------------------
     SCREEN-SHARING STATUS
  --------------------------------------------------------- */

  socket.on(
    "screen-sharing-status",
    ({ roomId, sharing }) => {
      const cleanRoomId = String(
        roomId || socket.data.roomId || ""
      )
        .trim()
        .toUpperCase();

      if (!cleanRoomId) {
        return;
      }

      const room =
        meetingRooms.get(cleanRoomId);

      const participant =
        room?.get(socket.id);

      if (participant) {
        participant.screenSharing =
          Boolean(sharing);
      }

      socket
        .to(cleanRoomId)
        .emit(
          "participant-screen-sharing",
          {
            socketId: socket.id,

            sharing:
              Boolean(sharing),
          }
        );
    }
  );

  /* ---------------------------------------------------------
     FILE SHARING
  --------------------------------------------------------- */

  socket.on(
    "share-file",
    ({ roomId, file }) => {
      const cleanRoomId = String(
        roomId || socket.data.roomId || ""
      )
        .trim()
        .toUpperCase();

      if (
        !cleanRoomId ||
        !file
      ) {
        return;
      }

      socket
        .to(cleanRoomId)
        .emit(
          "file-shared",
          {
            file,

            sender:
              socket.data.user,

            sharedAt:
              new Date().toISOString(),
          }
        );
    }
  );

  /* ---------------------------------------------------------
     WHITEBOARD DRAWING
  --------------------------------------------------------- */

  socket.on(
    "whiteboard-draw",
    ({
      roomId,
      drawingData,
    }) => {
      const cleanRoomId = String(
        roomId || socket.data.roomId || ""
      )
        .trim()
        .toUpperCase();

      if (
        !cleanRoomId ||
        !drawingData
      ) {
        return;
      }

      socket
        .to(cleanRoomId)
        .emit(
          "whiteboard-draw",
          drawingData
        );
    }
  );

  /* ---------------------------------------------------------
     CLEAR WHITEBOARD
  --------------------------------------------------------- */

  socket.on(
    "whiteboard-clear",
    ({ roomId }) => {
      const cleanRoomId = String(
        roomId || socket.data.roomId || ""
      )
        .trim()
        .toUpperCase();

      if (!cleanRoomId) {
        return;
      }

      socket
        .to(cleanRoomId)
        .emit(
          "whiteboard-clear"
        );
    }
  );

  /* ---------------------------------------------------------
     LEAVE ROOM
  --------------------------------------------------------- */

  socket.on("leave-room", () => {
    removeParticipant(socket);
  });

  /* ---------------------------------------------------------
     DISCONNECT
  --------------------------------------------------------- */

  socket.on("disconnect", () => {
    removeParticipant(socket);

    console.log(
      `Socket disconnected: ${socket.id}`
    );
  });
});

/* =========================================================
   404 HANDLER
========================================================= */

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

/* =========================================================
   ERROR HANDLER
========================================================= */

app.use(
  (error, req, res, next) => {
    console.error(
      "Server error:",
      error
    );

    res.status(
      error.status || 500
    ).json({
      success: false,

      message:
        error.message ||
        "Internal server error.",
    });
  }
);

/* =========================================================
   START DATABASE AND SERVER
========================================================= */

async function startServer() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error(
        "MONGO_URI is missing from the .env file."
      );
    }

    if (!process.env.JWT_SECRET) {
      throw new Error(
        "JWT_SECRET is missing from the .env file."
      );
    }

    await mongoose.connect(
      process.env.MONGO_URI
    );

    console.log(
      "MongoDB connected successfully"
    );

    server.listen(
      PORT,
      "0.0.0.0",
      () => {
        console.log(
          `Server running on http://localhost:${PORT}`
        );

        console.log(
          `Network backend available on port ${PORT}`
        );
      }
    );
  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
}

startServer();