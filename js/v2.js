/**
 * v2.js — interface nova e limpa. Mostra as demandas (tarefas) como um banco de dados,
 * em Quadro (colunas por estado) ou Tabela. Usa os mesmos dados de sempre (ESTADO.demandas).
 */
const COLUNAS_BASE = ["fazer", "andamento", "aguardando", "concluida"];
const LIMITE_CONCLUIDAS = 12;
const LIMITE_TABELA = 80;

const V2 = {
  vista: (() => { try { return localStorage.getItem("v2_vista") || "quadro"; } catch (e) { return "quadro"; } })(),
  busca: "", cliente: "", maisConcluidas: 0, maisTabela: 0,
};

const el = (id) => document.getElementById(id);
const esc = (t) => escaparHtml(String(t == null ? "" : t));
const dataDe = (d) => d.data || d.planejadaPara || "";

/* ---------- dados ---------- */
function itensVisiveis() {
  const q = V2.busca.trim().toLowerCase();
  return (ESTADO.demandas || []).filter((d) => !d.paiId
    && (!V2.cliente || d.cliente === V2.cliente)
    && (!q || (d.titulo + " " + (d.cliente || "")).toLowerCase().includes(q)));
}
function ordenar(lista, status) {
  const c = lista.slice();
  if (status === "concluida") return c.sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
  return c.sort((a, b) => (dataDe(a) || "9999").localeCompare(dataDe(b) || "9999"));
}
function colunasAtivas(todas) {
  const cols = COLUNAS_BASE.slice();
  if (todas.some((d) => d.status === "responder")) cols.splice(1, 0, "responder");
  return cols;
}
function atrasada(d) { return d.status !== "concluida" && dataDe(d) && dataDe(d) < hojeISO(); }
function pilula(status) { return `<span class="pilula s-${status}">${esc(STATUS_DEMANDA[status] || status)}</span>`; }

/* ---------- ações ---------- */
function concluirComRepeticao(e, d) {
  if (d.recorrencia) { // tarefa que se repete: registra a feita e agenda a próxima
    e.demandas.push({ id: gerarId(), cliente: d.cliente, clienteId: d.clienteId, titulo: d.titulo, categoria: d.categoria,
      prioridade: d.prioridade, etiquetas: d.etiquetas, campanha: d.campanha, planejadaPara: d.data || hojeISO(), data: hojeISO(), status: "concluida" });
    d.data = tfProximaData(d); d.planejadaPara = d.data; d.status = "fazer";
    e.demandas.filter((x) => x.paiId === d.id).forEach((f) => { f.status = "fazer"; });
  } else mudarStatusDemanda(d, "concluida");
}
function mudarStatus(id, novo) {
  atualizarEstado((e) => {
    const d = e.demandas.find((x) => x.id === id);
    if (!d || d.status === novo) return;
    if (novo === "concluida") concluirComRepeticao(e, d); else mudarStatusDemanda(d, novo, "");
  });
  desenhar();
}
function criar(status, titulo) {
  atualizarEstado((e) => {
    const d = { id: gerarId(), cliente: "", titulo, data: hojeISO(), planejadaPara: hojeISO(), status: "fazer", criadaEm: hojeISO() };
    e.demandas.push(d);
    if (status !== "fazer") mudarStatusDemanda(d, status, "");
  });
  desenhar();
}

/* ---------- quadro ---------- */
function htmlCartao(d) {
  const quando = dataDe(d) ? `<span class="${atrasada(d) ? "atraso" : ""}">${formatarDataBR(dataDe(d))}</span>` : "";
  const cli = d.cliente ? `<span>${esc(d.cliente)}</span>` : "";
  const rep = d.recorrencia ? `<span>${esc(tfRotuloRec(d.recorrencia))}</span>` : "";
  const meta = [cli, quando, rep].filter(Boolean).join("");
  return `<div class="cartao" draggable="true" data-id="${esc(d.id)}">
    <div class="cartao-titulo">${esc(d.titulo)}</div>${meta ? `<div class="cartao-meta">${meta}</div>` : ""}</div>`;
}
function htmlQuadro() {
  const todas = itensVisiveis();
  const cols = colunasAtivas(todas);
  return `<div class="quadro">${cols.map((s) => {
    const lista = ordenar(todas.filter((d) => d.status === s), s);
    const limite = s === "concluida" ? LIMITE_CONCLUIDAS + V2.maisConcluidas : lista.length;
    const mostra = lista.slice(0, limite);
    return `<section class="coluna" data-status="${s}">
      <div class="coluna-cab">${pilula(s)}<span class="n">${lista.length}</span></div>
      ${mostra.map(htmlCartao).join("")}
      ${lista.length > limite ? `<button class="mais" data-mais="1">Mostrar mais ${Math.min(20, lista.length - limite)}</button>` : ""}
      <button class="nova" data-nova="${s}">+ Nova tarefa</button>
    </section>`;
  }).join("")}</div>`;
}

/* ---------- tabela ---------- */
function htmlTabela() {
  const todas = itensVisiveis();
  const abertas = ordenar(todas.filter((d) => d.status !== "concluida"), "x");
  const feitas = ordenar(todas.filter((d) => d.status === "concluida"), "concluida");
  const lista = abertas.concat(feitas);
  const limite = LIMITE_TABELA + V2.maisTabela;
  if (!lista.length) return `<p class="vazio">Nada por aqui.</p>`;
  const linhas = lista.slice(0, limite).map((d) => `<tr class="linha" data-id="${esc(d.id)}">
    <td><select class="sel-status s-${d.status}" data-status-de="${esc(d.id)}">${Object.keys(STATUS_DEMANDA).map((k) => `<option value="${k}"${k === d.status ? " selected" : ""}>${esc(STATUS_DEMANDA[k])}</option>`).join("")}</select></td>
    <td class="titulo">${esc(d.titulo)}</td>
    <td class="oculta-cel">${esc(d.cliente || "")}</td>
    <td class="oculta-cel">${esc(d.categoria || "")}</td>
    <td class="${atrasada(d) ? "atraso" : ""}">${dataDe(d) ? formatarDataBR(dataDe(d)) : ""}</td></tr>`).join("");
  return `<table class="tabela"><thead><tr><th>Estado</th><th>Tarefa</th><th class="oculta-cel">Cliente</th><th class="oculta-cel">Categoria</th><th>Data</th></tr></thead><tbody>${linhas}</tbody></table>
    ${lista.length > limite ? `<button class="mais" data-mais-tabela="1">Mostrar mais (${lista.length - limite})</button>` : ""}`;
}

/* ---------- páginas ---------- */
function paginaAtual() {
  const h = location.hash.replace(/^#\/?/, "");
  if (h.startsWith("cliente/")) return { nome: "cliente", id: decodeURIComponent(h.slice(8)) };
  return { nome: h === "tarefas" ? "tarefas" : h === "clientes" ? "clientes" : "painel" };
}
function desenhar() {
  const pg = paginaAtual();
  document.querySelectorAll(".menu-item").forEach((b) => b.classList.toggle("ativo", b.dataset.pagina === (pg.nome === "cliente" ? "clientes" : pg.nome)));
  if (pg.nome === "painel") desenharPainel();
  else if (pg.nome === "tarefas") desenharTarefas();
  else if (pg.nome === "clientes") desenharClientes();
  else desenharFicha(pg.id);
  }
function irPara(destino) { location.hash = "#/" + destino; }
function desenharTarefas() {
  const clientes = [...new Set((ESTADO.demandas || []).filter((d) => !d.paiId && d.cliente).map((d) => d.cliente))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const focoBusca = document.activeElement && document.activeElement.id === "busca";
  el("pagina").innerHTML = `
    <header class="pagina-cab"><div class="icone">✅</div><h1>Tarefas</h1></header>
    <div class="barra">
      <div class="abas">
        <button class="aba${V2.vista === "quadro" ? " ativa" : ""}" data-vista="quadro">Quadro</button>
        <button class="aba${V2.vista === "tabela" ? " ativa" : ""}" data-vista="tabela">Tabela</button>
      </div>
      <select id="filtro-cliente" aria-label="Filtrar por cliente"><option value="">Todos os clientes</option>${clientes.map((c) => `<option value="${esc(c)}"${c === V2.cliente ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <input id="busca" type="search" placeholder="Buscar" value="${esc(V2.busca)}">
      <button class="botao-novo" id="btn-nova">Nova</button>
    </div>
    ${V2.vista === "quadro" ? htmlQuadro() : htmlTabela()}`;
  if (focoBusca) { const b = el("busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
}

function abrirNovaNaColuna(status) {
  const sec = document.querySelector(`.coluna[data-status="${status}"]`);
  const botao = sec && sec.querySelector(".nova");
  if (!botao) return;
  const campo = document.createElement("input");
  campo.className = "nova-campo"; campo.placeholder = "Nome da tarefa e Enter";
  botao.replaceWith(campo); campo.focus();
  campo.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") desenhar();
    if (ev.key === "Enter" && campo.value.trim()) criar(status, campo.value.trim());
  });
  campo.addEventListener("blur", () => { if (!campo.value.trim()) desenhar(); });
}

/* ---------- janela de edição ---------- */
function abrirEdicao(id) {
  const d = (ESTADO.demandas || []).find((x) => x.id === id); if (!d) return;
  const nomes = [...new Set([...(ESTADO.clientes || []).map((c) => c.nome), ...(ESTADO.demandas || []).map((x) => x.cliente).filter(Boolean)])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const fundo = document.createElement("div");
  fundo.className = "fundo-modal";
  fundo.innerHTML = `<div class="modal" role="dialog" aria-label="Editar tarefa">
    <textarea class="modal-titulo" id="ed-titulo" rows="2" aria-label="Título">${esc(d.titulo)}</textarea>
    <div class="props">
      <label for="ed-status">Estado</label><select id="ed-status">${Object.keys(STATUS_DEMANDA).map((k) => `<option value="${k}"${k === d.status ? " selected" : ""}>${esc(STATUS_DEMANDA[k])}</option>`).join("")}</select>
      <label for="ed-cliente">Cliente</label><input id="ed-cliente" list="ed-clientes" value="${esc(d.cliente || "")}"><datalist id="ed-clientes">${nomes.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
      <label for="ed-data">Data</label><input id="ed-data" type="date" value="${esc(dataDe(d))}">
      <label for="ed-cat">Categoria</label><select id="ed-cat"><option value="">—</option>${Object.keys(CATEGORIA_DEMANDA).map((k) => `<option${k === d.categoria ? " selected" : ""}>${esc(k)}</option>`).join("")}</select>
      <label for="ed-prio">Prioridade</label><select id="ed-prio"><option value="">—</option><option value="alta"${d.prioridade === "alta" ? " selected" : ""}>Alta</option><option value="media"${d.prioridade === "media" ? " selected" : ""}>Média</option><option value="baixa"${d.prioridade === "baixa" ? " selected" : ""}>Baixa</option></select>
      <label for="ed-de" id="ed-de-rot" style="${d.status === "aguardando" ? "" : "display:none"}">Aguardando de</label><input id="ed-de" value="${esc(d.aguardandoDe || "")}" style="${d.status === "aguardando" ? "" : "display:none"}">
      <textarea id="ed-detalhe" placeholder="Detalhes">${esc(d.detalhe || "")}</textarea>
    </div>
    <div class="modal-rodape"><button class="perigo" id="ed-excluir">Excluir</button><span class="nota">${d.recorrencia ? esc(tfRotuloRec(d.recorrencia)) : ""}</span><button class="botao-novo" id="ed-salvar">Salvar</button></div>
  </div>`;
  document.body.appendChild(fundo);
  const fechar = () => fundo.remove();
  fundo.addEventListener("mousedown", (ev) => { if (ev.target === fundo) fechar(); });
  fundo.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); });
  el("ed-status").addEventListener("change", () => { const ag = el("ed-status").value === "aguardando"; el("ed-de").style.display = el("ed-de-rot").style.display = ag ? "" : "none"; });
  el("ed-excluir").addEventListener("click", () => {
    if (!confirm("Excluir esta tarefa?")) return;
    atualizarEstado((e) => { e.demandas = e.demandas.filter((x) => x.id !== id && x.paiId !== id); });
    fechar(); desenhar();
  });
  el("ed-salvar").addEventListener("click", () => {
    const titulo = el("ed-titulo").value.trim(); if (!titulo) { el("ed-titulo").focus(); return; }
    const novo = el("ed-status").value;
    atualizarEstado((e) => {
      const x = e.demandas.find((y) => y.id === id); if (!x) return;
      x.titulo = titulo; x.cliente = el("ed-cliente").value.trim();
      const cli = (e.clientes || []).find((c) => c.nome === x.cliente); if (cli) x.clienteId = cli.id; else delete x.clienteId;
      const dt = el("ed-data").value; x.data = dt; x.planejadaPara = dt;
      x.categoria = el("ed-cat").value || undefined; x.prioridade = el("ed-prio").value || undefined;
      x.detalhe = el("ed-detalhe").value.trim() || undefined;
      if (novo !== x.status) { if (novo === "concluida") concluirComRepeticao(e, x); else mudarStatusDemanda(x, novo, el("ed-de").value.trim()); }
      else if (x.status === "aguardando") x.aguardandoDe = el("ed-de").value.trim();
    });
    fechar(); desenhar();
  });
  el("ed-titulo").focus();
}

/* ---------- eventos ---------- */
function ligarEventos() {
  const pagina = el("pagina");
  let arrastado = null;
  pagina.addEventListener("click", (ev) => {
    const t = ev.target;
    const aba = t.closest("[data-vista]"); if (aba) { V2.vista = aba.dataset.vista; try { localStorage.setItem("v2_vista", V2.vista); } catch (e) {} desenhar(); return; }
    const nova = t.closest("[data-nova]"); if (nova) { abrirNovaNaColuna(nova.dataset.nova); return; }
    if (t.closest("#btn-nova")) { if (V2.vista === "quadro") abrirNovaNaColuna("fazer"); else { const titulo = prompt("Nome da tarefa:"); if (titulo && titulo.trim()) criar("fazer", titulo.trim()); } return; }
    if (t.closest("[data-mais]")) { V2.maisConcluidas += 20; desenhar(); return; }
    if (t.closest("[data-mais-tabela]")) { V2.maisTabela += 100; desenhar(); return; }
    if (t.closest(".sel-status")) return;
    const alvo = t.closest("[data-id]"); if (alvo) abrirEdicao(alvo.dataset.id);
  });
  pagina.addEventListener("change", (ev) => {
    if (ev.target.id === "filtro-cliente") { V2.cliente = ev.target.value; V2.maisConcluidas = 0; desenhar(); }
    if (ev.target.dataset.statusDe) mudarStatus(ev.target.dataset.statusDe, ev.target.value);
  });
  pagina.addEventListener("input", (ev) => { if (ev.target.id === "busca") { V2.busca = ev.target.value; desenhar(); } });
  pagina.addEventListener("dragstart", (ev) => { const c = ev.target.closest(".cartao"); if (!c) return; arrastado = c.dataset.id; c.classList.add("arrastando"); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", arrastado); });
  pagina.addEventListener("dragend", () => { arrastado = null; pagina.querySelectorAll(".sobre, .arrastando").forEach((x) => x.classList.remove("sobre", "arrastando")); });
  pagina.addEventListener("dragover", (ev) => { const col = ev.target.closest(".coluna"); if (col && arrastado) { ev.preventDefault(); pagina.querySelectorAll(".sobre").forEach((x) => x !== col && x.classList.remove("sobre")); col.classList.add("sobre"); } });
  pagina.addEventListener("drop", (ev) => { const col = ev.target.closest(".coluna"); if (!col || !arrastado) return; ev.preventDefault(); const id = arrastado; arrastado = null; mudarStatus(id, col.dataset.status); });
}

function aplicarTema(tema) {
  document.documentElement.setAttribute("data-tema", tema);
  el("btn-tema").textContent = tema === "escuro" ? "Tema claro" : "Tema escuro";
}

async function recarregarSiteSemCache() {
  try { if (window.caches) await Promise.all((await caches.keys()).map((n) => caches.delete(n))); } catch (e) { /* sem cache */ }
  try { const regs = (await navigator.serviceWorker?.getRegistrations()) || []; await Promise.all(regs.map((r) => r.update().catch(() => r.unregister()))); } catch (e) { /* sem service worker */ }
  const url = new URL(location.href); url.searchParams.set("_v", Date.now().toString(36)); location.replace(url.toString());
}

function inicializarApp() {
  aplicarTema(ESTADO.configuracoes.tema || "escuro");
  el("btn-tema").addEventListener("click", () => {
    const novo = ESTADO.configuracoes.tema === "claro" ? "escuro" : "claro";
    atualizarEstado((e) => { e.configuracoes.tema = novo; });
    aplicarTema(novo);
  });
  el("btn-sair").addEventListener("click", sairDoSite);
  el("btn-atualizar-site").addEventListener("click", recarregarSiteSemCache);
  el("versao-site").textContent = "v" + (window.VERSAO_SITE || "?");
  try { if (new URLSearchParams(location.search).has("_v")) { const u = new URL(location.href); u.searchParams.delete("_v"); history.replaceState(null, "", u.toString()); } } catch (e) { /* sem history */ }
  document.querySelectorAll(".menu-item").forEach((b) => b.addEventListener("click", () => irPara(b.dataset.pagina)));
  window.addEventListener("hashchange", () => { desenhar(); window.scrollTo(0, 0); });
  ligarEventos();
  ligarEventosClientes();
  ligarEventosPainel();
  desenhar();
}
document.addEventListener("DOMContentLoaded", inicializarApp);
