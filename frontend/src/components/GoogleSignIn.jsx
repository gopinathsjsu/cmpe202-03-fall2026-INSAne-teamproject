import { useEffect, useRef, useState } from "react";
import { Building2, Luggage } from "lucide-react";

import { loginWithGoogle } from "../services/auth";
import { THEME_EVENT, getActiveTheme } from "../utils/theme";

// ==========================================
// SIGN IN WITH GOOGLE
// Uses Google Identity Services. The button only
// shows when VITE_GOOGLE_CLIENT_ID is set.
// ==========================================
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_URL = "https://accounts.google.com/gsi/client";

let scriptPromise = null;

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Couldn't load Google sign-in."));
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

const ROLE_OPTIONS = [
  {
    value: "customer",
    label: "Guest",
    text: "Find and book stays",
    icon: Luggage,
  },
  {
    value: "host",
    label: "Host",
    text: "List my property",
    icon: Building2,
  },
];

export default function GoogleSignIn({ mode = "signin", defaultRole = "customer", onSignedIn, onRoleStep }) {
  const buttonRef = useRef(null);
  const onSignedInRef = useRef(onSignedIn);
  const defaultRoleRef = useRef(defaultRole);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null); // { credential, name }
  const [role, setRole] = useState(defaultRole);

  useEffect(() => {
    onSignedInRef.current = onSignedIn;
    defaultRoleRef.current = defaultRole;
  }, [onSignedIn, defaultRole]);

  // Lets the page hide its email form during the guest/host step.
  useEffect(() => {
    onRoleStep?.(Boolean(pending));
  }, [pending, onRoleStep]);

  // Load Google's script and draw its button.
  useEffect(() => {
    if (!CLIENT_ID || pending) return undefined;
    let active = true;

    async function handleCredential(response) {
      setError("");
      setBusy(true);

      try {
        const result = await loginWithGoogle(response.credential);

        if (result.needsRole) {
          // Start from the type picked on the sign-up form.
          setRole(defaultRoleRef.current);
          setPending({ credential: response.credential, name: result.name });
        } else {
          onSignedInRef.current?.(result);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    }

    function draw() {
      const container = buttonRef.current;
      if (!active || !container || !window.google?.accounts?.id) return;

      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: handleCredential,
        ux_mode: "popup",
        context: mode === "signup" ? "signup" : "signin",
      });

      container.innerHTML = "";
      window.google.accounts.id.renderButton(container, {
        type: "standard",
        theme: getActiveTheme() === "dark" ? "filled_black" : "outline",
        size: "large",
        shape: "rectangular",
        text: mode === "signup" ? "signup_with" : "continue_with",
        logo_alignment: "center",
        width: Math.min(Math.max(container.offsetWidth, 200), 400),
      });
    }

    loadGoogleScript()
      .then(draw)
      .catch((err) => active && setError(err.message));

    // Redraw in the matching colors when the theme changes.
    window.addEventListener(THEME_EVENT, draw);

    return () => {
      active = false;
      window.removeEventListener(THEME_EVENT, draw);
    };
  }, [mode, pending]);

  async function finishSignup() {
    setError("");
    setBusy(true);

    try {
      const session = await loginWithGoogle(pending.credential, role);
      onSignedInRef.current?.(session);
    } catch (err) {
      setError(err.message);
      // An expired Google token can't be reused; start over.
      if (/expired|failed/i.test(err.message)) setPending(null);
    } finally {
      setBusy(false);
    }
  }

  if (!CLIENT_ID) return null;

  if (pending) {
    const firstName = (pending.name || "").split(" ")[0];

    return (
      <div className="google-role-step">
        <h2>{firstName ? `Welcome, ${firstName}!` : "Welcome!"}</h2>
        <p>How will you use Insane Stays?</p>

        <div className="google-role-options" role="radiogroup" aria-label="Account type">
          {ROLE_OPTIONS.map(({ value, label, text, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={role === value}
              className={`google-role-option${role === value ? " is-selected" : ""}`}
              onClick={() => setRole(value)}
              disabled={busy}
            >
              <Icon size={22} aria-hidden="true" />
              <strong>{label}</strong>
              <span>{text}</span>
            </button>
          ))}
        </div>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          className="primary-btn"
          onClick={finishSignup}
          disabled={busy}
        >
          {busy ? "Creating your account..." : "Create account"}
        </button>

        <button
          type="button"
          className="auth-text-btn google-role-cancel"
          onClick={() => {
            setPending(null);
            setError("");
          }}
          disabled={busy}
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="google-signin">
      <div
        ref={buttonRef}
        className={`google-signin-button${busy ? " is-busy" : ""}`}
        aria-busy={busy}
      />
      {busy && (
        <p className="google-signin-status" role="status">
          Signing you in…
        </p>
      )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="auth-divider" role="separator">
        <span>or</span>
      </div>
    </div>
  );
}
