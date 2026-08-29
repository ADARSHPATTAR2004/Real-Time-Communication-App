import { useEffect, useRef, useState } from "react";
import {
  Pencil,
  Trash2,
  X,
} from "lucide-react";

import socket from "../services/socket";

function Whiteboard({
  roomId,
  onClose,
}) {
  const canvasReference = useRef(null);

  const isDrawingReference = useRef(false);

  const previousPointReference = useRef({
    x: 0,
    y: 0,
  });

  const [color, setColor] = useState("#17233d");

  const [lineWidth, setLineWidth] = useState(4);

  function getCanvasPoint(event) {
    const canvas = canvasReference.current;

    const rectangle = canvas.getBoundingClientRect();

    return {
      x:
        (event.clientX - rectangle.left) *
        (canvas.width / rectangle.width),

      y:
        (event.clientY - rectangle.top) *
        (canvas.height / rectangle.height),
    };
  }

  function drawLine(drawingData) {
    const canvas = canvasReference.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");

    context.beginPath();

    context.moveTo(
      drawingData.previousX,
      drawingData.previousY
    );

    context.lineTo(
      drawingData.currentX,
      drawingData.currentY
    );

    context.strokeStyle =
      drawingData.color || "#17233d";

    context.lineWidth =
      drawingData.lineWidth || 4;

    context.lineCap = "round";
    context.lineJoin = "round";

    context.stroke();
    context.closePath();
  }

  function startDrawing(event) {
    event.currentTarget.setPointerCapture(
      event.pointerId
    );

    isDrawingReference.current = true;

    previousPointReference.current =
      getCanvasPoint(event);
  }

  function continueDrawing(event) {
    if (!isDrawingReference.current) {
      return;
    }

    const currentPoint = getCanvasPoint(event);

    const drawingData = {
      previousX:
        previousPointReference.current.x,

      previousY:
        previousPointReference.current.y,

      currentX: currentPoint.x,

      currentY: currentPoint.y,

      color,

      lineWidth,
    };

    drawLine(drawingData);

    socket.emit("whiteboard-draw", {
      roomId,
      drawingData,
    });

    previousPointReference.current =
      currentPoint;
  }

  function stopDrawing(event) {
    isDrawingReference.current = false;

    if (
      event.currentTarget.hasPointerCapture(
        event.pointerId
      )
    ) {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    }
  }

  function clearCanvas() {
    const canvas = canvasReference.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );
  }

  function handleClearWhiteboard() {
    clearCanvas();

    socket.emit("whiteboard-clear", {
      roomId,
    });
  }

  useEffect(() => {
    function receiveDrawing(drawingData) {
      drawLine(drawingData);
    }

    function receiveClear() {
      clearCanvas();
    }

    socket.on(
      "whiteboard-draw",
      receiveDrawing
    );

    socket.on(
      "whiteboard-clear",
      receiveClear
    );

    return () => {
      socket.off(
        "whiteboard-draw",
        receiveDrawing
      );

      socket.off(
        "whiteboard-clear",
        receiveClear
      );
    };
  }, []);

  return (
    <div className="whiteboard-overlay">
      <section className="whiteboard-container">
        <header className="whiteboard-header">
          <div className="whiteboard-title">
            <Pencil size={21} />

            <div>
              <h2>Meeting whiteboard</h2>

              <p>
                Draw and write with meeting participants.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="whiteboard-close"
            onClick={onClose}
            title="Close whiteboard"
          >
            <X size={22} />
          </button>
        </header>

        <div className="whiteboard-toolbar">
          <div className="whiteboard-tool">
            <label htmlFor="drawingColor">
              Pen colour
            </label>

            <input
              id="drawingColor"
              type="color"
              value={color}
              onChange={(event) =>
                setColor(event.target.value)
              }
            />
          </div>

          <div className="whiteboard-tool line-size-tool">
            <label htmlFor="lineWidth">
              Pen size
            </label>

            <input
              id="lineWidth"
              type="range"
              min="2"
              max="12"
              value={lineWidth}
              onChange={(event) =>
                setLineWidth(
                  Number(event.target.value)
                )
              }
            />
          </div>

          <button
            type="button"
            className="clear-whiteboard-button"
            onClick={handleClearWhiteboard}
          >
            <Trash2 size={17} />
            Clear board
          </button>
        </div>

        <div className="whiteboard-canvas-wrapper">
          <canvas
            ref={canvasReference}
            className="whiteboard-canvas"
            width="1200"
            height="700"
            onPointerDown={startDrawing}
            onPointerMove={continueDrawing}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onPointerLeave={(event) => {
              if (isDrawingReference.current) {
                stopDrawing(event);
              }
            }}
          />
        </div>
      </section>
    </div>
  );
}

export default Whiteboard;
