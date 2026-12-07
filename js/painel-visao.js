/**
 * painel-visao.js
 * Blocos de abertura do Painel, no formato de dashboard: faixa de boas-vindas,
 * cartões de números, projetos com progresso e a grade da semana por tipo de atividade.
 */
const COR_CATEGORIA_PAINEL = { "Arte": "var(--c-violeta)", "Vídeo/Áudio": "var(--c-ambar)", "Suporte": "var(--c-azul)", "Revisão": "var(--c-verde)" };
const ICONE_CATEGORIA_PAINEL = { "Arte": "🎨", "Vídeo/Áudio": "🎬", "Suporte": "🛠️", "Revisão": "🔍" };

/** Faixa de boas-vindas com a data de hoje. */
function renderizarHeroPainel() {
  const alvo = document.getElementById("hero-painel");
  if (!alvo) return;
  const nome = (ESTADO.configuracoes.nomeProfissional || "").split(" ")[0] || "";
  const hoje = new Date();
  const dias = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const hora = hoje.getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  alvo.innerHTML = `
    <div class="hero-texto">
      <small>${(dias[hoje.getDay()][0].toUpperCase() + dias[hoje.getDay()].slice(1))}, ${hoje.getDate()} de ${meses[hoje.getMonth()]} de ${hoje.getFullYear()}</small>
      <h2>${saudacao}${nome ? ", " + escaparHtml(nome) : ""}</h2>
      <p>Planeje o dia · Foque no próximo passo · Entregue</p>
    </div>
    <div class="hero-frase">Uma entrega por vez<br>constrói o mês inteiro.</div>`;
}

/** Cartões de projetos com barra de progresso (todos os clientes). */
function renderizarProjetosPainel() {
  const alvo = document.getElementById("painel-projetos");
  if (!alvo) return;
  const projetos = ESTADO.projetosVideo || [];
  const linhas = projetos.map((pj, i) => {
    const prontos = pj.modulos.filter((m) => itemCompleto(pj, m)).length;
    const total = pj.modulos.length;
    const pct = total ? Math.round((prontos / total) * 100) : 0;
    const cor = [ "var(--c-violeta)", "var(--c-verde)", "var(--c-azul)", "var(--c-ambar)" ][i % 4];
    return `<div class="linha-meta">
      <span class="icone-tile" style="--c:${cor}">📁</span>
      <div class="meta-corpo">
        <div class="meta-topo"><b>${escaparHtml(pj.nome)}</b><span>${pct}%</span></div>
        <small>${escaparHtml(pj.cliente || "")} · ${prontos} de ${total} ${escaparHtml(rotuloItem(pj).toLowerCase())}${total === 1 ? "" : "s"}</small>${chipPrazoProjeto(pj)}
        <div class="barra-progresso"><div class="barra-progresso-interna" style="width:${pct}%;background:${cor}"></div></div>
      </div>
      <button class="circulo-mini" data-abrir-projeto="${pj.clienteId || ""}" title="Abrir o cliente" aria-label="Abrir o cliente">↗</button>
    </div>`;
  }).join("");
  alvo.innerHTML = `<div class="cartao-topo"><h3>🎯 Projetos em andamento</h3></div>
    ${linhas || `<p class="card-sub">Nenhum projeto ainda. Crie um na aba Projetos do cliente.</p>`}`;
  alvo.querySelectorAll("[data-abrir-projeto]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.abrirProjeto) abrirPainelCliente(b.dataset.abrirProjeto);
  }));
}

/** Grade da semana: uma linha por tipo de atividade, uma coluna por dia. */
function renderizarGradeSemana() {
  const alvo = document.getElementById("painel-semana-grade");
  if (!alvo) return;
  const inicio = inicioSemanaISO(hojeISO());
  const dias = Array.from({ length: 7 }, (_, i) => somarDiasISO(inicio, i));
  const rotulos = ["S", "T", "Q", "Q", "S", "S", "D"];
  const hoje = hojeISO();
  const concluidas = (ESTADO.demandas || []).filter((d) => d.status === "concluida");
  const linhas = Object.keys(CATEGORIA_DEMANDA).map((cat) => {
    const bolas = dias.map((dia) => {
      const n = concluidas.filter((d) => d.data === dia && d.categoria === cat).length;
      const futuro = dia > hoje;
      return `<span class="bola-dia ${n ? "feita" : futuro ? "futura" : "vazia"}" style="--c:${COR_CATEGORIA_PAINEL[cat]}" title="${formatarDataBR(dia)}: ${n} atividade${n === 1 ? "" : "s"} de ${cat}">${n > 1 ? n : ""}</span>`;
    }).join("");
    return `<div class="linha-grade"><span class="grade-rotulo"><i class="icone-tile pequeno" style="--c:${COR_CATEGORIA_PAINEL[cat]}">${ICONE_CATEGORIA_PAINEL[cat]}</i>${cat}</span><div class="grade-bolas">${bolas}</div></div>`;
  }).join("");
  const totalSemana = concluidas.filter((d) => d.data >= inicio && d.data <= somarDiasISO(inicio, 6)).length;
  alvo.innerHTML = `<div class="cartao-topo"><h3>📅 Semana</h3><span class="card-sub">${totalSemana} atividade${totalSemana === 1 ? "" : "s"}</span></div>
    <div class="grade-cabecalho"><span class="grade-rotulo"></span><div class="grade-bolas">${dias.map((dia, i) => `<span class="grade-dia ${dia === hoje ? "hoje" : ""}">${rotulos[i]}</span>`).join("")}</div></div>
    ${linhas}`;
}

function renderizarVisaoPainel() {
  renderizarHeroPainel();
  renderizarProjetosPainel();
  renderizarGradeSemana();
}
