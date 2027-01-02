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
    salarioDesejado: 3000,
    custosFixosMensais: 500,
    horasPagasPorMes: 100,
    limiteMeiAnual: 81000,
    clienteFixoMensal: 0,
    acaoB3: { ticker: "", percentualReserva: 10, valorMinimo: 25, valorMaximo: 60 }, // reserva ajustada à faixa [mín, máx]
    prospeccaoDiaria: { ativa: true, minutos: 45, metaContatos: 5, horario: "08:30" }, // bloco protegido de prospecção
    nomeProfissional: "",
    whatsapp: "",             // só números, com DDD (ex: 11999999999)
    validadeOrcamentoDias: 7,
    leadSeguidoresMin: 500,   // faixa ideal de seguidores para o score dos leads
    leadSeguidoresMax: 20000,
    diasFollowUp: 3,          // dias sem resposta para alertar um orçamento enviado
    metaMensal: 0,            // meta de faturamento mensal (0 = sem meta)
    diaPagamentoFixo: 5,      // dia do mês em que o cliente fixo costuma pagar
    dasPagos: [],             // meses (AAAA-MM) com DAS já pago
    categoriasPessoal: ["Casa", "Saúde", "Burocracia", "Finanças", "Família", "Estudos"],
    cidade: "",              // sua cidade (contratos, recibos e mensagem de prospecção)
    feriadosLocais: [],      // feriados municipais "MM-DD" (contam como dia não útil)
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
  despesas: [],        // { id, descricao, categoria, tipo: "mensal"|"equipamento", valor, dataCompra, vidaUtilMeses }
  demandas: [],        // { id, cliente (nome em texto), clienteId?, titulo, data (AAAA-MM-DD), status: "fazer"|"andamento"|"concluida", semana?, categoria? }
  avaliacoesGoogle: [], // { id, data (AAAA-MM-DD), tipo: "positiva"|"negativa", quantidade, cliente (nome em texto) }
  pessoal: [],
  tvs: [],             // TVs das filiais (ver tvs.js)
  lancamentosTv: [],         // vida pessoal (ver pessoal.js)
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
  ["clientes", "orcamentos", "prospeccoes", "leads", "demandasMensais", "pagamentos", "tarefas", "sessoesTempo", "modelosOrcamento", "despesas", "demandas", "avaliacoesGoogle", "projetosVideo", "pessoal", "tvs", "lancamentosTv"].forEach((k) => {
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

/**
 * Proteção contra aba antiga: se outra aba abriu uma versão mais nova do site, esta aba para de salvar
 * (senão ela sobrescreveria os dados novos com a cópia velha que tem na memória) e pede para recarregar.
 */
const CHAVE_VERSAO_ABERTA = "crm_freelancer_versao_aberta";
function compararVersoes(a, b) { const x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
function abaDesatualizada() { try { return compararVersoes(localStorage.getItem(CHAVE_VERSAO_ABERTA), window.VERSAO_SITE) > 0; } catch { return false; } }
function avisarAbaDesatualizada(texto) {
  if (document.getElementById("aviso-aba-velha")) return;
  const d = document.createElement("div");
  d.id = "aviso-aba-velha";
  d.setAttribute("role", "alert");
  d.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9999;background:#d9415f;color:#fff;padding:12px 18px;border-radius:14px;font:600 14px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center";
  d.innerHTML = `<span>${texto}</span><button style="border:0;border-radius:10px;padding:7px 12px;font:inherit;cursor:pointer" onclick="location.reload()">Recarregar</button>`;
  document.body.appendChild(d);
}
try { if (!abaDesatualizada()) localStorage.setItem(CHAVE_VERSAO_ABERTA, window.VERSAO_SITE || "0"); } catch {}
// outra aba salvou: traz os dados dela para esta, para nenhuma das duas apagar o trabalho da outra
window.addEventListener("storage", (ev) => {
  if (ev.key === CHAVE_VERSAO_ABERTA && abaDesatualizada()) return avisarAbaDesatualizada("O CRM foi atualizado em outra aba. Recarregue esta página para continuar sem perder nada.");
  if (ev.key !== CHAVE_DADOS || !ev.newValue) return;
  try {
    ESTADO = normalizarDados(JSON.parse(ev.newValue));
    const ativa = document.querySelector(".pagina.ativa");
    if (ativa && typeof irParaPagina === "function") irParaPagina(ativa.id.replace("pagina-", ""));
  } catch (e) { console.error(e); }
});

function salvarDados(dados) {
  if (abaDesatualizada()) { avisarAbaDesatualizada("Esta aba está com uma versão antiga do CRM e não vai salvar. Recarregue a página."); return false; }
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

/** Tema visual é preferência deste navegador: fica numa chave própria, que sincronização do Drive ou outra aba não sobrescreve. */
const CHAVE_TEMA = "crm_freelancer_tema";
function temaAtual() { try { return localStorage.getItem(CHAVE_TEMA) || ((typeof ESTADO !== "undefined" && ESTADO.configuracoes) || {}).tema || "escuro"; } catch { return "escuro"; } }
function guardarTema(t) { try { localStorage.setItem(CHAVE_TEMA, t); } catch {} }

// Estado global em memória, carregado uma vez e mantido em sincronia com o localStorage
let ESTADO = carregarDados();

function atualizarEstado(mutador) {
  mutador(ESTADO);
  salvarDados(ESTADO);
}
