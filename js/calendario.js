/**
 * calendario.js
 * Calendário mensal: entregas (prazo das demandas) e pagamentos (vencimentos) no mesmo lugar.
 * Clicar num dia mostra a lista dele logo abaixo, com ações rápidas.
 */
let CAL_MES = null;      // "AAAA-MM"
let CAL_DIA = null;      // "AAAA-MM-DD" selecionado
let CAL_VER = { entregas: true, pagamentos: true };
const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function nomeClienteCurto(d) { return (d.cliente || "").replace(/\s*\(.*?\)\s*/g, "").trim(); }

/** Tudo que cai em cada dia do mês: { "AAAA-MM-DD": { ent:[demanda], pag:[pagamento] } } */
function itensDoMes(mes) {
  const mapa = {};
  const pos = (iso) => (mapa[iso] = mapa[iso] || { ent: [], pag: [] });
  if (CAL_VER.entregas) (ESTADO.demandas || []).forEach((d) => { if (!d.paiId && d.data && d.data.startsWith(mes)) pos(d.data).ent.push(d); });
  if (CAL_VER.pagamentos) (ESTADO.pagamentos || []).forEach((p) => { if (p.vencimento && p.vencimento.startsWith(mes)) pos(p.vencimento).pag.push(p); });
  return mapa;
}

function nomeClientePagamento(p) {
  const c = (ESTADO.clientes || []).find((x) => x.id === p.clienteId);
  return c ? c.nome : (p.clienteId ? "" : "Cliente fixo");
}

function renderizarPaginaCalendario() {
  const alvo = document.getElementById("pagina-calendario");
  const hoje = hojeISO();
  if (!CAL_MES) CAL_MES = hoje.slice(0, 7);
  const [ano, mes] = CAL_MES.split("-").map(Number);
  const mapa = itensDoMes(CAL_MES);

  const primeiro = new Date(ano, mes - 1, 1);
  const deslocamento = (primeiro.getDay() + 6) % 7; // semana começa na segunda
  const diasNoMes = new Date(ano, mes, 0).getDate();
  const celulas = [];
  for (let i = 0; i < deslocamento; i++) celulas.push(null);
  for (let d = 1; d <= diasNoMes; d++) celulas.push(`${CAL_MES}-${String(d).padStart(2, "0")}`);
  while (celulas.length % 7) celulas.push(null);

  let nEnt = 0, aReceber = 0, recebido = 0;
  Object.values(mapa).forEach((x) => {
    nEnt += x.ent.filter((d) => d.status !== "concluida").length;
    x.pag.forEach((p) => { if (p.pago) recebido += Number(p.valor || 0); else aReceber += Number(p.valor || 0); });
  });

  const chipItem = (d) => `<span class="cal-it cal-ent${d.status === "concluida" ? " ok" : ""}${d.status !== "concluida" && d.data < hoje ? " atraso" : ""}">${escaparHtml(d.titulo)}</span>`;
  const chipPag = (p) => `<span class="cal-it cal-pag${p.pago ? " ok" : ""}${!p.pago && p.vencimento < hoje ? " atraso" : ""}">${formatarMoeda(p.valor)}</span>`;

  const celula = (iso) => {
    if (!iso) return `<div class="cal-cel vazia"></div>`;
    const x = mapa[iso] || { ent: [], pag: [] };
    const itens = [...x.pag.map(chipPag), ...x.ent.map(chipItem)];
    const total = x.ent.length + x.pag.length;
    return `<button class="cal-cel${iso === hoje ? " hoje" : ""}${iso === CAL_DIA ? " sel" : ""}${total ? " tem" : ""}" data-cal-dia="${iso}">
      <span class="cal-num">${Number(iso.slice(8))}</span>
      <span class="cal-its">${itens.slice(0, 3).join("")}${itens.length > 3 ? `<span class="cal-mais">+${itens.length - 3}</span>` : ""}</span>
      ${total ? `<span class="cal-pontos">${x.ent.length ? `<i class="p-ent"></i>` : ""}${x.pag.length ? `<i class="p-pag"></i>` : ""}</span>` : ""}
    </button>`;
  };

  alvo.innerHTML = `
    <div class="cal-topo">
      <div class="cal-nav">
        <button class="circulo-btn" data-cal-nav="-1" aria-label="Mês anterior">‹</button>
        <h2 class="cal-titulo">${NOMES_MES[mes - 1]} <span>${ano}</span></h2>
        <button class="circulo-btn" data-cal-nav="1" aria-label="Próximo mês">›</button>
        <button class="chip" data-cal-nav="hoje">Hoje</button>
      </div>
      <div class="cal-filtros">
        <button class="chip${CAL_VER.entregas ? " ativo" : ""}" data-cal-ver="entregas"><i class="p-ent"></i> Entregas</button>
        <button class="chip${CAL_VER.pagamentos ? " ativo" : ""}" data-cal-ver="pagamentos"><i class="p-pag"></i> Pagamentos</button>
      </div>
    </div>
    <div class="cal-stats">
      <div class="cal-stat tom-rosa"><span class="qd-ic">${iconeSvg("tarefas")}</span><div><b>${nEnt}</b><small>entrega${nEnt === 1 ? "" : "s"} em aberto</small></div></div>
      <div class="cal-stat tom-areia"><span class="qd-ic">${iconeSvg("pagamentos")}</span><div><b>${formatarMoeda(aReceber)}</b><small>a receber no mês</small></div></div>
      <div class="cal-stat tom-menta"><span class="qd-ic">${iconeSvg("check")}</span><div><b>${formatarMoeda(recebido)}</b><small>recebido no mês</small></div></div>
    </div>
    <div class="cal-grade">
      ${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((n) => `<div class="cal-sem">${n}</div>`).join("")}
      ${celulas.map(celula).join("")}
    </div>
    <div id="cal-detalhe" class="cal-detalhe"></div>`;

  renderizarDetalheCalendario(mapa);
  ligarCalendario(alvo);
}

function renderizarDetalheCalendario(mapa) {
  const alvo = document.getElementById("cal-detalhe");
  if (!CAL_DIA) { alvo.innerHTML = `<p class="card-sub">Toque num dia para ver as entregas e os pagamentos dele.</p>`; return; }
  const x = (mapa || itensDoMes(CAL_DIA.slice(0, 7)))[CAL_DIA] || { ent: [], pag: [] };
  const hoje = hojeISO();
  const ent = [...x.ent].sort((a, b) => (a.status === "concluida") - (b.status === "concluida"));
  alvo.innerHTML = `
    <h3 class="cal-dia-tit">${formatarDataBR(CAL_DIA)}${CAL_DIA === hoje ? " · hoje" : ""}</h3>
    ${!ent.length && !x.pag.length ? `<p class="card-sub">Nada neste dia.</p>` : ""}
    <ul class="fc-lista">
      ${x.pag.map((p) => `<li class="${p.pago ? "feito" : ""}"><span><i class="p-pag"></i> ${escaparHtml(p.descricao || "Pagamento")} <small>${escaparHtml(nomeClientePagamento(p))}</small></span>
        <span class="cal-acoes"><b>${formatarMoeda(p.valor)}</b>${p.pago ? `<button class="chip" data-cal-desfazer="${p.id}">Desfazer</button>` : `<button class="chip ativo" data-cal-pagar="${p.id}">Marcar pago</button>`}</span></li>`).join("")}
      ${ent.map((d) => `<li class="${d.status === "concluida" ? "feito" : ""}"><span class="cal-abrir" data-cal-abrir="${d.id}"><i class="p-ent"></i> ${escaparHtml(d.titulo)} <small>${escaparHtml(nomeClienteCurto(d))}${d.status !== "concluida" && d.data < hoje ? " · atrasada" : ""}</small></span>
        <span class="cal-acoes">${d.status === "concluida" ? `<small>Concluída</small>` : `<button class="chip ativo" data-cal-concluir="${d.id}">Concluir</button>`}</span></li>`).join("")}
    </ul>`;
}

function ligarCalendario(raiz) {
  const refazer = () => renderizarPaginaCalendario();
  raiz.querySelectorAll("[data-cal-nav]").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.calNav;
    if (v === "hoje") { CAL_MES = hojeISO().slice(0, 7); CAL_DIA = hojeISO(); }
    else { const [a, m] = CAL_MES.split("-").map(Number); const dt = new Date(a, m - 1 + Number(v), 1); CAL_MES = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`; CAL_DIA = null; }
    refazer();
  }));
  raiz.querySelectorAll("[data-cal-ver]").forEach((b) => b.addEventListener("click", () => { CAL_VER[b.dataset.calVer] = !CAL_VER[b.dataset.calVer]; refazer(); }));
  raiz.querySelectorAll("[data-cal-dia]").forEach((b) => b.addEventListener("click", () => { CAL_DIA = b.dataset.calDia; refazer(); document.getElementById("cal-detalhe").scrollIntoView({ block: "nearest", behavior: "smooth" }); }));
  const det = document.getElementById("cal-detalhe");
  det.addEventListener("click", (ev) => {
    const t = ev.target;
    const pagar = t.closest("[data-cal-pagar]"), desf = t.closest("[data-cal-desfazer]"), conc = t.closest("[data-cal-concluir]"), ab = t.closest("[data-cal-abrir]");
    if (pagar) { atualizarEstado((e) => { const p = e.pagamentos.find((x) => x.id === pagar.dataset.calPagar); if (p) { p.pago = true; p.dataPagamento = hojeISO(); } }); refazer(); }
    else if (desf) { atualizarEstado((e) => { const p = e.pagamentos.find((x) => x.id === desf.dataset.calDesfazer); if (p) { p.pago = false; p.dataPagamento = null; } }); refazer(); }
    else if (conc) {
      const rec = (ESTADO.demandas || []).find((x) => x.id === conc.dataset.calConcluir);
      if (rec && (rec.registraAvaliacoes || rec.recorrencia) && typeof tfConcluir === "function") tfConcluir(rec.id);
      else atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === conc.dataset.calConcluir); if (d) concluirDemanda(d); });
      refazer();
    } else if (ab && typeof tfAbrirEdicao === "function") {
      tfAbrirEdicao(ab.dataset.calAbrir);
      const espera = setInterval(() => { if (!document.getElementById("tf-modal")) { clearInterval(espera); refazer(); } }, 400);
    }
  });
}
