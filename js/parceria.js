/**
 * parceria.js
 * Aba "Parceria" da página do cliente: trabalho por % do lucro (ex.: gestão de iFood + Mercado Livre por 50%).
 * Tem fase de PREPARAÇÃO (contagem regressiva até o início + checklist "antes de começar" + tarefas de preparação)
 * e, depois, os lançamentos mensais: lucro = vendas − custos; minha parte = lucro × %; gera a cobrança em Pagamentos.
 * Dados em cliente.parceria = { ativa, percentual, inicio, plataformas[], definicaoLucro, checklist{}, lancamentos[] }.
 */
const PARCERIA_CHECKLIST = [
  ["lucro", "Definir “lucro” por escrito (o que entra e o que sai da conta)"],
  ["anuncios", "Combinar quem paga anúncios e promoções"],
  ["pagamento", "Prazo e forma de pagamento da minha parte"],
  ["apuracao", "Apuração mensal: quem fecha os números e em que dia"],
  ["acessos", "Acessos às contas como colaborador (sem pedir a senha do dono)"],
  ["responsabilidades", "Quem faz o quê: preços, estoque, atendimento, envios"],
  ["saida", "Duração, saída da parceria e aviso prévio"],
  ["propriedade", "De quem é a conta e a base de clientes"],
  ["piloto", "Começar com um piloto (poucos produtos / 1 mês de teste)"],
];
const PARCERIA_ETIQUETA = "petshop";

function parceriaMes(m) { return m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : ""; }
function parceriaLucro(l) { return Math.round((Number(l.vendas || 0) - Number(l.custos || 0)) * 100) / 100; }
function parceriaMinhaParte(l, pct) { return Math.max(0, Math.round(parceriaLucro(l) * (Number(pct) / 100) * 100) / 100); }
function parceriaPagamento(l) { return l.pagamentoId ? (ESTADO.pagamentos || []).find((p) => p.id === l.pagamentoId) : null; }
function parceriaTarefasPreparacao() {
  return (ESTADO.demandas || []).filter((d) => !d.paiId && (d.etiquetas || []).includes(PARCERIA_ETIQUETA)).sort((a, b) => (a.data || "").localeCompare(b.data || ""));
}

/** { fase, texto, classe } conforme a data de início. */
function parceriaFase(p) {
  if (!p.inicio) return { fase: "indefinida", texto: "Início ainda sem data", classe: "breve" };
  const n = diasEntre(hojeISO(), p.inicio);
  if (n > 0) return { fase: "preparacao", texto: `Preparação · faltam ${n} dia${n === 1 ? "" : "s"} (início em ${formatarDataBR(p.inicio)})`, classe: n <= 14 ? "breve" : "folga", dias: n };
  return { fase: "andamento", texto: `Em andamento desde ${formatarDataBR(p.inicio)}`, classe: "ok" };
}

function htmlParceriaCliente(cliente) {
  const p = cliente.parceria;
  if (!p || !p.ativa) {
    return `<div class="painel-grafico-funil">
      <h3>🤝 Parceria por % do lucro</h3>
      <p class="card-sub">Para trabalhos em que você recebe uma parte do lucro (ex.: gerir iFood e Mercado Livre de uma loja por 50%). Ativa a preparação, o checklist e o cálculo mensal.</p>
      <div class="pa-form">
        <label>Sua parte (%)<input type="number" id="pa-pct" min="1" max="100" value="${p ? p.percentual : 50}"></label>
        <label>Início previsto<input type="date" id="pa-inicio" value="${escaparHtml((p && p.inicio) || "2027-01-04")}"></label>
        <label>Plataformas<input id="pa-plat" value="${escaparHtml(((p && p.plataformas) || ["iFood", "Mercado Livre"]).join(", "))}"></label>
      </div>
      <div><button class="botao" id="pa-ativar">Ativar parceria neste cliente</button></div>
    </div>`;
  }
  const fase = parceriaFase(p), feitos = PARCERIA_CHECKLIST.filter(([k]) => (p.checklist || {})[k]).length;
  const prep = parceriaTarefasPreparacao();
  const lancs = (p.lancamentos || []).slice().sort((a, b) => b.mes.localeCompare(a.mes));
  const totalParte = lancs.reduce((s, l) => s + parceriaMinhaParte(l, p.percentual), 0);
  const plataformas = (p.plataformas || []).map((x) => `<option>${escaparHtml(x)}</option>`).join("");
  return `<div class="painel-grafico-funil">
    <div class="pa-topo"><h3>🤝 Parceria · ${escaparHtml(cliente.nome)}</h3><span class="pz ${fase.classe}">${fase.texto}</span></div>
    <div class="pa-form">
      <label>Minha parte (%)<input type="number" id="pa-pct" min="1" max="100" value="${p.percentual}"></label>
      <label>Início previsto<input type="date" id="pa-inicio" value="${escaparHtml(p.inicio || "")}"></label>
      <label>Plataformas (separe por vírgula)<input id="pa-plat" value="${escaparHtml((p.plataformas || []).join(", "))}"></label>
    </div>
    <label class="pa-def">Definição de lucro (escreva do jeito que foi combinado)
      <textarea id="pa-def" rows="3" placeholder="Ex.: lucro = vendas − custo dos produtos − taxas da plataforma − frete − anúncios. Minha parte = 50% do que sobrar no mês.">${escaparHtml(p.definicaoLucro || "")}</textarea></label>
  </div>

  ${fase.fase !== "andamento" ? `<div class="painel-grafico-funil">
    <h3>📋 Antes de começar <small class="card-sub">${feitos}/${PARCERIA_CHECKLIST.length} combinados</small></h3>
    <div class="barra-progresso"><div class="barra-progresso-interna" style="width:${Math.round((feitos / PARCERIA_CHECKLIST.length) * 100)}%"></div></div>
    <ul class="pa-check">${PARCERIA_CHECKLIST.map(([k, r]) => `<li><label><input type="checkbox" data-pa-check="${k}" ${(p.checklist || {})[k] ? "checked" : ""}> <span>${escaparHtml(r)}</span></label></li>`).join("")}</ul>
    <h4 class="pa-sub">Tarefas de preparação <button class="tf-link" data-pa-tarefas>Abrir em Tarefas ↗</button></h4>
    ${prep.length ? `<ul class="pa-prep">${prep.map((d) => `<li class="${d.status === "concluida" ? "feita" : ""}"><span class="pa-dt">${d.data ? formatarDataBR(d.data).slice(0, 5) : "—"}</span><span>${escaparHtml(d.titulo)}</span>${d.status === "concluida" ? "<em>✔</em>" : ""}</li>`).join("")}</ul>` : `<p class="card-sub">Nenhuma tarefa com a etiqueta @${PARCERIA_ETIQUETA}. Crie em Tarefas, ex.: “Estudar o painel do iFood 17/12 @${PARCERIA_ETIQUETA}”.</p>`}
  </div>` : ""}

  <div class="painel-grafico-funil">
    <h3>💵 Lançamentos mensais <small class="card-sub">lucro = vendas − custos · minha parte = lucro × ${p.percentual}%</small></h3>
    <div class="pa-lanc-form">
      <input type="month" id="pal-mes" value="${hojeISO().slice(0, 7)}">
      <select id="pal-plat">${plataformas || "<option>Geral</option>"}</select>
      <input type="number" id="pal-vendas" min="0" step="0.01" placeholder="Vendas (R$)">
      <input type="number" id="pal-custos" min="0" step="0.01" placeholder="Custos (R$)">
      <input id="pal-obs" placeholder="Observação">
      <button class="botao secundario pequeno" id="pal-add">+ Lançar</button>
    </div>
    ${lancs.length ? `<div class="pa-tabela-wrap"><table class="pa-tabela"><thead><tr><th>Mês</th><th>Plataforma</th><th>Vendas</th><th>Custos</th><th>Lucro</th><th>Minha parte</th><th></th></tr></thead><tbody>
      ${lancs.map((l) => { const pg = parceriaPagamento(l), lucro = parceriaLucro(l); return `<tr>
        <td>${parceriaMes(l.mes)}</td><td>${escaparHtml(l.plataforma || "")}${l.obs ? `<br><small class="card-sub">${escaparHtml(l.obs)}</small>` : ""}</td>
        <td>${formatarMoeda(l.vendas)}</td><td>${formatarMoeda(l.custos)}</td>
        <td class="${lucro < 0 ? "neg" : ""}">${formatarMoeda(lucro)}</td><td><b>${formatarMoeda(parceriaMinhaParte(l, p.percentual))}</b></td>
        <td class="pa-acoes">${pg ? `<span class="selo ${pg.pago ? "pago" : "pendente"}">${pg.pago ? "Recebido" : "A receber"}</span>` : (parceriaMinhaParte(l, p.percentual) > 0 ? `<button class="botao pequeno" data-pal-cobrar="${l.id}">Gerar cobrança</button>` : "")}
          <button class="botao perigo pequeno" data-pal-del="${l.id}" aria-label="Apagar lançamento">✕</button></td></tr>`; }).join("")}
    </tbody></table></div>
    <p class="card-sub">Total da minha parte nos lançamentos: <b>${formatarMoeda(totalParte)}</b>${lancs.some((l) => parceriaLucro(l) < 0) ? " · meses com prejuízo não geram cobrança (combine antes como o prejuízo é tratado)." : ""}</p>` : `<p class="card-sub">Nenhum lançamento ainda. Quando a parceria começar, lance as vendas e os custos de cada mês e o CRM calcula a sua parte.</p>`}
  </div>
  <div class="pa-rodape"><button class="botao secundario pequeno" id="pa-desativar">Desativar parceria</button></div>`;
}

function ligarParceriaCliente(cliente) {
  const raiz = document.getElementById("pc-parceria"); if (!raiz) return;
  const refrescar = () => renderizarPainelCliente(cliente.id);
  const mudar = (fn) => atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === cliente.id); fn(c.parceria, c, e); });
  const lerForm = () => ({
    percentual: Math.min(100, Math.max(1, parseFloat(document.getElementById("pa-pct").value) || 50)),
    inicio: document.getElementById("pa-inicio").value || "",
    plataformas: document.getElementById("pa-plat").value.split(",").map((x) => x.trim()).filter(Boolean),
  });
  const ativar = document.getElementById("pa-ativar");
  if (ativar) { ativar.addEventListener("click", () => { const f = lerForm(); atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === cliente.id); c.parceria = { definicaoLucro: "", checklist: {}, lancamentos: [], ...(c.parceria || {}), ...f, ativa: true }; }); refrescar(); }); return; }
  ["pa-pct", "pa-inicio", "pa-plat"].forEach((id) => document.getElementById(id).addEventListener("change", () => { const f = lerForm(); mudar((p) => Object.assign(p, f)); refrescar(); }));
  document.getElementById("pa-def").addEventListener("change", (ev) => mudar((p) => { p.definicaoLucro = ev.target.value.trim(); }));
  raiz.querySelectorAll("[data-pa-check]").forEach((c) => c.addEventListener("change", () => { mudar((p) => { p.checklist = p.checklist || {}; p.checklist[c.dataset.paCheck] = c.checked; }); refrescar(); }));
  const t = raiz.querySelector("[data-pa-tarefas]"); if (t) t.addEventListener("click", () => abrirTarefasVista("e:" + PARCERIA_ETIQUETA));
  document.getElementById("pal-add").addEventListener("click", () => {
    const mes = document.getElementById("pal-mes").value, vendas = parseFloat(document.getElementById("pal-vendas").value), custos = parseFloat(document.getElementById("pal-custos").value) || 0;
    if (!mes || !(vendas >= 0)) { alert("Informe o mês e o valor das vendas."); return; }
    mudar((p) => { p.lancamentos = p.lancamentos || []; p.lancamentos.push({ id: gerarId(), mes, plataforma: document.getElementById("pal-plat").value, vendas, custos, obs: document.getElementById("pal-obs").value.trim() }); });
    refrescar();
  });
  raiz.querySelectorAll("[data-pal-del]").forEach((b) => b.addEventListener("click", () => { if (!confirm("Apagar este lançamento?")) return; mudar((p) => { p.lancamentos = p.lancamentos.filter((l) => l.id !== b.dataset.palDel); }); refrescar(); }));
  raiz.querySelectorAll("[data-pal-cobrar]").forEach((b) => b.addEventListener("click", () => {
    const l = (cliente.parceria.lancamentos || []).find((x) => x.id === b.dataset.palCobrar); if (!l) return;
    const valor = parceriaMinhaParte(l, cliente.parceria.percentual);
    const venc = prompt(`Vencimento da cobrança de ${formatarMoeda(valor)} (AAAA-MM-DD):`, adicionarMesesISO(l.mes + "-10", 1)); if (!venc) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(venc.trim())) { alert("Use o formato AAAA-MM-DD, ex.: 2027-02-10."); return; }
    mudar((p, c, e) => {
      const pagId = gerarId();
      e.pagamentos.push({ id: pagId, clienteId: c.id, descricao: `Parceria ${l.plataforma || ""} ${parceriaMes(l.mes)}: ${p.percentual}% do lucro`.replace(/\s+/g, " "), valor, vencimento: venc.trim(), pago: false, dataPagamento: null });
      p.lancamentos.find((x) => x.id === l.id).pagamentoId = pagId;
    });
    refrescar();
  }));
  document.getElementById("pa-desativar").addEventListener("click", () => { if (!confirm("Desativar a parceria? Os dados ficam guardados.")) return; mudar((p) => { p.ativa = false; }); refrescar(); });
}
