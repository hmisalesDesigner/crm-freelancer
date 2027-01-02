/**
 * assistente.js
 * Assistente do dia: ao abrir o site (você está trabalhando), faz perguntas em pop-up e organiza a Fila de hoje.
 * Funciona por regras (prazos, atrasos, prioridades, tarefas em andamento e a meta do dia), sem IA externa.
 *  - Primeira abertura do dia: etapa de projeto atrasada → não feitas de dias anteriores → "o que você pretende fazer hoje?"
 *    → prioridade, prazo e tempo de cada uma → ordem sugerida e explicação → salva na fila.
 *  - Aberturas seguintes no mesmo dia: só avisa de etapa atrasada que ainda não foi aceita ou dispensada hoje.
 * Estado em configuracoes.assistente = { dia, planejou, etapasVistas: [ids] }.
 */
const AS_TEMPOS = [[15, "15 min"], [30, "30 min"], [60, "1 h"], [120, "2 h"], [240, "Meio dia"]];
let AS = null; // conversa aberta

function asCfg() { const c = (ESTADO.configuracoes || {}).assistente || {}; return c.dia === hojeISO() ? c : { dia: hojeISO(), planejou: false, etapasVistas: [] }; }
function asSalvarCfg(mut) { atualizarEstado((e) => { e.configuracoes = e.configuracoes || {}; const c = e.configuracoes.assistente && e.configuracoes.assistente.dia === hojeISO() ? e.configuracoes.assistente : { dia: hojeISO(), planejou: false, etapasVistas: [] }; mut(c); e.configuracoes.assistente = c; }); }
function asPrimeiroNome() { const n = ((ESTADO.configuracoes || {}).nomeProfissional || "").trim().split(/\s+/)[0]; return n || ""; }
function asNorm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }

/** Etapa de projeto mais atrasada que ainda não está em espera e não foi vista hoje. */
function asEtapaAtrasada(vistas) {
  if (typeof efProjetos !== "function") return null;
  return efProjetos().filter((x) => x.atraso > 0 && !x.bloq && !(vistas || []).includes(x.pj.id)).sort((a, b) => b.atraso - a.atraso)[0] || null;
}

/** Monta os passos da conversa. forcar = aberto pelo botão (sempre inclui o planejamento). */
function asPassos(forcar) {
  const cfg = asCfg(), passos = [];
  const etapa = asEtapaAtrasada(cfg.etapasVistas);
  if (etapa) passos.push({ tipo: "etapa", x: etapa });
  if (forcar || !cfg.planejou) {
    const nf = (typeof listarNaoFeitas === "function" ? listarNaoFeitas() : []).slice(0, 8);
    if (nf.length) passos.push({ tipo: "naofeitas", lista: nf });
    passos.push({ tipo: "lista" }, { tipo: "detalhes" }, { tipo: "resultado" });
  }
  return passos;
}

function asAbrir(forcar) {
  if (document.getElementById("as-modal")) return;
  const passos = asPassos(forcar);
  if (!passos.length) return;
  AS = { passos, i: 0, etapaAceita: null, trazer: [], itens: [], forcar };
  const sobre = document.createElement("div");
  sobre.className = "modal-sobreposicao"; sobre.id = "as-modal";
  sobre.innerHTML = `<div class="modal-caixa as-caixa" role="dialog" aria-modal="true" aria-labelledby="as-titulo"></div>`;
  document.body.appendChild(sobre);
  sobre.addEventListener("click", asClique);
  sobre.addEventListener("keydown", (ev) => { if (ev.key === "Escape") asFechar(true); });
  asDesenhar();
}

function asFechar(dispensou) {
  const m = document.getElementById("as-modal"); if (m) m.remove();
  if (AS && dispensou) asSalvarCfg((c) => { AS.passos.forEach((p) => { if (p.tipo === "etapa" && !c.etapasVistas.includes(p.x.pj.id)) c.etapasVistas.push(p.x.pj.id); if (p.tipo === "lista") c.planejou = true; }); });
  AS = null;
}

function asTotalPassos() { return AS.passos.length; }
function asCab(titulo, sub) {
  const n = asTotalPassos(), pontos = n > 1 ? `<div class="as-pontos" aria-hidden="true">${AS.passos.map((_, k) => `<i class="${k === AS.i ? "on" : k < AS.i ? "ok" : ""}"></i>`).join("")}</div>` : "";
  return `${pontos}<div class="as-avatar" aria-hidden="true">✦</div><h3 id="as-titulo">${titulo}</h3>${sub ? `<p class="modal-sub">${sub}</p>` : ""}`;
}

function asDesenhar() {
  const caixa = document.querySelector("#as-modal .as-caixa"); if (!caixa || !AS) return;
  const p = AS.passos[AS.i], nome = asPrimeiroNome(), voc = nome ? `${escaparHtml(nome)}, ` : "";
  let html = "";
  if (p.tipo === "etapa") {
    const { pj, nome: etapa, atraso } = p.x;
    html = asCab(`${voc}tem uma etapa atrasada`, `A etapa <b>${escaparHtml(etapa)}</b> do projeto <b>${escaparHtml(pj.nome)}</b>${pj.cliente ? ` (${escaparHtml(pj.cliente)})` : ""} está <b>${atraso} dia${atraso > 1 ? "s" : ""}</b> além do prazo. Isso pode gerar desconforto com o contratante. Que tal finalizar essa etapa primeiro?`) +
      `<div class="as-botoes"><button class="botao" data-as="etapa-sim">Sim, colocar em 1º hoje</button><button class="botao secundario" data-as="etapa-nao">Agora não</button></div>`;
  } else if (p.tipo === "naofeitas") {
    html = asCab("Ficaram algumas sem fazer", "Marque o que você quer trazer para hoje. O resto continua no dia original.") +
      `<div class="as-lista">${p.lista.map((d) => `<label class="as-check"><input type="checkbox" value="${d.id}"${AS.trazer.includes(d.id) ? " checked" : ""}><span><b>${escaparHtml(d.titulo)}</b><small>${formatarDataBR(d.data).slice(0, 5)}${d.solicitante ? " · " + escaparHtml(d.solicitante) : ""}</small></span></label>`).join("")}</div>` +
      `<div class="as-botoes"><button class="botao" data-as="nf-ok">Continuar</button></div>`;
  } else if (p.tipo === "lista") {
    const v = (k) => escaparHtml((AS.itens[k] || {}).titulo || "");
    html = asCab(`${voc}o que você pretende fazer hoje?`, "Liste até 5 atividades profissionais que você está lembrando. Pode deixar campos vazios.") +
      `<form class="as-form" data-as-form="lista">${[0, 1, 2, 3, 4].map((k) => `<label class="as-campo"><span>${k + 1}</span><input name="t${k}" value="${v(k)}" placeholder="${["Ex.: Arte do post de promoção", "Ex.: Editar vídeo do cliente", "", "", ""][k]}" autocomplete="off" aria-label="Atividade ${k + 1}"></label>`).join("")}
        <div class="as-botoes"><button class="botao" type="submit">Continuar</button><button class="botao secundario" type="button" data-as="pular-lista">Hoje não</button></div></form>`;
  } else if (p.tipo === "detalhes") {
    const opQuem = (sel) => `<option value="">Quem pediu?</option>${SOLICITANTES.filter((q) => q !== "Prospecção").map((q) => `<option${q === sel ? " selected" : ""}>${q}</option>`).join("")}`;
    const nIt = AS.itens.length;
    html = asCab("Vou organizar essas atividades", `Estas são as ${nIt > 1 ? `${nIt} atividades` : "atividade"} que você escreveu. Para cada uma, marque a prioridade, a data de entrega e quanto tempo leva. Se quiser, corrija o nome.`) +
      `<form class="as-form" data-as-form="detalhes"><div class="as-det">${AS.itens.map((it, k) => `<fieldset class="as-item"><legend class="as-sr">Atividade ${k + 1}: ${escaparHtml(it.titulo)}</legend>
        <div class="as-item-cab"><span class="as-num" aria-hidden="true">${k + 1}</span><input class="as-titulo" name="n${k}" value="${escaparHtml(it.titulo)}" aria-label="Nome da atividade ${k + 1}" title="Clique para corrigir o nome">${it.existente ? `<small class="chip-mini">já estava nas tarefas</small>` : ""}</div>
        <div class="as-prio" role="radiogroup" aria-label="Prioridade"><span class="as-rot" aria-hidden="true">Prioridade</span>${[["alta", "Alta"], ["media", "Média"], ["baixa", "Baixa"]].map(([val, r]) => `<label class="as-pill p-${val}"><input type="radio" name="p${k}" value="${val}"${it.prioridade === val ? " checked" : ""}><span>${r}</span></label>`).join("")}</div>
        <label class="as-mini">Entrega<input type="date" name="d${k}" value="${it.prazo || hojeISO()}" min="${hojeISO()}"></label>
        <label class="as-mini">Tempo<select name="m${k}">${AS_TEMPOS.map(([m, r]) => `<option value="${m}"${it.min === m ? " selected" : ""}>${r}</option>`).join("")}</select></label>
        <label class="as-mini">Quem<select name="q${k}">${opQuem(it.solicitante)}</select></label>
      </fieldset>`).join("")}</div>
      <div class="as-botoes"><button class="botao" type="submit">Ver a ordem sugerida</button><button class="botao secundario" type="button" data-as="voltar">Voltar</button></div></form>`;
  } else if (p.tipo === "resultado") {
    const a = asAnalisar();
    html = asCab("Minha sugestão para hoje", a.frase) +
      `<ol class="as-ordem">${a.ordem.map((o) => `<li class="${o.fora ? "fora" : ""}"><b>${escaparHtml(o.titulo)}</b><small>${o.motivos.map(escaparHtml).join(" · ")}</small><span>${fmtMin(o.min)}</span></li>`).join("")}</ol>
      ${a.aviso ? `<p class="as-aviso">${a.aviso}</p>` : ""}
      <div class="as-botoes"><button class="botao" data-as="salvar">Organizar minha fila</button><button class="botao secundario" data-as="voltar">Ajustar</button></div>`;
  }
  caixa.innerHTML = `<button class="as-fechar" data-as="fechar" aria-label="Fechar">✕</button>${html}`;
  const foco = caixa.querySelector("input:not([type=radio]):not([type=checkbox]), .botao");
  if (foco) foco.focus();
  if (!caixa.dataset.ligado) { caixa.dataset.ligado = "1"; caixa.addEventListener("submit", asEnviar); }
}

function asAvancar() { if (!AS) return; AS.i++; if (AS.i >= AS.passos.length) { asFechar(false); return; } asDesenhar(); }

function asClique(ev) {
  if (ev.target.id === "as-modal") return asFechar(true);
  const b = ev.target.closest("[data-as]"); if (!b || !AS) return;
  const acao = b.dataset.as, p = AS.passos[AS.i];
  if (acao === "fechar") return asFechar(true);
  if (acao === "etapa-sim") {
    AS.etapaAceita = p.x;
    asSalvarCfg((c) => { if (!c.etapasVistas.includes(p.x.pj.id)) c.etapasVistas.push(p.x.pj.id); });
    asPorPrimeiro(["etapa:" + p.x.pj.id]);
    return asAvancar();
  }
  if (acao === "etapa-nao") { asSalvarCfg((c) => { if (!c.etapasVistas.includes(p.x.pj.id)) c.etapasVistas.push(p.x.pj.id); }); return asAvancar(); }
  if (acao === "nf-ok") {
    AS.trazer = [...document.querySelectorAll("#as-modal .as-check input:checked")].map((x) => x.value);
    if (AS.trazer.length) atualizarEstado((e) => AS.trazer.forEach((id) => { const d = e.demandas.find((x) => x.id === id); if (d) { d.planejadaPara = d.planejadaPara || d.data; d.data = hojeISO(); } }));
    return asAvancar();
  }
  if (acao === "pular-lista") { asSalvarCfg((c) => { c.planejou = true; }); asFechar(false); asAtualizarTela(); return; }
  if (acao === "voltar") { AS.i = Math.max(0, AS.i - 1); return asDesenhar(); }
  if (acao === "salvar") return asSalvar();
}

function asEnviar(ev) {
  ev.preventDefault();
  const f = ev.target, tipo = f.dataset.asForm;
  if (tipo === "lista") {
    const abertas = (ESTADO.demandas || []).filter((d) => !d.paiId && d.status !== "concluida");
    const titulos = [0, 1, 2, 3, 4].map((k) => f.elements["t" + k].value.trim()).filter(Boolean);
    if (!titulos.length) { f.elements.t0.focus(); return; }
    AS.itens = titulos.map((t) => {
      const antigo = AS.itens.find((x) => x.titulo === t);
      if (antigo) return antigo;
      const n = asNorm(t), ex = abertas.find((d) => { const m = asNorm(d.titulo); return m === n || (n.length > 5 && (m.includes(n) || n.includes(m))); });
      return ex ? { titulo: ex.titulo, existente: ex.id, prioridade: ex.prioridade || "media", prazo: ex.data && ex.data > hojeISO() ? ex.data : hojeISO(), min: estimativaMin(ex), solicitante: ex.solicitante || "" }
        : { titulo: t, prioridade: "media", prazo: hojeISO(), min: 60, solicitante: "" };
    });
    return asAvancar();
  }
  if (tipo === "detalhes") {
    AS.itens.forEach((it, k) => {
      const nome = (f.elements["n" + k].value || "").trim(); if (nome) it.titulo = nome;
      const r = f.querySelector(`input[name=p${k}]:checked`); if (r) it.prioridade = r.value;
      it.prazo = f.elements["d" + k].value || hojeISO(); if (it.prazo < hojeISO()) it.prazo = hojeISO();
      it.min = Number(f.elements["m" + k].value) || 60;
      it.solicitante = f.elements["q" + k].value;
    });
    return asAvancar();
  }
}

/** Ordem sugerida: etapa atrasada aceita → o que já está em andamento → novas por prazo e prioridade. */
function asAnalisar() {
  const hoje = hojeISO(), meta = metaDoDia();
  const feitos = concluidasEm(hoje).reduce((s, d) => s + estimativaMin(d), 0);
  const livre = Math.max(0, meta.min - feitos);
  const pesoP = { alta: 0, media: 1, baixa: 2 };
  const ordem = [];
  if (AS.etapaAceita) ordem.push({ chave: "etapa:" + AS.etapaAceita.pj.id, titulo: `${AS.etapaAceita.nome} (${AS.etapaAceita.pj.nome})`, min: AS.etapaAceita.pj.estimativaEtapaMin || 60, motivos: [`projeto ${AS.etapaAceita.atraso} dia${AS.etapaAceita.atraso > 1 ? "s" : ""} atrasado`] });
  const andamento = (typeof listarEntregasHoje === "function" ? listarEntregasHoje() : []).map((o) => o.d).filter((d) => d.status === "andamento" && !AS.itens.some((i) => i.existente === d.id));
  andamento.forEach((d) => ordem.push({ chave: d.id, titulo: d.titulo, min: estimativaMin(d), motivos: ["já em andamento"] }));
  AS.trazer.map((id) => (ESTADO.demandas || []).find((x) => x.id === id)).filter((d) => d && !AS.itens.some((i) => i.existente === d.id))
    .forEach((d) => ordem.push({ chave: d.id, titulo: d.titulo, min: estimativaMin(d), motivos: [`ficou de ${formatarDataBR(d.planejadaPara || d.data).slice(0, 5)}`], trazida: true }));
  const novos = AS.itens.map((it) => {
    const dias = Math.max(0, diasEntre(hoje, it.prazo));
    const motivos = [dias === 0 ? "entrega hoje" : dias === 1 ? "entrega amanhã" : `entrega em ${dias} dias`];
    if (it.prioridade === "alta") motivos.push("prioridade alta"); else if (it.prioridade === "baixa") motivos.push("prioridade baixa");
    return { it, dias, score: Math.min(dias, 6) * 1.5 + pesoP[it.prioridade || "media"], titulo: it.titulo, min: it.min, motivos };
  }).sort((a, b) => a.score - b.score || a.min - b.min);
  novos.forEach((n) => ordem.push(n));
  let acum = 0; ordem.forEach((o) => { acum += o.min; o.fora = acum > livre; });
  const total = ordem.reduce((s, o) => s + o.min, 0);

  const primeiros = ordem.filter((o) => !o.it && !o.trazida);
  const nNovos = novos.length;
  let frase;
  if (primeiros.length) {
    const nomes = primeiros.map((o) => `<b>${escaparHtml(o.titulo)}</b>`);
    frase = `Acredito que é melhor você ${AS.etapaAceita ? "começar por" : "terminar"} ${nomes.length > 1 ? nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1] : nomes[0]} e depois ir para ${nNovos === 1 ? "a atividade nova" : `essas ${nNovos}`}, nesta ordem:`;
  } else frase = nNovos > 1 ? `Organizei as ${nNovos} pelo prazo de entrega e pela prioridade. Sugiro esta ordem:` : "Essa é a sua atividade de hoje:";

  let aviso = "";
  if (total > livre) {
    const adiavel = [...novos].reverse().find((n) => n.dias > 0);
    aviso = `Passa da meta de hoje em <b>${fmtMin(total - livre)}</b>.${adiavel ? ` Se apertar, deixe <b>${escaparHtml(adiavel.titulo)}</b> (${adiavel.motivos[0]}) para amanhã.` : " Tudo entrega hoje: se der, peça mais prazo para a de menor prioridade."}`;
  } else if (livre - total >= 60) aviso = `Ainda sobram cerca de <b>${fmtMin(livre - total)}</b> na meta: dá para prospectar ou adiantar algo.`;
  return { ordem, frase, aviso, novos };
}

/** Coloca chaves no começo da ordem manual do dia (mantendo o resto da fila como estava). */
function asPorPrimeiro(chaves) {
  const atual = typeof montarFilaDoDia === "function" ? montarFilaDoDia().fila.map((i) => i.chave) : [];
  const resto = atual.filter((k) => !chaves.includes(k));
  atualizarEstado((e) => { e.configuracoes = e.configuracoes || {}; e.configuracoes.ordemDia = { data: hojeISO(), ids: [...chaves, ...resto] }; });
}

function asSalvar() {
  const a = asAnalisar(), hoje = hojeISO();
  const fixo = (ESTADO.clientes || []).find((c) => c.id === (ESTADO.configuracoes || {}).clienteFixoId);
  const chaves = a.ordem.filter((o) => !o.it).map((o) => o.chave);
  atualizarEstado((e) => {
    a.novos.forEach((n) => {
      const it = n.it;
      if (it.existente) {
        const d = e.demandas.find((x) => x.id === it.existente); if (!d) return;
        d.planejadaPara = d.planejadaPara || d.data; d.data = hoje; d.titulo = it.titulo; d.prioridade = it.prioridade; d.estimativaMin = it.min; d.prazoEntrega = it.prazo; if (it.solicitante) d.solicitante = it.solicitante;
        chaves.push(d.id);
      } else {
        const id = gerarId();
        e.demandas.push({ id, cliente: fixo ? fixo.nome : "", clienteId: fixo ? fixo.id : undefined, titulo: it.titulo, data: hoje, planejadaPara: hoje, prazoEntrega: it.prazo, status: "fazer", prioridade: it.prioridade, estimativaMin: it.min, criadaEm: hoje, solicitante: it.solicitante || undefined });
        chaves.push(id);
      }
    });
  });
  asPorPrimeiro(chaves);
  asSalvarCfg((c) => { c.planejou = true; });
  asFechar(false);
  asAtualizarTela();
}

function asAtualizarTela() {
  const pg = document.querySelector(".pagina.ativa");
  if (pg && pg.id === "pagina-painel" && typeof atualizarPainel === "function") atualizarPainel();
  else if (pg && pg.id === "pagina-tarefas" && typeof renderizarPaginaTarefas === "function") renderizarPaginaTarefas();
}

/** Abre sozinho logo depois que o site carrega (espera o login e a sincronização do Drive). */
(function asAutoIniciar() {
  let tentativas = 0;
  const t = setInterval(() => {
    tentativas++;
    const app = document.querySelector(".app");
    if (tentativas > 240) return clearInterval(t);
    if (!app || app.style.display === "none" || typeof ESTADO === "undefined") return;
    clearInterval(t);
    setTimeout(() => { try { asAbrir(false); } catch (e) { console.warn("Assistente:", e); } }, 2500);
  }, 500);
})();
