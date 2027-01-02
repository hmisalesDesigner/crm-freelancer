/**
 * painel-visao.js
 * Blocos de abertura do Painel, no formato de dashboard: faixa de boas-vindas,
 * cartões de números, projetos com progresso e a grade da semana por tipo de atividade.
 */
const COR_CATEGORIA_PAINEL = { "Arte": "var(--c-violeta)", "Vídeo/Áudio": "var(--c-ambar)", "Suporte": "var(--c-azul)", "Revisão": "var(--c-verde)", "Post/Story": "#fb923c", "Vaga": "#facc15", "Identidade/Logo": "#4ade80", "Tratamento de foto": "#38bdf8", "Catálogo/Impresso": "#c084fc", "Orçamento": "#94a3b8" };
const ICONE_CATEGORIA_PAINEL = { "Arte": "🎨", "Vídeo/Áudio": "🎬", "Suporte": "🛠️", "Revisão": "🔍", "Post/Story": "📱", "Vaga": "📣", "Identidade/Logo": "✒️", "Tratamento de foto": "🖼️", "Catálogo/Impresso": "📘", "Orçamento": "🧾" };

/** Cabeçalho do Painel: saudação, título e três números grandes (hoje, atrasadas, a receber). */
/** Capa "Folhagem": folhas fora de foco com a luz do horário (madrugada, manhã, tarde, fim de tarde, noite). */
const PERIODOS_CAPA = {
  madrugada: { fundo: ["#07141a", "#0c2228"], luz: "#9fc3e6", luzA: 0.28, luzX: 82, luzY: 12, folhas: ["#0f3b33", "#14473b", "#0b2e2a", "#1b5546", "#123d3f"], brilho: "#ffe7a0", bokeh: 14, escuro: 0.55 },
  manha: { fundo: ["#2f6b52", "#6fa983"], luz: "#fff1c9", luzA: 0.7, luzX: 85, luzY: 8, folhas: ["#3f8a5e", "#5aa36f", "#2e6e4d", "#7dbb83", "#4c9466"], brilho: "#fff8dc", bokeh: 8, escuro: 0.25 },
  tarde: { fundo: ["#295e3f", "#5f9a55"], luz: "#ffe08a", luzA: 0.85, luzX: 78, luzY: 0, folhas: ["#3d7f3f", "#5c9b47", "#2b6336", "#86b85a", "#477f3a"], brilho: "#fff3c0", bokeh: 10, escuro: 0.3 },
  entardecer: { fundo: ["#3a2a2a", "#7a4b3a"], luz: "#ffb36b", luzA: 0.8, luzX: 88, luzY: 30, folhas: ["#4a5a32", "#6b6a35", "#3a4a2c", "#8a6f3a", "#5a5230"], brilho: "#ffd39a", bokeh: 12, escuro: 0.35 },
  noite: { fundo: ["#0a1a17", "#12302a"], luz: "#7fb6c9", luzA: 0.22, luzX: 80, luzY: 10, folhas: ["#123f33", "#185040", "#0e3229", "#1f5f4b", "#163f3a"], brilho: "#ffc977", bokeh: 12, escuro: 0.5 },
};
function periodoAtual(d) {
  const h = (d || new Date()).getHours();
  return h < 5 ? "madrugada" : h < 11 ? "manha" : h < 17 ? "tarde" : h < 19 ? "entardecer" : "noite";
}
function svgCapaPeriodo(nome) {
  const p = PERIODOS_CAPA[nome] || PERIODOS_CAPA.tarde;
  let s = 7; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280); // sementes fixas: mesma composição sempre
  const folha = (x, y, w, rot, cor, blur, op) => `<g filter="url(#b${blur})" opacity="${op}"><path transform="translate(${x} ${y}) rotate(${rot}) scale(${w / 100})" d="M0 0 C30 -40 90 -42 120 0 C90 42 30 40 0 0Z M0 0 L120 0" fill="${cor}" stroke="${cor}" stroke-width="2"/></g>`;
  let camadas = "";
  [[24, 0.55, 280], [14, 0.75, 210], [6, 0.95, 160]].forEach(([blur, op, tam], i) => {
    const n = 13 - i * 3;
    for (let k = 0; k < n; k++) {
      const x = r() * 1700 - 60, y = (i === 2 ? (k % 2 ? r() * 90 - 40 : 340 + r() * 90) : r() * 440 - 20);
      camadas += folha(x, y, tam * (0.7 + r() * 0.6), Math.round(r() * 360), p.folhas[Math.floor(r() * p.folhas.length)], blur, op);
    }
  });
  // silhuetas nítidas e escuras nos cantos (primeiro plano)
  [[-40, 40, 340, 20], [-60, 400, 300, -30], [1640, 30, 330, 160], [1620, 410, 300, 205]].forEach(([x, y, w, rot]) => { camadas += folha(x, y, w, rot, p.fundo[0], 3, 0.9); });
  let bokeh = "";
  for (let k = 0; k < p.bokeh; k++) bokeh += `<circle cx="${(p.luzX / 100) * 1600 - 500 + r() * 700}" cy="${r() * 420}" r="${3 + r() * 14}" fill="${p.brilho}" opacity="${0.25 + r() * 0.5}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.fundo[0]}"/><stop offset="1" stop-color="${p.fundo[1]}"/></linearGradient>
<radialGradient id="l" gradientUnits="userSpaceOnUse" cx="${p.luzX * 16}" cy="${p.luzY * 4.2}" r="720"><stop offset="0" stop-color="${p.luz}" stop-opacity="${p.luzA}"/><stop offset=".35" stop-color="${p.luz}" stop-opacity="${p.luzA * 0.35}"/><stop offset="1" stop-color="${p.luz}" stop-opacity="0"/></radialGradient>
<filter id="b24" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>
<filter id="b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="b3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="bk" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/></filter>
</defs><rect width="1600" height="420" fill="url(#f)"/>${camadas}<rect width="1600" height="420" fill="url(#l)" style="mix-blend-mode:screen"/><g filter="url(#bk)" style="mix-blend-mode:screen">${bokeh}</g><rect width="1600" height="420" fill="#000" opacity="${p.escuro * 0.35}"/><rect width="1600" height="420" filter="url(#g)"/></svg>`;
}

/** Capas da faixa do Painel (estilo capa do Notion): fundos prontos ou imagem do usuário. */
const CAPA_SOLARPUNK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c9d6"/><stop offset=".5" stop-color="#cfe9d9"/><stop offset=".78" stop-color="#ffeec2"/><stop offset="1" stop-color="#ffe2a4"/></linearGradient><radialGradient id="sol" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe6"/><stop offset=".3" stop-color="#ffe390" stop-opacity=".95"/><stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient><linearGradient id="nevoa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9cdd3" stop-opacity="0"/><stop offset=".6" stop-color="#c3d5d8" stop-opacity=".75"/><stop offset="1" stop-color="#d6e3e0" stop-opacity=".9"/></linearGradient><linearGradient id="nevoa2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0da" stop-opacity="0"/><stop offset="1" stop-color="#d9e8df" stop-opacity=".55"/></linearGradient><linearGradient id="raio" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8dc" stop-opacity="1"/><stop offset=".5" stop-color="#fff4cc" stop-opacity=".45"/><stop offset="1" stop-color="#fff3c8" stop-opacity="0"/></linearGradient><linearGradient id="agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0d4"/><stop offset="1" stop-color="#4e8f8f"/></linearGradient><linearGradient id="vidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaf8f6" stop-opacity=".95"/><stop offset=".5" stop-color="#a9d9d6" stop-opacity=".55"/><stop offset="1" stop-color="#6fb3ad" stop-opacity=".7"/></linearGradient><linearGradient id="torre" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f1e6"/><stop offset=".6" stop-color="#dcd8c8"/><stop offset="1" stop-color="#bdb9a8"/></linearGradient><linearGradient id="painel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b82c4"/><stop offset=".5" stop-color="#2a518f"/><stop offset="1" stop-color="#1b3768"/></linearGradient><filter id="desfoque" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter><filter id="desfoqueRaio" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter><filter id="desfoqueLeve"><feGaussianBlur stdDeviation="2.5"/></filter><filter id="ondas" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.09" numOctaves="2" seed="3" result="t"><animate attributeName="baseFrequency" dur="9s" values="0.004 0.09;0.0045 0.1;0.004 0.09" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="t" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter><filter id="grao" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 .09 0"/></filter><clipPath id="lago"><path d="M560 318 C700 306 980 304 1160 314 C1210 330 1180 352 1080 360 C900 372 700 370 600 360 C520 350 510 328 560 318Z"/></clipPath><style>.pa{transform-box:fill-box;transform-origin:50% 50%;animation:g 16s linear infinite}.pb{animation-duration:21s}.pc{animation-duration:13s}@keyframes g{to{transform:rotate(360deg)}}.rz{animation:r 7s ease-in-out infinite alternate}@keyframes r{from{opacity:.75}to{opacity:1}}@media (prefers-reduced-motion:reduce){.pa,.rz{animation:none}}</style><g id="fundo"><rect width="1600" height="420" fill="url(#ceu)"/><circle cx="1310" cy="95" r="260" fill="url(#sol)"/><circle cx="1310" cy="95" r="46" fill="#fff4c4"/><g fill="#fff" opacity=".6"><ellipse cx="380" cy="78" rx="90" ry="15"/><ellipse cx="440" cy="68" rx="52" ry="17"/><ellipse cx="900" cy="52" rx="70" ry="11"/><ellipse cx="945" cy="45" rx="38" ry="12"/></g><g fill="#9fb4ba"><rect x="600" y="150" width="26" height="110" rx="4"/><rect x="634" y="128" width="20" height="132" rx="10"/><rect x="662" y="165" width="34" height="95" rx="4"/><path d="M706 260 V140 q14 -24 28 0 V260Z"/><rect x="744" y="175" width="40" height="85" rx="5"/><rect x="792" y="120" width="18" height="140" rx="9"/><rect x="818" y="158" width="30" height="102" rx="4"/><path d="M856 260 V150 l20 -18 l20 18 V260Z"/><rect x="906" y="178" width="44" height="82" rx="6"/><rect x="958" y="138" width="22" height="122" rx="11"/><rect x="988" y="168" width="36" height="92" rx="4"/></g><g fill="#a9c3b6"><ellipse cx="613" cy="150" rx="17" ry="7"/><ellipse cx="644" cy="128" rx="14" ry="7"/><ellipse cx="679" cy="165" rx="20" ry="7"/><ellipse cx="764" cy="175" rx="24" ry="7"/><ellipse cx="833" cy="158" rx="18" ry="6"/><ellipse cx="928" cy="178" rx="26" ry="7"/><ellipse cx="1006" cy="168" rx="21" ry="7"/><rect x="600" y="190" width="26" height="5"/><rect x="662" y="200" width="34" height="5"/><rect x="744" y="210" width="40" height="5"/><rect x="818" y="196" width="30" height="5"/><rect x="906" y="212" width="44" height="5"/><rect x="988" y="204" width="36" height="5"/></g><rect x="0" y="100" width="1600" height="170" fill="url(#nevoa)"/><path d="M0 258 C180 214 340 236 500 222 S820 196 1000 222 S1360 206 1600 226 V420 H0Z" fill="#a9cbb0"/><g stroke="#eef5f0" stroke-width="4" stroke-linecap="round" opacity=".85"><line x1="300" y1="224" x2="300" y2="168"/><line x1="1180" y1="214" x2="1180" y2="160"/></g><g fill="#eef5f0" opacity=".85"><g class="pa pb"><g transform="translate(300 168)"><path d="M0 0 L-2 -34 L2 -34Z"/><path d="M0 0 L-2 -34 L2 -34Z" transform="rotate(120)"/><path d="M0 0 L-2 -34 L2 -34Z" transform="rotate(240)"/><circle r="3.5"/></g></g><g class="pa pc"><g transform="translate(1180 160)"><path d="M0 0 L-2 -32 L2 -32Z"/><path d="M0 0 L-2 -32 L2 -32Z" transform="rotate(120)"/><path d="M0 0 L-2 -32 L2 -32Z" transform="rotate(240)"/><circle r="3.5"/></g></g></g><rect x="0" y="200" width="1600" height="90" fill="url(#nevoa2)"/><path d="M0 302 C190 262 370 288 540 276 S880 254 1080 270 S1420 260 1600 278 V420 H0Z" fill="#78b779"/><g stroke="#f7fbf5" stroke-width="5" stroke-linecap="round"><line x1="470" y1="276" x2="470" y2="196"/></g><g fill="#f7fbf5"><g class="pa"><g transform="translate(470 196)"><path d="M0 0 L-3 -48 L3 -48Z"/><path d="M0 0 L-3 -48 L3 -48Z" transform="rotate(120)"/><path d="M0 0 L-3 -48 L3 -48Z" transform="rotate(240)"/><circle r="5"/></g></g></g><path d="M640 290 a62 50 0 0 1 124 0z" fill="url(#vidro)" stroke="#e9f4ee" stroke-width="2"/><g stroke="#e9f4ee" stroke-width="1.6" fill="none" opacity=".9"><path d="M702 240 V290"/><path d="M671 247 Q676 270 670 290"/><path d="M733 247 Q728 270 734 290"/><path d="M646 274 H758"/><path d="M660 256 H744"/></g><path d="M660 266 a44 30 0 0 1 30 -22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><g fill="#5aa565"><circle cx="684" cy="282" r="7"/><circle cx="702" cy="278" r="9"/><circle cx="720" cy="283" r="7"/></g><rect x="790" y="258" width="50" height="34" rx="6" fill="#fbf6e8"/><rect x="786" y="252" width="58" height="9" rx="4" fill="#4f9e5b"/><circle cx="802" cy="248" r="8" fill="#63b06a"/><circle cx="820" cy="245" r="10" fill="#4f9e5b"/><rect x="798" y="268" width="11" height="11" rx="2" fill="#8fc9d3"/><rect x="816" y="268" width="11" height="11" rx="2" fill="#8fc9d3"/><rect x="836" y="258" width="4" height="34" fill="#e4dccb"/><path d="M860 292 a26 26 0 0 1 52 0z" fill="#fbf6e8"/><path d="M856 290 a30 24 0 0 1 60 -4" fill="none" stroke="#4f9e5b" stroke-width="6" stroke-linecap="round"/><rect x="880" y="276" width="11" height="16" rx="5.5" fill="#e8b85b"/><g fill="url(#painel)" stroke="#e3efe6" stroke-width="1.4"><path d="M1000 280 l52 -14 l18 10 l-52 14z"/><path d="M1062 276 l52 -14 l18 10 l-52 14z"/><path d="M1124 272 l52 -14 l18 10 l-52 14z"/></g><g stroke="#fff" stroke-width="1" opacity=".5"><path d="M1006 281 l48 -13"/><path d="M1068 277 l48 -13"/><path d="M1130 273 l48 -13"/></g></g></defs><use xlink:href="#fundo"/><g clip-path="url(#lago)"><rect x="500" y="300" width="720" height="80" fill="url(#agua)"/><g filter="url(#ondas)" opacity=".55"><use xlink:href="#fundo" transform="translate(0 632) scale(1 -1)"/></g><rect x="500" y="300" width="720" height="80" fill="#5e9c9a" opacity=".25"/><g stroke="#f4fbf8" stroke-width="1.4" stroke-linecap="round" opacity=".55"><path d="M610 330 h40"/><path d="M760 342 h60"/><path d="M950 334 h46"/><path d="M1060 348 h30"/><path d="M700 356 h34"/></g></g><path d="M560 318 C700 306 980 304 1160 314" stroke="#e9f5e5" stroke-width="2" fill="none" opacity=".6"/><path d="M0 352 C220 322 420 346 560 340 C620 356 700 370 860 372 C1000 372 1120 362 1220 340 C1340 326 1480 330 1600 336 V420 H0Z" fill="#4c9a5c"/><path d="M0 396 C260 378 520 394 800 386 S1300 374 1600 388 V420 H0Z" fill="#387f4c"/><g fill="#ffe38a"><circle cx="300" cy="376" r="4"/><circle cx="330" cy="384" r="3"/><circle cx="410" cy="372" r="3.5"/><circle cx="1260" cy="378" r="3.5"/><circle cx="1180" cy="388" r="3"/></g><g fill="#f7b3c8"><circle cx="360" cy="388" r="3.5"/><circle cx="440" cy="390" r="3"/><circle cx="1230" cy="392" r="3.5"/></g><g><path d="M1452 420 C1450 360 1444 300 1430 250 L1446 250 C1462 300 1470 360 1474 420Z" fill="#3b5a3a"/><path d="M1440 300 C1410 280 1390 270 1370 262" stroke="#3b5a3a" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M1456 280 C1490 262 1515 256 1545 250" stroke="#3b5a3a" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#2f6b3f"><circle cx="1360" cy="238" r="42"/><circle cx="1410" cy="200" r="50"/><circle cx="1480" cy="190" r="56"/><circle cx="1550" cy="225" r="48"/><circle cx="1600" cy="180" r="60"/><circle cx="1440" cy="250" r="34"/><circle cx="1530" cy="140" r="44"/></g><g fill="#3f8650"><circle cx="1350" cy="228" r="26"/><circle cx="1402" cy="186" r="30"/><circle cx="1470" cy="172" r="32"/><circle cx="1540" cy="208" r="28"/><circle cx="1520" cy="124" r="26"/></g><g fill="#62a85e" opacity=".8"><circle cx="1344" cy="218" r="12"/><circle cx="1396" cy="174" r="14"/><circle cx="1462" cy="160" r="15"/><circle cx="1512" cy="112" r="12"/></g><g fill="#ffe9a8"><circle cx="1436" cy="215" r="4"/><circle cx="1505" cy="168" r="3.5"/><circle cx="1388" cy="236" r="3"/><circle cx="1560" cy="186" r="4"/></g></g><g class="rz" filter="url(#desfoqueRaio)" style="mix-blend-mode:screen"><path d="M1436 212 L1456 222 L1110 420 L990 420Z" fill="url(#raio)"/><path d="M1470 196 L1484 204 L1200 420 L1140 420Z" fill="url(#raio)" opacity=".7"/><path d="M1505 166 L1516 176 L1280 420 L1220 420Z" fill="url(#raio)" opacity=".8"/><path d="M1388 234 L1398 240 L960 420 L900 420Z" fill="url(#raio)" opacity=".7"/><path d="M1560 186 L1570 194 L1420 420 L1370 420Z" fill="url(#raio)" opacity=".6"/></g><g fill="#f3f7ec" opacity=".35" filter="url(#desfoque)"><ellipse cx="900" cy="372" rx="300" ry="16"/><ellipse cx="1250" cy="350" rx="220" ry="14"/><ellipse cx="300" cy="360" rx="260" ry="14"/></g><g fill="#24563a"><path d="M1600 420 C1580 380 1586 340 1600 316Z"/><path d="M1590 360 c-48 -4 -80 -26 -90 -54 c38 2 72 22 90 54z"/><path d="M1596 398 c-54 6 -92 -12 -106 -38 c42 -2 82 14 106 38z"/></g><rect width="1600" height="420" filter="url(#grao)"/></svg>`;
const CAPAS_PAINEL = {
  auto: { nome: "Folhagem · auto", css: "" },
  grafite: { nome: "Grafite", css: "radial-gradient(700px 420px at 88% 18%, rgba(229,83,61,.38), transparent 70%), radial-gradient(900px 600px at 10% 110%, rgba(120,120,140,.22), transparent 70%), linear-gradient(135deg, #1a1a1f, #0b0b0d)" },
  solarpunk: { nome: "Solarpunk", css: `url("data:image/svg+xml,${encodeURIComponent(CAPA_SOLARPUNK_SVG)}") center / cover no-repeat, #8fd3df` },
  aurora: { nome: "Aurora", css: "radial-gradient(at 15% 20%, #7c3aed 0, transparent 55%), radial-gradient(at 85% 0%, #06b6d4 0, transparent 50%), radial-gradient(at 75% 100%, #f472b6 0, transparent 55%), radial-gradient(at 0% 100%, #22c55e 0, transparent 45%), #1e1b4b" },
  sol: { nome: "Pôr do sol", css: "radial-gradient(at 10% 100%, #f97316 0, transparent 55%), radial-gradient(at 55% 110%, #ec4899 0, transparent 55%), radial-gradient(at 95% 0%, #8b5cf6 0, transparent 55%), radial-gradient(at 40% 0%, #f59e0b 0, transparent 40%), #3b0764" },
  oceano: { nome: "Oceano", css: "radial-gradient(at 0% 0%, #0ea5e9 0, transparent 55%), radial-gradient(at 100% 100%, #14b8a6 0, transparent 55%), radial-gradient(at 70% 10%, #6366f1 0, transparent 45%), #0c1a3a" },
  lavanda: { nome: "Lavanda", css: "radial-gradient(at 10% 10%, #c4b5fd 0, transparent 55%), radial-gradient(at 90% 20%, #f9a8d4 0, transparent 50%), radial-gradient(at 60% 100%, #93c5fd 0, transparent 55%), #7c6cd6" },
  floresta: { nome: "Floresta", css: "radial-gradient(at 0% 100%, #16a34a 0, transparent 55%), radial-gradient(at 100% 0%, #84cc16 0, transparent 45%), radial-gradient(at 70% 100%, #0f766e 0, transparent 55%), #052e16" },
  noite: { nome: "Noite estrelada", css: "radial-gradient(circle at 20% 30%, rgba(255,255,255,.9) 0 1px, transparent 2px) 0 0 / 90px 70px, radial-gradient(circle at 70% 60%, rgba(255,255,255,.6) 0 1px, transparent 2px) 0 0 / 130px 90px, radial-gradient(at 80% 120%, #7c3aed 0, transparent 60%), linear-gradient(160deg, #0f172a, #312e81)" },
  vinho: { nome: "Vinho", css: "radial-gradient(600px 300px at 85% 110%, rgba(255,190,120,.35), transparent 70%), linear-gradient(120deg, #5a1f45, #b23a5a)" },
};
function capaPainelCss() {
  const c = (ESTADO.configuracoes || {}).capaPainel || { preset: "auto" };
  // no tema vidro a folhagem verde não combina: a capa automática vira "Grafite"
  if (!c.img && (c.preset === "auto" || !CAPAS_PAINEL[c.preset]) && (ESTADO.configuracoes || {}).tema === "vidro") return CAPAS_PAINEL.grafite.css;
  if (!c.img && (c.preset === "auto" || !CAPAS_PAINEL[c.preset])) return `url("data:image/svg+xml,${encodeURIComponent(svgCapaPeriodo(periodoAtual()))}") center / cover no-repeat, #12302a`;
  if (c.img) return `url("${String(c.img).replace(/"/g, "%22")}") center / cover no-repeat, #222`;
  return (CAPAS_PAINEL[c.preset] || CAPAS_PAINEL.solarpunk).css;
}
/** Sem foto própria (capa automática ou Grafite), o fundo do tema vidro ganha o brilho do tom de cada aba. */
function marcarCapaAutomatica() {
  const c = (ESTADO.configuracoes || {}).capaPainel || { preset: "auto" };
  document.documentElement.toggleAttribute("data-capa-auto", !c.img && (c.preset === "auto" || c.preset === "grafite" || !CAPAS_PAINEL[c.preset]));
}
function salvarCapaPainel(valor) { atualizarEstado((e) => { e.configuracoes.capaPainel = valor; }); renderizarHeroPainel(); }
/** Reduz a imagem enviada (até 1800 px de largura, JPEG) para não pesar nos dados salvos. */
function lerImagemCapa(arquivo) {
  const leitor = new FileReader();
  leitor.onload = () => {
    const img = new Image();
    img.onload = () => {
      const esc = Math.min(1, 1800 / img.width), cv = document.createElement("canvas");
      cv.width = Math.round(img.width * esc); cv.height = Math.round(img.height * esc);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      salvarCapaPainel({ img: cv.toDataURL("image/jpeg", 0.82) });
    };
    img.src = leitor.result;
  };
  leitor.readAsDataURL(arquivo);
}

function renderizarHeroPainel() {
  const alvo = document.getElementById("hero-painel");
  if (!alvo) return;
  const nome = (ESTADO.configuracoes.nomeProfissional || "").split(" ")[0] || "";
  const hoje = new Date();
  const dias = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const hora = hoje.getHours();
  const saudacao = hora < 5 ? "Boa noite" : hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const r = typeof resumoDoDia === "function" ? resumoDoDia() : null;
  const dataTxt = `${dias[hoje.getDay()]}, ${hoje.getDate()} de ${meses[hoje.getMonth()]}`;
  if (!r) { alvo.innerHTML = `<div class="hero-texto"><small>${dataTxt}</small><h2>${saudacao}${nome ? ", " + escaparHtml(nome) : ""}</h2></div>`; return; }
  const pct = Math.min(100, Math.round(Math.max(r.nFeitas / r.meta.ativ, r.minFeitos / r.meta.min) * 100));
  const prox = r.fila[0];
  const C = 2 * Math.PI * 52;
  alvo.innerHTML = `
    <div class="hero-texto">
      <small>Meta do dia · ${dataTxt}</small>
      <h2>${saudacao}${nome ? ", " + escaparHtml(nome) : ""}!</h2>
      <div class="hero-meta"><b>${r.nFeitas} de ${r.meta.ativ} atividades</b><span>${fmtMin(r.minFeitos)} de ${fmtMin(r.meta.min)}</span><button class="hero-lapis" data-hero-meta title="Mudar a meta do dia" aria-label="Mudar a meta do dia">✎</button></div>
      <div class="hero-barra"><i style="width:${pct}%"></i></div>
      ${prox ? `<button class="hero-cta" data-hero-proxima>Começar: ${escaparHtml(tituloItem(prox))} <span aria-hidden="true">›</span></button>` : `<button class="hero-cta" data-ir="tarefas">Fila vazia: adicionar tarefa</button>`}
    </div>
    <div class="hero-anel" aria-hidden="true">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="trilho"/><circle cx="60" cy="60" r="52" class="valor" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/></svg>
      <div><b>${pct}%</b><small>da meta</small></div>
    </div>
    <button class="capa-btn" data-capa-abrir>Trocar capa</button>
    <div class="capa-menu" hidden>
      <div class="capa-opcoes">${Object.entries(CAPAS_PAINEL).map(([id, c]) => `<button class="capa-op" data-capa="${id}" title="${c.nome}" style="background:${escaparHtml(id === "auto" ? `url('data:image/svg+xml,${encodeURIComponent(svgCapaPeriodo(periodoAtual()))}') center / cover` : c.css)}"><span>${c.nome}</span></button>`).join("")}</div>
      <div class="capa-acoes"><label class="chip">Enviar imagem<input type="file" accept="image/*" data-capa-arquivo hidden></label><button class="chip" data-capa-link>Colar link de imagem</button></div>
    </div>`;
  alvo.style.setProperty("--capa", capaPainelCss());
  document.documentElement.style.setProperty("--capa-fundo", capaPainelCss());
  marcarCapaAutomatica();
  if (!alvo.dataset.ligado) {
    alvo.dataset.ligado = "1";
    setInterval(() => { const pg = document.getElementById("pagina-painel"); if (pg && pg.classList.contains("ativa")) renderizarHeroPainel(); }, 10 * 60 * 1000);
    alvo.addEventListener("change", (ev) => { const f = ev.target.matches("[data-capa-arquivo]") && ev.target.files[0]; if (f) lerImagemCapa(f); });
    alvo.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-capa-abrir")) { const m = alvo.querySelector(".capa-menu"); m.hidden = !m.hidden; return; }
      if (b.dataset.capa) return salvarCapaPainel({ preset: b.dataset.capa });
      if (b.hasAttribute("data-capa-link")) { const u = prompt("Cole o link de uma imagem (termina em .jpg, .png, .webp…):", ""); if (u && /^https?:\/\//.test(u.trim())) salvarCapaPainel({ img: u.trim() }); return; }
      if (b.dataset.ir) return irParaPagina(b.dataset.ir);
      if (b.hasAttribute("data-hero-proxima")) {
        const l = document.querySelector("#ag-fila [data-ag]"); if (!l) return;
        l.scrollIntoView({ behavior: "smooth", block: "center" }); l.classList.add("destaque"); setTimeout(() => l.classList.remove("destaque"), 1800);
      }
      if (b.hasAttribute("data-hero-meta")) {
        const v = prompt("Meta do dia: quantas atividades?", String(metaDoDia().ativ)); if (v === null || !(Number(v) > 0)) return;
        const h = prompt("E quantas horas?", String(metaDoDia().min / 60)); if (h === null || !(Number(h) > 0)) return;
        atualizarEstado((e) => { e.configuracoes.metaAtividades = Math.round(Number(v)); e.configuracoes.metaHoras = Number(h); }); atualizarPainel();
      }
    });
  }
  renderizarCabecalhoPainel();
}

/** Linha logo abaixo da faixa: título, "+ Nova tarefa" e os três números do dia. */
function renderizarCabecalhoPainel() {
  const alvo = document.getElementById("ws-painel");
  if (!alvo) return;
  const lista = typeof listarEntregasHoje === "function" ? listarEntregasHoje() : [];
  const naoFeitas = (typeof listarNaoFeitas === "function" ? listarNaoFeitas().length : 0) + (typeof pessoaisNaoFeitos === "function" ? pessoaisNaoFeitos().length : 0);
  const receber = (document.getElementById("painel-a-receber") || {}).textContent || "R$ 0,00";
  alvo.innerHTML = `
    <div class="ws-linha"><h2 class="ws-titulo">Painel</h2><button class="ws-pilula" data-ir="tarefas">+ Nova tarefa</button></div>
    <div class="ws-numeros">
      <button class="ws-num" data-ir="tarefas"><b>${lista.length}</b><span>para hoje</span></button>
      <button class="ws-num ${naoFeitas ? "alerta" : ""}" data-ir="tarefas"><b>${naoFeitas}</b><span>não feitas</span></button>
      <button class="ws-num" data-ir="pagamentos"><b>${escaparHtml(receber)}</b><span>a receber</span></button>
    </div>`;
  alvo.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => irParaPagina(b.dataset.ir)));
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
        <small>${escaparHtml(pj.cliente || "")} · ${prontos} de ${total} ${escaparHtml(rotuloItens(pj, total))}${((pj.modulos.find((m) => m.id === pj.ativoId) || {}).bloco) ? " · bloco " + escaparHtml(pj.modulos.find((m) => m.id === pj.ativoId).bloco) : ""}</small>${chipPrazoProjeto(pj)}
        <div class="barra-progresso"><div class="barra-progresso-interna" style="width:${pct}%;background:${cor}"></div></div>
      </div>
      <button class="circulo-mini" data-abrir-projeto="${pj.clienteId || ""}" title="Abrir o cliente" aria-label="Abrir o cliente">↗</button>
    </div>`;
  }).join("");
  alvo.innerHTML = `<div class="cartao-topo"><h3>Projetos em andamento</h3></div>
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
  const linhas = Object.keys(CATEGORIA_DEMANDA).filter((cat) => ["Arte", "Suporte", "Vídeo/Áudio", "Revisão"].includes(cat) || concluidas.some((d) => d.categoria === cat)).map((cat) => {
    const bolas = dias.map((dia) => {
      const n = concluidas.filter((d) => d.data === dia && d.categoria === cat).length;
      const futuro = dia > hoje;
      return `<span class="bola-dia ${n ? "feita" : futuro ? "futura" : "vazia"}" style="--c:${COR_CATEGORIA_PAINEL[cat]}" title="${formatarDataBR(dia)}: ${n} atividade${n === 1 ? "" : "s"} de ${cat}">${n > 1 ? n : ""}</span>`;
    }).join("");
    return `<div class="linha-grade"><span class="grade-rotulo"><i class="icone-tile pequeno" style="--c:${COR_CATEGORIA_PAINEL[cat]}">${ICONE_CATEGORIA_PAINEL[cat]}</i>${cat}</span><div class="grade-bolas">${bolas}</div></div>`;
  }).join("");
  const totalSemana = concluidas.filter((d) => d.data >= inicio && d.data <= somarDiasISO(inicio, 6)).length;
  alvo.innerHTML = `<div class="cartao-topo"><h3>Semana</h3><span class="card-sub">${totalSemana} atividade${totalSemana === 1 ? "" : "s"}</span></div>
    <div class="grade-cabecalho"><span class="grade-rotulo"></span><div class="grade-bolas">${dias.map((dia, i) => `<span class="grade-dia ${dia === hoje ? "hoje" : ""}">${rotulos[i]}</span>`).join("")}</div></div>
    ${linhas}`;
}

function renderizarVisaoPainel() {
  renderizarHeroPainel();
  if (typeof renderizarAgendaDia === "function") renderizarAgendaDia();
  renderizarProjetosPainel();
  renderizarGradeSemana();
}
