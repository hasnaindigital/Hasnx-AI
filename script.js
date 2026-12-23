
const API_URL = "https://hasnx-ai-backend.whitemoon482.workers.dev/";

const promptBox = document.getElementById("prompt");
const sendButton = document.getElementById("send");
const conversation = document.getElementById("conversation");
const welcome = document.getElementById("welcome");

let currentMode = "chat";
let messages = [];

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

sendButton.addEventListener("click", sendMessage);

promptBox.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
    currentMode = button.dataset.mode;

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
  welcome.style.display = "block";
  promptBox.value = "";
});
