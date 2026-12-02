
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  MessageCircle,
  RefreshCw,
  Search,
  SendHorizontal,
  X,
} from "lucide-react";

import {
  getAuthToken,
  getCurrentUser,
} from "../services/auth";

import {
  getConversations,
  getMessages,
  sendMessage,
  markMessagesRead,
  searchMessages,
} from "../services/messages";

const MAX_MESSAGE_LENGTH = 2000;
const SHOW_COUNTER_AT = 1800;
const SEARCH_MIN_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 250;

// ==========================================
// SEARCH HELPERS
// ==========================================
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Wrap every case-insensitive match of `term` in <mark>.
function highlightText(text, term) {
  if (!text || !term) return text;

  const parts = String(text).split(
    new RegExp(`(${escapeRegExp(term)})`, "gi")
  );

  if (parts.length === 1) return text;

  const lowerTerm = term.toLowerCase();

  return parts.map((part, index) =>
    part.toLowerCase() === lowerTerm ? (
      <mark key={index} className="search-hit">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

// Short excerpt centred on the first match.
function makeSnippet(text, term, before = 30, after = 70) {
  const value = String(text || "").replace(/\s+/g, " ");
  const index = value.toLowerCase().indexOf(term.toLowerCase());

  if (index === -1) return value.slice(0, before + after);

  let start = Math.max(0, index - before);
  let end = Math.min(
    value.length,
    index + term.length + after
  );

  // Don't cut words in half at either edge.
  if (start > 0) {
    const space = value.indexOf(" ", start);
    if (space !== -1 && space < index) start = space + 1;
  }

  if (end < value.length) {
    const space = value.lastIndexOf(" ", end);
    if (space > index + term.length) end = space;
  }

  return `${start > 0 ? "…" : ""}${value.slice(start, end)}${
    end < value.length ? "…" : ""
  }`;
}

function includesTerm(value, term) {
  return String(value || "")
    .toLowerCase()
    .includes(term.toLowerCase());
}

// ==========================================
// HELPERS
// ==========================================
function toDate(value) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// "3:04 PM"
function formatClockTime(value) {
  const date = toDate(value);
  if (!date) return "";

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// Inbox list: time if today, otherwise "Nov 28".
function formatListTime(value) {
  const date = toDate(value);
  if (!date) return "";

  if (isSameDay(date, new Date())) {
    return formatClockTime(value);
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Divider in the chat: "Today", "Yesterday", or "Thu, Nov 28".
function formatDayLabel(date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (isSameDay(date, today)) return "Today";
  if (isSameDay(date, yesterday)) return "Yesterday";

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() === today.getFullYear()
        ? undefined
        : "numeric",
  });
}

function getOtherPerson(conversation, role) {
  if (role === "host") {
    return conversation.customer_name || "Customer";
  }

  return conversation.host_name || "Host";
}

function getInitial(name) {
  return (name || "?").trim().charAt(0).toUpperCase() || "?";
}

// ==========================================
// MESSAGES PAGE
// ==========================================
export default function Messages() {
  const user = getCurrentUser();
  const token = getAuthToken();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const selectedId = searchParams.get("conversation");

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);

  const [activeConversation, setActiveConversation] =
    useState(null);

  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingMessages, setLoadingMessages] =
    useState(false);

  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");

  const [inboxError, setInboxError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [sendError, setSendError] = useState("");

  const historyRef = useRef(null);
  const searchInputRef = useRef(null);

  // Search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState({
    term: "",
    results: [],
    error: "",
  });
  const [targetMessageId, setTargetMessageId] =
    useState(null);

  const searchTerm = searchOpen ? searchQuery.trim() : "";
  const isSearching = searchTerm.length >= SEARCH_MIN_LENGTH;
  const searchPending =
    isSearching && searchResults.term !== searchTerm;

  // ==========================================
  // LOAD INBOX
  // ==========================================
  const loadInbox = useCallback(async () => {
    if (!token) {
      setLoadingInbox(false);
      return;
    }

    try {
      const data = await getConversations(token);
      setConversations(data);
      setInboxError("");
    } catch (error) {
      setInboxError(
        error.message || "Unable to load inbox."
      );
    } finally {
      setLoadingInbox(false);
    }
  }, [token]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  // ==========================================
  // LOAD SELECTED CONVERSATION
  // ==========================================
  const loadSelectedMessages = useCallback(
    async (conversationId) => {
      if (!token || !conversationId) return;

      setLoadingMessages(true);
      setMessageError("");

      try {
        const data = await getMessages(
          conversationId,
          token
        );

        setActiveConversation(data.conversation);
        setMessages(data.messages);

        // Only mark messages read after loading.
        await markMessagesRead(
          conversationId,
          token
        );

        // Refresh unread counts.
        await loadInbox();
      } catch (error) {
        setMessageError(
          error.message || "Unable to load messages."
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [token, loadInbox]
  );

  useEffect(() => {
    if (!selectedId) {
      setActiveConversation(null);
      setMessages([]);
      return;
    }

    setActiveConversation(null);
    setMessages([]);

    loadSelectedMessages(selectedId);
  }, [selectedId, loadSelectedMessages]);

  // Keep the newest message in view, or the message
  // picked from search results.
  useEffect(() => {
    const history = historyRef.current;

    if (!history) return;

    if (targetMessageId) {
      const target = history.querySelector(
        `[data-message-id="${targetMessageId}"]`
      );

      if (target) {
        history.scrollTop =
          target.offsetTop -
          history.clientHeight / 2 +
          target.offsetHeight / 2;
        return;
      }
    }

    history.scrollTop = history.scrollHeight;
  }, [messages, loadingMessages, targetMessageId]);

  // ==========================================
  // SEARCH MESSAGES (debounced)
  // ==========================================
  useEffect(() => {
    if (!isSearching || !token) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const results = await searchMessages(
          searchTerm,
          token,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setSearchResults({
            term: searchTerm,
            results,
            error: "",
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setSearchResults({
            term: searchTerm,
            results: [],
            error: error.message || "Search failed.",
          });
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isSearching, searchTerm, token]);

  function openSearch() {
    setSearchOpen(true);
    // Focus after the input renders.
    setTimeout(() => searchInputRef.current?.focus(), 0);
  }

  function closeSearch() {
    setSearchOpen(false);
    setSearchQuery("");
    setTargetMessageId(null);
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSearch();
    }
  }

  // ==========================================
  // CHANGE CONVERSATION
  // ==========================================
  function selectConversation(id, messageId = null) {
    setTargetMessageId(messageId);

    if (String(id) === String(selectedId)) {
      return;
    }

    setDraft("");
    setSendError("");

    // Replace instead of push, so switching conversations
    // doesn't fill history: the browser's Back button leaves
    // the inbox instead of stepping through past chats.
    setSearchParams(
      { conversation: String(id) },
      { replace: true }
    );
  }

  // ==========================================
  // SEND MESSAGE
  // ==========================================
  async function handleSend(event) {
    event.preventDefault();

    const text = draft.trim();

    if (!text || !selectedId || sending) {
      return;
    }

    setSendError("");
    setSending(true);
    setTargetMessageId(null);

    try {
      await sendMessage(
        selectedId,
        text,
        token
      );

      setDraft("");

      await loadSelectedMessages(selectedId);
    } catch (error) {
      setSendError(
        error.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  }

  // Enter sends, Shift+Enter adds a new line.
  function handleComposerKeyDown(event) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  // ==========================================
  // AUTHENTICATION CHECK
  // ==========================================
  if (
    !user ||
    !token ||
    !["customer", "host"].includes(user.role)
  ) {
    return (
      <main className="messages-page">
        <div className="messages-empty messages-empty--page">
          <MessageCircle size={40} aria-hidden="true" />
          <h1>Messages</h1>

          <p>
            Please log in as a customer or host
            to access messaging.
          </p>

          <Link to="/login" className="primary-btn">
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  const currentConversation =
    conversations.find(
      (item) => String(item.id) === String(selectedId)
    );

  const otherPerson = currentConversation
    ? getOtherPerson(currentConversation, user.role)
    : "";

  const composerDisabled =
    sending ||
    loadingMessages ||
    !activeConversation ||
    !!messageError;

  const matchingConversations = isSearching
    ? conversations.filter(
        (conversation) =>
          includesTerm(
            getOtherPerson(conversation, user.role),
            searchTerm
          ) ||
          includesTerm(conversation.property_title, searchTerm) ||
          includesTerm(conversation.last_message, searchTerm)
      )
    : conversations;

  function renderConversation(conversation) {
    const selected =
      String(conversation.id) === String(selectedId);

    const unread = Number(conversation.unread_count) || 0;

    const name = getOtherPerson(conversation, user.role);

    const lastFromMe =
      conversation.last_sender_id != null &&
      String(conversation.last_sender_id) ===
        String(user.id);

    const preview = conversation.last_message
      ? `${lastFromMe ? "You: " : ""}${
          conversation.last_message
        }`
      : "No messages yet";

    const classes = [
      "conversation-item",
      selected && !targetMessageId && "is-active",
      unread > 0 && "is-unread",
    ]
      .filter(Boolean)
      .join(" ");

    const mark = (text) =>
      isSearching ? highlightText(text, searchTerm) : text;

    return (
      <button
        key={conversation.id}
        type="button"
        className={classes}
        onClick={() => selectConversation(conversation.id)}
        aria-pressed={selected}
      >
        <span className="messages-avatar" aria-hidden="true">
          {getInitial(name)}
        </span>

        <span className="conversation-body">
          <span className="conversation-top">
            <span className="conversation-name">
              {mark(name)}
            </span>

            <span className="conversation-time">
              {formatListTime(
                conversation.last_message_at ||
                  conversation.updated_at
              )}
            </span>
          </span>

          <span className="conversation-property">
            {mark(conversation.property_title)}
          </span>

          <span className="conversation-bottom">
            <span className="conversation-preview">
              {mark(preview)}
            </span>

            {unread > 0 && (
              <span
                className="unread-badge"
                aria-label={`${unread} unread messages`}
              >
                {unread}
              </span>
            )}
          </span>
        </span>
      </button>
    );
  }

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <main className="messages-page">
      <div className="messages-page-header">
        <h1>
          {user.role === "host"
            ? "Host Inbox"
            : "Messages"}
        </h1>

        <p>
          {user.role === "host"
            ? "View and reply to customer inquiries."
            : "Contact hosts and manage your conversations."}
        </p>
      </div>

      <div className="messages-layout">
        {/* ==================================
            CONVERSATION LIST
        ================================== */}
        <aside className="messages-sidebar">
          <div className="messages-sidebar-header">
            <h2>Conversations</h2>

            <div className="messages-sidebar-actions">
              <button
                type="button"
                className={`messages-icon-btn${
                  searchOpen ? " is-active" : ""
                }`}
                onClick={searchOpen ? closeSearch : openSearch}
                aria-label={
                  searchOpen ? "Close search" : "Search messages"
                }
                aria-expanded={searchOpen}
                aria-controls="messagesSearch"
                title={searchOpen ? "Close search" : "Search messages"}
              >
                <Search size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="messages-icon-btn"
                onClick={loadInbox}
                disabled={loadingInbox}
                aria-label="Refresh inbox"
                title="Refresh inbox"
              >
                <RefreshCw
                  size={16}
                  aria-hidden="true"
                  className={
                    loadingInbox ? "is-spinning" : undefined
                  }
                />
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="messages-search" role="search">
              <Search
                size={16}
                aria-hidden="true"
                className="messages-search-icon"
              />

              <input
                ref={searchInputRef}
                id="messagesSearch"
                type="search"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
                onKeyDown={handleSearchKeyDown}
                placeholder="Search keywords, names, listings..."
                aria-label="Search conversations and messages"
                maxLength={100}
                autoComplete="off"
              />

              {searchQuery && (
                <button
                  type="button"
                  className="messages-search-clear"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className="conversation-list">
            {isSearching ? (
              <>
                {matchingConversations.length > 0 && (
                  <>
                    <p className="search-section-label">
                      Conversations
                    </p>

                    {matchingConversations.map(renderConversation)}
                  </>
                )}

                <p className="search-section-label">
                  Messages
                </p>

                {searchPending && (
                  <p className="messages-muted">Searching...</p>
                )}

                {!searchPending && searchResults.error && (
                  <p role="alert" className="error-message">
                    {searchResults.error}
                  </p>
                )}

                {!searchPending &&
                  !searchResults.error &&
                  searchResults.results.length === 0 && (
                    <p className="messages-muted">
                      No messages contain “{searchTerm}”.
                    </p>
                  )}

                {!searchPending &&
                  searchResults.results.map((result) => {
                    const name = getOtherPerson(
                      result,
                      user.role
                    );
                    const fromMe =
                      String(result.sender_id) ===
                      String(user.id);
                    const active =
                      String(targetMessageId) ===
                      String(result.id);

                    return (
                      <button
                        key={result.id}
                        type="button"
                        className={`conversation-item search-result${
                          active ? " is-active" : ""
                        }`}
                        onClick={() =>
                          selectConversation(
                            result.conversation_id,
                            result.id
                          )
                        }
                      >
                        <span
                          className="messages-avatar messages-avatar--sm"
                          aria-hidden="true"
                        >
                          {getInitial(name)}
                        </span>

                        <span className="conversation-body">
                          <span className="conversation-top">
                            <span className="conversation-name">
                              {name}
                            </span>

                            <span className="conversation-time">
                              {formatListTime(result.created_at)}
                            </span>
                          </span>

                          <span className="conversation-property">
                            {result.property_title}
                          </span>

                          <span className="search-snippet">
                            {fromMe && "You: "}
                            {highlightText(
                              makeSnippet(
                                result.message_text,
                                searchTerm
                              ),
                              searchTerm
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
              </>
            ) : (
              <>
                {loadingInbox &&
                  conversations.length === 0 && (
                    <p className="messages-muted">
                      Loading conversations...
                    </p>
                  )}

                {inboxError && (
                  <p role="alert" className="error-message">
                    {inboxError}
                  </p>
                )}

                {!loadingInbox &&
                  !inboxError &&
                  conversations.length === 0 && (
                    <p className="messages-muted">
                      No conversations yet.
                    </p>
                  )}

                {conversations.map(renderConversation)}
              </>
            )}
          </div>
        </aside>

        {/* ==================================
            CHAT PANEL
        ================================== */}
        <section className="messages-chat-panel">
          {!selectedId ? (
            <div className="messages-empty">
              <MessageCircle size={40} aria-hidden="true" />
              <h2>Select a conversation</h2>

              <p>
                Choose a conversation from the list
                to view and reply to messages.
              </p>
            </div>
          ) : (
            <>
              {/* CHAT HEADER */}
              <header className="chat-header">
                <span
                  className="messages-avatar messages-avatar--lg"
                  aria-hidden="true"
                >
                  {getInitial(otherPerson)}
                </span>

                <div className="chat-header-text">
                  <h2>
                    {otherPerson ||
                      "Loading conversation..."}
                  </h2>

                  {currentConversation?.property_id ? (
                    <Link
                      to={`/properties/${currentConversation.property_id}`}
                      className="chat-header-property"
                    >
                      {currentConversation.property_title}
                    </Link>
                  ) : (
                    <span className="chat-header-property">
                      {currentConversation?.property_title}
                    </span>
                  )}
                </div>
              </header>

              {/* MESSAGE HISTORY */}
              <div
                ref={historyRef}
                className="messages-history"
                aria-live="polite"
              >
                {loadingMessages &&
                  messages.length === 0 && (
                    <p className="messages-muted messages-center">
                      Loading messages...
                    </p>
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
                    <p className="messages-muted messages-center">
                      No messages yet. Start the conversation!
                    </p>
                  )}

                {!messageError &&
                  messages.map((message, index) => {
                    const mine =
                      String(message.sender_id) ===
                      String(user.id);

                    const date = toDate(message.created_at);
                    const previous = toDate(
                      messages[index - 1]?.created_at
                    );

                    const showDivider =
                      date &&
                      (!previous || !isSameDay(date, previous));

                    return (
                      <div
                        key={message.id}
                        className="chat-row-group"
                      >
                        {showDivider && (
                          <div className="chat-day-divider">
                            <span>{formatDayLabel(date)}</span>
                          </div>
                        )}

                        <article
                          data-message-id={message.id}
                          className={`chat-row ${
                            mine ? "mine" : "theirs"
                          }${
                            String(message.id) ===
                            String(targetMessageId)
                              ? " is-target"
                              : ""
                          }`}
                        >
                          {!mine && (
                            <span className="visually-hidden">
                              {message.sender_name ||
                                "Participant"}
                              :
                            </span>
                          )}

                          <p className="chat-bubble">
                            {isSearching
                              ? highlightText(
                                  message.message_text,
                                  searchTerm
                                )
                              : message.message_text}
                          </p>

                          <time
                            className="chat-time"
                            dateTime={message.created_at}
                          >
                            {formatClockTime(
                              message.created_at
                            )}
                          </time>
                        </article>
                      </div>
                    );
                  })}
              </div>

              {/* SEND MESSAGE FORM */}
              <form
                onSubmit={handleSend}
                className="chat-composer"
              >
                {sendError && (
                  <p
                    role="alert"
                    className="error-message"
                  >
                    {sendError}
                  </p>
                )}

                <div className="chat-composer-box">
                  <textarea
                    id="messageText"
                    aria-label="Write a message"
                    value={draft}
                    onChange={(event) =>
                      setDraft(event.target.value)
                    }
                    onKeyDown={handleComposerKeyDown}
                    placeholder="Write a message..."
                    maxLength={MAX_MESSAGE_LENGTH}
                    rows={1}
                    disabled={composerDisabled}
                  />

                  <button
                    type="submit"
                    className="chat-send-btn"
                    aria-label={
                      sending ? "Sending" : "Send message"
                    }
                    title="Send (Enter)"
                    disabled={
                      sending ||
                      !draft.trim() ||
                      !activeConversation ||
                      !!messageError
                    }
                  >
                    <SendHorizontal
                      size={18}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="chat-composer-hint">
                  <span>
                    Enter to send · Shift+Enter for a new line
                  </span>

                  {draft.length >= SHOW_COUNTER_AT && (
                    <span
                      className={
                        draft.length >= MAX_MESSAGE_LENGTH
                          ? "is-limit"
                          : undefined
                      }
                    >
                      {draft.length}/{MAX_MESSAGE_LENGTH}
                    </span>
                  )}
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
