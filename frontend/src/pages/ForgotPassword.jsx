import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck, ShieldCheck } from "lucide-react";

import { requestPasswordReset } from "../services/passwordReset";
import AuthPage from "../components/AuthPage";

// ==========================================
// FORGOT PASSWORD
// Step 1: ask for the account email.
// ==========================================
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const value = String(
      new FormData(event.currentTarget).get("email") || email
    ).trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter the email address you signed up with.");
      return;
    }

    setEmail(value);
    setError("");
    setLoading(true);

    try {
      setResult(await requestPasswordReset(value));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    const emailed = result.delivery === "email";
    const Icon = emailed ? MailCheck : ShieldCheck;

    return (
      <AuthPage>
        <div className="auth-card">
          <div className="auth-header">
            <span className="auth-icon" aria-hidden="true">
              <Icon size={26} />
            </span>
            <h1>{emailed ? "Check your email" : "Request received"}</h1>
            <p role="status">{result.message}</p>
          </div>

          <ul className="auth-steps">
            {emailed ? (
              <>
                <li>Open the email from Insane Stays sent to <strong>{email}</strong>.</li>
                <li>Click <strong>Choose a new password</strong>. The link works for 1 hour.</li>
                <li>Don't see it? Check your spam folder, or try again in 15 minutes.</li>
              </>
            ) : (
              <>
                <li>An admin will check the request for <strong>{email}</strong>.</li>
                <li>They'll send you a one-time reset link. It works for 1 hour once it's created.</li>
                <li>No link yet? You can send the request again after 15 minutes.</li>
              </>
            )}
          </ul>

          <Link to="/login" className="primary-btn auth-link-btn">
            Back to log in
          </Link>

          <div className="auth-footer">
            Wrong email?{" "}
            <button
              type="button"
              className="auth-text-btn"
              onClick={() => setResult(null)}
            >
              Try again
            </button>
          </div>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <div className="auth-card">
        <div className="auth-header">
          <h1>Forgot your password?</h1>
          <p>
            Enter the email you use for Insane Stays and we'll help you
            reset it.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">Email address</label>

          <input
            id="email"
            name="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            disabled={loading}
            required
            autoFocus
          />

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? "Sending..." : "Reset password"}
          </button>
        </form>

        <div className="auth-footer">
          Remembered it? <Link to="/login">Back to log in</Link>
        </div>
      </div>
    </AuthPage>
  );
}
