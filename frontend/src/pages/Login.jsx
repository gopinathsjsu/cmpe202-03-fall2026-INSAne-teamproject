import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginUser } from "../services/auth";
import { afterLoginPath } from "../utils/account";
import GoogleSignIn from "../components/GoogleSignIn";
import AuthPage from "../components/AuthPage";

export default function Login({ onLogin }) {
  const navigate = useNavigate();

  // Shown after a password reset.
  const notice = useLocation().state?.notice || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [roleStep, setRoleStep] = useState(false);

  function finishLogin(user) {
    onLogin?.(user);
    navigate(afterLoginPath(user), { replace: true });
  }

  // ==========================================
  // HANDLE LOGIN
  // ==========================================
  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    // Read what is actually in the fields. Browser autofill can
    // show values without updating React state, which left the
    // state empty and made the button appear to do nothing.
    const fields = new FormData(event.currentTarget);
    const emailValue = String(fields.get("email") || email).trim();
    const passwordValue = String(fields.get("password") || password);

    if (!emailValue || !passwordValue) {
      setError("Enter your email and password.");
      return;
    }

    setEmail(emailValue);
    setPassword(passwordValue);
    setError("");
    setLoading(true);

    try {
      // Authenticate through Node.js backend
      const user = await loginUser(emailValue, passwordValue);

      // Update application authentication state
      if (onLogin) {
        onLogin(user);
      }

      // Admins go to the admin dashboard; everyone
      // else goes to the main page.
      navigate(afterLoginPath(user), { replace: true });

    } catch (err) {
      console.error("Login error:", err);

      setError(
        err.message || "Login failed. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage>
      <div className="auth-card">

        {!roleStep && (
        <div className="auth-header">
          <h1>Welcome back</h1>
          <p>Log in to your Insane Stays account</p>
        </div>
        )}

        {notice && !error && (
          <p className="success-message" role="status">
            {notice}
          </p>
        )}

        <GoogleSignIn onSignedIn={finishLogin} onRoleStep={setRoleStep} />

        {!roleStep && (
        <>
        {/* noValidate: show our own message instead of the
            browser's silent required-field check. */}
        <form onSubmit={handleSubmit} noValidate>

          <label htmlFor="email">
            Email address
          </label>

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
          />

          <div className="auth-label-row">
            <label htmlFor="password">
              Password
            </label>
            <Link to="/forgot-password" className="auth-forgot-link">
              Forgot password?
            </Link>
          </div>

          <input
            id="password"
            name="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            disabled={loading}
            required
          />

          {error && (
            <p
              className="error-message"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="primary-btn"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Log in"}
          </button>

        </form>

        <div className="auth-footer">
          Don't have an account?{" "}
          <Link to="/register">
            Sign up
          </Link>
        </div>
        </>
        )}

      </div>
    </AuthPage>
  );
}
