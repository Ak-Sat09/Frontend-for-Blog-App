import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { deleteBlog, getBlogAccess, getBlogById, requestEdit, updateBlog } from "../api/blogApi";
import { ShareDialog } from "./Sharing";
import { getCurrentUserId } from "../utils/auth";
import { getComments, addComment } from "../api/commentApi";
import { toggleLike, getLikeCount } from "../api/likeApi";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import "./styles.css";

const BASE_URL = "https://chronicle-blogs.duckdns.org";
const MAX_COMMENT_LENGTH = 500;
const NOTICE_DURATION_MS = 3000;

/* =====================================================================
   Scoped styles for the social section (kept in this file on purpose)
   ===================================================================== */

const SOCIAL_CSS = `
.social {
  --s-ink: #1f1d1a;
  --s-muted: #6b665f;
  --s-line: #e6e2db;
  --s-surface: #faf9f7;
  --s-accent: #1f5f5b;       
  --s-like: #c8372d;         
  --s-error-bg: #fdecea;
  --s-error-ink: #8a1f17;

  max-width: 680px;
  margin: 3rem auto 0;
  padding-top: 1.5rem;
  border-top: 1px solid var(--s-line);
  color: var(--s-ink);
}

.social .visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.social .social-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.social .social-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.95rem;
  border: 1px solid var(--s-line);
  border-radius: 999px;
  background: #fff;
  color: var(--s-ink);
  font: inherit;
  font-size: 0.92rem;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
}

.social .social-btn:hover {
  border-color: var(--s-ink);
}

.social .social-btn:focus-visible,
.social .comment-submit:focus-visible,
.social .comment-form textarea:focus-visible {
  outline: 2px solid var(--s-accent);
  outline-offset: 2px;
}

.social .social-count {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.social .social-btn--like.is-active {
  color: var(--s-like);
  border-color: var(--s-like);
  background: #fff6f5;
}

.social .social-btn--like.is-active svg {
  animation: heart-pop 0.28s ease-out;
}

.social .social-btn--share {
  margin-left: auto;
}

.social .social-btn--share.is-active {
  color: var(--s-accent);
  border-color: var(--s-accent);
}

@keyframes heart-pop {
  0% { transform: scale(1); }
  50% { transform: scale(1.3); }
  100% { transform: scale(1); }
}

.social .social-notice-slot {
  min-height: 2.6rem;
  margin-top: 0.75rem;
}

.social .social-notice {
  margin: 0;
  padding: 0.55rem 0.8rem;
  border-radius: 8px;
  font-size: 0.9rem;
}

.social .social-notice--error {
  background: var(--s-error-bg);
  color: var(--s-error-ink);
}

.social .social-notice--info {
  background: var(--s-surface);
  color: var(--s-muted);
}

.social .comments {
  margin-top: 0.5rem;
  scroll-margin-top: 1rem;
}

.social .comments-title {
  margin: 0 0 1rem;
  font-size: 1.25rem;
  font-weight: 700;
}

.social .comment-form {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 2rem;
}

.social .comment-form textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.85rem 1rem;
  border: 1px solid var(--s-line);
  border-radius: 10px;
  background: var(--s-surface);
  color: var(--s-ink);
  font: inherit;
  font-size: 0.97rem;
  line-height: 1.55;
  resize: vertical;
  min-height: 5.5rem;
}

.social .comment-form textarea:focus {
  background: #fff;
  border-color: var(--s-accent);
}

.social .comment-form-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.social .comment-hint {
  font-size: 0.8rem;
  color: var(--s-muted);
  font-variant-numeric: tabular-nums;
}

.social .comment-submit {
  padding: 0.6rem 1.2rem;
  border: 0;
  border-radius: 999px;
  background: var(--s-accent);
  color: #fff;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
}

.social .comment-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.social .comments-empty {
  padding: 1.5rem 0;
  color: var(--s-muted);
  text-align: center;
}

.social .comment-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.social .comment {
  display: flex;
  gap: 0.85rem;
  padding: 1.1rem 0;
  border-top: 1px solid var(--s-line);
}

.social .comment:first-child {
  border-top: 0;
}

.social .comment-avatar {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  background: #e5efed;
  color: var(--s-accent);
  font-size: 0.8rem;
  font-weight: 700;
}

.social .comment-main {
  min-width: 0;
}

.social .comment-head {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  margin-bottom: 0.2rem;
}

.social .comment-author {
  font-weight: 600;
  font-size: 0.93rem;
}

.social .comment-time {
  font-size: 0.8rem;
  color: var(--s-muted);
}

.social .comment-body {
  margin: 0;
  font-size: 0.97rem;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

@media (max-width: 520px) {
  .social .comment-hint-keys {
    display: none;
  }
  .social .social-btn {
    padding: 0.55rem 0.8rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .social .social-btn--like.is-active svg {
    animation: none;
  }
}
`;

/* =====================================================================
   Pure helpers
   ===================================================================== */

const isAuthError = (err) => [401, 403].includes(err?.response?.status);

const normalizeComment = (raw, index) => ({
  id: raw.id ?? `tmp-${index}`,
  author: raw.username || raw.authorName || raw.userName || "Reader",
  body: raw.text || raw.content || raw.comment || "",
  createdAt: raw.createdAt || null,
});

const timeAgo = (iso) => {
  if (!iso) return "";
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (Number.isNaN(seconds)) return "";
  if (seconds < 60) return "just now";
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [name, size] of units) {
    const value = Math.floor(seconds / size);
    if (value >= 1) return `${value} ${name}${value > 1 ? "s" : ""} ago`;
  }
  return "";
};

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "R";

const formatDate = (dateString) => {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const calculateReadTime = (text) => {
  if (!text) return "5 min read";
  const words = text.trim().split(/\s+/).length;
  return `${Math.ceil(words / 200)} min read`;
};

/* =====================================================================
   Icons
   ===================================================================== */

const HeartIcon = ({ filled }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
       fill={filled ? "currentColor" : "none"} stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
  </svg>
);

const CommentIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none"
       stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none"
       stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
    <line x1="8.6" y1="13.5" x2="15.4" y2="17.5" /><line x1="15.4" y1="6.5" x2="8.6" y2="10.5" />
  </svg>
);

const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none"
       stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/* =====================================================================
   SocialSection: like, share, comments (self-contained)
   ===================================================================== */

function SocialSection({ blogId, title }) {
  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likers, setLikers] = useState([]);
  const [showLikers, setShowLikers] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text }

  const noticeTimer = useRef(null);
  const copiedTimer = useRef(null);

  const showNotice = useCallback((text, type = "error") => {
    clearTimeout(noticeTimer.current);
    setNotice({ text, type });
    noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(noticeTimer.current);
      clearTimeout(copiedTimer.current);
    },
    []
  );

  const loadLikeCount = useCallback(async () => {
    try {
      const res = await getLikeCount(blogId);
      const value =
        typeof res.data === "number" ? res.data : res.data?.likes ?? res.data?.count ?? 0;
      setLikeCount(value);
      if (typeof res.data?.likedByMe === "boolean") setLiked(res.data.likedByMe);
      if (Array.isArray(res.data?.people)) setLikers(res.data.people);
    } catch (err) {
      console.error("Error loading like count:", err);
    }
  }, [blogId]);

  const loadComments = useCallback(async () => {
    try {
      const res = await getComments(blogId);
      // Backend sends { blogId, comments: { content: [...] } } (a Spring Page)
      const raw = res.data?.comments?.content ?? res.data?.comments ?? res.data;
      const list = Array.isArray(raw) ? raw.map(normalizeComment) : [];
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setComments(list);
    } catch (err) {
      console.error("Error loading comments:", err);
    }
  }, [blogId]);

  useEffect(() => {
    loadLikeCount();
    loadComments();
  }, [loadLikeCount, loadComments]);

  // Optimistic like with rollback on failure
  const handleLike = async () => {
    if (isLiking) return;

    const previous = { liked, likeCount };
    setLiked(!liked);
    setLikeCount((count) => Math.max(0, count + (liked ? -1 : 1)));
    setIsLiking(true);

    try {
      const res = await toggleLike(blogId);
      if (typeof res?.data?.liked === "boolean") setLiked(res.data.liked);
      await loadLikeCount();
    } catch (err) {
      console.error("Error toggling like:", err);
      setLiked(previous.liked);
      setLikeCount(previous.likeCount);
      showNotice(
        isAuthError(err)
          ? "Log in to like this story."
          : "Couldn't save your like. Try again."
      );
    } finally {
      setIsLiking(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: title || "Story", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      if (err?.name !== "AbortError") {
        showNotice("Couldn't share this story. Copy the link from the address bar.");
      }
    }
  };

  const trimmed = commentText.trim();
  const canPost = trimmed.length > 0 && !isPosting;

  const submitComment = async () => {
    if (!canPost) return;
    try {
      setIsPosting(true);
      await addComment(blogId, trimmed);
      setCommentText("");
      await loadComments();
    } catch (err) {
      console.error("Error adding comment:", err);
      showNotice(
        isAuthError(err)
          ? "Log in to join the discussion."
          : "Couldn't post your comment. Try again."
      );
    } finally {
      setIsPosting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitComment();
  };

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      submitComment();
    }
  };

  const likeLabel = useMemo(
    () => `${likeCount} ${likeCount === 1 ? "like" : "likes"}`,
    [likeCount]
  );

  return (
    <section className="social" aria-label="Reactions and comments">
      <style>{SOCIAL_CSS}</style>
      <div className="social-bar">
        <button
          type="button"
          className={`social-btn social-btn--like ${liked ? "is-active" : ""}`}
          onClick={handleLike}
          aria-pressed={liked}
          aria-label={liked ? `Unlike this story, ${likeLabel}` : `Like this story, ${likeLabel}`}
        >
          <HeartIcon filled={liked} />
          <span className="social-count">{likeCount}</span>
          <span className="social-btn-text">{likeCount === 1 ? "Like" : "Likes"}</span>
        </button>

        <a className="social-btn" href="#comments">
          <CommentIcon />
          <span className="social-count">{comments.length}</span>
          <span className="social-btn-text">
            {comments.length === 1 ? "Comment" : "Comments"}
          </span>
        </a>

        <button
          type="button"
          className={`social-btn social-btn--share ${copied ? "is-active" : ""}`}
          onClick={handleShare}
        >
          {copied ? <CheckIcon /> : <ShareIcon />}
          <span className="social-btn-text">{copied ? "Link copied" : "Share"}</span>
        </button>
      </div>

      {likeCount > 0 && likers.length > 0 && (
        <div className="liked-by">
          <button type="button" className="liked-by-summary" onClick={() => setShowLikers((v) => !v)} aria-expanded={showLikers}>
            Liked by <strong>{likers[0].name}</strong>
            {likeCount > 1 && <> and <strong>{likeCount - 1} {likeCount - 1 === 1 ? "other" : "others"}</strong></>}
          </button>
          {showLikers && (
            <ul className="liked-by-list">
              {likers.map((p) => (
                <li key={p.userId}>
                  <span className="liked-by-avatar" aria-hidden="true">{initialsOf(p.name)}</span>
                  {p.name}
                </li>
              ))}
              {likeCount > likers.length && <li className="liked-by-more">and {likeCount - likers.length} more</li>}
            </ul>
          )}
        </div>
      )}

      <div className="social-notice-slot" role="status" aria-live="polite">
        {notice && (
          <p className={`social-notice social-notice--${notice.type}`}>{notice.text}</p>
        )}
      </div>

      <div className="comments" id="comments">
        <h3 className="comments-title">Discussion</h3>

        <form className="comment-form" onSubmit={handleSubmit}>
          <label htmlFor="comment-input" className="visually-hidden">
            Write a comment
          </label>
          <textarea
            id="comment-input"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value.slice(0, MAX_COMMENT_LENGTH))}
            onKeyDown={handleKeyDown}
            placeholder="Share what this story made you think about"
            rows={3}
          />
          <div className="comment-form-footer">
            <span className="comment-hint">
              {commentText.length}/{MAX_COMMENT_LENGTH}
              <span className="comment-hint-keys"> · Ctrl+Enter to post</span>
            </span>
            <button type="submit" className="comment-submit" disabled={!canPost}>
              {isPosting ? "Posting..." : "Post comment"}
            </button>
          </div>
        </form>

        {comments.length === 0 ? (
          <p className="comments-empty">No comments yet. Start the conversation.</p>
        ) : (
          <ul className="comment-list">
            {comments.map((c) => (
              <li className="comment" key={c.id}>
                <span className="comment-avatar" aria-hidden="true">
                  {initialsOf(c.author)}
                </span>
                <div className="comment-main">
                  <div className="comment-head">
                    <span className="comment-author">{c.author}</span>
                    {c.createdAt && (
                      <time className="comment-time" dateTime={c.createdAt}>
                        {timeAgo(c.createdAt)}
                      </time>
                    )}
                  </div>
                  <p className="comment-body">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* =====================================================================
   BlogDetail page
   ===================================================================== */

export default function BlogDetail() {
  const { id } = useParams();

  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [flashUpdate, setFlashUpdate] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [access, setAccess] = useState({ owner: false, canEdit: false, canRequest: false, requested: false });
  const [requestNote, setRequestNote] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const navigate = useNavigate();
  const [showShare, setShowShare] = useState(false);

  const stompClientRef = useRef(null);
  const subscriptionRef = useRef(null);

  // Load blog via REST
  const loadBlog = useCallback(async () => {
    try {
      const res = await getBlogById(id);
      setBlog(res.data);
      setTitle(res.data.title);
      setContent(res.data.content);
    } catch (err) {
      console.error("Error loading blog:", err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Connect WebSocket
  const connectSocket = useCallback(() => {
    const socket = new SockJS(`${BASE_URL}/ws`);

    const client = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 5000,
      debug: (str) => console.log(str),
    });

    client.onConnect = () => {
      console.log("WebSocket Connected");
      setIsConnected(true);

      subscriptionRef.current = client.subscribe(`/topic/blog/${id}`, (message) => {
        const updatedBlog = JSON.parse(message.body);
        console.log("Realtime update received");
        setBlog(updatedBlog);
        setTitle(updatedBlog.title);
        setContent(updatedBlog.content);
        setFlashUpdate(true);
        setTimeout(() => setFlashUpdate(false), 600);
      });
    };

    client.onDisconnect = () => {
      setIsConnected(false);
    };

    client.activate();
    stompClientRef.current = client;
  }, [id]);

  // The author and invited editors see the edit controls; the server checks again on save
  const loadAccess = useCallback(() => {
    getBlogAccess(id)
      .then((res) => setAccess(res.data))
      .catch(() => setAccess({ owner: false, canEdit: false, canRequest: false, requested: false }));
  }, [id]);
  useEffect(loadAccess, [loadAccess]);

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${blog.title}"? Its likes and comments are deleted too. This can't be undone.`)) return;
    setIsDeleting(true);
    setSaveError("");
    try {
      await deleteBlog(blog.id);
      navigate("/blogs", { replace: true });
    } catch (err) {
      setSaveError(err.response?.data?.message || "Could not delete. Try again.");
      setIsDeleting(false);
    }
  };

  const handleRequestEdit = async () => {
    setRequestNote(null);
    try {
      await requestEdit(id);
      setAccess((a) => ({ ...a, canRequest: false, requested: true }));
    } catch (err) {
      setRequestNote(err.response?.data?.message || "Could not send the request. Try again.");
    }
  };
  const canEdit = Boolean(blog) && access.canEdit;

  // Save through the API; everyone watching live gets the new version over the WebSocket
  const handleSave = async () => {
    if (!title.trim() || !content.trim()) return;
    setIsSaving(true);
    setSaveError("");
    try {
      const res = await updateBlog(blog.id, { title, content });
      setBlog(res.data);
      setTitle(res.data.title);
      setContent(res.data.content);
      setIsEditing(false);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Could not save. Try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setSaveError("");
    setTitle(blog.title);
    setContent(blog.content);
    setIsEditing(false);
  };

  const disconnectSocket = () => {
    if (subscriptionRef.current) subscriptionRef.current.unsubscribe();
    if (stompClientRef.current) stompClientRef.current.deactivate();
  };

  useEffect(() => {
    loadBlog();
    connectSocket();
    return () => {
      disconnectSocket();
    };
  }, [id, loadBlog, connectSocket]);

  // UI states
  if (loading) {
    return (
      <div className="blog-detail-page">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p className="loading-text">Loading story...</p>
        </div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="blog-detail-page">
        <div className="error-state">
          <div className="error-icon">📖</div>
          <h2 className="error-title">Story Not Found</h2>
          <p className="error-message">
            The story you're looking for doesn't exist or has been removed.
          </p>
          <Link to="/blogs" className="back-button">
            ← Back to Stories
          </Link>
        </div>
      </div>
    );
  }

  const readTime = calculateReadTime(blog.content);
  const publishDate = formatDate(blog.createdAt || blog.publishedAt);

  return (
    <div className="blog-detail-page">
      <article className="article-container">
        {/* ── HEADER ── */}
        <header className="article-header">
          <Link to="/blogs" className="back-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" strokeWidth="2">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            All Stories
          </Link>

          <div className="article-meta">
            <span className="article-category">Story</span>
            <span className="meta-divider">•</span>
            <span className="article-read-time">{readTime}</span>
            {publishDate && (
              <>
                <span className="meta-divider">•</span>
                <span className="article-date">{publishDate}</span>
              </>
            )}
            <span className="meta-divider">•</span>

            {isConnected ? (
              <span className="live-indicator">
                <span className="live-dot" />
                Live
              </span>
            ) : (
              <span className="live-indicator live-indicator--offline">
                <span className="live-dot live-dot--offline" />
                Offline
              </span>
            )}
          </div>

          {isEditing && (
            <div className="edit-mode-banner">
              <span className="edit-mode-banner-icon">✏️</span>
              <span className="edit-mode-banner-text">Editing Mode</span>
              <span className="edit-mode-banner-sub">Changes will broadcast in real-time</span>
            </div>
          )}

          {isEditing ? (
            <input
              className="edit-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Story title..."
              autoFocus
            />
          ) : (
            <>
              <h1 className="article-title">{blog.title}</h1>
              {access.visibility === "PRIVATE" && (
                <span className="private-badge">Private: only people the author added can read this</span>
              )}
              <div className="title-underline" />
            </>
          )}
        </header>

        {/* ── CONTENT ── */}
        <div className={`article-content ${flashUpdate ? "realtime-flash" : ""}`}>
          {isEditing ? (
            <div className="edit-content-wrapper">
              <div className="edit-toolbar">
                <span className="edit-toolbar-label">Content</span>
                <span className="edit-toolbar-hint">Each new line becomes a paragraph</span>
              </div>
              <textarea
                className="edit-content-textarea"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Tell your story..."
                rows="14"
              />
            </div>
          ) : (
            <div className="content-body">
              {blog.content?.split("\n").map((paragraph, index) =>
                paragraph.trim() ? <p key={index}>{paragraph}</p> : null
              )}
            </div>
          )}
        </div>

        {/* ── LIKE / COMMENTS / SHARE ── */}
        <SocialSection blogId={id} title={blog.title} />

        {showShare && (
          <ShareDialog
            blogId={blog.id}
            title={blog.title}
            access={access}
            onSettingsChange={setAccess}
            onClose={() => setShowShare(false)}
          />
        )}

        {/* ── FOOTER ACTIONS ── */}
        {canEdit && (
        <footer className="article-footer">
          <div className="footer-actions">
            <button
              className="btn-edit"
              onClick={isEditing ? handleCancel : () => setIsEditing(true)}
            >
              {isEditing ? (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                       stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  Cancel
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                       stroke="currentColor" strokeWidth="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  Edit Story
                </>
              )}
            </button>

            {access.owner && !isEditing && (
              <button className="btn-edit" onClick={() => setShowShare(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                Share editing
              </button>
            )}

            {access.owner && !isEditing && (
              <button className="btn-edit btn-delete" onClick={handleDelete} disabled={isDeleting}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                {isDeleting ? "Deleting…" : "Delete story"}
              </button>
            )}

            {isEditing && (
              <button
                className="btn-save"
                onClick={handleSave}
                disabled={isSaving || !title.trim() || !content.trim()}
              >
                {isSaving ? (
                  <>
                    <span className="btn-spinner" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Save & Publish
                  </>
                )}
              </button>
            )}
          </div>
          {saveError && (
            <p role="alert" style={{ color: "#b42318", marginTop: "0.75rem", fontSize: 14 }}>{saveError}</p>
          )}
        </footer>
        )}

        {/* ── ASK TO EDIT ── */}
        {!canEdit && (access.canRequest || access.requested) && (
          <div className="request-edit">
            {access.requested ? (
              <p>You asked to edit this story. The author will get back to you by email.</p>
            ) : getCurrentUserId() === null ? (
              <>
                <p>Want to help improve this story?</p>
                <Link className="btn-edit" to={`/login?next=${encodeURIComponent(`/blogs/${id}`)}`}>Log in to request edit access</Link>
              </>
            ) : (
              <>
                <p>Want to help improve this story? The author will get an email to approve or decline.</p>
                <button className="btn-edit" onClick={handleRequestEdit}>Request to edit</button>
              </>
            )}
            {requestNote && <p role="alert" className="publish-error">{requestNote}</p>}
          </div>
        )}
      </article>
    </div>
  );
}
