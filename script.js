(() => {
"use strict";
const API_URL = "https://hasnx-ai-backend.whitemoon482.workers.dev/api";
const $ = id => document.getElementById(id);
const state = { mode:"chat", messages:[], files:[], selectedFile:"", busy:false, attached:[] };
const modeNames = {chat:"AI Assistant",website:"Website Creator",app:"App Creator",game:"Game Creator",code:"Code Studio"};
const modeHints = {chat:"✦ AI Assistant · Ask a question or describe what you need.",website:"▤ Website Creator · Describe the website you want built.",app:"▦ App Creator · Describe your app idea or prototype.",game:"◉ Game Creator · Describe the game and its controls.",code:"⌘ Code Studio · Build, debug or improve a software project."};
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
function safeText(value){return String(value??"");}
function setMode(mode){if(!modeNames[mode])mode="chat";state.mode=mode;document.querySelectorAll("[data-mode].nav-item").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));$("modeLabel").textContent=modeNames[mode];$("modeHint").textContent=modeHints[mode];$("prompt").placeholder=mode==="chat"?"Message Hasnx AI...":`Describe what you want to create...`; }
function addMessage(role,content){state.messages.push({role,content});renderMessage(role,content);saveState();}
function renderMessage(role,content){const row=document.createElement("div");row.className=`message ${role}`;const avatar=document.createElement("div");avatar.className="msg-avatar";avatar.textContent=role==="user"?"H":"✦";const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=content;row.append(avatar,bubble);$("conversation").appendChild(row);row.scrollIntoView({block:"nearest",behavior:"smooth"});}
function showWelcome(show){$("welcome").classList.toggle("hidden",!show);}
function saveState(){try{localStorage.setItem("hasnx_v2_messages",JSON.stringify(state.messages.slice(-60)));localStorage.setItem("hasnx_v2_mode",state.mode);}catch{}}
function loadState(){try{state.messages=JSON.parse(localStorage.getItem("hasnx_v2_messages")||"[]");state.mode=localStorage.getItem("hasnx_v2_mode")||"chat";}catch{state.messages=[];}setMode(state.mode);state.messages.forEach(m=>renderMessage(m.role,m.content));showWelcome(state.messages.length===0);}
function setBusy(value){state.busy=value;$("sendBtn").disabled=value;$("sendBtn").innerHTML=value?"Working…":"Send <span>➤</span>";}
async function callApi(payload){const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});let data;try{data=await response.json();}catch{throw new Error(`Server returned an unreadable response (${response.status}).`);}if(!response.ok)throw new Error(data.error||`Request failed (${response.status}).`);return data;}
function showProject(project,reply){state.files=Array.isArray(project.files)?project.files:[];state.selectedFile=state.files[0]?.path||"";$("projectTitle").textContent=project.name||"Your project";$("projectDescription").textContent=project.description||reply||"";$("fileCount").textContent=state.files.length;$("projectPanel").classList.remove("hidden");renderFiles();showFile(state.selectedFile);$("projectPanel").scrollIntoView({behavior:"smooth",block:"start"});}
function renderFiles(){const wrap=$("files");wrap.replaceChildren();state.files.forEach(file=>{const btn=document.createElement("button");btn.className="file-item"+(file.path===state.selectedFile?" active":"");btn.textContent="▧ "+file.path;btn.addEventListener("click",()=>{state.selectedFile=file.path;renderFiles();showFile(file.path);});wrap.appendChild(btn);});}
function showFile(path){const file=state.files.find(f=>f.path===path);$("currentFile").textContent=path||"Select a file";$("fileContent").textContent=file?.content||"No file selected.";}
function buildPreview(){const html=state.files.find(f=>f.path.toLowerCase().endsWith(".html"));if(!html){toast("This project has no HTML preview file.");return;}let doc=html.content;const css=state.files.filter(f=>f.path.toLowerCase().endsWith(".css")).map(f=>f.content).join("\n");const js=state.files.filter(f=>f.path.toLowerCase().endsWith(".js")).map(f=>f.content).join("\n");doc=doc.replace(/<link[^>]+href=["'][^"']+\.css[^"']*["'][^>]*>/gi,"");doc=doc.replace("</head>",`<style>${css.replace(/<\/style/gi,"<\\/style")}</style></head>`);doc=doc.replace(/<script[^>]+src=["'][^"']+\.js[^"']*["'][^>]*><\/script>/gi,"");doc=doc.replace("</body>",`<script>${js.replace(/<\/script/gi,"<\\/script")}</script></body>`);$("previewFrame").srcdoc=doc;$("previewModal").classList.remove("hidden");}
async function downloadZip(){if(!state.files.length){toast("Create a project first.");return;}if(!window.JSZip){toast("ZIP library did not load. Refresh and try again.");return;}const zip=new JSZip();state.files.forEach(f=>zip.file(f.path,f.content));const blob=await zip.generateAsync({type:"blob"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=(($("projectTitle").textContent||"hasnx-project").toLowerCase().replace(/[^a-z0-9]+/g,"-"))+".zip";a.click();URL.revokeObjectURL(url);}
async function send(){if(state.busy)return;const prompt=$("prompt").value.trim();if(!prompt&&!state.attached.length)return;const fullPrompt=prompt+(state.attached.length?"\n\nAttached text files:\n"+state.attached.map(f=>`--- ${f.name} ---\n${f.content}`).join("\n\n"):"");$("prompt").value="";state.attached=[];showWelcome(false);$("projectPanel").classList.add("hidden");addMessage("user",fullPrompt);setBusy(true);const typing=document.createElement("div");typing.className="typing";typing.textContent="Hasnx AI is thinking…";$("conversation").appendChild(typing);
try{
 let result;
 if(state.mode==="chat"){
   result=await callApi({action:"chat",prompt:fullPrompt,messages:state.messages.slice(0,-1)});
   const reply=result.reply||result.message||"I couldn't produce a reply.";typing.remove();addMessage("assistant",reply);
 }else{
   result=await callApi({action:"agent",mode:state.mode,prompt:fullPrompt,messages:state.messages.slice(0,-1),existingFiles:state.files});
   typing.remove();
   if(result.type==="project"&&result.project){const reply=result.reply||result.message||"Project created.";addMessage("assistant",reply);showProject(result.project,reply);}
   else addMessage("assistant",result.reply||result.error||"The project could not be generated.");
 }
}catch(error){typing.remove();addMessage("assistant","I couldn't complete that request: "+error.message+"\n\nCheck that the Cloudflare Worker is deployed and its API is reachable.");}
finally{setBusy(false);}
}
function newChat(){state.messages=[];state.files=[];state.selectedFile="";$("conversation").replaceChildren();$("projectPanel").classList.add("hidden");showWelcome(true);saveState();toast("New chat started.");}
function init(){
 loadState();
 document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>setMode(btn.dataset.mode)));
 document.querySelectorAll(".quick-card").forEach(btn=>btn.addEventListener("click",()=>{setMode(btn.dataset.mode);$("prompt").value=btn.dataset.prompt;$("prompt").focus();}));
 $("newChat").addEventListener("click",newChat);
 $("clearBtn").addEventListener("click",newChat);
 $("sendBtn").addEventListener("click",send);
 $("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
 $("attachBtn").addEventListener("click",()=>$("fileInput").click());
 $("fileInput").addEventListener("change",async e=>{for(const file of Array.from(e.target.files||[]).slice(0,5)){if(file.size>100000){toast(`${file.name} is too large (max 100 KB).`);continue;}state.attached.push({name:file.name,content:await file.text()});}if(state.attached.length)toast(`${state.attached.length} text file(s) ready to attach.`);e.target.value="";});
 $("previewBtn").addEventListener("click",buildPreview);
 $("downloadBtn").addEventListener("click",downloadZip);
 $("copyFile").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("fileContent").textContent);toast("Code copied.");}catch{toast("Clipboard permission was blocked.");}});
 $("closePreview").addEventListener("click",()=>$("previewModal").classList.add("hidden"));
 $("previewModal").addEventListener("click",e=>{if(e.target===$("previewModal"))$("previewModal").classList.add("hidden");});
 $("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
 document.addEventListener("click",e=>{if(window.innerWidth<=850&&!$("sidebar").contains(e.target)&&!$("menuBtn").contains(e.target))$("sidebar").classList.remove("open");});
}
document.addEventListener("DOMContentLoaded",init);
})();