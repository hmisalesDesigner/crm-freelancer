/** recorrencia.js — datas das tarefas que se repetem (diária, dias úteis, semanal, mensal). */
const TF_NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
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
function tfProximaData(d) {
  const r = d.recorrencia, hoje = hojeISO();
  const base = d.data && d.data > hoje ? d.data : hoje;
  if (r.tipo === "diaria") {
    let n = somarDiasISO(d.data || hoje, r.intervalo || 1);
    while (n <= hoje || (r.uteis && [0, 6].includes(tfDow(n)))) n = somarDiasISO(n, r.intervalo || 1);
    return n;
  }
  if (r.tipo === "semanal") return tfProximoDow(r.dow, base);
  return tfProximoDiaMes(r.diaMes, base, false);
}
