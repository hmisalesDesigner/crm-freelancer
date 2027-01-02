/**
 * app.js
 * Ponto de entrada: navegação entre páginas, tema, painel e configurações gerais.
 */

const RENDERIZADORES = {
  painel: atualizarPainel,
  calculadora: renderizarPaginaCalculadora,
  clientes: renderizarPaginaClientes,
  tarefas: renderizarPaginaTarefas,
  calendario: renderizarPaginaCalendario,
  quadro: renderizarPaginaQuadro,
  diario: renderizarPaginaDiario,
  projetos: renderizarPaginaProjetos,
  pessoal: renderizarPaginaPessoal,
  tvs: renderizarPaginaTvs,
  funil: renderizarPaginaFunil,
  orcamentos: renderizarPaginaOrcamentos,
  pagamentos: renderizarPaginaPagamentos,
  despesas: renderizarPaginaDespesas,
  prospeccao: renderizarPaginaProspeccao,
  lembretes: renderizarPaginaLembretes,
  configuracoes: renderizarPaginaConfiguracoes,
};

const TITULOS_PAGINA = {
  painel: "Painel",
  calculadora: "Calculadora de Preço",
  clientes: "Clientes",
  tarefas: "Tarefas",
  calendario: "Calendário",
  quadro: "Quadro",
  diario: "Diário",
  projetos: "Projetos",
  pessoal: "Vida pessoal",
  tvs: "TVs das filiais",
  funil: "Funil de Vendas",
  orcamentos: "Orçamentos",
  pagamentos: "Pagamentos",
  despesas: "Despesas",
  prospeccao: "Prospecção",
  lembretes: "Lembretes",
  configuracoes: "Configurações",
};

function irParaPagina(pagina) {
  // "TVs filiais" mora dentro da ficha do cliente que tem esse projeto
  if (pagina === "tvs" && typeof tvClienteId === "function") {
    const idTv = tvClienteId(), cli = (ESTADO.clientes || []).find((c) => c.id === idTv);
    if (cli && typeof abrirPainelCliente === "function") { abrirPainelCliente(cli.id); PC_ABA = "tvs"; renderizarPainelCliente(cli.id); return; }
  }
  document.querySelectorAll(".pagina").forEach((p) => p.classList.remove("ativa"));
  document.getElementById(`pagina-${pagina}`).classList.add("ativa");

  document.querySelectorAll(".menu-item").forEach((m) => m.classList.remove("ativo"));
  const itemMenu = document.querySelector(`.menu-item[data-pagina="${pagina}"]`); if (itemMenu) itemMenu.classList.add("ativo");

  document.getElementById("titulo-pagina").textContent = TITULOS_PAGINA[pagina];

  const render = RENDERIZADORES[pagina];
  if (render) render();
}

function atualizarPainel() {
  if (typeof renderizarDemandasPainel === "function") renderizarDemandasPainel();
  const hoje = new Date();
  const mesAtual = hoje.getMonth();
  const anoAtual = hoje.getFullYear();

  const faturamentoMes = faturamentoPorMes(anoAtual)[mesAtual];

  const faturamentoAno = calcularFaturamentoAno();
  const limiteMei = ESTADO.configuracoes.limiteMeiAnual || 81000;
  const percentualMei = Math.min((faturamentoAno / limiteMei) * 100, 100);

  document.getElementById("painel-faturamento-mes").textContent = formatarMoeda(faturamentoMes);
  const meta = Number(ESTADO.configuracoes.metaMensal || 0);
  const barraMeta = document.getElementById("painel-barra-meta");
  if (barraMeta) { const pm = meta > 0 ? Math.min((faturamentoMes / meta) * 100, 100) : 0; barraMeta.style.width = pm + "%"; barraMeta.className = "barra-progresso-interna"; }
  document.getElementById("painel-meta-texto").textContent = meta > 0
    ? `Meta: ${formatarMoeda(meta)} (${Math.min((faturamentoMes / meta) * 100, 999).toFixed(0)}%)`
    : "";

  const totaisPg = totaisPagamentos();
  document.getElementById("painel-a-receber").textContent = formatarMoeda(totaisPg.aReceber);
  document.getElementById("painel-atrasados-texto").textContent = totaisPg.atrasados
    ? `${totaisPg.atrasados} em atraso (${formatarMoeda(totaisPg.valorAtrasado)})`
    : "Nada em atraso";
  document.getElementById("painel-faturamento-ano").textContent = formatarMoeda(faturamentoAno);
  document.getElementById("painel-mei-texto").textContent = `${percentualMei.toFixed(1)}% do limite de ${formatarMoeda(limiteMei)}`;

  const barra = document.getElementById("painel-barra-mei");
  barra.style.width = percentualMei + "%";
  barra.className = "barra-progresso-interna" + (percentualMei > 90 ? " perigo" : percentualMei > 70 ? " alerta" : "");

  document.getElementById("painel-clientes-ativos").textContent = ESTADO.clientes.filter(
    (c) => c.etapaFunil !== "Inativos"
  ).length;

  document.getElementById("painel-orcamentos-abertos").textContent = ESTADO.orcamentos.filter((o) => !o.aceito && !o.recusado).length;

  renderizarResumoFunilPainel();

  const orcamentosRecentes = document.getElementById("painel-orcamentos-recentes");
  if (orcamentosRecentes) {
    const recentes = [...ESTADO.orcamentos]
      .sort((a, b) => new Date(b.dataEnvio) - new Date(a.dataEnvio))
      .slice(0, 5);
    orcamentosRecentes.innerHTML = recentes
      .map((o) => {
        const cliente = ESTADO.clientes.find((c) => c.id === o.clienteId);
        return `
          <tr>
            <td>${cliente ? escaparHtml(cliente.nome) : "-"}</td>
            <td><span class="selo ${o.aceito ? "aceito" : o.recusado ? "recusado" : "enviado"}">${o.aceito ? "Aprovado" : o.recusado ? "Recusado" : "Em negociação"}</span></td>
            <td>${escaparHtml((o.descricao || "-").slice(0, 30))}</td>
            <td>${formatarMoeda(o.valor)}</td>
          </tr>`;
      })
      .join("") || `<tr><td colspan="4" style="text-align:center; color:var(--cor-texto-suave);">Nenhum orçamento ainda.</td></tr>`;
  }

  renderizarFollowUpsPainel();
  if (typeof renderizarVisaoPainel === 'function') renderizarVisaoPainel();
  if (typeof renderizarFocoProjeto === 'function') renderizarFocoProjeto();
  renderizarVisaoDoDia();
  renderizarSparklineFaturamento();
  renderizarLembretes();
}

function renderizarResumoFunilPainel() {
  const resumoFunil = document.getElementById("painel-funil-resumo");
  if (!resumoFunil) return;
  const contagens = ETAPAS_FUNIL.map((etapa) => ESTADO.clientes.filter((c) => c.etapaFunil === etapa).length);
  const maior = Math.max(1, ...contagens);
  resumoFunil.innerHTML = ETAPAS_FUNIL.map((etapa, i) => {
    const qtd = contagens[i];
    const largura = (qtd / maior) * 100;
    return `
      <div class="funil-barra-linha">
        <span class="rotulo">${etapa}</span>
        <div class="funil-barra-trilha"><div class="funil-barra-preenchimento" style="width:${largura}%"></div></div>
        <span class="numero">${qtd}</span>
      </div>`;
  }).join("");
}

function renderizarPaginaConfiguracoes() {
  const container = document.getElementById("pagina-configuracoes");
  const cfg = ESTADO.configuracoes;

  container.innerHTML = `
    <h3>Negócio</h3>
    <div class="form-grid">
      <div class="campo">
        <label>Valor fixo mensal (cliente recorrente, R$)</label>
        <input type="number" id="cfg-cliente-fixo" value="${cfg.clienteFixoMensal}">
      </div>
      <div class="campo">
        <label>Limite anual MEI (R$)</label>
        <input type="number" id="cfg-limite-mei" value="${cfg.limiteMeiAnual}">
      </div>
    </div>

    <div class="form-grid" style="margin-top:14px;">
      <div class="campo">
        <label>Meta de faturamento mensal (R$) — 0 = sem meta</label>
        <input type="number" id="cfg-meta-mensal" value="${cfg.metaMensal}">
      </div>
      <div class="campo">
        <label>Dia em que o cliente fixo costuma pagar</label>
        <input type="number" id="cfg-dia-fixo" min="1" max="31" value="${cfg.diaPagamentoFixo}">
      </div>
      <div class="campo">
        <label>Alertar orçamento sem resposta após (dias)</label>
        <input type="number" id="cfg-dias-followup" min="1" value="${cfg.diasFollowUp}">
      </div>
    </div>

    <h3 style="margin-top:24px;">Dados profissionais (orçamento em PDF e briefing)</h3>
    <div class="form-grid">
      <div class="campo">
        <label>Seu nome (aparece no orçamento)</label>
        <input id="cfg-nome-prof" value="${escaparHtml(cfg.nomeProfissional)}">
      </div>
      <div class="campo">
        <label>Seu WhatsApp com DDD (recebe o briefing)</label>
        <input id="cfg-whatsapp" placeholder="11999999999" value="${escaparHtml(cfg.whatsapp)}">
      </div>
      <div class="campo">
        <label>Sua cidade (contratos, recibos e prospecção)</label>
        <input id="cfg-cidade" placeholder="Ex.: Cidade – UF" value="${escaparHtml(cfg.cidade || "")}">
      </div>
      <div class="campo">
        <label>Feriados municipais (DD/MM, separados por vírgula)</label>
        <input id="cfg-feriados" placeholder="Ex.: 20/01, 15/08" value="${escaparHtml((cfg.feriadosLocais || []).map((x) => x.slice(3) + "/" + x.slice(0, 2)).join(", "))}">
      </div>
      <div class="campo">
        <label>Validade do orçamento (dias)</label>
        <input type="number" id="cfg-validade" min="1" value="${cfg.validadeOrcamentoDias}">
      </div>
    </div>
    <div style="margin-top:12px;">
      <button class="botao secundario" id="btn-copiar-link-briefing-cfg">🔗 Copiar link do briefing para clientes</button>
    </div>

    <h3 style="margin-top:24px;">Lembrete de investimento (B3)</h3>
    <div class="form-grid">
      <div class="campo">
        <label>Sugestão de ativo (opcional, código do ativo)</label>
        <input id="cfg-ticker-b3" value="${cfg.acaoB3.ticker}">
      </div>
      <div class="campo">
        <label>Investir no mínimo (R$)</label>
        <input type="number" id="cfg-minimo-b3" min="0" value="${cfg.acaoB3.valorMinimo}">
      </div>
      <div class="campo">
        <label>Investir no máximo (R$)</label>
        <input type="number" id="cfg-maximo-b3" min="0" value="${cfg.acaoB3.valorMaximo}">
      </div>
      <div class="campo">
        <label>% do valor recebido (ajustada à faixa)</label>
        <input type="number" id="cfg-percentual-b3" value="${cfg.acaoB3.percentualReserva}">
      </div>
    </div>
    <button class="botao" id="btn-salvar-config-geral" style="margin-top:14px;">Salvar configurações</button>

    <h3 style="margin-top:32px;">Backup automático no Google Drive</h3>
    <p style="color:var(--cor-texto-suave); font-size:13px; max-width:600px;">
      Conecte sua conta do Google para que os dados (clientes, orçamentos, faturamento)
      sejam salvos automaticamente em um arquivo dentro da sua pasta do Drive, toda vez
      que algo mudar.
    </p>
    <div style="display:flex; align-items:center; gap:10px; margin-top:10px;">
      <button class="botao" id="btn-conectar-drive">🔗 Conectar ao Google Drive</button>
      <span class="card-sub" id="drive-status-config"></span>
    </div>

    <h3 style="margin-top:28px;">Planilhas (.csv)</h3>
    <p style="color:var(--cor-texto-suave); font-size:13px; max-width:600px;">Abrem no Excel ou Google Planilhas.</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
      <button class="botao secundario" data-csv="clientes">⬇️ Clientes</button>
      <button class="botao secundario" data-csv="orcamentos">⬇️ Orçamentos</button>
      <button class="botao secundario" data-csv="pagamentos">⬇️ Pagamentos</button>
      <button class="botao secundario" data-csv="despesas">⬇️ Despesas</button>
      <button class="botao secundario" data-csv="leads">⬇️ Leads</button>
      <button class="botao secundario" data-csv="horas">⬇️ Horas trabalhadas</button>
    </div>

    <h3 style="margin-top:28px;">Backup manual (.json)</h3>
    <p style="color:var(--cor-texto-suave); font-size:13px; max-width:600px;">
      Alternativa ao backup automático: exporte ou importe um arquivo .json manualmente.
    </p>
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="botao secundario" id="btn-exportar-backup">⬇️ Exportar backup (.json)</button>
      <label class="botao secundario" style="cursor:pointer;">
        ⬆️ Importar backup (.json)
        <input type="file" id="input-importar-backup" accept=".json" style="display:none;">
      </label>
    </div>
  `;

  const btnConectarDrive = document.getElementById("btn-conectar-drive");
  if (btnConectarDrive) {
    btnConectarDrive.addEventListener("click", () => {
      if (driveConectado()) {
        desconectarDrive();
      } else {
        conectarDrive();
      }
    });
    if (driveConectado()) {
      document.getElementById("drive-status-config").textContent = "🔗 Conectado ao Google Drive";
    }
    atualizarBotaoDrive();
  }

  document.getElementById("btn-salvar-config-geral").addEventListener("click", () => {
    atualizarEstado((estado) => {
      estado.configuracoes.clienteFixoMensal = Number(document.getElementById("cfg-cliente-fixo").value) || 0;
      estado.configuracoes.limiteMeiAnual = Number(document.getElementById("cfg-limite-mei").value) || 81000;
      estado.configuracoes.acaoB3.ticker = document.getElementById("cfg-ticker-b3").value.trim().toUpperCase();
      estado.configuracoes.acaoB3.percentualReserva = Number(document.getElementById("cfg-percentual-b3").value) || 0;
      estado.configuracoes.acaoB3.valorMinimo = Number(document.getElementById("cfg-minimo-b3").value) || 25;
      estado.configuracoes.acaoB3.valorMaximo = Math.max(Number(document.getElementById("cfg-maximo-b3").value) || 60, estado.configuracoes.acaoB3.valorMinimo);
      estado.configuracoes.metaMensal = Number(document.getElementById("cfg-meta-mensal").value) || 0;
      estado.configuracoes.diaPagamentoFixo = Math.min(Math.max(parseInt(document.getElementById("cfg-dia-fixo").value, 10) || 5, 1), 31);
      estado.configuracoes.diasFollowUp = Math.max(parseInt(document.getElementById("cfg-dias-followup").value, 10) || 3, 1);
      estado.configuracoes.nomeProfissional = document.getElementById("cfg-nome-prof").value.trim();
      estado.configuracoes.whatsapp = document.getElementById("cfg-whatsapp").value.replace(/\D/g, "");
      estado.configuracoes.cidade = document.getElementById("cfg-cidade").value.trim();
      estado.configuracoes.feriadosLocais = document.getElementById("cfg-feriados").value.split(/[,;\s]+/).map((x) => x.match(/^(\d{1,2})\/(\d{1,2})$/)).filter(Boolean).map((m) => `${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
      estado.configuracoes.validadeOrcamentoDias = Math.max(parseInt(document.getElementById("cfg-validade").value, 10) || 7, 1);
    });
    alert("Configurações salvas!");
    atualizarPainel();
  });

  document.getElementById("btn-copiar-link-briefing-cfg").addEventListener("click", copiarLinkBriefing);
  document.querySelectorAll("[data-csv]").forEach((b) => b.addEventListener("click", () => exportarCsv(b.dataset.csv)));
  document.getElementById("btn-exportar-backup").addEventListener("click", exportarBackupJSON);

  document.getElementById("input-importar-backup").addEventListener("change", async (e) => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    try {
      ESTADO = await importarBackupJSON(arquivo);
      alert("Backup importado com sucesso!");
      location.reload();
    } catch (err) {
      alert("Erro ao importar backup: " + err.message);
    }
  });
}

function montarLinkBriefing() {
  const cfg = ESTADO.configuracoes;
  const base = location.origin + location.pathname.replace(/[^/]*$/, "") + "briefing.html";
  const params = new URLSearchParams();
  const numero = telefoneParaWhatsapp(cfg.whatsapp) || String(cfg.whatsapp || "").replace(/\D/g, "");
  if (numero) params.set("w", numero);
  if (cfg.nomeProfissional) params.set("n", cfg.nomeProfissional);
  return base + "?" + params.toString();
}

async function copiarLinkBriefing() {
  if (!ESTADO.configuracoes.whatsapp) {
    alert("Informe seu WhatsApp em Configurações antes: é para lá que as respostas do briefing serão enviadas.");
    return;
  }
  const link = montarLinkBriefing();
  try {
    await navigator.clipboard.writeText(link);
    alert("Link do briefing copiado!\n\n" + link);
  } catch {
    prompt("Copie o link do briefing:", link);
  }
}

/** Temas: "escuro", "claro" e "vidro" (escuro com painéis de vidro sobre a capa desfocada e um só tom de destaque). */
function aplicarTema(tema) {
  const h = document.documentElement;
  h.setAttribute("data-tema", tema === "claro" ? "claro" : "escuro");
  if (tema === "vidro") h.setAttribute("data-estilo", "vidro"); else h.removeAttribute("data-estilo");
  if (typeof capaPainelCss === "function") h.style.setProperty("--capa-fundo", capaPainelCss());
  if (typeof marcarCapaAutomatica === "function") marcarCapaAutomatica();
  document.getElementById("btn-tema").textContent = { escuro: "Tema escuro", claro: "Tema claro", vidro: "Tema vidro" }[tema] || "Tema escuro";
}

function inicializarApp() {
  aplicarTema(ESTADO.configuracoes.tema || "escuro");
  if (typeof aplicarIconesMenu === "function") aplicarIconesMenu();

  document.querySelectorAll(".menu-item[data-pagina]").forEach((item) => {
    item.addEventListener("click", () => irParaPagina(item.dataset.pagina));
  });
  const btnMais = document.getElementById("menu-mais");
  if (btnMais) btnMais.addEventListener("click", () => {
    const aberto = btnMais.closest(".menu").classList.toggle("aberto");
    btnMais.setAttribute("aria-expanded", aberto);
    btnMais.lastChild.nodeValue = aberto ? "Menos" : "Mais";
  });

  document.getElementById("btn-sair").addEventListener("click", sairDoSite);
  document.getElementById("btn-tema").addEventListener("click", () => {
    const ordem = ["escuro", "vidro", "claro"], atual = ESTADO.configuracoes.tema || "escuro";
    const novoTema = ordem[(ordem.indexOf(atual) + 1) % ordem.length];
    atualizarEstado((estado) => { estado.configuracoes.tema = novoTema; });
    aplicarTema(novoTema);
    if (typeof renderizarHeroPainel === "function" && document.getElementById("pagina-painel")?.classList.contains("ativa")) renderizarHeroPainel();
  });

  const selo = document.getElementById("versao-site");
  if (selo) selo.textContent = "v" + (window.VERSAO_SITE || "?");
  try { // o "_v" já cumpriu seu papel nesta carga: tirar da barra evita que fique preso em favoritos e no app instalado
    if (new URLSearchParams(location.search).has("_v")) {
      const limpa = new URL(location.href); limpa.searchParams.delete("_v");
      history.replaceState(null, "", limpa.toString());
    }
  } catch (e) { /* sem history */ }

  const btnAtualizar = document.getElementById("btn-atualizar-site");
  if (btnAtualizar) btnAtualizar.addEventListener("click", recarregarSiteSemCache);

  garantirMensalidadeFixa();
  iniciarIndicadorCronometro();
  document.getElementById("lembretes-topo").addEventListener("click", () => irParaPagina("lembretes"));
  atualizarPainel();
}

/**
 * Recarrega o site forçando o navegador a buscar os arquivos atualizados,
 * em vez de usar a versão guardada em cache (equivalente a Ctrl+Shift+R).
 */
async function recarregarSiteSemCache() {
  document.getElementById("btn-atualizar-site")?.classList.add("girando");
  try {
    if (window.caches) {
      const nomes = await caches.keys();
      await Promise.all(nomes.map((nome) => caches.delete(nome)));
    }
  } catch (e) {
    console.warn("Não foi possível limpar o cache do Cache Storage.", e);
  }
  try { // busca uma versão nova do próprio service worker (senão ele continua servindo pelas regras antigas)
    const regs = (await navigator.serviceWorker?.getRegistrations()) || [];
    await Promise.all(regs.map((r) => r.update().catch(() => r.unregister())));
  } catch (e) {
    console.warn("Não foi possível atualizar o service worker.", e);
  }

  // Adiciona um parâmetro único para forçar o navegador a buscar o HTML
  // (e, por consequência, o CSS/JS referenciados) direto do servidor.
  const url = new URL(location.href);
  url.searchParams.set("_v", Date.now().toString(36));
  location.replace(url.toString());
}

document.addEventListener("DOMContentLoaded", inicializarApp);
