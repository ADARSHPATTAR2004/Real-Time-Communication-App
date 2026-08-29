import { useEffect, useRef } from "react";
import {
  CameraOff,
  Mic,
  MicOff,
} from "lucide-react";

function VideoParticipant({
  stream,
  name,
  isLocal = false,
  microphoneEnabled = true,
  cameraEnabled = true,
  screenSharing = false,
}) {
  const videoReference = useRef(null);

  useEffect(() => {
    const videoElement = videoReference.current;

    if (!videoElement) {
      return;
    }

    if (stream) {
      videoElement.srcObject = stream;

      videoElement
        .play()
        .catch((error) => {
          console.error(
            "Unable to play participant video:",
            error
          );
        });
    } else {
      videoElement.srcObject = null;
    }

    return () => {
      if (videoElement) {
        videoElement.srcObject = null;
      }
    };
  }, [stream]);

  const participantName =
    name?.trim() || "Participant";

  const participantInitial = participantName
    .charAt(0)
    .toUpperCase();

  return (
    <article
      className={`video-participant ${
        screenSharing ? "screen-sharing" : ""
      }`}
    >
      <video
        ref={videoReference}
        className={`participant-video ${
          isLocal && !screenSharing
            ? "local-video"
            : ""
        }`}
        autoPlay
        playsInline
        muted={isLocal}
      />

      {(!stream || !cameraEnabled) && (
        <div className="camera-disabled">
          <div className="participant-avatar-large">
            {participantInitial}
          </div>

          <div className="camera-disabled-text">
            <CameraOff size={17} />
            Camera is off
          </div>
        </div>
      )}

      {screenSharing && (
        <div className="screen-sharing-badge">
          Presenting screen
        </div>
      )}

      <div className="participant-information">
        <span className="participant-name">
          {isLocal
            ? `${participantName} (You)`
            : participantName}
        </span>

        <span
          className={`microphone-status ${
            microphoneEnabled ? "" : "muted"
          }`}
          title={
            microphoneEnabled
              ? "Microphone on"
              : "Microphone muted"
          }
        >
          {microphoneEnabled ? (
            <Mic size={15} />
          ) : (
            <MicOff size={15} />
          )}
        </span>
      </div>
    </article>
  );
}

export default VideoParticipant;