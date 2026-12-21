/**
 * dados.js
 * Camada de persistência do CRM Freelancer.
 *
 * Estratégia: localStorage é a fonte principal (funciona offline, sem configuração).
 * Para sincronizar com o Google Drive, use os botões "Exportar backup (.json)" e
 * "Importar backup (.json)" na tela de Configurações, salvando o arquivo dentro
 * da pasta sincronizada do Google Drive no seu computador
 * (ex: G:\Meu Drive\CRM Freelancer\backup.json).
 *
 * Isso evita depender de autenticação OAuth do Google só para um uso pessoal,
 * mas mantém os dados seguros na sua conta do Drive.
 */

const CHAVE_DADOS = "crm_freelancer_dados_v1";

const DADOS_PADRAO = {
  configuracoes: {
    tema: "escuro",
    salarioDesejado: 4000,
    custosFixosMensais: 600,
    horasPagasPorMes: 100,
    limiteMeiAnual: 81000,
    clienteFixoMensal: 3000,
    acaoB3: { ticker: "", percentualReserva: 10, valorMinimo: 25, valorMaximo: 60 }, // reserva ajustada à faixa [mín, máx]
    prospeccaoDiaria: { ativa: true, minutos: 45, metaContatos: 5, horario: "08:30" }, // bloco protegido de prospecção
    nomeProfissional: "Henrique",
    whatsapp: "",             // só números, com DDD (ex: 44999999999)
    validadeOrcamentoDias: 7,
    leadSeguidoresMin: 500,   // faixa ideal de seguidores para o score dos leads
    leadSeguidoresMax: 20000,
    diasFollowUp: 3,          // dias sem resposta para alertar um orçamento enviado
    metaMensal: 0,            // meta de faturamento mensal (0 = sem meta)
    diaPagamentoFixo: 5,      // dia do mês em que o cliente fixo costuma pagar
    dasPagos: [],             // meses (AAAA-MM) com DAS já pago
    clienteFixoId: null,      // qual cliente cadastrado corresponde ao "cliente fixo" mensal (para aparecer no painel dele)
  },
  clientes: [],      // { id, nome, contato, cnpj, razaoSocial, capitalSocial, demanda, historicoFinanceiro, etapaFunil, criadoEm }
  orcamentos: [],     // { id, clienteId, descricao, modo, valor, dataEnvio, aceito }
  leads: [],          // sistema de prospecção (ver prospeccao.js)
  prospeccoes: [],    // { id, nome, tipo, local, contato, status, observacao }
  demandasMensais: [], // { id, descricao, horas, data (ISO), clienteId? }  (lançamentos manuais do modo "Por Mês")
  pagamentos: [],      // { id, clienteId, orcamentoId?, descricao, valor, vencimento (AAAA-MM-DD), pago, dataPagamento, fixoMes? }
  tarefas: [],         // { id, descricao, clienteId, orcamentoId, fixo, progresso: "comeco"|"metade"|"finalizada", criadaEm, finalizadaEm }
  sessoesTempo: [],    // { id, tarefaId, inicio (ISO), fim (ISO), segundos }
  despesas: [         // { id, descricao, categoria, tipo: "mensal"|"equipamento", valor, dataCompra, vidaUtilMeses }
    { id: "desp-pc-i7-6700", descricao: "Computador Syma i7-6700 (NF-e 828503, comprado pelo pai; valor com IPI)", categoria: "Equipamento", tipo: "equipamento", valor: 5077.8, dataCompra: "2016-11-25", vidaUtilMeses: 60 },
    { id: "desp-ssd-kingston-240", descricao: "SSD Kingston 240 GB SUV400 (NF-e 828503)", categoria: "Equipamento", tipo: "equipamento", valor: 429.8, dataCompra: "2016-11-25", vidaUtilMeses: 60 },
    { id: "desp-monitor-lg-23mp55", emReserva: true, descricao: "Monitor LG 23\" 23MP55HQ IPS (NF-e 828503)", categoria: "Equipamento", tipo: "equipamento", valor: 887.9, dataCompra: "2016-11-25", vidaUtilMeses: 60 },
    { id: "desp-memoria-fury-8gb", descricao: "Memória 8 GB DDR4 2400 Kingston Fury (NF-e 912413, já com desconto)", categoria: "Equipamento", tipo: "equipamento", valor: 297.79, dataCompra: "2019-09-05", vidaUtilMeses: 60 },
    { id: "desp-wacom-intuos", emReserva: true, descricao: "Mesa digitalizadora Wacom Intuos P CTL4100 (NF-e 912373, já com desconto)", categoria: "Equipamento", tipo: "equipamento", valor: 520.21, dataCompra: "2019-09-05", vidaUtilMeses: 60 },
    { id: "desp-das-mei", descricao: "DAS do MEI (contribuição mensal)", categoria: "Impostos (DAS do MEI)", tipo: "mensal", valor: 87.05, dataCompra: "", vidaUtilMeses: 0 },
    { id: "desp-energia-trabalho", estimado: true, descricao: "Energia elétrica do trabalho (PC 8 h/dia + metade dos 2 ventiladores 24 h/dia, a ~R$ 1,00/kWh)", categoria: "Internet e energia", tipo: "mensal", valor: 107, dataCompra: "", vidaUtilMeses: 0 },
    { id: "desp-internet-fibra", estimado: true, descricao: "Internet fibra R$ 99,90/mês (934 Mbps) — 50% para o trabalho (PC no cabo; 3 celulares no Wi-Fi)", categoria: "Internet e energia", tipo: "mensal", valor: 49.95, dataCompra: "", vidaUtilMeses: 0 },
    { id: "desp-servico-2022-11-08", descricao: "Serviço 08/11/2022: limpeza e formatação do PC (NFS-e 11468)", categoria: "Outros", tipo: "equipamento", valor: 180, dataCompra: "2022-11-08", vidaUtilMeses: 12 },
    { id: "desp-servico-2025-12-21", descricao: "Serviço 21/12/2025: limpeza e formatação do PC", categoria: "Outros", tipo: "equipamento", valor: 43.9, dataCompra: "2025-12-21", vidaUtilMeses: 12 },
    { id: "desp-servico-2026-02-09", descricao: "Serviço 09/02/2026: limpeza do PC", categoria: "Outros", tipo: "equipamento", valor: 30, dataCompra: "2026-02-09", vidaUtilMeses: 12 },
    { id: "desp-servico-2026-05-07", descricao: "Serviço 07/05/2026: formatação e instalação do Windows 11 (com limpeza)", categoria: "Outros", tipo: "equipamento", valor: 35, dataCompra: "2026-05-07", vidaUtilMeses: 12 },
    { id: "desp-manutencao-2026-10", descricao: "Manutenção 30/10/2026: limpeza, ajustes, inversão dos coolers, cabo HDMI e extensão de energia curta", categoria: "Outros", tipo: "equipamento", valor: 94.9, dataCompra: "2026-10-30", vidaUtilMeses: 12 },
    { id: "desp-gtx960", estimado: true, descricao: "Placa de vídeo Zotac GTX 960 4 GB", categoria: "Equipamento", tipo: "equipamento", valor: 900, dataCompra: "2017-01-01", vidaUtilMeses: 60 },
    { id: "desp-hdd-seagate-2tb", estimado: true, descricao: "HDD Seagate 2 TB ST2000DM001", categoria: "Equipamento", tipo: "equipamento", valor: 350, dataCompra: "2016-12-01", vidaUtilMeses: 60 },
    { id: "desp-ssd-sa400", descricao: "SSD Kingston SA400 240 GB, usado de notebook (instalado em 14/08/2026 com 99% de vida; hoje 98%)", categoria: "Equipamento", tipo: "equipamento", valor: 309, dataCompra: "2026-08-14", vidaUtilMeses: 60 },
    { id: "desp-teclado-satellite", estimado: true, descricao: "Teclado USB Satellite AK-XP1", categoria: "Equipamento", tipo: "equipamento", valor: 60, dataCompra: "2020-01-01", vidaUtilMeses: 36 },
    { id: "desp-memoria-shopee-2026", descricao: "Memória 8 GB DDR4 Kingston HyperX Fury 2133 (Shopee, Pix)", categoria: "Equipamento", tipo: "equipamento", valor: 221.71, dataCompra: "2026-10-01", vidaUtilMeses: 60 },
    { id: "desp-mouse-vertical-inland", descricao: "Mouse vertical ergonômico Inland Sounds USB, óptico LED, preto", categoria: "Equipamento", tipo: "equipamento", valor: 79.39, dataCompra: "2026-11-15", vidaUtilMeses: 36 },
    { id: "desp-monitor-24p1u", descricao: "Monitor AOC 24P1U 23,8\"", categoria: "Equipamento", tipo: "equipamento", valor: 920, dataCompra: "2020-11-27", vidaUtilMeses: 60 },
    { id: "desp-monitor-m2470", emReserva: true, descricao: "Monitor AOC M2470SWD 23,6\" (valor da NF cancelada: confirmar)", categoria: "Equipamento", tipo: "equipamento", valor: 739, dataCompra: "2020-11-27", vidaUtilMeses: 60 },
    { id: "desp-cabo-usb", descricao: "Cabo extensor USB 3.0 1,8 m", categoria: "Equipamento", tipo: "equipamento", valor: 45, dataCompra: "2020-10-16", vidaUtilMeses: 36 },
    { id: "desp-microfone-c3tech", descricao: "Microfone Gamer C3Tech MI-G10BK (NF-e 1027139)", categoria: "Equipamento", tipo: "equipamento", valor: 56.3, dataCompra: "2023-06-06", vidaUtilMeses: 36 },
  ],
  demandas: [],        // { id, cliente (nome em texto), clienteId?, titulo, data (AAAA-MM-DD), status: "fazer"|"andamento"|"concluida", semana?, categoria? }
  avaliacoesGoogle: [], // { id, data (AAAA-MM-DD), tipo: "positiva"|"negativa", quantidade, cliente (nome em texto) }
  projetosVideo: [],   // { id, nome, cliente, clienteId, ativoId, modulos: [{ id, nome, feitas: [índices das etapas concluídas] }] }
  prospeccaoDias: {},  // { "AAAA-MM-DD": { manual: contatos fora do CRM, feito: bloco concluído } }
  diarioNotas: {},     // { "AAAA-MM-DD": "anotação do dia" }
  diarioMarcas: {},    // { "AAAA-MM-DD": "verde" } (dia organizado)
  cronometroAtivo: null, // { tarefaId, inicio (ISO) }
  modelosOrcamento: [  // { id, nome, descricao, modo, quantidade, valorUnitario }
    { id: "modelo-stories", nome: "5 stories/reels (R$ 40 por peça)", descricao: "Criação de 5 stories/reels para Instagram", modo: "peca", quantidade: 5, valorUnitario: 40 },
  ],
};

DADOS_PADRAO.sementesDespesas = DADOS_PADRAO.despesas.map((d) => d.id);

function hojeISOLocal() { const h = new Date(); return `${h.getFullYear()}-${String(h.getMonth()+1).padStart(2,"0")}-${String(h.getDate()).padStart(2,"0")}`; }

function normalizarDados(dados) {
  const padrao = estruturaClonada(DADOS_PADRAO);
  const completo = { ...padrao, ...dados };
  // mescla profunda das configurações (chaves novas aparecem em bases antigas)
  completo.configuracoes = { ...padrao.configuracoes, ...(dados.configuracoes || {}) };
  completo.configuracoes.acaoB3 = { ...padrao.configuracoes.acaoB3, ...((dados.configuracoes || {}).acaoB3 || {}) };
  ["clientes", "orcamentos", "prospeccoes", "leads", "demandasMensais", "pagamentos", "tarefas", "sessoesTempo", "modelosOrcamento", "despesas", "demandas", "avaliacoesGoogle", "projetosVideo"].forEach((k) => {
    if (!Array.isArray(completo[k])) completo[k] = padrao[k];
  });
  // migração: leads antigos da lista simples de prospecção viram leads do novo sistema (uma vez)
  if (!Array.isArray(dados.leads) && completo.prospeccoes.length) {
    const digitos = (v) => String(v || "").replace(/\D/g, "");
    const zap = (v) => { const n = digitos(v); return n.length >= 10 && n.length <= 11 ? "55" + n : n.length >= 12 && n.length <= 13 ? n : ""; };
    const hoje = new Date(); const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    completo.leads = completo.prospeccoes.map((p) => {
      const contato = String(p.contato || "");
      const whatsapp = zap(contato), email = /@/.test(contato) ? contato : "";
      return {
        id: p.id, perfil: "", nome: p.nome, tipo: p.tipo === "Freelancer parceiro" ? "Social Media" : "Empresa", nicho: "",
        cidade: p.local || "", seguidores: null, publicacoes: null, ultimoPost: "", postsPorSemana: null, curtidasMedias: null, visual: "",
        whatsapp, email, site: "", status: "Novo", proximoContato: "",
        obs: [p.observacao, !whatsapp && !email ? contato : ""].filter(Boolean).join(" · "), capturadoEm: hojeIso,
      };
    });
  }
  // migração: peças das notas fiscais entram uma vez em bases antigas (sem recriar as que foram apagadas depois)
  const jaOferecidas = Array.isArray(dados.sementesDespesas) ? dados.sementesDespesas : [];
  padrao.despesas.forEach((d) => {
    if (!jaOferecidas.includes(d.id) && !completo.despesas.some((x) => x.id === d.id)) completo.despesas.push(d);
  });
  if (!dados.reservaDespesasAplicada) {
    ["desp-monitor-lg-23mp55", "desp-wacom-intuos", "desp-monitor-m2470"].forEach((id) => { const d = completo.despesas.find((x) => x.id === id); if (d) d.emReserva = true; });
  }
  completo.reservaDespesasAplicada = true;
  if (!dados.memoriaKvrRemovida) completo.despesas = completo.despesas.filter((d) => d.id !== "desp-memoria-8gb"); // KVR24N17 não está no PC (conferido via PowerShell)
  completo.memoriaKvrRemovida = true;
  if (!dados.ssdSa400Corrigido) { // valor real do SSD SA400 (antes estimado)
    const velho = completo.despesas.find((d) => d.id === "desp-ssd-sa400"), novo = padrao.despesas.find((d) => d.id === "desp-ssd-sa400");
    if (velho && novo) { delete velho.estimado; Object.assign(velho, novo); }
  }
  completo.ssdSa400Corrigido = true;
  if (!dados.demandasVespor && Array.isArray(window.DEMANDAS_VESPOR_SEED)) { // histórico da planilha entra uma vez como "Concluída"
    window.DEMANDAS_VESPOR_SEED.forEach((x, i) => completo.demandas.push({ id: "vp-" + i, cliente: "Vespor", titulo: x[2], data: x[0] || "", semana: x[1], status: "concluida" }));
  }
  completo.demandasVespor = !!dados.demandasVespor || Array.isArray(window.DEMANDAS_VESPOR_SEED); // sem o arquivo do histórico, tenta de novo na próxima carga
  completo.sementesDespesas = padrao.despesas.map((d) => d.id);
  // ajuste de preço pedido pelo Henrique (16/11/2026): salário desejado, custos reais e horas de dedicação (8h/dia, seg a sex)
  if (!dados.calculadoraAjustada2026) {
    const custoMensalLocal = (d) => (d.emReserva ? 0 : d.tipo === "equipamento" ? (Number(d.valor) || 0) / Math.max(Number(d.vidaUtilMeses) || 60, 1) : Number(d.valor) || 0);
    completo.configuracoes.salarioDesejado = 4000;
    completo.configuracoes.custosFixosMensais = Math.round(completo.despesas.reduce((s, d) => s + custoMensalLocal(d), 0) * 100) / 100;
    completo.configuracoes.horasPagasPorMes = 173; // 8h/dia x 5 dias x ~4,33 semanas/mês
  }
  completo.calculadoraAjustada2026 = true;
  if (!dados.horasAjustadas2026b) { // 16/11/2026: Henrique trabalha quase todo dia, incluindo domingos (menos) e feriados
    completo.configuracoes.horasPagasPorMes = 224; // ~26 dias x 8h + ~4 domingos x 4h
  }
  completo.horasAjustadas2026b = true;
  if (!dados.configPreenchida2026) { // 16/11/2026: Henrique pediu para preencher WhatsApp, nome e meta, e salvar margem de 30% para avulsos
    completo.configuracoes.whatsapp = "44997742036";
    completo.configuracoes.nomeProfissional = "Henrique Designer e Editor de vídeos";
    completo.configuracoes.metaMensal = 4000;
    completo.configuracoes.margemAvulsos = 30;
  }
  completo.configPreenchida2026 = true;
  if (!dados.universidadeVesporSeed2026) { // Universidade Vespor (Vedéks): módulos como demandas comuns, conforme pedido
    completo.demandas.push(
      { id: "vp-mod9", cliente: "Vespor", titulo: "Módulo 9 — Iniciando um Orçamento (Universidade Vespor)", data: hojeISOLocal(), status: "concluida" },
      { id: "vp-mod10", cliente: "Vespor", titulo: "Módulo 10 — Condições Comerciais (Universidade Vespor)", data: hojeISOLocal(), status: "concluida" },
      { id: "vp-mod11", cliente: "Vespor", titulo: "Módulo 11 — Formas de Pagamento (Universidade Vespor)", data: hojeISOLocal(), status: "concluida" },
      { id: "vp-mod12", cliente: "Vespor", titulo: "Módulo 12 — Transporte e Frete (Universidade Vespor): substituir texto genérico do exercício por resumo explicativo", data: hojeISOLocal(), status: "fazer" }
    );
  }
  completo.universidadeVesporSeed2026 = true;
  if (!dados.categoriasVesporAplicadas2026 && window.CATEGORIA_POR_TITULO_VESPOR) { // categorias (Arte, Vídeo/Áudio, Suporte, Revisão) do histórico de atividades
    completo.demandas.forEach((d) => { if (!d.categoria && window.CATEGORIA_POR_TITULO_VESPOR[d.titulo]) d.categoria = window.CATEGORIA_POR_TITULO_VESPOR[d.titulo]; });
  }
  completo.categoriasVesporAplicadas2026 = true;
  if (!dados.avaliacoesGoogleSeed2026 && window.AVALIACOES_GOOGLE_SEED) { // ponto de partida: avaliações do Google já respondidas, extraídas do histórico
    window.AVALIACOES_GOOGLE_SEED.forEach((x, i) => completo.avaliacoesGoogle.push({ id: "av-" + i, data: x[0], tipo: x[1], quantidade: x[2] }));
  }
  completo.avaliacoesGoogleSeed2026 = true;
  if (!dados.mod9Corrigido2026) { // Henrique avisou: Módulo 9 ainda está em edição, não concluído
    const m9 = completo.demandas.find((d) => d.id === "vp-mod9");
    if (m9) { m9.status = "andamento"; m9.data = hojeISOLocal(); }
  }
  completo.mod9Corrigido2026 = true;
  if (!dados.vesporModulosAtualizados2026) { // Henrique: módulos 9, 10 e 11 ainda em edição (arquivos diferentes); faltam 13, 14 e 15 para fechar o projeto
    ["vp-mod9", "vp-mod10", "vp-mod11"].forEach((id) => { const m = completo.demandas.find((d) => d.id === id); if (m) { m.status = "andamento"; m.data = hojeISOLocal(); } });
    completo.demandas.push(
      { id: "vp-mod13", cliente: "Vespor", titulo: "Módulo 13 — Boas Práticas (Universidade Vespor)", data: hojeISOLocal(), status: "fazer" },
      { id: "vp-mod14", cliente: "Vespor", titulo: "Módulo 14 — Erros Mais Comuns (Universidade Vespor)", data: hojeISOLocal(), status: "fazer" },
      { id: "vp-mod15", cliente: "Vespor", titulo: "Módulo 15 — Encerramento (Universidade Vespor)", data: hojeISOLocal(), status: "fazer" }
    );
  }
  completo.vesporModulosAtualizados2026 = true;
  if (!dados.avaliacoesClienteVespor2026) { // avaliações do histórico pertencem ao cliente Vespor (marca Varejocar)
    completo.avaliacoesGoogle.forEach((a) => { if (!a.cliente) a.cliente = "Vespor"; });
  }
  completo.avaliacoesClienteVespor2026 = true;
  if (!dados.pagamentosVespor2026) { // histórico de pagamentos da Vespor (cliente fixo R$ 3.000/mês), informado pelo Henrique
    const PAGAMENTOS_VESPOR_2026 = ["2026-01-05", "2026-02-02", "2026-03-02", "2026-04-01", "2026-05-04", "2026-06-01", "2026-07-01", "2026-08-03", "2026-09-01", "2026-10-01", "2026-11-05"];
    let cliente = completo.clientes.find((c) => (c.nome || "").toLowerCase().includes("vespor"));
    if (!cliente) {
      cliente = { id: "cliente-vespor-seed", nome: "Vespor", contato: "", cnpj: "", razaoSocial: "", capitalSocial: 0, etapaFunil: "Ativos", demanda: "Cliente fixo mensal (Vespor Automotive / Varejocar)", proximoContato: "", foto: "", historicoFinanceiro: [], notas: [], criadoEm: hojeISOLocal() };
      completo.clientes.push(cliente);
    }
    cliente.historicoFinanceiro = cliente.historicoFinanceiro || [];
    PAGAMENTOS_VESPOR_2026.forEach((data) => {
      if (!cliente.historicoFinanceiro.some((h) => (h.data || "").slice(0, 10) === data)) {
        cliente.historicoFinanceiro.push({ data, valor: 3000, descricao: "Pagamento mensal fixo (Vespor)" });
      }
    });
    cliente.notas = cliente.notas || [];
    if (!cliente.notas.some((n) => n.texto.includes("MEI"))) {
      cliente.notas.push({ id: "nota-vespor-mei", data: new Date().toISOString(), texto: "Cliente fixo desde a abertura do MEI (07/08/2023). Só há datas exatas de pagamento a partir de 2026 — pedir as de 2023–2025 se quiser no histórico." });
    }
    if (!completo.configuracoes.clienteFixoId) completo.configuracoes.clienteFixoId = cliente.id;
  }
  completo.pagamentosVespor2026 = true;
  if (!dados.atividadesVespor16a17Nov2026) { // atividades de 16 e 17/11 informadas pelo Henrique (avaliações Google Varejocar)
    completo.demandas.push(
      { id: "vp-16nov-1", cliente: "Vespor", titulo: "Verificação de avaliações pendentes de resposta no Google Meu Negócio - Varejocar: 40 avaliações verificadas, a maioria positiva mas a minoria com alguma reclamação", data: "2026-11-16", status: "concluida", categoria: "Suporte" },
      { id: "vp-16nov-2", cliente: "Vespor", titulo: "Respondendo avaliações Google Meu Negócio - Varejocar: contagem de 16/11, 35 respostas positivas concluídas", data: "2026-11-16", status: "concluida", categoria: "Suporte" },
      { id: "vp-16nov-3", cliente: "Vespor", titulo: "Levantamento das avaliações negativas recentes no Google Meu Negócio - Varejocar (4 avaliações negativas recentes)", data: "2026-11-16", status: "concluida", categoria: "Suporte" },
      { id: "vp-16nov-4", cliente: "Vespor", titulo: "Avaliação negativa — Robson Vicentini, 2 estrelas (há 7 semanas): atendimento na conveniência (Espaço Café) — atendente desatenta, no celular, sem trazer cardápio", data: "2026-11-16", status: "concluida", categoria: "Revisão" },
      { id: "vp-16nov-5", cliente: "Vespor", titulo: "Avaliação negativa — William Pernia, 1 estrela (há 3 semanas): falta de agendamento no autocenter, difícil de ser atendido no fim do dia, interação ruim com funcionário", data: "2026-11-16", status: "concluida", categoria: "Revisão" },
      { id: "vp-16nov-6", cliente: "Vespor", titulo: "Avaliação negativa — Leonardo Piovesam, 1 estrela (há 3 semanas): demora no atendimento pelo WhatsApp (mais de 1h sem resposta)", data: "2026-11-16", status: "concluida", categoria: "Revisão" },
      { id: "vp-16nov-7", cliente: "Vespor", titulo: "Avaliação 1 estrela de Nei Jose (provável engano): texto totalmente positivo, elogia preços e profissionais — parece erro na marcação das estrelas", data: "2026-11-16", status: "concluida", categoria: "Revisão" },
      { id: "vp-17nov-1", cliente: "Vespor", titulo: "Respondendo avaliações Google Meu Negócio - Varejocar: contagem de 17/11, 4 respostas positivas concluídas", data: "2026-11-17", status: "concluida", categoria: "Suporte" }
    );
  }
  if (!dados.atividadesVespor23a24Nov2026) { // atividades de 23 e 24/11 informadas pelo Henrique (semana 35)
    const rh = "Atualização de arte para vaga de trabalho - RH Vespor - Novo formato estilo IA - Setor/Função: ";
    completo.demandas.push(
      { id: "vp-23nov-1", cliente: "Vespor", titulo: "Download do Filme: O Discurso do Rei - Projeto do RH com os Gerentes comerciais", data: "2026-11-23", status: "concluida", categoria: "Vídeo/Áudio" },
      { id: "vp-23nov-2", cliente: "Vespor", titulo: "Subindo o arquivo do vídeo no drive online (Nuvem) - Filme: O Discurso do Rei - Projeto Gerentes comerciais", data: "2026-11-23", status: "concluida", categoria: "Vídeo/Áudio" },
      { id: "vp-23nov-3", cliente: "Vespor", titulo: "Gerando link online para compartilhamento - Filme: O Discurso do Rei - Projeto Gerentes comerciais", data: "2026-11-23", status: "concluida", categoria: "Suporte" },
      { id: "vp-23nov-4", cliente: "Vespor", titulo: "Levantamento de quantas avaliações positivas estão sem resposta no momento: 6 avaliações positivas (Marcelo Amaral, Diego verifiano, Jefferson kramin, Vitoria Regina, José Fechio, Wesley Possari)", data: "2026-11-23", status: "concluida", categoria: "Suporte" },
      { id: "vp-24nov-1", cliente: "Vespor", titulo: rh + "Administrativo (Filial)", data: "2026-11-24", status: "concluida", categoria: "Arte" },
      { id: "vp-24nov-2", cliente: "Vespor", titulo: rh + "(a definir) (Filial)", data: "2026-11-24", status: "concluida", categoria: "Arte" },
    );
  }
  completo.atividadesVespor23a24Nov2026 = true;
  if (!dados.atividadesVespor17a18Nov2026) { // completa 17 e 18/11 conforme a Planilha de Desempenho
    const v = (id, data, titulo, categoria) => ({ id, cliente: "Vespor", titulo, data, status: "concluida", categoria });
    completo.demandas.push(
      v("vp-17nov-2", "2026-11-17", "Criando texto resposta para as 3 avaliações negativas que temos atualmente, vou apresentar para Gisele em breve.", "Suporte"),
      v("vp-17nov-3", "2026-11-17", "Organização e separação do vídeo motivacional e mensagem motivacional para essa semana atual nº34", "Vídeo/Áudio"),
      v("vp-17nov-4", "2026-11-17", "Preparar rascunho da arte - Feriado da consciência negra 20/11", "Arte"),
      v("vp-18nov-1", "2026-11-18", "Confirmar com a Vanessa RH se terá vídeo motivacional sendo exibido devido o feriado de consciência negra no Brasil (20/11)", "Vídeo/Áudio"),
      v("vp-18nov-2", "2026-11-18", "Decupagem do vídeo motivacional para esta quinta-feira (amanhã), adiantamento devido o feriado de sexta se for aprovado esse adiantamento.", "Vídeo/Áudio"),
      v("vp-18nov-3", "2026-11-18", "Após alinhamento com a Vanessa RH, ficou definido que o vídeo motivacional editado essa semana será exibido na semana que vem nas filiais.", "Suporte"),
      v("vp-18nov-4", "2026-11-18", "Finalização da edição do vídeo motivacional, inclusão de cenas e trilha sonora no final.", "Vídeo/Áudio"),
      v("vp-18nov-5", "2026-11-18", "Exportação do vídeo motivacional - VideoMot27Nov26_TudoDandoCerto (Tema: Acreditar que os planos e objetivos já vão dar certo antes mesmo de serem iniciados)", "Vídeo/Áudio"),
      v("vp-18nov-6", "2026-11-18", "Subindo o arquivo de vídeo no Dropbox online, gerando o link para compartilhamento nas filiais amanhã (vídeo será exibido semana que vem para as equipes)", "Suporte"),
      v("vp-18nov-7", "2026-11-18", "Criação da mensagem motivacional para leitura após o vídeo.", "Arte"),
      v("vp-18nov-8", "2026-11-18", "Envio do link online do vídeo motivacional e mensagem motivacional para aprovação - Vanessa RH", "Suporte"));
  }
  completo.atividadesVespor17a18Nov2026 = true;
  if (!dados.atividadeVespor18Nov9 && !completo.demandas.some((d) => d.id === "vp-18nov-9")) {
    completo.demandas.push({ id: "vp-18nov-9", cliente: "Vespor", titulo: "Lançamento do vídeo motivacional via Dropbox nas TVs das filiais", data: "2026-11-18", status: "concluida", categoria: "Suporte" });
  }
  completo.atividadeVespor18Nov9 = true;
  if (!dados.urgenciaFilmeRh25Nov2026 && !completo.demandas.some((x) => x.id === "vp-urg-25nov-filme")) {
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    completo.demandas.push({ id: "vp-urg-25nov-filme", cliente: "Vespor", clienteId: vp ? vp.id : undefined, titulo: "URGENTE — Trocar cenas do filme (projeto RH com os gerentes): RH pediu a troca; refazer o arquivo no Drive e manter o link compartilhado", data: "2026-11-25", planejadaPara: "2026-11-25", status: "andamento", categoria: "Revisão", prioridade: "alta", urgente: true });
  }
  completo.urgenciaFilmeRh25Nov2026 = true;
  if (!dados.sipat2026) { // pedido do RH: artes da SIPAT 2026 (impressão e TV). O briefing completo é colado pelo Henrique no campo Briefing
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    const base = { cliente: "Vespor", clienteId: vp ? vp.id : undefined, data: "2026-12-04", planejadaPara: "2026-12-04", status: "fazer", categoria: "Arte", prioridade: "alta", campanha: "SIPAT 2026" };
    completo.demandas.push(
      { ...base, id: "vp-sipat-1", titulo: "Criar arte da programação das palestras para impressão", formatos: ["Impressão"] },
      { ...base, id: "vp-sipat-2", titulo: "Criar arte da programação das palestras para exibir na TV da filial", formatos: ["TV"] });
  }
  completo.sipat2026 = true;
  if (!dados.projetoTreinamentoVespor && !completo.projetosVideo.length) { // projeto de vídeos de treinamento: cada módulo segue as etapas de produção
    const mods = completo.demandas.filter((d) => /^Módulo \d+ — /.test(d.titulo || "") && /vespor/i.test(d.cliente || ""))
      .sort((a, b) => parseInt(a.titulo.match(/\d+/)[0], 10) - parseInt(b.titulo.match(/\d+/)[0], 10));
    if (mods.length) {
      const cli = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
      const abertos = mods.filter((d) => d.status !== "concluida");
      completo.projetosVideo.push({ id: "pj-treinamento-vespor", nome: "Treinamento Vespor", cliente: "Vespor", clienteId: cli ? cli.id : undefined,
        foco: true, rotulo: "Módulo", ativoId: (abertos[0] || mods[0]).id, modulos: mods.map((d) => ({ id: d.id, nome: d.titulo.replace(/\s*\(Universidade Vespor\)/, ""), feitas: d.status === "concluida" ? [0, 1, 2, 3, 4, 5, 6] : [] })) });
    }
  }
  completo.projetoTreinamentoVespor = true;
  if (!dados.projetosHub2026) { // prazos, progresso dos módulos 10–15 e novos projetos da Vespor (informados pelo Henrique)
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    const base = { cliente: "Vespor", clienteId: vp ? vp.id : undefined, foco: false };
    const tre = completo.projetosVideo.find((p) => p.id === "pj-treinamento-vespor");
    if (tre) {
      if (!tre.prazo) tre.prazo = "2026-10-30"; // cronograma do gestor
      const marca = (id, feitas) => { const m = tre.modulos.find((x) => x.id === id); if (m && !(m.feitas || []).length) m.feitas = feitas; };
      ["vp-mod10", "vp-mod11"].forEach((id) => marca(id, [0, 1, 2, 3])); // roteiro, locução, tratamento e inserção na edição; falta gravar as telas
      ["vp-mod12", "vp-mod13", "vp-mod14", "vp-mod15"].forEach((id) => marca(id, [0])); // só o roteiro
    }
    if (!completo.projetosVideo.some((p) => p.id === "pj-protheus")) {
      completo.projetosVideo.push({ ...base, id: "pj-protheus", nome: "Protheus", rotulo: "Módulo", prazo: "2026-11-30", modulos: [{ id: "protheus-1", nome: "Módulo Protheus (detalhar os itens)", feitas: [] }], ativoId: "protheus-1" });
    }
    if (!completo.projetosVideo.some((p) => p.id === "pj-vespor-pro")) {
      completo.projetosVideo.push({ ...base, id: "pj-vespor-pro", nome: "Vespor PRO — atualização B2B", rotulo: "Item",
        etapas: ["Roteiro", "Locução (IA de voz)", "Tratar e refinar a locução", "Gravar a tela (usuário de teste)", "Editar as gravações", "Trilha sonora", "Textos, animações e transições"],
        modulos: [{ id: "vpro-cadastro", nome: "Nova tela de cadastro", feitas: [] }, { id: "vpro-pix", nome: "Novo formulário de pagamento PIX", feitas: [] }], ativoId: "vpro-cadastro" });
    }
  }
  completo.projetosHub2026 = true;
  if (!dados.rotinasHub2026) { // rotina diária das avaliações do Google (dias úteis) e envio da SIPAT para aprovação do RH
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    const dt = new Date(); while (dt.getDay() === 0 || dt.getDay() === 6) dt.setDate(dt.getDate() + 1);
    const primeiroUtil = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const base = { cliente: "Vespor", clienteId: vp ? vp.id : undefined, categoria: "Suporte", status: "fazer" };
    if (!completo.demandas.some((d) => d.id === "rot-avaliacoes-varejocar")) {
      completo.demandas.push({ ...base, id: "rot-avaliacoes-varejocar", titulo: "Responder avaliações Google Meu Negócio — Varejocar", data: primeiroUtil, planejadaPara: primeiroUtil, prioridade: "media", etiquetas: ["avaliacoes"],
        recorrencia: { tipo: "diaria", intervalo: 1, uteis: true }, registraAvaliacoes: true, avaliacoesLoja: "Varejocar" });
    }
    if (!completo.demandas.some((d) => d.id === "vp-sipat-3")) {
      completo.demandas.push({ ...base, id: "vp-sipat-3", titulo: "Enviar as artes e listas da SIPAT para o RH aprovar", data: hojeISOLocal(), planejadaPara: hojeISOLocal(), prioridade: "alta", campanha: "SIPAT 2026" });
    }
  }
  completo.rotinasHub2026 = true;
  if (!dados.rotinaMotivacional2026) { // vídeo motivacional semanal da Vespor (exibido na sexta): quarta = criação, quinta = aprovação e lançamento nas TVs
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    const proximo = (dow) => { const dt = new Date(); while (dt.getDay() !== dow) dt.setDate(dt.getDate() + 1); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`; };
    const rot = (id, dow, titulo, categoria) => {
      if (completo.demandas.some((d) => d.id === id)) return;
      const data = proximo(dow);
      completo.demandas.push({ id, cliente: "Vespor", clienteId: vp ? vp.id : undefined, titulo, data, planejadaPara: data, status: "fazer", categoria, prioridade: "media",
        campanha: "Vídeo motivacional", etiquetas: ["motivacional"], recorrencia: { tipo: "semanal", intervalo: 1, dow } });
    };
    rot("rot-mot-qua-edicao", 3, "Vídeo motivacional da semana: decupagem e edição", "Vídeo/Áudio");
    rot("rot-mot-qua-mensagem", 3, "Mensagem motivacional para leitura após o vídeo", "Arte");
    rot("rot-mot-qui-finalizar", 4, "Finalizar e exportar o vídeo motivacional", "Vídeo/Áudio");
    rot("rot-mot-qui-aprovacao", 4, "Enviar vídeo e mensagem para aprovação da Vanessa RH", "Suporte");
    rot("rot-mot-qui-lancamento", 4, "Lançar o vídeo motivacional nas TVs de todas as filiais (Dropbox)", "Suporte");
  }
  completo.rotinaMotivacional2026 = true;
  if (!dados.petshopPreparacao2026) { // o trabalho com o petshop (iFood + Mercado Livre, por % do lucro) só começa em jan/2027: tarefas de preparação em dezembro
    const t = (n, data, titulo, detalhe) => ({ id: "pet-prep-" + n, cliente: "Petshop (preparação)", titulo, data, planejadaPara: data, status: "fazer", prioridade: "media", etiquetas: ["petshop"], detalhe });
    [t(1, "2026-12-14", "Definir por escrito o que é “lucro” e a minha parte (50%)", "Vendas − custo dos produtos − taxas da plataforma − frete − anúncios. Escrever em poucas linhas e guardar na aba Parceria do cliente."),
     t(2, "2026-12-16", "Fazer um modelo de acordo simples da parceria", "Lucro, % da minha parte, quem paga anúncios, prazo de pagamento, relatório mensal, acessos, duração e aviso prévio."),
     t(3, "2026-12-17", "Estudar o iFood (painel, cardápio, taxas e repasses)", "Entender como a loja aparece, as taxas cobradas, promoções e quando o dinheiro cai."),
     t(4, "2026-12-21", "Estudar o Mercado Livre (anúncios, reputação, envios e tarifas)", "Entender tipos de anúncio, tarifas, reputação do vendedor e como o envio é pago."),
     t(5, "2026-12-28", "Reunião com o dono: lucro, acessos e data de início", "Fechar a definição de lucro, pedir acessos como colaborador e combinar o piloto."),
     t(6, "2026-12-30", "Confirmar acessos e metas do 1º mês", "Testar os logins, anotar o ponto de partida (vendas, reputação) e definir a meta de janeiro.")]
      .forEach((d) => { if (!completo.demandas.some((x) => x.id === d.id)) completo.demandas.push(d); });
  }
  completo.petshopPreparacao2026 = true;
  completo.atividadesVespor16a17Nov2026 = true;
  if (!dados.clientesPastas2026) { // 07/12/2026: clientes encontrados na pasta D:\Clientes entram uma vez (etapa e resumo tirados dos arquivos); ajuste à vontade
    const PASTAS = [["Supermercado Brilhante", "Supermercado Brilhante", "Inativos", "Resumo da pasta D:\\Clientes\\Supermercado Brilhante — Tentativa de prospecção que não deu certo. Abr–dez/2026: posts de feed e story de ofertas, story \"Operação Fecha Mês\" e arte de vaga de auxiliar de padaria. Pasta com a planilha \"Análise possível cliente\"."], ["Olivetree", "Olivetree", "Ativos", "Resumo da pasta D:\\Clientes\\Olivetree — Set–out/2026: vídeos de produtos de skincare no Premiere (Madagascar Centella Ampoule Skin1004, amaciante para remoção de cravos e sebo), com linhas ARENCIA, CENTELLA e MEDICUBE em preparação."], ["PetShop Agro Tech", "PetShop AgroTech", "Ativos", "Resumo da pasta D:\\Clientes\\PetShop Agro Tech — Jun–out/2026: série de 10 stories (apresentação, localização, rações, pesca, agro, brinquedos, medicamentos, dica de saúde), 5 stories de promoção de ração, cartão de visita, artes para Facebook e iFood e orçamento de serviços. Pasta de setembro marcada como \"standby – já pagou\"."], ["Barbearia MustacheFratello", "Barbearia Mustache Fratello", "Ativos", "Resumo da pasta D:\\Clientes\\Barbearia MustacheFratello — Out/2026: vídeo \"Tour pela barbearia\"."], ["Dayana Cristina Oliveira Mello", "Dayana Cristina Oliveira Mello", "Inativos", "Resumo da pasta D:\\Clientes\\Dayana Cristina Oliveira Mello — Mar–jul/2026: tratamento e montagem de fotos (modelo com colar, fotos de família), com PSD e fotos de referência."], ["Giselle Zampieri - Social Media", "Giselle Zampieri (Social Media)", "Inativos", "Resumo da pasta D:\\Clientes\\Giselle Zampieri - Social Media — Fev–mai/2025: informativo A5, adesivo, faixa com LED, etiqueta para bolsa, tratamento de foto, arte de vestido e trilha de som. Arquivos de impressão (.ai e .pdf)."], ["Panificadora Luz da Vida", "Panificadora Luz da Vida", "Inativos", "Resumo da pasta D:\\Clientes\\Panificadora Luz da Vida — Jun/2026: anúncio \"Estamos contratando\" (balconista) em feed e story, anúncio da padaria e brinde."], ["Paulo Roberto Viscardi", "Paulo Roberto Viscardi", "Inativos", "Resumo da pasta D:\\Clientes\\Paulo Roberto Viscardi — Trabalhos de 2025 e 2026 (último arquivo em jan/2026). Pasta com banco de fontes, ícones, texturas, imagens e PSDs."], ["PontoCor", "PontoCor", "Inativos", "Resumo da pasta D:\\Clientes\\PontoCor — Mai/2026: arte \"Contrata-se motoboy\"."], ["Regina Almeida 🌹 Agência de Marketing Digital NEUARTO", "Regina Almeida (Agência NEUARTO)", "Inativos", "Resumo da pasta D:\\Clientes\\Regina Almeida 🌹 Agência de Marketing Digital NEUARTO — Set/2025–mai/2026: logomarca da NEUARTO (.ai, .svg, .pdf, .png), ícones e fontes e artes de 2026 em PSD e JPEG."], ["Sol Gerente - Viveiro Piatã", "Viveiro Piatã (Sol Gerente)", "Inativos", "Resumo da pasta D:\\Clientes\\Sol Gerente - Viveiro Piatã — Jul–set/2025: fotos, logo do viveiro, referências de portfólio e vídeo de divulgação do Mega Outlet (After Effects)."], ["ViscardiAngelica", "Angelica Viscardi (Door Grill)", "Inativos", "Resumo da pasta D:\\Clientes\\ViscardiAngelica — Mar/2026: catálogo de produtos da Door Grill (portas térmicas e churrasqueiras rotativas), logo e perfil do Instagram."]];
    PASTAS.forEach(([pasta, nome, etapa, resumo]) => {
      const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
      if (completo.clientes.some((c) => { const a = norm(c.nome), b = norm(nome); return a && b && (a === b || a.includes(b) || b.includes(a)); })) return;
      completo.clientes.push({ id: "cli-pasta-" + pasta.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), nome, contato: "", cnpj: "", razaoSocial: "", capitalSocial: 0, etapaFunil: etapa,
        demanda: "", proximoContato: "", foto: "", historicoFinanceiro: [], pendencias: [], pasta: "D:\\Clientes\\" + pasta,
        notas: [{ id: "nota-pasta-" + pasta.length + "-" + nome.length, data: new Date().toISOString(), texto: resumo }], criadoEm: new Date().toISOString() });
    });
  }
  completo.clientesPastas2026 = true;
  if (!dados.brilhanteProspeccao2026) { // 07/12/2026: Henrique avisou que o Supermercado Brilhante foi tentativa de prospecção e não fechou
    const sb = completo.clientes.find((c) => c.id === "cli-pasta-supermercado-brilhante");
    if (sb) {
      sb.etapaFunil = "Inativos";
      const nota = (sb.notas || []).find((n) => /^Resumo da pasta/.test(n.texto || ""));
      if (nota) nota.texto = "Resumo da pasta D:\\Clientes\\Supermercado Brilhante — Tentativa de prospecção que não deu certo. Abr–dez/2026: posts de feed e story de ofertas, story \"Operação Fecha Mês\" e arte de vaga de auxiliar de padaria. Pasta com a planilha \"Análise possível cliente\".";
    }
  }
  completo.brilhanteProspeccao2026 = true;
  if (!dados.petshopAgroTechLigado2026) { // 07/12/2026: Henrique confirmou que o PetShop Agro Tech é o petshop da proposta de iFood e Mercado Livre
    const pa = completo.clientes.find((c) => c.id === "cli-pasta-petshop-agro-tech");
    if (pa) {
      completo.demandas.forEach((d) => { if (!d.clienteId && /petshop/i.test(d.cliente || "")) d.clienteId = pa.id; });
      pa.notas = pa.notas || [];
      pa.notas.push({ id: "nota-petshop-proposta", data: new Date().toISOString(), texto: "Proposta (dez/2026): gerir a conta do iFood (a criar) e do Mercado Livre. Começa em jan/2027; combinado de 50% do lucro. Em dezembro: tarefas de preparação." });
    }
  }
  completo.petshopAgroTechLigado2026 = !!completo.clientes.find((c) => c.id === "cli-pasta-petshop-agro-tech") || !!dados.petshopAgroTechLigado2026;
  if (!dados.jornadaVespor2026) { // 07/12/2026: Protheus é um bloco dentro de "A Jornada Vespor Automotive", como o Vedex (módulos 10 a 15)
    const tre = completo.projetosVideo.find((p) => p.id === "pj-treinamento-vespor");
    if (tre) {
      tre.nome = "A Jornada Vespor Automotive";
      tre.modulos.forEach((m) => { if (/^Módulo (1[0-5])\b/.test(m.nome || "")) m.bloco = "Vedex"; });
      const pr = completo.projetosVideo.find((p) => p.id === "pj-protheus");
      if (pr) {
        pr.modulos.forEach((m) => { if (!tre.modulos.some((x) => x.id === m.id)) tre.modulos.push({ ...m, bloco: "Protheus", prazo: pr.prazo }); });
        completo.projetosVideo = completo.projetosVideo.filter((p) => p.id !== "pj-protheus");
      }
      completo.demandas.forEach((d) => { if (d.campanha === "Treinamento Vespor") d.campanha = tre.nome; });
    }
  }
  completo.jornadaVespor2026 = true;
  if (!dados.nomePetshop2026) { // 07/12/2026: o nome da loja é "PetShop AgroTech" (a pasta no computador continua "PetShop Agro Tech")
    const pa = completo.clientes.find((c) => c.id === "cli-pasta-petshop-agro-tech");
    if (pa) pa.nome = "PetShop AgroTech";
  }
  completo.nomePetshop2026 = true;
  if (!dados.nomePetshopTarefas2026) { // as tarefas de preparação mostravam "Petshop (preparação)": passam a usar o nome do cliente
    const pa = completo.clientes.find((c) => c.id === "cli-pasta-petshop-agro-tech");
    if (pa) completo.demandas.forEach((d) => { if (d.clienteId === pa.id && /^petshop/i.test(d.cliente || "")) d.cliente = pa.nome; });
  }
  completo.nomePetshopTarefas2026 = true;
  if (!dados.emFoco2026) { // 20/12/2026: bloco "Em foco" do Painel. Tutorial Pix em 3 vídeos (gravação espera o Lucas, volta 05/01/2027), vídeo de ano novo e módulo 10 do Vedex como foco da Jornada
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    const pro = completo.projetosVideo.find((p) => p.id === "pj-vespor-pro");
    const pix = pro && pro.modulos.find((m) => m.id === "vpro-pix");
    if (pro && pix && !(pix.feitas || []).length && !pro.modulos.some((m) => m.id === "vpro-pix-1")) {
      const i = pro.modulos.indexOf(pix);
      pro.modulos.splice(i, 1, ...[["vpro-pix-1", "Vídeo 1: frete e boleto"], ["vpro-pix-2", "Vídeo 2: pagamento com Pix"], ["vpro-pix-3", "Vídeo 3: cancelar a cobrança Pix"]].map(([id, nome]) => ({ id, nome, feitas: [0] }))); // roteiros finalizados em 14/12
      pro.ativoId = "vpro-pix-1";
    }
    if (pro && !pro.bloqueios) pro.bloqueios = [{ etapa: "Gravar a tela (usuário de teste)", motivo: "Lucas (Venda-Direta) volta em 05/01/2027. Enquanto isso, falar com Rodrigo ou Matheus Felipe", ate: "2027-01-05" }];
    if (!completo.projetosVideo.some((p) => p.id === "pj-ano-novo")) {
      completo.projetosVideo.push({ id: "pj-ano-novo", nome: "Vídeo de Ano Novo", cliente: "Vespor", clienteId: vp ? vp.id : undefined, rotulo: "Vídeo",
        etapas: ["Alinhar o material com o Renato (Comercial)", "Decupagem", "Edição", "Mensagem para leitura", "Aprovação (Vanessa RH)", "Lançar nas TVs das filiais"],
        modulos: [{ id: "ano-novo-1", nome: "Vídeo de ano novo (sugestão do Renato, Comercial)", feitas: [] }], ativoId: "ano-novo-1" });
    }
    const jor = completo.projetosVideo.find((p) => p.id === "pj-treinamento-vespor");
    const m10 = jor && jor.modulos.find((m) => /^Módulo 10\b/.test(m.nome || ""));
    if (m10) jor.ativoId = m10.id;
  }
  completo.emFoco2026 = true;
  if (!dados.solicitantes2026) { // 21/12/2026: quem pediu (Comercial, Venda Direta, RH) e o pedido de sexta 17h30 que cai na segunda
    const quem = { "pj-treinamento-vespor": "Comercial", "pj-vespor-pro": "Venda Direta", "pj-ano-novo": "Comercial" };
    completo.projetosVideo.forEach((pj) => { if (quem[pj.id] && !pj.solicitante) pj.solicitante = quem[pj.id]; });
    completo.demandas.forEach((d) => {
      if (d.solicitante) return;
      const pj = completo.projetosVideo.find((p) => p.modulos.some((m) => m.id === d.id) || p.nome === d.campanha);
      if (pj && pj.solicitante) d.solicitante = pj.solicitante;
      else if (/sipat|motivacional|vanessa|\bRH\b/i.test((d.titulo || "") + " " + (d.campanha || ""))) d.solicitante = "RH";
    });
    const vp = completo.clientes.find((c) => /vespor/i.test(c.nome || ""));
    if (!completo.demandas.some((d) => d.id === "dem-tv-frases-2112")) {
      completo.demandas.push({ id: "dem-tv-frases-2112", cliente: "Vespor", clienteId: vp ? vp.id : undefined, titulo: "Arte para as TVs das filiais: novas frases motivacionais", data: "2026-12-21", planejadaPara: "2026-12-21", status: "fazer", categoria: "Arte", prioridade: "alta", solicitante: "RH", recebidaEm: "2026-12-18T17:30", criadaEm: "2026-12-18" });
    }
  }
  completo.solicitantes2026 = true;
  // migração: etapas renomeadas ("Em andamento" -> "Ativos", "Entregue" -> "Inativos")
  completo.clientes.forEach((c) => {
    if (c.etapaFunil === "Em andamento") c.etapaFunil = "Ativos";
    if (c.etapaFunil === "Entregue") c.etapaFunil = "Inativos";
  });
  return completo;
}

function carregarDados() {
  try {
    const bruto = localStorage.getItem(CHAVE_DADOS);
    if (!bruto) return normalizarDados({});
    const dados = JSON.parse(bruto);
    const completo = normalizarDados(dados);
    return completo;
  } catch (e) {
    console.error("Erro ao carregar dados, usando padrão.", e);
    // guarda uma cópia dos dados originais para não perdê-los se o próximo salvamento sobrescrever
    try { localStorage.setItem(CHAVE_DADOS + "_backup_erro", localStorage.getItem(CHAVE_DADOS) || ""); } catch {}
    return estruturaClonada(DADOS_PADRAO);
  }
}

function salvarDados(dados) {
  try {
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(dados));
    atualizarStatusSalvamento("💾 Dados salvos localmente — " + new Date().toLocaleTimeString("pt-BR"));
    if (typeof agendarSincronizacaoComDrive === "function") agendarSincronizacaoComDrive();
    return true;
  } catch (e) {
    console.error("Erro ao salvar dados.", e);
    atualizarStatusSalvamento("⚠️ Erro ao salvar dados");
    return false;
  }
}

function atualizarStatusSalvamento(texto) {
  const el = document.getElementById("status-drive");
  if (!el) return;
  // erros aparecem como estão; o resto reflete o estado real do Drive
  el.textContent = texto.startsWith("⚠️") || typeof statusGeralDrive !== "function" ? texto : statusGeralDrive();
}

function estruturaClonada(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function exportarBackupJSON() {
  const dados = carregarDados();
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `crm-freelancer-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importarBackupJSON(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = (e) => {
      try {
        const dados = JSON.parse(e.target.result);
        salvarDados(dados);
        resolve(dados);
      } catch (err) {
        reject(err);
      }
    };
    leitor.onerror = reject;
    leitor.readAsText(arquivo);
  });
}

// Estado global em memória, carregado uma vez e mantido em sincronia com o localStorage
let ESTADO = carregarDados();

function atualizarEstado(mutador) {
  mutador(ESTADO);
  salvarDados(ESTADO);
}
