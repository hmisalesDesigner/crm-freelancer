/**
 * rotinas.js
 * 1) Rotina diária "Responder avaliações Google Meu Negócio": ao concluir, pergunta quantas positivas/negativas foram
 *    respondidas, registra em ESTADO.avaliacoesGoogle e cria as atividades concluídas no texto da planilha.
 * 2) Bloco protegido de prospecção diária: faixa fixa no Painel e em Tarefas > Hoje com a meta de contatos do dia.
 */
const PROSPECCAO_PADRAO = { ativa: true, minutos: 45, metaContatos: 5, horario: "08:30" };

/* ---------- avaliações do Google ---------- */
function rotinaPerguntarAvaliacoes(id) {
  const d = (ESTADO.demandas || []).find((x) => x.id === id); if (!d) return;
  const loja = d.avaliacoesLoja || d.cliente || "", dm = formatarDataBR(hojeISO()).slice(0, 5);
  const sobre = document.createElement("div");
  sobre.className = "modal-sobreposicao"; sobre.id = "rotina-modal";
  sobre.innerHTML = `<div class="modal-caixa tf-modal" role="dialog" aria-label="Avaliações de hoje">
    <h3>⭐ Avaliações de hoje (${dm}) — ${escaparHtml(loja)}</h3>
    <p class="modal-sub">Quantas você respondeu? Isso entra no diário e no relatório de avaliações.</p>
    <div class="tf-m-grade">
      <label>Respostas positivas<input type="number" min="0" id="rot-pos" value="0"></label>
      <label>Respostas negativas<input type="number" min="0" id="rot-neg" value="0"></label>
    </div>
    <div class="tf-m-rodape"><span></span><button class="botao secundario" id="rot-cancelar">Cancelar</button><button class="botao" id="rot-ok">Registrar e concluir</button></div>
  </div>`;
  document.body.appendChild(sobre);
  const fechar = () => sobre.remove();
  const pos = sobre.querySelector("#rot-pos"); pos.focus(); pos.select();
  sobre.addEventListener("click", (ev) => { if (ev.target === sobre) fechar(); });
  sobre.querySelector("#rot-cancelar").addEventListener("click", fechar);
  sobre.querySelector("#rot-ok").addEventListener("click", () => {
    const n = (s) => Math.max(parseInt(sobre.querySelector(s).value, 10) || 0, 0);
    fechar(); rotinaRegistrarAvaliacoes(id, n("#rot-pos"), n("#rot-neg"));
  });
  sobre.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); if (ev.key === "Enter") sobre.querySelector("#rot-ok").click(); });
}

function rotinaRegistrarAvaliacoes(id, pos, neg) {
  const hoje = hojeISO(), dm = formatarDataBR(hoje).slice(0, 5);
  atualizarEstado((e) => {
    const d = e.demandas.find((x) => x.id === id); if (!d) return;
    const loja = d.avaliacoesLoja || d.cliente || "", cliente = d.cliente || nomeClienteFixo();
    const atividade = (titulo) => e.demandas.push({ id: gerarId(), cliente, clienteId: d.clienteId, titulo, data: hoje, planejadaPara: d.data || hoje, status: "concluida", categoria: "Suporte" });
    if (pos > 0) {
      e.avaliacoesGoogle.push({ id: gerarId(), data: hoje, tipo: "positiva", quantidade: pos, cliente });
      atividade(`Respondendo avaliações Google Meu Negócio - ${loja}: contagem de ${dm}, ${pos} ${pos === 1 ? "resposta positiva concluída" : "respostas positivas concluídas"}`);
    }
    if (neg > 0) {
      e.avaliacoesGoogle.push({ id: gerarId(), data: hoje, tipo: "negativa", quantidade: neg, cliente });
      atividade(`Respondendo avaliações Google Meu Negócio - ${loja}: contagem de ${dm}, ${neg} ${neg === 1 ? "resposta negativa respondida" : "respostas negativas respondidas"}`);
    }
    if (!pos && !neg) atividade(`Verificação de avaliações no Google Meu Negócio - ${loja}: nenhuma avaliação pendente de resposta em ${dm}`);
    if (d.recorrencia && typeof tfProximaData === "function") { d.data = tfProximaData(d); d.planejadaPara = d.data; d.status = "fazer"; } else concluirDemanda(d);
  });
  rotinaAtualizarTudo();
  if (typeof diarioAviso === "function") diarioAviso("Avaliações registradas. Veja em Diário.");
}

function rotinaAtualizarTudo() {
  if (typeof atualizarPainel === "function") atualizarPainel();
  if (typeof tfRender === "function") tfRender();
  if (typeof diarioRender === "function") diarioRender();
}

/* ---------- bloco protegido de prospecção ---------- */
function configProspeccao() { return { ...PROSPECCAO_PADRAO, ...((ESTADO.configuracoes || {}).prospeccaoDiaria || {}) }; }
function contatosProspeccaoHoje() {
  const hoje = hojeISO(), crm = (ESTADO.leads || []).filter((l) => l.ultimoContato === hoje).length;
  const dia = (ESTADO.prospeccaoDias || {})[hoje] || {};
  return { crm, manual: dia.manual || 0, feito: !!dia.feito, total: crm + (dia.manual || 0) };
}

function htmlBlocoProspeccao() {
  const cfg = configProspeccao();
  if (!cfg.ativa || !cfg.metaContatos) return `<div class="pd-bloco desligado"><small>🔎 Bloco de prospecção desligado.</small> <button class="botao secundario pequeno" data-pd="ligar">Ligar</button></div>`;
  const c = contatosProspeccaoHoje(), meta = Number(cfg.metaContatos), pct = Math.min(100, Math.round((c.total / meta) * 100));
  const batida = c.total >= meta, concluido = c.feito || batida;
  const alerta = !concluido && c.total === 0 && new Date().getHours() >= 12;
  const msg = concluido ? `✅ Prospecção de hoje em dia: ${c.total} contato${c.total === 1 ? "" : "s"} (meta ${meta}).`
    : alerta ? `⚠️ Já passou do meio-dia e ainda não houve contato hoje. Separe ${cfg.minutos} minutos agora, sem sair da fila de leads.`
    : `Reserve ${cfg.minutos} min às ${escaparHtml(cfg.horario)} só para prospectar. Esse horário não entra em nenhuma outra tarefa.`;
  return `<div class="pd-bloco${concluido ? " ok" : alerta ? " alerta" : ""}" id="pd-bloco">
    <div class="pd-topo"><b>🔎 Bloco de prospecção · ${escaparHtml(cfg.horario)} · ${cfg.minutos} min</b><span>${c.total}/${meta} contatos hoje${c.manual ? ` <small>(${c.manual} fora do CRM)</small>` : ""}</span></div>
    <div class="barra-progresso"><div class="barra-progresso-interna" style="width:${pct}%"></div></div>
    <p>${msg}</p>
    <div class="pd-botoes">
      <button class="botao pequeno" data-pd="abrir">Abrir Prospecção</button>
      <button class="botao secundario pequeno" data-pd="mais" title="Contato feito fora do CRM (ligação, indicação…)">+1 contato fora do CRM</button>
      ${c.manual ? `<button class="botao secundario pequeno" data-pd="menos" title="Tirar 1 contato fora do CRM" aria-label="Tirar 1">−1</button>` : ""}
      <button class="botao secundario pequeno" data-pd="feito">${c.feito ? "↩ Reabrir bloco" : "✔ Bloco feito"}</button>
      <button class="botao secundario pequeno" data-pd="config" title="Ajustar horário, duração e meta" aria-label="Ajustar">⚙</button>
    </div></div>`;
}

function renderizarBlocoProspeccao() {
  const alvo = document.getElementById("bloco-prospeccao"); if (!alvo) return;
  alvo.innerHTML = (typeof HOJE_CLIENTE_ID !== "undefined" && HOJE_CLIENTE_ID) ? "" : htmlBlocoProspeccao();
}

function rotinaAcaoProspeccao(acao) {
  const hoje = hojeISO();
  const dia = (e) => { e.prospeccaoDias = e.prospeccaoDias || {}; return (e.prospeccaoDias[hoje] = e.prospeccaoDias[hoje] || { manual: 0, feito: false }); };
  if (acao === "abrir") { irParaPagina("prospeccao"); return; }
  if (acao === "mais") atualizarEstado((e) => { const d = dia(e); d.manual = (d.manual || 0) + 1; });
  else if (acao === "menos") atualizarEstado((e) => { const d = dia(e); d.manual = Math.max(0, (d.manual || 0) - 1); });
  else if (acao === "ligar") atualizarEstado((e) => { e.configuracoes.prospeccaoDiaria = { ...PROSPECCAO_PADRAO, ...(e.configuracoes.prospeccaoDiaria || {}), ativa: true, metaContatos: configProspeccao().metaContatos || PROSPECCAO_PADRAO.metaContatos }; });
  else if (acao === "feito") atualizarEstado((e) => { const d = dia(e); d.feito = !d.feito; });
  else if (acao === "config") {
    const cfg = configProspeccao();
    const meta = prompt("Meta de contatos por dia (0 desliga o bloco):", cfg.metaContatos); if (meta === null) return;
    const min = prompt("Duração do bloco, em minutos:", cfg.minutos); if (min === null) return;
    const hora = prompt("Horário do bloco (HH:MM):", cfg.horario); if (hora === null) return;
    atualizarEstado((e) => { e.configuracoes.prospeccaoDiaria = { ...PROSPECCAO_PADRAO, ...(e.configuracoes.prospeccaoDiaria || {}), ativa: (parseInt(meta, 10) || 0) > 0, metaContatos: Math.max(0, parseInt(meta, 10) || 0) || cfg.metaContatos, minutos: Math.max(5, parseInt(min, 10) || cfg.minutos), horario: /^\d{1,2}:\d{2}$/.test(hora.trim()) ? hora.trim() : cfg.horario }; });
  }
  rotinaAtualizarTudo(); renderizarBlocoProspeccao();
}

document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-pd]"); if (b) rotinaAcaoProspeccao(b.dataset.pd);
});
