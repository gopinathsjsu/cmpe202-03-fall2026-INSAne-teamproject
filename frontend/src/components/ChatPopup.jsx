import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  MessageCircle,
  MessageSquare,
  X,
} from "lucide-react";

import {
  getAuthToken,
  getCurrentUser,
} from "../services/auth";

import { getConversations } from "../services/messages";

// ==========================================
// CONFIGURATION
// ==========================================
const REFRESH_INTERVAL_MS = 5000;

// ==========================================
// GET THE OTHER PERSON'S NAME
// ==========================================
function getOtherPerson(conversation, role) {
  if (role === "host") {
    return conversation.customer_name || "Customer";
  }

  return conversation.host_name || "Host";
}

// ==========================================
// GET UNREAD MESSAGE COUNT
// ==========================================
function getUnreadCount(conversation) {
  const count = Number(conversation.unread_count);

  return Number.isFinite(count)
    ? Math.max(0, count)
    : 0;
}

// ==========================================
// GET LAST MESSAGE PREVIEW
// ==========================================
function getMessagePreview(conversation, userId) {
  if (!conversation.last_message) {
    return "No messages yet";
  }

  const lastFromMe =
    conversation.last_sender_id != null &&
    String(conversation.last_sender_id) ===
      String(userId);

  return `${
    lastFromMe ? "You: " : ""
  }${conversation.last_message}`;
}

// ==========================================
// FORMAT MESSAGE TIME
// ==========================================
function formatMessageTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const today = new Date();

  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  if (sameDay) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// ==========================================
// CHAT POPUP COMPONENT
// ==========================================
export default function ChatPopup() {
  const navigate = useNavigate();
  const location = useLocation();

  const user = getCurrentUser();
  const token = getAuthToken();

  const userId = user?.id;
  const role = user?.role;

  // ==========================================
  // STATE
  // ==========================================
  const [isOpen, setIsOpen] = useState(false);

  const [conversations, setConversations] =
    useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  // ==========================================
  // AUTOMATICALLY REFRESH CONVERSATIONS
  // ==========================================
  useEffect(() => {
    if (
      !token ||
      !userId ||
      !["customer", "host"].includes(role)
    ) {
      return;
    }

    let cancelled = false;
    let refreshing = false;

    async function refreshConversations() {
      if (
        cancelled ||
        refreshing ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      refreshing = true;

      try {
        const data = await getConversations(token);

        if (cancelled) return;

        setConversations(data);
        setError("");
      } catch (err) {
        if (cancelled) return;

        setError(
          err.message ||
            "Unable to refresh conversations."
        );
      } finally {
        refreshing = false;

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    // Load conversations after mounting.
    const initialTimer = window.setTimeout(
      refreshConversations,
      0
    );

    // Automatically refresh every 5 seconds.
    const intervalId = window.setInterval(
      refreshConversations,
      REFRESH_INTERVAL_MS
    );

    // Refresh when returning to the browser tab.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refreshConversations();
      }
    }

    function handleWindowFocus() {
      refreshConversations();
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "focus",
      handleWindowFocus
    );

    return () => {
      cancelled = true;

      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "focus",
        handleWindowFocus
      );
    };
  }, [token, userId, role, location.pathname]);

  // ==========================================
  // AUTHENTICATION CHECK
  // ==========================================
  if (
    !user ||
    !token ||
    !["customer", "host"].includes(role)
  ) {
    return null;
  }

  // ==========================================
  // CALCULATE TOTAL UNREAD MESSAGES
  // ==========================================
  const totalUnread = conversations.reduce(
    (total, conversation) =>
      total + getUnreadCount(conversation),
    0
  );

  // ==========================================
  // SORT CONVERSATIONS
  // Unread first, then newest messages.
  // ==========================================
  const sortedConversations = [
    ...conversations,
  ].sort((a, b) => {
    const unreadDifference =
      getUnreadCount(b) - getUnreadCount(a);

    if (unreadDifference !== 0) {
      return unreadDifference;
    }

    const timeA = new Date(
      a.last_message_at || a.updated_at || 0
    ).getTime();

    const timeB = new Date(
      b.last_message_at || b.updated_at || 0
    ).getTime();

    return (timeB || 0) - (timeA || 0);
  });

  // ==========================================
  // OPEN SELECTED CONVERSATION
  // ==========================================
  function openConversation(conversationId) {
    setIsOpen(false);

    navigate(
      `/messages?conversation=${encodeURIComponent(
        conversationId
      )}`
    );
  }

  // ==========================================
  // OPEN ALL MESSAGES
  // ==========================================
  function openAllMessages() {
    setIsOpen(false);
    navigate("/messages");
  }

  // ==========================================
  // RENDER CHAT POPUP
  // ==========================================
  return (
    <div
      className="floating-chat-widget"
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: 9999,
        width: isOpen
          ? "min(370px, calc(100vw - 32px))"
          : "auto",
        maxWidth: "calc(100vw - 32px)",
      }}
    >
      {/* ======================================
          CHAT POPUP PANEL
      ====================================== */}
      {isOpen && (
        <section
          aria-label="Message notifications"
          style={{
            marginBottom: "12px",
            background: "#ffffff",
            borderRadius: "16px",
            border: "1px solid #e5e7eb",
            boxShadow:
              "0 12px 40px rgba(0, 0, 0, 0.18)",
            overflow: "hidden",
            color: "#111827",
          }}
        >
          {/* ==================================
              HEADER
          ================================== */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#ff385c",
              padding: "16px",
              color: "#ffffff",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <MessageSquare
                size={20}
                aria-hidden="true"
              />

              <strong>
                {role === "host"
                  ? "Host Messages"
                  : "Messages"}
              </strong>

              {totalUnread > 0 && (
                <span
                  style={{
                    fontSize: "12px",
                    background:
                      "rgba(255, 255, 255, 0.2)",
                    padding: "4px 8px",
                    borderRadius: "999px",
                  }}
                >
                  {totalUnread} unread
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat popup"
              style={{
                background: "transparent",
                border: "none",
                color: "#ffffff",
                padding: "4px",
                cursor: "pointer",
                display: "flex",
              }}
            >
              <X
                size={20}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* ==================================
              CONVERSATION LIST
          ================================== */}
          <div
            style={{
              maxHeight: "350px",
              overflowY: "auto",
              background: "#ffffff",
            }}
          >
            {loading && (
              <p
                style={{
                  padding: "20px",
                  color: "#6b7280",
                  textAlign: "center",
                }}
              >
                Loading conversations...
              </p>
            )}

            {error && (
              <p
                role="alert"
                style={{
                  padding: "14px 16px",
                  color: "#b91c1c",
                  fontSize: "13px",
                }}
              >
                {error}
              </p>
            )}

            {/* NO CONVERSATIONS */}
            {!loading &&
              !error &&
              sortedConversations.length === 0 && (
                <div
                  style={{
                    padding: "28px 20px",
                    textAlign: "center",
                    color: "#6b7280",
                  }}
                >
                  <MessageCircle
                    size={32}
                    aria-hidden="true"
                  />

                  <p
                    style={{
                      marginTop: "12px",
                    }}
                  >
                    No conversations yet.
                  </p>
                </div>
              )}

            {/* CONVERSATION ITEMS */}
            {!loading &&
              sortedConversations.map(
                (conversation) => {
                  const unread = getUnreadCount(
                    conversation
                  );

                  const person = getOtherPerson(
                    conversation,
                    role
                  );

                  const preview = getMessagePreview(
                    conversation,
                    userId
                  );

                  const messageTime =
                    formatMessageTime(
                      conversation.last_message_at ||
                        conversation.updated_at
                    );

                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      onClick={() =>
                        openConversation(
                          conversation.id
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "14px 16px",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        textAlign: "left",
                        border: "none",
                        borderBottom:
                          "1px solid #f1f1f1",
                        background:
                          unread > 0
                            ? "#fff7f9"
                            : "#ffffff",
                        color: "#111827",
                        cursor: "pointer",
                      }}
                    >
                      {/* AVATAR */}
                      <span
                        aria-hidden="true"
                        style={{
                          width: "42px",
                          height: "42px",
                          borderRadius: "50%",
                          background: "#ffe4e9",
                          color: "#ff385c",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          fontWeight: 700,
                          fontSize: "16px",
                        }}
                      >
                        {person
                          .trim()
                          .charAt(0)
                          .toUpperCase() || "?"}
                      </span>

                      {/* CONVERSATION INFORMATION */}
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          display: "block",
                        }}
                      >
                        <span
                          style={{
                            display: "flex",
                            justifyContent:
                              "space-between",
                            gap: "8px",
                            alignItems: "center",
                          }}
                        >
                          <strong
                            style={{
                              fontSize: "14px",
                              overflow: "hidden",
                              textOverflow:
                                "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {person}
                          </strong>

                          <small
                            style={{
                              color: "#6b7280",
                              fontSize: "11px",
                              flexShrink: 0,
                            }}
                          >
                            {messageTime}
                          </small>
                        </span>

                        <span
                          style={{
                            display: "block",
                            fontSize: "12px",
                            color: "#6b7280",
                            marginTop: "3px",
                            overflow: "hidden",
                            whiteSpace: "nowrap",
                            textOverflow:
                              "ellipsis",
                          }}
                        >
                          {conversation.property_title ||
                            "Property"}
                        </span>

                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            marginTop: "5px",
                          }}
                        >
                          <small
                            style={{
                              color: "#4b5563",
                              fontSize: "12px",
                              flex: 1,
                              minWidth: 0,
                              overflow: "hidden",
                              textOverflow:
                                "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {preview}
                          </small>

                          {unread > 0 && (
                            <span
                              aria-label={`${unread} unread messages`}
                              style={{
                                background:
                                  "#ff385c",
                                color: "#ffffff",
                                borderRadius:
                                  "999px",
                                padding: "3px 7px",
                                fontSize: "11px",
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {unread}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                }
              )}
          </div>

          {/* ==================================
              FOOTER
          ================================== */}
          <div
            style={{
              padding: "12px",
              borderTop: "1px solid #e5e7eb",
              background: "#ffffff",
            }}
          >
            <button
              type="button"
              onClick={openAllMessages}
              style={{
                width: "100%",
                padding: "12px",
                border: "none",
                borderRadius: "9px",
                background: "#ff385c",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              View All Messages
            </button>
          </div>
        </section>
      )}

      {/* ======================================
          FLOATING CHAT BUTTON
      ====================================== */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <button
          type="button"
          onClick={() =>
            setIsOpen((previous) => !previous)
          }
          aria-expanded={isOpen}
          aria-label={
            isOpen
              ? "Close messages"
              : `Open messages, ${totalUnread} unread`
          }
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            background: "#ff385c",
            color: "#ffffff",
            border: "none",
            borderRadius: "999px",
            padding: "14px 18px",
            boxShadow:
              "0 6px 20px rgba(0, 0, 0, 0.2)",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <MessageCircle
            size={22}
            aria-hidden="true"
          />

          <span>Chat</span>

          {totalUnread > 0 && (
            <span
              style={{
                background: "#ffffff",
                color: "#ff385c",
                borderRadius: "999px",
                padding: "3px 7px",
                fontSize: "12px",
                fontWeight: 700,
                minWidth: "22px",
                textAlign: "center",
              }}
            >
              {totalUnread > 99
                ? "99+"
                : totalUnread}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
