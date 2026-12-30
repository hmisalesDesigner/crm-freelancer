/**
 * tarefas.js
 * Tela "Tarefas" no estilo Todoist: Caixa de entrada, Hoje, Em breve, Concluídas, Projetos (clientes) e Etiquetas.
 * Reaproveita as Demandas (ESTADO.demandas), então tudo o que é criado aqui aparece no Painel e vice-versa.
 * Campos extras usados nas demandas: etiquetas[], paiId (subtarefa), recorrencia, detalhe (descrição).
 */

const TF = { vista: "hoje", busca: "", limiteConcluidas: 60, aberta: null };
try { TF.vista = localStorage.getItem("crm_tarefas_vista") || "hoje"; } catch (e) { /* sem storage */ }

const TF_DIAS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const TF_NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const TF_PRIO = { alta: { n: 1, cor: "#ef4444", rot: "Prioridade 1" }, media: { n: 2, cor: "#f59e0b", rot: "Prioridade 2" }, baixa: { n: 3, cor: "#3b82f6", rot: "Prioridade 3" } };
const TF_PRIO_POR_N = { 1: "alta", 2: "media", 3: "baixa", 4: "" };
const TF_LETRA = "(?<![\\p{L}\\d])", TF_FIM = "(?![\\p{L}\\d])";

/* ---------- utilidades ---------- */
function tfSemAcento(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
function tfRe(corpo, flags) { return new RegExp(TF_LETRA + "(?:" + corpo + ")" + TF_FIM, (flags || "") + "iu"); }
function tfDow(iso) { return new Date(iso + "T12:00:00").getDay(); }
function tfProximoDow(dow, apartirDe) { // próxima ocorrência estritamente depois de "apartirDe"
  let d = somarDiasISO(apartirDe, 1);
  while (tfDow(d) !== dow) d = somarDiasISO(d, 1);
  return d;
}
function tfDiaDoMes(ano, mes, dia) { // limita ao último dia do mês (dia 31 em fevereiro vira 28/29)
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}
function tfProximoDiaMes(dia, apartirDe, incluiApartirDe) {
  const [a, m] = apartirDe.split("-").map(Number);
  let r = tfDiaDoMes(a, m - 1, dia);
  if (incluiApartirDe ? r < apartirDe : r <= apartirDe) r = tfDiaDoMes(m === 12 ? a + 1 : a, m === 12 ? 0 : m, dia);
  return r;
}

/* ---------- recorrência ---------- */
function tfRotuloRec(r) {
  if (!r) return "";
  if (r.tipo === "diaria") return r.uteis ? "Todo dia útil" : r.intervalo > 1 ? `A cada ${r.intervalo} dias` : "Todo dia";
  if (r.tipo === "semanal") return `Toda ${TF_NOMES_DIA[r.dow]}`;
  return `Todo dia ${r.diaMes}`;
}
function tfRecPadrao(tipo, dataISO) {
  const base = dataISO || hojeISO();
  if (tipo === "diaria") return { tipo, intervalo: 1 };
  if (tipo === "uteis") return { tipo: "diaria", intervalo: 1, uteis: true };
  if (tipo === "semanal") return { tipo, intervalo: 1, dow: tfDow(base) };
  if (tipo === "mensal") return { tipo, intervalo: 1, diaMes: Number(base.slice(8, 10)) };
  return null;
}
/** Primeira data de uma recorrência recém-criada (hoje, se bater; senão a próxima ocorrência). */
function tfPrimeiraData(r) {
  const hoje = hojeISO();
  if (r.tipo === "diaria") { let d = hoje; while (r.uteis && !ehDiaUtil(d)) d = somarDiasISO(d, 1); return d; }
  if (r.tipo === "semanal") return tfDow(hoje) === r.dow ? hoje : tfProximoDow(r.dow, hoje);
  return tfProximoDiaMes(r.diaMes, hoje, true);
}
/**
 * Tarefa recorrente que passou do dia sem ser feita não acumula atraso semana após semana:
 * ela anda para a ocorrência mais recente (ex.: toda terça, não feita em 22/12 nem em 29/12 → fica em 29/12).
 * Roda uma vez por dia, ao abrir o Painel ou Tarefas.
 */
let TF_ROLAGEM_DIA = "";
function rolarRecorrentesAtrasadas() {
  const hoje = hojeISO(); if (TF_ROLAGEM_DIA === hoje) return; TF_ROLAGEM_DIA = hoje;
  const ultima = (d) => {
    const r = d.recorrencia;
    if (r.tipo === "semanal" && r.dow !== undefined) return somarDiasISO(hoje, -((tfDow(hoje) - r.dow + 7) % 7));
    if (r.tipo === "diaria") { let x = hoje; while (r.uteis && !ehDiaUtil(x)) x = somarDiasISO(x, -1); return x; }
    return null;
  };
  const mudar = (ESTADO.demandas || []).filter((d) => d.recorrencia && d.status !== "concluida" && d.data && d.data < hoje && !d.paiId).map((d) => [d.id, ultima(d)]).filter(([id, u]) => { const d = ESTADO.demandas.find((x) => x.id === id); return u && u > d.data; });
  if (!mudar.length) return;
  atualizarEstado((e) => mudar.forEach(([id, u]) => { const d = e.demandas.find((x) => x.id === id); if (d) { d.data = u; d.planejadaPara = u; } }));
}

/** Próxima data depois de concluir: sempre no futuro (se estava atrasada, pula para a próxima ocorrência). */
function tfProximaData(d) {
  const r = d.recorrencia, hoje = hojeISO();
  const base = d.data && d.data > hoje ? d.data : hoje;
  if (r.tipo === "diaria") {
    let n = somarDiasISO(d.data || hoje, r.intervalo || 1);
    while (n <= hoje || (r.uteis && !ehDiaUtil(n))) n = somarDiasISO(n, r.intervalo || 1);
    return n;
  }
  if (r.tipo === "semanal") return tfProximoDow(r.dow, base);
  return tfProximoDiaMes(r.diaMes, base, false);
}

/* ---------- adicionar rápido: "Criar arte amanhã p1 #Cliente @arte" ---------- */
function tfAcharProjeto(token) {
  const t = tfSemAcento(token).replace(/[\s_-]+/g, "");
  const nomes = tfNomesProjetos();
  const norm = (n) => tfSemAcento(n).replace(/[\s_-]+/g, "");
  return nomes.find((n) => norm(n) === t) || nomes.find((n) => norm(n).startsWith(t)) || nomes.find((n) => norm(n).includes(t)) || token;
}

function tfAnalisar(entrada) {
  let s = " " + String(entrada || "") + " ";
  const r = { titulo: "", data: "", prioridade: "", projeto: "", etiquetas: [], rec: null, fichas: [], aguardando: "" };
  const tira = (re, fn) => { const m = s.match(re); if (!m) return false; s = s.replace(re, " "); fn(m); return true; };
  const hoje = hojeISO();

  tira(new RegExp(TF_LETRA + "#([\\p{L}\\d_-]+)", "iu"), (m) => { r.projeto = tfAcharProjeto(m[1]); r.fichas.push("# " + r.projeto); });
  const reEt = new RegExp(TF_LETRA + "@([\\p{L}\\d_-]+)", "giu");
  s = s.replace(reEt, (_, nome) => { const e = tfSemAcento(nome); if (!r.etiquetas.includes(e)) { r.etiquetas.push(e); r.fichas.push("@ " + e); } return " "; });
  tira(new RegExp(TF_LETRA + "aguardando:([\\p{L}\\d_-]+)", "iu"), (m) => { r.aguardando = m[1].replace(/_/g, " "); r.fichas.push("⏳ " + r.aguardando); });
  tira(tfRe("p([1-4])"), (m) => { r.prioridade = TF_PRIO_POR_N[m[1]]; r.fichas.push("P" + m[1]); });

  // recorrência (antes da data, porque "todo dia 5" e "toda segunda" também têm data dentro)
  const dias = "(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?";
  const defineRec = (rec) => { r.rec = rec; r.fichas.push("🔁 " + tfRotuloRec(rec)); };
  tira(tfRe("(?:todos os |todo )?dias?\\s+[úu]t(?:eis|il)|de segunda a sexta|seg(?:unda)? a sex(?:ta)?"), () => defineRec({ tipo: "diaria", intervalo: 1, uteis: true })) ||
  tira(tfRe("(?:todo|todos os|a cada)\\s+dias?\\s+(\\d{1,2})"), (m) => defineRec({ tipo: "mensal", intervalo: 1, diaMes: Math.min(31, Number(m[1])) })) ||
  tira(tfRe("a cada\\s+(\\d+)\\s+dias"), (m) => defineRec({ tipo: "diaria", intervalo: Math.max(1, Number(m[1])) })) ||
  tira(tfRe("todos os dias|todo dia|diariamente"), () => defineRec({ tipo: "diaria", intervalo: 1 })) ||
  tira(tfRe("(?:toda|todo|todas as|todos os)\\s+" + dias), (m) => defineRec({ tipo: "semanal", intervalo: 1, dow: TF_DIAS[tfSemAcento(m[1])] })) ||
  tira(tfRe("toda semana|semanalmente"), () => defineRec({ tipo: "semanal", intervalo: 1, dow: tfDow(hoje) })) ||
  tira(tfRe("todo m[êe]s|mensalmente"), () => defineRec({ tipo: "mensal", intervalo: 1, diaMes: Number(hoje.slice(8, 10)) }));

  // data (a primeira que aparecer)
  const defineData = (iso, rotulo) => { r.data = iso; r.fichas.push("📅 " + rotulo); };
  const _ = tira(tfRe("depois de amanh[ãa]"), () => defineData(somarDiasISO(hoje, 2), "depois de amanhã")) ||
    tira(tfRe("amanh[ãa]"), () => defineData(somarDiasISO(hoje, 1), "amanhã")) ||
    tira(tfRe("hoje"), () => defineData(hoje, "hoje")) ||
    tira(tfRe("(?:pr[óo]xima semana)"), () => defineData(tfProximoDow(1, hoje), "próxima semana")) ||
    tira(tfRe("em\\s+(\\d+)\\s+dias?"), (m) => defineData(somarDiasISO(hoje, Number(m[1])), "em " + m[1] + " dia(s)")) ||
    tira(new RegExp(TF_LETRA + "(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?" + TF_FIM, "u"), (m) => {
      const a = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(hoje.slice(0, 4));
      let iso = tfDiaDoMes(a, Number(m[2]) - 1, Number(m[1]));
      if (!m[3] && iso < hoje) iso = tfDiaDoMes(a + 1, Number(m[2]) - 1, Number(m[1]));
      defineData(iso, formatarDataBR(iso));
    }) ||
    tira(tfRe("dia\\s+(\\d{1,2})"), (m) => { const iso = tfProximoDiaMes(Math.min(31, Number(m[1])), hoje, true); defineData(iso, formatarDataBR(iso)); }) ||
    tira(tfRe("(?:pr[óo]xima?\\s+)?" + dias), (m) => { const iso = tfProximoDow(TF_DIAS[tfSemAcento(m[1])], hoje); defineData(iso, TF_NOMES_DIA[tfDow(iso)] + " " + formatarDataBR(iso).slice(0, 5)); });

  if (r.rec && !r.data) { r.data = tfPrimeiraData(r.rec); }
  r.titulo = s.replace(/\s+/g, " ").replace(/\s+(para|no|na|em|até|ate|de|do|da)\s*$/i, "").trim();
  return r;
}

/* ---------- consulta ---------- */
function tfModulosProjeto() { return new Set((ESTADO.projetosVideo || []).flatMap((pj) => pj.modulos.map((m) => m.id))); }
function tfProjetoNome(d) {
  const clientes = ESTADO.clientes || [];
  const c = clientes.find((x) => x.id === d.clienteId) || (!d.clienteId && d.cliente ? clientes.find((x) => nomesCorrespondemCliente(d.cliente, x.nome)) : null);
  return c ? c.nome : (d.cliente || "");
}
function tfNomesProjetos() {
  const nomes = (ESTADO.clientes || []).map((c) => c.nome).filter(Boolean);
  (ESTADO.demandas || []).forEach((d) => { if (d.status !== "concluida") { const n = tfProjetoNome(d); if (n && !nomes.includes(n)) nomes.push(n); } });
  return nomes;
}
function tfAbertas() {
  const modulos = tfModulosProjeto();
  return (ESTADO.demandas || []).filter((d) => d.status !== "concluida" && !modulos.has(d.id));
}
function tfFilhas(pai) { return (ESTADO.demandas || []).filter((d) => d.paiId === pai.id); }
function tfRaiz(lista) { return lista.filter((d) => !d.paiId); }

function tfPertence(d, vista) {
  const hoje = hojeISO();
  if (vista === "aguardando") return d.status === "aguardando";
  if (d.status === "aguardando" && ["entrada", "hoje", "breve"].includes(vista)) return false; // esperando os outros: sai do plano do dia
  if (vista === "entrada") return !tfProjetoNome(d);
  if (vista === "hoje") return !!d.data && d.data <= hoje;
  if (vista === "breve") return !!d.data && d.data > hoje;
  if (vista.startsWith("p:")) return tfProjetoNome(d) === vista.slice(2);
  if (vista.startsWith("e:")) return (d.etiquetas || []).includes(vista.slice(2));
  return true;
}

function tfRotuloData(iso) {
  const hoje = hojeISO(), dif = diasEntre(hoje, iso);
  if (dif === 0) return { txt: "Hoje", cls: "hoje" };
  if (dif === 1) return { txt: "Amanhã", cls: "amanha" };
  if (dif === -1) return { txt: "Ontem", cls: "atrasada" };
  if (dif < 0) return { txt: formatarDataBR(iso).slice(0, 5), cls: "atrasada" };
  if (dif < 7) { const n = TF_NOMES_DIA[tfDow(iso)]; return { txt: n[0].toUpperCase() + n.slice(1), cls: "futura" }; }
  return { txt: formatarDataBR(iso).slice(0, 5) + (iso.slice(0, 4) !== hoje.slice(0, 4) ? "/" + iso.slice(2, 4) : ""), cls: "futura" };
}
function tfTituloDia(iso) {
  const dt = new Date(iso + "T12:00:00");
  const base = dt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" }).replace(".", "");
  const dif = diasEntre(hojeISO(), iso);
  return (dif === 0 ? "Hoje · " : dif === 1 ? "Amanhã · " : dif === -1 ? "Ontem · " : "") + base;
}
function tfOrdenar(lista) { // prioridade 1 primeiro; mantém a ordem de criação dentro da mesma prioridade
  const peso = (d) => (TF_PRIO[d.prioridade] ? TF_PRIO[d.prioridade].n : 4) - (d.urgente ? 1 : 0);
  return lista.map((d, i) => ({ d, i })).sort((a, b) => peso(a.d) - peso(b.d) || a.i - b.i).map((x) => x.d);
}

/* ---------- ações ---------- */
function tfDesfazerToast(texto, antes) {
  let t = document.getElementById("tf-toast");
  if (!t) { t = document.createElement("div"); t.id = "tf-toast"; t.className = "tf-toast"; document.body.appendChild(t); }
  t.innerHTML = `<span>${escaparHtml(texto)}</span><button type="button">Desfazer</button>`;
  t.classList.add("on");
  clearTimeout(tfDesfazerToast.timer);
  tfDesfazerToast.timer = setTimeout(() => t.classList.remove("on"), 6000);
  t.querySelector("button").onclick = () => { atualizarEstado((e) => { e.demandas = antes; }); t.classList.remove("on"); tfRender(); };
}
function tfMutar(texto, fn) { // aplica a mudança guardando um retrato para o "Desfazer"
  const antes = JSON.parse(JSON.stringify(ESTADO.demandas || []));
  atualizarEstado((e) => fn(e));
  if (texto) tfDesfazerToast(texto, antes);
  tfRender();
}
function tfConcluir(id) {
  const rotina = (ESTADO.demandas || []).find((x) => x.id === id);
  if (rotina && rotina.registraAvaliacoes && rotina.status !== "concluida" && typeof rotinaPerguntarAvaliacoes === "function") { rotinaPerguntarAvaliacoes(id); return; }
  tfMutar("Tarefa concluída", (e) => {
    const d = e.demandas.find((x) => x.id === id); if (!d) return;
    if (d.recorrencia) {
      e.demandas.push({ id: gerarId(), cliente: d.cliente, clienteId: d.clienteId, titulo: d.titulo, categoria: d.categoria, prioridade: d.prioridade, etiquetas: d.etiquetas, campanha: d.campanha,
        planejadaPara: d.data || hojeISO(), data: hojeISO(), status: "concluida" });
      d.data = tfProximaData(d); d.planejadaPara = d.data; d.status = "fazer";
      e.demandas.filter((x) => x.paiId === d.id).forEach((f) => { f.status = "fazer"; });
    } else {
      concluirDemanda(d);
    }
  });
}
function tfAguardar(id) {
  const d = (ESTADO.demandas || []).find((x) => x.id === id); if (!d) return;
  let ultimo = ""; try { ultimo = localStorage.getItem("crm_ultimo_aguardando") || ""; } catch (e) { /* sem storage */ }
  const de = prompt("Aguardando retorno de quem? (ex.: RH da empresa)", d.aguardandoDe || ultimo);
  if (de === null) return;
  try { localStorage.setItem("crm_ultimo_aguardando", de.trim()); } catch (e) { /* sem storage */ }
  tfMutar("Marcada como aguardando retorno", (e) => { const x = e.demandas.find((y) => y.id === id); if (x) mudarStatusDemanda(x, "aguardando", de.trim()); });
}
function tfRetornou(id) { tfMutar("Voltou para A fazer", (e) => { const x = e.demandas.find((y) => y.id === id); if (x) { mudarStatusDemanda(x, "fazer"); if (!x.data || x.data > hojeISO()) { x.data = hojeISO(); x.planejadaPara = x.data; } } }); }
/** Abre a tela de Tarefas direto numa vista (ex.: "aguardando"). */
function abrirTarefasVista(v) { TF.vista = v; try { localStorage.setItem("crm_tarefas_vista", v); } catch (e) { /* sem storage */ } irParaPagina("tarefas"); }

function tfReabrir(id) { tfMutar("Tarefa reaberta", (e) => { const d = e.demandas.find((x) => x.id === id); if (d) d.status = "fazer"; }); }
function tfAdiar(id, dias) { tfMutar("Tarefa adiada", (e) => { const d = e.demandas.find((x) => x.id === id); if (d) { d.data = somarDiasISO(d.data && d.data > hojeISO() ? d.data : hojeISO(), dias); d.planejadaPara = d.data; } }); }
function tfExcluir(id) {
  tfMutar("Tarefa excluída", (e) => { e.demandas = e.demandas.filter((x) => x.id !== id && x.paiId !== id); });
}

function tfCriar(texto) {
  const p = tfAnalisar(texto);
  if (!p.titulo) return false;
  const v = TF.vista;
  if (!p.data && !p.rec && !p.aguardando) { if (v === "hoje") p.data = hojeISO(); else if (v === "breve") p.data = somarDiasISO(hojeISO(), 1); }
  if (!p.projeto && v.startsWith("p:")) p.projeto = v.slice(2);
  if (v.startsWith("e:") && !p.etiquetas.includes(v.slice(2))) p.etiquetas.push(v.slice(2));
  const campo = document.getElementById("tf-novo"); if (campo) campo.value = ""; // limpa antes de redesenhar, senão o texto antigo volta
  tfMutar("", (e) => {
    const cli = (e.clientes || []).find((c) => c.nome === p.projeto);
    e.demandas.push({ id: gerarId(), cliente: p.projeto || "", clienteId: cli ? cli.id : undefined, titulo: p.titulo, data: p.data || "", planejadaPara: p.data || "",
      status: "fazer", prioridade: p.prioridade || undefined, etiquetas: p.etiquetas.length ? p.etiquetas : undefined, recorrencia: p.rec || undefined, criadaEm: hojeISO() });
    const nova = e.demandas[e.demandas.length - 1];
    if (p.aguardando || v === "aguardando") mudarStatusDemanda(nova, "aguardando", p.aguardando || "");
  });
  return true;
}

/* ---------- desenho ---------- */
function tfChipsTarefa(d, ehFilha) {
  const chips = [];
  if (d.data) { const r = tfRotuloData(d.data); chips.push(`<span class="tf-data ${r.cls}">${iconeSvg("calendario")} ${r.txt}</span>`); }
  if (d.status === "aguardando") { const n = diasAguardando(d); chips.push(`<span class="tf-aguard${precisaCobrar(d) ? " cobrar" : ""}" title="${d.cobrarEm ? "Cobrar em " + formatarDataBR(d.cobrarEm) : "Esperando retorno"}">⏳ ${escaparHtml(d.aguardandoDe || "retorno")} · ${n ? n + "d" : "hoje"}</span>`); }
  if (d.recorrencia) chips.push(`<span class="tf-rec" title="${escaparHtml(tfRotuloRec(d.recorrencia))}">🔁</span>`);
  const filhas = ehFilha ? [] : tfFilhas(d);
  if (filhas.length) chips.push(`<span class="tf-sub">☰ ${filhas.filter((f) => f.status === "concluida").length}/${filhas.length}</span>`);
  (d.etiquetas || []).forEach((e) => chips.push(`<span class="tf-etq">@${escaparHtml(e)}</span>`));
  const proj = tfProjetoNome(d);
  if (proj && !TF.vista.startsWith("p:")) chips.push(`<span class="tf-proj"># ${escaparHtml(proj)}</span>`);
  return chips.join("");
}
function tfLinha(d, ehFilha) {
  const feita = d.status === "concluida";
  const cor = TF_PRIO[d.prioridade] ? TF_PRIO[d.prioridade].cor : "var(--cor-texto-suave)";
  const filhas = ehFilha ? [] : tfFilhas(d);
  return `<li class="tf-item${feita ? " feita" : ""}${ehFilha ? " filha" : ""}" data-id="${d.id}">
    <div class="tf-linha">
      <button class="tf-check${d.prioridade ? " p-" + TF_PRIO[d.prioridade].n : ""}" style="--pc:${cor}" data-tf-check="${d.id}" title="${feita ? "Reabrir" : "Concluir"}" aria-label="${feita ? "Reabrir" : "Concluir"}">${feita ? "✓" : ""}</button>
      <div class="tf-corpo" data-tf-abrir="${d.id}">
        <span class="tf-titulo">${escaparHtml(d.titulo)}</span>
        ${d.detalhe ? `<span class="tf-desc">${escaparHtml(String(d.detalhe).split("\n")[0].slice(0, 110))}</span>` : ""}
        <span class="tf-meta">${tfChipsTarefa(d, ehFilha)}</span>
      </div>
      <span class="tf-acoes">
        <button data-tf-abrir="${d.id}" title="Editar" aria-label="Editar">✏️</button>
        ${feita ? "" : d.status === "aguardando" ? `<button data-tf-retornou="${d.id}" title="Retornou: volta para A fazer" aria-label="Retornou">↩️</button>` : `<button data-tf-aguardar="${d.id}" title="Aguardando retorno de alguém" aria-label="Aguardando retorno">⏳</button>`}
        ${feita ? "" : `<button data-tf-adiar="${d.id}" title="Adiar para amanhã" aria-label="Adiar">📅</button>`}
        <button data-tf-excluir="${d.id}" title="Excluir" aria-label="Excluir">🗑</button>
      </span>
    </div>
    ${filhas.length ? `<ul class="tf-lista tf-filhas">${filhas.map((f) => tfLinha(f, true)).join("")}</ul>` : ""}
  </li>`;
}
function tfGrupo(titulo, lista, extra) {
  if (!lista.length) return "";
  return `<section class="tf-grupo"><h4>${titulo.charAt(0).toUpperCase() + titulo.slice(1)} <small>${lista.length}</small>${extra || ""}</h4><ul class="tf-lista">${tfOrdenar(lista).map((d) => tfLinha(d)).join("")}</ul></section>`;
}

function tfContagens() {
  const raiz = tfRaiz(tfAbertas());
  const c = { entrada: 0, hoje: 0, breve: 0, aguardando: 0, projetos: {}, etiquetas: {} };
  raiz.forEach((d) => {
    if (tfPertence(d, "entrada")) c.entrada++;
    if (tfPertence(d, "hoje")) c.hoje++;
    if (tfPertence(d, "breve")) c.breve++;
    if (d.status === "aguardando") c.aguardando++;
    const p = tfProjetoNome(d); if (p) c.projetos[p] = (c.projetos[p] || 0) + 1;
    (d.etiquetas || []).forEach((e) => { c.etiquetas[e] = (c.etiquetas[e] || 0) + 1; });
  });
  return c;
}

function tfCorpoLista() {
  const hoje = hojeISO(), v = TF.vista, busca = tfSemAcento(TF.busca.trim());
  const casaBusca = (d) => !busca || tfSemAcento(`${d.titulo} ${tfProjetoNome(d)} ${(d.etiquetas || []).join(" ")} ${d.detalhe || ""}`).includes(busca);

  if (v === "concluidas") {
    const feitas = (ESTADO.demandas || []).filter((d) => d.status === "concluida" && !d.paiId && casaBusca(d))
      .sort((a, b) => (b.data || "").localeCompare(a.data || ""));
    const mostradas = feitas.slice(0, TF.limiteConcluidas);
    const porDia = {};
    mostradas.forEach((d) => { (porDia[d.data || "sem data"] = porDia[d.data || "sem data"] || []).push(d); });
    const html = Object.keys(porDia).map((dia) => `<section class="tf-grupo"><h4>${dia === "sem data" ? "Sem data" : tfTituloDia(dia)} <small>${porDia[dia].length}</small></h4><ul class="tf-lista">${porDia[dia].map((d) => tfLinha(d)).join("")}</ul></section>`).join("");
    return (html || `<p class="tf-vazio">Nenhuma tarefa concluída ainda.</p>`)
      + (feitas.length > mostradas.length ? `<button class="botao secundario pequeno" id="tf-mais">Mostrar mais (${feitas.length - mostradas.length})</button>` : "");
  }

  const lista = tfRaiz(tfAbertas()).filter((d) => tfPertence(d, v) && casaBusca(d));
  if (!lista.length) {
    const msg = { hoje: "Nada para hoje. 🎉", breve: "Nada planejado para os próximos dias.", entrada: "Caixa de entrada vazia.", aguardando: "Nada esperando retorno. Use o ⏳ numa tarefa quando enviar algo para aprovação." }[v] || "Nenhuma tarefa aqui.";
    return `<p class="tf-vazio">${msg}</p>`;
  }
  if (v === "hoje") {
    const atrasadas = lista.filter((d) => d.data < hoje).sort((a, b) => a.data.localeCompare(b.data));
    return tfGrupo("Atrasadas", atrasadas, `<button class="tf-link" id="tf-reagendar">Reagendar tudo para hoje</button>`) + tfGrupo(tfTituloDia(hoje), lista.filter((d) => d.data === hoje));
  }
  if (v === "aguardando") { // agrupa por quem deve responder; o mais antigo primeiro
    const porQuem = {};
    lista.forEach((d) => { const q = d.aguardandoDe || "Sem nome"; (porQuem[q] = porQuem[q] || []).push(d); });
    return Object.keys(porQuem).sort((a, b) => Math.max(...porQuem[b].map(diasAguardando)) - Math.max(...porQuem[a].map(diasAguardando)))
      .map((q) => tfGrupo("Aguardando · " + escaparHtml(q), porQuem[q].sort((a, b) => diasAguardando(b) - diasAguardando(a)))).join("");
  }
  if (v === "breve") {
    const dias = [...new Set(lista.map((d) => d.data))].sort();
    return dias.map((dia) => tfGrupo(tfTituloDia(dia), lista.filter((d) => d.data === dia))).join("");
  }
  // caixa de entrada, projetos e etiquetas: agrupa por situação da data
  return tfGrupo("Atrasadas", lista.filter((d) => d.data && d.data < hoje))
    + tfGrupo("Hoje", lista.filter((d) => d.data === hoje))
    + tfGrupo("Próximas", lista.filter((d) => d.data && d.data > hoje).sort((a, b) => a.data.localeCompare(b.data)))
    + tfGrupo("Sem data", lista.filter((d) => !d.data));
}

function tfTituloVista() {
  const v = TF.vista;
  return { entrada: "Caixa de entrada", hoje: "Hoje", breve: "Em breve", aguardando: "Aguardando retorno", concluidas: "Concluídas" }[v] || (v.startsWith("p:") ? "# " + v.slice(2) : "@ " + v.slice(2));
}

function renderizarPaginaTarefas() {
  const alvo = document.getElementById("pagina-tarefas");
  if (!alvo) return;
  if (!alvo.dataset.pronto) { alvo.dataset.pronto = "1"; alvo.innerHTML = `<div class="tf-layout"><aside class="tf-lateral" id="tf-lateral"></aside><section class="tf-principal" id="tf-principal"></section></div>`; tfLigarEventos(alvo); }
  tfRender();
}

function tfRender() {
  const alvo = document.getElementById("pagina-tarefas");
  if (!alvo || !alvo.dataset.pronto) return;
  rolarRecorrentesAtrasadas();
  const c = tfContagens();
  const vistas = [["entrada", "entrada|lavanda", "Caixa de entrada", c.entrada], ["hoje", "calendario|rosa", "Hoje", c.hoje], ["breve", "breve|menta", "Em breve", c.breve], ["aguardando", "ampulheta|areia", "Aguardando retorno", c.aguardando], ["concluidas", "check|azul", "Concluídas", 0]];
  const item = (v, ic, rot, n) => { const [nome, tom] = ic.split("|"); return `<button class="tf-vista${TF.vista === v ? " ativa" : ""}" data-tf-vista="${escaparHtml(v)}"><span class="tf-ic tom-${tom}">${iconeSvg(nome)}</span><em>${escaparHtml(rot)}</em>${n ? `<b>${n}</b>` : ""}</button>`; };
  const projetos = tfNomesProjetos();
  const etiquetas = Object.keys(c.etiquetas).sort();
  if (TF.vista.startsWith("e:") && !etiquetas.includes(TF.vista.slice(2))) etiquetas.push(TF.vista.slice(2));
  document.getElementById("tf-lateral").innerHTML =
    vistas.map((x) => item(...x)).join("")
    + `<h5>Projetos</h5>` + (projetos.map((n) => item("p:" + n, "cerquilha|neutro", n, c.projetos[n] || 0)).join("") || `<small class="tf-nota">Cadastre clientes para ver projetos.</small>`)
    + (etiquetas.length ? `<h5>Etiquetas</h5>` + etiquetas.map((e) => item("e:" + e, "etiqueta|neutro", e, c.etiquetas[e] || 0)).join("") : "");

  const p = document.getElementById("tf-principal");
  const dica = "Ex.: Criar arte da programação amanhã p1 #Cliente @arte";
  const manter = document.getElementById("tf-novo");
  const valorAdd = manter ? manter.value : "";
  const buscaFoco = document.activeElement && document.activeElement.id === "tf-busca";
  p.innerHTML = `
    <header class="tf-cab">
      <h2>${escaparHtml(tfTituloVista())}</h2>
      <input id="tf-busca" type="search" placeholder="Buscar tarefas…" value="${escaparHtml(TF.busca)}">
    </header>
    ${TF.vista === "hoje" && typeof htmlBlocoProspeccao === "function" ? htmlBlocoProspeccao() : ""}
    ${TF.vista === "concluidas" ? "" : `<div class="tf-add">
      <span class="tf-mais">+</span>
      <input id="tf-novo" type="text" autocomplete="off" placeholder="${escaparHtml(dica)}" value="${escaparHtml(valorAdd)}">
      <button class="botao pequeno" id="tf-add-btn">Adicionar</button>
    </div>
    <div class="tf-previa" id="tf-previa"></div>`}
    <div id="tf-conteudo">${tfCorpoLista()}</div>`;
  if (manter && valorAdd) { const n = document.getElementById("tf-novo"); if (n) { n.focus(); tfPrevia(); } }
  if (buscaFoco) { const b = document.getElementById("tf-busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
}

function tfPrevia() {
  const alvo = document.getElementById("tf-previa"), inp = document.getElementById("tf-novo");
  if (!alvo || !inp) return;
  const p = tfAnalisar(inp.value);
  alvo.innerHTML = inp.value.trim() && p.fichas.length ? p.fichas.map((f) => `<span class="tf-ficha">${escaparHtml(f)}</span>`).join("") : (inp.value.trim() ? "" : `<small>Dica: <b>amanhã</b>, <b>sexta</b>, <b>12/12</b>, <b>todo dia</b>, <b>toda segunda</b>, <b>p1</b>–<b>p3</b>, <b>#cliente</b>, <b>@etiqueta</b>, <b>todo dia útil</b>, <b>aguardando:RH</b></small>`);
}

/* ---------- janela de edição ---------- */
function tfAbrirEdicao(id) {
  const d = (ESTADO.demandas || []).find((x) => x.id === id); if (!d) return;
  TF.aberta = id;
  const proj = tfProjetoNome(d), nomes = tfNomesProjetos();
  if (proj && !nomes.includes(proj)) nomes.push(proj);
  const rec = d.recorrencia ? (d.recorrencia.uteis ? "uteis" : d.recorrencia.tipo) : "";
  const filhas = tfFilhas(d);
  const sobre = document.createElement("div");
  sobre.className = "modal-sobreposicao"; sobre.id = "tf-modal";
  sobre.innerHTML = `<div class="modal-caixa tf-modal" role="dialog" aria-label="Editar tarefa">
    <input class="tf-m-titulo" id="tfm-titulo" value="${escaparHtml(d.titulo)}">
    <textarea id="tfm-desc" rows="3" placeholder="Descrição / briefing">${escaparHtml(d.detalhe || "")}</textarea>
    <div class="tf-m-grade">
      <label>Prazo<input type="date" id="tfm-data" value="${escaparHtml(d.data || "")}"></label>
      <label>Prioridade<select id="tfm-prio">${[["alta", "P1 · Alta"], ["media", "P2 · Média"], ["baixa", "P3 · Baixa"], ["", "P4 · Nenhuma"]].map(([v, r]) => `<option value="${v}"${(d.prioridade || "") === v ? " selected" : ""}>${r}</option>`).join("")}</select></label>
      <label>Projeto<select id="tfm-proj"><option value="">Caixa de entrada</option>${nomes.map((n) => `<option${n === proj ? " selected" : ""}>${escaparHtml(n)}</option>`).join("")}</select></label>
      <label>Repetir<select id="tfm-rec">${[["", "Não repete"], ["diaria", "Todo dia"], ["uteis", "Todo dia útil"], ["semanal", "Toda semana"], ["mensal", "Todo mês"]].map(([v, r]) => `<option value="${v}"${rec === v ? " selected" : ""}>${v === rec && d.recorrencia ? escaparHtml(tfRotuloRec(d.recorrencia)) : r}</option>`).join("")}</select></label>
    </div>
    <div class="tf-m-grade tres">
      <label>Situação<select id="tfm-status">${[["fazer", "A fazer"], ["andamento", "Em andamento"], ["aguardando", "Aguardando retorno"]].map(([v, r]) => `<option value="${v}"${d.status === v || (v === "fazer" && d.status === "responder") ? " selected" : ""}>${r}</option>`).join("")}</select></label>
      <label>Aguardando de<input id="tfm-de" value="${escaparHtml(d.aguardandoDe || "")}" placeholder="Ex.: RH da empresa"></label>
      <label>Cobrar em<input type="date" id="tfm-cobrar" value="${escaparHtml(d.cobrarEm || "")}"></label>
    </div>
    <div class="tf-m-atalhos"><button type="button" data-tfm-dia="0">Hoje</button><button type="button" data-tfm-dia="1">Amanhã</button><button type="button" data-tfm-dia="7">Daqui 1 semana</button><button type="button" data-tfm-dia="">Sem data</button></div>
    <label class="tf-m-etq">Etiquetas (separadas por espaço)<input id="tfm-etq" value="${escaparHtml((d.etiquetas || []).join(" "))}" placeholder="arte video urgente"></label>
    <div class="tf-m-subs"><h5>Subtarefas</h5>
      <ul class="tf-lista tf-filhas">${filhas.map((f) => tfLinha(f, true)).join("")}</ul>
      <div class="tf-add tf-add-sub"><span class="tf-mais">+</span><input id="tfm-sub" placeholder="Adicionar subtarefa (Enter)"></div>
    </div>
    <div class="tf-m-rodape">
      <button class="botao perigo pequeno" id="tfm-excluir">Excluir</button>
      <span></span>
      <button class="botao secundario" id="tfm-cancelar">Cancelar</button>
      <button class="botao" id="tfm-salvar">Salvar</button>
    </div>
  </div>`;
  document.body.appendChild(sobre);
  const fechar = () => { sobre.remove(); TF.aberta = null; tfRender(); };
  sobre.addEventListener("mousedown", (ev) => { if (ev.target === sobre) fechar(); });
  sobre.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); });
  sobre.querySelectorAll("[data-tfm-dia]").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.tfmDia; document.getElementById("tfm-data").value = v === "" ? "" : somarDiasISO(hojeISO(), Number(v));
  }));
  document.getElementById("tfm-cancelar").onclick = fechar;
  document.getElementById("tfm-excluir").onclick = () => { if (confirm("Excluir esta tarefa e suas subtarefas?")) { sobre.remove(); TF.aberta = null; tfExcluir(id); } };
  const salvarCampos = () => {
    const titulo = document.getElementById("tfm-titulo").value.trim(); if (!titulo) return false;
    const data = document.getElementById("tfm-data").value, tipoRec = document.getElementById("tfm-rec").value;
    const etqs = document.getElementById("tfm-etq").value.split(/[\s,]+/).map((x) => tfSemAcento(x.replace(/^@/, ""))).filter(Boolean);
    const nomeProj = document.getElementById("tfm-proj").value;
    atualizarEstado((e) => {
      const x = e.demandas.find((y) => y.id === id); if (!x) return;
      const cli = (e.clientes || []).find((c) => c.nome === nomeProj);
      x.titulo = titulo; x.detalhe = document.getElementById("tfm-desc").value.trim() || undefined;
      x.data = data; x.planejadaPara = data; x.prioridade = document.getElementById("tfm-prio").value || undefined;
      x.cliente = nomeProj; x.clienteId = cli ? cli.id : undefined;
      x.etiquetas = etqs.length ? [...new Set(etqs)] : undefined;
      const novoStatus = document.getElementById("tfm-status").value;
      if (novoStatus === "aguardando") mudarStatusDemanda(x, "aguardando", document.getElementById("tfm-de").value.trim(), document.getElementById("tfm-cobrar").value);
      else if (novoStatus !== x.status && !(novoStatus === "fazer" && x.status === "responder")) mudarStatusDemanda(x, novoStatus);
      const atualRec = x.recorrencia ? (x.recorrencia.uteis ? "uteis" : x.recorrencia.tipo) : "";
      if (!tipoRec) x.recorrencia = undefined;
      else if (atualRec !== tipoRec) { x.recorrencia = tfRecPadrao(tipoRec, data); if (!data) { x.data = tfPrimeiraData(x.recorrencia); x.planejadaPara = x.data; } }
    });
    return true;
  };
  document.getElementById("tfm-salvar").onclick = () => { if (salvarCampos()) { sobre.remove(); TF.aberta = null; tfRender(); } };
  const inpSub = document.getElementById("tfm-sub");
  inpSub.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return; ev.preventDefault();
    const t = inpSub.value.trim(); if (!t) return;
    salvarCampos();
    atualizarEstado((e) => { const pai = e.demandas.find((y) => y.id === id); e.demandas.push({ id: gerarId(), paiId: id, cliente: pai ? pai.cliente : "", clienteId: pai ? pai.clienteId : undefined, titulo: t, data: pai ? pai.data : "", status: "fazer", criadaEm: hojeISO() }); });
    sobre.remove(); tfAbrirEdicao(id);
    const novo = document.getElementById("tfm-sub"); if (novo) novo.focus();
  });
  // marcar/reabrir subtarefas dentro da janela
  sobre.querySelectorAll("[data-tf-check]").forEach((b) => b.addEventListener("click", (ev) => {
    ev.stopPropagation(); const f = ESTADO.demandas.find((y) => y.id === b.dataset.tfCheck); if (!f) return;
    salvarCampos(); atualizarEstado(() => { if (f.status === "concluida") f.status = "fazer"; else concluirDemanda(f); });
    sobre.remove(); tfAbrirEdicao(id);
  }));
  sobre.querySelectorAll(".tf-filhas .tf-acoes").forEach((a) => a.remove());
  document.getElementById("tfm-titulo").focus();
}

/* ---------- eventos (ligados uma vez; tudo por delegação) ---------- */
function tfLigarEventos(alvo) {
  alvo.addEventListener("click", (ev) => {
    const q = (s) => ev.target.closest(s);
    let b;
    if ((b = q("[data-tf-vista]"))) { TF.vista = b.dataset.tfVista; TF.limiteConcluidas = 60; try { localStorage.setItem("crm_tarefas_vista", TF.vista); } catch (e) { /* sem storage */ } tfRender(); }
    else if ((b = q("[data-tf-check]"))) { const d = ESTADO.demandas.find((x) => x.id === b.dataset.tfCheck); if (d) { if (d.status === "concluida") tfReabrir(d.id); else tfConcluir(d.id); } }
    else if ((b = q("[data-tf-adiar]"))) tfAdiar(b.dataset.tfAdiar, 1);
    else if ((b = q("[data-tf-aguardar]"))) tfAguardar(b.dataset.tfAguardar);
    else if ((b = q("[data-tf-retornou]"))) tfRetornou(b.dataset.tfRetornou);
    else if ((b = q("[data-tf-excluir]"))) { const d = ESTADO.demandas.find((x) => x.id === b.dataset.tfExcluir); if (d && (!tfFilhas(d).length || confirm("Esta tarefa tem subtarefas. Excluir tudo?"))) tfExcluir(d.id); }
    else if ((b = q("[data-tf-abrir]"))) tfAbrirEdicao(b.dataset.tfAbrir);
    else if (q("#tf-add-btn")) { const i = document.getElementById("tf-novo"); if (tfCriar(i.value)) document.getElementById("tf-novo").focus(); }
    else if (q("#tf-mais")) { TF.limiteConcluidas += 60; tfRender(); }
    else if (q("#tf-reagendar")) tfMutar("Tarefas reagendadas", (e) => { tfRaiz(tfAbertas()).filter((d) => d.data && d.data < hojeISO()).forEach((d) => { const x = e.demandas.find((y) => y.id === d.id); if (x) { x.data = hojeISO(); x.planejadaPara = x.data; } }); });
  });
  alvo.addEventListener("input", (ev) => {
    if (ev.target.id === "tf-novo") tfPrevia();
    else if (ev.target.id === "tf-busca") { TF.busca = ev.target.value; document.getElementById("tf-conteudo").innerHTML = tfCorpoLista(); }
  });
  alvo.addEventListener("keydown", (ev) => {
    if (ev.target.id === "tf-novo" && ev.key === "Enter") { if (tfCriar(ev.target.value)) { const n = document.getElementById("tf-novo"); if (n) n.focus(); } }
  });
  document.addEventListener("keydown", (ev) => { // "q" abre o adicionar rápido, como no Todoist
    if (ev.key !== "q" || ev.ctrlKey || ev.metaKey || ev.altKey || !alvo.classList.contains("ativa") || TF.aberta) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName)) return;
    const n = document.getElementById("tf-novo"); if (n) { ev.preventDefault(); n.focus(); }
  });
}
