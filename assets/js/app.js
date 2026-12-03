/* =====================================================================
   Curso de Financiamento de Veículos — aplicação
   Sem dependências externas. Compatível com CSP estrita (sem inline JS).
   ===================================================================== */
(() => {
"use strict";

/* ---------- Utilidades ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;
const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
const mqFine   = matchMedia("(hover: hover) and (pointer: fine)");
const motionOK = () => !mqReduce.matches;
if (motionOK()) root.classList.add("motion");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const raf = (fn) => { let q = false; return (...a) => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(...a); }); }; };

/* ---------- Armazenamento seguro (localStorage com fallback) ---------- */
const mem = {};
const store = {
  get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : def; } },
  set(k, v)   { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
};
const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);

/* ---------- Toasts ---------- */
const toastZone = $("#toastZone");
function toast(msg) {
  if (!toastZone) return;
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  toastZone.appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 2300);
}

/* ---------- Tema claro/escuro ---------- */
const themeBtn = $("#themeToggle");
function setTheme(t, save) {
  root.dataset.theme = t;
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = t === "dark" ? "#0A0D13" : "#FFFFFF";
  if (themeBtn) { themeBtn.setAttribute("aria-pressed", String(t === "dark")); themeBtn.title = t === "dark" ? "Usar tema claro" : "Usar tema escuro"; }
  if (save) store.set("fv_theme", t);
}
setTheme(root.dataset.theme || "light", false);

/* ---------- Módulos / navegação ---------- */
const modules = $$(".module");
const sidebar = $("#sidebar");
const scrim = $("#scrim");
const menuBtn = $("#menuToggle");
let done = store.get("fv_done", {}); if (!isObj(done)) done = {};
let current = null;

modules.forEach((m) => {
  const h = $(".mod-header", m);
  if (h) { const n = m.dataset.num; h.dataset.num = /^\d+$/.test(n) ? n.padStart(2, "0") : ""; }
  const h1 = $("h1", m); if (h1) h1.tabIndex = -1;
});

function buildNav() {
  const total = modules.length - 1;
  const n = modules.filter((m) => m.id !== "inicio" && done[m.id]).length;
  let html = `<div class="side-progress"><b><span id="sideProgressPct">0%</span></b><span>${n} de ${total} módulos concluídos</span><div class="bar"><i id="sideProgressBar"></i></div></div>`;
  html += "<h4>Comece aqui</h4>";
  modules.forEach((m, i) => {
    if (i === 1) html += "<h4>Fundamentos e cadastro</h4>";
    if (m.id === "m6") html += "<h4>Operação do financiamento</h4>";
    if (m.id === "m12") html += "<h4>Gestão, lei e ferramentas</h4>";
    const num = m.dataset.num === "★" ? "★" : esc(m.dataset.num);
    html += `<button type="button" class="nav-item${done[m.id] ? " done" : ""}${current === m ? " active" : ""}" data-go="${m.id}"${current === m ? ' aria-current="page"' : ""}><span class="nav-num"><span>${num}</span></span><span>${esc(m.dataset.title)}</span></button>`;
  });
  sidebar.innerHTML = html;

  const grid = $("#homeGrid");
  if (grid) {
    grid.innerHTML = modules.filter((m) => m.id !== "inicio").map((m, i) =>
      `<button type="button" class="gm reveal${done[m.id] ? " done" : ""}" data-d="${i % 6}" data-go="${m.id}" data-tilt>
        <span class="gm-check" aria-hidden="true"></span>
        <span class="gm-num" aria-hidden="true">${esc(m.dataset.num.padStart(2, "0"))}</span>
        <span class="gm-title"><span class="sr-only">Módulo ${esc(m.dataset.num)}: </span>${esc(m.dataset.title)}</span>
        <span class="gm-go">${done[m.id] ? "Concluído · revisar" : "Estudar módulo"}</span>
      </button>`).join("");
    $$(".gm", grid).forEach((g) => g.style.setProperty("--d", g.dataset.d));
    initTilt(grid); observeReveals(grid);
  }
  updateProgress();
}

function updateProgress() {
  const total = modules.length - 1;
  const n = modules.filter((m) => m.id !== "inicio" && done[m.id]).length;
  const pct = Math.round((n / total) * 100);
  const t = $("#progressText"); if (t) t.textContent = `${pct}% concluído`;
  const ring = $("#progressRing"); if (ring) ring.style.setProperty("--p", pct);
  const sp = $("#sideProgressPct"); if (sp) sp.textContent = `${pct}%`;
  const sb = $("#sideProgressBar"); if (sb) requestAnimationFrame(() => { sb.style.width = pct + "%"; });
  const pp = $("#progressPill"); if (pp) pp.setAttribute("aria-label", `Progresso do curso: ${pct}% concluído`);
}

function go(id, opts = {}) {
  const target = document.getElementById(id);
  if (!target || !target.classList.contains("module")) return;
  const changed = current !== target;
  current = target;
  modules.forEach((m) => m.classList.toggle("active", m === target));
  $$(".nav-item", sidebar).forEach((a) => {
    const on = a.dataset.go === id;
    a.classList.toggle("active", on);
    if (on) { a.setAttribute("aria-current", "page"); a.scrollIntoView({ block: "nearest" }); } else a.removeAttribute("aria-current");
  });
  document.title = id === "inicio" ? "Manual Completo de Financiamento de Veículos — Curso" : `${target.dataset.num}. ${target.dataset.title} — Curso de Financiamento de Veículos`;
  try { history.replaceState(null, "", "#" + id); } catch (e) { /* file:// */ }
  closeMenu();
  if (opts.anchor) {
    requestAnimationFrame(() => {
      const el = opts.anchor;
      const det = el.closest("details"); if (det) det.open = true;
      el.scrollIntoView({ behavior: motionOK() ? "smooth" : "auto", block: "start" });
      el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    });
  } else if (changed || opts.top) {
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    if (opts.focus) { const h1 = $("h1", target); if (h1) h1.focus({ preventScroll: true }); }
  }
  requestAnimationFrame(() => { markScrollableTables(target); onScroll(); });
}

/* ---------- Menu lateral (mobile) com gesto de deslizar ---------- */
function openMenu()  { sidebar.classList.add("open"); scrim.classList.add("show"); menuBtn?.setAttribute("aria-expanded", "true"); }
function closeMenu() { sidebar.classList.remove("open"); scrim.classList.remove("show"); menuBtn?.setAttribute("aria-expanded", "false"); }
scrim?.addEventListener("click", closeMenu);
(() => {
  let sx = 0, sy = 0, tracking = false, mode = "";
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = false; mode = "";
    if (innerWidth > 900) return;
    if (!sidebar.classList.contains("open") && sx < 24) { tracking = true; mode = "open"; }
    else if (sidebar.classList.contains("open")) { tracking = true; mode = "close"; }
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!tracking) return;
    const t = e.changedTouches[0]; const dx = t.clientX - sx; const dy = Math.abs(t.clientY - sy);
    if (dy > 60) return;
    if (mode === "open" && dx > 50) openMenu();
    if (mode === "close" && dx < -50) closeMenu();
  }, { passive: true });
})();

/* ---------- Rodapé de cada módulo ---------- */
function addFooters() {
  modules.forEach((m, i) => {
    const prev = modules[i - 1], next = modules[i + 1];
    const isHome = m.id === "inicio";
    const f = document.createElement("nav");
    f.className = "mod-footer"; f.setAttribute("aria-label", `Navegação entre módulos — ${m.dataset.title}`);
    f.innerHTML =
      (prev ? `<button type="button" class="nav-card prev" data-go="${prev.id}"><small>← Anterior</small><span>${esc(prev.dataset.title)}</span></button>` : `<span class="spacer"></span>`) +
      (isHome ? `<span class="spacer"></span>` : `<button type="button" class="btn complete-btn${done[m.id] ? " done" : ""}" data-action="toggle-done" data-mod="${m.id}" aria-pressed="${!!done[m.id]}">${done[m.id] ? "✓ Módulo concluído" : "Marcar como concluído"}</button>`) +
      (next ? `<button type="button" class="nav-card next" data-go="${next.id}"><small>${isHome ? "Começar →" : "Próximo →"}</small><span>${esc(next.dataset.title)}</span></button>` : `<span class="spacer"></span>`);
    m.appendChild(f);
  });
}
function toggleDone(id, btn) {
  done[id] = !done[id]; store.set("fv_done", done);
  btn.classList.toggle("done", done[id]);
  btn.setAttribute("aria-pressed", String(done[id]));
  btn.textContent = done[id] ? "✓ Módulo concluído" : "Marcar como concluído";
  buildNav();
  if (done[id]) { burst(btn); toast("Módulo concluído! Continue assim."); }
}
function burst(el) {
  if (!motionOK() || !el.animate) return;
  const r = el.getBoundingClientRect();
  const colors = ["#D3172B", "#FF5A6B", "#127A3A", "#F6B94A", "#1E4FD0"];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement("i");
    p.setAttribute("aria-hidden", "true");
    Object.assign(p.style, { position: "fixed", left: r.left + r.width / 2 + "px", top: r.top + r.height / 2 + "px", width: "8px", height: "8px", borderRadius: i % 2 ? "50%" : "2px", background: colors[i % colors.length], zIndex: 130, pointerEvents: "none" });
    document.body.appendChild(p);
    const a = (Math.PI * 2 * i) / 22, d = 70 + Math.random() * 70;
    p.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${Math.random() * 360}deg) scale(.4)`, opacity: 0 }],
      { duration: 800 + Math.random() * 300, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = () => p.remove();
  }
}

/* ---------- 26 etapas e problemas (acordeões animados) ---------- */
function renderStages() {
  const c = $("#stagesContainer"); if (!c || !window.STAGES) return;
  c.innerHTML = window.STAGES.map((s, i) => `<details class="stage reveal" data-search="${esc(s.t)}"><summary><span class="n">${i + 1}</span><span>${esc(s.t)}</span></summary><div class="stage-body"><dl class="stage-grid">
    <dt>O que fazer</dt><dd>${esc(s.o)}</dd>
    <dt>Responsável</dt><dd>${esc(s.r)}</dd>
    <dt>Documentos</dt><dd>${esc(s.d)}</dd>
    <dt>Sistema / setor</dt><dd>${esc(s.s)}</dd>
    <dt>Erros a evitar</dt><dd class="err">${esc(s.e)}</dd>
    <dt>Próxima etapa</dt><dd class="next">${esc(s.p)}</dd></dl></div></details>`).join("");
}
function renderProblems() {
  const c = $("#problemsContainer"); if (!c || !window.PROBLEMS) return;
  c.innerHTML = window.PROBLEMS.map((p, i) => `<details class="stage reveal" data-search="${esc(p.t)}"><summary><span class="n">${i + 1}</span><span>${esc(p.t)}</span></summary><div class="stage-body">
    <p><b>Causas comuns:</b> ${esc(p.c)}</p><p class="mb-s"><b>Procedimento correto:</b></p><ol>${p.s.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div></details>`).join("");
}
document.addEventListener("click", (e) => {
  const sum = e.target.closest("details.stage > summary"); if (!sum) return;
  const d = sum.parentElement, body = $(".stage-body", d);
  if (!motionOK() || !body || !body.animate) return;
  e.preventDefault();
  if (d.dataset.anim) return;
  d.dataset.anim = "1";
  body.style.overflow = "hidden";
  const done2 = () => { body.style.overflow = ""; body.style.height = ""; delete d.dataset.anim; };
  if (!d.open) {
    d.open = true;
    const h = body.scrollHeight;
    body.animate([{ height: "0px", opacity: 0 }, { height: h + "px", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = done2;
  } else {
    const h = body.offsetHeight;
    body.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 300, easing: "cubic-bezier(.65,0,.35,1)" }).onfinish = () => { d.open = false; done2(); };
  }
});
function toggleAllStages(open) { $$("#stagesContainer details.stage").forEach((d) => { d.open = open; }); }

/* ---------- Checklists ---------- */
let clState = store.get("fv_cl", {}); if (!isObj(clState)) clState = {};
function renderChecklists() {
  const c = $("#checklistsContainer");
  if (c && window.CHECKLISTS) {
    c.innerHTML = window.CHECKLISTS.map((cl) => `<div class="card reveal"><div class="cl-head"><h2>${esc(cl.id)}. ${esc(cl.t)}</h2><div class="cl-tools"><span class="cl-count" id="cnt-${esc(cl.id)}" aria-live="polite"></span><button type="button" class="btn btn-sm no-print" data-action="clear-cl" data-id="${esc(cl.id)}">Limpar</button></div></div>
      <div class="cl-bar" aria-hidden="true"><i id="bar-${esc(cl.id)}"></i></div>
      <ul class="checklist" data-cl="${esc(cl.id)}">${cl.i.map((x, j) => `<li><input type="checkbox" id="cl-${esc(cl.id)}-${j}"><label for="cl-${esc(cl.id)}-${j}">${esc(x)}</label></li>`).join("")}</ul></div>`).join("");
  }
  $$(".checklist").forEach((ul) => {
    const key = ul.dataset.cl;
    $$("input", ul).forEach((inp, j) => {
      inp.checked = !!(isObj(clState[key]) && clState[key][j]);
      inp.closest("li").classList.toggle("checked", inp.checked);
      inp.addEventListener("change", () => {
        if (!isObj(clState[key])) clState[key] = {};
        clState[key][j] = inp.checked; store.set("fv_cl", clState);
        inp.closest("li").classList.toggle("checked", inp.checked); updateCounts();
        if (inp.checked && navigator.vibrate && !mqFine.matches) navigator.vibrate(8);
      });
    });
  });
  updateCounts();
}
function updateCounts() {
  $$(".checklist").forEach((ul) => {
    const id = ul.dataset.cl;
    const all = $$("input", ul).length, ok = $$("input:checked", ul).length;
    const el = document.getElementById("cnt-" + id); if (el) el.textContent = `${ok}/${all}`;
    const bar = document.getElementById("bar-" + id);
    if (bar) { bar.style.width = (all ? (ok / all) * 100 : 0) + "%"; bar.parentElement.classList.toggle("full", ok === all && all > 0); }
  });
}
function clearCl(id) {
  clState[id] = {}; store.set("fv_cl", clState);
  $$(`.checklist[data-cl="${CSS.escape(id)}"] input`).forEach((i) => { i.checked = false; i.closest("li").classList.remove("checked"); });
  updateCounts(); toast("Checklist limpo.");
}

/* ---------- Testes rápidos ---------- */
let quizScores = store.get("fv_quiz", {}); if (!isObj(quizScores)) quizScores = {};
function setupQuizzes() {
  $$(".quiz").forEach((qz) => {
    const id = qz.dataset.quiz;
    const res = document.createElement("div"); res.className = "quiz-result"; res.setAttribute("aria-live", "polite"); qz.appendChild(res);
    const qs = $$(".q", qz);
    const update = () => {
      const answered = qs.filter((q) => q.classList.contains("answered"));
      const right = qs.filter((q) => q.dataset.ok === "1").length;
      if (answered.length !== qs.length) return;
      const perfect = right === qs.length;
      res.classList.toggle("perfect", perfect);
      res.innerHTML = perfect
        ? `✓ ${right}/${qs.length} — Excelente! Você já pode marcar o módulo como concluído.`
        : `${right}/${qs.length} — Revise os pontos destacados e tente de novo. <button type="button" class="btn btn-sm" data-action="reset-quiz" data-id="${esc(id)}">Refazer teste</button>`;
      quizScores[id] = `${right}/${qs.length}`; store.set("fv_quiz", quizScores);
    };
    qs.forEach((q) => {
      const labels = $$("label", q);
      labels.forEach((lb, idx) => {
        $("input", lb).addEventListener("change", () => {
          if (q.classList.contains("answered")) return;
          q.classList.add("answered");
          const ans = +q.dataset.answer;
          labels[ans]?.classList.add("right");
          if (idx !== ans) lb.classList.add("wrong");
          q.dataset.ok = idx === ans ? "1" : "0";
          labels.forEach((l) => { $("input", l).disabled = true; });
          if (navigator.vibrate && !mqFine.matches) navigator.vibrate(idx === ans ? 12 : [30, 40, 30]);
          update();
        });
      });
    });
  });
}
function resetQuiz(id) {
  const qz = $(`.quiz[data-quiz="${CSS.escape(id)}"]`); if (!qz) return;
  $$(".q", qz).forEach((q) => {
    q.classList.remove("answered"); delete q.dataset.ok;
    $$("label", q).forEach((l) => { l.classList.remove("right", "wrong"); const i = $("input", l); i.disabled = false; i.checked = false; });
  });
  const r = $(".quiz-result", qz); r.innerHTML = ""; r.classList.remove("perfect");
}

/* ---------- Simulador (Price + IOF PF aproximado + CET por TIR) ---------- */
const brl = (v) => (isFinite(v) ? v : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pctf = (v) => ((isFinite(v) ? v : 0) * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const pmt = (P, i, n) => (i === 0 ? P / n : (P * i) / (1 - Math.pow(1 + i, -n)));
function iofPF(P, i, n) {
  const parc = pmt(P, i, n); let saldo = P, iof = 0;
  for (let k = 1; k <= n; k++) { const juros = saldo * i, amort = parc - juros; saldo -= amort; iof += amort * 0.000082 * Math.min(30 * k, 365); }
  return iof + P * 0.0038;
}
function rateFromPV(pv, parc, n) {
  if (parc * n <= pv) return 0;
  let lo = 0, hi = 1;
  for (let t = 0; t < 200; t++) { const mid = (lo + hi) / 2; const v = (parc * (1 - Math.pow(1 + mid, -n))) / mid; if (v > pv) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
let lastParcela = 0;
function tween(el, from, to) {
  if (!motionOK()) { el.textContent = brl(to); return; }
  const t0 = performance.now(), dur = 450;
  const step = (t) => { const k = clamp((t - t0) / dur, 0, 1); const e = 1 - Math.pow(1 - k, 3); el.textContent = brl(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function simulate() {
  const g = (id) => { const v = parseFloat($("#" + id)?.value); return isFinite(v) ? Math.max(0, v) : 0; };
  const valor = g("sValor"), entrada = Math.min(g("sEntrada"), valor), i = clamp(g("sTaxa"), 0, 30) / 100, n = parseInt($("#sPrazo").value, 10) || 36;
  const fees = g("sTarifa") + g("sRegistro") + g("sSeguro"), withIof = $("#sIof").checked;
  const base = Math.max(valor - entrada, 0);
  let P = base + fees, iof = 0;
  if (withIof && base > 0) { for (let t = 0; t < 30; t++) { iof = iofPF(P, i, n); P = base + fees + iof; } }
  const parc = base > 0 ? pmt(P, i, n) : 0;
  const cetM = base > 0 ? rateFromPV(base, parc, n) : 0;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  tween($("#oParcela"), lastParcela, parc); lastParcela = parc;
  set("oBase", brl(base)); set("oIof", brl(iof)); set("oTar", brl(fees)); set("oTotalFin", brl(P));
  set("oTotal", brl(parc * n)); set("oCusto", brl(parc * n + entrada)); set("oTaxaAA", pctf(Math.pow(1 + i, 12) - 1));
  set("oCetM", pctf(cetM)); set("oCetA", pctf(Math.pow(1 + cetM, 12) - 1)); set("oPctEnt", valor ? pctf(entrada / valor) : "—");
}

/* ---------- Controle de propostas ---------- */
const TF = ["cliente", "banco", "vendedor", "numero", "veiculo", "envio", "status", "pendencia", "ultimo", "aprovacao", "assinatura", "gravame", "pagamento", "valor", "comissao", "obs"];
const TH = ["Cliente", "Banco", "Vendedor", "Nº proposta", "Veículo", "Envio", "Status", "Pendência", "Últ. retorno", "Aprovação", "Assinatura", "Gravame", "Pagamento", "Valor recebido", "Comissão", "Observações"];
const DATE_F = ["envio", "ultimo", "aprovacao", "assinatura"];
const cleanRow = (r) => { const o = {}; TF.forEach((f) => { o[f] = String((isObj(r) && r[f]) ?? "").slice(0, 300); }); return o; };
let tracker = store.get("fv_tracker", []); tracker = Array.isArray(tracker) ? tracker.map(cleanRow) : [];
let editIdx = -1;
const fmtD = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("/") : d);
const statusClass = (s) => ({ "Em análise": "s-analise", Aprovada: "s-aprov", Formalizada: "s-aprov", Paga: "s-aprov", Pendente: "s-pend", Recusada: "s-recus", Expirada: "s-exp", Cancelada: "s-canc" }[s] || "s-exp");
function renderTracker() {
  const t = $("#trackerTable"); if (!t) return;
  let h = "<thead><tr>" + TH.map((x) => `<th scope="col">${x}</th>`).join("") + '<th class="no-print"><span class="sr-only">Ações</span></th></tr></thead><tbody>';
  if (!tracker.length) h += `<tr><td colspan="${TH.length + 1}" class="empty">Nenhuma proposta ainda. Preencha o formulário acima ou carregue os exemplos fictícios.</td></tr>`;
  tracker.forEach((r, i) => {
    h += `<tr class="row-click" data-action="tracker-edit" data-i="${i}" tabindex="0" title="Clique para editar">` + TF.map((f) => {
      let v = r[f];
      if (DATE_F.includes(f)) v = fmtD(v);
      if ((f === "valor" || f === "comissao") && v !== "") v = brl(+v);
      if (f === "status") return `<td><span class="status ${statusClass(v)}">${esc(v)}</span></td>`;
      return `<td>${esc(v)}</td>`;
    }).join("") + `<td class="no-print"><button type="button" class="btn btn-sm" data-action="tracker-del" data-i="${i}" aria-label="Excluir proposta de ${esc(r.cliente)}">Excluir</button></td></tr>`;
  });
  t.innerHTML = h + "</tbody>";
  const c = $("#trackerCount"); if (c) c.textContent = tracker.length;
  markScrollableTables(t.closest(".module"));
}
const formEls = () => $$("#trackerForm [data-f]");
function trackerSave() {
  const r = {}; formEls().forEach((el) => { r[el.dataset.f] = el.value.trim(); });
  if (!r.cliente) { toast("Informe ao menos o cliente."); $('#trackerForm [data-f="cliente"]')?.focus(); return; }
  const row = cleanRow(r);
  if (editIdx >= 0) tracker[editIdx] = row; else tracker.unshift(row);
  store.set("fv_tracker", tracker); toast(editIdx >= 0 ? "Proposta atualizada." : "Proposta salva."); trackerClearForm(); renderTracker();
}
function trackerClearForm() { formEls().forEach((el) => { if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; }); editIdx = -1; const b = $('[data-action="tracker-save"]'); if (b) b.textContent = "Salvar proposta"; }
function trackerEdit(i) {
  const r = tracker[i]; if (!r) return;
  formEls().forEach((el) => { el.value = r[el.dataset.f] || ""; if (el.tagName === "SELECT" && el.selectedIndex < 0) el.selectedIndex = 0; });
  editIdx = i; const b = $('[data-action="tracker-save"]'); if (b) b.textContent = "Atualizar proposta";
  $("#trackerForm").scrollIntoView({ behavior: motionOK() ? "smooth" : "auto", block: "center" });
  setTimeout(() => $('#trackerForm [data-f="cliente"]')?.focus({ preventScroll: true }), 350);
}
function trackerDel(i) { if (!tracker[i]) return; if (confirm("Excluir esta proposta?")) { tracker.splice(i, 1); store.set("fv_tracker", tracker); renderTracker(); toast("Proposta excluída."); } }
function trackerSample() {
  const s = [
    { cliente: "M. A. S. (exemplo)", banco: "Santander Financiamentos", vendedor: "Carlos", numero: "100234", veiculo: "Hatch 1.0 2021/22", envio: "2026-12-01", status: "Aprovada", pendencia: "", ultimo: "2026-12-02", aprovacao: "2026-12-02", assinatura: "", gravame: "—", pagamento: "—", valor: "", comissao: "", obs: "Aprovação válida até 08/12 – agendar assinatura" },
    { cliente: "J. P. L. (exemplo)", banco: "Banco PAN", vendedor: "Ana", numero: "556871", veiculo: "Moto 160 2023", envio: "2026-12-02", status: "Pendente", pendencia: "Comprovante de residência ilegível", ultimo: "2026-12-03", aprovacao: "", assinatura: "", gravame: "—", pagamento: "—", valor: "", comissao: "", obs: "Cliente envia hoje à tarde" },
    { cliente: "R. C. N. (exemplo)", banco: "banco BV", vendedor: "Carlos", numero: "77810", veiculo: "Sedan 1.6 2019/20", envio: "2026-11-25", status: "Paga", pendencia: "", ultimo: "2026-12-01", aprovacao: "2026-11-25", assinatura: "2026-11-26", gravame: "Registrado", pagamento: "Pago (conferido)", valor: "48000", comissao: "960", obs: "Conciliado" }
  ];
  tracker = s.map(cleanRow).concat(tracker); store.set("fv_tracker", tracker); renderTracker(); toast("3 exemplos fictícios carregados.");
}
function trackerExport() {
  // Proteção contra injeção de fórmulas (CSV injection) no Excel
  const safe = (v) => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const rows = [TH].concat(tracker.map((r) => TF.map((f) => r[f] || "")));
  const csv = "\ufeff" + rows.map((r) => r.map(safe).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "controle-propostas.csv"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast("CSV exportado.");
}

/* ---------- Copiar modelos ---------- */
function copyTpl(btn) {
  const box = btn.closest(".tpl-head")?.nextElementSibling; if (!box) return;
  const txt = box.innerText;
  const ok = () => { const o = btn.textContent; btn.textContent = "✓ Copiado"; toast("Modelo copiado para a área de transferência."); setTimeout(() => { btn.textContent = o; }, 1600); };
  const fallback = () => {
    const ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.className = "sr-only"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); ok(); } catch (e) { toast("Selecione o texto e copie manualmente."); }
    ta.remove();
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
}

/* ---------- Busca (Ctrl/⌘ + K) ---------- */
const palette = $("#palette"), pInput = $("#paletteInput"), pList = $("#paletteResults");
let index = [], results = [], sel = 0, lastFocus = null;
function buildIndex() {
  index = [];
  modules.forEach((m) => {
    const mt = m.dataset.title, num = m.dataset.num;
    index.push({ title: mt, ctx: num === "★" ? "Início" : `Módulo ${num}`, mod: m.id, el: null, w: 3 });
    $$("h2, h3, details.stage[data-search]", m).forEach((el) => {
      const title = el.matches("details") ? el.dataset.search : el.textContent.replace(/\s+/g, " ").trim();
      if (title) index.push({ title, ctx: `${num === "★" ? "Início" : "Módulo " + num} · ${mt}`, mod: m.id, el, w: el.matches("h2") ? 2 : 1 });
    });
  });
  index.forEach((it) => { it.n = norm(it.title); it.nc = norm(it.ctx); });
}
function hl(text, terms) {
  let out = esc(text);
  terms.forEach((t) => { if (!t) return; const n = norm(text); const i = n.indexOf(t); if (i < 0) return; out = esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + t.length)) + "</mark>" + esc(text.slice(i + t.length)); });
  return out;
}
function search(q) {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  if (!terms.length) results = index.filter((x) => !x.el);
  else results = index.map((x) => {
    let s = 0;
    for (const t of terms) { if (x.n.includes(t)) s += x.n.startsWith(t) ? 6 : 4; else if (x.nc.includes(t)) s += 1; else return null; }
    return { x, s: s + x.w };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 40).map((r) => r.x);
  sel = 0;
  pList.innerHTML = results.length
    ? results.map((r, i) => `<li role="none"><button type="button" role="option" id="opt-${i}" class="${i === 0 ? "sel" : ""}" aria-selected="${i === 0}" data-r="${i}"><small>${esc(r.ctx)}</small><span>${hl(r.title, terms.slice(0, 1))}</span></button></li>`).join("")
    : `<li class="palette-empty">Nenhum resultado para “${esc(q)}”.</li>`;
  pInput.setAttribute("aria-activedescendant", results.length ? "opt-0" : "");
}
function moveSel(d) {
  if (!results.length) return;
  const btns = $$("button", pList); btns[sel]?.classList.remove("sel"); btns[sel]?.setAttribute("aria-selected", "false");
  sel = (sel + d + results.length) % results.length;
  btns[sel].classList.add("sel"); btns[sel].setAttribute("aria-selected", "true"); btns[sel].scrollIntoView({ block: "nearest" });
  pInput.setAttribute("aria-activedescendant", "opt-" + sel);
}
function openPalette() { lastFocus = document.activeElement; palette.classList.add("open"); palette.setAttribute("aria-hidden", "false"); pInput.value = ""; search(""); setTimeout(() => pInput.focus(), 20); document.body.style.overflow = "hidden"; }
function closePalette() { palette.classList.remove("open"); palette.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; lastFocus?.focus?.({ preventScroll: true }); }
function pick(i) { const r = results[i]; if (!r) return; closePalette(); go(r.mod, { anchor: r.el, top: !r.el }); }
pInput?.addEventListener("input", () => search(pInput.value));
pInput?.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
  else if (e.key === "Enter") { e.preventDefault(); pick(sel); }
});
palette?.addEventListener("click", (e) => { if (e.target === palette) closePalette(); const b = e.target.closest("[data-r]"); if (b) pick(+b.dataset.r); });

/* ---------- Delegação de eventos (sem onclick inline) ---------- */
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]");
  if (g) { e.preventDefault(); go(g.dataset.go, { focus: !g.classList.contains("gm"), top: true }); return; }
  const a = e.target.closest("[data-action]"); if (!a) return;
  const act = a.dataset.action;
  switch (act) {
    case "menu": sidebar.classList.contains("open") ? closeMenu() : openMenu(); break;
    case "theme": setTheme(root.dataset.theme === "dark" ? "light" : "dark", true); break;
    case "print": window.print(); break;
    case "search": openPalette(); break;
    case "top": window.scrollTo({ top: 0, behavior: motionOK() ? "smooth" : "auto" }); break;
    case "toggle-done": toggleDone(a.dataset.mod, a); break;
    case "stages-open": toggleAllStages(true); break;
    case "stages-close": toggleAllStages(false); break;
    case "clear-cl": clearCl(a.dataset.id); break;
    case "reset-quiz": resetQuiz(a.dataset.id); break;
    case "tracker-save": trackerSave(); break;
    case "tracker-clear": trackerClearForm(); break;
    case "tracker-export": trackerExport(); break;
    case "tracker-sample": trackerSample(); break;
    case "tracker-del": e.stopPropagation(); trackerDel(+a.dataset.i); break;
    case "tracker-edit": trackerEdit(+a.dataset.i); break;
    case "copy-tpl": copyTpl(a); break;
  }
});
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette.classList.contains("open") ? closePalette() : openPalette(); return; }
  if (e.key === "/" && !typing && !palette.classList.contains("open")) { e.preventDefault(); openPalette(); return; }
  if (e.key === "Escape") { if (palette.classList.contains("open")) closePalette(); else closeMenu(); return; }
  if ((e.key === "Enter" || e.key === " ") && document.activeElement?.matches("tr[data-action]")) { e.preventDefault(); trackerEdit(+document.activeElement.dataset.i); }
  if (e.key === "Tab" && palette.classList.contains("open")) { e.preventDefault(); pInput.focus(); }
});
$("#trackerForm")?.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); trackerSave(); } });

/* ---------- Revelação ao rolar ---------- */
let io = null;
function observeReveals(scope = document) {
  const els = $$(".reveal, .reveal-x", scope);
  if (!motionOK() || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("in")); return; }
  if (!io) io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
  els.forEach((el) => { if (!el.classList.contains("in")) io.observe(el); });
}
function tagReveals() {
  modules.forEach((m) => {
    $$(":scope > .card, :scope > .quiz, :scope > .two-col", m).forEach((el) => el.classList.add("reveal"));
    $$(".flow", m).forEach((f) => $$(".step", f).forEach((s, i) => { s.classList.add("reveal"); s.style.setProperty("--d", Math.min(i, 8)); }));
    $$(".milestones", m).forEach((f) => $$(".milestone", f).forEach((s, i) => { s.classList.add("reveal"); s.style.setProperty("--d", i); }));
    $$(".two-col", m).forEach((f) => $$(".box", f).forEach((s, i) => { s.classList.add("reveal"); s.style.setProperty("--d", i); }));
    $$(".vflow .vstep", m).forEach((s, i) => { s.classList.add("reveal-x"); s.style.setProperty("--d", Math.min(i, 6)); });
    $$("details.stage", m).forEach((s, i) => s.style.setProperty("--d", i % 4));
    $$(".mock", m).forEach((s) => s.classList.add("reveal"));
  });
}

/* ---------- Efeito 3D (inclinação com brilho) — mouse e toque ---------- */
function initTilt(scope = document) {
  if (!motionOK()) return;
  $$("[data-tilt]", scope).forEach((el) => {
    if (el.dataset.tiltInit) return; el.dataset.tiltInit = "1";
    if (!$(".glare", el)) { const g = document.createElement("span"); g.className = "glare"; g.setAttribute("aria-hidden", "true"); el.appendChild(g); }
    const max = parseFloat(el.dataset.tilt) || 8;
    const apply = (x, y) => {
      const r = el.getBoundingClientRect(); const px = clamp((x - r.left) / r.width, 0, 1), py = clamp((y - r.top) / r.height, 0, 1);
      el.style.setProperty("--ry", ((px - 0.5) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--rx", ((0.5 - py) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--gx", px * 100 + "%"); el.style.setProperty("--gy", py * 100 + "%");
      el.classList.add("tilting");
    };
    const reset = () => { el.classList.remove("tilting"); el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); };
    el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") apply(e.clientX, e.clientY); });
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") apply(e.clientX, e.clientY); });
    ["pointerleave", "pointerup", "pointercancel"].forEach((ev) => el.addEventListener(ev, reset));
  });
}

/* ---------- Cena 3D do início ---------- */
function initHero() {
  const hero = $("#hero"), scene = $("#scene"); if (!hero || !scene || !motionOK()) return;
  let idle;
  const setAngles = (nx, ny) => { scene.classList.add("live"); scene.style.setProperty("--sx", (ny * -12).toFixed(2) + "deg"); scene.style.setProperty("--sy", (nx * 16).toFixed(2) + "deg"); clearTimeout(idle); idle = setTimeout(() => { scene.classList.remove("live"); scene.style.setProperty("--sx", "0deg"); scene.style.setProperty("--sy", "0deg"); }, 2200); };
  hero.addEventListener("pointermove", (e) => { const r = hero.getBoundingClientRect(); setAngles((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); });
  hero.addEventListener("pointerleave", () => { scene.classList.remove("live"); scene.style.setProperty("--sx", "0deg"); scene.style.setProperty("--sy", "0deg"); });
  // Giroscópio (Android e navegadores que permitem sem solicitação)
  if (!mqFine.matches && "DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") {
    window.addEventListener("deviceorientation", raf((e) => { if (current?.id !== "inicio" || e.gamma == null) return; setAngles(clamp(e.gamma / 45, -0.5, 0.5), clamp((e.beta - 45) / 60, -0.5, 0.5)); }), { passive: true });
  }
  // Contadores
  const counters = $$("[data-count]", hero);
  const runCount = (el) => { const to = +el.dataset.count, t0 = performance.now(); const step = (t) => { const k = clamp((t - t0) / 1200, 0, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  if ("IntersectionObserver" in window) {
    const cio = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { runCount(x.target); cio.unobserve(x.target); } }), { threshold: 0.6 });
    counters.forEach((c) => { c.textContent = "0"; cio.observe(c); });
  }
}

/* ---------- Rolagem: progresso de leitura, parallax, linha do tempo ---------- */
const topbar = $(".topbar"), readBar = $("#readProgress"), toTop = $("#toTop");
const onScroll = raf(() => {
  const y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const p = clamp(y / max, 0, 1);
  readBar?.style.setProperty("--read", p.toFixed(4));
  toTop?.style.setProperty("--sp", (p * 100).toFixed(1));
  toTop?.classList.toggle("show", y > 700);
  topbar?.classList.toggle("scrolled", y > 8);
  if (!motionOK() || !current) return;
  const head = $(".mod-header", current);
  if (head && y < 900) head.style.setProperty("--par", (y * 0.18).toFixed(1));
  if (current.id === "inicio") {
    const hero = $("#hero"); if (hero) { const h = hero.offsetHeight || 1; const k = clamp(y / h, 0, 1); hero.style.setProperty("--spread", k.toFixed(3)); hero.style.setProperty("--hs", k.toFixed(3)); }
  }
  $$(".vflow", current).forEach((v) => {
    const r = v.getBoundingClientRect(); const k = clamp((innerHeight * 0.75 - r.top) / r.height, 0, 1); v.style.setProperty("--p", k.toFixed(3));
  });
});
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", raf(() => { onScroll(); if (current) markScrollableTables(current); if (innerWidth > 900) closeMenu(); }));

/* ---------- Tabelas largas: sombra lateral + dica de deslizar ---------- */
function markScrollableTables(scope = document) {
  if (!scope) return;
  $$(".table-wrap", scope).forEach((w) => {
    const sc = w.scrollWidth > w.clientWidth + 2;
    w.classList.toggle("scrollable", sc);
    if (sc && !w.hasAttribute("tabindex")) { w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", "Tabela com rolagem horizontal"); }
    const hint = w.nextElementSibling?.classList.contains("table-hint") ? w.nextElementSibling : null;
    if (sc && !hint) { const p = document.createElement("p"); p.className = "table-hint no-print"; p.textContent = "↔ Deslize a tabela para o lado para ver todas as colunas"; w.after(p); }
    else if (!sc && hint) hint.remove();
  });
}

/* ---------- Inicialização ---------- */
renderStages(); renderProblems(); renderChecklists();
addFooters(); buildNav(); setupQuizzes(); renderTracker();
["sValor", "sEntrada", "sTaxa", "sPrazo", "sTarifa", "sRegistro", "sSeguro", "sIof"].forEach((id) => { const el = document.getElementById(id); if (el) { el.addEventListener("input", simulate); el.addEventListener("change", simulate); } });
if ($("#sValor")) simulate();
tagReveals(); initTilt(); initHero(); buildIndex();
const start = (location.hash || "").slice(1);
go(modules.some((m) => m.id === start) ? start : "inicio", { top: true });
observeReveals();
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (modules.some((m) => m.id === h) && current?.id !== h) go(h, { top: true }); });
addEventListener("beforeprint", () => { $$("details").forEach((d) => { d.dataset.wasOpen = d.open; d.open = true; }); $$(".reveal,.reveal-x").forEach((el) => el.classList.add("in")); });
addEventListener("afterprint", () => { $$("details").forEach((d) => { d.open = d.dataset.wasOpen === "true"; }); });
mqReduce.addEventListener?.("change", () => root.classList.toggle("motion", motionOK()));

/* ---------- Offline (PWA) ---------- */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
})();
