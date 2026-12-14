/* Contexta AI chatbot frontend. Each conversation keeps independent messages and requests. */

const $ = (id) => document.getElementById(id);
const app = document.querySelector(".app");
const main = $("main");
const chatBox = $("chat");
const messagesEl = $("messages");
const input = $("input");
const sendBtn = $("sendBtn");
const sidebar = $("sidebar");
const overlay = $("overlay");
const fileInput = $("fileInput");
const csrfToken = document.querySelector('meta[name="csrf-token"]').content;

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 14 * 1024 * 1024;
const supportedExtensions = new Set([
  "c", "cc", "cpp", "cs", "css", "csv", "go", "h", "html", "java", "js",
  "json", "log", "md", "pdf", "jpg", "jpeg", "png", "webp", "py", "rb",
  "rs", "sh", "sql", "ts", "tsx", "txt", "xml", "yaml", "yml",
]);
const conversations = new Map();
let activeConversationId = null;
let toastTimeout = null;

/* ---------- Markdown setup ---------- */
if (window.marked) marked.setOptions({ gfm: true, breaks: true });

function renderMarkdown(text) {
  const html = window.marked ? marked.parse(text) : text.replace(/[&<>"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  })[char]);
  const clean = window.DOMPurify ? DOMPurify.sanitize(html) : html;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = clean;
  wrapper.querySelectorAll("pre").forEach(enhanceCodeBlock);
  wrapper.querySelectorAll("a").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
  return wrapper;
}

function enhanceCodeBlock(pre) {
  const code = pre.querySelector("code");
  if (!code) return;
  const langClass = [...code.classList].find((item) => item.startsWith("language-"));
  const lang = langClass ? langClass.replace("language-", "") : "code";

  if (window.hljs) {
    try { hljs.highlightElement(code); } catch (error) { console.warn("Code highlighting failed.", error); }
  }

  const block = document.createElement("div");
  block.className = "code-block";
  const head = document.createElement("div");
  head.className = "code-head";
  const label = document.createElement("span");
  label.textContent = lang;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "code-copy";
  button.textContent = "Copy code";
  button.addEventListener("click", () => copyText(code.innerText, button, "Copy code"));
  head.append(label, button);

  pre.replaceWith(block);
  block.append(head, pre);
}

async function copyText(text, button, resetLabel) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied!";
  } catch (error) {
    console.warn("Clipboard write failed.", error);
    button.textContent = "Copy failed";
  }
  window.setTimeout(() => { button.textContent = resetLabel; }, 1600);
}

/* ---------- Conversations and rendering ---------- */
function createConversationId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function activeConversation() {
  return conversations.get(activeConversationId);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
}

function createLogo() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("thinking-logo");
  const rotor = document.createElementNS(svg.namespaceURI, "g");
  rotor.classList.add("star-rotor");
  const firstStar = document.createElementNS(svg.namespaceURI, "path");
  firstStar.setAttribute("d", "M25 8c2.4 12 4.7 16 15 21-10 2.3-14 6.3-16 22-2.6-12-6.3-16-17-19 10.7-3 15.5-8 18-24Z");
  firstStar.setAttribute("fill", "#f7fbff");
  const secondStar = document.createElementNS(svg.namespaceURI, "path");
  secondStar.setAttribute("d", "M43 15c1.7 8 3.8 10.6 11 13.2-7.4 1.8-10 4.5-11.8 13.2-1.6-7.5-4.1-10.4-12.1-12.5C38 26.8 40.9 23 43 15Z");
  secondStar.setAttribute("fill", "#9beeff");
  rotor.append(firstStar, secondStar);
  svg.append(rotor);
  return svg;
}

function renderConversationList() {
  const list = $("conversationList");
  list.replaceChildren();
  [...conversations.values()].reverse().forEach((conversation) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "conversation-item";
    if (conversation.id === activeConversationId) button.classList.add("is-active");
    button.setAttribute("aria-current", conversation.id === activeConversationId ? "page" : "false");

    const title = document.createElement("span");
    title.className = "conversation-title";
    title.textContent = conversation.title;
    button.append(title);
    if (conversation.pending) {
      const pending = document.createElement("span");
      pending.className = "conversation-pending";
      pending.setAttribute("aria-label", "Response in progress");
      button.append(pending);
    }

    button.addEventListener("click", () => switchConversation(conversation.id));
    list.append(button);
  });
  $("clearChatBtn").disabled = !activeConversation() || activeConversation().pending;
  renderComposerState();
}

function renderComposerState() {
  const conversation = activeConversation();
  if (!conversation) {
    sendBtn.disabled = true;
    return;
  }
  const tray = $("attachmentTray");
  tray.replaceChildren();
  conversation.files.forEach((file, index) => {
    const chip = document.createElement("span");
    chip.className = "attachment-chip";
    const name = document.createElement("span");
    name.className = "attachment-name";
    name.textContent = file.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "attachment-remove";
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      conversation.files.splice(index, 1);
      renderComposerState();
    });
    chip.append(name, remove);
    tray.append(chip);
  });
  tray.hidden = conversation.files.length === 0;
  sendBtn.disabled = conversation.pending || (!input.value.trim() && conversation.files.length === 0);
}

function scrollToBottom() {
  chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: "smooth" });
}

function renderMessage(message) {
  const row = document.createElement("div");
  row.className = `msg ${message.role === "error" ? "ai error" : message.role}`;

  const avatar = document.createElement("div");
  avatar.className = message.role === "user" ? "avatar" : "avatar contexta-avatar";
  if (message.role === "user") {
    avatar.textContent = "You";
  } else {
    avatar.append(createLogo());
  }

  const column = document.createElement("div");
  column.className = "bubble-col";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (message.role === "ai") {
    bubble.append(renderMarkdown(message.text));
  } else {
    bubble.textContent = message.text;
  }
  if (message.attachments && message.attachments.length) {
    const attachments = document.createElement("div");
    attachments.className = "msg-attachments";
    message.attachments.forEach((filename) => {
      const chip = document.createElement("span");
      chip.className = "msg-attachment";
      chip.textContent = filename;
      attachments.append(chip);
    });
    bubble.append(attachments);
  }
  column.append(bubble);

  if (message.role === "ai") {
    const actions = document.createElement("div");
    actions.className = "msg-actions";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-btn";
    copy.textContent = "Copy response";
    copy.addEventListener("click", () => copyText(message.text, copy, "Copy response"));
    actions.append(copy);
    column.append(actions);
  }

  row.append(avatar, column);
  messagesEl.append(row);
}

function renderTyping() {
  const row = document.createElement("div");
  row.className = "msg ai is-thinking";
  const avatar = document.createElement("div");
  avatar.className = "avatar contexta-avatar";
  avatar.append(createLogo());
  const column = document.createElement("div");
  column.className = "bubble-col";
  const bubble = document.createElement("div");
  bubble.className = "bubble thinking-bubble";
  const emblem = document.createElement("span");
  emblem.className = "thinking-emblem";
  emblem.append(createLogo());
  const label = document.createElement("span");
  label.textContent = "Contexta is thinking…";
  bubble.append(emblem, label);
  column.append(bubble);
  row.append(avatar, column);
  messagesEl.append(row);
}

function renderConversation() {
  const conversation = activeConversation();
  messagesEl.replaceChildren();
  main.classList.toggle("has-messages", Boolean(conversation && conversation.messages.length));
  if (conversation) {
    conversation.messages.forEach(renderMessage);
    if (conversation.pending) renderTyping();
  }
  renderComposerState();
  scrollToBottom();
}

function saveDraft() {
  const conversation = activeConversation();
  if (conversation) conversation.draft = input.value;
}

function switchConversation(id) {
  if (!conversations.has(id) || id === activeConversationId) {
    closeSidebar();
    return;
  }
  saveDraft();
  activeConversationId = id;
  input.value = activeConversation().draft;
  autoResize();
  renderConversationList();
  renderConversation();
  closeSidebar();
}

function newConversation() {
  saveDraft();
  const conversation = {
    id: createConversationId(),
    title: "New chat",
    messages: [],
    pending: false,
    draft: "",
    files: [],
  };
  conversations.set(conversation.id, conversation);
  activeConversationId = conversation.id;
  input.value = "";
  autoResize();
  renderConversationList();
  renderConversation();
  closeSidebar();
  input.focus();
}

/* ---------- Sending and clearing ---------- */
async function sendMessage(text = input.value) {
  const conversation = activeConversation();
  if (!conversation || conversation.pending) return;

  const messageText = String(text).trim();
  if (!messageText && conversation.files.length === 0) return;
  const attachments = conversation.files.slice();
  const shownText = messageText || "Please analyze the attached file(s).";
  conversation.messages.push({
    role: "user",
    text: shownText,
    attachments: attachments.map((file) => file.name),
  });
  if (conversation.title === "New chat") {
    conversation.title = (messageText || attachments[0].name).slice(0, 34);
    if ((messageText || attachments[0].name).length > 34) conversation.title += "…";
  }
  conversation.draft = "";
  conversation.files = [];
  conversation.pending = true;
  input.value = "";
  fileInput.value = "";
  autoResize();
  renderConversationList();
  renderConversation();
  renderConversationList();

  try {
    const formData = new FormData();
    formData.append("conversation_id", conversation.id);
    formData.append("message", messageText);
    attachments.forEach((file) => formData.append("files", file, file.name));
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
      body: formData,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      const fallback = response.ok
        ? "The assistant returned an unexpected response. Please try again."
        : `The request failed (HTTP ${response.status}). Please try again.`;
      conversation.messages.push({ role: "error", text: data.error || fallback });
    } else if (typeof data.reply === "string" && data.reply) {
      conversation.messages.push({ role: "ai", text: data.reply });
    } else {
      conversation.messages.push({ role: "error", text: "The assistant returned an empty response. Please try again." });
    }
  } catch (error) {
    console.error("Chat request failed.", error);
    conversation.messages.push({
      role: "error",
      text: "Could not reach the server. Make sure `python chat.py` is running and try again.",
    });
  } finally {
    conversation.pending = false;
    renderConversationList();
    if (conversation.id === activeConversationId) renderConversation();
  }
}

async function clearConversation() {
  const conversation = activeConversation();
  if (!conversation || conversation.pending) return;
  try {
    const response = await fetch("/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
      body: JSON.stringify({ conversation_id: conversation.id }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      throw new Error(data.error || `The request failed (HTTP ${response.status}).`);
    }
    conversation.title = "New chat";
    conversation.messages = [];
    conversation.draft = "";
    conversation.files = [];
    input.value = "";
    autoResize();
    renderConversationList();
    renderConversation();
    input.focus();
  } catch (error) {
    console.error("Could not clear conversation.", error);
    showToast(error.message || "Could not clear this conversation. Please try again.");
  }
}

/* ---------- Input and uploads ---------- */
function autoResize() {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
}

function addFiles(fileList) {
  const conversation = activeConversation();
  if (!conversation) return;
  const additions = Array.from(fileList);
  for (const file of additions) {
    const extension = file.name.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
    if (!supportedExtensions.has(extension)) {
      showToast(`${file.name}: this file type is not supported.`);
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      showToast(`${file.name}: files must be 10 MB or smaller.`);
      continue;
    }
    if (conversation.files.length >= MAX_FILES) {
      showToast(`Attach up to ${MAX_FILES} files at a time.`);
      break;
    }
    const totalBytes = conversation.files.reduce((total, current) => total + current.size, 0) + file.size;
    if (totalBytes > MAX_TOTAL_BYTES) {
      showToast("Attachments must be 14 MB or smaller in total.");
      continue;
    }
    conversation.files.push(file);
  }
  renderComposerState();
}

input.addEventListener("input", () => {
  autoResize();
  saveDraft();
  renderComposerState();
});
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});
$("composer").addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage();
});
$("attachBtn").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => sendMessage(chip.dataset.prompt));
});
$("newChatBtn").addEventListener("click", newConversation);
$("clearChatBtn").addEventListener("click", clearConversation);

/* ---------- Sidebar: desktop collapse and mobile drawer ---------- */
function isMobileSidebar() {
  return window.matchMedia("(max-width: 860px)").matches;
}

function updateSidebarButton() {
  const expanded = isMobileSidebar()
    ? sidebar.classList.contains("open")
    : !app.classList.contains("sidebar-collapsed");
  $("menuBtn").setAttribute("aria-expanded", String(expanded));
  $("menuBtn").setAttribute("aria-label", expanded ? "Collapse sidebar" : "Expand sidebar");
}

function closeSidebar() {
  sidebar.classList.remove("open");
  overlay.classList.remove("show");
  updateSidebarButton();
}

$("menuBtn").addEventListener("click", () => {
  if (isMobileSidebar()) {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("show", sidebar.classList.contains("open"));
  } else {
    app.classList.toggle("sidebar-collapsed");
    try {
      localStorage.setItem("sidebar-collapsed", String(app.classList.contains("sidebar-collapsed")));
    } catch (error) {
      console.warn("Could not save sidebar preference.", error);
    }
  }
  updateSidebarButton();
});
overlay.addEventListener("click", closeSidebar);
window.addEventListener("resize", () => {
  if (!isMobileSidebar()) closeSidebar();
  else updateSidebarButton();
});

/* ---------- Theme ---------- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  $("themeLabel").textContent = theme === "dark" ? "Light mode" : "Dark mode";
  try { localStorage.setItem("theme", theme); } catch (error) { console.warn("Could not save theme.", error); }
}

let savedTheme = null;
let collapsedSidebar = false;
try {
  savedTheme = localStorage.getItem("theme");
  collapsedSidebar = localStorage.getItem("sidebar-collapsed") === "true";
} catch (error) {
  console.warn("Could not read saved preferences.", error);
}
applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
if (collapsedSidebar) app.classList.add("sidebar-collapsed");
$("themeBtn").addEventListener("click", () =>
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark")
);

/* ---------- Start with a fresh conversation ---------- */
const initialConversation = {
  id: createConversationId(),
  title: "New chat",
  messages: [],
  pending: false,
  draft: "",
  files: [],
};
conversations.set(initialConversation.id, initialConversation);
activeConversationId = initialConversation.id;
renderConversationList();
renderConversation();
updateSidebarButton();
input.focus();
