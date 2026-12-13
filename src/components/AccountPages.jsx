import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  confirmEmail,
  forgotPassword,
  loginWithGoogle,
  needsEmailConfirmation,
  resendVerificationEmail,
  resetPassword,
  sendLoginCode,
  verifyLoginCode,
} from "../utils/auth";
import { GOOGLE_CLIENT_ID, renderGoogleButton } from "../utils/googleSignIn";
import "../styles.css";

const ICONS = {
  mail: (
    <>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />,
  key: (
    <>
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="M21 2l-9.6 9.6M15.5 7.5l3 3L22 7l-3-3" />
    </>
  ),
  user: (
    <>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
};

export function Banner({ message }) {
  if (!message?.text) return null;
  const error = message.type === "error";
  return (
    <div className={`message-banner message-banner--${message.type}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>
      <div className="message-icon">{message.type === "success" ? "✓" : error ? "⚠" : "ℹ"}</div>
      <p className="message-text">{message.text}</p>
    </div>
  );
}

function Field({ id, label, icon, ...input }) {
  return (
    <div className="form-field">
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="input-wrapper">
        <div className="input-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{ICONS[icon]}</svg>
        </div>
        <input id={id} name={id} className="field-input" {...input} />
      </div>
    </div>
  );
}

function Submit({ busy, children, busyText }) {
  return (
    <button type="submit" disabled={busy} aria-busy={busy} className={`submit-btn ${busy ? "submit-btn--loading" : ""}`}>
      {busy ? (
        <>
          <span className="btn-spinner"></span>
          {busyText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function AccountCard({ title, subtitle, message, children, footer }) {
  return (
    <div className="auth-page" role="main">
      <div className="auth-background">
        <div className="gradient-orb orb-1"></div>
        <div className="gradient-orb orb-2"></div>
        <div className="gradient-orb orb-3"></div>
      </div>
      <div className="auth-container" style={{ gridTemplateColumns: "1fr", maxWidth: 520 }}>
        <div className="auth-form-section">
          <div className="auth-form-wrapper">
            <div className="form-header">
              <h2 className="form-title">{title}</h2>
              {subtitle && <p className="form-subtitle">{subtitle}</p>}
            </div>
            <Banner message={message} />
            {children}
            {footer && <div className="form-footer"><p className="footer-text">{footer}</p></div>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await forgotPassword(email.trim());
    setBusy(false);
    setMessage({ type: result.success ? "success" : "error", text: result.message });
  };

  return (
    <AccountCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to choose a new one."
      message={message}
      footer={<>Remembered it? <Link to="/login" className="footer-link">Back to sign in</Link></>}
    >
      <form onSubmit={submit} className="auth-form">
        <Field id="email" label="Email Address" icon="mail" type="email" autoComplete="email" placeholder="you@example.com"
               value={email} onChange={(e) => setEmail(e.target.value)} required disabled={busy} />
        <Submit busy={busy} busyText="Sending...">Send reset link</Submit>
      </form>
    </AccountCard>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(token ? null : { type: "error", text: "This link is missing its code. Ask for a new link." });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setMessage({ type: "error", text: "Use at least 8 characters." });
    if (form.password !== form.confirm) return setMessage({ type: "error", text: "The two passwords don't match." });
    setBusy(true);
    const result = await resetPassword(token, form.password);
    setBusy(false);
    setMessage({ type: result.success ? "success" : "error", text: result.message });
    if (result.success) setTimeout(() => navigate("/login"), 1500);
  };

  return (
    <AccountCard
      title="Choose a new password"
      subtitle="You'll be logged out on all devices, then you can sign in with the new password."
      message={message}
      footer={<>Link expired? <Link to="/forgot-password" className="footer-link">Send a new one</Link></>}
    >
      <form onSubmit={submit} className="auth-form">
        <Field id="password" label="New password" icon="lock" type="password" autoComplete="new-password" minLength={8} maxLength={72}
               value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required disabled={busy || !token} />
        <Field id="confirm" label="Repeat new password" icon="lock" type="password" autoComplete="new-password" maxLength={72}
               value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required disabled={busy || !token} />
        <Submit busy={busy} busyText="Saving...">Save new password</Submit>
      </form>
    </AccountCard>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [message, setMessage] = useState({ type: "info", text: "Confirming your email..." });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // a link works once, so don't send it twice in development's double render
    started.current = true;
    if (!token) {
      setMessage({ type: "error", text: "This link is missing its code. Ask for a new link." });
      return;
    }
    confirmEmail(token).then((result) =>
      setMessage({ type: result.success ? "success" : "error", text: result.success ? "Your email is confirmed. Thank you!" : result.message })
    );
  }, [token]);

  return (
    <AccountCard
      title="Confirm your email"
      message={message}
      footer={<Link to="/blogs" className="footer-link">Go to stories</Link>}
    />
  );
}

export function CodeLogin() {
  const navigate = useNavigate();
  const [channel, setChannel] = useState("email");
  const [destination, setDestination] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const send = async (e) => {
    e?.preventDefault();
    setBusy(true);
    const result = await sendLoginCode(channel, destination.trim());
    setBusy(false);
    if (result.success) {
      setSentTo(destination.trim());
      setMessage({ type: "success", text: `We sent a 6 digit code to ${destination.trim()}.` });
    } else {
      setMessage({ type: "error", text: result.message });
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await verifyLoginCode(channel, sentTo, code.trim(), name.trim());
    setBusy(false);
    if (result.success) {
      navigate("/blogs");
      window.location.reload();
    } else {
      setMessage({ type: "error", text: result.message });
      setCode("");
    }
  };

  const tabStyle = (active) => ({
    flex: 1,
    padding: "0.6rem",
    borderRadius: 10,
    border: "2px solid var(--auth-border)",
    background: active ? "var(--auth-accent)" : "transparent",
    color: active ? "#fff" : "inherit",
    fontWeight: 600,
    cursor: "pointer",
  });

  return (
    <AccountCard
      title="Sign in with a code"
      subtitle="No password needed. New here? This also creates your account."
      message={message}
      footer={<>Prefer your password? <Link to="/login" className="footer-link">Back to sign in</Link></>}
    >
      {!sentTo ? (
        <form onSubmit={send} className="auth-form">
          <div role="tablist" aria-label="Send the code by" style={{ display: "flex", gap: 8, marginBottom: "1rem" }}>
            {[["email", "Email"], ["phone", "Mobile"]].map(([value, label]) => (
              <button key={value} type="button" role="tab" aria-selected={channel === value} style={tabStyle(channel === value)}
                      onClick={() => { setChannel(value); setDestination(""); setMessage(null); }}>
                {label}
              </button>
            ))}
          </div>
          {channel === "email" ? (
            <Field id="destination" label="Email Address" icon="mail" type="email" autoComplete="email" placeholder="you@example.com"
                   value={destination} onChange={(e) => setDestination(e.target.value)} required disabled={busy} />
          ) : (
            <Field id="destination" label="Mobile number (+91)" icon="phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                   placeholder="98765 43210" value={destination} onChange={(e) => setDestination(e.target.value)} required disabled={busy} />
          )}
          <Submit busy={busy} busyText="Sending...">Send code</Submit>
        </form>
      ) : (
        <form onSubmit={verify} className="auth-form">
          <Field id="code" label="6 digit code" icon="key" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                 value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required disabled={busy} autoFocus />
          <Field id="name" label="Your name (first time only)" icon="user" autoComplete="name" maxLength={120}
                 value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
          <Submit busy={busy} busyText="Checking...">Sign in</Submit>
          <p className="footer-text" style={{ marginTop: "1rem" }}>
            <button type="button" className="footer-link" style={{ background: "none", border: 0, cursor: "pointer" }}
                    onClick={() => { setSentTo(null); setCode(""); setMessage(null); }}>
              Use a different {channel === "email" ? "email" : "number"}
            </button>
            {" · "}
            <button type="button" className="footer-link" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={send} disabled={busy}>
              Send a new code
            </button>
          </p>
        </form>
      )}
    </AccountCard>
  );
}

// "Continue with Google", shown only when the app is built with REACT_APP_GOOGLE_CLIENT_ID
export function GoogleSignIn({ onError }) {
  const holder = useRef(null);
  const navigate = useNavigate();
  const reportError = useRef(onError);
  reportError.current = onError;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !holder.current) return;
    renderGoogleButton(holder.current, async (credential) => {
      const result = await loginWithGoogle(credential);
      if (result.success) {
        navigate("/blogs");
        window.location.reload();
      } else {
        reportError.current?.(result.message);
      }
    }).catch(() => reportError.current?.("Google sign in could not load. Use your email instead."));
  }, [navigate]);

  if (!GOOGLE_CLIENT_ID) return null;
  return <div ref={holder} style={{ display: "flex", justifyContent: "center", marginTop: "1rem" }} />;
}

// reminder under the navbar until the email is confirmed
export function VerifyEmailBanner() {
  const [state, setState] = useState("idle");
  if (!needsEmailConfirmation()) return null;

  const resend = async () => {
    setState("sending");
    const result = await resendVerificationEmail();
    setState(result.success ? "sent" : "failed");
  };

  return (
    <div role="status" style={{ background: "#fff7e6", borderBottom: "1px solid #f5d48a", padding: "0.6rem 1rem", textAlign: "center", fontSize: 14 }}>
      Please confirm your email. We sent you a link.{" "}
      {state === "sent" ? (
        <strong>Sent again, check your inbox.</strong>
      ) : (
        <button type="button" onClick={resend} disabled={state === "sending"}
                style={{ background: "none", border: 0, color: "#1a3dc9", fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}>
          {state === "sending" ? "Sending..." : state === "failed" ? "Try again" : "Send it again"}
        </button>
      )}
    </div>
  );
}
