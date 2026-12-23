
const API_URL = "https://hasnx-ai-backend.whitemoon482.workers.dev/";
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

const promptBox = document.getElementById("prompt");
const sendButton = document.getElementById("send");
const conversation = document.getElementById("conversation");
const welcome = document.getElementById("welcome");
const creatorPanel = document.getElementById("creatorPanel");
const composerArea = document.querySelector(".composer-area");

const websitePrompt = document.getElementById("websitePrompt");
const generateButton = document.getElementById("generateWebsite");
const creatorStatus = document.getElementById("creatorStatus");
const websitePreview = document.getElementById("websitePreview");
const downloadButton = document.getElementById("downloadWebsite");

const editPrompt = document.getElementById("editPrompt");
const editButton = document.getElementById("editWebsite");
const editStatus = document.getElementById("editStatus");

const gameStudio = document.getElementById("gameStudio");
const gamePrompt = document.getElementById("gamePrompt");
const gameButton = document.getElementById("generateGame");
const gameStatus = document.getElementById("gameStatus");
const gameViewport = document.getElementById("gameViewport");
const gameLoading = document.getElementById("gameLoading");
const restartButton = document.getElementById("restartGame");
const gameEditPrompt = document.getElementById("gameEditPrompt");
const gameEditButton = document.getElementById("editGame");
const gameEditStatus = document.getElementById("gameEditStatus");
const downloadGameButton = document.getElementById("downloadGame");

let currentMode = "chat";
let messages = [];
let generatedHTML = "";
let generatedGameHTML = "";

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let car = null;
let animationFrame = null;
let gameStarted = false;
let gameSpeed = 0;
let steering = 0;

const keys = {};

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
      body: JSON.stringify({ messages: messages.slice(-12) })
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "AI request failed.");

    addMessage("ai", data.reply);
    messages.push({ role: "assistant", content: data.reply });

  } catch (error) {
    messages.pop();
    addMessage("ai", "Sorry! I couldn't connect right now.");
    console.error(error);
  } finally {
    sendButton.disabled = false;
    sendButton.textContent = "↑";
  }
}

function cleanHTML(value) {
  return value.trim()
    .replace(/^```html\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

async function generateWebsite() {
  const prompt = websitePrompt.value.trim();
  if (!prompt || generateButton.disabled) return;

  generateButton.disabled = true;
  generateButton.textContent = "Creating...";
  creatorStatus.textContent = "✦ Hasnx AI is building your website...";
  downloadButton.disabled = true;
  editButton.disabled = true;
  generatedHTML = "";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate_website", prompt })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Website generation failed.");

    const html = cleanHTML(data.reply);

    if (!/<html[\s>]/i.test(html) && !/<!doctype html/i.test(html)) {
      throw new Error("The AI did not return a complete HTML website.");
    }

    generatedHTML = html;
    websitePreview.srcdoc = html;
    creatorStatus.textContent = "✓ Your website is ready!";
    downloadButton.disabled = false;
    editButton.disabled = false;

  } catch (error) {
    creatorStatus.textContent = "Error: " + error.message;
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
  editStatus.textContent = "✦ Updating website...";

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
    if (!response.ok) throw new Error(data.error || "Editing failed.");

    const html = cleanHTML(data.reply);

    if (!/<html[\s>]/i.test(html) && !/<!doctype html/i.test(html)) {
      throw new Error("AI did not return complete HTML.");
    }

    generatedHTML = html;
    websitePreview.srcdoc = html;
    editPrompt.value = "";
    editStatus.textContent = "✓ Website updated!";

  } catch (error) {
    editStatus.textContent = "Error: " + error.message;
  } finally {
    editButton.disabled = !generatedHTML;
    editButton.textContent = "✦ Edit with AI";
  }
}

function downloadWebsite() {
  if (!generatedHTML) return;
  downloadFile(generatedHTML, "hasnx-ai-website.html");
}

function downloadFile(content, filename) {
  const blob = new Blob([content], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* 3D GAME ENGINE */

async function loadThree() {
  if (THREE) return THREE;

  THREE = await import(THREE_URL);
  return THREE;
}

function createBox(width, height, depth, color, x, y, z) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const material = new THREE.MeshStandardMaterial({ color });
  const object = new THREE.Mesh(geometry, material);

  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  scene.add(object);

  return object;
}

function createCity() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: 0x252c32 })
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x25262a
  });

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 500),
    roadMaterial
  );

  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  scene.add(road);

  const crossRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 30),
    roadMaterial
  );

  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.y = 0.01;
  scene.add(crossRoad);

  const lineMaterial = new THREE.MeshStandardMaterial({
    color: 0xf3d36b
  });

  for (let i = -240; i < 250; i += 12) {
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 5),
      lineMaterial
    );

    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.03, i);
    scene.add(line);
  }

  for (let x = -110; x <= 110; x += 22) {
    for (let z = -110; z <= 110; z += 22) {
      if (Math.abs(x) < 23 || Math.abs(z) < 23) continue;

      const height = 12 + Math.random() * 35;
      const width = 9 + Math.random() * 5;

      const colors = [
        0x65718a,
        0x46536b,
        0x817a70,
        0x555e69,
        0x777e89
      ];

      const building = createBox(
        width,
        height,
        10,
        colors[Math.floor(Math.random() * colors.length)],
        x,
        height / 2,
        z
      );

      building.position.x = x;
      building.position.z = z;
    }
  }

  const grassMaterial = new THREE.MeshStandardMaterial({
    color: 0x386b42
  });

  for (let i = 0; i < 25; i++) {
    const x = (Math.random() - 0.5) * 250;
    const z = (Math.random() - 0.5) * 250;

    if (Math.abs(x) < 30 || Math.abs(z) < 30) continue;

    const trunk = createBox(1, 4, 1, 0x60432e, x, 2, z);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(3.5, 10, 8),
      grassMaterial
    );

    leaves.position.set(x, 6, z);
    scene.add(leaves);
  }
}

function createCar() {
  const carGroup = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.8, 4.5),
    new THREE.MeshStandardMaterial({
      color: 0x1684ff,
      metalness: 0.5,
      roughness: 0.35
    })
  );

  body.position.y = 0.85;
  carGroup.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.8, 2),
    new THREE.MeshStandardMaterial({
      color: 0x182b40,
      metalness: 0.4,
      roughness: 0.2
    })
  );

  cabin.position.set(0, 1.6, -0.35);
  carGroup.add(cabin);

  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111
  });

  const wheelGeometry = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 16);

  for (const x of [-1.3, 1.3]) {
    for (const z of [-1.4, 1.4]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.5, z);
      carGroup.add(wheel);
    }
  }

  carGroup.position.set(0, 0, 12);
  scene.add(carGroup);

  return carGroup;
}

async function startGame() {
  try {
    gameStatus.textContent = "✦ Loading 3D engine...";

    await loadThree();

    if (renderer) {
      cancelAnimationFrame(animationFrame);
      renderer.dispose();
      gameViewport.innerHTML = "";
    }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8db9e5);
    scene.fog = new THREE.Fog(0x8db9e5, 100, 350);

    camera = new THREE.PerspectiveCamera(
      65,
      gameViewport.clientWidth / gameViewport.clientHeight,
      0.1,
      1000
    );

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(gameViewport.clientWidth, gameViewport.clientHeight);
    renderer.shadowMap.enabled = true;

    gameViewport.innerHTML = "";
    gameViewport.appendChild(renderer.domElement);

    const ambient = new THREE.HemisphereLight(0xffffff, 0x52627c, 2);
    scene.add(ambient);

    const sunlight = new THREE.DirectionalLight(0xffffff, 2.5);
    sunlight.position.set(40, 80, 30);
    sunlight.castShadow = true;
    scene.add(sunlight);

    createCity();
    car = createCar();

    camera.position.set(0, 8, 22);
    camera.lookAt(car.position);

    gameSpeed = 0;
    steering = 0;
    gameStarted = true;

    gameStatus.textContent =
      "✓ StreetDrive 3D is ready! Use W/A/S/D or arrow keys to drive.";

    gameLoading.style.display = "none";
    gameEditButton.disabled = false;
    downloadGameButton.disabled = false;

    animateGame();

  } catch (error) {
    gameStatus.textContent = "Game error: " + error.message;
    console.error(error);
  }
}

function animateGame() {
  if (!gameStarted || !renderer) return;

  animationFrame = requestAnimationFrame(animateGame);

  const forward = keys["w"] || keys["arrowup"];
  const backward = keys["s"] || keys["arrowdown"];
  const left = keys["a"] || keys["arrowleft"];
  const right = keys["d"] || keys["arrowright"];

  if (forward) gameSpeed = Math.min(gameSpeed + 0.008, 0.55);
  else if (backward) gameSpeed = Math.max(gameSpeed - 0.008, -0.25);
  else gameSpeed *= 0.97;

  if (left) steering = Math.min(steering + 0.025, 0.55);
  else if (right) steering = Math.max(steering - 0.025, -0.55);
  else steering *= 0.9;

  car.rotation.y += steering * gameSpeed;

  car.position.x += Math.sin(car.rotation.y) * gameSpeed;
  car.position.z += Math.cos(car.rotation.y) * gameSpeed;

  car.position.x = THREE.MathUtils.clamp(car.position.x, -240, 240);
  car.position.z = THREE.MathUtils.clamp(car.position.z, -240, 240);

  const targetCamera = new THREE.Vector3(
    car.position.x - Math.sin(car.rotation.y) * 11,
    car.position.y + 7,
    car.position.z - Math.cos(car.rotation.y) * 11
  );

  camera.position.lerp(targetCamera, 0.08);

  camera.lookAt(
    car.position.x,
    car.position.y + 1,
    car.position.z
  );

  renderer.render(scene, camera);
}

function restartGame() {
  startGame();
}

async function generateGame() {
  const prompt = gamePrompt.value.trim();

  if (!prompt || gameButton.disabled) return;

  gameButton.disabled = true;
  gameButton.textContent = "Creating...";
  gameStatus.textContent = "✦ Preparing your 3D game...";

  try {
    // V1 game generation starts with our playable StreetDrive engine.
    await startGame();

    generatedGameHTML = createDownloadableGame();
    gameStatus.textContent =
      "✓ Your StreetDrive 3D prototype is ready. AI game generation will be connected next.";

  } catch (error) {
    gameStatus.textContent = "Error: " + error.message;
  } finally {
    gameButton.disabled = false;
    gameButton.textContent = "✦ Generate 3D Game";
  }
}

function createDownloadableGame() {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>StreetDrive 3D</title>
<style>
body{margin:0;overflow:hidden;font-family:Arial;background:#111;color:white}
#game{width:100vw;height:100vh}
#help{position:absolute;top:12px;left:12px;padding:12px;background:#0009;border-radius:10px}
</style>
</head>
<body>
<div id="help">STREETDRIVE 3D<br>WASD / Arrow keys to drive</div>
<div id="game"></div>
<script type="module">
import * as THREE from "${THREE_URL}";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8db9e5);
scene.fog = new THREE.Fog(0x8db9e5,100,350);

const camera = new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,1000);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
document.getElementById("game").appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff,0x52627c,2));

const sun = new THREE.DirectionalLight(0xffffff,2.5);
sun.position.set(40,80,30);
scene.add(sun);

function box(w,h,d,color,x,y,z){
 const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));
 mesh.position.set(x,y,z);
 scene.add(mesh);
 return mesh;
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshStandardMaterial({color:0x252c32}));
ground.rotation.x=-Math.PI/2;
ground.position.y=-.15;
scene.add(ground);

const road = new THREE.Mesh(new THREE.PlaneGeometry(30,500),new THREE.MeshStandardMaterial({color:0x25262a}));
road.rotation.x=-Math.PI/2;
scene.add(road);

const cross = new THREE.Mesh(new THREE.PlaneGeometry(500,30),new THREE.MeshStandardMaterial({color:0x25262a}));
cross.rotation.x=-Math.PI/2;
cross.position.y=.01;
scene.add(cross);

for(let x=-110;x<=110;x+=22){
 for(let z=-110;z<=110;z+=22){
  if(Math.abs(x)<23||Math.abs(z)<23)continue;
  const h=12+Math.random()*35;
  box(11,h,10,0x65718a,x,h/2,z);
 }
}

const car = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(2.5,.8,4.5),new THREE.MeshStandardMaterial({color:0x1684ff}));
body.position.y=.85;
car.add(body);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8,.8,2),new THREE.MeshStandardMaterial({color:0x182b40}));
cabin.position.set(0,1.6,-.35);
car.add(cabin);
scene.add(car);
car.position.z=12;

const keys={};
addEventListener("keydown",e=>keys[e.key.toLowerCase()]=true);
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);

let speed=0,steer=0;

function animate(){
 requestAnimationFrame(animate);
 if(keys.w||keys.arrowup)speed=Math.min(speed+.008,.55);
 else if(keys.s||keys.arrowdown)speed=Math.max(speed-.008,-.25);
 else speed*=.97;
 if(keys.a||keys.arrowleft)steer=Math.min(steer+.025,.55);
 else if(keys.d||keys.arrowright)steer=Math.max(steer-.025,-.55);
 else steer*=.9;
 car.rotation.y+=steer*speed;
 car.position.x+=Math.sin(car.rotation.y)*speed;
 car.position.z+=Math.cos(car.rotation.y)*speed;
 camera.position.lerp(new THREE.Vector3(car.position.x-Math.sin(car.rotation.y)*11,7,car.position.z-Math.cos(car.rotation.y)*11),.08);
 camera.lookAt(car.position.x,1,car.position.z);
 renderer.render(scene,camera);
}
animate();
addEventListener("resize",()=>{
 camera.aspect=innerWidth/innerHeight;
 camera.updateProjectionMatrix();
 renderer.setSize(innerWidth,innerHeight);
});
</script>
</body>
</html>`;
}

async function editGame() {
  const prompt = gameEditPrompt.value.trim();

  if (!prompt) return;

  gameEditStatus.textContent =
    "AI game editing will be connected in the next backend update.";

  gameEditPrompt.value = "";
}

function downloadGame() {
  if (!generatedGameHTML) return;
  downloadFile(generatedGameHTML, "streetdrive-3d.html");
}

function setMode(mode) {
  currentMode = mode;

  const isWebsite = mode === "website";
  const isGame = mode === "game";
  const isCreator = isWebsite || isGame;

  creatorPanel.hidden = !isWebsite;
  creatorPanel.style.display = isWebsite ? "block" : "none";

  gameStudio.hidden = !isGame;
  gameStudio.style.display = isGame ? "block" : "none";

  welcome.style.display = isCreator ? "none" : "block";

  conversation.style.display = isCreator ? "none" :
    (messages.length ? "block" : "none");

  composerArea.style.display = isCreator ? "none" : "block";

  promptBox.placeholder = {
    chat: "Ask Hasnx AI anything...",
    website: "Describe the website you want to build...",
    code: "What do you want to code?",
    game: "Describe your dream game...",
    image: "Describe the image you want to create...",
    research: "What topic should I research..."
  }[mode];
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

gameButton.addEventListener("click", generateGame);
restartButton.addEventListener("click", restartGame);
gameEditButton.addEventListener("click", editGame);
downloadGameButton.addEventListener("click", downloadGame);

window.addEventListener("keydown", event => {
  keys[event.key.toLowerCase()] = true;
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

window.addEventListener("resize", () => {
  if (!renderer || !camera || !gameStarted) return;

  const width = gameViewport.clientWidth;
  const height = gameViewport.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
    setMode(button.dataset.mode);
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
  welcome.style.display = currentMode === "website" ||
    currentMode === "game" ? "none" : "block";
  promptBox.value = "";
});
