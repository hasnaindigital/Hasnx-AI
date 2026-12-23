
function buildPreview(){
  const htmlFile = state.files.find(f =>
    f.path.toLowerCase() === "index.html" ||
    f.path.toLowerCase().endsWith(".html")
  );

  if(!htmlFile){
    toast("This project has no HTML preview file.");
    return;
  }

  let doc = htmlFile.content;

  const escapeStyle = value =>
    value.replace(/<\/style/gi, "<\\/style");

  const escapeScript = value =>
    value.replace(/<\/script/gi, "<\\/script");

  // Add all generated CSS.
  const css = state.files
    .filter(f => f.path.toLowerCase().endsWith(".css"))
    .map(f => f.content)
    .join("\n");

  if(css){
    const styleTag = `<style>${escapeStyle(css)}</style>`;

    if(/<\/head>/i.test(doc)){
      doc = doc.replace(/<\/head>/i, styleTag + "</head>");
    }else{
      doc = styleTag + doc;
    }
  }

  // Preserve external CSS links and remove local generated CSS links.
  doc = doc.replace(
    /<link\b[^>]*href=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi,
    (tag, src) => /^https?:\/\//i.test(src) || src.startsWith("//")
      ? tag
      : ""
  );

  // Keep external scripts and remove local generated JS script tags.
  doc = doc.replace(
    /<script\b[^>]*src=["']([^"']+\.js(?:\?[^"']*)?)["'][^>]*>\s*<\/script>/gi,
    (tag, src) => /^https?:\/\//i.test(src) || src.startsWith("//")
      ? tag
      : ""
  );

  // Add generated JavaScript files.
  const jsFiles = state.files.filter(f =>
    f.path.toLowerCase().endsWith(".js")
  );

  const scripts = jsFiles.map(file => {
    const name = file.path.split("/").pop().toLowerCase();

    // Use modules for Three.js and files containing ES module syntax.
    const moduleScript =
      /three|module/i.test(name) ||
      /\bimport\s+(?:[\w*$,{]|["'])/.test(file.content) ||
      /\bexport\s+(?:default|const|let|var|function|class|\{)/.test(file.content);

    return `<script ${moduleScript ? 'type="module"' : ''}>${escapeScript(file.content)}</script>`;
  }).join("\n");

  if(scripts){
    if(/<\/body>/i.test(doc)){
      doc = doc.replace(/<\/body>/i, scripts + "</body>");
    }else{
      doc += scripts;
    }
  }

  // Show preview.
  const frame = $("previewFrame");

  frame.onload = () => {
    console.log("Hasnx AI project preview loaded.");
  };

  frame.onerror = () => {
    toast("Preview failed to load.");
  };

  frame.srcdoc = doc;
  $("previewModal").classList.remove("hidden");
}
