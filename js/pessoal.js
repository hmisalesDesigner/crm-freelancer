/**
 * pessoal.js
 * Vida pessoal: atividades que tomam o seu tempo como se fossem trabalho (casa, saúde, burocracia...).
 * Cada tarefa decide se entra na fila do dia (campo diaFila = data em que ela vira "para hoje").
 * ESTADO.pessoal = [{ id, titulo, categoria, estimativaMin, prazo?, status: fazer|aguardando|concluida,
 *                     diaFila?, motivoEspera?, concluidaEm?, criadaEm }]
 */
const CATEGORIAS_PESSOAL_PADRAO = ["Casa", "Saúde", "Burocracia", "Finanças", "Família", "Estudos"];
let PS_CAT = "todas";

function categoriasPessoal() {
  const c = (ESTADO.configuracoes || {}).categoriasPessoal;
  const base = Array.isArray(c) && c.length ? c.slice() : CATEGORIAS_PESSOAL_PADRAO.slice();
  (ESTADO.pessoal || []).forEach((p) => { if (p.categoria && !base.includes(p.categoria)) base.push(p.categoria); });
  return base;
}

/**
 * Repetição mensal "perto do fim do mês": dia útil que fica N dias antes do último dia do mês
 * (cai no fim de semana → volta para a sexta). recorrencia = { tipo: "fimDoMes", diasAntes: 3 }
 */
function psDataFimDoMes(ano, mes, diasAntes, uteisDoFim) { // mes 1-12
  const ultimo = new Date(ano, mes, 0).getDate();
  const util = (x) => ehDiaUtil(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`);
  let d;
  if (uteisDoFim) { // 1 = último dia útil, 2 = penúltimo, 3 = antepenúltimo…
    d = new Date(ano, mes - 1, ultimo, 12); let n = 0;
    while (true) { if (util(d) && ++n === uteisDoFim) break; d.setDate(d.getDate() - 1); }
  } else {
    d = new Date(ano, mes - 1, Math.max(1, ultimo - (diasAntes || 3)), 12);
    while (!util(d)) d.setDate(d.getDate() - 1);
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function psProximaRecorrencia(r, depoisDe) {
  let ano = Number(depoisDe.slice(0, 4)), mes = Number(depoisDe.slice(5, 7));
  for (let i = 0; i < 14; i++) { const d = psDataFimDoMes(ano, mes, r.diasAntes, r.uteisDoFim); if (d > depoisDe) return d; mes++; if (mes > 12) { mes = 1; ano++; } }
  return depoisDe;
}
function psRotuloRec(r) {
  if (!r || r.tipo !== "fimDoMes") return "";
  if (r.uteisDoFim) return `todo mês, ${["", "último", "penúltimo", "antepenúltimo"][r.uteisDoFim] || r.uteisDoFim + "º do fim"} dia útil`;
  return `todo mês, ${r.diasAntes || 3} dias antes do fim`;
}
/** Conclui um item pessoal; se ele se repete, guarda a conclusão no histórico e anda para a próxima data. */
function psConcluirItem(e, id) {
  const p = (e.pessoal || []).find((x) => x.id === id); if (!p) return;
  if (p.recorrencia) {
    e.pessoal.push({ id: gerarId(), titulo: p.titulo, categoria: p.categoria, estimativaMin: p.estimativaMin, status: "concluida", concluidaEm: hojeISO(), criadaEm: hojeISO() });
    p.prazo = psProximaRecorrencia(p.recorrencia, p.prazo && p.prazo > hojeISO() ? p.prazo : hojeISO());
    delete p.diaFila;
  } else { p.status = "concluida"; p.concluidaEm = hojeISO(); }
}

/** Itens pessoais que entram na fila do Painel hoje (os que se repetem entram sozinhos no dia). Não feitos de dias anteriores ficam de fora. */
function pessoaisDaFila() {
  const hoje = hojeISO();
  return (ESTADO.pessoal || []).filter((p) => p.status === "fazer" && (p.diaFila === hoje || (p.recorrencia && p.prazo === hoje && !(p.diaFila && p.diaFila > hoje))));
}
/** Dia em que o item pessoal ficou sem fazer (ou "" se não está nessa situação). */
function psDiaNaoFeito(p, hoje) {
  hoje = hoje || hojeISO();
  if (p.status !== "fazer" || (p.diaFila && p.diaFila >= hoje)) return "";
  if (p.diaFila && p.diaFila < hoje) return p.diaFila;
  if (p.recorrencia && p.prazo && p.prazo < hoje) return p.prazo;
  return "";
}
/** Itens pessoais não feitos em dias anteriores. */
function pessoaisNaoFeitos() { const hoje = hojeISO(); return (ESTADO.pessoal || []).filter((p) => psDiaNaoFeito(p, hoje)); }
/** Itens pessoais planejados para um dia futuro. */
function pessoaisPlanejadosEm(iso) { return (ESTADO.pessoal || []).filter((p) => p.status === "fazer" && p.diaFila === iso); }
/** Concluídos num dia, no mesmo formato das demandas (para a meta e a semana do Painel). */
function pessoaisConcluidosEm(iso) {
  return (ESTADO.pessoal || []).filter((p) => p.status === "concluida" && p.concluidaEm === iso)
    .map((p) => ({ id: p.id, titulo: p.titulo, categoria: p.categoria, status: "concluida", data: iso, estimativaMin: p.estimativaMin || 30, solicitante: "Pessoal", pessoal: true }));
}

function psParseData(txt) {
  const t = String(txt || "").trim(); if (!t) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/); if (!m) return null;
  let ano = m[3] ? Number(m[3]) : Number(hojeISO().slice(0, 4)); if (ano < 100) ano += 2000;
  const iso = `${ano}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
  return isNaN(new Date(iso + "T12:00:00")) ? null : iso;
}

function psLinha(p) {
  const hoje = hojeISO(), atraso = p.prazo && p.prazo < hoje, espera = p.status === "aguardando";
  const naFila = p.diaFila === hoje && p.status === "fazer", plan = p.diaFila && p.diaFila > hoje, naoFeito = psDiaNaoFeito(p, hoje);
  const sub = [
    p.prazo ? `<button class="ps-prazo${atraso ? " atraso" : ""}" data-ps-prazo="${p.id}" title="Mudar prazo">prazo ${formatarDataBR(p.prazo).slice(0, 5)}${atraso ? " · atrasada" : ""}</button>` : `<button class="ps-prazo vazio" data-ps-prazo="${p.id}">+ prazo</button>`,
    espera ? `<span class="ps-espera">⏳ ${escaparHtml(p.motivoEspera || "aguardando")}</span>` : "",
    plan ? `<span class="chip-mini">planejada ${formatarDataBR(p.diaFila).slice(0, 5)}</span>` : "",
    naoFeito ? `<span class="chip-mini chip-naofeita">não feita ${formatarDataBR(naoFeito).slice(0, 5)}</span>` : "",
    p.recorrencia ? `<span class="chip-mini">↻ ${psRotuloRec(p.recorrencia)}</span>` : "",
  ].filter(Boolean).join(" ");
  return `<div class="ps-linha${espera ? " espera" : ""}${atraso ? " atrasada" : ""}" data-ps="${p.id}">
    <button class="ps-ok" data-ps-ok="${p.id}" title="Concluir" aria-label="Concluir">✓</button>
    <div class="ps-txt"><b data-ps-titulo="${p.id}" title="Clique para editar">${escaparHtml(p.titulo)}</b><small>${sub}</small></div>
    <button class="ag-min" data-ps-min="${p.id}" title="Tempo estimado">${fmtMin(p.estimativaMin || 30)}</button>
    <button class="chip ps-fila${naFila ? " ativo" : ""}" data-ps-fila="${p.id}" title="${naFila ? "Tirar da fila de hoje" : "Colocar na fila de hoje"}">${naFila ? "Na fila de hoje" : "Fazer hoje"}</button>
    <button class="ps-ic" data-ps-espera="${p.id}" title="${espera ? "Retomar" : "Aguardando alguém"}" aria-label="Aguardando">${espera ? "▶" : "⏳"}</button>
    <button class="ps-ic" data-ps-del="${p.id}" title="Excluir" aria-label="Excluir">✕</button>
  </div>`;
}

function renderizarPaginaPessoal() {
  const alvo = document.getElementById("pagina-pessoal"); if (!alvo) return;
  const hoje = hojeISO(), cats = categoriasPessoal(), todas = ESTADO.pessoal || [];
  const abertas = todas.filter((p) => p.status !== "concluida");
  if (PS_CAT !== "todas" && !cats.includes(PS_CAT)) PS_CAT = "todas";
  const minAbertos = abertas.reduce((s, p) => s + (p.estimativaMin || 30), 0);
  const feitasHoje = pessoaisConcluidosEm(hoje), minHoje = feitasHoje.reduce((s, p) => s + p.estimativaMin, 0);
  const visiveis = abertas.filter((p) => PS_CAT === "todas" || (p.categoria || "Outros") === PS_CAT);
  const ordenar = (a, b) => (a.status === "aguardando") - (b.status === "aguardando") || (a.prazo || "9999").localeCompare(b.prazo || "9999") || (a.criadaEm || "").localeCompare(b.criadaEm || "");
  const grupos = cats.map((c) => ({ c, itens: visiveis.filter((p) => (p.categoria || "Outros") === c).sort(ordenar) })).filter((g) => g.itens.length);
  const limite = somarDiasISO(hoje, -30);
  const feitas = todas.filter((p) => p.status === "concluida" && (p.concluidaEm || "") >= limite).sort((a, b) => (b.concluidaEm || "").localeCompare(a.concluidaEm || ""));
  const contagem = (c) => abertas.filter((p) => (p.categoria || "Outros") === c).length;
  alvo.innerHTML = `
    <div class="cal-topo"><h2 class="cal-titulo">Vida pessoal <span>${abertas.length} em aberto · ${fmtMin(minAbertos)} estimadas${feitasHoje.length ? ` · hoje: ${feitasHoje.length} feita${feitasHoje.length > 1 ? "s" : ""} (${fmtMin(minHoje)})` : ""}</span></h2></div>
    <form class="ps-novo" id="ps-novo">
      <input id="ps-titulo" placeholder="O que você precisa resolver? Escreva e tecle Enter" autocomplete="off" required>
      <select id="ps-cat" aria-label="Categoria">${cats.map((c) => `<option${c === (PS_CAT !== "todas" ? PS_CAT : cats[0]) ? " selected" : ""}>${escaparHtml(c)}</option>`).join("")}</select>
      <input id="ps-min" type="number" min="5" step="5" value="30" aria-label="Minutos estimados" title="Minutos estimados">
      <input id="ps-prazo" type="date" aria-label="Prazo" title="Prazo (opcional)">
      <label class="ps-hoje"><input id="ps-hoje" type="checkbox"> Fazer hoje</label>
      <button class="botao pequeno" type="submit">Adicionar</button>
    </form>
    <div class="ag-filtros"><button class="chip${PS_CAT === "todas" ? " ativo" : ""}" data-ps-cat="todas">Todas ${abertas.length}</button>${cats.map((c) => `<button class="chip${PS_CAT === c ? " ativo" : ""}" data-ps-cat="${escaparHtml(c)}">${escaparHtml(c)} ${contagem(c)}</button>`).join("")}<button class="chip" data-ps-novacat>+ categoria</button></div>
    ${grupos.map((g) => `<section class="ps-grupo"><h3>${escaparHtml(g.c)} <small>${g.itens.length} · ${fmtMin(g.itens.reduce((s, p) => s + (p.estimativaMin || 30), 0))}</small></h3>${g.itens.map(psLinha).join("")}</section>`).join("") || `<p class="card-sub ag-vazio">Nada em aberto${PS_CAT !== "todas" ? " nesta categoria" : ""}. Adicione acima o que está pendente na sua vida pessoal.</p>`}
    ${feitas.length ? `<details class="ps-feitas"><summary>Concluídas nos últimos 30 dias (${feitas.length})</summary>${feitas.map((p) => `<div class="ps-linha feita"><span class="ps-ok on">✓</span><div class="ps-txt"><b>${escaparHtml(p.titulo)}</b><small>${escaparHtml(p.categoria || "")} · ${formatarDataBR(p.concluidaEm).slice(0, 5)} · ${fmtMin(p.estimativaMin || 30)}</small></div><button class="chip" data-ps-reabrir="${p.id}">Reabrir</button></div>`).join("")}</details>` : ""}`;
  ligarPessoal(alvo);
}

function psAtualizar(fn) { atualizarEstado((e) => { e.pessoal = e.pessoal || []; fn(e); }); renderizarPaginaPessoal(); }

function ligarPessoal(alvo) {
  if (alvo.dataset.ligado) return;
  alvo.dataset.ligado = "1";
  const get = (id) => (ESTADO.pessoal || []).find((p) => p.id === id);
  alvo.addEventListener("click", (ev) => {
    const q = (s) => ev.target.closest(s); let b;
    if ((b = q("[data-ps-cat]"))) { PS_CAT = b.dataset.psCat; return renderizarPaginaPessoal(); }
    if ((b = q("[data-ps-novacat]"))) {
      const nome = (prompt("Nome da nova categoria:", "") || "").trim(); if (!nome) return;
      atualizarEstado((e) => { const l = categoriasPessoal(); if (!l.includes(nome)) l.push(nome); e.configuracoes.categoriasPessoal = l; });
      PS_CAT = nome; return renderizarPaginaPessoal();
    }
    if ((b = q("[data-ps-ok]"))) return psAtualizar((e) => psConcluirItem(e, b.dataset.psOk));
    if ((b = q("[data-ps-reabrir]"))) return psAtualizar((e) => { const p = e.pessoal.find((x) => x.id === b.dataset.psReabrir); if (p) { p.status = "fazer"; delete p.concluidaEm; } });
    if ((b = q("[data-ps-fila]"))) return psAtualizar((e) => { const p = e.pessoal.find((x) => x.id === b.dataset.psFila); if (!p) return; const hoje = hojeISO(); if (p.diaFila === hoje && p.status === "fazer") delete p.diaFila; else { p.diaFila = hoje; if (p.status === "aguardando") { p.status = "fazer"; delete p.motivoEspera; } } });
    if ((b = q("[data-ps-espera]"))) {
      const p = get(b.dataset.psEspera); if (!p) return;
      if (p.status === "aguardando") return psAtualizar((e) => { const x = e.pessoal.find((y) => y.id === p.id); x.status = "fazer"; delete x.motivoEspera; });
      const motivo = prompt(`Aguardando quem ou o quê para "${p.titulo}"?`, ""); if (motivo === null) return;
      return psAtualizar((e) => { const x = e.pessoal.find((y) => y.id === p.id); x.status = "aguardando"; x.motivoEspera = motivo.trim(); delete x.diaFila; });
    }
    if ((b = q("[data-ps-del]"))) { const p = get(b.dataset.psDel); if (p && confirm(`Excluir "${p.titulo}"?`)) psAtualizar((e) => { e.pessoal = e.pessoal.filter((x) => x.id !== p.id); }); return; }
    if ((b = q("[data-ps-min]"))) {
      const p = get(b.dataset.psMin), v = prompt("Quantos minutos para esta atividade?", String(p.estimativaMin || 30)); if (v === null || !(Number(v) > 0)) return;
      return psAtualizar((e) => { e.pessoal.find((x) => x.id === p.id).estimativaMin = Math.round(Number(v)); });
    }
    if ((b = q("[data-ps-prazo]"))) {
      const p = get(b.dataset.psPrazo), v = prompt("Prazo (DD/MM ou DD/MM/AAAA; vazio remove):", p.prazo ? formatarDataBR(p.prazo) : ""); if (v === null) return;
      const iso = psParseData(v); if (iso === null) return alert("Data inválida. Use DD/MM ou DD/MM/AAAA.");
      return psAtualizar((e) => { const x = e.pessoal.find((y) => y.id === p.id); if (iso) x.prazo = iso; else delete x.prazo; });
    }
    if ((b = q("[data-ps-titulo]"))) {
      const p = get(b.dataset.psTitulo), v = prompt("Editar atividade:", p.titulo); if (v === null || !v.trim()) return;
      return psAtualizar((e) => { e.pessoal.find((x) => x.id === p.id).titulo = v.trim(); });
    }
  });
  alvo.addEventListener("submit", (ev) => {
    if (ev.target.id !== "ps-novo") return;
    ev.preventDefault();
    const titulo = alvo.querySelector("#ps-titulo").value.trim(); if (!titulo) return;
    const min = Math.round(Number(alvo.querySelector("#ps-min").value)) || 30, prazo = alvo.querySelector("#ps-prazo").value, hoje = alvo.querySelector("#ps-hoje").checked;
    const item = { id: gerarId(), titulo, categoria: alvo.querySelector("#ps-cat").value, estimativaMin: min, status: "fazer", criadaEm: hojeISO() };
    if (prazo) item.prazo = prazo; if (hoje) item.diaFila = hojeISO();
    psAtualizar((e) => e.pessoal.push(item));
    const campo = document.querySelector("#ps-titulo"); if (campo) campo.focus();
  });
}
