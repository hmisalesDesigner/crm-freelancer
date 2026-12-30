/**
 * em-foco.js
 * Bloco "Em foco" do Painel: um cartão por projeto em andamento, com o PRÓXIMO PASSO de cada um.
 * Demandas que surgem de repente entram pelo campo "Surgiu algo": viram urgentes, aparecem no topo
 * e os cartões ficam em pausa até você concluir. Etapas que dependem de outra pessoa ficam "aguardando"
 * (projeto.bloqueios = [{ etapa, motivo, ate? }]) e saem do caminho sozinhas na data combinada.
 */
const EM_FOCO_MAX = 4;

function efBloqueio(pj, etapaNome) {
  const hoje = hojeISO();
  return (pj.bloqueios || []).find((b) => b.etapa === etapaNome && (!b.ate || b.ate > hoje));
}

function efAtraso(pj) { return pj.prazo && pj.prazo < hojeISO() ? diasEntre(pj.prazo, hojeISO()) : 0; }

function efProjetos() {
  const lista = (ESTADO.projetosVideo || []).filter((pj) => pj.modulos.length && pj.modulos.some((m) => !itemCompleto(pj, m)));
  const info = lista.map((pj) => {
    const m = pj.modulos.find((x) => x.id === pj.ativoId && !itemCompleto(pj, x)) || pj.modulos.find((x) => !itemCompleto(pj, x));
    const idx = proximaEtapa(pj, m), nome = etapasDe(pj)[idx];
    return { pj, m, idx, nome, bloq: efBloqueio(pj, nome), atraso: efAtraso(pj) };
  });
  const peso = (x) => (x.bloq ? 2 : 0) + (x.atraso || x.pj.prazo ? 0 : 1);
  return info.sort((a, b) => peso(a) - peso(b) || b.atraso - a.atraso || (a.pj.prazo || "9999").localeCompare(b.pj.prazo || "9999"));
}

function efCartao(x, pausado) {
  const { pj, m, idx, nome, bloq, atraso } = x;
  const etapas = etapasDe(pj), feitas = (m.feitas || []).length;
  const prontos = pj.modulos.filter((i) => itemCompleto(pj, i)).length;
  const chips = [
    atraso ? `<span class="ef-chip ef-atraso">Atrasado ${atraso} dia${atraso > 1 ? "s" : ""}</span>` : pj.prazo ? `<span class="ef-chip">Prazo ${formatarDataBR(pj.prazo).slice(0, 5)}</span>` : "",
    bloq ? `<span class="ef-chip ef-espera">⏳ Aguardando${bloq.ate ? " até " + formatarDataBR(bloq.ate).slice(0, 5) : ""}</span>` : "",
    pausado ? `<span class="ef-chip">Em pausa</span>` : ""].join("");
  return `<article class="ef-card${bloq ? " espera" : ""}${pausado ? " pausado" : ""}" data-ef-pj="${pj.id}">
    <div class="ef-topo"><div><h4>${escaparHtml(pj.nome)}</h4><small>${escaparHtml(pj.cliente || "")} · ${prontos}/${pj.modulos.length} ${escaparHtml(String(pj.rotulo || "item").toLowerCase())}${pj.modulos.length === 1 ? "" : "s"}</small></div><div class="ef-chips">${chips}</div></div>
    ${pj.modulos.length > 1 ? `<select class="ef-sel" data-ef-item aria-label="Trocar item">${pj.modulos.map((i) => `<option value="${i.id}"${i.id === m.id ? " selected" : ""}>${escaparHtml(i.nome.replace(/ — .*/, ""))}${itemCompleto(pj, i) ? " ✔" : ""}</option>`).join("")}</select>` : `<p class="ef-item">${escaparHtml(m.nome)}</p>`}
    <div class="ef-barra" title="${feitas}/${etapas.length} etapas"><i style="width:${Math.round((feitas / etapas.length) * 100)}%"></i></div>
    <div class="ef-prox"><small>Próximo passo · ${feitas}/${etapas.length}</small><b>${escaparHtml(nome)}</b></div>
    ${bloq ? `<p class="ef-motivo">${escaparHtml(bloq.motivo || "")}</p>` : ""}
    <div class="ef-acoes">
      ${bloq ? `<button class="botao secundario pequeno" data-ef-retomar>Retomar</button>` : `<button class="botao pequeno" data-ef-concluir>✔ Concluí</button><button class="botao secundario pequeno" data-ef-aguardar>⏳ Aguardar alguém</button>`}
    </div>
  </article>`;
}

function renderizarEmFoco() {
  const alvo = document.getElementById("em-foco");
  if (!alvo) return;
  const todos = efProjetos();
  const urgentes = (ESTADO.demandas || []).filter((d) => d.urgente && d.status !== "concluida");
  const pausado = urgentes.length > 0;
  const mostrar = todos.slice(0, EM_FOCO_MAX);
  alvo.innerHTML = `
    <div class="cabecalho-secao">
      <h3 class="titulo-pilula">Em foco <b>${todos.length}</b></h3>
      <form class="ef-novo" id="ef-novo"><input id="ef-novo-txt" placeholder="Surgiu algo agora? Escreva e tecle Enter" autocomplete="off"><button class="botao pequeno" type="submit">🚨 Urgente</button></form>
    </div>
    ${urgentes.length ? `<div class="ef-urgente">${urgentes.map((d) => `<div><b>🚨 ${escaparHtml(d.titulo)}</b><button class="botao pequeno" data-ef-urg="${d.id}">✔ Resolvido</button></div>`).join("")}<small>Os projetos abaixo ficam em pausa e voltam ao normal quando você resolver.</small></div>` : ""}
    <div class="ef-grade">${mostrar.map((x) => efCartao(x, pausado)).join("") || `<p class="card-sub">Nenhum projeto em andamento. Cadastre em Projetos.</p>`}</div>
    ${todos.length > EM_FOCO_MAX ? `<p class="ef-mais"><button class="chip" data-ir="projetos">Ver os outros ${todos.length - EM_FOCO_MAX} em Projetos</button></p>` : ""}`;

  const por = (id) => todos.find((x) => x.pj.id === id);
  alvo.querySelector("#ef-novo").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const txt = alvo.querySelector("#ef-novo-txt").value.trim(); if (!txt) return;
    const fixo = (ESTADO.clientes || []).find((c) => c.id === (ESTADO.configuracoes || {}).clienteFixoId);
    atualizarEstado((e) => e.demandas.push({ id: gerarId(), cliente: fixo ? fixo.nome : "", clienteId: fixo ? fixo.id : undefined, titulo: txt, data: hojeISO(), planejadaPara: hojeISO(), status: "fazer", prioridade: "alta", urgente: true, categoria: "Suporte", criadaEm: hojeISO() }));
    atualizarPainel();
  });
  alvo.querySelectorAll("[data-ef-urg]").forEach((b) => b.addEventListener("click", () => { atualizarEstado((e) => { const d = e.demandas.find((x) => x.id === b.dataset.efUrg); if (d) concluirDemanda(d); }); atualizarPainel(); }));
  alvo.querySelectorAll("[data-ef-pj]").forEach((card) => {
    const x = por(card.dataset.efPj); if (!x) return;
    const q = (s) => card.querySelector(s);
    if (q("[data-ef-item]")) q("[data-ef-item]").addEventListener("change", (ev) => { atualizarEstado((e) => { e.projetosVideo.find((p) => p.id === x.pj.id).ativoId = ev.target.value; }); renderizarEmFoco(); });
    if (q("[data-ef-concluir]")) q("[data-ef-concluir]").addEventListener("click", () => { concluirEtapaModulo(x.pj.id, x.m.id, x.idx); atualizarPainel(); });
    if (q("[data-ef-aguardar]")) q("[data-ef-aguardar]").addEventListener("click", () => {
      const motivo = prompt(`Aguardando quem ou o quê para "${x.nome}"?`, ""); if (motivo === null) return;
      const ate = prompt("Até que dia? (AAAA-MM-DD, ou deixe vazio)", ""); if (ate === null) return;
      atualizarEstado((e) => { const p = e.projetosVideo.find((y) => y.id === x.pj.id); (p.bloqueios = p.bloqueios || []).push({ etapa: x.nome, motivo: motivo.trim(), ate: /^\d{4}-\d{2}-\d{2}$/.test(ate.trim()) ? ate.trim() : undefined }); });
      renderizarEmFoco();
    });
    if (q("[data-ef-retomar]")) q("[data-ef-retomar]").addEventListener("click", () => { atualizarEstado((e) => { const p = e.projetosVideo.find((y) => y.id === x.pj.id); p.bloqueios = (p.bloqueios || []).filter((b) => b.etapa !== x.nome); }); renderizarEmFoco(); });
  });
  alvo.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => irParaPagina(b.dataset.ir)));
}
