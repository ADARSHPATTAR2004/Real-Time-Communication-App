import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  Mail,
  ShieldCheck,
  User,
  Video,
} from "lucide-react";

import api from "../services/api";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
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

    const name = formData.name.trim();
    const email = formData.email.trim().toLowerCase();
    const password = formData.password;
    const confirmPassword = formData.confirmPassword;

    if (!name || !email || !password || !confirmPassword) {
      setMessage({
        type: "error",
        text: "Complete all the fields.",
      });

      return;
    }

    if (name.length < 2) {
      setMessage({
        type: "error",
        text: "Name must contain at least 2 characters.",
      });

      return;
    }

    if (password.length < 6) {
      setMessage({
        type: "error",
        text: "Password must contain at least 6 characters.",
      });

      return;
    }

    if (password !== confirmPassword) {
      setMessage({
        type: "error",
        text: "The passwords do not match.",
      });

      return;
    }

    try {
      setLoading(true);

      setMessage({
        type: "",
        text: "",
      });

      const response = await api.post("/auth/register", {
        name,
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
        text: "Account created successfully.",
      });

      navigate("/home");
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Unable to create the account. Check whether the backend is running.",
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
            Create an account and begin secure real-time
            communication and collaboration.
          </p>
        </div>

        <div className="encryption-information">
          <LockKeyhole size={28} />

          <div>
            <strong>Protected user accounts</strong>

            <p>
              Passwords are securely hashed and access is protected
              using JWT authentication.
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
            <h2>Create your account</h2>

            <p>Register to begin secure meetings.</p>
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
            <label htmlFor="name">
              Full name
            </label>

            <div className="input-wrapper">
              <User size={18} />

              <input
                id="name"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                autoComplete="name"
                minLength={2}
                required
              />
            </div>
          </div>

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
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="confirmPassword">
              Confirm password
            </label>

            <div className="input-wrapper">
              <LockKeyhole size={18} />

              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Enter the password again"
                autoComplete="new-password"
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
            {loading ? "Creating account..." : "Create account"}
          </button>

          <p className="auth-switch-text">
            Already have an account?{" "}
            <Link to="/login">
              Sign in
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}

export default Register;