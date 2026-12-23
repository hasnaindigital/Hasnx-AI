
const API_URL = "https://hasnx-ai-backend.whitemoon482.workers.dev/";

const promptBox = document.getElementById("prompt");
const sendButton = document.getElementById("send");
const conversation = document.getElementById("conversation");
const welcome = document.getElementById("welcome");
const creatorPanel = document.getElementById("creatorPanel");
const composerArea = document.querySelector(".composer-area");
const gameStudio = document.getElementById("gameStudio");
const websitePrompt = document.getElementById("websitePrompt");
const generateButton = document.getElementById("generateWebsite");
const creatorStatus = document.getElementById("creatorStatus");
const websitePreview = document.getElementById("websitePreview");
const downloadButton = document.getElementById("downloadWebsite");
const editPrompt = document.getElementById("editPrompt");
const editButton = document.getElementById("editWebsite");
const editStatus = document.getElementById("editStatus");
let currentMode = "chat";
let messages = [];
let generatedHTML = "";

function addMessage(role, content) {
  const message = document.createElement("div");
  message.className = `message ${role}`;

  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "YOU" : "HASNX AI";

  const text = document.createElement("div");
  text.textContent = content;

  message.append(label, text);
  conversation.appendChild(message);
  conversation.scrollTop = conversation.scrollHeight;
}

async function sendMessage() {
  const prompt = promptBox.value.trim();
  if (!prompt || sendButton.disabled) return;

  welcome.style.display = "none";
  conversation.style.display = "block";

  addMessage("user", prompt);
  messages.push({ role: "user", content: prompt });

  promptBox.value = "";
  sendButton.disabled = true;
  sendButton.textContent = "...";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messages.slice(-12)
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    addMessage("ai", data.reply);
    messages.push({ role: "assistant", content: data.reply });

  } catch (error) {
    messages.pop();
    addMessage("ai", "Sorry! I couldn't connect right now. Please try again.");
    console.error(error);
  } finally {
    sendButton.disabled = false;
    sendButton.textContent = "↑";
  }
}

async function generateWebsite() {
  const prompt = websitePrompt.value.trim();

  if (!prompt || generateButton.disabled) return;

  generateButton.disabled = true;
  generateButton.textContent = "Creating...";
  creatorStatus.textContent = "✦ Hasnx AI is building your website...";
  downloadButton.disabled = true;
  generatedHTML = "";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "generate_website",
        prompt
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Website generation failed.");
    }

    let html = data.reply.trim();

    html = html
      .replace(/^```html\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    if (!/<html[\s>]/i.test(html) && !/<!doctype html/i.test(html)) {
      throw new Error("The AI did not return a complete HTML website. Try again.");
    }

    generatedHTML = html;

    // Render generated content in an isolated sandbox.
    websitePreview.srcdoc = generatedHTML;

    creatorStatus.textContent = "✓ Your website is ready! Preview it below.";
    downloadButton.disabled = false;

  } catch (error) {
    creatorStatus.textContent = "Error: " + error.message;
    console.error(error);
  } finally {
    generateButton.disabled = false;
    generateButton.textContent = "✦ Generate Website";
  }
}
async function editWebsite() {
  const prompt = editPrompt.value.trim();

  if (!prompt || !generatedHTML || editButton.disabled) return;

  editButton.disabled = true;
  editButton.textContent = "Editing...";
  editStatus.textContent = "✦ Hasnx AI is updating your website...";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "edit_website",
        prompt,
        html: generatedHTML
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Website editing failed.");
    }

    let html = data.reply.trim();

    html = html
      .replace(/^```html\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    if (!/<html[\s>]/i.test(html) && !/<!doctype html/i.test(html)) {
      throw new Error("AI did not return a complete HTML website.");
    }

    generatedHTML = html;
    websitePreview.srcdoc = generatedHTML;

    editStatus.textContent = "✓ Website updated successfully!";
    editPrompt.value = "";

  } catch (error) {
    editStatus.textContent = "Error: " + error.message;
    console.error(error);
  } finally {
    editButton.disabled = !generatedHTML;
    editButton.textContent = "✦ Edit with AI";
  }
}
function downloadWebsite() {
  if (!generatedHTML) return;

  const blob = new Blob([generatedHTML], {
    type: "text/html"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "hasnx-ai-website.html";
  link.click();

  URL.revokeObjectURL(url);
}

sendButton.addEventListener("click", sendMessage);

promptBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

generateButton.addEventListener("click", generateWebsite);
downloadButton.addEventListener("click", downloadWebsite);
editButton.addEventListener("click", editWebsite);
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
    currentMode = button.dataset.mode;

    const isWebsite = currentMode === "website";
const isWebsite = currentMode === "website";
const isGame = currentMode === "game";
const isCreator = isWebsite || isGame;

creatorPanel.hidden = !isWebsite;
creatorPanel.style.display = isWebsite ? "block" : "none";

gameStudio.hidden = !isGame;
gameStudio.style.display = isGame ? "block" : "none";

welcome.style.display = isCreator ? "none" : "block";

conversation.style.display = isCreator ? "none" :
  (messages.length ? "block" : "none");

composerArea.style.display = isCreator ? "none" : "block";
    creatorPanel.hidden = !isWebsite;
    creatorPanel.style.display = isWebsite ? "block" : "none";

    welcome.style.display = isWebsite ? "none" : "block";
    conversation.style.display = isWebsite ? "none" :
      (messages.length ? "block" : "none");

    composerArea.style.display = isWebsite ? "none" : "block";

    promptBox.placeholder = {
      chat: "Ask Hasnx AI anything...",
      website: "Describe the website you want to build...",
      code: "What do you want to code?",
      game: "Describe your dream game...",
      image: "Describe the image you want to create...",
      research: "What topic should I research?"
    }[currentMode];
  });
});

document.querySelectorAll(".suggestions button").forEach(button => {
  button.addEventListener("click", () => {
    promptBox.value = button.dataset.prompt;
    promptBox.focus();
  });
});

document.getElementById("newChat").addEventListener("click", () => {
  messages = [];
  conversation.innerHTML = "";
  conversation.style.display = "none";
  welcome.style.display = currentMode === "website" ? "none" : "block";
  promptBox.value = "";
});
