import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  Mail,
  ShieldCheck,
  Video,
} from "lucide-react";

import api from "../services/api";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [message, setMessage] = useState({
    type: "",
    text: "",
  });

  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((currentData) => ({
      ...currentData,
      [name]: value,
    }));

    setMessage({
      type: "",
      text: "",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const email = formData.email.trim().toLowerCase();
    const password = formData.password;

    if (!email || !password) {
      setMessage({
        type: "error",
        text: "Email and password are required.",
      });

      return;
    }

    try {
      setLoading(true);

      setMessage({
        type: "",
        text: "",
      });

      const response = await api.post("/auth/login", {
        email,
        password,
      });

      localStorage.setItem(
        "communication_token",
        response.data.token
      );

      localStorage.setItem(
        "communication_user",
        JSON.stringify(response.data.user)
      );

      setMessage({
        type: "success",
        text: "Login successful.",
      });

      navigate("/home");
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Unable to log in. Check whether the backend is running.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-information">
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Video size={24} />
          </div>

          <span>Clarity</span>
        </div>

        <div className="auth-introduction">
          <div className="security-label">
            <ShieldCheck size={17} />
            Secure by design
          </div>

          <h1>
            Meet. Share.
            <br />
            <span>Create together.</span>
          </h1>

          <p>
            A focused platform for secure real-time video
            communication and collaboration.
          </p>
        </div>

        <div className="encryption-information">
          <LockKeyhole size={28} />

          <div>
            <strong>Encrypted communication</strong>

            <p>
              Your video communication and shared files remain
              protected.
            </p>
          </div>
        </div>
      </section>

      <section className="auth-form-section">
        <form
          className="auth-form-card"
          onSubmit={handleSubmit}
        >
          <div className="form-logo">
            <Video size={30} />
          </div>

          <div className="form-heading">
            <h2>Welcome back</h2>

            <p>Sign in to start collaborating.</p>
          </div>

          {message.text && (
            <div
              className={`form-message ${message.type}`}
              role="alert"
            >
              {message.text}
            </div>
          )}

          <div className="input-group">
            <label htmlFor="email">
              Email address
            </label>

            <div className="input-wrapper">
              <Mail size={18} />

              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="password">
              Password
            </label>

            <div className="input-wrapper">
              <LockKeyhole size={18} />

              <input
                id="password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                minLength={6}
                required
              />
            </div>
          </div>

          <button
            className="primary-button"
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="auth-switch-text">
            Do not have an account?{" "}
            <Link to="/register">
              Create an account
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}

export default Login;