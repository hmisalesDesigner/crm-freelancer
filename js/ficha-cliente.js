/**
 * ficha-cliente.js
 * Aba "Resumo" do painel do cliente: dados de contato, "o que falta" (checklist),
 * tabela de preços por serviço, projetos em andamento e próximos pagamentos.
 * Tudo editável na própria tela; salva em cliente.telefone/contato/proximoContato,
 * cliente.pendencias [{id,texto,feito}] e cliente.precos [{id,servico,valor}].
 */

const PENDENCIAS_SUGERIDAS = ["Briefing", "Logo e ativos", "Acessos das redes", "Aprovação do orçamento", "Contrato assinado", "Sinal pago"];

function htmlFichaCliente(cliente) {
  const pend = cliente.pendencias || [];
  const faltam = pend.filter((p) => !p.feito).length;
  const precos = cliente.precos || [];
  const projetos = projetosDoCliente(cliente);
  const pagamentos = (ESTADO.pagamentos || []).filter((p) => p.clienteId === cliente.id && !p.pago).sort((a, b) => (a.vencimento || "").localeCompare(b.vencimento || "")).slice(0, 5);
  const abertas = demandasDoCliente(cliente).filter((d) => d.status !== "concluida").slice(0, 5);
  const sugeridas = PENDENCIAS_SUGERIDAS.filter((s) => !pend.some((p) => p.texto === s));
  const hoje = hojeISO();
  const linha = (rot, val) => `<div class="fc-linha"><span>${rot}</span><b>${val}</b></div>`;
  const campo = (rot, k, tipo, val, ph) => `<label class="fc-linha"><span>${rot}</span><input class="fc-in" data-fc="${k}" type="${tipo}" value="${escaparHtml(val || "")}" placeholder="${ph || "—"}"></label>`;

  return `
  <div class="fc-grade">
    <section class="fc-col">
      <div class="fc-cab">
        ${cliente.foto ? `<img class="fc-foto" src="${cliente.foto}" alt="">` : `<span class="fc-foto fc-inicial">${escaparHtml((cliente.nome || "?").trim().charAt(0).toUpperCase())}</span>`}
        <div><h3 class="fc-nome">${escaparHtml(cliente.nome)}</h3><span class="selo pendente">${escaparHtml(cliente.etapaFunil || "Prospecção")}</span></div>
      </div>
      ${campo("Contato", "contato", "text", cliente.contato, "WhatsApp ou e-mail")}
      ${campo("Telefone", "telefone", "tel", cliente.telefone, "(00) 90000-0000")}
      ${campo("Próximo contato", "proximoContato", "date", cliente.proximoContato)}
      ${cliente.cnpj ? linha("CNPJ", escaparHtml(cliente.cnpj)) : ""}
      ${cliente.razaoSocial ? linha("Razão social", escaparHtml(cliente.razaoSocial)) : ""}
      ${cliente.demanda ? linha("Demanda", escaparHtml(cliente.demanda)) : ""}
    </section>

    <section class="fc-col">
      <h4 class="fc-tit">O que falta ${faltam ? `<small>${faltam} pendente${faltam > 1 ? "s" : ""}</small>` : pend.length ? `<small>tudo certo</small>` : ""}</h4>
      <ul class="fc-lista">
        ${pend.map((p) => `<li class="${p.feito ? "feito" : ""}"><label><input type="checkbox" data-fc-pend="${p.id}" ${p.feito ? "checked" : ""}> <span>${escaparHtml(p.texto)}</span></label><button class="fc-x" data-fc-pend-del="${p.id}" aria-label="Remover">✕</button></li>`).join("") || `<li class="fc-vazio">Nada anotado. Adicione o que ainda precisa chegar deste cliente.</li>`}
      </ul>
      <div class="fc-add"><input id="fc-pend-novo" placeholder="Ex: logo em alta resolução"><button class="botao pequeno" id="fc-pend-add">Adicionar</button></div>
      ${sugeridas.length ? `<div class="fc-chips">${sugeridas.map((s) => `<button class="chip" data-fc-sug="${escaparHtml(s)}">+ ${escaparHtml(s)}</button>`).join("")}</div>` : ""}

      <h4 class="fc-tit" style="margin-top:22px;">Tabela de preços</h4>
      <ul class="fc-lista fc-precos">
        ${precos.map((p) => `<li><span>${escaparHtml(p.servico)}</span><span class="fc-val">${formatarMoeda(p.valor)}</span><button class="fc-x" data-fc-preco-del="${p.id}" aria-label="Remover">✕</button></li>`).join("") || `<li class="fc-vazio">Defina quanto cobra deste cliente por tipo de serviço.</li>`}
      </ul>
      <div class="fc-add"><input id="fc-preco-serv" placeholder="Serviço (ex: Post)"><input id="fc-preco-val" type="number" min="0" step="0.01" placeholder="R$" style="max-width:100px;"><button class="botao pequeno" id="fc-preco-add">Salvar</button></div>
    </section>

    <section class="fc-col">
      <h4 class="fc-tit">Em andamento</h4>
      <ul class="fc-lista">
        ${abertas.map((d) => `<li><span>${escaparHtml(d.titulo)}</span><small>${d.planejadaPara ? (d.planejadaPara < hoje ? "atrasada" : formatarDataBR(d.planejadaPara).slice(0, 5)) : escaparHtml(rotuloStatusDemanda(d))}</small></li>`).join("") || `<li class="fc-vazio">Nenhuma demanda aberta.</li>`}
      </ul>
      ${projetos.length ? `<h4 class="fc-tit" style="margin-top:22px;">Projetos</h4><ul class="fc-lista">${projetos.map((p) => { const tot = p.modulos.length; return `<li><span>${escaparHtml(p.nome)}</span><small>${p.prazo ? "até " + formatarDataBR(p.prazo).slice(0, 5) : tot + " módulos"}</small></li>`; }).join("")}</ul>` : ""}
      <h4 class="fc-tit" style="margin-top:22px;">Próximos pagamentos</h4>
      <ul class="fc-lista">
        ${pagamentos.map((p) => `<li><span>${escaparHtml(p.descricao || "Pagamento")}</span><small class="${p.vencimento && p.vencimento < hoje ? "fc-atraso" : ""}">${formatarMoeda(p.valor)}${p.vencimento ? " · " + formatarDataBR(p.vencimento).slice(0, 5) : ""}</small></li>`).join("") || `<li class="fc-vazio">Nada a receber.</li>`}
      </ul>
    </section>
  </div>`;
}

function ligarFichaCliente(cliente, recarregar) {
  const raiz = document.querySelector('#pagina-cliente-detalhe [data-aba="resumo"]');
  if (!raiz) return;
  const mudar = (fn) => { atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === cliente.id); if (c) fn(c); }); recarregar(); };

  raiz.querySelectorAll(".fc-in").forEach((i) => i.addEventListener("change", () => {
    atualizarEstado((e) => { const c = e.clientes.find((x) => x.id === cliente.id); if (c) c[i.dataset.fc] = i.value.trim(); });
  }));

  const addPend = (texto) => { texto = (texto || "").trim(); if (texto) mudar((c) => { (c.pendencias = c.pendencias || []).push({ id: gerarId(), texto, feito: false }); }); };
  raiz.querySelector("#fc-pend-add").addEventListener("click", () => addPend(raiz.querySelector("#fc-pend-novo").value));
  raiz.querySelector("#fc-pend-novo").addEventListener("keydown", (ev) => { if (ev.key === "Enter") addPend(ev.target.value); });
  raiz.querySelectorAll("[data-fc-sug]").forEach((b) => b.addEventListener("click", () => addPend(b.dataset.fcSug)));
  raiz.querySelectorAll("[data-fc-pend]").forEach((i) => i.addEventListener("change", () => mudar((c) => { const p = (c.pendencias || []).find((x) => x.id === i.dataset.fcPend); if (p) p.feito = i.checked; })));
  raiz.querySelectorAll("[data-fc-pend-del]").forEach((b) => b.addEventListener("click", () => mudar((c) => { c.pendencias = (c.pendencias || []).filter((x) => x.id !== b.dataset.fcPendDel); })));

  const addPreco = () => {
    const servico = raiz.querySelector("#fc-preco-serv").value.trim();
    const valor = Number(raiz.querySelector("#fc-preco-val").value);
    if (!servico || !(valor >= 0) || raiz.querySelector("#fc-preco-val").value === "") return;
    mudar((c) => { c.precos = c.precos || []; const ex = c.precos.find((p) => p.servico.toLowerCase() === servico.toLowerCase()); if (ex) ex.valor = valor; else c.precos.push({ id: gerarId(), servico, valor }); });
  };
  raiz.querySelector("#fc-preco-add").addEventListener("click", addPreco);
  raiz.querySelector("#fc-preco-val").addEventListener("keydown", (ev) => { if (ev.key === "Enter") addPreco(); });
  raiz.querySelectorAll("[data-fc-preco-del]").forEach((b) => b.addEventListener("click", () => mudar((c) => { c.precos = (c.precos || []).filter((x) => x.id !== b.dataset.fcPrecoDel); })));
}
