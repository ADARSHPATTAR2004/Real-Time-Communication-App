import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Camera,
  CameraOff,
  Files,
  LockKeyhole,
  Mic,
  MicOff,
  MonitorUp,
  Pencil,
  PhoneOff,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";

import socket, {
  connectSocket,
} from "../services/socket";

import VideoParticipant from "../components/VideoParticipant";
import FileSharing from "../components/FileSharing";
import Whiteboard from "../components/Whiteboard";

const peerConfiguration = {
  iceServers: [
    {
      urls: "stun:stun.l.google.com:19302",
    },
    {
      urls: "stun:stun1.l.google.com:19302",
    },
  ],
};

function Meeting() {
  const navigate = useNavigate();

  const { roomId } = useParams();

  const storedUser = localStorage.getItem(
    "communication_user"
  );

  const currentUser = storedUser
    ? JSON.parse(storedUser)
    : null;

  const localStreamReference = useRef(null);

  const screenStreamReference = useRef(null);

  const peerConnectionsReference = useRef({});

  const participantsReference = useRef({});

  const [localStream, setLocalStream] = useState(null);

  const [remoteStreams, setRemoteStreams] = useState({});

  const [participants, setParticipants] = useState({});

  const [microphoneEnabled, setMicrophoneEnabled] =
    useState(true);

  const [cameraEnabled, setCameraEnabled] =
    useState(true);

  const [screenSharing, setScreenSharing] =
    useState(false);

  const [activePanel, setActivePanel] =
    useState("people");

  const [whiteboardOpen, setWhiteboardOpen] =
    useState(false);

  const [meetingError, setMeetingError] =
    useState("");

  function updateParticipants(updatedParticipants) {
    participantsReference.current =
      updatedParticipants;

    setParticipants(updatedParticipants);
  }

  function createPeerConnection(targetSocketId) {
    const existingConnection =
      peerConnectionsReference.current[
        targetSocketId
      ];

    if (existingConnection) {
      return existingConnection;
    }

    const peerConnection =
      new RTCPeerConnection(peerConfiguration);

    peerConnectionsReference.current[
      targetSocketId
    ] = peerConnection;

    const stream =
      localStreamReference.current;

    if (stream) {
      stream.getTracks().forEach((track) => {
        peerConnection.addTrack(track, stream);
      });
    }

    peerConnection.onicecandidate = (event) => {
      if (!event.candidate) {
        return;
      }

      socket.emit("webrtc-ice-candidate", {
        targetSocketId,
        candidate: event.candidate,
      });
    };

    peerConnection.ontrack = (event) => {
      const remoteStream = event.streams[0];

      if (!remoteStream) {
        return;
      }

      setRemoteStreams((currentStreams) => ({
        ...currentStreams,
        [targetSocketId]: remoteStream,
      }));
    };

    peerConnection.onconnectionstatechange = () => {
      const connectionState =
        peerConnection.connectionState;

      if (
        connectionState === "failed" ||
        connectionState === "closed"
      ) {
        removePeerConnection(targetSocketId);
      }
    };

    return peerConnection;
  }

  async function createOffer(targetSocketId) {
    try {
      const peerConnection =
        createPeerConnection(targetSocketId);

      const offer =
        await peerConnection.createOffer();

      await peerConnection.setLocalDescription(
        offer
      );

      socket.emit("webrtc-offer", {
        targetSocketId,
        offer:
          peerConnection.localDescription,
      });
    } catch (error) {
      console.error(
        "Unable to create WebRTC offer:",
        error
      );
    }
  }

  function removePeerConnection(socketId) {
    const peerConnection =
      peerConnectionsReference.current[socketId];

    if (peerConnection) {
      peerConnection.onicecandidate = null;
      peerConnection.ontrack = null;

      peerConnection.close();

      delete peerConnectionsReference.current[
        socketId
      ];
    }

    setRemoteStreams((currentStreams) => {
      const updatedStreams = {
        ...currentStreams,
      };

      delete updatedStreams[socketId];

      return updatedStreams;
    });

    const updatedParticipants = {
      ...participantsReference.current,
    };

    delete updatedParticipants[socketId];

    updateParticipants(updatedParticipants);
  }

  async function startMeeting() {
    try {
      if (!navigator.mediaDevices) {
        throw new Error(
          "Camera and microphone access is unavailable."
        );
      }

      const mediaStream =
        await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

      localStreamReference.current =
        mediaStream;

      setLocalStream(mediaStream);

      connectSocket();

      socket.emit("join-room", {
        roomId,
        user: {
          id: currentUser?.id,
          name:
            currentUser?.name ||
            "Participant",
        },
      });
    } catch (error) {
      console.error(
        "Meeting startup error:",
        error
      );

      setMeetingError(
        "Allow camera and microphone access, then refresh the page."
      );
    }
  }

  function toggleMicrophone() {
    const newStatus = !microphoneEnabled;

    localStreamReference.current
      ?.getAudioTracks()
      .forEach((track) => {
        track.enabled = newStatus;
      });

    setMicrophoneEnabled(newStatus);

    socket.emit("media-status", {
      roomId,
      microphone: newStatus,
      camera: cameraEnabled,
    });
  }

  function toggleCamera() {
    const newStatus = !cameraEnabled;

    localStreamReference.current
      ?.getVideoTracks()
      .forEach((track) => {
        track.enabled = newStatus;
      });

    setCameraEnabled(newStatus);

    socket.emit("media-status", {
      roomId,
      microphone: microphoneEnabled,
      camera: newStatus,
    });
  }

  async function startScreenSharing() {
    try {
      const screenStream =
        await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });

      const screenTrack =
        screenStream.getVideoTracks()[0];

      screenStreamReference.current =
        screenStream;

      Object.values(
        peerConnectionsReference.current
      ).forEach((peerConnection) => {
        const videoSender =
          peerConnection
            .getSenders()
            .find(
              (sender) =>
                sender.track?.kind === "video"
            );

        if (videoSender) {
          videoSender.replaceTrack(screenTrack);
        }
      });

      setScreenSharing(true);

      socket.emit("screen-sharing-status", {
        roomId,
        sharing: true,
      });

      screenTrack.onended = () => {
        stopScreenSharing();
      };
    } catch (error) {
      console.error(
        "Screen sharing was cancelled:",
        error
      );
    }
  }

  function stopScreenSharing() {
    const cameraTrack =
      localStreamReference.current
        ?.getVideoTracks()[0];

    if (cameraTrack) {
      Object.values(
        peerConnectionsReference.current
      ).forEach((peerConnection) => {
        const videoSender =
          peerConnection
            .getSenders()
            .find(
              (sender) =>
                sender.track?.kind === "video"
            );

        if (videoSender) {
          videoSender.replaceTrack(cameraTrack);
        }
      });
    }

    screenStreamReference.current
      ?.getTracks()
      .forEach((track) => {
        track.stop();
      });

    screenStreamReference.current = null;

    setScreenSharing(false);

    socket.emit("screen-sharing-status", {
      roomId,
      sharing: false,
    });
  }

  function toggleScreenSharing() {
    if (screenSharing) {
      stopScreenSharing();
    } else {
      startScreenSharing();
    }
  }

  function leaveMeeting() {
    socket.emit("leave-room");

    Object.values(
      peerConnectionsReference.current
    ).forEach((peerConnection) => {
      peerConnection.close();
    });

    peerConnectionsReference.current = {};

    localStreamReference.current
      ?.getTracks()
      .forEach((track) => {
        track.stop();
      });

    screenStreamReference.current
      ?.getTracks()
      .forEach((track) => {
        track.stop();
      });

    navigate("/home");
  }

  useEffect(() => {
    if (!currentUser || !roomId) {
      navigate("/login");

      return;
    }

    async function handleParticipantJoined(
      participant
    ) {
      const updatedParticipants = {
        ...participantsReference.current,

        [participant.socketId]: {
          ...participant,
          microphoneEnabled: true,
          cameraEnabled: true,
          screenSharing: false,
        },
      };

      updateParticipants(updatedParticipants);

      await createOffer(
        participant.socketId
      );
    }

    function handleExistingParticipants(
      existingParticipants
    ) {
      const updatedParticipants = {
        ...participantsReference.current,
      };

      existingParticipants.forEach(
        (participant) => {
          updatedParticipants[
            participant.socketId
          ] = {
            ...participant,
            microphoneEnabled: true,
            cameraEnabled: true,
            screenSharing: false,
          };
        }
      );

      updateParticipants(updatedParticipants);
    }

    async function handleOffer({
      senderSocketId,
      offer,
      user,
    }) {
      try {
        const updatedParticipants = {
          ...participantsReference.current,

          [senderSocketId]: {
            socketId: senderSocketId,
            userId: user?.userId,
            name:
              user?.name ||
              "Participant",
            microphoneEnabled: true,
            cameraEnabled: true,
            screenSharing: false,
          },
        };

        updateParticipants(updatedParticipants);

        const peerConnection =
          createPeerConnection(senderSocketId);

        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(offer)
        );

        const answer =
          await peerConnection.createAnswer();

        await peerConnection.setLocalDescription(
          answer
        );

        socket.emit("webrtc-answer", {
          targetSocketId: senderSocketId,
          answer:
            peerConnection.localDescription,
        });
      } catch (error) {
        console.error(
          "Unable to answer WebRTC offer:",
          error
        );
      }
    }

    async function handleAnswer({
      senderSocketId,
      answer,
    }) {
      try {
        const peerConnection =
          peerConnectionsReference.current[
            senderSocketId
          ];

        if (!peerConnection) {
          return;
        }

        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(answer)
        );
      } catch (error) {
        console.error(
          "Unable to process WebRTC answer:",
          error
        );
      }
    }

    async function handleIceCandidate({
      senderSocketId,
      candidate,
    }) {
      try {
        const peerConnection =
          peerConnectionsReference.current[
            senderSocketId
          ];

        if (!peerConnection || !candidate) {
          return;
        }

        await peerConnection.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      } catch (error) {
        console.error(
          "Unable to add ICE candidate:",
          error
        );
      }
    }

    function handleParticipantLeft({
      socketId,
    }) {
      removePeerConnection(socketId);
    }

    function handleMediaStatus({
      socketId,
      microphone,
      camera,
    }) {
      const participant =
        participantsReference.current[
          socketId
        ];

      if (!participant) {
        return;
      }

      updateParticipants({
        ...participantsReference.current,

        [socketId]: {
          ...participant,
          microphoneEnabled: microphone,
          cameraEnabled: camera,
        },
      });
    }

    function handleScreenSharingStatus({
      socketId,
      sharing,
    }) {
      const participant =
        participantsReference.current[
          socketId
        ];

      if (!participant) {
        return;
      }

      updateParticipants({
        ...participantsReference.current,

        [socketId]: {
          ...participant,
          screenSharing: sharing,
        },
      });
    }

    function handleMeetingError(error) {
      setMeetingError(
        error?.message ||
          "Unable to join this meeting."
      );
    }

    socket.on(
      "existing-participants",
      handleExistingParticipants
    );

    socket.on(
      "participant-joined",
      handleParticipantJoined
    );

    socket.on(
      "webrtc-offer",
      handleOffer
    );

    socket.on(
      "webrtc-answer",
      handleAnswer
    );

    socket.on(
      "webrtc-ice-candidate",
      handleIceCandidate
    );

    socket.on(
      "participant-left",
      handleParticipantLeft
    );

    socket.on(
      "participant-media-status",
      handleMediaStatus
    );

    socket.on(
      "participant-screen-sharing",
      handleScreenSharingStatus
    );

    socket.on(
      "meeting-error",
      handleMeetingError
    );

    startMeeting();

    return () => {
      socket.emit("leave-room");

      socket.off(
        "existing-participants",
        handleExistingParticipants
      );

      socket.off(
        "participant-joined",
        handleParticipantJoined
      );

      socket.off(
        "webrtc-offer",
        handleOffer
      );

      socket.off(
        "webrtc-answer",
        handleAnswer
      );

      socket.off(
        "webrtc-ice-candidate",
        handleIceCandidate
      );

      socket.off(
        "participant-left",
        handleParticipantLeft
      );

      socket.off(
        "participant-media-status",
        handleMediaStatus
      );

      socket.off(
        "participant-screen-sharing",
        handleScreenSharingStatus
      );

      socket.off(
        "meeting-error",
        handleMeetingError
      );

      Object.values(
        peerConnectionsReference.current
      ).forEach((peerConnection) => {
        peerConnection.close();
      });

      peerConnectionsReference.current = {};

      localStreamReference.current
        ?.getTracks()
        .forEach((track) => {
          track.stop();
        });

      screenStreamReference.current
        ?.getTracks()
        .forEach((track) => {
          track.stop();
        });
    };
  }, [roomId]);

  const remoteParticipantEntries =
    Object.entries(participants);

  const localDisplayStream =
    screenSharing
      ? screenStreamReference.current
      : localStream;

  return (
    <main className="meeting-page">
      <header className="meeting-header">
        <div className="meeting-brand">
          <div className="meeting-brand-icon">
            <Video size={21} />
          </div>

          <span>Clarity</span>
        </div>

        <div className="meeting-room-information">
          <small>MEETING CODE</small>

          <strong>{roomId}</strong>
        </div>

        <div className="encrypted-badge">
          <LockKeyhole size={15} />
          Encrypted
        </div>
      </header>

      {meetingError && (
        <div className="meeting-error">
          {meetingError}
        </div>
      )}

      <section className="meeting-content">
        <div className="video-section">
          <div
            className={`video-grid participant-count-${
              remoteParticipantEntries.length + 1
            }`}
          >
            <VideoParticipant
              stream={localDisplayStream}
              name={currentUser?.name}
              isLocal
              microphoneEnabled={
                microphoneEnabled
              }
              cameraEnabled={
                screenSharing || cameraEnabled
              }
              screenSharing={screenSharing}
            />

            {remoteParticipantEntries.map(
              ([socketId, participant]) => (
                <VideoParticipant
                  key={socketId}
                  stream={
                    remoteStreams[socketId]
                  }
                  name={participant.name}
                  microphoneEnabled={
                    participant.microphoneEnabled
                  }
                  cameraEnabled={
                    participant.cameraEnabled
                  }
                  screenSharing={
                    participant.screenSharing
                  }
                />
              )
            )}
          </div>
        </div>

        <aside className="meeting-sidebar">
          <div className="sidebar-tabs">
            <button
              type="button"
              className={
                activePanel === "people"
                  ? "active"
                  : ""
              }
              onClick={() =>
                setActivePanel("people")
              }
            >
              <Users size={17} />
              People
            </button>

            <button
              type="button"
              className={
                activePanel === "files"
                  ? "active"
                  : ""
              }
              onClick={() =>
                setActivePanel("files")
              }
            >
              <Files size={17} />
              Files
            </button>
          </div>

          {activePanel === "people" ? (
            <section className="participant-panel">
              <div className="panel-heading">
                <h3>In this meeting</h3>

                <span>
                  {
                    remoteParticipantEntries.length +
                    1
                  }
                </span>
              </div>

              <article className="participant-list-item">
                <div className="participant-list-avatar">
                  {currentUser?.name
                    ?.charAt(0)
                    .toUpperCase() || "Y"}
                </div>

                <div>
                  <strong>
                    {currentUser?.name || "You"}
                  </strong>

                  <small>You</small>
                </div>

                <div className="participant-list-status">
                  {microphoneEnabled ? (
                    <Mic size={16} />
                  ) : (
                    <MicOff size={16} />
                  )}

                  {cameraEnabled ? (
                    <Camera size={16} />
                  ) : (
                    <CameraOff size={16} />
                  )}
                </div>
              </article>

              {remoteParticipantEntries.map(
                ([socketId, participant]) => (
                  <article
                    className="participant-list-item"
                    key={socketId}
                  >
                    <div className="participant-list-avatar">
                      {participant.name
                        ?.charAt(0)
                        .toUpperCase() || "P"}
                    </div>

                    <div>
                      <strong>
                        {participant.name ||
                          "Participant"}
                      </strong>

                      <small>Participant</small>
                    </div>

                    <div className="participant-list-status">
                      {participant.microphoneEnabled ? (
                        <Mic size={16} />
                      ) : (
                        <MicOff size={16} />
                      )}

                      {participant.cameraEnabled ? (
                        <Camera size={16} />
                      ) : (
                        <CameraOff size={16} />
                      )}
                    </div>
                  </article>
                )
              )}
            </section>
          ) : (
            <FileSharing
              roomId={roomId}
              currentUser={currentUser}
            />
          )}
        </aside>
      </section>

      <footer className="meeting-controls">
        <div className="meeting-security-note">
          <ShieldCheck size={18} />

          <span>Secure call</span>
        </div>

        <div className="control-buttons">
          <button
            type="button"
            className={`meeting-control-button ${
              microphoneEnabled
                ? ""
                : "disabled"
            }`}
            onClick={toggleMicrophone}
          >
            <span>
              {microphoneEnabled ? (
                <Mic size={20} />
              ) : (
                <MicOff size={20} />
              )}
            </span>

            <small>
              {microphoneEnabled
                ? "Mute"
                : "Unmute"}
            </small>
          </button>

          <button
            type="button"
            className={`meeting-control-button ${
              cameraEnabled
                ? ""
                : "disabled"
            }`}
            onClick={toggleCamera}
          >
            <span>
              {cameraEnabled ? (
                <Camera size={20} />
              ) : (
                <CameraOff size={20} />
              )}
            </span>

            <small>
              {cameraEnabled
                ? "Stop camera"
                : "Start camera"}
            </small>
          </button>

          <button
            type="button"
            className={`meeting-control-button ${
              screenSharing
                ? "selected"
                : ""
            }`}
            onClick={toggleScreenSharing}
          >
            <span>
              <MonitorUp size={20} />
            </span>

            <small>
              {screenSharing
                ? "Stop sharing"
                : "Share screen"}
            </small>
          </button>

          <button
            type="button"
            className="meeting-control-button"
            onClick={() =>
              setWhiteboardOpen(true)
            }
          >
            <span>
              <Pencil size={20} />
            </span>

            <small>Whiteboard</small>
          </button>

          <button
            type="button"
            className="leave-meeting-button"
            onClick={leaveMeeting}
          >
            <PhoneOff size={20} />
            Leave
          </button>
        </div>

        <div className="participant-total">
          <Users size={18} />

          <span>
            {remoteParticipantEntries.length + 1}
          </span>
        </div>
      </footer>

      {whiteboardOpen && (
        <Whiteboard
          roomId={roomId}
          onClose={() =>
            setWhiteboardOpen(false)
          }
        />
      )}
    </main>
  );
}

export default Meeting;