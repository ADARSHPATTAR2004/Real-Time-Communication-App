import { useEffect, useRef, useState } from "react";
import {
  Download,
  File,
  FileUp,
  LoaderCircle,
} from "lucide-react";

import api from "../services/api";
import socket from "../services/socket";

function FileSharing({ roomId, currentUser }) {
  const fileInputReference = useRef(null);

  const [sharedFiles, setSharedFiles] = useState([]);

  const [uploading, setUploading] = useState(false);

  const [downloadingFileId, setDownloadingFileId] =
    useState("");

  const [message, setMessage] = useState({
    type: "",
    text: "",
  });

  function formatFileSize(bytes) {
    if (!bytes || bytes === 0) {
      return "0 KB";
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function selectFile() {
    fileInputReference.current?.click();
  }

  async function handleFileSelection(event) {
    const selectedFile = event.target.files?.[0];

    event.target.value = "";

    if (!selectedFile) {
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setMessage({
        type: "error",
        text: "The maximum file size is 10 MB.",
      });

      return;
    }

    try {
      setUploading(true);

      setMessage({
        type: "",
        text: "",
      });

      const formData = new FormData();

      formData.append("file", selectedFile);

      const response = await api.post(
        "/files/upload",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const uploadedFile = {
        ...response.data.file,

        sharedBy:
          currentUser?.name || "Participant",

        sharedAt: new Date().toISOString(),
      };

      setSharedFiles((currentFiles) => [
        uploadedFile,
        ...currentFiles,
      ]);

      socket.emit("share-file", {
        roomId,
        file: uploadedFile,
      });

      setMessage({
        type: "success",
        text: "File encrypted and shared successfully.",
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Unable to upload the file.",
      });
    } finally {
      setUploading(false);
    }
  }

  async function downloadFile(file) {
    try {
      setDownloadingFileId(file.id);

      setMessage({
        type: "",
        text: "",
      });

      const response = await api.get(
        file.downloadUrl,
        {
          responseType: "blob",
        }
      );

      const fileBlob = new Blob(
        [response.data],
        {
          type:
            file.mimeType ||
            "application/octet-stream",
        }
      );

      const temporaryUrl =
        window.URL.createObjectURL(fileBlob);

      const downloadLink =
        document.createElement("a");

      downloadLink.href = temporaryUrl;

      downloadLink.download =
        file.originalName || "shared-file";

      document.body.appendChild(downloadLink);

      downloadLink.click();
      downloadLink.remove();

      window.URL.revokeObjectURL(temporaryUrl);
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Unable to download the file.",
      });
    } finally {
      setDownloadingFileId("");
    }
  }

  useEffect(() => {
    function receiveSharedFile(data) {
      if (!data?.file) {
        return;
      }

      const receivedFile = {
        ...data.file,

        sharedBy:
          data.sender?.name ||
          data.file.sharedBy ||
          "Participant",

        sharedAt:
          data.sharedAt ||
          new Date().toISOString(),
      };

      setSharedFiles((currentFiles) => {
        const alreadyExists = currentFiles.some(
          (currentFile) =>
            currentFile.id === receivedFile.id
        );

        if (alreadyExists) {
          return currentFiles;
        }

        return [
          receivedFile,
          ...currentFiles,
        ];
      });
    }

    socket.on(
      "file-shared",
      receiveSharedFile
    );

    return () => {
      socket.off(
        "file-shared",
        receiveSharedFile
      );
    };
  }, []);

  return (
    <section className="file-sharing">
      <div className="file-sharing-heading">
        <h3>Shared files</h3>

        <span>{sharedFiles.length}</span>
      </div>

      <input
        ref={fileInputReference}
        type="file"
        className="hidden-file-input"
        onChange={handleFileSelection}
      />

      <button
        type="button"
        className="file-upload-area"
        onClick={selectFile}
        disabled={uploading}
      >
        {uploading ? (
          <LoaderCircle
            className="spinning-icon"
            size={27}
          />
        ) : (
          <FileUp size={27} />
        )}

        <strong>
          {uploading
            ? "Encrypting and uploading..."
            : "Share a file"}
        </strong>

        <span>
          Select a file from your device
        </span>

        <small>Maximum file size: 10 MB</small>
      </button>

      {message.text && (
        <div
          className={`file-message ${message.type}`}
        >
          {message.text}
        </div>
      )}

      <div className="shared-file-list">
        {sharedFiles.length === 0 ? (
          <div className="empty-file-list">
            <File size={30} />

            <p>No files have been shared.</p>
          </div>
        ) : (
          sharedFiles.map((file) => (
            <article
              className="shared-file"
              key={file.id}
            >
              <div className="shared-file-icon">
                <File size={20} />
              </div>

              <div className="shared-file-information">
                <strong title={file.originalName}>
                  {file.originalName}
                </strong>

                <span>
                  {formatFileSize(file.size)}
                </span>

                <small>
                  Shared by {file.sharedBy}
                </small>
              </div>

              <button
                type="button"
                className="download-file-button"
                onClick={() => downloadFile(file)}
                disabled={
                  downloadingFileId === file.id
                }
                title="Download file"
              >
                {downloadingFileId === file.id ? (
                  <LoaderCircle
                    className="spinning-icon"
                    size={18}
                  />
                ) : (
                  <Download size={18} />
                )}
              </button>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export default FileSharing;