import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  acceptInvite,
  addPerson,
  answerEditRequest,
  answerRequestById,
  declineInvite,
  getBlogPeople,
  getEditRequest,
  getInvite,
  getSharedWithMe,
  removePerson,
  updateBlogSettings,
} from "../api/blogApi";
import { AccountCard, Banner } from "../components/AccountPages";
import { isAuthenticated } from "../utils/auth";
import "./styles.css";

const errorText = (err, fallback) => err?.response?.data?.message || fallback;

const ROLE_LABEL = { EDITOR: "Can edit", VIEWER: "Can read" };

/** The author's dialog: who can read, who can edit, people added, and edit requests. */
export function ShareDialog({ blogId, title, access, onSettingsChange, onClose }) {
  const [people, setPeople] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EDITOR");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const inputRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const load = useCallback(async () => {
    try {
      const res = await getBlogPeople(blogId);
      setPeople(res.data);
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Could not load the people on this story.") });
    }
  }, [blogId]);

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
      const res = await action();
      setMessage({ type: "success", text: success });
      await load();
      return res || true;
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Something went wrong. Try again.") });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const to = email.trim();
    if (!to) return;
    const label = role === "EDITOR" ? "can now edit" : "can now read";
    if (await run(() => addPerson(blogId, to, role), `${to} ${label}. We sent them an email.`)) setEmail("");
  };

  const changeSetting = async (change) => {
    const res = await run(() => updateBlogSettings(blogId, change), "Saved");
    if (res?.data) onSettingsChange(res.data);
  };

  const requests = people.filter((p) => p.status === "REQUESTED");
  const withAccess = people.filter((p) => p.status === "ACCEPTED" || p.status === "PENDING");
  const isPrivate = access.visibility === "PRIVATE";
  const policy = access.editPolicy || "ANYONE_CAN_REQUEST";

  return (
    <div className="share-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="share-head">
          <h2 id="share-title">Share “{title}”</h2>
          <button type="button" className="share-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="share-settings">
          <label>
            Who can read
            <select value={isPrivate ? "PRIVATE" : "PUBLIC"} disabled={busy}
                    onChange={(e) => changeSetting({ visibility: e.target.value })}>
              <option value="PUBLIC">Everyone</option>
              <option value="PRIVATE">Only people I add</option>
            </select>
          </label>
          <label>
            Who can edit
            <select value={policy} disabled={busy} onChange={(e) => changeSetting({ editPolicy: e.target.value })}>
              <option value="ONLY_ME">Only me</option>
              <option value="EDITORS">Me and my editors</option>
              <option value="ANYONE_CAN_REQUEST">Readers can request to edit</option>
            </select>
          </label>
        </div>
        {policy === "ONLY_ME" && <p className="share-note">Editors you added can't edit while this is set to “Only me”.</p>}

        <form className="share-form" onSubmit={handleAdd}>
          <input
            ref={inputRef}
            type="email"
            placeholder="Add people by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email address"
            maxLength={254}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button type="submit" className="btn-save" disabled={busy || !email.trim()}>
            {busy ? "Adding…" : "Add"}
          </button>
        </form>
        <p className="share-note">They get access straight away and an email. No accept step.</p>

        <Banner message={message} />

        {requests.length > 0 && (
          <>
            <h3 className="share-sub">Requests to edit</h3>
            <ul className="share-people">
              {requests.map((p) => (
                <li key={p.id} className="share-person">
                  <div>
                    <strong>{p.name || p.email}</strong>
                    {p.name && <span className="share-email">{p.email}</span>}
                  </div>
                  <span className="share-chip share-chip--pending">Asked to edit</span>
                  <div className="share-actions">
                    <button type="button" disabled={busy}
                            onClick={() => run(() => answerRequestById(blogId, p.id, true), `${p.email} can now edit`)}>
                      Approve
                    </button>
                    <button type="button" disabled={busy}
                            onClick={() => run(() => answerRequestById(blogId, p.id, false), `Declined ${p.email}`)}>
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3 className="share-sub">People with access</h3>
        <ul className="share-people">
          <li className="share-person">
            <div>
              <strong>You</strong>
              <span className="share-email">Author</span>
            </div>
            <span className="share-chip share-chip--owner">Owner</span>
          </li>
          {withAccess.map((p) => (
            <li key={p.id} className="share-person">
              <div>
                <strong>{p.name || p.email}</strong>
                {p.name && <span className="share-email">{p.email}</span>}
              </div>
              <span className={`share-chip ${p.status === "PENDING" ? "share-chip--pending" : "share-chip--accepted"}`}>
                {p.status === "PENDING" ? "Invite sent" : ROLE_LABEL[p.role] || p.role}
              </span>
              <div className="share-actions">
                <button type="button" disabled={busy}
                        onClick={() => run(() => removePerson(blogId, p.id), `${p.email} no longer has access`)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        {withAccess.length === 0 && <p className="share-empty">No one else has access yet. Add someone by email above.</p>}
      </div>
    </div>
  );
}

/** Opened by the author from the "request to edit" email: Approve or Decline. */
export function EditRequestPage() {
  const { token } = useParams();
  const [request, setRequest] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const loggedIn = isAuthenticated();

  useEffect(() => {
    if (!loggedIn) return;
    getEditRequest(token)
      .then((res) => setRequest(res.data))
      .catch((err) => setMessage({ type: "error", text: errorText(err, "This link is not valid.") }));
  }, [token, loggedIn]);

  if (!loggedIn) {
    return <Navigate to={`/login?next=${encodeURIComponent(`/requests/${token}`)}`} replace />;
  }

  const answer = async (approve) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await answerEditRequest(token, approve);
      setRequest(res.data);
      setMessage({
        type: approve ? "success" : "info",
        text: approve ? `${res.data.requesterEmail} can now edit. We told them by email.` : "Declined. We told them by email.",
      });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err, "Could not do that. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  const who = request ? `${request.requesterName || "A reader"} (${request.requesterEmail})` : "";
  const subtitle = !request
    ? message ? "" : "Loading the request…"
    : request.status === "REQUESTED"
      ? `${who} asked to edit “${request.storyTitle}”.`
      : request.status === "ACCEPTED"
        ? `${who} can edit “${request.storyTitle}”.`
        : `You declined ${who}.`;

  return (
    <AccountCard
      title="Request to edit"
      subtitle={subtitle}
      message={message}
      footer={request ? <Link to={`/blogs/${request.blogId}`} className="footer-link">Open the story</Link>
                      : <Link to="/blogs" className="footer-link">Go to stories</Link>}
    >
      {request?.status === "REQUESTED" && (
        <div className="invite-actions">
          <button type="button" className="submit-btn" disabled={busy} onClick={() => answer(true)}>
            {busy ? "Please wait…" : "Approve"}
          </button>
          <button type="button" className="invite-decline" disabled={busy} onClick={() => answer(false)}>
            Decline
          </button>
        </div>
      )}
    </AccountCard>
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
      <p className="share-note">Stories other authors shared with you.</p>
      <Banner message={message} />
      {stories === null && !message && <p className="share-empty">Loading…</p>}
      {stories?.length === 0 && (
        <p className="share-empty">Nothing here yet. When an author adds you to a story, it shows up here.</p>
      )}
      <ul className="share-people">
        {stories?.map((s) => (
          <li key={s.blogId} className="share-person">
            <Link to={`/blogs/${s.blogId}`}><strong>{s.title}</strong></Link>
            <span className="share-chip share-chip--accepted">{s.role === "VIEWER" ? "Can read" : "Can edit"}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
