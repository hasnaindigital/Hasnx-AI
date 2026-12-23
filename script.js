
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

function sendMessage() {
  const prompt = promptBox.value.trim();
  if (!prompt) return;

  welcome.style.display = "none";
  conversation.style.display = "block";

  addMessage("user", prompt);
  messages.push({ role: "user", content: prompt });

  promptBox.value = "";

  const responses = {
    chat: "I'm ready to help you think, learn and explore ideas. My real AI model connection is coming next.",
    website: "Website Builder selected! Describe your website idea. The real generation engine will be connected in our next development step.",
    code: "Code Assistant selected! Tell me what you want to code. Real code generation and debugging are coming next.",
    game: "Game Creator selected! Describe your game idea. We'll build the game generation workspace next.",
    image: "Image Studio selected! Image generation integration is planned for a future update.",
    research: "Research mode selected! Web research and source analysis will be added in a future update."
  };

  addMessage("ai", responses[currentMode]);
  messages.push({ role: "assistant", content: responses[currentMode] });
}

sendButton.addEventListener("click", sendMessage);

promptBox.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.remove("active");
    });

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
