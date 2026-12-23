(() => {
"use strict";

const API_URL = "https://hasnx-ai-backend.whitemoon482.workers.dev/api";
const $ = id => document.getElementById(id);

const state = {
  mode: "chat",
  messages: [],
  files: [],
  selectedFile: "",
  busy: false,
  attached: []
};

const modeNames = {
  chat: "AI Assistant",
  website: "Website Creator",
  app: "App Creator",
  game: "Game Creator",
  code: "Code Studio"
};

const modeHints = {
  chat: "✦ AI Assistant · Ask a question or describe what you need.",
  website: "▤ Website Creator · Describe the website you want built.",
  app: "▦ App Creator · Describe your app idea or prototype.",
  game: "◉ Game Creator · Describe the game and its controls.",
  code: "⌘ Code Studio · Build, debug or improve a software project."
};

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}

function setMode(mode) {
  if (!modeNames[mode]) mode = "chat";
  state.mode = mode;

  document.querySelectorAll("[data-mode].nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  $("modeLabel").textContent = modeNames[mode];
  $("modeHint").textContent = modeHints[mode];
  $("prompt").placeholder = mode === "chat"
    ? "Message Hasnx AI..."
    : "Describe what you want to create...";

  saveState();
}

function addMessage(role, content) {
  state.messages.push({ role, content: String(content ?? "") });
  renderMessage(role, content);
  saveState();
}

function renderMessage(role, content) {
  const row = document.createElement("div");
  row.className = "message " + (role === "user" ? "user" : "assistant");

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "user" ? "H" : "✦";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = String(content ?? "");

  row.append(avatar, bubble);
  $("conversation").appendChild(row);
}

function showWelcome(show) {
  $("welcome").classList.toggle("hidden", !show);
}

function saveState() {
  try {
    localStorage.setItem(
      "hasnx_v3_messages",
      JSON.stringify(state.messages.slice(-60))
    );
    localStorage.setItem("hasnx_v3_mode", state.mode);
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

function loadState() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("hasnx_v3_messages") || "[]"
    );

    state.messages = Array.isArray(saved)
      ? saved.filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        ).slice(-60)
      : [];

    state.mode = localStorage.getItem("hasnx_v3_mode") || "chat";
  } catch {
    state.messages = [];
    state.mode = "chat";
  }

  setMode(state.mode);
  state.messages.forEach(message =>
    renderMessage(message.role, message.content)
  );
  showWelcome(state.messages.length === 0);
}

function setBusy(value) {
  state.busy = value;
  $("sendBtn").disabled = value;
  $("sendBtn").innerHTML = value
    ? "Working…"
    : 'Send <span>➤</span>';
}

async function callApi(payload) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      "The server returned an unreadable response (" +
      response.status + ")."
    );
  }

  if (!response.ok) {
    throw new Error(data.error || "Request failed (" + response.status + ").");
  }

  return data;
}

function showProject(project, reply) {
  state.files = Array.isArray(project.files) ? project.files : [];
  state.selectedFile = state.files[0]?.path || "";

  $("projectTitle").textContent = project.name || "Your project";
  $("projectDescription").textContent =
    project.description || reply || "";
  $("fileCount").textContent = state.files.length;
  $("projectPanel").classList.remove("hidden");

  renderFiles();
  showFile(state.selectedFile);

  $("projectPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function renderFiles() {
  const wrap = $("files");
  wrap.replaceChildren();

  state.files.forEach(file => {
    const button = document.createElement("button");
    button.className =
      "file-item" +
      (file.path === state.selectedFile ? " active" : "");
    button.textContent = "▧ " + file.path;

    button.addEventListener("click", () => {
      state.selectedFile = file.path;
      renderFiles();
      showFile(file.path);
    });

    wrap.appendChild(button);
  });
}

function showFile(path) {
  const file = state.files.find(item => item.path === path);
  $("currentFile").textContent = path || "Select a file";
  $("fileContent").textContent = file?.content || "No file selected.";
}

function buildPreview() {
  const htmlFile =
    state.files.find(file =>
      file.path.toLowerCase() === "index.html"
    ) ||
    state.files.find(file =>
      file.path.toLowerCase().endsWith(".html")
    );

  if (!htmlFile) {
    toast("This project has no HTML preview file.");
    return;
  }

  let doc = htmlFile.content;

  const escapeStyle = value =>
    value.replace(/<\/style/gi, "<\\/style");

  const escapeScript = value =>
    value.replace(/<\/script/gi, "<\\/script");

  const css = state.files
    .filter(file => file.path.toLowerCase().endsWith(".css"))
    .map(file => file.content)
    .join("\n");

  if (css) {
    const styleTag = "<style>" + escapeStyle(css) + "</style>";
    if (/<\/head>/i.test(doc)) {
      doc = doc.replace(/<\/head>/i, styleTag + "</head>");
    } else {
      doc = styleTag + doc;
    }
  }

  // Keep remote stylesheets; generated local CSS is embedded above.
  doc = doc.replace(
    /<link\b[^>]*href=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi,
    (tag, src) =>
      /^https?:\/\//i.test(src) || src.startsWith("//") ? tag : ""
  );

  // Keep remote scripts; generated local JS is embedded below.
  doc = doc.replace(
    /<script\b[^>]*src=["']([^"']+\.js(?:\?[^"']*)?)["'][^>]*>\s*<\/script>/gi,
    (tag, src) =>
      /^https?:\/\//i.test(src) || src.startsWith("//") ? tag : ""
  );

  const jsFiles = state.files.filter(file =>
    file.path.toLowerCase().endsWith(".js")
  );

  const scripts = jsFiles.map(file => {
    const moduleScript =
      /\bimport\s+(?:[\w*$,{]|["'])/.test(file.content) ||
      /\bexport\s+(?:default|const|let|var|function|class|\{)/.test(file.content) ||
      /three|module/i.test(file.path);

    return (
      '<script' +
      (moduleScript ? ' type="module"' : '') +
      ">" +
      escapeScript(file.content) +
      "</script>"
    );
  }).join("\n");

  if (scripts) {
    if (/<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, scripts + "</body>");
    } else {
      doc += scripts;
    }
  }

  const frame = $("previewFrame");
  frame.onload = () => {
    console.info("Hasnx AI preview document loaded.");
  };
  frame.srcdoc = doc;
  $("previewModal").classList.remove("hidden");
}

async function downloadZip() {
  if (!state.files.length) {
    toast("Create a project first.");
    return;
  }

  if (!window.JSZip) {
    toast("ZIP library did not load. Check your connection and refresh.");
    return;
  }

  try {
    const zip = new JSZip();
    state.files.forEach(file => zip.file(file.path, file.content));

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      (($("projectTitle").textContent || "hasnx-project")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")) + ".zip";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    toast("Could not create ZIP: " + error.message);
  }
}

async function send() {
  if (state.busy) return;

  const prompt = $("prompt").value.trim();
  if (!prompt && !state.attached.length) return;

  const attachments = state.attached.slice();
  const fullPrompt = prompt + (
    attachments.length
      ? "\n\nAttached text files:\n" +
        attachments.map(file =>
          "--- " + file.name + " ---\n" + file.content
        ).join("\n\n")
      : ""
  );

  $("prompt").value = "";
  state.attached = [];
  showWelcome(false);
  $("projectPanel").classList.add("hidden");

  addMessage("user", fullPrompt);
  setBusy(true);

  const typing = document.createElement("div");
  typing.className = "typing";
  typing.textContent = "Hasnx AI is thinking…";
  $("conversation").appendChild(typing);

  try {
    let result;

    if (state.mode === "chat") {
      result = await callApi({
        action: "chat",
        prompt: fullPrompt,
        messages: state.messages.slice(0, -1)
      });

      const reply =
        result.reply || result.message || "I couldn't produce a reply.";

      typing.remove();
      addMessage("assistant", reply);
    } else {
      result = await callApi({
        action: "agent",
        mode: state.mode,
        prompt: fullPrompt,
        messages: state.messages.slice(0, -1),
        existingFiles: state.files
      });

      typing.remove();

      if (result.type === "project" && result.project) {
        const reply =
          result.reply || result.message || "Project created.";

        addMessage("assistant", reply);
        showProject(result.project, reply);
      } else {
        addMessage(
          "assistant",
          result.reply || result.error || "The project could not be generated."
        );
      }
    }
  } catch (error) {
    typing.remove();
    addMessage(
      "assistant",
      "I couldn't complete that request: " + error.message +
      "\n\nPlease check your internet connection and try again."
    );
  } finally {
    setBusy(false);
  }
}

function newChat() {
  state.messages = [];
  state.files = [];
  state.selectedFile = "";
  state.attached = [];

  $("conversation").replaceChildren();
  $("projectPanel").classList.add("hidden");
  showWelcome(true);
  saveState();
  toast("New chat started.");
}

function init() {
  const requiredIds = [
    "toast", "modeLabel", "modeHint", "prompt", "welcome",
    "conversation", "sendBtn", "projectPanel", "projectTitle",
    "projectDescription", "fileCount", "files", "currentFile",
    "fileContent", "previewFrame", "previewModal"
  ];

  const missing = requiredIds.filter(id => !$(id));

  if (missing.length) {
    console.error("Hasnx AI is missing HTML elements:", missing);
    return;
  }

  loadState();

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });

  document.querySelectorAll(".quick-card").forEach(button => {
    button.addEventListener("click", () => {
      setMode(button.dataset.mode);
      $("prompt").value = button.dataset.prompt || "";
      $("prompt").focus();
    });
  });

  $("newChat").addEventListener("click", newChat);
  $("clearBtn").addEventListener("click", newChat);
  $("sendBtn").addEventListener("click", send);

  $("prompt").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  });

  $("attachBtn").addEventListener("click", () => $("fileInput").click());

  $("fileInput").addEventListener("change", async event => {
    const files = Array.from(event.target.files || []).slice(0, 5);

    for (const file of files) {
      if (file.size > 100000) {
        toast(file.name + " is too large (maximum 100 KB).");
        continue;
      }

      try {
        state.attached.push({
          name: file.name,
          content: await file.text()
        });
      } catch {
        toast("Could not read " + file.name + ".");
      }
    }

    if (state.attached.length) {
      toast(state.attached.length + " text file(s) ready to attach.");
    }

    event.target.value = "";
  });

  $("previewBtn").addEventListener("click", buildPreview);
  $("downloadBtn").addEventListener("click", downloadZip);

  $("copyFile").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("fileContent").textContent);
      toast("Code copied.");
    } catch {
      toast("Clipboard permission was blocked.");
    }
  });

  $("closePreview").addEventListener("click", () =>
    $("previewModal").classList.add("hidden")
  );

  $("previewModal").addEventListener("click", event => {
    if (event.target === $("previewModal")) {
      $("previewModal").classList.add("hidden");
    }
  });

  $("menuBtn").addEventListener("click", () =>
    $("sidebar").classList.toggle("open")
  );

  document.addEventListener("click", event => {
    if (
      window.innerWidth <= 850 &&
      !$("sidebar").contains(event.target) &&
      !$("menuBtn").contains(event.target)
    ) {
      $("sidebar").classList.remove("open");
    }
  });

  console.info("Hasnx AI V3 frontend initialized.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
})();