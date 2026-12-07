/**
 * projetos-hub.js
 * Página "Projetos": todos os projetos de todos os clientes, com etapas, prazo do projeto e prazo de cada item,
 * dias restantes / dias de atraso e o ritmo necessário (etapas por dia útil) para chegar a tempo.
 * Usa o mesmo modelo de projetos.js (projetosVideo): { ..., prazo?: "AAAA-MM-DD", modulos: [{ ..., prazo? }] }.
 */

/** Dias úteis (seg–sex) de hoje até o prazo, contando os dois dias. */
function diasUteisAte(prazo) {
  let n = 0;
  for (let d = hojeISO(), i = 0; d <= prazo && i < 800; d = somarDiasISO(d, 1), i++) { const w = new Date(d + "T12:00:00").getDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
function etapasRestantes(pj) { return pj.modulos.reduce((s, m) => s + etapasDe(pj).filter((_, k) => !(m.feitas || []).includes(k)).length, 0); }
function projetoCompleto(pj) { return pj.modulos.length > 0 && pj.modulos.every((m) => itemCompleto(pj, m)); }

/** { texto, classe, dias } do prazo (null se não há prazo). */
function infoPrazo(iso, completo) {
  if (!iso) return null;
  if (completo) return { texto: "Entregue", classe: "ok", dias: 0 };
  const n = diasEntre(hojeISO(), iso);
  if (n < 0) return { texto: `Atrasado ${-n} dia${n === -1 ? "" : "s"}`, classe: "atrasado", dias: n };
  if (n === 0) return { texto: "Vence hoje", classe: "hoje", dias: 0 };
  if (n === 1) return { texto: "Vence amanhã", classe: "breve", dias: 1 };
  return { texto: `Faltam ${n} dias`, classe: n <= 7 ? "breve" : "folga", dias: n };
}
function chipPrazo(iso, completo) {
  const p = infoPrazo(iso, completo); if (!p) return "";
  return `<span class="pz ${p.classe}" title="Prazo: ${formatarDataBR(iso)}">${p.classe === "ok" ? "✔" : "⏰"} ${p.texto} · ${formatarDataBR(iso).slice(0, 5)}</span>`;
}
function chipPrazoProjeto(pj) { return chipPrazo(pj.prazo, projetoCompleto(pj)); }

/** Frase do ritmo necessário, ex.: "Faltam 12 etapas em 8 dias úteis (≈ 1,5 por dia)". */
function textoRitmo(pj) {
  if (!pj.prazo || projetoCompleto(pj)) return "";
  const falta = etapasRestantes(pj); if (!falta) return "";
  const n = diasEntre(hojeISO(), pj.prazo);
  if (n < 0) return `Faltam ${falta} etapa${falta === 1 ? "" : "s"}. O prazo passou: vale combinar uma nova data.`;
  const uteis = Math.max(1, diasUteisAte(pj.prazo));
  const ritmo = (falta / uteis).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `Faltam ${falta} etapa${falta === 1 ? "" : "s"} em ${uteis} dia${uteis === 1 ? "" : "s"} útei${uteis === 1 ? "l" : "s"} (≈ ${ritmo} por dia).`;
}

function htmlProjetoHub(pj, i) {
  const total = pj.modulos.length, prontos = pj.modulos.filter((m) => itemCompleto(pj, m)).length;
  const pct = total ? Math.round((prontos / total) * 100) : 0;
  const cor = ["var(--c-violeta)", "var(--c-verde)", "var(--c-azul)", "var(--c-ambar)"][i % 4];
  const emFoco = !!pj.foco;
  const ritmo = textoRitmo(pj);
  return `<article class="ph-proj" data-ph-pj="${pj.id}">
    <header class="ph-topo">
      <span class="icone-tile" style="--c:${cor}">📁</span>
      <div class="ph-nome"><b>${escaparHtml(pj.nome)}</b><small>${escaparHtml(pj.cliente || "Sem cliente")} · ${prontos} de ${total} ${escaparHtml(rotuloItem(pj).toLowerCase())}${total === 1 ? "" : "s"} · ${pct}%${emFoco ? " · 🎯 em foco" : ""}</small></div>
      ${chipPrazoProjeto(pj)}
      <label class="ph-data" title="Prazo do projeto">Prazo<input type="date" data-ph-prazo="${pj.id}" value="${escaparHtml(pj.prazo || "")}"></label>
    </header>
    <div class="barra-progresso"><div class="barra-progresso-interna" style="width:${pct}%;background:${cor}"></div></div>
    ${ritmo ? `<p class="ph-ritmo">${ritmo}</p>` : ""}
    <div class="ph-itens">${pj.modulos.map((m) => {
      const idx = proximaEtapa(pj, m), completo = idx < 0;
      return `<div class="pp-item"><div class="pp-item-topo"><b>${escaparHtml(m.nome)}</b>${chipPrazo(m.prazo, completo)}
        <label class="ph-data">Prazo<input type="date" data-ph-prazo-item="${pj.id}|${m.id}" value="${escaparHtml(m.prazo || "")}"></label>
        ${completo ? `<span class="selo aceito">Completo</span>` : `<button class="botao pequeno" data-ph-concluir="${pj.id}|${m.id}|${idx}">✔ ${escaparHtml(etapasDe(pj)[idx].replace(/ \(.*/, ""))}</button>`}
        <button class="botao perigo pequeno" data-ph-del-item="${pj.id}|${m.id}" title="Remover item" aria-label="Remover item">✕</button></div>
        <div class="passos">${htmlPassos(pj, m)}</div></div>`;
    }).join("") || `<p class="card-sub">Nenhum ${escaparHtml(rotuloItem(pj).toLowerCase())} ainda.</p>`}</div>
    <div class="pp-add"><input data-ph-novo="${pj.id}" placeholder="Novo ${escaparHtml(rotuloItem(pj).toLowerCase())}…"><button class="botao secundario pequeno" data-ph-add="${pj.id}">+ Adicionar</button>
      ${emFoco ? "" : `<button class="botao secundario pequeno" data-ph-foco="${pj.id}">🎯 Pôr em foco</button>`}
      ${pj.clienteId ? `<button class="botao secundario pequeno" data-ph-cliente="${pj.clienteId}">↗ Cliente</button>` : ""}
      <button class="botao perigo pequeno" data-ph-del="${pj.id}">Excluir projeto</button></div>
  </article>`;
}

function renderizarPaginaProjetos() {
  const alvo = document.getElementById("pagina-projetos"); if (!alvo) return;
  if (!alvo.dataset.pronto) { alvo.dataset.pronto = "1"; projetosHubEventos(alvo); }
  const lista = (ESTADO.projetosVideo || []).slice().sort((a, b) => (projetoCompleto(a) - projetoCompleto(b)) || (a.prazo || "9999").localeCompare(b.prazo || "9999"));
  const atrasados = lista.filter((p) => p.prazo && !projetoCompleto(p) && p.prazo < hojeISO()).length;
  const clientes = (ESTADO.clientes || []).map((c) => `<option value="${c.id}">${escaparHtml(c.nome)}</option>`).join("");
  alvo.innerHTML = `<div class="ph-cab"><h2>Projetos</h2><small>${lista.length} projeto${lista.length === 1 ? "" : "s"}${atrasados ? ` · <b class="ph-alerta">${atrasados} com prazo vencido</b>` : ""} · ordenados pelo prazo</small></div>
    <div class="ph-lista">${lista.map(htmlProjetoHub).join("") || `<p class="card-sub">Nenhum projeto ainda.</p>`}</div>
    <details class="mais-opcoes ph-novo"><summary>+ Novo projeto</summary>
      <div class="ph-form">
        <input id="ph-nome" placeholder="Nome do projeto">
        <div class="ph-linha"><select id="ph-cliente"><option value="">Cliente…</option>${clientes}</select><input id="ph-rotulo" value="Módulo" title="Como chamar cada item" style="max-width:130px"><label class="ph-data">Prazo<input type="date" id="ph-prazo-novo"></label></div>
        <label class="card-sub" for="ph-etapas">Etapas de cada item (uma por linha):</label>
        <textarea id="ph-etapas" rows="6">${ETAPAS_VIDEO.join("\n")}</textarea>
        <div><button class="botao" id="ph-criar">Criar projeto</button></div>
      </div></details>`;
}

function projetosHubEventos(alvo) {
  const refrescar = () => { renderizarPaginaProjetos(); };
  const achar = (e, id) => e.projetosVideo.find((p) => p.id === id);
  alvo.addEventListener("click", (ev) => {
    const q = (s) => ev.target.closest(s); let b;
    if ((b = q("[data-passo]"))) { alternarPasso(b.dataset.pj, b.dataset.mod, Number(b.dataset.passo)); refrescar(); }
    else if ((b = q("[data-ph-concluir]"))) { const [p, m, i] = b.dataset.phConcluir.split("|"); concluirEtapaModulo(p, m, Number(i)); refrescar(); }
    else if ((b = q("[data-ph-del-item]"))) {
      const [p, m] = b.dataset.phDelItem.split("|"); if (!confirm("Remover este item do projeto? As atividades já registradas continuam.")) return;
      atualizarEstado((e) => { const pj = achar(e, p); pj.modulos = pj.modulos.filter((x) => x.id !== m); if (pj.ativoId === m && pj.modulos[0]) pj.ativoId = pj.modulos[0].id; }); refrescar();
    }
    else if ((b = q("[data-ph-foco]"))) { atualizarEstado((e) => e.projetosVideo.forEach((p) => { p.foco = p.id === b.dataset.phFoco; })); refrescar(); }
    else if ((b = q("[data-ph-del]"))) { if (!confirm("Excluir este projeto? As atividades já registradas continuam no histórico.")) return; atualizarEstado((e) => { e.projetosVideo = e.projetosVideo.filter((p) => p.id !== b.dataset.phDel); }); refrescar(); }
    else if ((b = q("[data-ph-cliente]"))) abrirPainelCliente(b.dataset.phCliente);
    else if ((b = q("[data-ph-add]"))) projetosHubAdicionar(b.dataset.phAdd, alvo, refrescar);
    else if (q("#ph-criar")) {
      const nome = document.getElementById("ph-nome").value.trim(); if (!nome) { alert("Dê um nome ao projeto."); return; }
      const etapas = document.getElementById("ph-etapas").value.split("\n").map((x) => x.trim()).filter(Boolean); if (!etapas.length) { alert("Informe ao menos uma etapa."); return; }
      const cid = document.getElementById("ph-cliente").value, cli = (ESTADO.clientes || []).find((c) => c.id === cid), prazo = document.getElementById("ph-prazo-novo").value;
      atualizarEstado((e) => { e.projetosVideo.push({ id: gerarId(), nome, cliente: cli ? cli.nome : "", clienteId: cli ? cli.id : undefined, rotulo: document.getElementById("ph-rotulo").value.trim() || "Item", etapas, prazo: prazo || undefined, modulos: [], foco: !e.projetosVideo.some((p) => p.foco) }); });
      refrescar();
    }
  });
  alvo.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.dataset && ev.target.dataset.phNovo) { ev.preventDefault(); projetosHubAdicionar(ev.target.dataset.phNovo, alvo, refrescar); } });
  alvo.addEventListener("change", (ev) => {
    const t = ev.target, ds = t.dataset || {};
    if (ds.phPrazo) { atualizarEstado((e) => { const pj = achar(e, ds.phPrazo); if (t.value) pj.prazo = t.value; else delete pj.prazo; }); refrescar(); }
    else if (ds.phPrazoItem) { const [p, m] = ds.phPrazoItem.split("|"); atualizarEstado((e) => { const it = achar(e, p).modulos.find((x) => x.id === m); if (t.value) it.prazo = t.value; else delete it.prazo; }); refrescar(); }
  });
}
function projetosHubAdicionar(id, alvo, refrescar) {
  const inp = alvo.querySelector(`[data-ph-novo="${id}"]`), nome = inp ? inp.value.trim() : ""; if (!nome) return;
  atualizarEstado((e) => { const pj = e.projetosVideo.find((x) => x.id === id), novo = { id: gerarId(), nome, feitas: [] }; pj.modulos.push(novo); if (!pj.ativoId) pj.ativoId = novo.id; });
  refrescar();
}
