(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const STORAGE = {
    api: "hasnx_v2_api",
    chats: "hasnx_v2_chats",
    projects: "hasnx_v2_projects",
    current: "hasnx_v2_current"
  };
  const DEFAULT_API = "https://hasnx-ai-backend.whitemoon482.workers.dev";

  let apiBase = (localStorage.getItem(STORAGE.api) || DEFAULT_API).replace(/\/+$/, "");
  let chats = readStore(STORAGE.chats, []);
  let projects = readStore(STORAGE.projects, []);
  let currentChat = localStorage.getItem(STORAGE.current) || makeId();
  let attachedFile = null;
  let activeProject = null;
  let selectedFile = null;
  let pendingEditProject = null;
  let busy = false;

  function readStore(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function makeId() {
    return "hx_" + Math.random().toString(36).slice(2, 10);
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function toast(message) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2600);
  }

  function saveStore() {
    localStorage.setItem(STORAGE.chats, JSON.stringify(chats.slice(0, 30)));
    localStorage.setItem(STORAGE.projects, JSON.stringify(projects.slice(0, 50)));
    localStorage.setItem(STORAGE.current, currentChat);
    if ($("projectCount")) $("projectCount").textContent = projects.length;
  }

  function currentMessages() {
    let chat = chats.find(item => item.id === currentChat);
    if (!chat) {
      chat = { id: currentChat, title: "New chat", messages: [], updated: Date.now() };
      chats.unshift(chat);
    }
    return chat;
  }

  function safeMarkdown(value) {
    let output = esc(value);
    output = output.replace(/```([\w-]*)\n([\s\S]*?)```/g,
      (_, language, code) => `<pre><code>${code}</code></pre>`);
    output = output.replace(/`([^`]+)`/g, "<code>$1</code>");
    output = output.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/\*(.*?)\*/g, "<em>$1</em>");
    output = output.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return output.replace(/\n/g, "<br>");
  }

  function renderHistory() {
    const list = $("historyList");
    if (!list) return;
    list.innerHTML = chats.slice(0, 12).map(chat =>
      `<button class="history-item" data-chat="${esc(chat.id)}">${esc(chat.title || "New chat")}</button>`
    ).join("");

    list.querySelectorAll("[data-chat]").forEach(button => {
      button.addEventListener("click", () => openChat(button.dataset.chat));
    });
  }

  function showView(view) {
    document.querySelectorAll(".view").forEach(element => element.classList.remove("active"));
    const target = $(view === "projects" ? "projectsView" : "chatView");
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-item").forEach(button => {
      button.classList.toggle("active", button.dataset.view === view);
    });

    if ($("topTitle")) $("topTitle").textContent = view === "projects" ? "My projects" : "AI Workspace";
    if ($("sidebar")) $("sidebar").classList.remove("open");
    if (view === "projects") renderProjects();
  }

  function openChat(id) {
    currentChat = id;
    $("welcome").style.display = "none";
    $("conversation").innerHTML = "";
    const chat = currentMessages();
    chat.messages.forEach(message => renderMessage(message.role, message.content, false));
    showView("chat");
    saveStore();
  }

  function newChat() {
    currentChat = makeId();
    $("conversation").innerHTML = "";
    $("welcome").style.display = "block";
    currentMessages();
    showView("chat");
    saveStore();
    renderHistory();
    $("promptInput").focus();
  }

  function renderMessage(role, content, save = true) {
    $("welcome").style.display = "none";

    const row = document.createElement("div");
    row.className = "message " + (role === "user" ? "user" : "assistant");

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = role === "user" ? "Y" : "H";

    const body = document.createElement("div");
    body.className = "message-body";

    const name = document.createElement("div");
    name.className = "message-name";
    name.textContent = role === "user" ? "You" : "Hasnx AI";

    const text = document.createElement("div");
    text.className = "message-text";
    text.innerHTML = safeMarkdown(content);

    body.append(name, text);
    row.append(avatar, body);
    $("conversation").appendChild(row);

    if (save) {
      const chat = currentMessages();
      chat.messages.push({ role, content });
      chat.updated = Date.now();
      if (role === "user" && chat.title === "New chat") {
        chat.title = content.slice(0, 48);
      }
      saveStore();
      renderHistory();
    }

    $("conversation").scrollTop = $("conversation").scrollHeight;
    return text;
  }

  function showThinking() {
    const row = document.createElement("div");
    row.className = "message assistant";
    row.id = "thinkingRow";
    row.innerHTML = `
      <div class="message-avatar">H</div>
      <div class="message-body">
        <div class="message-name">Hasnx AI</div>
        <div class="thinking"><span></span><span></span><span></span></div>
      </div>`;
    $("conversation").appendChild(row);
    row.scrollIntoView({ block: "end" });
  }

  function removeThinking() {
    $("thinkingRow")?.remove();
  }

  function setBusy(value) {
    busy = value;
    $("sendBtn").disabled = value;
    $("promptInput").disabled = value;
  }

  async function callApi(payload) {
    const response = await fetch(apiBase + "/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }

  async function sendMessage(override) {
    if (busy) return;

    const prompt = (override || $("promptInput").value).trim();
    if (!prompt && !attachedFile) return;

    const userContent = prompt + (attachedFile
      ? `\n\n[Attached file: ${attachedFile.name}]\n${attachedFile.content}`
      : "");

    $("promptInput").value = "";
    autoResize();

    const attachment = attachedFile;
    if (attachment) $("attachmentChip")?.remove();

    renderMessage("user", prompt + (attachment ? `\n[Attached: ${attachment.name}]` : ""));
    attachedFile = null;

    setBusy(true);
    showThinking();

    try {
      const history = currentMessages().messages.slice(-14).map(message => ({
        role: message.role,
        content: String(message.content).slice(0, 7000)
      }));

      const editFiles = pendingEditProject ? pendingEditProject.files : undefined;
      pendingEditProject = null;

      const result = await callApi({
        action: "agent",
        prompt: userContent,
        messages: history,
        existingFiles: editFiles
      });

      removeThinking();

      if (result.type === "image" && result.imageData) {
        const message = renderMessage("assistant", result.reply || "Your image is ready.");
        const image = document.createElement("img");
        image.className = "generated-image";
        image.alt = "AI-generated image";
        image.src = result.imageData;
        message.appendChild(image);

        const download = document.createElement("a");
        download.className = "image-download";
        download.href = result.imageData;
        download.download = "hasnx-ai-image.png";
        download.textContent = "↓ Download image";
        message.appendChild(download);
      } else if (result.type === "project" && result.project) {
        const saved = saveProject(result.project);
        renderMessage("assistant",
          (result.reply || "Your project has been created.") +
          (saved ? "\n\nOpen the project preview to run it, or use Download ZIP to save all files." : ""));
      } else {
        renderMessage("assistant", result.reply || "I couldn't create a response. Please try again.");
      }
    } catch (error) {
      removeThinking();
      renderMessage("assistant",
        "I couldn't complete that request: " + error.message +
        "\n\nCheck your Worker URL and backend configuration in Settings.");
    } finally {
      setBusy(false);
      $("promptInput").focus();
      saveStore();
    }
  }
    function saveProject(project) {
    if (!project || !Array.isArray(project.files)) {
      toast("The AI response did not contain a valid project file list.");
      return false;
    }

    const files = project.files
      .filter(file => file && typeof file.path === "string" && typeof file.content === "string")
      .slice(0, 30)
      .map(file => ({
        path: file.path.replace(/^\/+/, ""),
        content: file.content
      }));

    if (!files.length) {
      toast("The AI returned an empty project.");
      return false;
    }

    const normalized = {
      id: makeId(),
      name: project.name || "Untitled project",
      kind: project.kind || "Project",
      description: project.description || "Created with Hasnx AI",
      files,
      created: Date.now(),
      previewFile: project.previewFile || ""
    };

    projects.unshift(normalized);
    saveStore();
    renderProjects();
    showView("projects");
    openProject(normalized.id);
    toast("Project added to your workspace");
    return true;
  }

  function renderProjects() {
    $("projectCount").textContent = projects.length;
    $("emptyProjects").style.display = projects.length ? "none" : "block";

    $("projectGrid").innerHTML = projects.map(project => `
      <button class="project-card" data-project="${esc(project.id)}">
        <div class="project-kind">${esc(project.kind)}</div>
        <h3>${esc(project.name)}</h3>
        <p>${esc(project.description)}</p>
        <small>${project.files.length} files · ${new Date(project.created).toLocaleDateString()}</small>
      </button>`).join("");

    $("projectGrid").querySelectorAll("[data-project]").forEach(button => {
      button.addEventListener("click", () => openProject(button.dataset.project));
    });
  }

  function openProject(id) {
    activeProject = projects.find(project => project.id === id);
    if (!activeProject) return;

    $("drawerTitle").textContent = activeProject.name;
    $("fileCount").textContent = activeProject.files.length;
    selectedFile = null;
    renderFileList();
    selectFile(activeProject.files[0]?.path);
    $("projectDrawer").classList.add("open");
    $("projectDrawer").setAttribute("aria-hidden", "false");
    switchDrawerTab("preview");
    renderPreview();
  }

  function closeProject() {
    $("projectDrawer").classList.remove("open");
    $("projectDrawer").setAttribute("aria-hidden", "true");
  }

  function renderFileList() {
    $("fileList").innerHTML = (activeProject?.files || []).map(file => `
      <button class="file-item ${file.path === selectedFile ? "active" : ""}"
        data-file="${esc(file.path)}">▤ ${esc(file.path)}</button>`).join("");

    $("fileList").querySelectorAll("[data-file]").forEach(button => {
      button.addEventListener("click", () => selectFile(button.dataset.file));
    });
  }

  function selectFile(path) {
    selectedFile = path;
    const file = activeProject?.files.find(item => item.path === path);
    $("selectedFileName").textContent = path || "Select a file";
    $("selectedFileCode").textContent = file?.content || "No file selected.";
    renderFileList();
  }

  function switchDrawerTab(tab) {
    document.querySelectorAll(".drawer-tab").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === tab);
    });
    $("previewPanel").classList.toggle("active", tab === "preview");
    $("filesPanel").classList.toggle("active", tab === "files");
  }

  // Resolve a project file path relative to the HTML file.
  function resolveProjectFile(htmlPath, requestedPath) {
    const clean = requestedPath.split(/[?#]/)[0].replace(/\\/g, "/");
    if (!clean || clean.startsWith("data:") || clean.startsWith("blob:")) return null;
    if (/^(https?:)?\/\//i.test(clean) || /^(mailto:|tel:|javascript:)/i.test(clean)) return null;

    const base = htmlPath.includes("/")
      ? htmlPath.slice(0, htmlPath.lastIndexOf("/") + 1)
      : "";
    const parts = (clean.startsWith("/") ? clean.slice(1) : base + clean).split("/");
    const normalized = [];

    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") normalized.pop();
      else normalized.push(part);
    }
    const target = normalized.join("/");
    return activeProject.files.find(file => file.path.replace(/^\/+/, "") === target) || null;
  }

  // Build a runnable HTML document from the generated project files.
  function buildPreviewDocument() {
    const files = activeProject.files;
    const htmlFile =
      files.find(file => file.path === activeProject.previewFile) ||
      files.find(file => file.path.toLowerCase().endsWith(".html"));

    if (!htmlFile) {
      return {
        html: "<!doctype html><html><body style='font:16px Arial;padding:24px'>No HTML entry file was found. Open Files to inspect the project.</body></html>",
        entry: null
      };
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlFile.content, "text/html");

    // Inline local CSS links so the preview can load the stylesheet.
    const stylesheetLinks = Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'));
    const usedCss = new Set();

    for (const link of stylesheetLinks) {
      const href = link.getAttribute("href") || "";
      const cssFile = resolveProjectFile(htmlFile.path, href);
      if (cssFile) {
        const style = doc.createElement("style");
        style.textContent = `\n/* ${cssFile.path} */\n${cssFile.content}\n`;
        link.replaceWith(style);
        usedCss.add(cssFile.path);
      } else if (!/^(https?:)?\/\//i.test(href)) {
        link.remove();
      }
    }

    // If the HTML didn't link a local CSS file, include project CSS files.
    const allCss = files.filter(file => file.path.toLowerCase().endsWith(".css"));
    for (const cssFile of allCss) {
      if (!usedCss.has(cssFile.path)) {
        const style = doc.createElement("style");
        style.textContent = `\n/* ${cssFile.path} */\n${cssFile.content}\n`;
        doc.head.appendChild(style);
      }
    }

    // Inline local JavaScript files and preserve external CDN scripts.
    const scriptElements = Array.from(doc.querySelectorAll("script[src]"));
    const usedJs = new Set();

    for (const scriptElement of scriptElements) {
      const src = scriptElement.getAttribute("src") || "";
      const jsFile = resolveProjectFile(htmlFile.path, src);

      if (jsFile) {
        const inlineScript = doc.createElement("script");
        inlineScript.textContent = `\n/* ${jsFile.path} */\n${jsFile.content}\n`;
        scriptElement.replaceWith(inlineScript);
        usedJs.add(jsFile.path);
      } else if (!/^(https?:)?\/\//i.test(src)) {
        scriptElement.remove();
      }
    }

    // Add any project JS files that were not referenced by the HTML.
    // They are placed at the end of body so the DOM already exists.
    const allJs = files.filter(file =>
      file.path.toLowerCase().endsWith(".js") && !usedJs.has(file.path)
    );

    for (const jsFile of allJs) {
      const script = doc.createElement("script");
      script.textContent = `\n/* ${jsFile.path} */\n${jsFile.content}\n`;
      doc.body.appendChild(script);
    }

    // Keep the preview isolated from the main Hasnx AI page.
    // The iframe uses sandbox="allow-scripts" and does not receive same-origin access.
    return {
      html: "<!doctype html>\n" + doc.documentElement.outerHTML,
      entry: htmlFile.path
    };
  }

  function renderPreview() {
    if (!activeProject) return;

    const frame = $("projectPreview");
    const built = buildPreviewDocument();

    frame.setAttribute("sandbox", "allow-scripts");
    frame.srcdoc = built.html;

    $("previewLabel").textContent = built.entry || "Preview unavailable";
    $("previewNote").textContent = built.entry
      ? "Live preview: project HTML, local CSS and local JavaScript are combined. External libraries need an internet connection."
      : "This project does not contain an HTML entry file.";
  }
    async function downloadProject() {
    if (!activeProject) return;

    if (!window.JSZip) {
      toast("ZIP library unavailable. Check your internet connection and try again.");
      return;
    }

    try {
      const zip = new JSZip();
      activeProject.files.forEach(file => {
        zip.file(file.path.replace(/^\/+/, ""), file.content);
      });
      zip.file("HASNX-PROJECT-INFO.txt",
        `${activeProject.name}\n${activeProject.description}\nCreated with Hasnx AI V2.`);

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = (activeProject.name.toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "hasnx-project") + ".zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast("Project ZIP downloaded");
    } catch (error) {
      toast("ZIP creation failed: " + error.message);
    }
  }

  function attachFile(file) {
    const maxSize = 120000;
    if (file.size > maxSize) {
      toast("Please attach a text/code file smaller than 120 KB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      attachedFile = { name: file.name, content: String(reader.result).slice(0, 30000) };
      let chip = $("attachmentChip");

      if (!chip) {
        chip = document.createElement("div");
        chip.id = "attachmentChip";
        chip.className = "attachment-chip";
        $("composer").insertBefore(chip, $("promptInput"));
      }

      chip.innerHTML = `▤ ${esc(file.name)} <button type="button" aria-label="Remove attachment">×</button>`;
      chip.querySelector("button").onclick = () => {
        attachedFile = null;
        chip.remove();
      };
      toast("File attached");
    };
    reader.readAsText(file);
  }

  function autoResize() {
    const input = $("promptInput");
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 170) + "px";
  }

  async function testConnection() {
    $("settingsCheck").textContent = "Testing connection…";
    try {
      const response = await fetch(apiBase + "/api/health");
      const data = await response.json();
      if (!response.ok || !(data.ok || data.status === "ok")) {
        throw new Error(data.error || "Health check failed");
      }
      $("settingsCheck").textContent = "✓ Worker is reachable. AI keys are checked when a task runs.";
      $("settingsCheck").style.color = "#68dfae";
    } catch (error) {
      $("settingsCheck").textContent = "Connection failed: " + error.message;
      $("settingsCheck").style.color = "#ff9da6";
    }
  }

  function checkHealth() {
    fetch(apiBase + "/api/health")
      .then(response => response.json())
      .then(data => {
        $("connectionLabel").textContent =
          (data.ok || data.status === "ok") ? "Connected to Worker" : "Worker unavailable";
      })
      .catch(() => {
        $("connectionLabel").textContent = "Check setup";
      });
  }

  function settingsOpen() {
    $("apiUrlInput").value = apiBase;
    $("settingsModal").classList.add("open");
  }

  function settingsClose() {
    $("settingsModal").classList.remove("open");
  }

  function init() {
    $("newChatBtn").onclick = newChat;
    $("backToChat").onclick = () => showView("chat");
    $("emptyCreateBtn").onclick = () => showView("chat");

    document.querySelectorAll(".nav-item").forEach(button => {
      button.onclick = () => showView(button.dataset.view);
    });

    document.querySelectorAll(".suggestion").forEach(button => {
      button.onclick = () => sendMessage(button.dataset.prompt);
    });

    $("sendBtn").onclick = () => sendMessage();
    $("promptInput").addEventListener("input", autoResize);
    $("promptInput").addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });

    $("attachBtn").onclick = () => $("fileInput").click();
    $("fileInput").onchange = event => {
      if (event.target.files[0]) attachFile(event.target.files[0]);
      event.target.value = "";
    };

    $("settingsBtn").onclick = settingsOpen;
    $("closeSettings").onclick = settingsClose;
    $("saveSettingsBtn").onclick = () => {
      apiBase = $("apiUrlInput").value.trim().replace(/\/+$/, "");
      localStorage.setItem(STORAGE.api, apiBase);
      settingsClose();
      toast("Worker URL saved");
      checkHealth();
    };
    $("testConnectionBtn").onclick = testConnection;

    $("closeDrawer").onclick = closeProject;
    $("downloadProjectBtn").onclick = downloadProject;
    $("refreshPreview").onclick = renderPreview;

    $("editProjectBtn").onclick = () => {
      if (!activeProject) return;
      pendingEditProject = JSON.parse(JSON.stringify(activeProject));
      const projectName = activeProject.name;
      closeProject();
      showView("chat");
      $("promptInput").value =
        `Please edit my existing project "${projectName}". Make these changes while preserving the rest of the project: `;
      $("promptInput").focus();
      autoResize();
      toast("Describe your changes, then send the message.");
    };

    document.querySelectorAll(".drawer-tab").forEach(button => {
      button.onclick = () => switchDrawerTab(button.dataset.tab);
    });

    $("copyFileBtn").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("selectedFileCode").textContent);
        toast("File code copied");
      } catch {
        toast("Clipboard access unavailable");
      }
    };

    $("settingsModal").addEventListener("click", event => {
      if (event.target === $("settingsModal")) settingsClose();
    });

    $("themeInfoBtn").onclick = () => toast("Hasnx AI V2 · Universal AI workspace");
    $("menuBtn").onclick = () => $("sidebar").classList.toggle("open");

    checkHealth();
    renderHistory();
    renderProjects();

    const chat = currentMessages();
    if (chat.messages.length) {
      $("welcome").style.display = "none";
      chat.messages.forEach(message => renderMessage(message.role, message.content, false));
    } else {
      $("welcome").style.display = "block";
    }

    saveStore();
  }

  init();
})();
