import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  getCurrentUser,
  getAuthToken,
} from "../services/auth";

import {
  startSupportConversation,
  getSupportConversations,
  getSupportMessages,
  sendSupportMessage,
  markSupportMessagesRead,
  updateSupportStatus,
} from "../services/support";

// ==========================================
// CONFIGURATION
// ==========================================
const REFRESH_INTERVAL = 5000;

// ==========================================
// HELPERS
// ==========================================
function formatTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ==========================================
// HOST-ADMIN SUPPORT INBOX
// ==========================================
export default function SupportInbox() {
  const user = getCurrentUser();
  const token = getAuthToken();

  const isHost = user?.role === "host";
  const isAdmin = user?.role === "admin";

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const [activeConversation, setActiveConversation] =
    useState(null);

  const [messages, setMessages] = useState([]);

  const [subject, setSubject] = useState("");
  const [draft, setDraft] = useState("");

  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingMessages, setLoadingMessages] =
    useState(false);

  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [updatingStatus, setUpdatingStatus] =
    useState(false);

  const [inboxError, setInboxError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [actionError, setActionError] = useState("");

  // Prevent overlapping background requests.
  const inboxRefreshingRef = useRef(false);
  const chatRefreshingRef = useRef(false);

  // Track the selected conversation to avoid
  // applying responses from an older selection.
  const selectedIdRef = useRef(null);

  // ==========================================
  // LOAD SUPPORT INBOX
  // ==========================================
  const loadInbox = useCallback(async () => {
    if (!token || (!isHost && !isAdmin)) {
      setLoadingInbox(false);
      return;
    }

    if (inboxRefreshingRef.current) return;

    inboxRefreshingRef.current = true;

    try {
      const data = await getSupportConversations(token);

      setConversations(data);
      setInboxError("");
    } catch (error) {
      setInboxError(
        error.message || "Unable to load support inbox."
      );
    } finally {
      inboxRefreshingRef.current = false;
      setLoadingInbox(false);
    }
  }, [token, isHost, isAdmin]);

  // ==========================================
  // AUTOMATICALLY REFRESH UNREAD MESSAGES
  // ==========================================
    useEffect(() => {
    // Schedule the initial inbox fetch.
    // Avoid triggering state updates synchronously
    // within the effect body.
    // (It used to be cancelled right away, so the inbox
    // stayed on "Loading…" until the first 5-second refresh.)
    const initialRefresh = window.setTimeout(() => {
      loadInbox();
    }, 0);

    // Refresh unread counts every 5 seconds.
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadInbox();
      }
    }, REFRESH_INTERVAL);

    // Refresh when the browser tab becomes active.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadInbox();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [loadInbox]);

  // ==========================================
  // AUTO-REFRESH OPEN CONVERSATION
  // ==========================================
  useEffect(() => {
    if (!selectedId || !token) return;

    let cancelled = false;

    async function refreshSelectedConversation() {
      if (
        document.visibilityState !== "visible" ||
        chatRefreshingRef.current
      ) {
        return;
      }

      chatRefreshingRef.current = true;

      try {
        const data = await getSupportMessages(
          selectedId,
          token
        );

        // Ignore responses from old conversations.
        if (
          cancelled ||
          selectedIdRef.current !== String(selectedId)
        ) {
          return;
        }

        // Update messages without clearing the draft.
        setMessages(data.messages);
        setActiveConversation(data.conversation);

        // Only mark the currently open chat as read.
        await markSupportMessagesRead(
          selectedId,
          token
        );

        if (
          !cancelled &&
          selectedIdRef.current === String(selectedId)
        ) {
          await loadInbox();
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            "Automatic support refresh failed:",
            error
          );
        }
      } finally {
        chatRefreshingRef.current = false;
      }
    }

    const intervalId = window.setInterval(
      refreshSelectedConversation,
      REFRESH_INTERVAL
    );

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refreshSelectedConversation();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [selectedId, token, loadInbox]);

  // ==========================================
  // LOAD SELECTED CONVERSATION
  // ==========================================
  async function openConversation(conversationId) {
    if (!token) return;

    const id = String(conversationId);

    selectedIdRef.current = id;
    setSelectedId(id);

    setActiveConversation(null);
    setMessages([]);

    setMessageError("");
    setActionError("");
    setLoadingMessages(true);

    try {
      const data = await getSupportMessages(
        conversationId,
        token
      );

      if (selectedIdRef.current !== id) return;

      setActiveConversation(data.conversation);
      setMessages(data.messages);

      await markSupportMessagesRead(
        conversationId,
        token
      );

      await loadInbox();
    } catch (error) {
      if (selectedIdRef.current === id) {
        setMessageError(
          error.message || "Unable to load messages."
        );
      }
    } finally {
      if (selectedIdRef.current === id) {
        setLoadingMessages(false);
      }
    }
  }

  // ==========================================
  // HOST: START SUPPORT CONVERSATION
  // ==========================================
  async function handleStartConversation(event) {
    event.preventDefault();

    if (!isHost || creating) return;

    if (!subject.trim()) {
      setActionError("Please enter a subject.");
      return;
    }

    setCreating(true);
    setActionError("");

    try {
      const result = await startSupportConversation(
        subject.trim(),
        token
      );

      const conversationId = result.conversation?.id;

      if (!conversationId) {
        throw new Error(
          "Support conversation ID was not returned."
        );
      }

      setSubject("");

      await loadInbox();
      await openConversation(conversationId);
    } catch (error) {
      setActionError(
        error.message || "Unable to contact admin."
      );
    } finally {
      setCreating(false);
    }
  }

  // ==========================================
  // HOST / ADMIN: SEND MESSAGE
  // ==========================================
  async function handleSend(event) {
    event.preventDefault();

    const messageText = draft.trim();

    if (
      !messageText ||
      !selectedId ||
      sending ||
      activeConversation?.status !== "open"
    ) {
      return;
    }

    setSending(true);
    setActionError("");

    try {
      await sendSupportMessage(
        selectedId,
        messageText,
        token
      );

      setDraft("");

      // Refresh the message history immediately.
      await openConversation(selectedId);
    } catch (error) {
      setActionError(
        error.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  }

  // ==========================================
  // ADMIN: CLOSE / REOPEN CONVERSATION
  // ==========================================
  async function handleStatusChange() {
    if (
      !isAdmin ||
      !selectedId ||
      !activeConversation ||
      updatingStatus
    ) {
      return;
    }

    const newStatus =
      activeConversation.status === "open"
        ? "closed"
        : "open";

    setUpdatingStatus(true);
    setActionError("");

    try {
      await updateSupportStatus(
        selectedId,
        newStatus,
        token
      );

      await openConversation(selectedId);
    } catch (error) {
      setActionError(
        error.message || "Unable to update status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  // ==========================================
  // ROLE-BASED ACCESS CHECK
  // ==========================================
  if (!user || !token || (!isHost && !isAdmin)) {
    return (
      <main style={{ padding: "32px 20px" }}>
        <h1>Support Inbox</h1>

        <p>
          Only hosts and administrators can access
          this page.
        </p>

        <Link to="/login">
          Go to Login
        </Link>
      </main>
    );
  }

  // ==========================================
  // RENDER SUPPORT INBOX
  // ==========================================
  return (
    <main
      className="support-inbox-page"
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "32px 20px",
      }}
    >
      <Link to={isAdmin ? "/admin" : "/host"}>
        ← Back to Dashboard
      </Link>

      <h1 style={{ marginTop: "20px" }}>
        {isAdmin
          ? "Admin Support Inbox"
          : "Contact Admin"}
      </h1>

      <p>
        {isAdmin
          ? "Read and respond to host inquiries."
          : "Contact the Insane Stays administration team about your listings or account."}
      </p>

      {/* ==================================
          HOST: CREATE CONVERSATION
      ================================== */}
      {isHost &&
        !loadingInbox &&
        !inboxError &&
        conversations.length === 0 && (
          <form
            onSubmit={handleStartConversation}
            style={{
              marginTop: "24px",
              marginBottom: "24px",
              padding: "20px",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              display: "grid",
              gap: "12px",
            }}
          >
            <h2>Start a Support Conversation</h2>

            <label htmlFor="supportSubject">
              What do you need help with?
            </label>

            <input
              id="supportSubject"
              type="text"
              value={subject}
              onChange={(event) =>
                setSubject(event.target.value)
              }
              placeholder="Example: Property listing approval"
              maxLength={255}
              required
              style={{
                padding: "12px",
                border: "1px solid var(--border-strong)",
                borderRadius: "8px",
              }}
            />

            <button
              type="submit"
              className="primary-btn"
              disabled={creating || !subject.trim()}
            >
              {creating
                ? "Opening conversation..."
                : "Contact Admin"}
            </button>

            {actionError && (
              <p
                role="alert"
                className="error-message"
              >
                {actionError}
              </p>
            )}
          </form>
        )}

      {/* ==================================
          MAIN SUPPORT LAYOUT
      ================================== */}
      <div
        className="support-layout"
        style={{
          display: "grid",
          gridTemplateColumns:
            "minmax(220px, 1fr) minmax(0, 2fr)",
          gap: "20px",
          alignItems: "start",
          marginTop: "24px",
        }}
      >
        {/* ==================================
            INBOX SIDEBAR
        ================================== */}
        <aside
          style={{
            border: "1px solid var(--border)",
            borderRadius: "12px",
            padding: "16px",
            minWidth: 0,
          }}
        >
          <h2>
            {isAdmin
              ? "Host Requests"
              : "My Support"}
          </h2>

          <button
            type="button"
            onClick={loadInbox}
            disabled={loadingInbox}
          >
            Refresh Inbox
          </button>

          {loadingInbox && (
            <p>Loading support conversations...</p>
          )}

          {inboxError && (
            <p
              role="alert"
              className="error-message"
            >
              {inboxError}
            </p>
          )}

          {!loadingInbox &&
            !inboxError &&
            conversations.length === 0 && (
              <p>No support conversations yet.</p>
            )}

          <div
            style={{
              display: "grid",
              gap: "10px",
              marginTop: "16px",
            }}
          >
            {conversations.map((conversation) => {
              const selected =
                String(conversation.id) ===
                String(selectedId);

              const unread =
                Number(conversation.unread_count) || 0;

              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() =>
                    openConversation(conversation.id)
                  }
                  aria-pressed={selected}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    border: selected
                      ? "2px solid var(--text)"
                      : "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "12px",
                    background: selected
                      ? "var(--surface-muted)"
                      : "var(--surface)",
                    color: "var(--text)",
                    cursor: "pointer",
                  }}
                >
                  <strong>
                    {conversation.subject}
                  </strong>

                  {isAdmin && (
                    <p style={{ margin: "6px 0" }}>
                      {conversation.host_name}
                    </p>
                  )}

                  <p style={{ margin: "6px 0" }}>
                    Status: {conversation.status}
                  </p>

                  {conversation.last_message && (
                    <p
                      style={{
                        fontSize: "13px",
                        color: "var(--text-muted)",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {conversation.last_message}
                    </p>
                  )}

                  {unread > 0 && (
                    <span
                      style={{
                        display: "inline-block",
                        marginTop: "8px",
                        padding: "5px 10px",
                        background: "#c62828",
                        color: "white",
                        fontSize: "12px",
                        fontWeight: "bold",
                        borderRadius: "20px",
                      }}
                    >
                      {unread} unread
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* ==================================
            CHAT PANEL
        ================================== */}
        <section
          style={{
            border: "1px solid var(--border)",
            borderRadius: "12px",
            overflow: "hidden",
            minWidth: 0,
          }}
        >
          {!selectedId ? (
            <div style={{ padding: "24px" }}>
              <h2>Select a Support Conversation</h2>

              <p>
                Choose a conversation to view messages.
              </p>
            </div>
          ) : (
            <>
              {/* CHAT HEADER */}
              <header
                style={{
                  padding: "18px",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <h2>
                  {conversations.find(
                    (item) =>
                      String(item.id) ===
                      String(selectedId)
                  )?.subject || "Support Conversation"}
                </h2>

                <p>
                  Status:{" "}
                  <strong>
                    {activeConversation?.status ||
                      "Loading"}
                  </strong>
                </p>

                {isAdmin && activeConversation && (
                  <button
                    type="button"
                    onClick={handleStatusChange}
                    disabled={updatingStatus}
                  >
                    {updatingStatus
                      ? "Updating..."
                      : activeConversation.status === "open"
                      ? "Close Conversation"
                      : "Reopen Conversation"}
                  </button>
                )}
              </header>

              {/* MESSAGE HISTORY */}
              <div
                aria-live="polite"
                style={{
                  padding: "20px",
                  minHeight: "350px",
                  maxHeight: "550px",
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {loadingMessages && (
                  <p>Loading messages...</p>
                )}

                {messageError && (
                  <p
                    role="alert"
                    className="error-message"
                  >
                    {messageError}
                  </p>
                )}

                {!loadingMessages &&
                  !messageError &&
                  messages.length === 0 && (
                    <p>
                      No messages yet. Start the conversation.
                    </p>
                  )}

                {!loadingMessages &&
                  !messageError &&
                  messages.map((message) => {
                    const mine =
                      String(message.sender_id) ===
                      String(user.id);

                    return (
                      <article
                        key={message.id}
                        style={{
                          alignSelf: mine
                            ? "flex-end"
                            : "flex-start",
                          maxWidth: "80%",
                          background: message.is_automated
                            ? "var(--info-bg)"
                            : mine
                              ? "var(--success-bg)"
                              : "var(--surface-muted)",
                          color: "var(--text)",
                          borderRadius: "14px",
                          padding: "12px 16px",
                          overflowWrap: "anywhere",
                        }}
                      >
                        <strong>
                          {mine
                            ? "You"
                            : message.sender_name ||
                              (message.sender_role ===
                              "admin"
                                ? "Admin"
                                : "Host")}
                        </strong>

                        {/* Posted by the app (listing submitted
                            or approved), not typed by a person. */}
                        {message.is_automated && (
                          <span className="support-auto-tag">
                            Automatic
                          </span>
                        )}

                        <p
                          style={{
                            margin: "8px 0",
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {message.message_text}
                        </p>

                        <small>
                          {formatTime(
                            message.created_at
                          )}
                        </small>
                      </article>
                    );
                  })}
              </div>

              {/* SEND MESSAGE FORM */}
              <form
                onSubmit={handleSend}
                style={{
                  padding: "18px",
                  borderTop: "1px solid var(--border)",
                  display: "grid",
                  gap: "12px",
                }}
              >
                {actionError && (
                  <p
                    role="alert"
                    className="error-message"
                  >
                    {actionError}
                  </p>
                )}

                {activeConversation?.status ===
                "closed" ? (
                  <p>
                    This conversation is closed.
                    An admin must reopen it before
                    new messages can be sent.
                  </p>
                ) : (
                  <>
                    <label htmlFor="supportMessage">
                      Write a message
                    </label>

                    <textarea
                      id="supportMessage"
                      value={draft}
                      onChange={(event) =>
                        setDraft(event.target.value)
                      }
                      placeholder="Type your message..."
                      rows={3}
                      maxLength={2000}
                      disabled={
                        sending ||
                        loadingMessages ||
                        !activeConversation ||
                        !!messageError
                      }
                      style={{
                        padding: "12px",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "8px",
                        resize: "vertical",
                        width: "100%",
                        boxSizing: "border-box",
                      }}
                    />

                    <div
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        alignItems: "center",
                        gap: "12px",
                      }}
                    >
                      <small>
                        {draft.length}/2000
                      </small>

                      <button
                        type="submit"
                        className="primary-btn"
                        disabled={
                          sending ||
                          !draft.trim() ||
                          !activeConversation ||
                          !!messageError
                        }
                      >
                        {sending
                          ? "Sending..."
                          : "Send Message"}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
