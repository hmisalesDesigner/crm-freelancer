/**
 * agenda-dia.js
 * Painel como agenda do dia: uma FILA com a ordem sugerida pelo site (você ajusta arrastando ou com ▲▼),
 * a meta de 8 atividades ou 8 horas, as urgências no topo e a faixa da semana.
 * Estimativas: demanda.estimativaMin (padrão por tipo) e projeto.estimativaEtapaMin (padrão 60).
 */
const EST_PADRAO_MIN = { "Suporte": 30, "Arte": 60, "Vídeo/Áudio": 120, "Revisão": 45, "Post/Story": 45, "Vaga": 45, "Identidade/Logo": 180, "Tratamento de foto": 30, "Catálogo/Impresso": 90, "Orçamento": 30 };
const SOLICITANTES = ["Comercial", "Venda Direta", "RH", "Marketing", "Prospecção"];
let AG_FILTRO = "todos";
let AG_NF_ABERTO = false; // lista "não feitas em dias anteriores" aberta?
const NOMES_DIA_CURTO = ["D", "S", "T", "Q", "Q", "S", "S"];

function metaDoDia() { const c = ESTADO.configuracoes || {}; return { ativ: c.metaAtividades || 8, min: Math.round((c.metaHoras || 8) * 60) }; }
function estimativaMin(d) { return d.estimativaMin || EST_PADRAO_MIN[d.categoria] || 60; }
function fmtMin(m) { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h${String(r).padStart(2, "0")}` : `${h} h`) : `${r} min`; }

function concluidasEm(iso) { return (ESTADO.demandas || []).filter((d) => d.status === "concluida" && d.data === iso && !d.paiId).concat(typeof pessoaisConcluidosEm === "function" ? pessoaisConcluidosEm(iso) : []); }

/** Itens abertos de hoje, já na ordem sugerida (urgências → atrasos → resto) e depois a ordem manual. */
function montarFilaDoDia() {
  const hoje = hojeISO();
  const itens = [];
  listarEntregasHoje().forEach((o) => {
    const d = o.d, dias = o.atrasada ? diasEntre(d.data, hoje) : 0;
    const rank = d.urgente ? 0 : d.status === "andamento" ? 2 : d.data === hoje && d.prioridade === "alta" ? 2.5 : o.atrasada ? 3 : 5;
    itens.push({ chave: d.id, tipo: "demanda", d, atraso: dias, min: estimativaMin(d), rank, alta: d.prioridade === "alta" || d.urgente ? 0 : 1 });
  });
  const espera = [];
  efProjetos().forEach((x) => {
    if (x.bloq) { espera.push(x); return; }
    itens.push({ chave: "etapa:" + x.pj.id, tipo: "etapa", x, atraso: x.atraso, min: x.pj.estimativaEtapaMin || 60, rank: x.atraso ? 1 : 4, alta: 0 });
  });
  if (typeof pessoaisDaFila === "function") pessoaisDaFila().forEach((p) => {
    const atr = p.prazo && p.prazo < hoje ? diasEntre(p.prazo, hoje) : 0;
    itens.push({ chave: "pes:" + p.id, tipo: "pessoal", p, atraso: atr, min: p.estimativaMin || 30, rank: atr ? 3 : p.prazo === hoje ? 2.8 : 4.6, alta: 1 });
  });
  const jaProspectou = concluidasEm(hoje).some((d) => d.solicitante === "Prospecção");
  if (!jaProspectou) itens.push({ chave: "prospeccao", tipo: "prospeccao", min: (ESTADO.configuracoes || {}).minProspeccao || 45, rank: 3.5, alta: 1, atraso: 0, reservado: true });
  itens.sort((a, b) => a.rank - b.rank || a.alta - b.alta || b.atraso - a.atraso);
  const ord = (ESTADO.configuracoes || {}).ordemDia;
  if (ord && ord.data === hoje) {
    const pos = (it) => { const i = ord.ids.indexOf(it.chave); return i < 0 ? 1e6 : i; };
    const urg = itens.filter((i) => i.rank === 0), resto = itens.filter((i) => i.rank !== 0);
    resto.sort((a, b) => pos(a) - pos(b)); // sort estável: novos itens mantêm a ordem sugerida
    return { fila: [...urg, ...resto], espera };
  }
  return { fila: itens, espera };
}

/** Números do dia (meta, feitas, fila e o que cabe na meta), usados pela faixa e pela fila. */
function resumoDoDia() {
  const hoje = hojeISO(), meta = metaDoDia();
  const feitas = concluidasEm(hoje), nFeitas = feitas.length, minFeitos = feitas.reduce((s, d) => s + estimativaMin(d), 0);
  const { fila, espera } = montarFilaDoDia();
  const restAtiv = Math.max(0, meta.ativ - nFeitas), restMin = Math.max(0, meta.min - minFeitos);
  let nDentro = 0, acum = 0;
  const dentro = fila.map((it) => { const em = it.reservado || (nDentro < restAtiv && acum < restMin); if (em) { nDentro++; acum += it.min; } return em; });
  return { hoje, meta, nFeitas, minFeitos, fila, espera, restAtiv, restMin, dentro, plano: fila.filter((_, i) => dentro[i]), acum };
}
function tituloItem(it) { return it.tipo === "demanda" ? it.d.titulo : it.tipo === "etapa" ? it.x.nome : it.tipo === "pessoal" ? it.p.titulo : "Prospectar clientes"; }
/** Cor pastel do quadradinho numerado de cada linha. */
function tomItem(it) {
  if (it.tipo === "pessoal") return "lavanda";
  if (it.tipo === "prospeccao") return "areia";
  if (it.tipo === "etapa") return "menta";
  if (it.d.urgente) return "rosa";
  return { "Arte": "lilas", "Vídeo/Áudio": "menta", "Suporte": "azul", "Revisão": "areia" }[it.d.categoria] || "neutro";
}

function chipQuem(tipo, id, quem) { return `<button class="ag-quem${quem ? "" : " vazio"}" data-ag-quem="${tipo}|${id}" title="Quem pediu">${quem ? escaparHtml(quem) : "+ quem pediu"}</button>`; }
function textoRecebida(iso) { if (!iso) return ""; const d = new Date(iso); if (isNaN(d)) return ""; return `recebida ${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]} ${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}`; }
function quemDoItem(it) { return it.tipo === "demanda" ? it.d.solicitante : it.tipo === "etapa" ? it.x.pj.solicitante : it.tipo === "pessoal" ? "Pessoal" : "Prospecção"; }

function linhaAgenda(it, n, corte) {
  if (it.tipo === "prospeccao") {
    const hoje0 = hojeISO(), funil = (ESTADO.clientes || []).filter((c) => ["Prospecção", "Contato", "Briefing", "Orçamento enviado"].includes(c.etapaFunil));
    const hoje1 = funil.filter((c) => c.proximoContato && c.proximoContato <= hoje0).length;
    const sub = hoje1 ? `${hoje1} contato${hoje1 > 1 ? "s" : ""} para fazer hoje` : funil.length ? `${funil.length} em andamento no funil` : "Buscar novos clientes";
    return `<div class="ag-linha prosp${corte ? " extra" : ""}" draggable="true" data-ag="prospeccao">
      <span class="ag-n tom-${tomItem(it)}">${n}</span>
      <div class="ag-txt" data-ir="prospeccao"><b>Prospectar clientes</b><small>${sub} ${chipQuem("x", "prosp", "Prospecção")} <span class="chip-mini">Reservado</span></small></div>
      <button class="ag-min" data-ag-min-prosp title="Tempo reservado">${fmtMin(it.min)}</button>
      <div class="ag-btns"><button data-ag-sobe="prospeccao" aria-label="Subir">▲</button><button data-ag-desce="prospeccao" aria-label="Descer">▼</button><button disabled style="visibility:hidden"></button><button class="ag-ok" data-ag-prosp-ok title="Concluí a prospecção de hoje" aria-label="Concluir">✓</button></div>
    </div>`;
  }
  const hoje = hojeISO();
  if (it.tipo === "pessoal") {
    const p = it.p;
    return `<div class="ag-linha pessoal${corte ? " extra" : ""}" draggable="true" data-ag="${it.chave}">
      <span class="ag-n tom-${tomItem(it)}">${n}</span>
      <div class="ag-txt" data-ir="pessoal"><b>${escaparHtml(p.titulo)}</b><small>${p.prazo && p.prazo > hoje ? "prazo " + formatarDataBR(p.prazo).slice(0, 5) + " " : ""}${it.atraso ? `<span class="ag-atraso">${it.atraso} dia${it.atraso > 1 ? "s" : ""} de atraso</span> ` : ""}<span class="chip-mini ag-pes">Pessoal</span> ${p.categoria ? `<span class="chip-mini">${escaparHtml(p.categoria)}</span>` : ""}</small></div>
      <button class="ag-min" data-ag-min-pes="${p.id}" title="Tempo estimado">${fmtMin(it.min)}</button>
      <div class="ag-btns"><button data-ag-sobe="${it.chave}" aria-label="Subir">▲</button><button data-ag-desce="${it.chave}" aria-label="Descer">▼</button><button data-ag-amanha-pes="${p.id}" title="Adiar para amanhã" aria-label="Adiar para amanhã">↷</button><button class="ag-ok" data-ag-ok-pes="${p.id}" title="Concluir" aria-label="Concluir">✓</button></div>
    </div>`;
  }
  if (it.tipo === "demanda") {
    const d = it.d, cli = (d.cliente || "").replace(/\s*\(.*?\)\s*/g, "").trim();
    const sub = [cli, d.campanha, d.data && d.data > hoje ? "prazo " + formatarDataBR(d.data).slice(0, 5) : "", d.prazoEntrega && d.prazoEntrega > hoje ? "entrega " + formatarDataBR(d.prazoEntrega).slice(0, 5) : "", textoRecebida(d.recebidaEm)].filter(Boolean).join(" · ");
    return `<div class="ag-linha${d.urgente ? " urgente" : ""}${corte ? " extra" : ""}" draggable="true" data-ag="${it.chave}">
      <span class="ag-n tom-${tomItem(it)}">${n}</span>
      <div class="ag-txt" data-ag-abrir="${d.id}"><b>${escaparHtml(d.titulo)}</b><small>${escaparHtml(sub)}${it.atraso ? ` <span class="ag-atraso">· ${it.atraso} dia${it.atraso > 1 ? "s" : ""} de atraso</span>` : ""}${d.categoria ? " " + seloCategoria(d.categoria) : ""}${d.recorrencia && typeof tfRotuloRec === "function" ? ` <span class="chip-mini" title="Tarefa que se repete">↻ ${escaparHtml(tfRotuloRec(d.recorrencia))}</span>` : ""} ${chipQuem("d", d.id, d.solicitante)}${d.urgente ? ` <span class="chip-mini chip-urgente">🚨 Urgente</span>` : ""}${/lan[cç]ar o v[ií]deo motivacional/i.test(d.titulo || "") ? ` <button class="ag-quem" data-ir="tvs">Checklist das TVs</button>` : ""}</small></div>
      <button class="ag-min" data-ag-min="${d.id}" title="Tempo estimado">${fmtMin(it.min)}</button>
      <div class="ag-btns"><button data-ag-sobe="${it.chave}" title="Subir" aria-label="Subir">▲</button><button data-ag-desce="${it.chave}" title="Descer" aria-label="Descer">▼</button><button data-ag-amanha="${d.id}" title="Adiar para amanhã" aria-label="Adiar para amanhã">↷</button><button class="ag-ok" data-ag-ok="${d.id}" title="Concluir" aria-label="Concluir">✓</button></div>
    </div>`;
  }
  const { pj, m, nome, idx } = it.x, etapas = etapasDe(pj);
  const sub = [pj.cliente, m.nome.replace(/ — .*/, ""), `etapa ${(m.feitas || []).length + 1}/${etapas.length}`].filter(Boolean).join(" · ");
  return `<div class="ag-linha etapa${corte ? " extra" : ""}" draggable="true" data-ag="${it.chave}">
    <span class="ag-n tom-${tomItem(it)}">${n}</span>
    <div class="ag-txt"><b>${escaparHtml(nome)}</b><small>${escaparHtml(pj.nome)} · ${escaparHtml(sub)} <span class="chip-mini">Em foco</span> ${chipQuem("p", pj.id, pj.solicitante)}${it.atraso ? ` <span class="ag-atraso">· projeto ${it.atraso} dias atrasado</span>` : ""}</small></div>
    <button class="ag-min" data-ag-min-etapa="${pj.id}" title="Tempo estimado">${fmtMin(it.min)}</button>
    <div class="ag-btns"><button data-ag-sobe="${it.chave}" aria-label="Subir">▲</button><button data-ag-desce="${it.chave}" aria-label="Descer">▼</button><button data-ag-espera="${pj.id}|${idx}" title="Aguardando alguém" aria-label="Aguardando alguém">⏳</button><button class="ag-ok" data-ag-etapa="${pj.id}|${m.id}|${idx}" title="Concluí esta etapa" aria-label="Concluir etapa">✓</button></div>
  </div>`;
}

function htmlSemanaAgenda() {
  const hoje = hojeISO(), meta = metaDoDia();
  const dt = new Date(hoje + "T12:00:00"), dow = dt.getDay(); // a semana começa no domingo
  const nomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const dias = [];
  for (let i = 0; i < 7; i++) dias.push(somarDiasISO(hoje, i - dow));
  let feitasSemana = 0;
  const html = dias.map((iso) => {
    const futuro = iso > hoje;
    const lista = futuro ? (ESTADO.demandas || []).filter((d) => !d.paiId && d.status !== "concluida" && d.data === iso).concat(typeof pessoaisPlanejadosEm === "function" ? pessoaisPlanejadosEm(iso) : []) : concluidasEm(iso);
    if (!futuro) feitasSemana += lista.length;
    const min = lista.reduce((s, d) => s + estimativaMin(d), 0);
    const ok = !futuro && lista.length >= meta.ativ, cheio = futuro && (lista.length > meta.ativ || min > meta.min);
    const d = new Date(iso + "T12:00:00");
    const tip = `${lista.length} ${futuro ? "planejada" : "feita"}${lista.length === 1 ? "" : "s"}${min ? " · " + fmtMin(min) : ""}`;
    return `<div class="ag-dia${iso === hoje ? " hoje" : ""}${ok ? " ok" : ""}${cheio ? " cheio" : ""}${futuro ? " futuro" : ""}${d.getDay() === 0 || d.getDay() === 6 ? " fim" : ""}" title="${tip}"><small>${nomes[d.getDay()]}</small><span class="ag-bola">${d.getDate()}</span><i>${lista.length || "—"}</i></div>`;
  }).join("");
  return `<div class="ag-semana">${html}</div><p class="ag-semana-nota">${feitasSemana} atividade${feitasSemana === 1 ? "" : "s"} feita${feitasSemana === 1 ? "" : "s"} nesta semana · verde = meta batida · número = ${"atividades"}</p>`;
}

function renderizarAgendaDia() {
  const alvo = document.getElementById("agenda-dia");
  if (!alvo) return;
  if (typeof rolarRecorrentesAtrasadas === "function") rolarRecorrentesAtrasadas();
  const r = resumoDoDia(), { hoje, fila, espera, restAtiv, restMin, dentro, plano, acum, nFeitas } = r;
  const falta = restAtiv > 0 && restMin > 0 ? Math.max(0, restAtiv - plano.length) : 0;
  const contagem = {}; fila.forEach((it) => { const q = quemDoItem(it) || "Sem solicitante"; contagem[q] = (contagem[q] || 0) + 1; });
  if (AG_FILTRO !== "todos" && !contagem[AG_FILTRO]) AG_FILTRO = "todos";
  const chipsFiltro = `<div class="ag-filtros"><button class="chip${AG_FILTRO === "todos" ? " ativo" : ""}" data-ag-filtro="todos">Todos ${fila.length}</button>${Object.keys(contagem).sort((a, b) => (SOLICITANTES.indexOf(a) + 99) % 99 - (SOLICITANTES.indexOf(b) + 99) % 99).map((q) => `<button class="chip${AG_FILTRO === q ? " ativo" : ""}" data-ag-filtro="${escaparHtml(q)}">${escaparHtml(q)} ${contagem[q]}</button>`).join("")}</div>`;
  let n = 0, linhas = "", cortou = false;
  fila.forEach((it, i) => {
    if (AG_FILTRO !== "todos" && (quemDoItem(it) || "Sem solicitante") !== AG_FILTRO) return;
    if (!dentro[i] && !cortou) { cortou = true; linhas += `<div class="ag-corte"><span>${restAtiv && restMin ? "Fora da meta de hoje: só se sobrar tempo" : "Meta batida 🎉 O que vier agora é extra"}</span></div>`; }
    linhas += linhaAgenda(it, ++n, !dentro[i]);
  });
  if (!fila.length) linhas = `<p class="card-sub ag-vazio">Fila vazia. ${nFeitas ? "Boa!" : "Adicione uma tarefa ou cadastre um projeto."}</p>`;

  // atalhos coloridos
  const abertas = (ESTADO.demandas || []).filter((d) => !d.paiId && d.status !== "concluida").length;
  const projAtivos = (typeof efProjetos === "function" ? efProjetos() : []).length;
  const funil = (ESTADO.clientes || []).filter((c) => ["Prospecção", "Contato", "Briefing", "Orçamento enviado"].includes(c.etapaFunil));
  const contatosHoje = funil.filter((c) => c.proximoContato && c.proximoContato <= hoje).length;
  const pesAbertas = (ESTADO.pessoal || []).filter((p) => p.status !== "concluida").length;
  const atalho = (pag, tom, icone, nome, info) => `<button class="atalho tom-${tom}" data-ir="${pag}"><span class="atalho-ic">${iconeSvg(icone)}</span><b>${nome}</b><small>${info}</small></button>`;
  const atalhos = `<div class="atalhos">
    ${atalho("tarefas", "rosa", "tarefas", "Tarefas", `${abertas} em aberto`)}
    ${atalho("projetos", "menta", "projetos", "Projetos", `${projAtivos} em andamento`)}
    ${atalho("prospeccao", "areia", "prospeccao", "Prospecção", contatosHoje ? `${contatosHoje} contato${contatosHoje > 1 ? "s" : ""} hoje` : `${funil.length} no funil`)}
    ${atalho("pessoal", "lavanda", "pessoal", "Vida pessoal", `${pesAbertas} pendente${pesAbertas === 1 ? "" : "s"}`)}
  </div>`;

  alvo.innerHTML = `${atalhos}
    <div class="ag-grade">
      <section class="ag-card ag-principal">
        <div class="ag-cab">
          <div><h2 class="ag-titulo">Fila de hoje</h2><p class="ag-plano">${plano.length ? `${plano.length} na meta · ${fmtMin(acum)}${falta ? ` · <em>faltam ${falta} para a meta</em>` : ""}` : restAtiv && restMin ? `<em>Nada planejado para a meta</em>` : "Meta do dia cumprida"}</p></div>
          <div class="ag-cab-btns"><button class="chip as-abrir" data-ag-assistente title="Responder algumas perguntas e organizar o dia">✦ Planejar o dia</button><button class="ws-pilula" data-ir="tarefas">+ Nova tarefa</button></div>
        </div>
        <form class="ef-novo ag-urg" id="ag-novo"><input id="ag-novo-txt" placeholder="Surgiu algo agora? Escreva e tecle Enter" autocomplete="off"><select id="ag-novo-quem" aria-label="Quem pediu"><option value="">Quem pediu?</option>${SOLICITANTES.filter((q) => q !== "Prospecção").map((q) => `<option>${q}</option>`).join("")}</select><button class="botao pequeno" type="submit">🚨 Urgente</button></form>
        ${chipsFiltro}
        <div class="ag-fila" id="ag-fila">${linhas}</div>
        ${htmlNaoFeitas()}
      </section>
      <aside class="ag-lado">
        <section class="ag-card"><h3 class="ag-sub">Semana</h3>${htmlSemanaAgenda()}</section>
        ${espera.length ? `<section class="ag-card"><h3 class="ag-sub">Aguardando</h3><div class="ag-espera">${espera.map((x) => `<div><span><b>${escaparHtml(x.pj.nome)}</b> · ${escaparHtml(x.nome)}<small>${escaparHtml(x.bloq.motivo || "")}${x.bloq.ate ? " (até " + formatarDataBR(x.bloq.ate).slice(0, 5) + ")" : ""}</small></span><button class="chip" data-ag-retomar="${x.pj.id}|${escaparHtml(x.nome)}">Retomar</button></div>`).join("")}</div></section>` : ""}
      </aside>
    </div>`;
  ligarAgendaDia(alvo);
}

/** Linha discreta abaixo da fila: o que ficou sem fazer em dias anteriores (fica no dia original; você decide). */
function htmlNaoFeitas() {
  const dem = typeof listarNaoFeitas === "function" ? listarNaoFeitas().map((d) => ({ tipo: "d", id: d.id, titulo: d.titulo, dia: d.data, quem: d.solicitante })) : [];
  const pes = typeof pessoaisNaoFeitos === "function" ? pessoaisNaoFeitos().map((p) => ({ tipo: "p", id: p.id, titulo: p.titulo, dia: psDiaNaoFeito(p), quem: "Pessoal" })) : [];
  const lista = dem.concat(pes).sort((a, b) => b.dia.localeCompare(a.dia));
  if (!lista.length) return "";
  const n = lista.length;
  const linhas = lista.map((x) => `<div class="ag-nf-item"><span><b>${escaparHtml(x.titulo)}</b><small>${formatarDataBR(x.dia).slice(0, 5)}${x.quem ? " · " + escaparHtml(x.quem) : ""}</small></span><span class="ag-nf-btns"><button class="chip" data-ag-nf-hoje="${x.tipo}|${x.id}" title="Colocar na fila de hoje">Fazer hoje</button><button class="ag-ok" data-ag-nf-ok="${x.tipo}|${x.id}" title="Já fiz" aria-label="Concluir">✓</button></span></div>`).join("");
  return `<div class="ag-naofeitas"><button class="ag-nf-toggle" data-ag-nf-toggle>${n} não feita${n > 1 ? "s" : ""} em dias anteriores ${AG_NF_ABERTO ? "▴" : "▾"}</button>${AG_NF_ABERTO ? `<div class="ag-nf-lista">${linhas}<button class="ag-nf-link" data-ir="tarefas">Ver tudo em Tarefas</button></div>` : ""}</div>`;
}

function agSalvarOrdem(chaves) { atualizarEstado((e) => { e.configuracoes = e.configuracoes || {}; e.configuracoes.ordemDia = { data: hojeISO(), ids: chaves }; }); renderizarAgendaDia(); }
function agChaves() { return [...document.querySelectorAll("#ag-fila [data-ag]")].map((l) => l.dataset.ag); }

function ligarAgendaDia(alvo) {
  if (!alvo.dataset.ligado) {
    alvo.dataset.ligado = "1";
    alvo.addEventListener("click", (ev) => {
      const t = ev.target, q = (s) => t.closest(s);
      let b;
      if ((b = q("[data-ir]"))) return irParaPagina(b.dataset.ir);
      if ((b = q("[data-ag-assistente]"))) { if (typeof asAbrir === "function") asAbrir(true); return; }
      if ((b = q("[data-ag-nf-toggle]"))) { AG_NF_ABERTO = !AG_NF_ABERTO; return renderizarAgendaDia(); }
      if ((b = q("[data-ag-nf-hoje]"))) {
        const [tipo, id] = b.dataset.agNfHoje.split("|"), hoje = hojeISO();
        atualizarEstado((e) => {
          if (tipo === "p") { const p = (e.pessoal || []).find((x) => x.id === id); if (p) p.diaFila = hoje; }
          else { const d = e.demandas.find((x) => x.id === id); if (d) { d.planejadaPara = d.planejadaPara || d.data; d.data = hoje; } }
        });
        return atualizarPainel();
      }
      if ((b = q("[data-ag-nf-ok]"))) {
        const [tipo, id] = b.dataset.agNfOk.split("|");
        if (tipo === "p") atualizarEstado((e) => psConcluirItem(e, id));
        else {
          const rec = (ESTADO.demandas || []).find((x) => x.id === id);
          if (rec && (rec.registraAvaliacoes || rec.recorrencia) && typeof tfConcluir === "function") tfConcluir(id);
          else atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === id); if (d) concluirDemanda(d); });
        }
        return atualizarPainel();
      }
      if ((b = q("[data-ag-filtro]"))) { AG_FILTRO = b.dataset.agFiltro; return renderizarAgendaDia(); }
      if ((b = q("[data-ag-quem]"))) {
        const [tipo, id] = b.dataset.agQuem.split("|"); if (tipo === "x") return;
        const v = prompt("Quem pediu? Digite o número:\n" + SOLICITANTES.filter((x) => x !== "Prospecção").map((x, i) => `${i + 1} = ${x}`).join("\n") + "\n(ou escreva outro nome; vazio limpa)", ""); if (v === null) return;
        const lista = SOLICITANTES.filter((x) => x !== "Prospecção"), nome = /^\d+$/.test(v.trim()) ? lista[Number(v) - 1] : v.trim();
        atualizarEstado((e) => { const alvoObj = tipo === "p" ? e.projetosVideo.find((x) => x.id === id) : e.demandas.find((x) => x.id === id); if (alvoObj) alvoObj.solicitante = nome || undefined; });
        return atualizarPainel();
      }
      if ((b = q("[data-ag-prosp-ok]"))) { atualizarEstado((e) => e.demandas.push({ id: gerarId(), cliente: "", titulo: "Prospecção do dia", data: hojeISO(), planejadaPara: hojeISO(), status: "concluida", solicitante: "Prospecção", estimativaMin: (e.configuracoes || {}).minProspeccao || 45 })); return atualizarPainel(); }
      if ((b = q("[data-ag-min-prosp]"))) { const v = prompt("Quantos minutos por dia para prospectar?", String((ESTADO.configuracoes || {}).minProspeccao || 45)); if (v === null || !(Number(v) > 0)) return; atualizarEstado((e) => { e.configuracoes.minProspeccao = Math.round(Number(v)); }); return atualizarPainel(); }
      if ((b = q("[data-ag-ok-pes]"))) { atualizarEstado((e) => psConcluirItem(e, b.dataset.agOkPes)); return atualizarPainel(); }
      if ((b = q("[data-ag-amanha-pes]"))) { atualizarEstado((e) => { const p = (e.pessoal || []).find((x) => x.id === b.dataset.agAmanhaPes); if (p) p.diaFila = somarDiasISO(hojeISO(), 1); }); return atualizarPainel(); }
      if ((b = q("[data-ag-min-pes]"))) { const p = (ESTADO.pessoal || []).find((x) => x.id === b.dataset.agMinPes), v = prompt("Quantos minutos para esta atividade?", String(p.estimativaMin || 30)); if (v === null || !(Number(v) > 0)) return; atualizarEstado((e) => { e.pessoal.find((x) => x.id === p.id).estimativaMin = Math.round(Number(v)); }); return atualizarPainel(); }
      if ((b = q("[data-ag-ok]"))) {
        const rec = (ESTADO.demandas || []).find((x) => x.id === b.dataset.agOk);
        if (rec && (rec.registraAvaliacoes || rec.recorrencia) && typeof tfConcluir === "function") tfConcluir(rec.id);
        else atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === b.dataset.agOk); if (d) concluirDemanda(d); });
        return atualizarPainel();
      }
      if ((b = q("[data-ag-amanha]"))) { atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === b.dataset.agAmanha); if (d) { d.planejadaPara = d.planejadaPara || d.data; d.data = somarDiasISO(hojeISO(), 1); } }); return atualizarPainel(); }
      if ((b = q("[data-ag-etapa]"))) { const [pj, m, i] = b.dataset.agEtapa.split("|"); concluirEtapaModulo(pj, m, Number(i)); return atualizarPainel(); }
      if ((b = q("[data-ag-espera]"))) {
        const [pjId, i] = b.dataset.agEspera.split("|"), pj = ESTADO.projetosVideo.find((p) => p.id === pjId), nome = etapasDe(pj)[Number(i)];
        const motivo = prompt(`Aguardando quem ou o quê para "${nome}"?`, ""); if (motivo === null) return;
        const ate = prompt("Até que dia? (AAAA-MM-DD, ou deixe vazio)", ""); if (ate === null) return;
        atualizarEstado((e) => { const p = e.projetosVideo.find((y) => y.id === pjId); (p.bloqueios = p.bloqueios || []).push({ etapa: nome, motivo: motivo.trim(), ate: /^\d{4}-\d{2}-\d{2}$/.test(ate.trim()) ? ate.trim() : undefined }); });
        return atualizarPainel();
      }
      if ((b = q("[data-ag-retomar]"))) { const [pjId, nome] = b.dataset.agRetomar.split("|"); atualizarEstado((e) => { const p = e.projetosVideo.find((y) => y.id === pjId); p.bloqueios = (p.bloqueios || []).filter((x) => x.etapa !== nome); }); return atualizarPainel(); }
      if ((b = q("[data-ag-min]"))) {
        const d = (ESTADO.demandas || []).find((x) => x.id === b.dataset.agMin), v = prompt("Quantos minutos para esta atividade?", String(estimativaMin(d))); if (v === null || !(Number(v) > 0)) return;
        atualizarEstado((e) => { e.demandas.find((x) => x.id === b.dataset.agMin).estimativaMin = Math.round(Number(v)); }); return atualizarPainel();
      }
      if ((b = q("[data-ag-min-etapa]"))) {
        const pj = ESTADO.projetosVideo.find((x) => x.id === b.dataset.agMinEtapa), v = prompt("Quantos minutos por etapa neste projeto?", String(pj.estimativaEtapaMin || 60)); if (v === null || !(Number(v) > 0)) return;
        atualizarEstado((e) => { e.projetosVideo.find((x) => x.id === pj.id).estimativaEtapaMin = Math.round(Number(v)); }); return atualizarPainel();
      }
      if ((b = q("[data-ag-sobe],[data-ag-desce]"))) {
        const ch = agChaves(), k = b.dataset.agSobe || b.dataset.agDesce, i = ch.indexOf(k), j = b.dataset.agSobe ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= ch.length) return;
        [ch[i], ch[j]] = [ch[j], ch[i]]; return agSalvarOrdem(ch);
      }
      if ((b = q("[data-ag-abrir]")) && typeof tfAbrirEdicao === "function") {
        tfAbrirEdicao(b.dataset.agAbrir);
        const espera = setInterval(() => { if (!document.getElementById("tf-modal")) { clearInterval(espera); atualizarPainel(); } }, 400);
      }
    });
    alvo.addEventListener("submit", (ev) => {
      if (ev.target.id !== "ag-novo") return;
      ev.preventDefault();
      const txt = alvo.querySelector("#ag-novo-txt").value.trim(); if (!txt) return;
      const fixo = (ESTADO.clientes || []).find((c) => c.id === (ESTADO.configuracoes || {}).clienteFixoId);
      atualizarEstado((e) => e.demandas.push({ id: gerarId(), cliente: fixo ? fixo.nome : "", clienteId: fixo ? fixo.id : undefined, titulo: txt, data: hojeISO(), planejadaPara: hojeISO(), status: "fazer", prioridade: "alta", urgente: true, categoria: "Suporte", criadaEm: hojeISO(), solicitante: alvo.querySelector("#ag-novo-quem").value || undefined }));
      atualizarPainel();
    });
    let arrastando = null;
    alvo.addEventListener("dragstart", (ev) => { const l = ev.target.closest && ev.target.closest("[data-ag]"); if (!l) return; arrastando = l.dataset.ag; l.classList.add("arrastando"); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", arrastando); });
    alvo.addEventListener("dragend", () => { arrastando = null; alvo.querySelectorAll(".arrastando,.alvo").forEach((x) => x.classList.remove("arrastando", "alvo")); });
    alvo.addEventListener("dragover", (ev) => { const l = ev.target.closest && ev.target.closest("[data-ag]"); if (!l || !arrastando) return; ev.preventDefault(); alvo.querySelectorAll(".alvo").forEach((x) => x.classList.remove("alvo")); l.classList.add("alvo"); });
    alvo.addEventListener("drop", (ev) => {
      const l = ev.target.closest && ev.target.closest("[data-ag]"); if (!l || !arrastando) return; ev.preventDefault();
      const ch = agChaves().filter((k) => k !== arrastando), i = ch.indexOf(l.dataset.ag);
      ch.splice(i < 0 ? ch.length : i, 0, arrastando); agSalvarOrdem(ch);
    });
  }
}
