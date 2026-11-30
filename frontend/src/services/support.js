const API_URL = `${
  import.meta.env.VITE_API_URL || "http://localhost:5001"
}/api/support`;

// ==========================================
// HELPER: AUTHENTICATED SUPPORT REQUEST
// ==========================================

async function supportRequest(path, token, options = {}) {
  if (!token) {
    throw new Error("Please log in to access support.");
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Cannot connect to the support server.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Your session has expired. Please log in again."
      );
    }

    throw new Error(
      data.message || "Support request failed."
    );
  }

  return data;
}

// ==========================================
// HOST: START SUPPORT CONVERSATION
// ==========================================

export async function startSupportConversation(subject, token) {
  return supportRequest("/conversations", token, {
    method: "POST",
    body: JSON.stringify({ subject }),
  });
}

// ==========================================
// HOST / ADMIN: GET SUPPORT INBOX
// ==========================================

export async function getSupportConversations(token) {
  const data = await supportRequest("/conversations", token);

  return Array.isArray(data.conversations)
    ? data.conversations
    : [];
}

// ==========================================
// HOST / ADMIN: GET MESSAGES
// ==========================================

export async function getSupportMessages(conversationId, token) {
  const data = await supportRequest(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    token
  );

  return {
    conversation: data.conversation,
    messages: Array.isArray(data.messages)
      ? data.messages
      : [],
  };
}

// ==========================================
// HOST / ADMIN: SEND MESSAGE
// ==========================================

export async function sendSupportMessage(
  conversationId,
  messageText,
  token
) {
  if (
    typeof messageText !== "string" ||
    messageText.trim().length < 1 ||
    messageText.trim().length > 2000
  ) {
    throw new Error(
      "Message must contain 1 to 2000 characters."
    );
  }

  return supportRequest(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        messageText: messageText.trim(),
      }),
    }
  );
}

// ==========================================
// HOST / ADMIN: MARK MESSAGES READ
// ==========================================

export async function markSupportMessagesRead(
  conversationId,
  token
) {
  return supportRequest(
    `/conversations/${encodeURIComponent(conversationId)}/read`,
    token,
    {
      method: "PATCH",
    }
  );
}

// ==========================================
// ADMIN: UPDATE SUPPORT STATUS
// ==========================================

export async function updateSupportStatus(
  conversationId,
  status,
  token
) {
  if (!["open", "closed"].includes(status)) {
    throw new Error("Invalid support status.");
  }

  return supportRequest(
    `/conversations/${encodeURIComponent(conversationId)}/status`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}
