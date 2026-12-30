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
        const tok = await OriginaSync.getToken(); if (!tok) { syncState = "login"; redraw(); return; } upMedia();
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

  /* ---------- 照片、影片（先存這台的 IndexedDB，再傳到 OneDrive「Journal/media」） ---------- */
  const MDB = (() => { let p; const db = () => p || (p = new Promise((res, rej) => { const q = indexedDB.open("origina-rec-media", 1); q.onupgradeneeded = () => q.result.createObjectStore("m"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
    const tx = (mode, f) => db().then(d => new Promise((res, rej) => { const t = d.transaction("m", mode), st = t.objectStore("m"), q = f(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    return { get: k => tx("readonly", st => st.get(k)), put: (k, v) => tx("readwrite", st => st.put(v, k)) }; })();
  const PEND = "origina.journal.pending";
  const mName = m => `Journal/media/${m.id}.${m.ext || (m.k === "v" ? "mp4" : "jpg")}`;
  const urls = {};
  async function shrink(file) { try { const bm = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(bm.width, bm.height)); const c = document.createElement("canvas"); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, "image/jpeg", .82)); } catch (e) { return file; } }
  async function addMedia(file) { const v = /^video/.test(file.type); const m = { id: uid(), k: v ? "v" : "p", ext: v ? ((file.name.split(".").pop() || "mp4").toLowerCase()) : "jpg" };
    const b = v ? file : await shrink(file); await MDB.put(m.id, b); urls[m.id] = URL.createObjectURL(b);
    try { const L = JSON.parse(localStorage.getItem(PEND) || "[]"); L.push(m); localStorage.setItem(PEND, JSON.stringify(L)); } catch (e) {} upMedia(); return m; }
  let upping = false;
  async function upMedia() { if (upping) return; upping = true; try { await needSync(); if (!window.OriginaSync || !(await OriginaSync.getToken())) return;
      let L = JSON.parse(localStorage.getItem(PEND) || "[]");
      for (const m of L.slice()) { try { const b = await MDB.get(m.id); if (b) await OriginaSync.api.putBlob(mName(m), b); L = L.filter(x => x.id !== m.id); localStorage.setItem(PEND, JSON.stringify(L)); } catch (e) { break; } } } catch (e) {} finally { upping = false; } }
  async function mediaURL(m) { if (urls[m.id]) return urls[m.id]; let b = await MDB.get(m.id).catch(() => null);
    if (!b) { await needSync(); if (window.OriginaSync && await OriginaSync.getToken()) { b = await OriginaSync.api.getBlob(mName(m)).catch(() => null); if (b) MDB.put(m.id, b).catch(() => {}); } }
    if (!b) return ""; return (urls[m.id] = URL.createObjectURL(b)); }
  function fillThumbs(root) { root.querySelectorAll("[data-orc-m]:not([data-orc-ld])").forEach(async el => { el.dataset.orcLd = 1; const m = JSON.parse(el.dataset.orcM); const u = await mediaURL(m); if (!u) { el.classList.add("miss"); return; }
      if (m.k === "v") { const v = document.createElement("video"); v.src = u + "#t=0.1"; v.muted = true; v.playsInline = true; v.preload = "metadata"; el.prepend(v); } else el.style.backgroundImage = `url(${u})`; }); }
  const thumbsHTML = (L, edit) => (L && L.length) ? `<div class="orc-th">${L.map(m => `<div class="orc-tm${m.k === "v" ? " v" : ""}" data-orc-m='${JSON.stringify(m)}' data-orc-view>${edit ? `<button type="button" class="orc-mx" data-mdel="${m.id}">✕</button>` : ""}</div>`).join("")}</div>` : "";
  function viewMedia(m) { mediaURL(m).then(u => { if (!u) return; sheet(m.k === "v" ? `<video src="${u}" controls playsinline autoplay style="width:100%;max-height:78vh;border-radius:10px;background:#000"></video>` : `<img src="${u}" style="width:100%;max-height:80vh;object-fit:contain;border-radius:10px">`); }); }
  document.addEventListener("click", e => { const t = e.target.closest("[data-orc-view]"); if (!t || e.target.closest("[data-mdel]")) return; if (t.closest(".orc-card")) return; e.stopPropagation(); viewMedia(JSON.parse(t.dataset.orcM)); }, true);
  addEventListener("online", upMedia);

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
.orc-th{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:5px;margin-top:6px}
.orc-tm{position:relative;aspect-ratio:1;border-radius:8px;background:#E6DED2 center/cover no-repeat;overflow:hidden;cursor:pointer}
.orc-tm video{width:100%;height:100%;object-fit:cover;pointer-events:none}.orc-tm.v::after{content:"▶";position:absolute;inset:0;display:grid;place-items:center;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.orc-tm.miss::before{content:"還沒同步";position:absolute;inset:0;display:grid;place-items:center;font-size:11px;color:var(--mu)}
.orc-mx{position:absolute;top:3px;right:3px;z-index:2;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:12px;cursor:pointer}
.orc-addm{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:14px;border:1px dashed var(--ln);border-radius:999px;padding:7px 14px;cursor:pointer;background:#FFFDF8}
.orc-addm input{display:none}
.orc-vw{display:inline-flex;border:1px solid var(--ln);border-radius:999px;overflow:hidden;margin-right:4px}.orc-vw button{font:inherit;font-size:13px;border:0;background:#FFFDF8;padding:5px 12px;cursor:pointer;color:inherit}.orc-vw button[aria-pressed=true]{background:#2F2C28;color:#FFF8EE}
.orc-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:6px 0 12px}
.orc-cal .w{font-size:11.5px;color:var(--mu);text-align:center;padding:2px 0}.orc-cal .w:nth-child(n+6):nth-child(-n+7){color:#B5546F}
.orc-cal button{font:inherit;min-height:58px;border:1px solid var(--ln);border-radius:10px;background:#FFFDF8;cursor:pointer;color:inherit;padding:4px;display:flex;flex-direction:column;align-items:flex-start;gap:3px}
.orc-cal button.out{visibility:hidden}.orc-cal button.td{border-color:#2F2C28}.orc-cal button.sel{background:#2F2C28;color:#FFF8EE}
.orc-cal .n{font-size:13px;font-weight:700}.orc-cal .ds{display:flex;flex-wrap:wrap;gap:2px}.orc-cal .ds i{width:7px;height:7px;border-radius:50%;display:block}
.orc-mh{display:flex;align-items:center;justify-content:space-between;margin:4px 0}.orc-mh b{font-size:16px}.orc-mh button{font:inherit;font-size:18px;border:0;background:none;cursor:pointer;padding:2px 12px;color:inherit}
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
.orc-dk{position:fixed;z-index:2147482000;display:flex;flex-direction:column;gap:8px}
.orc-db{width:58px;height:58px;border:0;border-radius:18px;background:rgba(47,44,40,.9);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#FFF8EE;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:inherit;font-size:11px;font-weight:600;letter-spacing:.08em;cursor:pointer;box-shadow:0 6px 18px rgba(40,30,20,.22),inset 0 0 0 1px rgba(255,255,255,.08);transition:transform .12s}
.orc-db:active{transform:scale(.94)}.orc-db svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}`;
  function addCss() { if (document.getElementById("orc-css")) return; const s = document.createElement("style"); s.id = "orc-css"; s.textContent = css; document.head.appendChild(s); }

  /* ---------- 顯示 ---------- */
  const preview = x => {
    const T = TPL[x.tpl] || TPL.simple;
    if (x.tpl === "cathay") return T.filter(([k]) => x.f && x.f[k]).map(([k, n]) => `<i>${esc(n)}</i>${esc(x.f[k])}`).join("　");
    return esc((x.f && x.f.text) || "");
  };
  const wk = d => "日一二三四五六"[new Date(d + "T00:00").getDay()];
  function listHTML(o) {
    const items = load().items.filter(x => !x.del && (o.all ? (!o.filter || o.filter === "all" || x.hall === o.filter) : x.app === o.app) && (o.view !== "cal" || (o.day ? x.date === o.day : x.date.slice(0, 7) === o.mon)))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    if (!items.length) return `<div class="orc-empty">${o.view === "cal" ? (o.day ? "這天沒有紀錄。" : "這個月還沒有紀錄。") : "還沒有紀錄。按「＋ 記一筆」寫第一筆。"}</div>`;
    let last = "", h = "";
    for (const x of items) {
      if (x.date !== last) { last = x.date; h += `<div class="orc-day">${+x.date.slice(5, 7)}/${+x.date.slice(8)}（${wk(x.date)}）</div>`; }
      const H = HALLS[x.hall] || HALLS.me, A = APPS[x.app];
      h += `<button class="orc-card" data-orc-id="${x.id}" style="--c:${H[2]}"><div class="orc-meta"><b>${H[1]}</b>${A && o.all ? "・" + esc(A[0]) : ""}${x.time ? "・" + esc(x.time) : ""}</div>${x.title ? `<div class="orc-t">${esc(x.title)}</div>` : ""}<div class="orc-p">${preview(x)}</div>${thumbsHTML(x.media)}</button>`;
    }
    return h;
  }
  function calHTML(o) {
    const [y, m] = o.mon.split("-").map(Number), first = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), td = today();
    const all = load().items.filter(x => !x.del && (o.all ? (!o.filter || o.filter === "all" || x.hall === o.filter) : x.app === o.app) && x.date.slice(0, 7) === o.mon);
    let h = `<div class="orc-mh"><button data-orc-mv="-1">‹</button><b>${y} 年 ${m} 月</b><button data-orc-mv="1">›</button></div><div class="orc-cal">${"一二三四五六日".split("").map(w => `<span class="w">${w}</span>`).join("")}`;
    for (let k = 0; k < first; k++) h += `<button class="out"></button>`;
    for (let d = 1; d <= n; d++) { const v = o.mon + "-" + pad(d), L = all.filter(x => x.date === v);
      h += `<button data-orc-day="${v}" class="${v === td ? "td" : ""}${v === o.day ? " sel" : ""}"><span class="n">${d}</span><span class="ds">${L.slice(0, 8).map(x => `<i style="background:${(HALLS[x.hall] || HALLS.me)[2]}"></i>`).join("")}</span></button>`; }
    return h + `</div>`; }
  function syncHTML() {
    if (syncState === "login") return `<span class="orc-sync">還沒登入 OneDrive，紀錄只存在這台 <button data-orc-login>登入</button></span>`;
    if (syncState === "err") return `<span class="orc-sync">同步失敗，等等再試 <button data-orc-sync>重試</button></span>`;
    if (syncState === "ok") return `<span class="orc-sync">☁︎ 已同步</span>`;
    return "";
  }
  let drAsked = false;
  function draftCheck(o) { if (drAsked) return; drAsked = true; const d = dget(); if (!d || !d.x) return;
    if (Date.now() - d.ts > 14 * 864e5) { dset(null); return; }
    const t = new Date(d.ts), when = (t.getMonth() + 1) + "/" + t.getDate() + " " + pad(t.getHours()) + ":" + pad(t.getMinutes());
    const pv = ((d.x.title ? d.x.title + "：" : "") + Object.values(d.x.f || {}).join(" ")).trim().slice(0, 60);
    setTimeout(() => sheet(`<div class="orc-h"><h3>有一筆還沒存的紀錄</h3><button class="orc-x" aria-label="關閉">✕</button></div><p style="font-size:14px;line-height:1.7;margin:6px 0 14px">${when} 寫到一半的${pv ? "：<br>「" + esc(pv) + (pv.length >= 60 ? "⋯" : "") + "」" : ""}</p><div class="orc-acts"><button data-dd>不要了</button><button class="pri" data-dg>接著寫</button></div>`,
      (box, close) => { box.querySelector("[data-dg]").onclick = () => { close(); edit(null, Object.assign({}, d.o, o && o.all ? { all: true } : {}), d); }; box.querySelector("[data-dd]").onclick = () => { if (!confirm("確定不要這筆？")) return; dset(null); close(); }; }), 700); }
  function mount(el, o) {
    o = Object.assign({ all: false, filter: "all" }, o || {}); addCss(); if (o.all) { const n = importHash(); if (n > 0) setTimeout(() => alert("加進紀錄了：" + n + " 筆"), 50); }
    if (o.all) { draftCheck(o); try { o.filter = localStorage.getItem("origina.journal.filter") || "all"; } catch (e) {} }
    el.classList.add("orc");
    try { o.view = localStorage.getItem("origina.journal.view") || "list"; } catch (e) { o.view = "list"; }
    o.mon = today().slice(0, 7); o.day = "";
    const draw = () => {
      el.innerHTML = `<div class="orc-top"><span class="orc-vw"><button data-orc-vw="list" aria-pressed="${o.view !== "cal"}">列表</button><button data-orc-vw="cal" aria-pressed="${o.view === "cal"}">月份</button></span>${o.all ? [["all", "全部"], ...Object.entries(HALLS).map(([k, v]) => [k, v[1]])].map(([k, n]) => `<button class="orc-chip" data-orc-f="${k}" aria-pressed="${o.filter === k}">${n}</button>`).join("") : ""}${syncHTML()}<button class="orc-add" data-orc-new>＋ 記一筆</button></div>${o.view === "cal" ? calHTML(o) : ""}${listHTML(o)}`;
      fillThumbs(el);
    };
    el.addEventListener("click", e => {
      const f = e.target.closest("[data-orc-f]"); if (f) { o.filter = f.dataset.orcF; try { localStorage.setItem("origina.journal.filter", o.filter); } catch (x) {} draw(); return; }
      const vw = e.target.closest("[data-orc-vw]"); if (vw) { o.view = vw.dataset.orcVw; o.day = ""; try { localStorage.setItem("origina.journal.view", o.view); } catch (x) {} draw(); return; }
      const mv = e.target.closest("[data-orc-mv]"); if (mv) { const [y, m] = o.mon.split("-").map(Number); const d = new Date(y, m - 1 + +mv.dataset.orcMv, 1); o.mon = d.getFullYear() + "-" + pad(d.getMonth() + 1); o.day = ""; draw(); return; }
      const dy = e.target.closest("[data-orc-day]"); if (dy) { o.day = o.day === dy.dataset.orcDay ? "" : dy.dataset.orcDay; draw(); return; }
      if (e.target.closest("[data-orc-new]")) { edit(null, Object.assign({}, o, { date: o.view === "cal" && o.day ? o.day : "" })); return; }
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
    ov.addEventListener("click", e => { if (e.target === ov || e.target.closest(".orc-x,[data-orc-x]")) { const b = ov.firstChild; if (b.__leave) { if (e.target === ov) return; /* 寫的時候點到外面不關 */ if (!b.__leave()) return; } close(); } });
    document.body.appendChild(ov); document.documentElement.style.overflow = "hidden"; bind && bind(ov.firstChild, close); return close;
  }
  const DK = "origina.journal.draft";
  const dget = () => { try { return JSON.parse(localStorage.getItem(DK) || "null"); } catch (e) { return null; } };
  const dset = v => { try { v ? localStorage.setItem(DK, JSON.stringify(v)) : localStorage.removeItem(DK); } catch (e) {} };
  function edit(x, o, dr) {
    const isNew = dr ? dr.isNew : !x;
    const hall0 = x ? x.hall : (o.all ? (o.filter && o.filter !== "all" ? o.filter : "me") : (o.hall || (APPS[o.app] || [, "me"])[1]));
    x = dr ? dr.x : x ? JSON.parse(JSON.stringify(x)) : { id: uid(), date: o.date || today(), time: now(), app: o.all ? "origina" : o.app, hall: hall0, title: "", f: {} };
    x.tpl = x.tpl || o.tpl || tplOf(x.app, x.hall);
    const fields = () => (TPL[x.tpl] || TPL.simple).map(([k, n, r]) => `<label>${esc(n)}</label><textarea data-k="${k}" rows="${r}">${esc((x.f || {})[k] || "")}</textarea>`).join("");
    sheet(`<div class="orc-h"><h3>${isNew ? "記一筆" : "這一筆"}</h3><button class="orc-x" aria-label="關閉">✕</button></div>
      <div class="orc-f">
        ${o.all ? `<label>放哪一殿</label><div class="orc-halls">${Object.entries(HALLS).map(([k, v]) => `<button type="button" class="orc-chip" data-h="${k}" aria-pressed="${x.hall === k}">${v[1]}</button>`).join("")}</div>
        <label>格式</label><div class="orc-halls"><button type="button" class="orc-chip" data-tp="simple" aria-pressed="${x.tpl === "simple"}">一般</button><button type="button" class="orc-chip" data-tp="cathay" aria-pressed="${x.tpl === "cathay"}">Cathay（CSN・心得・專題）</button></div>` : ""}
        <div class="orc-row"><div><label>日期</label><input type="date" id="orc-d" value="${esc(x.date)}"></div><div><label>時間</label><input type="time" id="orc-tm" value="${esc(x.time)}"></div></div>
        <label>標題（可以不寫）</label><input id="orc-ti" value="${esc(x.title)}">
        <div id="orc-fs">${fields()}</div>
        <div id="orc-ms">${thumbsHTML(x.media, 1)}</div>
        <label class="orc-addm">＋ 照片、影片<input type="file" accept="image/*,video/*" multiple id="orc-file"></label>
      </div>
      <div class="orc-acts">${isNew ? "" : `<button class="del" data-del>刪除</button>`}<button data-ogs title="複製一份到正顎手冊">${x.ogs ? "已給正顎 ✓" : "🦷 也給正顎"}</button><button data-orc-x>取消</button><button class="pri" data-ok>存起來</button></div>`,
      (box, close) => {
        const msDraw = () => { const w = box.querySelector("#orc-ms"); w.innerHTML = thumbsHTML(x.media, 1); fillThumbs(w); }; msDraw();
        box.querySelector("#orc-file").onchange = async e => { const fs = [...e.target.files]; e.target.value = ""; x.media = x.media || []; for (const f of fs) { x.media.push(await addMedia(f)); msDraw(); } };
        box.addEventListener("click", e => { const d = e.target.closest("[data-mdel]"); if (d) { e.stopPropagation(); x.media = (x.media || []).filter(m => m.id !== d.dataset.mdel); msDraw(); } }, true);
        const keep = () => { box.querySelectorAll("#orc-fs [data-k]").forEach(t => { x.f[t.dataset.k] = t.value; }); };
        /* 自動暫存：打字就先存草稿，App 被關掉也找得回來 */
        const grab = () => { keep(); x.date = box.querySelector("#orc-d").value || today(); x.time = box.querySelector("#orc-tm").value || ""; x.title = box.querySelector("#orc-ti").value.trim(); };
        let snap0 = dr ? "" : JSON.stringify(x); let dirty = !!dr;
        const save0 = () => { grab(); dirty = JSON.stringify(x) !== snap0; if (dirty) dset({ x, isNew, o: { all: !!o.all, app: o.app, hall: o.hall, tpl: o.tpl }, ts: Date.now() }); };
        let kt; box.addEventListener("input", () => { clearTimeout(kt); kt = setTimeout(save0, 300); }); box.addEventListener("change", () => setTimeout(save0, 50));
        const hid = () => { if (document.visibilityState === "hidden" && box.isConnected) save0(); }; document.addEventListener("visibilitychange", hid); window.addEventListener("pagehide", hid);
        const empty = () => !x.title && !Object.values(x.f).some(v => (v || "").trim()) && !(x.media && x.media.length);
        box.querySelector("[data-ogs]").onclick = async ev => { const bt = ev.currentTarget; grab(); if (empty()) { alert("先寫一點東西再送過去"); return; }
          if (!window.OriginaSync) { alert("要先登入 OneDrive 才能送到正顎手冊"); return; }
          let tok = null; try { tok = await OriginaSync.getToken(); } catch (e) {} if (!tok) { alert("要先登入 OneDrive 才能送到正顎手冊（紀錄頁右上角的雲朵）"); return; }
          bt.disabled = true; bt.textContent = "送出中⋯";
          try { const T = TPL[x.tpl] || TPL.simple; const txt = T.map(([k, n]) => { const v = ((x.f || {})[k] || "").trim(); return v ? (T.length > 1 ? n + "：" + v : v) : ""; }).filter(Boolean).join("\n");
            const ib = (await OriginaSync.api.getJSON("Inbox/ogs.json")) || { items: [] }; ib.items = (ib.items || []).filter(y => y.id !== "j-" + x.id);
            ib.items.push({ id: "j-" + x.id, title: x.title || "", text: txt, date: x.date, time: x.time, at: Date.now() }); await OriginaSync.api.putJSON("Inbox/ogs.json", ib);
            x.ogs = Date.now(); put(JSON.parse(JSON.stringify(x))); snap0 = JSON.stringify(x); dirty = false; dset(null); bt.textContent = "已給正顎 ✓"; }
          catch (e) { bt.textContent = "🦷 也給正顎"; alert("沒送成功，網路好了再按一次"); } bt.disabled = false; };
        box.__leave = () => { save0(); if (!dirty || empty()) { dset(null); return true; }
          if (confirm("剛剛寫的還沒存。\n按「確定」存起來，按「取消」就不要了。")) { put(x); dset(null); close(); return false; } dset(null); return true; };
        box.addEventListener("click", e => {
          const h = e.target.closest("[data-h]"); if (h) { x.hall = h.dataset.h; box.querySelectorAll("[data-h]").forEach(b => b.setAttribute("aria-pressed", b === h)); return; }
          const tp = e.target.closest("[data-tp]"); if (tp) { keep(); x.tpl = tp.dataset.tp; box.querySelectorAll("[data-tp]").forEach(b => b.setAttribute("aria-pressed", b === tp)); box.querySelector("#orc-fs").innerHTML = fields(); return; }
          if (e.target.closest("[data-del]")) { if (!confirm("確定刪除這一筆？")) return; put({ id: x.id, del: 1, date: x.date, time: x.time }); dset(null); close(); return; }
          if (e.target.closest("[data-ok]")) {
            grab(); dset(null);
            if (empty()) { close(); return; }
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
  /* 角落的按鈕列：紀錄、計時……同一個尺寸、同一個樣子 */
  const ICONS = { pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.6M9.5 2.5h5M19 6l1.5-1.5"/></svg>' };
  let dockCfg = { pos: "bl", offset: 84 };
  function dock() { let d = document.getElementById("orc-dock"); if (!d) { addCss(); d = document.createElement("div"); d.id = "orc-dock"; d.className = "orc-dk orc"; document.body.appendChild(d); }
    Object.assign(d.style, dockCfg.pos === "br" ? { right: "16px", left: "" } : { left: "16px", right: "" }, { bottom: `calc(${dockCfg.offset}px + env(safe-area-inset-bottom,0px))` }); return d; }
  function dockButton(b) { const d = dock(); const el = document.createElement("button"); el.type = "button"; el.className = "orc-db"; el.innerHTML = (ICONS[b.icon] || "") + `<span>${esc(b.label)}</span>`; el.setAttribute("aria-label", b.label); el.onclick = b.onClick;
    if (b.first) d.prepend(el); else d.appendChild(el); return el; }
  function fab(o) {
    draftCheck(o);
    dockCfg = { pos: o.pos || "bl", offset: o.offset || 84 };
    dockButton({ icon: "pen", label: "紀錄", onClick: () => {
      const A = APPS[o.app] || [o.app, o.hall || "me"], H = HALLS[o.hall || A[1]] || HALLS.me;
      sheet(`<div class="orc-h"><h3>${esc(A[0])} 的紀錄</h3><button class="orc-x" aria-label="關閉">✕</button></div><div id="orc-in"></div><p style="font-size:12px;color:#8A8378;margin:14px 0 0">這裡記的，日晷「紀錄」也看得到（${H[1]}）。</p>`,
        (box, close) => { const v = mount(box.querySelector("#orc-in"), o); const ob = new MutationObserver(() => { if (!document.body.contains(box)) { views.delete(v.redraw); ob.disconnect(); } }); ob.observe(document.body, { childList: true }); });
    } });
  }

  /* 連結匯入（私人內容只走連結）：#rec=… */
  function importHash() {
    const m = (location.hash || "").match(/#rec=([\w-]+)/); if (!m) return 0;
    try { const b = m[1].replace(/-/g, "+").replace(/_/g, "/"); const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
      let n = 0; D = load(); (j.items || []).forEach(x => { if (!D.items.some(y => y.id === x.id)) { x.at = Date.now(); D.items.push(x); n++; } }); store(D); later();
      history.replaceState(null, "", location.pathname + location.search); return n; } catch (e) { return -1; }
  }
  window.OriginaRec = { mount, fab, sync, importHash, dockButton, HALLS, APPS };
  const me = document.currentScript;
  if (me && me.dataset.app) {
    const o = { app: me.dataset.app, hall: me.dataset.hall, tpl: me.dataset.tpl, pos: me.dataset.pos || "bl", offset: +me.dataset.offset || 84 };
    const go = () => { fab(o); sync(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  }
})();
