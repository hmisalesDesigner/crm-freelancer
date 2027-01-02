/**
 * tvs.js
 * TVs das filiais: cadastro (AnyDesk ou grupo do Teams) e o checklist de cada lançamento
 * semanal do vídeo motivacional: link online, mensagem, setor que lê, status de cada TV e texto pronto para o WhatsApp.
 * ESTADO.tvs = [{ id, nome: "FL46", filial, anydesk, anydeskNome: "TV 46", metodo: "anydesk"|"teams", empresa }]
 * ESTADO.lancamentosTv = [{ id, video, link, mensagem, setor, entregarA, data, envios: { [tvId]: { status: "ok"|"fazendo"|"offline", hora } } }]
 */
let TV_FORM = null; // null | "novo" | "editar"

function tvLancAtual() { return (ESTADO.lancamentosTv || [])[0] || null; }
function tvOrdenadas() {
  const num = (t) => { const m = String(t.nome || "").match(/\d+/); return t.metodo === "whatsapp" ? 999 : m ? Number(m[0]) : 500; };
  return (ESTADO.tvs || []).slice().sort((a, b) => (a.ativa === false) - (b.ativa === false) || num(a) - num(b));
}
function tvContagem(l) {
  const tvs = (ESTADO.tvs || []).filter((t) => t.ativa !== false), e = (l && l.envios) || {};
  const st = (t) => (e[t.id] || {}).status;
  return { total: tvs.length, ok: tvs.filter((t) => st(t) === "ok").length, off: tvs.filter((t) => st(t) === "offline").length, fazendo: tvs.filter((t) => st(t) === "fazendo").length };
}
/** Senha da TV: a própria (se tiver) ou a senha padrão. Fica só nos dados do usuário, nunca no código. */
function tvSenha(t) { return (t && t.senha) || (ESTADO.configuracoes || {}).senhaTvPadrao || ""; }
function tvFmtId(id) { return String(id || "").replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
function tvTarefaLancamento() {
  const hoje = hojeISO();
  return (ESTADO.demandas || []).find((d) => d.status !== "concluida" && /lan[cç]ar o v[ií]deo motivacional/i.test(d.titulo || "") && (d.data || "") <= hoje);
}
/** Texto no formato que você manda no grupo: "FL16 ✅", "FL60 - estou nessa"... */
function tvTextoWhats(l) {
  const e = (l && l.envios) || {};
  const linhas = tvOrdenadas().filter((t) => t.ativa !== false).map((t) => {
    const st = (e[t.id] || {}).status;
    if ((t.metodo === "teams" || t.teams) && st !== "fazendo" && st !== "offline") return `${t.nome} - Pega no grupo do teams`;
    if (st === "ok") return `${t.nome} ✅`;
    if (st === "fazendo") return `${t.nome} - estou nessa`;
    if (st === "offline") return `${t.nome} - TV desligada, tento mais tarde`;
    if (t.metodo === "teams" || t.teams) return `${t.nome} - Pega no grupo do teams`;
    return "";
  }).filter(Boolean);
  return "Vídeo nas filiais:\n" + linhas.join("\n");
}
function tvSaudacao() { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }
/** Texto para o grupo da empresa: link + aviso de que a arte da mensagem vai junto + setor que lê. */
function tvTextoGrupo(l) {
  return `${tvSaudacao()} pessoal, segue o vídeo motivacional e a mensagem para a leitura.\n${l.link || ""}${l.setor ? `\nO setor que vai ler é ${l.setor}${l.entregarA ? `, entregar para ${l.entregarA}` : ""}.` : ""}`;
}
/** Texto para o contato de uma TV que recebe pelo WhatsApp. */
function tvTextoContato(t, l) {
  const nome = String(t.contato || "").split(/[ (]/)[0];
  return `${tvSaudacao()}${nome ? " " + nome : ""}, segue o link do vídeo motivacional e a mensagem para a leitura.\n${l.link || ""}`;
}
function tvNomeDoLink(link) {
  const m = String(link || "").match(/\/([^/?#]+)\.(mp4|mov|m4v)/i);
  return m ? decodeURIComponent(m[1]) : "";
}
function tvCopiar(texto, botao, rotulo) {
  const ok = () => { if (botao) { const o = botao.innerHTML; botao.innerHTML = rotulo || "Copiado!"; setTimeout(() => { botao.innerHTML = o; }, 1300); } };
  if (navigator.clipboard) navigator.clipboard.writeText(texto).then(ok).catch(() => prompt("Copie:", texto)); else prompt("Copie:", texto);
}

function htmlFormLancamento(l) {
  const v = l || {};
  return `<form class="tv-form" id="tv-form">
    <h3 class="ag-sub">${TV_FORM === "novo" ? "Novo lançamento da semana" : "Editar lançamento"}</h3>
    <label class="tv-larga">Link online do vídeo (Dropbox)<input id="tv-f-link" value="${escaparHtml(v.link || "")}" placeholder="Cole o link do Dropbox" autocomplete="off"></label>
    <label>Nome do vídeo<input id="tv-f-video" value="${escaparHtml(v.video || "")}" placeholder="VideoMot06Jan27_..." autocomplete="off"></label>
    <label>Exibição<input id="tv-f-data" type="date" value="${v.data || hojeISO()}"></label>
    <label>Setor que lê a mensagem<input id="tv-f-setor" value="${escaparHtml(v.setor || "")}" placeholder="Ex.: Logística" autocomplete="off"></label>
    <label>Entregar para<input id="tv-f-entregar" value="${escaparHtml(v.entregarA || "")}" placeholder="Ex.: nome do responsável" autocomplete="off"></label>
    <div class="tv-larga tv-form-botoes"><button class="botao pequeno" type="submit">${TV_FORM === "novo" ? "Começar lançamento" : "Salvar"}</button><button class="chip" type="button" data-tv-cancelar>Cancelar</button></div>
  </form>`;
}

/** Cliente que tem o projeto das TVs (vídeo motivacional semanal). Padrão: o cliente fixo. */
function tvClienteId() { const c = ESTADO.configuracoes || {}; return c.tvsClienteId || c.clienteFixoId || null; }
/** As TVs aparecem dentro da aba "TVs filiais" do cliente; a página solta só é usada se não houver cliente configurado. */
function tvAlvo() {
  const slot = document.getElementById("pc-tvs-slot"), det = document.getElementById("pagina-cliente-detalhe");
  return slot && det && det.classList.contains("ativa") ? slot : document.getElementById("pagina-tvs");
}
function renderizarPaginaTvs() {
  const alvo = tvAlvo(); if (!alvo) return;
  const tvs = tvOrdenadas(), l = tvLancAtual(), c = tvContagem(l), e = (l && l.envios) || {};
  const pct = c.total ? Math.round((c.ok / c.total) * 100) : 0;
  const tarefa = tvTarefaLancamento();
  const tile = (t) => {
    const st = (e[t.id] || {}).status, hora = (e[t.id] || {}).hora, teams = t.metodo === "teams";
    const acesso = t.metodo === "whatsapp" ? `<span class="tv-teams tv-zap">WhatsApp: ${escaparHtml(t.contato || "contato")}</span>${l ? `<button data-tv-contato="${t.id}" title="Copiar o texto com o link para mandar no WhatsApp">copiar texto</button>` : ""}`
      : teams ? `<span class="tv-teams">Pega no grupo do Teams</span>`
      : t.anydesk ? `<button data-tv-copiar="${t.anydesk}" title="Copiar o ID">${tvFmtId(t.anydesk)} <span>copiar</span></button><a href="anydesk:${String(t.anydesk).replace(/\D/g, "")}" title="Abrir no AnyDesk">abrir</a><button data-tv-senha="${t.id}" title="${tvSenha(t) ? "Copiar a senha" : "Cadastrar a senha"}">${tvSenha(t) ? "senha" : "+ senha"}</button>`
      : `<button data-tv-editar="${t.id}" class="vazio">+ ID do AnyDesk</button>`;
    if (t.ativa === false) return `<div class="tv-tile inativa"><div class="tv-topo"><span class="tv-ponto"></span><b>${escaparHtml(t.nome)}</b><button class="ps-ic" data-tv-editar="${t.id}" title="Editar TV" aria-label="Editar TV">✎</button></div><div class="tv-filial">Fora dos lançamentos${t.anydeskNome ? " · " + escaparHtml(t.anydeskNome) : ""}</div><div class="tv-acoes"><button data-tv-ativa="${t.id}">Voltar a receber</button></div></div>`;
    return `<div class="tv-tile ${st || "pend"}">
      <div class="tv-topo"><span class="tv-ponto"></span><b>${escaparHtml(t.nome)}</b><button class="ps-ic" data-tv-ativa="${t.id}" title="Tirar dos lançamentos" aria-label="Tirar dos lançamentos">⏸</button><button class="ps-ic" data-tv-editar="${t.id}" title="Editar TV" aria-label="Editar TV">✎</button></div>
      <div class="tv-filial">${escaparHtml(t.filial || "")}${t.anydeskNome ? ` · ${escaparHtml(t.anydeskNome)}` : ""}${t.empresa && t.metodo === "whatsapp" ? ` <span class="chip-mini">${escaparHtml(t.empresa)}</span>` : ""}</div>
      <div class="tv-id">${acesso}</div>${t.teams && !teams ? `<span class="tv-teams">Pega no grupo do Teams</span>` : ""}${t.obs ? `<small class="tv-obs">${escaparHtml(t.obs)}</small>` : ""}
      ${l ? `<div class="tv-acoes"><button class="tv-ok${st === "ok" ? " on" : ""}" data-tv-st="${t.id}|ok">✓ ${st === "ok" && hora ? hora : "Enviado"}</button><button class="tv-faz${st === "fazendo" ? " on" : ""}" data-tv-st="${t.id}|fazendo" title="Estou nessa">Fazendo</button><button class="tv-off${st === "offline" ? " on" : ""}" data-tv-st="${t.id}|offline">Offline</button></div>` : ""}
    </div>`;
  };
  const hist = (ESTADO.lancamentosTv || []).slice(0, 10).map((x, i) => {
    const k = tvContagem(x), off = tvs.filter((t) => ((x.envios || {})[t.id] || {}).status === "offline").map((t) => t.nome);
    return `<div class="tv-hist"><div><b>${escaparHtml(x.video || "Vídeo")}</b><small>${formatarDataBR(x.data).slice(0, 5)}${x.setor ? ` · leitura: ${escaparHtml(x.setor)}` : ""}${off.length ? ` · offline: ${escaparHtml(off.join(", "))}` : ""}${i === 0 ? " · atual" : ""}</small></div><span class="tv-placar${k.ok === k.total ? " cheio" : ""}">${k.ok}/${k.total}</span></div>`;
  }).join("");
  const cabLanc = l ? `<div class="tv-cab">
      <div class="tv-cab-txt"><h3 class="ag-sub">${escaparHtml(l.video || "Vídeo da semana")}</h3>
        <p class="ag-plano">Exibição ${formatarDataBR(l.data)}${l.setor ? ` · leitura: <b>${escaparHtml(l.setor)}</b>` : ""}${l.entregarA ? ` · entregar para <b>${escaparHtml(l.entregarA)}</b>` : ""}</p>
        <div class="tv-botoes">${l.link ? `<button class="botao pequeno" data-tv-link>Copiar link do vídeo</button>` : `<button class="chip" data-tv-form="editar">+ link do vídeo</button>`}
          <button class="chip" data-tv-whats>Copiar status para o WhatsApp</button>
          <button class="chip" data-tv-form="editar">Editar</button></div></div>
      <div class="tv-prog"><button class="tv-grupo${(l.avisoGrupo || {}).ok ? " on" : ""}" data-tv-grupo title="Link, arte da mensagem e setor que lê, no grupo Treinamento Vendas">${(l.avisoGrupo || {}).ok ? `✓ Avisado no grupo ${l.avisoGrupo.hora || ""}` : "Avisar no grupo"}</button><button class="chip" data-tv-grupo-txt title="Copiar o texto do aviso">copiar aviso</button><br><b>${c.ok} de ${c.total}</b> enviadas${c.fazendo ? ` · ${c.fazendo} fazendo` : ""}${c.off ? ` · <em>${c.off} offline</em>` : ""}<div class="ag-barra"><i style="width:${pct}%"></i></div></div>
    </div>
    ${c.ok === c.total && c.total && tarefa ? `<div class="tv-aviso">Todas as TVs receberam o vídeo. <button class="botao pequeno" data-tv-concluir="${tarefa.id}">Concluir a tarefa "${escaparHtml(tarefa.titulo)}"</button></div>` : ""}
    ${c.off ? `<div class="tv-aviso alerta">TV offline: tente de novo mais tarde ou avise a filial.</div>` : ""}`
    : `<p class="card-sub">Nenhum lançamento ainda. Clique em "+ Novo lançamento" quando for subir o vídeo da semana.</p>`;
  alvo.innerHTML = `
    <div class="cal-topo"><h2 class="cal-titulo">TVs das filiais <span>${tvs.filter((t) => t.ativa !== false).length} TVs · vídeo e mensagem novos toda semana</span></h2><div class="tv-topo-btns"><button class="chip" data-tv-senha-padrao>${(ESTADO.configuracoes || {}).senhaTvPadrao ? "Senha padrão ✓" : "+ Senha padrão"}</button><button class="ws-pilula" data-tv-form="novo">+ Novo lançamento</button></div></div>
    <div class="ag-grade">
      <section class="ag-card">
        ${TV_FORM ? htmlFormLancamento(TV_FORM === "editar" ? l : null) : cabLanc}
        <div class="tv-grade">${tvs.map(tile).join("")}<button class="tv-tile tv-add" data-tv-add>+ Adicionar TV</button></div>
      </section>
      <aside class="ag-lado">
        <section class="ag-card"><h3 class="ag-sub">Histórico</h3>${hist || `<p class="card-sub">Sem lançamentos.</p>`}</section>
        <section class="ag-card"><h3 class="ag-sub">Passo a passo</h3><ol class="tv-passos"><li>"+ Novo lançamento": cole o link do Dropbox e o setor que lê.</li><li>"Copiar aviso" e mande no grupo com a arte da mensagem.</li><li>Em cada TV: copie o ID, conecte no AnyDesk e marque <b>Fazendo</b>.</li><li>Cole o link no navegador da TV, baixe o vídeo e marque <b>✓ Enviado</b>.</li><li>TV pelo WhatsApp: "copiar texto" e mande para o contato com a arte.</li><li>"Copiar status para o WhatsApp" e mande no grupo.</li></ol></section>
      </aside>
    </div>`;
  ligarTvs(alvo);
}

function tvAtualizar(fn) { atualizarEstado((e) => { e.tvs = e.tvs || []; e.lancamentosTv = e.lancamentosTv || []; fn(e); }); renderizarPaginaTvs(); }

function ligarTvs(alvo) {
  if (alvo.dataset.ligado) return;
  alvo.dataset.ligado = "1";
  alvo.addEventListener("input", (ev) => {
    if (ev.target.id !== "tv-f-link") return;
    const nome = tvNomeDoLink(ev.target.value), campo = alvo.querySelector("#tv-f-video");
    if (nome && campo && !campo.value.trim()) campo.value = nome;
  });
  alvo.addEventListener("click", (ev) => {
    const q = (s) => ev.target.closest(s); let b;
    const l = tvLancAtual();
    if ((b = q("[data-tv-copiar]"))) { const span = b.querySelector("span"); tvCopiar(b.dataset.tvCopiar.replace(/\D/g, "")); if (span) { span.textContent = "copiado!"; setTimeout(() => { span.textContent = "copiar"; }, 1300); } return; }
    if ((b = q("[data-tv-ativa]"))) return tvAtualizar((e) => { const t = e.tvs.find((x) => x.id === b.dataset.tvAtiva); if (t) { if (t.ativa === false) delete t.ativa; else t.ativa = false; } });
    if ((b = q("[data-tv-link]"))) return tvCopiar(l.link, b, "Link copiado!");
    if ((b = q("[data-tv-senha-padrao]"))) {
      const v = prompt("Senha padrão do AnyDesk das TVs (fica salva só nos seus dados):", (ESTADO.configuracoes || {}).senhaTvPadrao || ""); if (v === null) return;
      atualizarEstado((e) => { if (v.trim()) e.configuracoes.senhaTvPadrao = v.trim(); else delete e.configuracoes.senhaTvPadrao; }); return renderizarPaginaTvs();
    }
    if ((b = q("[data-tv-senha]"))) {
      const t = (ESTADO.tvs || []).find((x) => x.id === b.dataset.tvSenha);
      if (tvSenha(t) && !ev.altKey) return tvCopiar(tvSenha(t), b, "copiada!");
      const v = prompt(`Senha própria da ${t.nome} (vazio = usar a senha padrão):`, t.senha || ""); if (v === null) return;
      return tvAtualizar((e) => { const x = e.tvs.find((y) => y.id === t.id); if (v.trim()) x.senha = v.trim(); else delete x.senha; });
    }
    if ((b = q("[data-tv-grupo-txt]"))) return tvCopiar(tvTextoGrupo(l), b, "copiado!");
    if ((b = q("[data-tv-contato]"))) { const t = (ESTADO.tvs || []).find((x) => x.id === b.dataset.tvContato); return tvCopiar(tvTextoContato(t, l), b, "copiado!"); }
    if ((b = q("[data-tv-grupo]"))) { const agora = new Date(); return tvAtualizar((e) => { const x = e.lancamentosTv[0]; if ((x.avisoGrupo || {}).ok) delete x.avisoGrupo; else x.avisoGrupo = { ok: true, hora: `${agora.getHours()}h${String(agora.getMinutes()).padStart(2, "0")}` }; }); }
    if ((b = q("[data-tv-whats]"))) return tvCopiar(tvTextoWhats(l), b, "Status copiado!");
    if ((b = q("[data-tv-form]"))) { TV_FORM = b.dataset.tvForm; renderizarPaginaTvs(); const f = alvo.querySelector("#tv-f-link"); if (f) f.focus(); return; }
    if ((b = q("[data-tv-cancelar]"))) { TV_FORM = null; return renderizarPaginaTvs(); }
    if ((b = q("[data-tv-st]"))) {
      const [id, st] = b.dataset.tvSt.split("|"), agora = new Date();
      return tvAtualizar((e) => { const x = e.lancamentosTv[0]; if (!x) return; x.envios = x.envios || {}; if ((x.envios[id] || {}).status === st) delete x.envios[id]; else x.envios[id] = { status: st, hora: `${agora.getHours()}h${String(agora.getMinutes()).padStart(2, "0")}` }; });
    }
    if ((b = q("[data-tv-concluir]"))) { if (typeof tfConcluir === "function") tfConcluir(b.dataset.tvConcluir); return renderizarPaginaTvs(); }
    if ((b = q("[data-tv-add]")) || (b = q("[data-tv-editar]"))) {
      const t = b.dataset.tvEditar ? (ESTADO.tvs || []).find((x) => x.id === b.dataset.tvEditar) : null;
      const nome = prompt("Código da filial (como você manda no grupo, ex.: FL46). Deixe vazio para excluir:", t ? t.nome : "FL"); if (nome === null) return;
      if (t && !nome.trim()) { if (confirm(`Excluir ${t.nome}?`)) tvAtualizar((e) => { e.tvs = e.tvs.filter((x) => x.id !== t.id); }); return; }
      const filial = prompt("Cidade / filial:", t ? t.filial || "" : ""); if (filial === null) return;
      const id = prompt("ID do AnyDesk (só números). Deixe vazio se a filial pega no grupo do Teams:", t ? t.anydesk || "" : ""); if (id === null) return;
      const senha = prompt("Senha própria desta TV (deixe vazio para usar a senha padrão):", t ? t.senha || "" : ""); if (senha === null) return;
      const dados = { senha: senha.trim() || undefined, nome: nome.trim(), filial: filial.trim(), anydesk: id.replace(/\D/g, ""), metodo: id.replace(/\D/g, "") ? "anydesk" : "teams", empresa: (t && t.empresa) || "" };
      const n = nome.match(/\d+/); if (dados.metodo === "anydesk" && n && !(t && t.anydeskNome)) dados.anydeskNome = "TV " + n[0];
      return tvAtualizar((e) => { if (t) Object.assign(e.tvs.find((x) => x.id === t.id), dados); else e.tvs.push({ id: gerarId(), ...dados }); });
    }
  });
  alvo.addEventListener("submit", (ev) => {
    if (ev.target.id !== "tv-form") return;
    ev.preventDefault();
    const v = (id) => alvo.querySelector(id).value.trim();
    const dados = { link: v("#tv-f-link"), video: v("#tv-f-video") || tvNomeDoLink(v("#tv-f-link")) || "Vídeo da semana", data: v("#tv-f-data") || hojeISO(), setor: v("#tv-f-setor"), entregarA: v("#tv-f-entregar") };
    const modo = TV_FORM; TV_FORM = null;
    tvAtualizar((e) => { if (modo === "novo" || !e.lancamentosTv[0]) e.lancamentosTv.unshift({ id: gerarId(), envios: {}, ...dados }); else Object.assign(e.lancamentosTv[0], dados); });
  });
}
