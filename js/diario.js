/**
 * diario.js
 * Diário dia a dia, no formato da Planilha de Desempenho: data, dia da semana, atividades concluídas
 * (com a categoria), anotação do dia (feriado, sem luz...) e marca "dia organizado".
 * As atividades são as demandas concluídas do cliente fixo; "Copiar para planilha" gera o texto para colar nas células.
 */
const DIARIO = { semana: "" }; // segunda-feira da semana exibida
const DIARIO_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIARIO_CATEGORIAS = ["Arte", "Revisão", "Suporte", "Vídeo/Áudio", "Post/Story", "Vaga", "Identidade/Logo", "Tratamento de foto", "Catálogo/Impresso", "Orçamento"];
const DIARIO_SEMANA_REF = { segunda: "2026-11-16", numero: 34 }; // a planilha chama a semana de 16/11/2026 de nº 34

function diarioDow(iso) { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d).getDay(); }
function diarioNumeroSemana(segunda) { return DIARIO_SEMANA_REF.numero + Math.round(diasEntre(DIARIO_SEMANA_REF.segunda, segunda) / 7); }
function diarioDoClienteFixo(d) { return typeof ehDoClienteFixo === "function" && ehDoClienteFixo(d); }

/** Ids dos registros "pai" dos módulos/itens de projeto. */
function diarioItensProjeto() { return new Set((ESTADO.projetosVideo || []).flatMap((pj) => pj.modulos.map((m) => m.id))); }

/** Atividades concluídas de um dia (só do cliente fixo, que é o que vai para a planilha). */
function diarioAtividades(iso) {
  const itens = diarioItensProjeto(); // o registro "pai" de cada módulo não é uma atividade do dia (as etapas é que são)
  return (ESTADO.demandas || []).filter((d) => d.status === "concluida" && d.data === iso && !d.paiId && !itens.has(d.id) && diarioDoClienteFixo(d));
}
function diarioPlanejadas(iso) {
  const itens = diarioItensProjeto();
  return (ESTADO.demandas || []).filter((d) => d.status !== "concluida" && d.data === iso && !d.paiId && !itens.has(d.id) && diarioDoClienteFixo(d)).length;
}

/** Texto para colar na planilha: uma linha por atividade, "atividade [TAB] categoria". */
function diarioTexto(iso, comData) {
  return diarioAtividades(iso).map((d) => (comData ? formatarDataBR(iso) + "\t" : "") + String(d.titulo).replace(/[\t\r\n]+/g, " ") + "\t" + (d.categoria || "")).join("\n");
}

function diarioAviso(texto) {
  let t = document.getElementById("diario-aviso");
  if (!t) { t = document.createElement("div"); t.id = "diario-aviso"; t.className = "tf-toast"; document.body.appendChild(t); }
  t.textContent = texto; t.classList.add("on");
  clearTimeout(diarioAviso.t); diarioAviso.t = setTimeout(() => t.classList.remove("on"), 2200);
}

function diarioCopiar(texto) {
  if (!texto) { diarioAviso("Nada para copiar neste dia."); return; }
  const ok = () => diarioAviso("Copiado. Cole na planilha (Ctrl+V).");
  const plano = () => { const ta = document.createElement("textarea"); ta.value = texto; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); ok(); } catch (e) { diarioAviso("Não consegui copiar."); } ta.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, plano); else plano();
}

function diarioMutar(fn) { atualizarEstado((e) => fn(e)); diarioRender(); }

function diarioHtmlDia(iso) {
  const hoje = hojeISO(), dow = diarioDow(iso);
  const atv = diarioAtividades(iso), planejadas = iso >= hoje ? diarioPlanejadas(iso) : 0;
  const marca = (ESTADO.diarioMarcas || {})[iso], nota = (ESTADO.diarioNotas || {})[iso] || "";
  const porCat = {}; atv.forEach((d) => { const c = d.categoria || "Sem categoria"; porCat[c] = (porCat[c] || 0) + 1; });
  const fimDeSemana = dow === 0 || dow === 6;
  const vazio = !atv.length && !nota && !planejadas;
  const nomeDia = dow === 0 ? "Domingo" : dow === 6 ? "Sábado" : DIARIO_DIAS[dow][0].toUpperCase() + DIARIO_DIAS[dow].slice(1) + "-feira";
  const cats = DIARIO_CATEGORIAS.map((c) => `<option value="${c}">${c}</option>`).join("");
  return `<article class="dr-dia${iso === hoje ? " hoje" : ""}${marca ? " " + marca : ""}${fimDeSemana && vazio ? " fim" : ""}" data-dia="${iso}">
    <header class="dr-cab">
      <div class="dr-data"><span class="dr-dianum">${Number(iso.slice(8))}</span><b>${formatarDataBR(iso).slice(0, 5)}</b><span>${nomeDia}</span>${iso === hoje ? `<em class="dr-hoje">hoje</em>` : ""}</div>
      <div class="dr-tags">${Object.keys(porCat).map((c) => (CATEGORIA_DEMANDA[c] ? seloCategoria(c).replace("</span>", ` · ${porCat[c]}</span>`) : `<span class="selo">${escaparHtml(c)} · ${porCat[c]}</span>`)).join("")}${planejadas ? `<span class="dr-plan">${planejadas} planejada${planejadas > 1 ? "s" : ""}</span>` : ""}</div>
      <div class="dr-acoes">
        <button data-dr-ok="${iso}" class="${marca === "verde" ? "on" : ""}" title="Marcar dia como organizado (verde)" aria-label="Dia organizado">✓</button>
        <button data-dr-copiar="${iso}" title="Copiar atividades e categorias para colar na planilha">${iconeSvg("copiar")} Copiar</button>
      </div>
    </header>
    ${atv.length ? `<ul class="dr-lista">${atv.map((d) => `<li data-id="${d.id}"><span class="dr-txt">${escaparHtml(d.titulo)}</span>${seloCategoria(d.categoria)}<span class="dr-it"><button data-dr-edit="${d.id}" title="Editar" aria-label="Editar">${iconeSvg("lapis")}</button><button data-dr-del="${d.id}" title="Excluir" aria-label="Excluir">${iconeSvg("lixo")}</button></span></li>`).join("")}</ul>` : `<p class="dr-vazio">${fimDeSemana ? "Sem atividades." : "Nenhuma atividade registrada."}</p>`}
    <div class="dr-extra"><div class="dr-add"><input data-dr-novo="${iso}" placeholder="Adicionar atividade feita neste dia…"><select data-dr-cat="${iso}">${cats}</select><button data-dr-add="${iso}">Adicionar</button></div>
    <textarea class="dr-nota" data-dr-nota="${iso}" rows="1" placeholder="Anotação do dia (feriado, sem energia…)">${escaparHtml(nota)}</textarea></div>
  </article>`;
}

function diarioRender() {
  const alvo = document.getElementById("pagina-diario");
  if (!alvo || !alvo.dataset.pronto) return;
  if (!DIARIO.semana) DIARIO.semana = inicioSemanaISO(hojeISO());
  const seg = DIARIO.semana, dias = [0, 1, 2, 3, 4, 5, 6].map((i) => somarDiasISO(seg, i));
  const total = dias.reduce((s, d) => s + diarioAtividades(d).length, 0);
  const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.drNovo : "";
  alvo.innerHTML = `<div class="dr-topo">
      <div class="dr-nav"><button data-dr-sem="-1" aria-label="Semana anterior">‹</button><button data-dr-sem="0">Hoje</button><button data-dr-sem="1" aria-label="Próxima semana">›</button></div>
      <div class="dr-titulo"><h2>Semana ${diarioNumeroSemana(seg)}</h2><small>${formatarDataBR(seg).slice(0, 5)} a ${formatarDataBR(dias[6]).slice(0, 5)} · ${total} atividade${total === 1 ? "" : "s"} · ${escaparHtml(nomeClienteFixo())}</small></div>
      <button data-dr-semana="1" class="dr-copiar-sem">${iconeSvg("copiar")} Copiar semana</button>
    </div>
    <div class="dr-dias">${dias.map(diarioHtmlDia).join("")}</div>
    <p class="dr-rodape">Mostra as atividades concluídas do cliente fixo, como na planilha. O que você conclui em Tarefas aparece aqui no mesmo dia.</p>`;
  let cat = ""; try { cat = localStorage.getItem("crm_diario_cat") || ""; } catch (e) { /* sem storage */ }
  if (cat) alvo.querySelectorAll("[data-dr-cat]").forEach((x) => { x.value = cat; });
  if (foco) { const i = alvo.querySelector(`[data-dr-novo="${foco}"]`); if (i) i.focus(); }
}

function diarioAdicionar(iso) {
  const inp = document.querySelector(`[data-dr-novo="${iso}"]`), sel = document.querySelector(`[data-dr-cat="${iso}"]`);
  const titulo = inp ? inp.value.trim() : ""; if (!titulo) return;
  const categoria = sel ? sel.value : "Suporte";
  try { localStorage.setItem("crm_diario_cat", categoria); } catch (e) { /* sem storage */ }
  diarioMutar((e) => {
    const vp = clienteFixo();
    e.demandas.push({ id: gerarId(), cliente: vp ? vp.nome : nomeClienteFixo(), clienteId: vp ? vp.id : undefined, titulo, data: iso, planejadaPara: iso, status: "concluida", categoria });
  });
  const novo = document.querySelector(`[data-dr-novo="${iso}"]`); if (novo) novo.focus();
}

function diarioLigarEventos(alvo) {
  alvo.addEventListener("click", (ev) => {
    const q = (s) => ev.target.closest(s); let b;
    if ((b = q("[data-dr-sem]"))) { const n = Number(b.dataset.drSem); DIARIO.semana = n === 0 ? inicioSemanaISO(hojeISO()) : somarDiasISO(DIARIO.semana, n * 7); diarioRender(); }
    else if ((b = q("[data-dr-ok]"))) { const iso = b.dataset.drOk; diarioMutar((e) => { e.diarioMarcas = e.diarioMarcas || {}; if (e.diarioMarcas[iso] === "verde") delete e.diarioMarcas[iso]; else e.diarioMarcas[iso] = "verde"; }); }
    else if ((b = q("[data-dr-copiar]"))) diarioCopiar(diarioTexto(b.dataset.drCopiar, false));
    else if ((b = q("[data-dr-semana]"))) diarioCopiar([0, 1, 2, 3, 4, 5, 6].map((i) => diarioTexto(somarDiasISO(DIARIO.semana, i), true)).filter(Boolean).join("\n"));
    else if ((b = q("[data-dr-add]"))) diarioAdicionar(b.dataset.drAdd);
    else if ((b = q("[data-dr-edit]"))) {
      const d = (ESTADO.demandas || []).find((x) => x.id === b.dataset.drEdit); if (!d) return;
      const t = prompt("Editar atividade:", d.titulo); if (t === null || !t.trim()) return;
      const c = prompt("Categoria (" + DIARIO_CATEGORIAS.join(", ") + "):", d.categoria || "");
      diarioMutar((e) => { const x = e.demandas.find((y) => y.id === d.id); if (x) { x.titulo = t.trim(); if (c !== null && DIARIO_CATEGORIAS.includes(c.trim())) x.categoria = c.trim(); } });
    }
    else if ((b = q("[data-dr-del]"))) {
      const id = b.dataset.drDel; if (!confirm("Excluir esta atividade do diário?")) return;
      diarioMutar((e) => { e.demandas = e.demandas.filter((x) => x.id !== id); });
    }
  });
  alvo.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.dataset && ev.target.dataset.drNovo) { ev.preventDefault(); diarioAdicionar(ev.target.dataset.drNovo); } });
  alvo.addEventListener("change", (ev) => {
    const t = ev.target; if (!t.dataset || !t.dataset.drNota) return;
    const iso = t.dataset.drNota, v = t.value.trim();
    atualizarEstado((e) => { e.diarioNotas = e.diarioNotas || {}; if (v) e.diarioNotas[iso] = v; else delete e.diarioNotas[iso]; });
  });
}

function renderizarPaginaDiario() {
  const alvo = document.getElementById("pagina-diario");
  if (!alvo) return;
  if (!alvo.dataset.pronto) { alvo.dataset.pronto = "1"; diarioLigarEventos(alvo); }
  diarioRender();
}
