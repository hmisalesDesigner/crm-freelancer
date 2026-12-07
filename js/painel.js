/**
 * painel.js — Painel: saudação, números soltos e o que precisa de atenção hoje.
 */
const FRASES_PAINEL = [
  "Uma entrega por vez constrói o mês inteiro.",
  "Comece pelo que destrava os outros.",
  "Feito e enviado vale mais que perfeito e guardado.",
  "Cliente bem informado cobra menos e aprova mais rápido.",
  "Hoje basta o próximo passo.",
  "Organizar leva cinco minutos; procurar leva uma hora.",
  "Combinado por escrito, entregue no prazo.",
];
const NOMES_DIA_PAINEL = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const NOMES_MES_PAINEL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function linhaTarefaPainel(d, comCheck) {
  return `<div class="linha-simples">
    ${comCheck ? `<input type="checkbox" data-concluir="${esc(d.id)}" aria-label="Concluir">` : ""}
    <span class="grande clicavel-txt" data-id="${esc(d.id)}">${esc(d.titulo)}</span>
    ${d.cliente ? `<span class="suave cli-nome">${esc(d.cliente.replace(/\s*\(.*?\)\s*/g, ""))}</span>` : ""}
    <span class="${atrasada(d) ? "atraso" : "suave"}">${dataDe(d) ? formatarDataBR(dataDe(d)).slice(0, 5) : ""}</span>
  </div>`;
}
function blocoPainel(titulo, n, corpo, largo) {
  return `<section class="bloco${largo ? " largo" : ""}"><h3>${titulo} <span class="n">${n || ""}</span></h3>${corpo}</section>`;
}
function maisPainel(total, limite) { return total > limite ? `<p class="mais-txt suave">+ ${total - limite} em <button class="link" data-ir="tarefas">Tarefas</button></p>` : ""; }

function desenharPainel() {
  const hoje = hojeISO(), agora = new Date(), hora = agora.getHours();
  const nome = (ESTADO.configuracoes.nomeProfissional || "").split(" ")[0];
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const diaAno = Math.floor((agora - new Date(agora.getFullYear(), 0, 0)) / 864e5);
  const abertas = (ESTADO.demandas || []).filter((d) => !d.paiId && d.status !== "concluida");
  const doDia = ordenar(abertas.filter((d) => dataDe(d) && dataDe(d) <= hoje), "x");
  const atrasadas = doDia.filter((d) => dataDe(d) < hoje).length, paraHoje = doDia.length - atrasadas;
  const aguardando = ordenar(abertas.filter((d) => d.status === "aguardando" || d.status === "responder"), "x");
  const semana = ordenar(abertas.filter((d) => dataDe(d) > hoje && dataDe(d) <= somarDiasISO(hoje, 7)), "x");
  const fixo = ESTADO.configuracoes.clienteFixoId;
  const nomeCli = (id) => ((ESTADO.clientes || []).find((c) => c.id === id) || {}).nome || "";
  const pagar = (ESTADO.pagamentos || []).filter((p) => !p.pago).sort((a, b) => (a.vencimento || "9999").localeCompare(b.vencimento || "9999"));
  const totalReceber = pagar.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  const vencidos = pagar.filter((p) => p.vencimento && p.vencimento < hoje).length;
  const faltas = (ESTADO.clientes || []).map((c) => ({ c, f: (c.pendencias || []).filter((x) => !x.feito) })).filter((x) => x.f.length);
  const ativos = (ESTADO.clientes || []).filter((c) => c.etapaFunil === "Ativos").length;
  const num = (n, rot, cls) => `<div class="numero"><b class="${cls || ""}">${n}</b><span>${rot}</span></div>`;

  el("pagina").innerHTML = `
    <header class="painel-cab">
      <small>${NOMES_DIA_PAINEL[agora.getDay()]}, ${agora.getDate()} de ${NOMES_MES_PAINEL[agora.getMonth()]}</small>
      <h1>${saud}${nome ? ", " + esc(nome) : ""}</h1>
      <p class="frase-dia">${esc(FRASES_PAINEL[diaAno % FRASES_PAINEL.length])}</p>
    </header>
    <div class="numeros">
      ${num(paraHoje, "para hoje")}
      ${num(atrasadas, "atrasadas", atrasadas ? "atraso" : "")}
      ${num(moeda(totalReceber), vencidos ? `a receber · ${vencidos} vencido(s)` : "a receber", vencidos ? "atraso" : "")}
      ${num(ativos, ativos === 1 ? "cliente ativo" : "clientes ativos")}
    </div>
    <div class="painel-colunas"><div class="painel-col">
      ${blocoPainel("Hoje e atrasadas", doDia.length, doDia.length ? doDia.slice(0, 10).map((d) => linhaTarefaPainel(d, true)).join("") + maisPainel(doDia.length, 10) : `<p class="vazio">Nada para hoje. Boa!</p>`)}
      ${blocoPainel("Próximos 7 dias", semana.length, semana.length ? semana.slice(0, 10).map((d) => linhaTarefaPainel(d, false)).join("") + maisPainel(semana.length, 10) : `<p class="vazio">Nada marcado para os próximos dias.</p>`)}
    </div><div class="painel-col">
      ${blocoPainel("Esperando resposta", aguardando.length, aguardando.length ? aguardando.slice(0, 6).map((d) => `<div class="linha-simples">${pilula(d.status)}<span class="grande clicavel-txt" data-id="${esc(d.id)}">${esc(d.titulo)}</span>${d.aguardandoDe ? `<span class="suave">${esc(d.aguardandoDe)}</span>` : ""}</div>`).join("") : `<p class="vazio">Ninguém te devendo retorno.</p>`)}
      ${blocoPainel("Para cobrar", pagar.length, pagar.length ? pagar.slice(0, 6).map((p) => { const cid = p.clienteId || (p.fixoMes ? fixo : ""); const st = estadoPagamento(p);
        return `<div class="linha-simples clicavel" ${cid ? `data-ir="cliente/${esc(encodeURIComponent(cid))}"` : ""}><span class="grande">${esc(nomeCli(cid) || p.descricao || "Pagamento")}</span><span class="suave">${p.vencimento ? formatarDataBR(p.vencimento).slice(0, 5) : ""}</span><span class="valor">${moeda(p.valor)}</span><span class="pilula ${st.cls}">${st.rot}</span></div>`; }).join("") : `<p class="vazio">Tudo recebido.</p>`)}
      ${blocoPainel("O que falta dos clientes", faltas.reduce((s, x) => s + x.f.length, 0), faltas.length ? faltas.map((x) => `<div class="linha-simples clicavel" data-ir="cliente/${esc(encodeURIComponent(x.c.id))}"><span class="grande">${esc(x.c.nome)}</span><span class="suave">${esc(x.f.slice(0, 2).map((y) => y.texto).join(", "))}${x.f.length > 2 ? "…" : ""}</span></div>`).join("") : `<p class="vazio">Sem pendências. Marque na ficha do cliente o que ainda falta.</p>`)}
    </div></div>`;
}

function ligarEventosPainel() {
  el("pagina").addEventListener("click", (ev) => {
    const ir = ev.target.closest("[data-ir]");
    if (ir && document.querySelector(".painel-cab")) irPara(ir.dataset.ir);
  });
  el("pagina").addEventListener("change", (ev) => {
    const c = ev.target.dataset && ev.target.dataset.concluir;
    if (c) mudarStatus(c, "concluida");
  });
}
