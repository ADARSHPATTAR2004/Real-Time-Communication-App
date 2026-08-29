import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileUp,
  LockKeyhole,
  LogOut,
  MonitorUp,
  Pencil,
  ShieldCheck,
  Video,
} from "lucide-react";

function Home() {
  const navigate = useNavigate();

  const storedUser = localStorage.getItem(
    "communication_user"
  );

  const user = storedUser
    ? JSON.parse(storedUser)
    : null;

  const [roomId, setRoomId] = useState("");

  const [message, setMessage] = useState("");

  function createRoomId() {
    return crypto.randomUUID().split("-")[0].toUpperCase();
  }

  function handleCreateMeeting() {
    const newRoomId = createRoomId();

    navigate(`/meeting/${newRoomId}`);
  }

  function handleJoinMeeting(event) {
    event.preventDefault();

    const cleanRoomId = roomId
      .trim()
      .replace(/\s+/g, "-")
      .toUpperCase();

    if (!cleanRoomId) {
      setMessage("Enter a meeting code.");

      return;
    }

    navigate(`/meeting/${cleanRoomId}`);
  }

  function handleLogout() {
    localStorage.removeItem("communication_token");
    localStorage.removeItem("communication_user");

    navigate("/login");
  }

  return (
    <main className="home-page">
      <header className="home-header">
        <div className="home-brand">
          <div className="home-brand-icon">
            <Video size={23} />
          </div>

          <span>Clarity</span>
        </div>

        <div className="home-user">
          <div className="user-avatar">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </div>

          <span>{user?.name || "User"}</span>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <section className="home-main">
        <div className="home-introduction">
          <div className="security-label">
            <ShieldCheck size={17} />
            Encrypted communication
          </div>

          <h1>
            Connect clearly.
            <br />
            <span>Work together.</span>
          </h1>

          <p>
            Secure real-time video communication with the
            collaboration tools your meeting needs.
          </p>
        </div>

        <div className="meeting-card">
          <div className="meeting-card-icon">
            <Video size={34} />
          </div>

          <h2>Start a meeting</h2>

          <p>
            Create a new room or join using a meeting code.
          </p>

          {message && (
            <div className="form-message error">
              {message}
            </div>
          )}

          <button
            type="button"
            className="primary-button"
            onClick={handleCreateMeeting}
          >
            Create new meeting
          </button>

          <div className="meeting-divider">
            <span>or join a meeting</span>
          </div>

          <form
            className="join-room-form"
            onSubmit={handleJoinMeeting}
          >
            <input
              type="text"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                setMessage("");
              }}
              placeholder="Enter meeting code"
              aria-label="Meeting code"
            />

            <button type="submit">
              Join
            </button>
          </form>

          <div className="meeting-security">
            <LockKeyhole size={14} />

            <span>
              Your meeting uses encrypted communication
            </span>
          </div>
        </div>
      </section>

      <section className="home-features">
        <article className="home-feature">
          <div className="home-feature-icon">
            <Video size={23} />
          </div>

          <div>
            <h3>Video calling</h3>
            <p>Communicate with multiple participants.</p>
          </div>
        </article>

        <article className="home-feature">
          <div className="home-feature-icon">
            <MonitorUp size={23} />
          </div>

          <div>
            <h3>Screen sharing</h3>
            <p>Present your screen during a meeting.</p>
          </div>
        </article>

        <article className="home-feature">
          <div className="home-feature-icon">
            <FileUp size={23} />
          </div>

          <div>
            <h3>File sharing</h3>
            <p>Securely share files with participants.</p>
          </div>
        </article>

        <article className="home-feature">
          <div className="home-feature-icon">
            <Pencil size={23} />
          </div>

          <div>
            <h3>Whiteboard</h3>
            <p>Draw and write together in real time.</p>
          </div>
        </article>
      </section>
    </main>
  );
}

export default Home;