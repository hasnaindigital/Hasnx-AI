(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const STORAGE = { api: "hasnx_v2_api", chats: "hasnx_v2_chats", projects: "hasnx_v2_projects", current: "hasnx_v2_current" };
  const DEFAULT_API = "https://hasnx-ai-backend.whitemoon482.workers.dev";
  let apiBase = (localStorage.getItem(STORAGE.api) || DEFAULT_API).replace(/\/+$/, "");
  let chats = readStore(STORAGE.chats, []);
  let projects = readStore(STORAGE.projects, []);
  let currentChat = localStorage.getItem(STORAGE.current) || makeId();
  let attachedFile = null, activeProject = null, selectedFile = null, pendingEditProject = null, busy = false;

  function readStore(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
  function saveStore() {
    localStorage.setItem(STORAGE.chats, JSON.stringify(chats.slice(-30)));
    localStorage.setItem(STORAGE.projects, JSON.stringify(projects.slice(-50)));
    localStorage.setItem(STORAGE.current, currentChat);
    $("projectCount").textContent = projects.length;
  }
  function makeId() { return "hx_" + Math.random().toString(36).slice(2, 10); }
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function toast(message) { const el = $("toast"); el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); }
  function currentMessages() { let chat = chats.find(c => c.id === currentChat); if (!chat) { chat = {id:currentChat,title:"New chat",messages:[],updated:Date.now()}; chats.unshift(chat); } return chat; }
  function renderHistory() {
    $("historyList").innerHTML = chats.slice(0,12).map(c => `<button class="history-item" data-chat="${esc(c.id)}">${esc(c.title || "New chat")}</button>`).join("");
    $("historyList").querySelectorAll("[data-chat]").forEach(b => b.addEventListener("click", () => openChat(b.dataset.chat)));
  }
  function showView(view) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    $(view === "projects" ? "projectsView" : "chatView").classList.add("active");
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    $("topTitle").textContent = view === "projects" ? "My projects" : "AI Workspace";
    $("sidebar").classList.remove("open");
    if (view === "projects") renderProjects();
  }
  function openChat(id) {
    currentChat = id; localStorage.setItem(STORAGE.current, id);
    $("welcome").style.display = "none"; $("conversation").innerHTML = "";
    const chat = currentMessages();
    chat.messages.forEach(m => renderMessage(m.role, m.content, false));
    showView("chat"); saveStore();
  }
  function newChat() {
    currentChat = makeId(); $("conversation").innerHTML = ""; $("welcome").style.display = "block";
    currentMessages(); showView("chat"); saveStore(); renderHistory(); $("promptInput").focus();
  }
  function renderMessage(role, content, save = true) {
    $("welcome").style.display = "none";
    const row = document.createElement("div"); row.className = "message " + (role === "user" ? "user" : "assistant");
    const avatar = document.createElement("div"); avatar.className = "message-avatar"; avatar.textContent = role === "user" ? "Y" : "H";
    const body = document.createElement("div"); body.className = "message-body";
    const name = document.createElement("div"); name.className = "message-name"; name.textContent = role === "user" ? "You" : "Hasnx AI";
    const text = document.createElement("div"); text.className = "message-text"; text.innerHTML = safeMarkdown(content);
    body.append(name, text); row.append(avatar, body); $("conversation").appendChild(row);
    if (save) {
      const chat = currentMessages(); chat.messages.push({role, content}); chat.updated = Date.now();
      if (role === "user" && chat.title === "New chat") chat.title = content.slice(0, 48);
      saveStore(); renderHistory();
    }
    $("conversation").scrollTop = $("conversation").scrollHeight;
    return text;
  }
  function safeMarkdown(text) {
    let s = esc(text);
    s = s.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_,lang,code) => `<pre><code>${code}</code></pre>`);
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*(.*?)\*/g, "<em>$1</em>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s.replace(/\n/g, "<br>");
  }
  function showThinking() {
    const row = document.createElement("div"); row.className = "message assistant"; row.id = "thinkingRow";
    row.innerHTML = '<div class="message-avatar">H</div><div class="message-body"><div class="message-name">Hasnx AI</div><div class="thinking"><span></span><span></span><span></span></div></div>';
    $("conversation").appendChild(row); row.scrollIntoView({block:"end"});
  }
  function removeThinking() { $("thinkingRow")?.remove(); }
  function setBusy(v) { busy = v; $("sendBtn").disabled = v; $("promptInput").disabled = v; }
  async function callApi(payload) {
    const res = await fetch(apiBase + "/api", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)});
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }
  async function sendMessage(override) {
    if (busy) return;
    const prompt = (override || $("promptInput").value).trim();
    if (!prompt && !attachedFile) return;
    const userContent = prompt + (attachedFile ? `\n\n[Attached file: ${attachedFile.name}]\n${attachedFile.content}` : "");
    $("promptInput").value = ""; autoResize();
    if (attachedFile) { const chip = $("attachmentChip"); chip?.remove(); }
    renderMessage("user", prompt + (attachedFile ? `\n[Attached: ${attachedFile.name}]` : ""));
    const attachment = attachedFile; attachedFile = null;
    setBusy(true); showThinking();
    try {
      const history = currentMessages().messages.slice(-14).map(m => ({role:m.role,content:m.content.slice(0,7000)}));
      const editFiles = pendingEditProject ? pendingEditProject.files : undefined;
      pendingEditProject = null;
      const result = await callApi({action:"agent", prompt:userContent, messages:history, existingFiles:editFiles});
      removeThinking();
      if (result.type === "image" && result.imageData) {
        const msg = renderMessage("assistant", result.reply || "Your image is ready.");
        const img = document.createElement("img"); img.className = "generated-image"; img.alt = "AI-generated image"; img.src = result.imageData; msg.appendChild(img);
        const a = document.createElement("a"); a.className = "image-download"; a.href = result.imageData; a.download = "hasnx-ai-image.png"; a.textContent = "↓ Download image"; msg.appendChild(a);
        currentMessages().messages[currentMessages().messages.length-1].content += "\n[Image generated]";
      } else if (result.type === "project" && result.project) {
        renderMessage("assistant", result.reply || "I've prepared your project. Open the workspace to preview files and download them.");
        saveProject(result.project);
      } else {
        renderMessage("assistant", result.reply || "I couldn't create a response. Please try again.");
      }
    } catch (err) {
      removeThinking(); renderMessage("assistant", "I couldn't complete that request: " + err.message + "\n\nCheck your Worker URL and backend configuration in Settings.");
    } finally { setBusy(false); $("promptInput").focus(); saveStore(); }
  }
  function saveProject(project) {
    if (!project || !Array.isArray(project.files)) return;
    const normalized = {
      id: makeId(), name: project.name || "Untitled project", kind: project.kind || "Project",
      description: project.description || "Created with Hasnx AI", files: project.files.filter(f => f && typeof f.path === "string" && typeof f.content === "string").slice(0,30),
      created: Date.now(), previewFile: project.previewFile || ""
    };
    projects.unshift(normalized); saveStore(); renderProjects(); openProject(normalized.id); toast("Project added to your workspace");
  }
  function renderProjects() {
    $("projectCount").textContent = projects.length;
    $("emptyProjects").style.display = projects.length ? "none" : "block";
    $("projectGrid").innerHTML = projects.map(p => `<button class="project-card" data-project="${esc(p.id)}"><div class="project-kind">${esc(p.kind)}</div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><small>${p.files.length} files · ${new Date(p.created).toLocaleDateString()}</small></button>`).join("");
    $("projectGrid").querySelectorAll("[data-project]").forEach(b => b.addEventListener("click", () => openProject(b.dataset.project)));
  }
  function openProject(id) {
    activeProject = projects.find(p => p.id === id); if (!activeProject) return;
    $("drawerTitle").textContent = activeProject.name; $("fileCount").textContent = activeProject.files.length;
    renderFileList(); selectFile(activeProject.files[0]?.path);
    $("projectDrawer").classList.add("open"); $("projectDrawer").setAttribute("aria-hidden","false");
    switchDrawerTab("preview"); renderPreview();
  }
  function closeProject() { $("projectDrawer").classList.remove("open"); $("projectDrawer").setAttribute("aria-hidden","true"); }
  function renderFileList() {
    $("fileList").innerHTML = (activeProject?.files || []).map(f => `<button class="file-item ${f.path===selectedFile?"active":""}" data-file="${esc(f.path)}">▤ ${esc(f.path)}</button>`).join("");
    $("fileList").querySelectorAll("[data-file]").forEach(b => b.addEventListener("click", () => selectFile(b.dataset.file)));
  }
  function selectFile(path) {
    selectedFile = path; const f = activeProject?.files.find(x => x.path === path);
    $("selectedFileName").textContent = path || "Select a file"; $("selectedFileCode").textContent = f?.content || "No file selected.";
    renderFileList();
  }
  function switchDrawerTab(tab) {
    document.querySelectorAll(".drawer-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    $("previewPanel").classList.toggle("active", tab === "preview"); $("filesPanel").classList.toggle("active", tab === "files");
  }
 
function renderPreview() {
  if (!activeProject) return;

  const files = activeProject.files;

  const normalize = path =>
    path.split("?")[0].split("#")[0].replace(/^\.?\//, "");

  const findFile = path => {
    const clean = normalize(path);
    return files.find(f => normalize(f.path) === clean)
      || files.find(f => normalize(f.path).split("/").pop() === clean.split("/").pop());
  };

  const htmlFile =
    findFile(activeProject.previewFile || "") ||
    files.find(f => f.path.toLowerCase().endsWith(".html"));

  const frame = $("projectPreview");

  if (!htmlFile) {
    frame.srcdoc = "<h2>No HTML preview available.</h2>";
    return;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlFile.content, "text/html");

  doc.querySelectorAll('link[rel~="stylesheet"][href]').forEach(link => {
    const file = findFile(link.getAttribute("href"));
    if (!file) return;

    const style = doc.createElement("style");
    style.textContent = file.content.replace(/<\/style/gi, "<\\/style");
    link.replaceWith(style);
  });

  doc.querySelectorAll("script[src]").forEach(script => {
    const file = findFile(script.getAttribute("src"));
    if (!file) return;

    const replacement = doc.createElement("script");
    replacement.textContent = file.content.replace(/<\/script/gi, "<\\/script");
    script.replaceWith(replacement);
  });

  frame.srcdoc = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;

  $("previewLabel").textContent = htmlFile.path;
  $("previewNote").textContent =
    "Previewing the complete project with local CSS and JavaScript files.";
}

  async function downloadProject() {
    if (!activeProject) return;
    if (!window.JSZip) { toast("ZIP library unavailable. Try again when online."); return; }
    const zip = new JSZip();
    activeProject.files.forEach(f => zip.file(f.path.replace(/^\/+/,""), f.content));
    zip.file("HASNX-PROJECT-INFO.txt", `${activeProject.name}\n${activeProject.description}\nCreated with Hasnx AI V2.`);
    const blob = await zip.generateAsync({type:"blob"});
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = (activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "hasnx-project") + ".zip";
    a.click(); URL.revokeObjectURL(url); toast("Project ZIP downloaded");
  }
  function attachFile(file) {
    const max = 120000;
    if (file.size > max) { toast("Please attach a text/code file smaller than 120 KB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      attachedFile = {name:file.name,content:String(reader.result).slice(0,30000)};
      let chip = $("attachmentChip");
      if (!chip) { chip = document.createElement("div"); chip.id="attachmentChip"; chip.className="attachment-chip"; $("composer").insertBefore(chip,$("promptInput")); }
      chip.innerHTML = `▤ ${esc(file.name)} <button type="button" aria-label="Remove attachment">×</button>`;
      chip.querySelector("button").onclick = () => {attachedFile=null;chip.remove();};
      toast("File attached");
    };
    reader.readAsText(file);
  }
  function autoResize() { const el=$("promptInput"); el.style.height="auto"; el.style.height=Math.min(el.scrollHeight,170)+"px"; }
  async function testConnection() {
    $("settingsCheck").textContent = "Testing connection…";
    try {
      const res = await fetch(apiBase + "/api/health");
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Health check failed");
      $("settingsCheck").textContent = "✓ Worker is reachable. AI keys are checked when a task runs.";
      $("settingsCheck").style.color = "#68dfae";
    } catch (e) {
      $("settingsCheck").textContent = "Connection failed: " + e.message;
      $("settingsCheck").style.color = "#ff9da6";
    }
  }
  function settingsOpen() { $("apiUrlInput").value = apiBase; $("settingsModal").classList.add("open"); }
  function settingsClose() { $("settingsModal").classList.remove("open"); }
  function init() {
    $("newChatBtn").onclick = newChat; $("backToChat").onclick = () => showView("chat"); $("emptyCreateBtn").onclick = () => showView("chat");
    document.querySelectorAll(".nav-item").forEach(b => b.onclick = () => showView(b.dataset.view));
    document.querySelectorAll(".suggestion").forEach(b => b.onclick = () => sendMessage(b.dataset.prompt));
    $("sendBtn").onclick = () => sendMessage(); $("promptInput").addEventListener("input",autoResize);
    $("promptInput").addEventListener("keydown",e => { if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();} });
    $("attachBtn").onclick = () => $("fileInput").click(); $("fileInput").onchange = e => { if(e.target.files[0]) attachFile(e.target.files[0]); e.target.value=""; };
    $("settingsBtn").onclick = settingsOpen; $("closeSettings").onclick = settingsClose; $("saveSettingsBtn").onclick = () => { apiBase=$("apiUrlInput").value.trim().replace(/\/+$/,""); localStorage.setItem(STORAGE.api,apiBase); settingsClose(); toast("Worker URL saved"); checkHealth(); };
    $("testConnectionBtn").onclick = testConnection; $("closeDrawer").onclick = closeProject; $("downloadProjectBtn").onclick = downloadProject;
    $("refreshPreview").onclick = renderPreview; $("editProjectBtn").onclick = () => { if(!activeProject)return; pendingEditProject = JSON.parse(JSON.stringify(activeProject)); closeProject(); $("promptInput").value = `Please edit my existing project "${activeProject.name}". Make these changes while preserving the rest of the project: `; $("promptInput").focus(); autoResize(); toast("Describe your changes, then send the message."); };
    document.querySelectorAll(".drawer-tab").forEach(b=>b.onclick=()=>switchDrawerTab(b.dataset.tab));
    $("copyFileBtn").onclick = async () => { try { await navigator.clipboard.writeText($("selectedFileCode").textContent); toast("File code copied"); } catch { toast("Clipboard access unavailable"); } };
    $("settingsModal").addEventListener("click",e=>{if(e.target===$("settingsModal"))settingsClose();});
    $("themeInfoBtn").onclick=()=>toast("Hasnx AI V2 · Universal AI workspace");
    $("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
    checkHealth(); renderHistory(); renderProjects();
    const chat=currentMessages();
    if(chat.messages.length){$("welcome").style.display="none";chat.messages.forEach(m=>renderMessage(m.role,m.content,false));}
    else $("welcome").style.display="block";
    saveStore();
  }
  async function checkHealth() {
    try { const r=await fetch(apiBase+"/api/health"); const d=await r.json(); $("connectionLabel").textContent=d.ok?"Connected to Worker":"Worker unavailable"; }
    catch { $("connectionLabel").textContent="Check setup"; }
  }
  init();
})();
