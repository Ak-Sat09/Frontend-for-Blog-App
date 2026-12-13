import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  acceptInvite,
  declineInvite,
  getBlogPeople,
  getInvite,
  getSharedWithMe,
  inviteEditor,
  removeEditor,
  resendInvite,
} from "../api/blogApi";
import { AccountCard, Banner } from "../components/AccountPages";
import { isAuthenticated } from "../utils/auth";
import "./styles.css";

const errorText = (err, fallback) => err?.response?.data?.message || fallback;

const STATUS_LABEL = {
  PENDING: "Invite sent",
  ACCEPTED: "Can edit",
  DECLINED: "Declined",
  REVOKED: "Removed",
  EXPIRED: "Invite expired",
};

/** The author's dialog: invite people by email to edit, see who accepted, resend or remove. */
export function ShareDialog({ blogId, title, onClose }) {
  const [people, setPeople] = useState([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await getBlogPeople(blogId);
      setPeople(res.data);
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Could not load the people on this story.") });
    }
  }, [blogId]);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    load();
    inputRef.current?.focus();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const run = async (action, success) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: "success", text: success });
      await load();
      return true;
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Something went wrong. Try again.") });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    const to = email.trim();
    if (!to) return;
    if (await run(() => inviteEditor(blogId, to), `Invite sent to ${to}`)) setEmail("");
  };

  const visible = people.filter((p) => p.status !== "REVOKED");

  return (
    <div className="share-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="share-head">
          <h2 id="share-title">Share “{title}”</h2>
          <button type="button" className="share-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="share-note">Anyone can read this story. Only you and the people you add here can edit it.</p>

        <form className="share-form" onSubmit={handleInvite}>
          <input
            ref={inputRef}
            type="email"
            placeholder="Add people by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email address"
            maxLength={254}
          />
          <button type="submit" className="btn-save" disabled={busy || !email.trim()}>
            {busy ? "Sending…" : "Invite as editor"}
          </button>
        </form>

        <Banner message={message} />

        <h3 className="share-sub">People with access</h3>
        <ul className="share-people">
          <li className="share-person">
            <div>
              <strong>You</strong>
              <span className="share-email">Author</span>
            </div>
            <span className="share-chip share-chip--owner">Owner</span>
          </li>
          {visible.map((p) => (
            <li key={p.id} className="share-person">
              <div>
                <strong>{p.name || p.email}</strong>
                {p.name && <span className="share-email">{p.email}</span>}
              </div>
              <span className={`share-chip share-chip--${p.status.toLowerCase()}`}>{STATUS_LABEL[p.status] || p.status}</span>
              <div className="share-actions">
                {p.status !== "ACCEPTED" && (
                  <button type="button" disabled={busy} onClick={() => run(() => resendInvite(blogId, p.id), `Invite sent again to ${p.email}`)}>
                    Resend
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => run(() => removeEditor(blogId, p.id), `${p.email} can no longer edit`)}>
                  {p.status === "ACCEPTED" ? "Remove" : "Cancel invite"}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {visible.length === 0 && <p className="share-empty">No one else can edit yet. Invite someone by email above.</p>}
      </div>
    </div>
  );
}

/** Opened from the invite email: shows what the invite is for, with Accept and Decline. */
export function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const loggedIn = isAuthenticated();
  const here = `/invites/${token}`;

  useEffect(() => {
    getInvite(token)
      .then((res) => setInvite(res.data))
      .catch((err) => setMessage({ type: "error", text: errorText(err, "This invite link is not valid.") }));
  }, [token]);

  const respond = async (accept) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await (accept ? acceptInvite(token) : declineInvite(token));
      setInvite(res.data);
      if (accept) navigate(`/blogs/${res.data.blogId}`);
      else setMessage({ type: "info", text: "You declined this invite. The author will see that." });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Could not do that. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  const pending = invite?.status === "PENDING";
  const subtitle = invite
    ? pending
      ? `${invite.invitedBy} invited ${invite.email} to edit “${invite.storyTitle}”.`
      : invite.status === "ACCEPTED"
        ? `This invite was accepted. “${invite.storyTitle}” is in your shared stories.`
        : invite.status === "EXPIRED"
          ? "This invite has expired. Ask the author to send it again."
          : invite.status === "DECLINED"
            ? "This invite was declined."
            : "This invite was cancelled by the author."
    : "Loading your invite…";

  return (
    <AccountCard
      title="Invite to edit"
      subtitle={subtitle}
      message={message}
      footer={invite?.blogId ? <Link to={`/blogs/${invite.blogId}`} className="footer-link">Read the story</Link> : <Link to="/blogs" className="footer-link">Go to stories</Link>}
    >
      {pending && loggedIn && (
        <div className="invite-actions">
          <button type="button" className="submit-btn" disabled={busy} onClick={() => respond(true)}>
            {busy ? "Please wait…" : "Accept"}
          </button>
          <button type="button" className="invite-decline" disabled={busy} onClick={() => respond(false)}>
            Decline
          </button>
        </div>
      )}
      {pending && !loggedIn && (
        <div className="invite-actions">
          <p className="share-note">Log in with {invite.email} to accept. No account yet? Register with that same email.</p>
          <Link className="submit-btn invite-link" to={`/login?next=${encodeURIComponent(here)}`}>Log in to accept</Link>
          <Link className="invite-decline invite-link" to={`/register?next=${encodeURIComponent(here)}`}>Register with this email</Link>
          <button type="button" className="invite-decline" disabled={busy} onClick={() => respond(false)}>
            Decline
          </button>
        </div>
      )}
    </AccountCard>
  );
}

/** Stories other authors invited this user to edit. */
export function SharedWithMe() {
  const [stories, setStories] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    getSharedWithMe()
      .then((res) => setStories(res.data))
      .catch((err) => setMessage({ type: "error", text: errorText(err, "Could not load shared stories.") }));
  }, []);

  return (
    <main className="shared-page">
      <h1>Shared with you</h1>
      <p className="share-note">Stories other authors invited you to edit.</p>
      <Banner message={message} />
      {stories === null && !message && <p className="share-empty">Loading…</p>}
      {stories?.length === 0 && (
        <p className="share-empty">Nothing here yet. When an author invites you to edit a story, accept the email and it shows up here.</p>
      )}
      <ul className="share-people">
        {stories?.map((s) => (
          <li key={s.blogId} className="share-person">
            <Link to={`/blogs/${s.blogId}`}><strong>{s.title}</strong></Link>
            <span className="share-chip share-chip--accepted">Can edit</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
