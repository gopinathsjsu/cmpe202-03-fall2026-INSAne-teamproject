import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Link2Off } from "lucide-react";

import { checkResetLink, resetPassword } from "../services/passwordReset";
import { getCurrentUser, logoutUser } from "../services/auth";
import AuthPage from "../components/AuthPage";

const MIN_LENGTH = 8;

// ==========================================
// RESET PASSWORD
// Step 2: opened from the one-time link.
// ==========================================
export default function ResetPassword({ onLogout }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") || "";

  const [link, setLink] = useState({ status: token ? "checking" : "invalid" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Check the link before showing the form.
  useEffect(() => {
    if (!token) return undefined;
    let active = true;

    checkResetLink(token)
      .then((data) => active && setLink({ status: "valid", email: data.email }))
      .catch((err) => active && setLink({ status: "invalid", message: err.message }));

    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }

    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }

    setError("");
    setSaving(true);

    try {
      await resetPassword(token, password);

      // Old sessions stop working after a reset, so sign
      // out here too and send the user to log in.
      if (getCurrentUser()) {
        logoutUser();
        onLogout?.();
      }

      navigate("/login", {
        replace: true,
        state: { notice: "Your password has been changed. Log in with your new password." },
      });
    } catch (err) {
      if (/invalid or has expired/i.test(err.message)) {
        setLink({ status: "invalid", message: err.message });
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (link.status === "checking") {
    return (
      <AuthPage>
        <div className="auth-card">
          <p className="auth-checking" role="status">Checking your reset link…</p>
        </div>
      </AuthPage>
    );
  }

  if (link.status === "invalid") {
    return (
      <AuthPage>
        <div className="auth-card">
          <div className="auth-header">
            <span className="auth-icon is-warning" aria-hidden="true">
              <Link2Off size={26} />
            </span>
            <h1>Link expired</h1>
            <p role="alert">
              {link.message ||
                "This reset link is invalid or has expired. Request a new one."}
            </p>
          </div>

          <p className="auth-note">
            Reset links work once, for 1 hour. Requesting a new link
            cancels any older ones.
          </p>

          <Link to="/forgot-password" className="primary-btn auth-link-btn">
            Request a new link
          </Link>

          <div className="auth-footer">
            <Link to="/login">Back to log in</Link>
          </div>
        </div>
      </AuthPage>
    );
  }

  const longEnough = password.length >= MIN_LENGTH;
  const matches = confirm.length > 0 && password === confirm;

  return (
    <AuthPage>
      <div className="auth-card">
        <div className="auth-header">
          <h1>Choose a new password</h1>
          <p>
            For <strong>{link.email}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {/* Lets password managers save the new password
              under the right account. */}
          <input
            type="text"
            name="username"
            autoComplete="username"
            value={link.email}
            readOnly
            hidden
          />

          <label htmlFor="new-password">New password</label>
          <div className="password-field">
            <input
              id="new-password"
              name="new-password"
              type={show ? "text" : "password"}
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={saving}
              autoFocus
              aria-describedby="password-rules"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShow((value) => !value)}
              aria-label={show ? "Hide passwords" : "Show passwords"}
              aria-pressed={show}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            name="confirm-password"
            type={show ? "text" : "password"}
            placeholder="Type it again"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            disabled={saving}
          />

          <ul id="password-rules" className="password-rules">
            <li className={longEnough ? "is-met" : ""}>At least 8 characters</li>
            <li className={matches ? "is-met" : ""}>Both passwords match</li>
          </ul>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving..." : "Change password"}
          </button>
        </form>

        <p className="auth-note">
          You'll be signed out on every device and asked to log in again.
        </p>
      </div>
    </AuthPage>
  );
}
