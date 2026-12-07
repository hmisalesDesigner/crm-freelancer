/**
 * clientes.js — Clientes: lista (tabela ou quadro por etapa) e a ficha de cada cliente
 * com contato, etapa, o que falta, projetos, tarefas e pagamentos num só lugar.
 */
const ETAPAS_FUNIL = ["Prospecção", "Contato", "Briefing", "Orçamento enviado", "Fechado", "Ativos", "Inativos"];
const PENDENCIAS_SUGERIDAS = ["Briefing", "Ativos (logo, fotos, textos)", "Aprovação da arte", "Aprovação do vídeo", "Pagamento da entrada", "Acesso às redes e contas"];
const moeda = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);
const semAcento = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, "").trim();
V2.vistaClientes = (() => { try { return localStorage.getItem("v2_vista_clientes") || "tabela"; } catch (e) { return "tabela"; } })();

/* ---------- ligações entre cliente e o resto ---------- */
function tarefasDoCliente(c) {
  const n = semAcento(c.nome);
  return (ESTADO.demandas || []).filter((d) => {
    if (d.paiId) return false;
    if (d.clienteId === c.id) return true;
    const x = semAcento(d.cliente);
    return x.length >= 3 && n.includes(x);
  });
}
function pagamentosDoCliente(c) {
  const fixo = ESTADO.configuracoes.clienteFixoId;
  return (ESTADO.pagamentos || []).filter((p) => p.clienteId === c.id || (!p.clienteId && p.fixoMes && fixo === c.id))
    .sort((a, b) => (b.vencimento || "").localeCompare(a.vencimento || ""));
}
function projetosDoCliente(c) { return (ESTADO.projetosVideo || []).filter((p) => p.clienteId === c.id); }
function progressoProjeto(pj) {
  const n = (pj.etapas || []).length || 1, mods = pj.modulos || [];
  return { feitos: mods.filter((m) => (m.feitas || []).length >= n).length, total: mods.length, rotulo: (pj.rotulo || "item").toLowerCase() };
}
function estadoPagamento(p) {
  if (p.pago) return { rot: "Pago", cls: "s-concluida" };
  if (p.vencimento && p.vencimento < hojeISO()) return { rot: "Vencido", cls: "s-atraso" };
  return { rot: "A vencer", cls: "s-aguardando" };
}
const abertasDe = (c) => tarefasDoCliente(c).filter((d) => d.status !== "concluida");
const faltaDe = (c) => (c.pendencias || []).filter((x) => !x.feito);
const aReceberDe = (c) => pagamentosDoCliente(c).filter((p) => !p.pago).reduce((s, p) => s + (Number(p.valor) || 0), 0);

/* ---------- lista ---------- */
function nomesSemFicha() {
  const fichas = (ESTADO.clientes || []).map((c) => semAcento(c.nome));
  const vistos = {};
  (ESTADO.demandas || []).filter((d) => !d.paiId && d.status !== "concluida" && d.cliente).forEach((d) => {
    const x = semAcento(d.cliente);
    if (x.length >= 3 && !d.clienteId && !fichas.some((f) => f.includes(x))) vistos[x] = d.cliente.replace(/\s*\(.*?\)\s*/g, "").trim();
  });
  return Object.values(vistos);
}
function htmlTabelaClientes(lista) {
  const linhas = lista.map((c) => {
    const proj = projetosDoCliente(c).length, ab = abertasDe(c).length, fl = faltaDe(c).length, rec = aReceberDe(c);
    return `<tr class="linha" data-cliente="${esc(c.id)}">
      <td class="titulo">${esc(c.nome)}</td>
      <td><select class="sel-etapa" data-etapa-de="${esc(c.id)}">${ETAPAS_FUNIL.map((e) => `<option${e === c.etapaFunil ? " selected" : ""}>${esc(e)}</option>`).join("")}</select></td>
      <td class="oculta-cel">${esc(c.contato || c.telefone || c.email || "")}</td>
      <td class="num oculta-cel">${proj || ""}</td><td class="num">${ab || ""}</td>
      <td class="num">${fl ? `<span class="pilula s-aguardando">${fl}</span>` : ""}</td>
      <td class="num ${rec ? "" : "suave"}">${rec ? moeda(rec) : ""}</td></tr>`;
  }).join("");
  return `<div class="rolagem-x"><table class="tabela"><thead><tr><th>Cliente</th><th>Etapa</th><th class="oculta-cel">Contato</th><th class="num oculta-cel">Projetos</th><th class="num">Tarefas</th><th class="num">Falta</th><th class="num">A receber</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}
function htmlQuadroClientes(lista) {
  return `<div class="quadro">${ETAPAS_FUNIL.filter((e) => lista.some((c) => c.etapaFunil === e) || ["Ativos", "Prospecção"].includes(e)).map((e) => {
    const col = lista.filter((c) => c.etapaFunil === e);
    return `<section class="coluna" data-etapa="${esc(e)}"><div class="coluna-cab"><span class="pilula s-fazer">${esc(e)}</span><span class="n">${col.length}</span></div>
      ${col.map((c) => { const ab = abertasDe(c).length, fl = faltaDe(c).length; return `<div class="cartao" draggable="true" data-cliente="${esc(c.id)}"><div class="cartao-titulo">${esc(c.nome)}</div>
        <div class="cartao-meta">${c.contato ? `<span>${esc(c.contato)}</span>` : ""}${ab ? `<span>${ab} tarefa(s)</span>` : ""}${fl ? `<span>falta ${fl}</span>` : ""}</div></div>`; }).join("")}
    </section>`;
  }).join("")}</div>`;
}
function desenharClientes() {
  const q = (V2.buscaClientes || "").trim().toLowerCase();
  const lista = (ESTADO.clientes || []).filter((c) => !q || c.nome.toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const orfaos = nomesSemFicha();
  const foco = document.activeElement && document.activeElement.id === "busca-clientes";
  el("pagina").innerHTML = `
    <header class="pagina-cab"><div class="icone">👥</div><h1>Clientes</h1></header>
    <div class="barra">
      <div class="abas">
        <button class="aba${V2.vistaClientes === "tabela" ? " ativa" : ""}" data-vista-cli="tabela">Tabela</button>
        <button class="aba${V2.vistaClientes === "quadro" ? " ativa" : ""}" data-vista-cli="quadro">Por etapa</button>
      </div>
      <input id="busca-clientes" type="search" placeholder="Buscar" value="${esc(V2.buscaClientes || "")}">
      <button class="botao-novo" id="btn-novo-cliente">Novo cliente</button>
    </div>
    ${lista.length ? (V2.vistaClientes === "quadro" ? htmlQuadroClientes(lista) : htmlTabelaClientes(lista)) : `<p class="vazio">Nenhum cliente ainda.</p>`}
    ${orfaos.length ? `<div class="sem-ficha"><p>Tarefas de clientes sem ficha:</p>${orfaos.map((n) => `<button class="mais" data-criar-ficha="${esc(n)}">${esc(n)} — criar ficha</button>`).join("")}</div>` : ""}`;
  if (foco) { const b = el("busca-clientes"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
}
function criarCliente(nome) {
  const id = gerarId();
  atualizarEstado((e) => { e.clientes.push({ id, nome, contato: "", telefone: "", email: "", etapaFunil: "Prospecção", demanda: "", foto: "", historicoFinanceiro: [], notas: [], pendencias: [], criadoEm: new Date().toISOString() }); });
  irPara("cliente/" + encodeURIComponent(id));
}

/* ---------- ficha ---------- */
function htmlPendencias(c) {
  const lista = c.pendencias || [], feitas = lista.filter((x) => x.feito).length;
  return `<h3>O que falta <span class="n">${lista.length ? `${feitas} de ${lista.length}` : ""}</span></h3>
    ${lista.map((x) => `<label class="pend${x.feito ? " feito" : ""}"><input type="checkbox" data-pend="${esc(x.id)}"${x.feito ? " checked" : ""}><span>${esc(x.texto)}</span><button class="x" data-pend-del="${esc(x.id)}" aria-label="Remover">×</button></label>`).join("")}
    <input class="nova-campo discreto" id="nova-pend" list="lista-pend" placeholder="+ O que falta? (briefing, ativos, aprovação…)">
    <datalist id="lista-pend">${PENDENCIAS_SUGERIDAS.filter((s) => !lista.some((x) => x.texto === s)).map((s) => `<option value="${esc(s)}">`).join("")}</datalist>`;
}
function htmlFicha(c) {
  const projs = projetosDoCliente(c), tarefas = ordenar(tarefasDoCliente(c).filter((d) => d.status !== "concluida"), "x"), pags = pagamentosDoCliente(c);
  const rec = aReceberDe(c);
  return `
  <p class="voltar"><button class="link" data-voltar="1">← Clientes</button></p>
  <header class="pagina-cab ficha-cab"><input class="ficha-titulo" id="f-nome" value="${esc(c.nome)}" aria-label="Nome do cliente"></header>
  <div class="props ficha-props">
    <label for="f-etapa">Etapa</label><select id="f-etapa">${ETAPAS_FUNIL.map((e) => `<option${e === c.etapaFunil ? " selected" : ""}>${esc(e)}</option>`).join("")}</select>
    <label for="f-contato">Contato</label><input id="f-contato" value="${esc(c.contato || "")}" placeholder="Nome da pessoa">
    <label for="f-telefone">Telefone</label><input id="f-telefone" value="${esc(c.telefone || "")}" placeholder="WhatsApp ou telefone">
    <label for="f-email">E-mail</label><input id="f-email" type="email" value="${esc(c.email || "")}" placeholder="email@empresa.com">
    <label for="f-proximo">Próximo contato</label><input id="f-proximo" type="date" value="${esc(c.proximoContato || "")}">
  </div>
  <div class="ficha-grade">
    <section class="bloco" id="bloco-pend">${htmlPendencias(c)}</section>
    <section class="bloco"><h3>Projetos <span class="n">${projs.length || ""}</span></h3>
      ${projs.length ? projs.map((pj) => { const g = progressoProjeto(pj); return `<div class="linha-simples"><span>${esc(pj.nome)}</span><span class="suave">${g.feitos} de ${g.total} ${esc(g.rotulo === "item" ? "itens" : g.rotulo + "s")}</span></div>`; }).join("") : `<p class="vazio">Sem projetos.</p>`}
    </section>
    <section class="bloco largo"><h3>Tarefas em aberto <span class="n">${tarefas.length || ""}</span></h3>
      ${tarefas.length ? tarefas.map((d) => `<div class="linha-simples clicavel" data-id="${esc(d.id)}">${pilula(d.status)}<span class="grande">${esc(d.titulo)}</span><span class="${atrasada(d) ? "atraso" : "suave"}">${dataDe(d) ? formatarDataBR(dataDe(d)) : ""}</span></div>`).join("") : `<p class="vazio">Nada em aberto.</p>`}
      <input class="nova-campo discreto" id="nova-tarefa-cli" placeholder="+ Nova tarefa para este cliente">
    </section>
    <section class="bloco largo"><h3>Pagamentos <span class="n">${rec ? "a receber " + moeda(rec) : ""}</span></h3>
      ${pags.length ? pags.slice(0, 8).map((p) => { const st = estadoPagamento(p); return `<label class="linha-simples"><input type="checkbox" data-pago="${esc(p.id)}"${p.pago ? " checked" : ""} aria-label="Pago"><span class="grande">${esc(p.descricao || "Pagamento")}</span><span class="suave">${p.vencimento ? formatarDataBR(p.vencimento) : ""}</span><span class="valor">${moeda(p.valor)}</span><span class="pilula ${st.cls}">${st.rot}</span></label>`; }).join("") : `<p class="vazio">Sem pagamentos registrados.</p>`}
    </section>
    <section class="bloco largo"><h3>Notas</h3>
      ${(c.notas || []).slice().reverse().map((n) => `<div class="nota-item"><span class="suave">${formatarDataBR((n.data || "").slice(0, 10))}</span> ${esc(n.texto)}</div>`).join("")}
      <input class="nova-campo discreto" id="nova-nota" placeholder="+ Anotar algo sobre o cliente">
    </section>
  </div>
  <p class="rodape-ficha"><button class="perigo link" data-excluir-cliente="1">Excluir cliente</button></p>`;
}
function desenharFicha(id) {
  const c = (ESTADO.clientes || []).find((x) => x.id === id);
  el("pagina").innerHTML = c ? htmlFicha(c) : `<p class="voltar"><button class="link" data-voltar="1">← Clientes</button></p><p class="vazio">Cliente não encontrado.</p>`;
}

/* ---------- eventos ---------- */
function fichaAtual() { const p = paginaAtual(); return p.nome === "cliente" ? p.id : null; }
function editarCliente(id, fn) { atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === id); if (c) fn(c, e); }); }

function ligarEventosClientes() {
  const pagina = el("pagina");
  pagina.addEventListener("click", (ev) => {
    const t = ev.target;
    const v = t.closest("[data-vista-cli]"); if (v) { V2.vistaClientes = v.dataset.vistaCli; try { localStorage.setItem("v2_vista_clientes", V2.vistaClientes); } catch (e) {} desenhar(); return; }
    if (t.closest("#btn-novo-cliente")) { const n = prompt("Nome do cliente:"); if (n && n.trim()) criarCliente(n.trim()); return; }
    const cr = t.closest("[data-criar-ficha]"); if (cr) { criarCliente(cr.dataset.criarFicha); return; }
    if (t.closest("[data-voltar]")) { irPara("clientes"); return; }
    const id = fichaAtual();
    if (id) {
      const del = t.closest("[data-pend-del]"); if (del) { editarCliente(id, (c) => { c.pendencias = (c.pendencias || []).filter((x) => x.id !== del.dataset.pendDel); }); desenhar(); return; }
      if (t.closest("[data-excluir-cliente]")) { if (confirm("Excluir este cliente? As tarefas e os pagamentos dele continuam guardados.")) { atualizarEstado((e) => { e.clientes = e.clientes.filter((x) => x.id !== id); }); irPara("clientes"); } return; }
    }
    if (document.querySelector(".ficha-grade") && t.closest("[data-id]")) return; // tarefas da ficha: tratadas pelo evento das tarefas
    const linha = t.closest("[data-cliente]"); if (linha && !t.closest("select")) irPara("cliente/" + encodeURIComponent(linha.dataset.cliente));
  });
  pagina.addEventListener("change", (ev) => {
    const t = ev.target, id = fichaAtual();
    if (t.dataset.etapaDe) { editarCliente(t.dataset.etapaDe, (c) => { c.etapaFunil = t.value; }); return; }
    if (!id) return;
    const campos = { "f-etapa": "etapaFunil", "f-contato": "contato", "f-telefone": "telefone", "f-email": "email", "f-proximo": "proximoContato" };
    if (campos[t.id]) { editarCliente(id, (c) => { c[campos[t.id]] = t.value.trim(); }); return; }
    if (t.id === "f-nome") { if (!t.value.trim()) { desenhar(); return; } editarCliente(id, (c) => { c.nome = t.value.trim(); }); return; }
    if (t.dataset.pend) { editarCliente(id, (c) => { const x = (c.pendencias || []).find((y) => y.id === t.dataset.pend); if (x) x.feito = t.checked; }); desenhar(); return; }
    if (t.dataset.pago) { atualizarEstado((e) => { const p = e.pagamentos.find((y) => y.id === t.dataset.pago); if (p) { p.pago = t.checked; p.dataPagamento = t.checked ? hojeISO() : null; } }); desenhar(); }
  });
  pagina.addEventListener("input", (ev) => { if (ev.target.id === "busca-clientes") { V2.buscaClientes = ev.target.value; desenhar(); } });
  pagina.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const t = ev.target, id = fichaAtual(), txt = (t.value || "").trim();
    if (!id || !txt) return;
    if (t.id === "nova-pend") { editarCliente(id, (c) => { (c.pendencias = c.pendencias || []).push({ id: gerarId(), texto: txt, feito: false, criadaEm: hojeISO() }); }); desenhar(); const n = el("nova-pend"); if (n) n.focus(); }
    if (t.id === "nova-tarefa-cli") { atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === id); e.demandas.push({ id: gerarId(), cliente: c.nome, clienteId: c.id, titulo: txt, data: hojeISO(), planejadaPara: hojeISO(), status: "fazer", criadaEm: hojeISO() }); }); desenhar(); const n = el("nova-tarefa-cli"); if (n) n.focus(); }
    if (t.id === "nova-nota") { editarCliente(id, (c) => { (c.notas = c.notas || []).push({ id: gerarId(), data: new Date().toISOString(), texto: txt }); }); desenhar(); const n = el("nova-nota"); if (n) n.focus(); }
  });
  // quadro por etapa: arrastar o cliente para outra coluna muda a etapa
  let arrastado = null;
  pagina.addEventListener("dragstart", (ev) => { const c = ev.target.closest("[data-cliente].cartao"); if (c) { arrastado = c.dataset.cliente; ev.dataTransfer.setData("text/plain", arrastado); } });
  pagina.addEventListener("dragover", (ev) => { if (arrastado && ev.target.closest(".coluna[data-etapa]")) ev.preventDefault(); });
  pagina.addEventListener("drop", (ev) => { const col = ev.target.closest(".coluna[data-etapa]"); if (!col || !arrastado) return; ev.preventDefault(); const id = arrastado; arrastado = null; editarCliente(id, (c) => { c.etapaFunil = col.dataset.etapa; }); desenhar(); });
}
