/* Origina 共用紀錄（12/27）
 * 一份紀錄、到處都能記：日晷看全部（照三殿分），各 App 只看自己的。
 * 資料：localStorage「origina.journal.v1」＋ OneDrive「應用程式/Origina/Journal/journal.json」，用 id＋時間合併，不會互相蓋掉。
 * 用法（各 App）：<script src="https://fuwei0618-cmd.github.io/Entry/sync/origina-rec.js" data-app="vocal" data-hall="t"></script>
 *   data-app   vocal / cathay / venus …；data-hall  t 媽祖殿・c 財神殿・v 月老殿・me 雜記；data-tpl  simple / cathay（不寫就照 App 自動選）
 *   data-pos   bl（左下，預設）/ br；data-offset 離底部（px，預設 84）
 * 日晷：OriginaRec.mount(元素, {all:true}) */
(function () {
  "use strict";
  if (window.OriginaRec) return;
  const KEY = "origina.journal.v1", FILE = "Journal/journal.json";
  const HUB = "https://fuwei0618-cmd.github.io";
  const HALLS = { t: ["", "Teresa", "#C9705A"], c: ["", "Chiara", "#A88A5C"], v: ["", "LuckyLene", "#B5546F"], me: ["", "BabyKing", "#7B8494"] };   /* 12/27：三殿改名、拿掉符號；看自己＝BabyKing */
  const APPS = { vocal: ["Vocal", "t"], cathay: ["Cathay", "c"], venus: ["維納斯", "v"], gym: ["健身房", "v"], hh: ["高跟鞋", "v"], origina: ["日晷", "me"] };
  const TPL = {
    simple: [["text", "寫點什麼", 12]],
    cathay: [["csn", "CSN", 2], ["share", "心得分享", 3], ["topic", "專題內容", 3], ["other", "其他", 2]]
  };
  const tplOf = (app, hall) => app === "cathay" || (hall === "c" && app === "cathay") ? "cathay" : "simple";

  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const now = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const load = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); return j && j.items ? j : { items: [] }; } catch (e) { return { items: [] }; } };
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  let D = load();
  const views = new Set();
  const redraw = () => views.forEach(f => { try { f(); } catch (e) {} });

  /* ---------- OneDrive：合併（每筆取較新的那份；刪除留記號） ---------- */
  function merge(a, b) {
    const m = new Map();
    for (const x of (a.items || [])) m.set(x.id, x);
    for (const x of (b.items || [])) { const y = m.get(x.id); if (!y || (x.at || 0) > (y.at || 0)) m.set(x.id, x); }
    return { items: [...m.values()] };
  }
  const sig = d => (d.items || []).map(x => x.id + ":" + (x.at || 0)).sort().join("|");
  let syncing = null, syncState = "";
  function needSync() { return new Promise(res => { if (window.OriginaSync && OriginaSync.api) return res(); const s = document.createElement("script"); s.src = HUB + "/Entry/sync/origina-sync.js"; s.onload = () => res(); s.onerror = () => res(); document.head.appendChild(s); }); }
  async function sync() {
    if (syncing) return syncing;
    syncing = (async () => {
      await needSync();
      if (!window.OriginaSync || !OriginaSync.api) { syncState = "off"; return; }
      try {
        const tok = await OriginaSync.getToken(); if (!tok) { syncState = "login"; redraw(); return; }
        const remote = (await OriginaSync.api.getJSON(FILE)) || { items: [] };
        const local = load(), m = merge(local, remote);
        if (sig(m) !== sig(local)) { D = m; store(D); redraw(); }
        if (sig(m) !== sig(remote)) await OriginaSync.api.putJSON(FILE, { updatedAt: Date.now(), items: m.items });
        syncState = "ok";
      } catch (e) { syncState = "err"; }
      redraw();
    })().finally(() => { syncing = null; });
    return syncing;
  }
  let tmr = null;
  const later = () => { clearTimeout(tmr); tmr = setTimeout(sync, 800); };
  function put(x) { D = load(); x.at = Date.now(); const i = D.items.findIndex(y => y.id === x.id); if (i >= 0) D.items[i] = x; else D.items.push(x); store(D); redraw(); later(); }
  addEventListener("storage", e => { if (e.key === KEY) { D = load(); redraw(); } });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });

  /* ---------- 樣式 ---------- */
  const css = `
.orc{font:inherit;color:#2F2C28;--ln:rgba(60,50,40,.14);--mu:#8A8378}
.orc *{box-sizing:border-box}
.orc-top{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px}
.orc-chip{font:inherit;font-size:13px;border:1px solid var(--ln);background:#FFFDF8;border-radius:999px;padding:5px 12px;cursor:pointer;color:inherit}
.orc-chip[aria-pressed=true]{background:#2F2C28;color:#FFF8EE;border-color:#2F2C28}
.orc-add{font:inherit;font-size:14px;font-weight:700;border:0;background:#2F2C28;color:#FFF8EE;border-radius:999px;padding:7px 16px;cursor:pointer;margin-left:auto}
.orc-day{font-size:12px;color:var(--mu);letter-spacing:.08em;margin:14px 0 6px}
.orc-card{display:block;width:100%;text-align:left;font:inherit;color:inherit;background:#FFFDF8;border:1px solid var(--ln);border-left:4px solid var(--c);border-radius:10px;padding:9px 12px;margin:0 0 6px;cursor:pointer}
.orc-meta{font-size:11.5px;color:var(--mu);display:flex;gap:6px;align-items:center}
.orc-meta b{color:var(--c);font-weight:700}
.orc-t{font-weight:700;font-size:15px;margin:2px 0 1px}
.orc-p{font-size:13.5px;line-height:1.55;color:#5A544B;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}
.orc-p i{font-style:normal;color:var(--c);font-weight:700;margin-right:4px}
.orc-empty{font-size:14px;color:var(--mu);padding:18px 4px}
.orc-sync{font-size:12px;color:var(--mu)}.orc-sync button{font:inherit;font-size:12px;border:1px solid var(--ln);background:#FFFDF8;border-radius:999px;padding:2px 10px;cursor:pointer}
.orc-ov{position:fixed;inset:0;background:rgba(30,26,22,.42);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center}
.orc-sh{background:#F6F1E8;width:min(860px,100%);max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px))}
@media(min-width:760px){.orc-ov{align-items:center}.orc-sh{border-radius:16px}}
.orc-h{display:flex;align-items:center;gap:8px;margin:0 0 10px}.orc-h h3{margin:0;font-size:18px;flex:1}
.orc-x{font:inherit;border:0;background:none;font-size:20px;cursor:pointer;color:var(--mu)}
.orc-f label{display:block;font-size:12.5px;color:var(--mu);margin:10px 0 4px}
.orc-f input,.orc-f textarea,.orc-f select{width:100%;font:inherit;font-size:16px;border:1px solid var(--ln);border-radius:10px;background:#FFFDF8;padding:8px 10px;color:inherit}
.orc-f textarea{resize:vertical;line-height:1.65;min-height:9em;overflow:hidden}
.orc-row>*{min-width:0}.orc-f input[type=date],.orc-f input[type=time]{-webkit-appearance:none;appearance:none;min-height:44px}
.orc-row{display:flex;gap:8px}.orc-row>*{flex:1}
.orc-halls{display:flex;flex-wrap:wrap;gap:6px}
.orc-acts{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
.orc-acts button{font:inherit;font-size:15px;border:1px solid var(--ln);background:#FFFDF8;border-radius:999px;padding:8px 18px;cursor:pointer;color:inherit}
.orc-acts .pri{background:#2F2C28;color:#FFF8EE;border-color:#2F2C28;font-weight:700}
.orc-acts .del{margin-right:auto;color:#A0453A}
.orc-fab{position:fixed;z-index:2147482000;font:inherit;font-size:13.5px;font-weight:700;border:0;border-radius:999px;padding:9px 15px;background:#2F2C28;color:#FFF8EE;box-shadow:0 4px 14px rgba(0,0,0,.18);cursor:pointer}`;
  function addCss() { if (document.getElementById("orc-css")) return; const s = document.createElement("style"); s.id = "orc-css"; s.textContent = css; document.head.appendChild(s); }

  /* ---------- 顯示 ---------- */
  const preview = x => {
    const T = TPL[x.tpl] || TPL.simple;
    if (x.tpl === "cathay") return T.filter(([k]) => x.f && x.f[k]).map(([k, n]) => `<i>${esc(n)}</i>${esc(x.f[k])}`).join("　");
    return esc((x.f && x.f.text) || "");
  };
  const wk = d => "日一二三四五六"[new Date(d + "T00:00").getDay()];
  function listHTML(o) {
    const items = load().items.filter(x => !x.del && (o.all ? (!o.filter || o.filter === "all" || x.hall === o.filter) : x.app === o.app))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    if (!items.length) return `<div class="orc-empty">還沒有紀錄。按「＋ 記一筆」寫第一筆。</div>`;
    let last = "", h = "";
    for (const x of items) {
      if (x.date !== last) { last = x.date; h += `<div class="orc-day">${+x.date.slice(5, 7)}/${+x.date.slice(8)}（${wk(x.date)}）</div>`; }
      const H = HALLS[x.hall] || HALLS.me, A = APPS[x.app];
      h += `<button class="orc-card" data-orc-id="${x.id}" style="--c:${H[2]}"><div class="orc-meta"><b>${H[1]}</b>${A && o.all ? "・" + esc(A[0]) : ""}${x.time ? "・" + esc(x.time) : ""}</div>${x.title ? `<div class="orc-t">${esc(x.title)}</div>` : ""}<div class="orc-p">${preview(x)}</div></button>`;
    }
    return h;
  }
  function syncHTML() {
    if (syncState === "login") return `<span class="orc-sync">還沒登入 OneDrive，紀錄只存在這台 <button data-orc-login>登入</button></span>`;
    if (syncState === "err") return `<span class="orc-sync">同步失敗，等等再試 <button data-orc-sync>重試</button></span>`;
    if (syncState === "ok") return `<span class="orc-sync">☁︎ 已同步</span>`;
    return "";
  }
  function mount(el, o) {
    o = Object.assign({ all: false, filter: "all" }, o || {}); addCss(); if (o.all) { const n = importHash(); if (n > 0) setTimeout(() => alert("加進紀錄了：" + n + " 筆"), 50); }
    if (o.all) { try { o.filter = localStorage.getItem("origina.journal.filter") || "all"; } catch (e) {} }
    el.classList.add("orc");
    const draw = () => {
      el.innerHTML = `<div class="orc-top">${o.all ? [["all", "全部"], ...Object.entries(HALLS).map(([k, v]) => [k, v[1]])].map(([k, n]) => `<button class="orc-chip" data-orc-f="${k}" aria-pressed="${o.filter === k}">${n}</button>`).join("") : ""}${syncHTML()}<button class="orc-add" data-orc-new>＋ 記一筆</button></div>${listHTML(o)}`;
    };
    el.addEventListener("click", e => {
      const f = e.target.closest("[data-orc-f]"); if (f) { o.filter = f.dataset.orcF; try { localStorage.setItem("origina.journal.filter", o.filter); } catch (x) {} draw(); return; }
      if (e.target.closest("[data-orc-new]")) { edit(null, o); return; }
      if (e.target.closest("[data-orc-login]")) { OriginaSync && OriginaSync.login(false); return; }
      if (e.target.closest("[data-orc-sync]")) { sync(); return; }
      const c = e.target.closest("[data-orc-id]"); if (c) { const x = load().items.find(y => y.id === c.dataset.orcId); if (x) edit(x, o); }
    });
    views.add(draw); draw(); sync();
    return { redraw: draw };
  }

  /* ---------- 新增／修改 ---------- */
  function sheet(html, bind) {
    addCss();
    const ov = document.createElement("div"); ov.className = "orc-ov orc"; ov.innerHTML = `<div class="orc-sh">${html}</div>`;
    const close = () => { ov.remove(); document.documentElement.style.overflow = ""; };
    ov.addEventListener("click", e => { if (e.target === ov || e.target.closest(".orc-x,[data-orc-x]")) close(); });
    document.body.appendChild(ov); document.documentElement.style.overflow = "hidden"; bind && bind(ov.firstChild, close); return close;
  }
  function edit(x, o) {
    const isNew = !x;
    const hall0 = x ? x.hall : (o.all ? (o.filter && o.filter !== "all" ? o.filter : "me") : (o.hall || (APPS[o.app] || [, "me"])[1]));
    x = x ? JSON.parse(JSON.stringify(x)) : { id: uid(), date: today(), time: now(), app: o.all ? "origina" : o.app, hall: hall0, title: "", f: {} };
    x.tpl = x.tpl || o.tpl || tplOf(x.app, x.hall);
    const fields = () => (TPL[x.tpl] || TPL.simple).map(([k, n, r]) => `<label>${esc(n)}</label><textarea data-k="${k}" rows="${r}">${esc((x.f || {})[k] || "")}</textarea>`).join("");
    sheet(`<div class="orc-h"><h3>${isNew ? "記一筆" : "這一筆"}</h3><button class="orc-x" aria-label="關閉">✕</button></div>
      <div class="orc-f">
        ${o.all ? `<label>放哪一殿</label><div class="orc-halls">${Object.entries(HALLS).map(([k, v]) => `<button type="button" class="orc-chip" data-h="${k}" aria-pressed="${x.hall === k}">${v[1]}</button>`).join("")}</div>
        <label>格式</label><div class="orc-halls"><button type="button" class="orc-chip" data-tp="simple" aria-pressed="${x.tpl === "simple"}">一般</button><button type="button" class="orc-chip" data-tp="cathay" aria-pressed="${x.tpl === "cathay"}">Cathay（CSN・心得・專題）</button></div>` : ""}
        <div class="orc-row"><div><label>日期</label><input type="date" id="orc-d" value="${esc(x.date)}"></div><div><label>時間</label><input type="time" id="orc-tm" value="${esc(x.time)}"></div></div>
        <label>標題（可以不寫）</label><input id="orc-ti" value="${esc(x.title)}">
        <div id="orc-fs">${fields()}</div>
      </div>
      <div class="orc-acts">${isNew ? "" : `<button class="del" data-del>刪除</button>`}<button data-orc-x>取消</button><button class="pri" data-ok>存起來</button></div>`,
      (box, close) => {
        const keep = () => { box.querySelectorAll("#orc-fs [data-k]").forEach(t => { x.f[t.dataset.k] = t.value; }); };
        box.addEventListener("click", e => {
          const h = e.target.closest("[data-h]"); if (h) { x.hall = h.dataset.h; box.querySelectorAll("[data-h]").forEach(b => b.setAttribute("aria-pressed", b === h)); return; }
          const tp = e.target.closest("[data-tp]"); if (tp) { keep(); x.tpl = tp.dataset.tp; box.querySelectorAll("[data-tp]").forEach(b => b.setAttribute("aria-pressed", b === tp)); box.querySelector("#orc-fs").innerHTML = fields(); return; }
          if (e.target.closest("[data-del]")) { if (!confirm("確定刪除這一筆？")) return; put({ id: x.id, del: 1, date: x.date, time: x.time }); close(); return; }
          if (e.target.closest("[data-ok]")) {
            keep(); x.date = box.querySelector("#orc-d").value || today(); x.time = box.querySelector("#orc-tm").value || ""; x.title = box.querySelector("#orc-ti").value.trim();
            if (!x.title && !Object.values(x.f).some(v => (v || "").trim())) { close(); return; }
            put(x); close();
          }
        });
        /* 文字框跟著內容長高，不用在小框框裡捲 */
        const fit = t => { t.style.height = "auto"; t.style.height = (t.scrollHeight + 4) + "px"; };
        const fitAll = () => box.querySelectorAll("#orc-fs textarea").forEach(fit);
        box.addEventListener("input", e => { if (e.target.tagName === "TEXTAREA") fit(e.target); });
        new MutationObserver(fitAll).observe(box.querySelector("#orc-fs"), { childList: true });
        setTimeout(fitAll, 0);
        if (isNew) setTimeout(() => { const t = box.querySelector("#orc-fs textarea"); t && t.focus(); }, 60);
      });
  }

  /* ---------- 各 App 的入口：一顆「✎ 紀錄」，打開是這個 App 自己的紀錄 ---------- */
  function fab(o) {
    addCss();
    const b = document.createElement("button"); b.className = "orc-fab"; b.type = "button"; b.textContent = "✎ 紀錄";
    const off = (o.offset || 84) + "px";
    Object.assign(b.style, o.pos === "br" ? { right: "16px" } : { left: "16px" }, { bottom: `calc(${off} + env(safe-area-inset-bottom,0px))` });
    b.onclick = () => {
      const A = APPS[o.app] || [o.app, o.hall || "me"], H = HALLS[o.hall || A[1]] || HALLS.me;
      sheet(`<div class="orc-h"><h3>${esc(A[0])} 的紀錄</h3><button class="orc-x" aria-label="關閉">✕</button></div><div id="orc-in"></div><p style="font-size:12px;color:#8A8378;margin:14px 0 0">這裡記的，日晷「紀錄」也看得到（${H[1]}）。</p>`,
        (box, close) => { const v = mount(box.querySelector("#orc-in"), o); const ob = new MutationObserver(() => { if (!document.body.contains(box)) { views.delete(v.redraw); ob.disconnect(); } }); ob.observe(document.body, { childList: true }); });
    };
    document.body.appendChild(b);
  }

  /* 連結匯入（私人內容只走連結）：#rec=… */
  function importHash() {
    const m = (location.hash || "").match(/#rec=([\w-]+)/); if (!m) return 0;
    try { const b = m[1].replace(/-/g, "+").replace(/_/g, "/"); const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
      let n = 0; D = load(); (j.items || []).forEach(x => { if (!D.items.some(y => y.id === x.id)) { x.at = Date.now(); D.items.push(x); n++; } }); store(D); later();
      history.replaceState(null, "", location.pathname + location.search); return n; } catch (e) { return -1; }
  }
  window.OriginaRec = { mount, fab, sync, importHash, HALLS, APPS };
  const me = document.currentScript;
  if (me && me.dataset.app) {
    const o = { app: me.dataset.app, hall: me.dataset.hall, tpl: me.dataset.tpl, pos: me.dataset.pos || "bl", offset: +me.dataset.offset || 84 };
    const go = () => { fab(o); sync(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  }
})();
