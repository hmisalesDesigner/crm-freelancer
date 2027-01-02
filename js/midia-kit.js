/**
 * midia-kit.js
 * "Mídia kit do mês": página HTML acessível, em formato de apresentação para o contratante, com gráficos
 * e exportação em PDF (Imprimir → Salvar como PDF, A4 retrato). Abre numa nova aba; também dá para baixar o arquivo.
 * Mostra entregas, não valores em dinheiro. Usa dadosRelatorioCliente() de relatorio.js.
 */
const MK_LARANJA = "#E8590C";

function mkChaveMes(chave, delta) { const [a, m] = chave.split("-").map(Number); const d = new Date(a, m - 1 + delta, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
function mkNomeMes(chave) { return NOMES_MES_LONGO[Number(chave.slice(5, 7)) - 1]; }
function mkTotalMes(cliente, chave) { return demandasDoCliente(cliente).filter((d) => d.status === "concluida" && String(d.data || "").startsWith(chave)).length; }

/** Barras verticais acessíveis (SVG com título e descrição + tabela com os mesmos dados). */
function mkBarras(id, titulo, serie, opts = {}) {
  const L = 640, A = opts.altura || 220, mE = 30, mB = 28, mT = 18, area = A - mB - mT;
  const max = Math.max(...serie.map((s) => s.v), 1), w = (L - mE) / serie.length;
  const passo = Math.max(1, Math.ceil(max / 4));
  let grade = "";
  for (let v = 0; v <= max; v += passo) { const y = mT + area - (v / max) * area; grade += `<line x1="${mE}" x2="${L}" y1="${y}" y2="${y}" stroke="#E7E5E4"/><text x="${mE - 6}" y="${y + 4}" text-anchor="end" class="eix">${v}</text>`; }
  const barras = serie.map((s, i) => {
    const h = (s.v / max) * area, x = mE + i * w + w * 0.2, bw = w * 0.6, y = mT + area - h;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${s.destaque ? MK_LARANJA : "#44403C"}"/>${s.v ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" class="val">${s.v}</text>` : ""}<text x="${(x + bw / 2).toFixed(1)}" y="${A - 9}" text-anchor="middle" class="eix">${_esc(s.r)}</text>`;
  }).join("");
  const desc = serie.map((s) => `${s.r}: ${s.v}`).join("; ");
  return `<figure class="graf" aria-labelledby="${id}-t">
    <figcaption id="${id}-t">${_esc(titulo)}</figcaption>
    <svg viewBox="0 0 ${L} ${A}" role="img" aria-labelledby="${id}-st ${id}-sd"><title id="${id}-st">${_esc(titulo)}</title><desc id="${id}-sd">${_esc(desc)}</desc>${grade}${barras}</svg>
    <details><summary>Ver os dados do gráfico</summary><table><thead><tr><th scope="col">${_esc(opts.rotuloX || "Período")}</th><th scope="col">${_esc(opts.rotuloY || "Entregas")}</th></tr></thead><tbody>${serie.map((s) => `<tr><th scope="row">${_esc(s.r)}</th><td>${s.v}</td></tr>`).join("")}</tbody></table></details>
  </figure>`;
}

/** Barras horizontais por categoria, com número e porcentagem escritos (não depende só da cor). */
function mkCategorias(porCat, total) {
  const itens = Object.entries(porCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!itens.length) return "";
  const max = itens[0][1];
  return `<figure class="graf" aria-labelledby="mk-cat-t"><figcaption id="mk-cat-t">Entregas por tipo de trabalho</figcaption>
    <ul class="cats">${itens.map(([c, v]) => { const pct = Math.round((v / total) * 100); return `<li><span class="cat-nome">${_esc(c)}</span><span class="cat-barra" aria-hidden="true"><i style="width:${Math.max(4, (v / max) * 100)}%;background:${(CORES_REL && CORES_REL[c]) || MK_LARANJA}"></i></span><span class="cat-num"><b>${v}</b> · ${pct}%</span></li>`; }).join("")}</ul></figure>`;
}

function htmlMidiaKit(cliente, chave) {
  const d = dadosRelatorioCliente(cliente, "mes", chave);
  const cfg = ESTADO.configuracoes || {};
  const autor = _esc(cfg.nomeProfissional || "");
  const periodo = `${mkNomeMes(chave)} de ${chave.slice(0, 4)}`;
  const anterior = mkChaveMes(chave, -1), totalAnt = mkTotalMes(cliente, anterior);
  const delta = totalAnt ? Math.round(((d.total - totalAnt) / totalAnt) * 100) : null;

  // Horas: registradas no relógio; sem registro, a soma das estimativas das entregas.
  const horasReg = typeof horasDoCliente === "function" ? horasDoCliente(cliente, chave) / 3600 : 0;
  const horasEst = d.atividades.reduce((s, x) => s + (typeof estimativaMin === "function" ? estimativaMin(x) : 60), 0) / 60;
  const horas = horasReg >= 1 ? horasReg : horasEst, horasTipo = horasReg >= 1 ? "horas registradas" : "horas estimadas de produção";

  // Semanas do mês (1–7, 8–14, ...)
  const nDias = new Date(Number(chave.slice(0, 4)), Number(chave.slice(5, 7)), 0).getDate();
  const semanas = [];
  for (let ini = 1; ini <= nDias; ini += 7) { const fim = Math.min(nDias, ini + 6); semanas.push({ r: `${ini}–${fim}`, v: d.atividades.filter((x) => { const dia = Number(String(x.data).slice(8, 10)); return dia >= ini && dia <= fim; }).length }); }
  const maxSem = Math.max(...semanas.map((s) => s.v)); semanas.forEach((s) => { s.destaque = s.v === maxSem && s.v > 0; });
  // Últimos 6 meses
  const seis = []; for (let k = 5; k >= 0; k--) { const ch = mkChaveMes(chave, -k); seis.push({ r: nomeMesCurto(Number(ch.slice(5, 7)) - 1), v: mkTotalMes(cliente, ch), destaque: k === 0 }); }

  // TVs das filiais (se este cliente tem o projeto)
  let tvs = null;
  if (typeof tvClienteId === "function" && tvClienteId() === cliente.id) {
    const lancs = (ESTADO.lancamentosTv || []).filter((l) => String(l.data || "").startsWith(chave));
    if (lancs.length) {
      const env = lancs.reduce((s, l) => s + Object.values(l.envios || {}).filter((x) => x.status === "ok").length, 0);
      tvs = { lancs, env, videos: lancs.map((l) => l.video).filter(Boolean) };
    }
  }

  const kpis = [
    { v: d.total, r: "entregas concluídas", extra: delta === null ? "" : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}% em relação a ${mkNomeMes(anterior).toLowerCase()}`, destaque: true },
    { v: d.dias, r: "dias com entregas" },
    { v: horas.toLocaleString("pt-BR", { maximumFractionDigits: 0 }), r: horasTipo },
    tvs ? { v: tvs.lancs.length, r: `vídeo${tvs.lancs.length > 1 ? "s" : ""} nas TVs das filiais`, extra: `${tvs.env} envios para as TVs` } : { v: Object.keys(d.campanhas).length, r: "campanhas atendidas" },
  ];
  const nomesCamp = Object.keys(d.campanhas).sort((a, b) => d.campanhas[b].total - d.campanhas[a].total);
  const melhor = semanas.reduce((m, s) => (s.v > m.v ? s : m), { v: -1 });
  const resumo = d.total
    ? `Em ${mkNomeMes(chave).toLowerCase()} foram <b>${d.total} entregas</b> em <b>${d.dias} dias</b> de trabalho${melhor.v > 0 ? `, com a semana mais produtiva entre os dias <b>${melhor.r}</b>` : ""}${delta !== null ? ` (${delta >= 0 ? "alta" : "queda"} de ${Math.abs(delta)}% sobre o mês anterior)` : ""}.`
    : "Nenhuma entrega concluída registrada neste mês.";

  const entregasPorCat = d.cats.map((c) => ({ c, itens: d.atividades.filter((x) => x.categoria === c) })).filter((g) => g.itens.length);
  const semCat = d.atividades.filter((x) => !d.cats.includes(x.categoria));
  if (semCat.length) entregasPorCat.push({ c: "Outras", itens: semCat });

  const nomeArq = `midia-kit-${String(cliente.nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "-").toLowerCase()}-${chave}.html`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${_esc(cliente.nome)} · Mídia kit de ${periodo}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #F5F5F4; color: #1C1917; font: 15px/1.55 "Plus Jakarta Sans", system-ui, "Segoe UI", Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .barra { position: sticky; top: 0; z-index: 5; display: flex; gap: 8px; justify-content: center; padding: 10px; background: #1C1917; }
  .barra button { font: inherit; font-weight: 700; border: 0; border-radius: 999px; padding: 9px 18px; cursor: pointer; background: ${MK_LARANJA}; color: #fff; }
  .barra button.sec { background: #44403C; }
  .barra button:focus-visible, summary:focus-visible { outline: 3px solid #FDBA74; outline-offset: 2px; }
  main { max-width: 860px; margin: 24px auto 48px; padding: 0 16px; display: flex; flex-direction: column; gap: 18px; }
  .capa { background: #1C1917 radial-gradient(120% 140% at 100% 0%, rgba(232,89,12,.55), transparent 55%); color: #FAFAF9; border-radius: 24px; padding: 40px 40px 34px; position: relative; overflow: hidden; }
  .capa::after { content: "${chave.slice(5, 7)}"; position: absolute; right: 28px; bottom: -40px; font-size: 200px; font-weight: 800; line-height: 1; color: transparent; -webkit-text-stroke: 2px rgba(253,186,116,.55); }
  .capa .rot { font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: #FDBA74; margin: 0; }
  .capa h1 { font-size: 44px; line-height: 1.05; margin: 10px 0 6px; font-weight: 800; letter-spacing: -.01em; max-width: 75%; }
  .capa .sub { font-size: 18px; margin: 0; color: #E7E5E4; }
  .capa .autor { margin: 28px 0 0; font-size: 14px; color: #D6D3D1; }
  section.bloco { background: #fff; border: 1px solid #E7E5E4; border-radius: 20px; padding: 26px 28px; break-inside: avoid; }
  h2 { font-size: 20px; margin: 0 0 14px; display: flex; align-items: center; gap: 10px; }
  h2::before { content: ""; width: 6px; height: 20px; border-radius: 3px; background: ${MK_LARANJA}; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; list-style: none; padding: 0; margin: 0; }
  .kpi { border: 1px solid #E7E5E4; border-radius: 16px; padding: 16px; }
  .kpi b { display: block; font-size: 34px; line-height: 1.05; font-weight: 800; }
  .kpi span { display: block; color: #57534E; font-size: 13px; margin-top: 4px; }
  .kpi small { display: block; color: #9A3412; font-size: 12px; margin-top: 8px; font-weight: 600; }
  .kpi.destaque { background: #FFF7ED; border-color: #FDBA74; }
  .resumo { font-size: 17px; margin: 18px 0 0; }
  .duas { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .graf { margin: 0; } .graf figcaption { font-weight: 700; margin-bottom: 8px; }
  .graf svg { width: 100%; height: auto; display: block; }
  .graf .eix { font-size: 12px; fill: #57534E; } .graf .val { font-size: 12px; font-weight: 700; fill: #1C1917; }
  details { margin-top: 6px; font-size: 13px; color: #57534E; } summary { cursor: pointer; }
  table { border-collapse: collapse; margin-top: 6px; } th, td { text-align: left; padding: 3px 14px 3px 0; border-bottom: 1px solid #F5F5F4; font-weight: 500; }
  .cats { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  .cats li { display: grid; grid-template-columns: 150px 1fr 90px; gap: 10px; align-items: center; font-size: 14px; }
  .cat-barra { height: 12px; background: #F5F5F4; border-radius: 6px; overflow: hidden; } .cat-barra i { display: block; height: 100%; border-radius: 6px; }
  .cat-num { text-align: right; color: #57534E; }
  .camps { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .camp { background: #FAFAF9; border: 1px solid #E7E5E4; border-radius: 14px; padding: 14px 16px; } .camp h3 { margin: 0 0 4px; font-size: 16px; } .camp p { margin: 0; color: #57534E; font-size: 14px; }
  .destaques { margin: 14px 0 0; font-size: 16px; }
  .grupo { break-inside: avoid; margin-top: 16px; } .grupo h3 { font-size: 15px; margin: 0 0 6px; display: flex; gap: 8px; align-items: center; }
  .grupo h3 i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; } .grupo h3 small { color: #57534E; font-weight: 500; }
  .entregas { list-style: none; padding: 0; margin: 0; columns: 2; column-gap: 24px; }
  .entregas li { break-inside: avoid; padding: 5px 0; border-bottom: 1px solid #F5F5F4; font-size: 13.5px; display: flex; gap: 10px; }
  .entregas time { color: #57534E; min-width: 42px; font-variant-numeric: tabular-nums; }
  .rodape { text-align: center; color: #57534E; font-size: 13px; }
  @media (max-width: 700px) { .kpis { grid-template-columns: repeat(2, 1fr); } .duas, .camps { grid-template-columns: 1fr; } .entregas { columns: 1; } .capa h1 { font-size: 32px; max-width: 100%; } .cats li { grid-template-columns: 110px 1fr 70px; } }
  @media print { body { background: #fff; font-size: 13px; } .barra, details { display: none; } main { margin: 0; max-width: none; padding: 0; gap: 12px; } section.bloco { padding: 18px 20px; } }
</style></head><body>
<div class="barra" role="toolbar" aria-label="Ações"><button type="button" onclick="window.print()">Salvar como PDF</button><button type="button" class="sec" id="baixar">Baixar arquivo</button></div>
<main>
  <header class="capa">
    <p class="rot">Relatório mensal de entregas</p>
    <h1>${_esc(cliente.nome)}</h1>
    <p class="sub">${periodo}</p>
    ${autor ? `<p class="autor">Design e audiovisual · ${autor}</p>` : ""}
  </header>

  <section class="bloco" aria-labelledby="mk-num"><h2 id="mk-num">O mês em números</h2>
    <ul class="kpis">${kpis.map((k) => `<li class="kpi${k.destaque ? " destaque" : ""}"><b>${k.v}</b><span>${k.r}</span>${k.extra ? `<small>${k.extra}</small>` : ""}</li>`).join("")}</ul>
    <p class="resumo">${resumo}</p>
  </section>

  ${d.total ? `<section class="bloco" aria-labelledby="mk-ritmo"><h2 id="mk-ritmo">Ritmo de trabalho</h2>
    <div class="duas">${mkBarras("mk-sem", "Entregas por semana do mês", semanas, { rotuloX: "Dias do mês" })}${mkBarras("mk-6m", "Entregas nos últimos 6 meses", seis, { rotuloX: "Mês" })}</div>
  </section>

  <section class="bloco" aria-labelledby="mk-tipos"><h2 id="mk-tipos">Tipos de trabalho</h2>${mkCategorias(d.porCat, d.total)}</section>` : ""}

  ${tvs ? `<section class="bloco" aria-labelledby="mk-tvs"><h2 id="mk-tvs">Vídeos motivacionais nas TVs das filiais</h2>
    <p>${tvs.lancs.length} vídeo${tvs.lancs.length > 1 ? "s" : ""} lançado${tvs.lancs.length > 1 ? "s" : ""} no mês, com <b>${tvs.env} envios</b> confirmados para as TVs.</p>
    ${tvs.videos.length ? `<ul class="entregas">${tvs.lancs.map((l) => `<li><time>${formatarDataBR(l.data).slice(0, 5)}</time>${_esc(l.video || "Vídeo da semana")}</li>`).join("")}</ul>` : ""}
  </section>` : ""}

  ${nomesCamp.length || d.destaques ? `<section class="bloco" aria-labelledby="mk-camp"><h2 id="mk-camp">Campanhas e destaques</h2>
    ${nomesCamp.length ? `<div class="camps">${nomesCamp.map((n) => `<div class="camp"><h3>${_esc(n)}</h3><p>${Object.entries(d.campanhas[n].porCat).map(([c, q]) => `${q} ${_esc(c)}`).join(" · ")}</p></div>`).join("")}</div>` : ""}
    ${d.destaques ? `<p class="destaques">${_esc(d.destaques).replace(/\n/g, "<br>")}</p>` : ""}
  </section>` : ""}

  ${d.avalTot.positivas + d.avalTot.negativas > 0 ? `<section class="bloco" aria-labelledby="mk-aval"><h2 id="mk-aval">Avaliações do Google respondidas</h2>
    <ul class="kpis"><li class="kpi"><b>${d.avalTot.positivas}</b><span>positivas respondidas</span></li><li class="kpi"><b>${d.avalTot.negativas}</b><span>negativas tratadas</span></li></ul></section>` : ""}

  ${entregasPorCat.length ? `<section class="bloco" aria-labelledby="mk-lista"><h2 id="mk-lista">Todas as entregas</h2>
    ${entregasPorCat.map((g) => `<div class="grupo"><h3><i style="background:${(CORES_REL && CORES_REL[g.c]) || "#A8A29E"}" aria-hidden="true"></i>${_esc(g.c)} <small>${g.itens.length}</small></h3><ul class="entregas">${g.itens.map((x) => `<li><time datetime="${_esc(x.data)}">${formatarDataBR(x.data).slice(0, 5)}</time><span>${_esc(_limpaTitulo(x.titulo).slice(0, 140))}</span></li>`).join("")}</ul></div>`).join("")}
  </section>` : ""}

  <p class="rodape">${autor ? autor + " · " : ""}Relatório gerado em ${formatarDataBR(hojeISO())}</p>
</main>
<script>document.getElementById("baixar").onclick=function(){var c=document.documentElement.cloneNode(true);c.querySelector(".barra").remove();c.querySelectorAll("script").forEach(function(s){s.remove();});var a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["<!doctype html>"+c.outerHTML],{type:"text/html"}));a.download=${JSON.stringify(nomeArq)};a.click();};<\/script>
</body></html>`;
}

function abrirMidiaKit(cliente, chave) {
  const url = URL.createObjectURL(new Blob([htmlMidiaKit(cliente, chave)], { type: "text/html" }));
  if (!window.open(url, "_blank")) alert("O navegador bloqueou a nova aba. Permita pop-ups deste site e tente de novo.");
}
