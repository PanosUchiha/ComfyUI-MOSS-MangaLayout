import { app } from "../../scripts/app.js";

/** Shared read-only prompt preview / warning dialog for the layout editor and structured node. */
const MODAL_ID = "moss-preview-modal";

function closeModal() {
  const el = document.getElementById(MODAL_ID);
  if (el) el.remove();
  document.removeEventListener("keydown", onEsc, true);
}
function onEsc(e) {
  if (e.key === "Escape") { e.stopPropagation(); closeModal(); }
}

async function copyText(text) {
  const s = String(text || "");
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(s); return true; }
  } catch (_) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (_) { return false; }
}

function statsLine(stats) {
  if (!stats || typeof stats !== "object") return "";
  const parts = [];
  if (stats.panels != null) parts.push(`Panels: ${stats.panels}`);
  if (stats.texts != null) parts.push(`Text boxes: ${stats.texts}`);
  if (stats.chars != null) parts.push(`Prompt: ${stats.chars} characters`);
  if (stats.approx_tokens != null) parts.push(`Approx. ${stats.approx_tokens} tokens`);
  if (stats.layout_chars != null && stats.layout_chars !== stats.chars) parts.push(`Layout prompt: ${stats.layout_chars} characters`);
  return parts.join(" · ");
}

function makeButton(text, style = "") {
  const b = document.createElement("button");
  b.textContent = text;
  b.style.cssText = "background:#2b2b36;color:#eee;border:1px solid #5a5a6a;border-radius:4px;padding:4px 10px;cursor:pointer;font:12px sans-serif;" + style;
  return b;
}

/**
 * Open the preview dialog.
 * opts: {title, tabs:[{label,text}], stats, warnings:[{level,code,message}], error, note}
 */
function openPreview(opts = {}) {
  closeModal();
  const title = opts.title || "Prompt preview / layout checks";
  const tabs = Array.isArray(opts.tabs) ? opts.tabs.filter(t => t && typeof t.text === "string") : [];
  const warnings = Array.isArray(opts.warnings) ? opts.warnings : [];
  const error = opts.error || null;
  const stats = opts.stats || null;

  const overlay = document.createElement("div");
  overlay.id = MODAL_ID;
  overlay.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.64);display:flex;align-items:center;justify-content:center;padding:22px;box-sizing:border-box";
  const card = document.createElement("div");
  card.style.cssText = "background:#1e1e26;color:#eee;border:1px solid #555;border-radius:8px;max-width:920px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 14px 44px rgba(0,0,0,.55);font:13px/1.5 sans-serif;overflow:hidden";

  // header
  const head = document.createElement("div");
  head.style.cssText = "display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid #3a3a48;background:#25252f";
  const h = document.createElement("div");
  h.textContent = title;
  h.style.cssText = "font-weight:bold;color:#ffe08a;flex:1 1 auto;font-size:14px";
  const x = makeButton("×");
  x.title = "Close (Esc)";
  x.style.padding = "0 8px";
  x.onclick = closeModal;
  head.append(h, x);

  // stats
  const body = document.createElement("div");
  body.style.cssText = "padding:10px 14px 4px;overflow:auto;flex:1 1 auto;display:flex;flex-direction:column;gap:8px;min-height:0";
  const st = statsLine(stats);
  if (st) {
    const s = document.createElement("div");
    s.textContent = st;
    s.style.cssText = "color:#a9c7ff;font-size:12px";
    body.append(s);
  }

  // warnings / error
  if (error) {
    const e = document.createElement("div");
    e.textContent = "✖ " + String(error);
    e.style.cssText = "color:#ffb4b4;background:#3a2024;border:1px solid #7a333a;border-radius:5px;padding:7px 9px;line-height:1.5;white-space:pre-wrap";
    body.append(e);
  }
  if (warnings.length) {
    const box = document.createElement("div");
    box.style.cssText = "max-height:150px;overflow:auto;border:1px solid #3a3a48;border-radius:5px;padding:5px 8px;background:#18181f;display:flex;flex-direction:column;gap:3px";
    for (const w of warnings) {
      const row = document.createElement("div");
      const isInfo = w.level === "info";
      row.textContent = (isInfo ? "ℹ " : "⚠ ") + String(w.message || "");
      row.style.cssText = "font-size:12px;line-height:1.45;color:" + (isInfo ? "#9ecbff" : "#ffd08a") + ";padding:1px 0;border-left:2px solid " + (isInfo ? "#3b6ea8" : "#b8792a") + ";padding-left:6px";
      box.append(row);
    }
    body.append(box);
  } else if (!error) {
    const ok = document.createElement("div");
    ok.textContent = "✓ No layout warnings (out of bounds, overlaps, or excessive length)."
    ok.style.cssText = "color:#9fe0a7;font-size:12px";
    body.append(ok);
  }

  // tabs + prompt textarea
  let current = 0;
  let area = null;
  if (tabs.length) {
    const tabRow = document.createElement("div");
    tabRow.style.cssText = "display:flex;gap:4px;flex-wrap:wrap";
    const btns = [];
    const setTab = (i) => {
      current = i;
      if (area) area.value = tabs[i].text;
      btns.forEach((b, k) => {
        b.style.background = k === i ? "#3a3f55" : "#2b2b36";
        b.style.borderColor = k === i ? "#8f9bd0" : "#5a5a6a";
        b.style.color = k === i ? "#fff" : "#ccc";
      });
    };
    tabs.forEach((t, i) => {
      const b = makeButton(t.label || ("Version " + (i + 1)));
      b.onclick = () => setTab(i);
      btns.push(b);
      tabRow.append(b);
    });
    body.append(tabRow);
    area = document.createElement("textarea");
    area.readOnly = true;
    area.wrap = "off";
    area.spellcheck = false;
    area.style.cssText = "width:100%;box-sizing:border-box;min-height:200px;flex:1 1 auto;resize:vertical;background:#14141a;color:#dfe6f0;border:1px solid #3a3a48;border-radius:5px;padding:8px;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre;overflow:auto";
    setTab(0);
    body.append(area);
  }

  // footer
  const foot = document.createElement("div");
  foot.style.cssText = "display:flex;gap:8px;align-items:center;padding:8px 14px;border-top:1px solid #3a3a48;background:#25252f;flex-wrap:wrap";
  const hint = document.createElement("div");
  hint.textContent = "This is a read-only prompt preview. Return to the node to make changes.";
  hint.style.cssText = "flex:1 1 auto;color:#9a9aa8;font-size:11px";
  foot.append(hint);
  if (tabs.length) {
    const cp = makeButton("Copy current prompt");
    cp.onclick = async () => {
      const okc = await copyText(tabs[current]?.text || "");
      cp.textContent = okc ? "Copied ✓" : "Copy failed";
      setTimeout(() => { cp.textContent = "Copy current prompt"; }, 1400);
    };
    foot.append(cp);
  }
  const dg = makeButton("Copy diagnostics");
  dg.title = "Copy statistics and warnings (not the full prompt) for troubleshooting.";
  dg.onclick = async () => {
    const lines = [title, statsLine(stats) || "(no statistics)"];
    if (error) lines.push("Error: " + error);
    for (const w of warnings) lines.push((w.level === "info" ? "[Info] " : "[Warning] ") + String(w.message || ""));
    const okc = await copyText(lines.join("\n"));
    dg.textContent = okc ? "Diagnostics copied ✓" : "Copy failed";
    setTimeout(() => { dg.textContent = "Copy diagnostics"; }, 1400);
  };
  foot.append(dg);
  const cls = makeButton("Close");
  cls.onclick = closeModal;
  foot.append(cls);

  card.append(head, body, foot);
  overlay.append(card);
  document.body.appendChild(overlay);
  document.addEventListener("keydown", onEsc, true);
  overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) closeModal(); });
  return overlay;
}

window.MOSS_PREVIEW_UI = { open: openPreview, close: closeModal, copyText };
app.registerExtension({ name: "moss.preview.ui" });
