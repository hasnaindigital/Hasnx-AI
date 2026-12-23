
const prompt = document.getElementById("prompt");
const generateBtn = document.getElementById("generateBtn");
const preview = document.getElementById("preview");
const codeOutput = document.getElementById("codeOutput");
const message = document.getElementById("message");

let generatedHTML = "";
let currentMode = "website";

const templates = {
  website: {
    title: "Your New Website",
    description: "A website created with Hasnx AI.",
    color: "#6755db"
  },
  game: {
    title: "Your Game",
    description: "Your game project starts here.",
    color: "#138b76"
  },
  app: {
    title: "Your App",
    description: "A new app experience.",
    color: "#2675ce"
  },
  code: {
    title: "Your Code Project",
    description: "A project created with Hasnx AI.",
    color: "#ad6430"
  }
};

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function createProject(description) {
  const safeDescription = escapeHTML(description);
  const settings = templates[currentMode];

  const title = safeDescription.length > 55
    ? safeDescription.substring(0, 55) + "..."
    : safeDescription;

  let content = "";

  if (currentMode === "game") {
    content = `
      <div class="game-box">
        <h2>🎮 ${settings.title}</h2>
        <p>${safeDescription}</p>
        <button onclick="document.getElementById('score').textContent++">
          Click to play
        </button>
        <p>Score: <span id="score">0</span></p>
      </div>`;
  } else {
    content = `
      <nav>
        <strong>${settings.title}</strong>
        <span>Home &nbsp; About &nbsp; Contact</span>
      </nav>
      <section>
        <span class="tag">CREATED WITH HASNX AI</span>
        <h1>${title}</h1>
        <p>${safeDescription}</p>
        <button onclick="alert('Thanks for visiting!')">
          Get started
        </button>
      </section>
      <section class="features">
        <div><h3>Modern Design</h3><p>Beautiful layouts for your ideas.</p></div>
        <div><h3>Easy to Use</h3><p>Simple and accessible experience.</p></div>
        <div><h3>Made for You</h3><p>Created from your description.</p></div>
      </section>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${settings.title}</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;color:#202337;background:#f6f7fc}
nav{display:flex;justify-content:space-between;padding:22px 7%;background:white}
section{text-align:center;padding:65px 7%}
h1{font-size:clamp(30px,6vw,55px);margin:20px auto;max-width:850px}
p{line-height:1.7;color:#646b80}
button{background:${settings.color};color:white;border:0;border-radius:8px;padding:14px 25px;cursor:pointer;margin-top:15px}
.tag{color:${settings.color};font-size:12px;font-weight:bold;letter-spacing:2px}
.features{display:flex;justify-content:center;gap:15px;flex-wrap:wrap}
.features div{background:white;padding:24px;border-radius:12px;max-width:220px}
.game-box{background:#171b31;color:white;border-radius:18px;padding:40px;max-width:600px;margin:40px auto}
.game-box p{color:#ddd}
</style>
</head>
<body>${content}</body>
</html>`;
}

function generateProject() {
  const description = prompt.value.trim();

  if (!description) {
    message.textContent = "Please describe your project first.";
    prompt.focus();
    return;
  }

  if (description.length > 3000) {
    message.textContent = "Please keep your description under 3000 characters.";
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = "Creating...";

  try {
    generatedHTML = createProject(description);
    preview.srcdoc = generatedHTML;
    codeOutput.textContent = generatedHTML;
    message.textContent =
      "Project created! This is a local template preview, not AI-generated yet.";
  } catch (error) {
    message.textContent = "Something went wrong. Please try again.";
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate ↗";
  }
}

generateBtn.addEventListener("click", generateProject);

prompt.addEventListener("input", () => {
  document.getElementById("promptCount").textContent =
    `${prompt.value.length} characters`;
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    prompt.value = "Create a " + button.textContent.toLowerCase() +
      " with a modern design, beautiful sections and contact information.";

    prompt.dispatchEvent(new Event("input"));
    prompt.focus();
  });
});

document.querySelectorAll(".nav[data-mode]").forEach(button => {
  button.addEventListener("click", () => {
    currentMode = button.dataset.mode;

    document.querySelectorAll(".nav[data-mode]").forEach(nav => {
      nav.classList.remove("active");
    });

    button.classList.add("active");

    const names = {
      website: "Website builder",
      game: "Game creator",
      app: "App creator",
      code: "Code assistant"
    };

    document.getElementById("modeName").textContent = names[currentMode];
    message.textContent = "Describe your " + names[currentMode].toLowerCase() + " project.";
  });
});

document.getElementById("refreshBtn").addEventListener("click", () => {
  if (generatedHTML) preview.srcdoc = generatedHTML;
});

document.getElementById("downloadBtn").addEventListener("click", () => {
  if (!generatedHTML) {
    message.textContent = "Create a project before exporting.";
    return;
  }

  const blob = new Blob([generatedHTML], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "hasnx-ai-project.html";
  link.click();

  URL.revokeObjectURL(url);
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  if (!generatedHTML) {
    message.textContent = "Generate a project before copying code.";
    return;
  }

  try {
    await navigator.clipboard.writeText(generatedHTML);
    document.getElementById("copyBtn").textContent = "Copied!";
  } catch {
    message.textContent = "Copy unavailable. You can select the code manually.";
  }
});

document.getElementById("newProject").addEventListener("click", () => {
  prompt.value = "";
  generatedHTML = "";
  preview.srcdoc = "";
  codeOutput.textContent = "// Your generated HTML will appear here.";
  document.getElementById("promptCount").textContent = "0 characters";
  message.textContent = "Ready for a new project!";
  prompt.focus();
});

document.getElementById("showProjects").addEventListener("click", () => {
  message.textContent =
    "Project saving will be added in a future version. Export your work for now.";
});

// Initial welcome preview
preview.srcdoc = `
<html>
<body style="font-family:Arial;background:#f5f5fb;display:grid;place-items:center;height:100vh;text-align:center">
<div>
<h1>Welcome to Hasnx AI ✦</h1>
<p>Your next creation starts here.</p>
</div>
</body>
</html>`;
