/**
 * quadro.js
 * Quadro kanban das demandas: uma coluna por status. Arraste o cartão para mudar o status
 * (no celular, use o seletor do próprio cartão).
 */
let QUADRO_CLIENTE = "";
const COLUNAS_QUADRO = ["fazer", "responder", "andamento", "aguardando", "concluida"];

function demandasDoQuadro() {
  const limite = somarDiasISO(hojeISO(), -14); // concluídas: só as das últimas 2 semanas
  return (ESTADO.demandas || []).filter((d) => !d.paiId
    && (d.status !== "concluida" || (d.data || "") >= limite)
    && (!QUADRO_CLIENTE || nomeClienteCurto(d) === QUADRO_CLIENTE));
}

function cartaoQuadro(d) {
  const hoje = hojeISO();
  const atraso = d.status !== "concluida" && d.data && d.data < hoje;
  const sub = [nomeClienteCurto(d), d.data ? formatarDataBR(d.data).slice(0, 5) : ""].filter(Boolean).join(" · ");
  return `<article class="qd-card${d.urgente ? " urgente" : ""}" draggable="true" data-qd-id="${d.id}">
    <h4 data-qd-abrir="${d.id}">${escaparHtml(d.titulo)}</h4>
    <p class="${atraso ? "fc-atraso" : ""}">${escaparHtml(sub)}${atraso ? " · atrasada" : ""}</p>
    <div class="qd-rod">${d.urgente ? `<span class="chip-mini chip-urgente">Urgente</span>` : ""}${d.categoria ? seloCategoria(d.categoria) : ""}
      <select class="tarefa-select" data-qd-status="${d.id}" aria-label="Mover para">${COLUNAS_QUADRO.map((k) => `<option value="${k}"${k === d.status ? " selected" : ""}>${STATUS_DEMANDA[k]}</option>`).join("")}</select>
    </div>
  </article>`;
}

function renderizarPaginaQuadro() {
  const alvo = document.getElementById("pagina-quadro");
  const lista = demandasDoQuadro();
  const clientes = [...new Set((ESTADO.demandas || []).filter((d) => d.status !== "concluida").map(nomeClienteCurto).filter(Boolean))].sort();
  const ordenar = (a, b) => (b.urgente ? 1 : 0) - (a.urgente ? 1 : 0) || (a.data || "9999").localeCompare(b.data || "9999");
  alvo.innerHTML = `
    <div class="cal-topo">
      <h2 class="cal-titulo">Quadro <span>${lista.filter((d) => d.status !== "concluida").length} em aberto</span></h2>
      <select id="qd-cliente" class="tarefa-select" aria-label="Filtrar por cliente"><option value="">Todos os clientes</option>${clientes.map((c) => `<option${c === QUADRO_CLIENTE ? " selected" : ""}>${escaparHtml(c)}</option>`).join("")}</select>
    </div>
    <div class="qd-grade">
      ${COLUNAS_QUADRO.map((k) => {
        const col = lista.filter((d) => d.status === k).sort(k === "concluida" ? (a, b) => (b.data || "").localeCompare(a.data || "") : ordenar);
        const [ic, tom] = { fazer: ["tarefas", "lavanda"], responder: ["conversa", "azul"], andamento: ["andamento", "areia"], aguardando: ["ampulheta", "lilas"], concluida: ["check", "menta"] }[k] || ["tarefas", "neutro"];
        return `<section class="qd-col" data-qd-col="${k}"><h3><span class="qd-ic tom-${tom}">${iconeSvg(ic)}</span>${STATUS_DEMANDA[k]} <small>${col.length}</small></h3>
          <div class="qd-lista">${col.map(cartaoQuadro).join("") || `<p class="qd-vazio">Vazio</p>`}</div></section>`;
      }).join("")}
    </div>`;
  ligarQuadro(alvo);
}

function moverNoQuadro(id, novo) {
  atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === id); if (d && d.status !== novo) mudarStatusDemanda(d, novo); });
  renderizarPaginaQuadro();
}

function ligarQuadro(raiz) {
  raiz.querySelector("#qd-cliente").addEventListener("change", (ev) => { QUADRO_CLIENTE = ev.target.value; renderizarPaginaQuadro(); });
  raiz.querySelectorAll("[data-qd-status]").forEach((s) => s.addEventListener("change", () => moverNoQuadro(s.dataset.qdStatus, s.value)));
  raiz.querySelectorAll("[data-qd-abrir]").forEach((h) => h.addEventListener("click", () => {
    if (typeof tfAbrirEdicao !== "function") return;
    tfAbrirEdicao(h.dataset.qdAbrir);
    const espera = setInterval(() => { if (!document.getElementById("tf-modal")) { clearInterval(espera); renderizarPaginaQuadro(); } }, 400);
  }));
  let arrastando = null;
  raiz.querySelectorAll(".qd-card").forEach((c) => {
    c.addEventListener("dragstart", (ev) => { arrastando = c.dataset.qdId; c.classList.add("arrastando"); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", arrastando); });
    c.addEventListener("dragend", () => { c.classList.remove("arrastando"); raiz.querySelectorAll(".qd-col").forEach((x) => x.classList.remove("alvo")); });
  });
  raiz.querySelectorAll(".qd-col").forEach((col) => {
    col.addEventListener("dragover", (ev) => { ev.preventDefault(); col.classList.add("alvo"); });
    col.addEventListener("dragleave", (ev) => { if (!col.contains(ev.relatedTarget)) col.classList.remove("alvo"); });
    col.addEventListener("drop", (ev) => { ev.preventDefault(); col.classList.remove("alvo"); const id = arrastando || ev.dataTransfer.getData("text/plain"); if (id) moverNoQuadro(id, col.dataset.qdCol); });
  });
}
