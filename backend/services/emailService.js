// ==========================================
// EMAIL (Amazon SES)
// Turned on by setting SES_FROM_EMAIL to an address
// verified in Amazon SES. On EC2 the AWS SDK uses the
// instance role, so no keys go in the app settings.
//
//   SES_FROM_EMAIL  e.g. "Insane Stays <no-reply@yourdomain.com>"
//   SES_REGION      optional, defaults to AWS_REGION or us-west-2
//   APP_URL         optional, the site address used in links;
//                   defaults to the first https FRONTEND_URL
//
// Without SES_FROM_EMAIL, nothing is sent and password
// resets wait for an admin to approve them instead.
// ==========================================

let client = null;

function getAppUrl() {
  const candidates = [
    process.env.APP_URL,
    ...String(process.env.FRONTEND_URL || "").split(","),
  ]
    .map((value) => (value || "").trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return (
    candidates.find((url) => url.startsWith("https://")) ||
    candidates[0] ||
    null
  );
}

function isEmailConfigured() {
  return Boolean(process.env.SES_FROM_EMAIL && getAppUrl());
}

function getClient() {
  if (!client) {
    const { SESv2Client } = require("@aws-sdk/client-sesv2");
    client = new SESv2Client({
      region:
        process.env.SES_REGION || process.env.AWS_REGION || "us-west-2",
    });
  }
  return client;
}

async function sendEmail({ to, subject, text, html }) {
  const { SendEmailCommand } = require("@aws-sdk/client-sesv2");

  await getClient().send(
    new SendEmailCommand({
      FromEmailAddress: process.env.SES_FROM_EMAIL,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: {
            Text: { Data: text, Charset: "UTF-8" },
            Html: { Data: html, Charset: "UTF-8" },
          },
        },
      },
    })
  );
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendPasswordResetEmail({ to, name, link, minutes }) {
  const greeting = name ? `Hi ${name},` : "Hi,";

  const text = [
    greeting,
    "",
    "We got a request to reset the password for your Insane Stays account.",
    `Use this link to choose a new password. It works for ${minutes} minutes and can only be used once:`,
    "",
    link,
    "",
    "If you didn't ask for this, you can ignore this email. Your password won't change.",
    "",
    "— Insane Stays",
  ].join("\n");

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#222">
  <h2 style="color:#e9465f;margin:0 0 16px">Reset your password</h2>
  <p>${escapeHtml(greeting)}</p>
  <p>We got a request to reset the password for your Insane Stays account.
     This link works for ${minutes} minutes and can only be used once.</p>
  <p style="margin:24px 0">
    <a href="${escapeHtml(link)}"
       style="background:#e9465f;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">
      Choose a new password
    </a>
  </p>
  <p style="font-size:13px;color:#666">If the button doesn't work, copy this link into your browser:<br>
     <span style="word-break:break-all">${escapeHtml(link)}</span></p>
  <p style="font-size:13px;color:#666">If you didn't ask for this, ignore this email. Your password won't change.</p>
</div>`;

  await sendEmail({
    to,
    subject: "Reset your Insane Stays password",
    text,
    html,
  });
}

// A short notice with an optional button, e.g. "Your listing
// was approved". `lines` are plain-text paragraphs.
async function sendNotificationEmail({ to, name, subject, heading, lines, buttonLabel, buttonPath }) {
  const greeting = name ? `Hi ${name},` : "Hi,";
  const link = buttonPath ? `${getAppUrl()}${buttonPath}` : null;

  const text = [
    greeting,
    "",
    ...lines.flatMap((line) => [line, ""]),
    ...(link ? [`${buttonLabel}: ${link}`, ""] : []),
    "— Insane Stays",
  ].join("\n");

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#222">
  <h2 style="color:#e9465f;margin:0 0 16px">${escapeHtml(heading)}</h2>
  <p>${escapeHtml(greeting)}</p>
  ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n  ")}
  ${
    link
      ? `<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#e9465f;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(buttonLabel)}</a></p>`
      : ""
  }
  <p style="font-size:13px;color:#666">— Insane Stays</p>
</div>`;

  await sendEmail({ to, subject, text, html });
}

module.exports = {
  getAppUrl,
  isEmailConfigured,
  sendPasswordResetEmail,
  sendNotificationEmail,
};
