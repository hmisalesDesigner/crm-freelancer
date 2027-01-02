/**
 * painel-entregas.js
 * "Entregas de hoje": o que vence hoje ou está atrasado, em cartões no topo do Painel.
 */
let FILTRO_ENTREGAS = "todas";
const FILTROS_ENTREGAS = [["todas", "Todas"], ["atrasada", "Atrasadas"], ["alta", "Prioridade alta"], ["andamento", "Em andamento"]];

/**
 * Tarefa planejada para um dia anterior e não feita: fica registrada no dia original e NÃO entra na fila de hoje.
 * Você decide depois (trazer para hoje, concluir ou mudar a data). "Em andamento" continua na fila.
 */
function ehNaoFeita(d, hoje) { return ["fazer", "responder"].includes(d.status) && !!d.data && d.data < (hoje || hojeISO()); }
function idsDeModulos() { return new Set((ESTADO.projetosVideo || []).flatMap((pj) => (pj.modulos || []).map((m) => m.id))); } // módulos aparecem em "Projetos em andamento"

/** Tarefas não feitas em dias anteriores, da mais recente para a mais antiga. */
function listarNaoFeitas() {
  const hoje = hojeISO(), idsModulos = idsDeModulos();
  return (ESTADO.demandas || []).filter((d) => !d.paiId && !idsModulos.has(d.id) && ehNaoFeita(d, hoje)).sort((a, b) => b.data.localeCompare(a.data));
}

function listarEntregasHoje() {
  const hoje = hojeISO();
  const idsModulos = idsDeModulos();
  return (ESTADO.demandas || [])
    .filter((d) => !d.paiId && ["andamento", "fazer", "responder"].includes(d.status) && (!d.data || d.data <= hoje) && !ehNaoFeita(d, hoje) && !idsModulos.has(d.id))
    .map((d) => ({ d, atrasada: d.status !== "andamento" && !!d.data && d.data < hoje }))
    .sort((a, b) => (b.d.urgente ? 1 : 0) - (a.d.urgente ? 1 : 0) || (a.d.status === "andamento" ? 0 : 1) - (b.d.status === "andamento" ? 0 : 1)
      || (a.d.data || "9999").localeCompare(b.d.data || "9999"));
}

function cartaoEntrega(o, destaque) {
  const d = o.d, cli = (d.cliente || "").replace(/\s*\(.*?\)\s*/g, "").trim();
  const sub = [cli, d.campanha, d.data ? "prazo " + formatarDataBR(d.data) : ""].filter(Boolean).join(" · ");
  return `<div class="card-tarefa${destaque ? " destaque" : ""}">
    <div class="tarefa-tab"><span class="tarefa-avatar">${escaparHtml((cli[0] || "•").toUpperCase())}</span></div>
    <div class="tarefa-acoes-topo">
      <button class="circulo-btn" data-ent-adiar="${d.id}" title="Adiar para amanhã" aria-label="Adiar para amanhã">🔔</button>
      <button class="circulo-btn" data-ent-concluir="${d.id}" title="Concluir" aria-label="Concluir">✓</button>
    </div>
    <div class="tarefa-corpo" data-ent-abrir="${d.id}">
      <div class="tarefa-titulo"><div><h4>${escaparHtml(d.titulo)}</h4><p>${escaparHtml(sub)}</p></div></div>
      <div class="tarefa-chips">${d.urgente ? `<span class="chip-mini chip-urgente">🚨 Urgente</span>` : ""}${o.atrasada ? `<span class="chip-mini chip-atraso">Atrasada</span>` : ""}${d.categoria ? seloCategoria(d.categoria) : ""}${d.prioridade === "alta" ? `<small class="rotulo rotulo-alta">Prioridade alta</small>` : ""}</div>
      <div class="tarefa-rodape">
        <select class="tarefa-select" data-ent-status="${d.id}" aria-label="Status">${Object.keys(STATUS_DEMANDA).map((k) => `<option value="${k}"${k === d.status ? " selected" : ""}>${STATUS_DEMANDA[k]}</option>`).join("")}</select>
      </div>
    </div>
  </div>`;
}

function renderizarEntregasHoje() {
  const alvo = document.getElementById("painel-entregas");
  if (!alvo) return;
  const todas = listarEntregasHoje();
  document.getElementById("painel-entregas-contagem").textContent = todas.length;
  const visiveis = todas.filter((o) => FILTRO_ENTREGAS === "todas" || (FILTRO_ENTREGAS === "atrasada" ? o.atrasada : FILTRO_ENTREGAS === "alta" ? (o.d.prioridade === "alta" || o.d.urgente) : o.d.status === FILTRO_ENTREGAS));
  document.getElementById("painel-entregas-filtros").innerHTML = FILTROS_ENTREGAS.map(([v, r]) => `<button class="chip${v === FILTRO_ENTREGAS ? " ativo" : ""}" data-ent-filtro="${v}">${r}</button>`).join("");
  const LIMITE = 8;
  alvo.innerHTML = visiveis.slice(0, LIMITE).map((o, i) => cartaoEntrega(o, i === 0 && FILTRO_ENTREGAS === "todas")).join("")
    || `<p class="card-sub" style="grid-column:1/-1;">${todas.length ? "Nada neste filtro." : "Nada para entregar hoje. 🎉"}</p>`;
  if (visiveis.length > LIMITE) alvo.insertAdjacentHTML("beforeend", `<button class="chip ent-mais" data-ir="tarefas">+ ${visiveis.length - LIMITE} em Tarefas</button>`);
}

function ligarEntregasHoje() {
  const sec = document.getElementById("painel-entregas-sec");
  if (!sec || sec.dataset.ligado) return;
  sec.dataset.ligado = "1";
  sec.addEventListener("click", (ev) => {
    const t = ev.target;
    const f = t.closest("[data-ent-filtro]"); if (f) { FILTRO_ENTREGAS = f.dataset.entFiltro; renderizarEntregasHoje(); return; }
    const ir = t.closest("[data-ir]"); if (ir) { irParaPagina(ir.dataset.ir); return; }
    const conc = t.closest("[data-ent-concluir]");
    if (conc) {
      const rec = (ESTADO.demandas || []).find((x) => x.id === conc.dataset.entConcluir);
      if (rec && (rec.registraAvaliacoes || rec.recorrencia) && typeof tfConcluir === "function") { tfConcluir(rec.id); atualizarPainel(); return; }
      atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === conc.dataset.entConcluir); if (d) concluirDemanda(d); });
      atualizarPainel(); return;
    }
    const adi = t.closest("[data-ent-adiar]");
    if (adi) {
      const amanha = somarDiasISO(hojeISO(), 1);
      atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === adi.dataset.entAdiar); if (d) { d.planejadaPara = d.planejadaPara || d.data; d.data = amanha; } });
      atualizarPainel(); return;
    }
    if (t.closest("select")) return;
    const ab = t.closest("[data-ent-abrir]");
    if (ab && typeof tfAbrirEdicao === "function") {
      tfAbrirEdicao(ab.dataset.entAbrir);
      const espera = setInterval(() => { if (!document.getElementById("tf-modal")) { clearInterval(espera); atualizarPainel(); } }, 400);
    }
  });
  sec.addEventListener("change", (ev) => {
    const sel = ev.target.closest("[data-ent-status]"); if (!sel) return;
    atualizarEstado((e) => {
      const d = e.demandas.find((x) => x.id === sel.dataset.entStatus); if (!d) return;
      if (sel.value === "aguardando" && !d.aguardandoDe) { const de = prompt("Aguardando retorno de quem? (ex.: RH da empresa)", ""); mudarStatusDemanda(d, "aguardando", de === null ? "" : de.trim()); }
      else mudarStatusDemanda(d, sel.value);
    });
    atualizarPainel();
  });
}
