
const DIAS_BASE = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];

let estado = {
  numDias: 5,
  numPeriodos: 4,
  dias: [],
  periodos: [],
  professores: [],   
  salas: [],         
  aulas: [],         
};

let editProf = null, editSala = null, editAula = null; 
let ultimaGrade = null;   

function gerarLabels() {
  estado.dias = DIAS_BASE.slice(0, estado.numDias);
  for (let i = estado.dias.length; i < estado.numDias; i++) estado.dias.push("D" + (i + 1));
  estado.periodos = [];
  for (let i = 0; i < estado.numPeriodos; i++) estado.periodos.push((i + 1) + "o");
}

function proximoId(lista, prefixo) {
  let n = 1;
  const usados = new Set(lista.map(x => x.id));
  while (usados.has(prefixo + n)) n++;
  return prefixo + n;
}

fetch("/dados").then(r => r.json()).then(d => {
  carregarInstancia(d);
}).catch(() => { gerarLabels(); renderTudo(); });

function carregarInstancia(d) {
  estado.numDias = (d.dias || []).length || 5;
  estado.numPeriodos = (d.periodos || []).length || 4;
  gerarLabels();
  if (d.dias) estado.dias = d.dias.slice();
  if (d.periodos) estado.periodos = d.periodos.slice();

  estado.professores = (d.professores || []).map(p => ({
    id: p.id,
    nome: p.nome,
    disciplinas: p.disciplinas || [],
    disponibilidade: (d.disponibilidade && d.disponibilidade[p.id]) || [],
  }));
  estado.salas = (d.salas || []).map(s => ({ id: s.id, nome: s.nome, capacidade: s.capacidade }));
  estado.aulas = (d.aulas || []).map(a => ({
    disciplina: a.disciplina, professor: a.professor, turma: a.turma, tamanho: a.tamanho,
  }));

  document.getElementById("cfgDias").value = estado.numDias;
  document.getElementById("cfgPeriodos").value = estado.numPeriodos;
  renderTudo();
}

function renderTudo() {
  renderDispoForm();
  renderSelectProf();
  renderListaProf();
  renderListaSala();
  renderListaAula();
  renderStats();
  document.getElementById("lblSlots").textContent =
    `Grade atual: ${estado.numDias} dias x ${estado.numPeriodos} periodos = ${estado.numDias * estado.numPeriodos} slots.`;
}

function renderStats() {
  const slots = estado.numDias * estado.numPeriodos;
  const capacidadeTotal = slots * estado.salas.length;
  const totalAulas = estado.aulas.length;
  const stats = [
    ["Professores", estado.professores.length],
    ["Disciplinas", totalAulas],
    ["Salas", estado.salas.length],
    ["Slots (dia x per.)", slots],
    ["Aulas a alocar", totalAulas],
    ["Capacidade (slots x salas)", capacidadeTotal],
  ];
  document.getElementById("stats").innerHTML = stats.map(
    ([rotulo, valor]) => `<div class="stat"><b>${valor}</b><span>${rotulo}</span></div>`
  ).join("");

  const aviso = document.getElementById("viabilidade");
  if (estado.salas.length === 0 || totalAulas === 0) {
    aviso.innerHTML = `<div class="aviso erro">Cadastre ao menos uma sala e uma aula.</div>`;
  } else if (totalAulas > capacidadeTotal) {
    aviso.innerHTML = `<div class="aviso erro">INVIAVEL: ${totalAulas} aulas nao cabem em ${capacidadeTotal} posicoes (slots x salas). Aumente a grade ou as salas.</div>`;
  } else {
    aviso.innerHTML = `<div class="aviso ok">Viavel: ${totalAulas} aulas para ${capacidadeTotal} posicoes disponiveis.</div>`;
  }
}

function renderDispoForm(marcados) {
  marcados = marcados || [];
  const setMarcados = new Set(marcados.map(x => x[0] + "|" + x[1]));
  let html = "<table class='dispo'><tr><th>Per. \\ Dia</th>";
  estado.dias.forEach(d => html += `<th>${d}</th>`);
  html += "</tr>";
  estado.periodos.forEach(p => {
    html += `<tr><th>${p}</th>`;
    estado.dias.forEach(d => {
      const chk = setMarcados.has(d + "|" + p) ? "checked" : "";
      html += `<td><input type="checkbox" data-d="${d}" data-p="${p}" ${chk}></td>`;
    });
    html += "</tr>";
  });
  html += "</table>";
  document.getElementById("profDispo").innerHTML = html;
}

function lerDispoForm() {
  const marcados = [];
  document.querySelectorAll("#profDispo input:checked").forEach(c => {
    marcados.push([c.dataset.d, c.dataset.p]);
  });
  return marcados;
}

function renderListaProf() {
  const ul = document.getElementById("listaProf");
  ul.innerHTML = estado.professores.map((p, i) => {
    const disc = p.disciplinas.length ? p.disciplinas.join(", ") : "&mdash;";
    const nd = p.disponibilidade.length;
    return `<li>
      <span class="info"><b>${p.nome}</b> (${p.id})<br>
        <span class="muted">Disciplinas: ${disc} &middot; Disponibilidade: ${nd ? nd + " slots" : "livre"}</span>
      </span>
      <span class="acoes">
        <button class="mini sec" onclick="editarProf(${i})">editar</button>
        <button class="mini danger" onclick="removerProf(${i})">remover</button>
      </span></li>`;
  }).join("");
}

document.getElementById("btnAddProf").onclick = function () {
  const nome = document.getElementById("profNome").value.trim();
  if (!nome) { alert("Informe o nome do professor."); return; }
  const disciplinas = document.getElementById("profDisc").value
    .split(",").map(s => s.trim()).filter(Boolean);
  const disponibilidade = lerDispoForm();

  if (editProf === null) {
    estado.professores.push({ id: proximoId(estado.professores, "P"), nome, disciplinas, disponibilidade });
  } else {
    const p = estado.professores[editProf];
    p.nome = nome; p.disciplinas = disciplinas; p.disponibilidade = disponibilidade;
    sairEdicaoProf();
  }
  limparFormProf();
  renderTudo();
};

window.editarProf = function (i) {
  editProf = i;
  const p = estado.professores[i];
  document.getElementById("profNome").value = p.nome;
  document.getElementById("profDisc").value = p.disciplinas.join(", ");
  renderDispoForm(p.disponibilidade);
  document.getElementById("btnAddProf").textContent = "Salvar professor";
  document.getElementById("btnCancelProf").style.display = "";
};

window.removerProf = function (i) {
  if (!confirm("Remover este professor?")) return;
  estado.professores.splice(i, 1);
  if (editProf === i) sairEdicaoProf();
  renderTudo();
};

document.getElementById("btnCancelProf").onclick = function () { sairEdicaoProf(); limparFormProf(); };
function sairEdicaoProf() {
  editProf = null;
  document.getElementById("btnAddProf").textContent = "Adicionar professor";
  document.getElementById("btnCancelProf").style.display = "none";
}
function limparFormProf() {
  document.getElementById("profNome").value = "";
  document.getElementById("profDisc").value = "";
  renderDispoForm([]);
}

function renderListaSala() {
  document.getElementById("listaSala").innerHTML = estado.salas.map((s, i) =>
    `<li><span class="info"><b>${s.nome}</b> (${s.id}) &middot; cap. ${s.capacidade}</span>
      <span class="acoes">
        <button class="mini sec" onclick="editarSala(${i})">editar</button>
        <button class="mini danger" onclick="removerSala(${i})">remover</button>
      </span></li>`
  ).join("");
}

document.getElementById("btnAddSala").onclick = function () {
  const nome = document.getElementById("salaNome").value.trim();
  const cap = parseInt(document.getElementById("salaCap").value, 10);
  if (!nome || !cap) { alert("Informe nome e capacidade da sala."); return; }
  if (editSala === null) {
    estado.salas.push({ id: proximoId(estado.salas, "S"), nome, capacidade: cap });
  } else {
    estado.salas[editSala].nome = nome;
    estado.salas[editSala].capacidade = cap;
    sairEdicaoSala();
  }
  document.getElementById("salaNome").value = "";
  document.getElementById("salaCap").value = 30;
  renderTudo();
};

window.editarSala = function (i) {
  editSala = i;
  document.getElementById("salaNome").value = estado.salas[i].nome;
  document.getElementById("salaCap").value = estado.salas[i].capacidade;
  document.getElementById("btnAddSala").textContent = "Salvar sala";
  document.getElementById("btnCancelSala").style.display = "";
};
window.removerSala = function (i) {
  if (!confirm("Remover esta sala?")) return;
  estado.salas.splice(i, 1);
  if (editSala === i) sairEdicaoSala();
  renderTudo();
};
document.getElementById("btnCancelSala").onclick = sairEdicaoSala;
function sairEdicaoSala() {
  editSala = null;
  document.getElementById("btnAddSala").textContent = "Adicionar sala";
  document.getElementById("btnCancelSala").style.display = "none";
  document.getElementById("salaNome").value = "";
  document.getElementById("salaCap").value = 30;
}

function renderSelectProf() {
  const sel = document.getElementById("aulaProf");
  const atual = sel.value;
  sel.innerHTML = estado.professores.map(p => `<option value="${p.id}">${p.nome} (${p.id})</option>`).join("");
  if (atual) sel.value = atual;
}

function renderListaAula() {
  document.getElementById("listaAula").innerHTML = estado.aulas.map((a, i) => {
    const prof = estado.professores.find(p => p.id === a.professor);
    const nomeProf = prof ? prof.nome : "(?)";
    return `<li><span class="info"><b>${a.disciplina}</b> &middot; turma ${a.turma} &middot; ${nomeProf} &middot; ${a.tamanho} alunos</span>
      <span class="acoes">
        <button class="mini sec" onclick="editarAula(${i})">editar</button>
        <button class="mini danger" onclick="removerAula(${i})">remover</button>
      </span></li>`;
  }).join("");
}

document.getElementById("btnAddAula").onclick = function () {
  const disciplina = document.getElementById("aulaDisc").value.trim();
  const professor = document.getElementById("aulaProf").value;
  const turma = document.getElementById("aulaTurma").value.trim();
  const tamanho = parseInt(document.getElementById("aulaTam").value, 10);
  if (!disciplina || !professor || !turma || !tamanho) {
    alert("Preencha disciplina, professor, turma e tamanho."); return;
  }
  if (editAula === null) {
    estado.aulas.push({ disciplina, professor, turma, tamanho });
  } else {
    estado.aulas[editAula] = { disciplina, professor, turma, tamanho };
    sairEdicaoAula();
  }
  limparFormAula();
  renderTudo();
};

window.editarAula = function (i) {
  editAula = i;
  const a = estado.aulas[i];
  document.getElementById("aulaDisc").value = a.disciplina;
  document.getElementById("aulaProf").value = a.professor;
  document.getElementById("aulaTurma").value = a.turma;
  document.getElementById("aulaTam").value = a.tamanho;
  document.getElementById("btnAddAula").textContent = "Salvar aula";
  document.getElementById("btnCancelAula").style.display = "";
};
window.removerAula = function (i) {
  if (!confirm("Remover esta aula?")) return;
  estado.aulas.splice(i, 1);
  if (editAula === i) sairEdicaoAula();
  renderTudo();
};
document.getElementById("btnCancelAula").onclick = function () { sairEdicaoAula(); limparFormAula(); };
function sairEdicaoAula() {
  editAula = null;
  document.getElementById("btnAddAula").textContent = "Adicionar aula";
  document.getElementById("btnCancelAula").style.display = "none";
}
function limparFormAula() {
  document.getElementById("aulaDisc").value = "";
  document.getElementById("aulaTurma").value = "";
  document.getElementById("aulaTam").value = 30;
}

document.getElementById("btnAplicarGrade").onclick = function () {
  estado.numDias = Math.max(1, parseInt(document.getElementById("cfgDias").value, 10) || 5);
  estado.numPeriodos = Math.max(1, parseInt(document.getElementById("cfgPeriodos").value, 10) || 4);
  gerarLabels();
  const dset = new Set(estado.dias), pset = new Set(estado.periodos);
  estado.professores.forEach(p => {
    p.disponibilidade = p.disponibilidade.filter(([d, per]) => dset.has(d) && pset.has(per));
  });
  renderTudo();
};

function montarJSON() {
  const disponibilidade = {};
  estado.professores.forEach(p => {
    if (p.disponibilidade && p.disponibilidade.length) disponibilidade[p.id] = p.disponibilidade;
  });
  return {
    dias: estado.dias,
    periodos: estado.periodos,
    professores: estado.professores.map(p => ({ id: p.id, nome: p.nome, disciplinas: p.disciplinas })),
    salas: estado.salas.map(s => ({ id: s.id, nome: s.nome, capacidade: s.capacidade })),
    aulas: estado.aulas.slice(),
    disponibilidade,
    ag: {
      populacao: parseInt(document.getElementById("agPop").value, 10),
      geracoes: parseInt(document.getElementById("agGer").value, 10),
      mutacao: parseFloat(document.getElementById("agMut").value),
      elitismo: document.getElementById("agElit").value === "1",
    },
  };
}

document.getElementById("btnGerar").onclick = function () {
  const slots = estado.numDias * estado.numPeriodos;
  if (estado.aulas.length > slots * estado.salas.length) {
    alert("Instancia inviavel: ha mais aulas do que posicoes (slots x salas).");
    return;
  }
  const btn = this;
  btn.disabled = true; btn.textContent = "Rodando o AG...";

  fetch("/resolver", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(montarJSON()),
  })
    .then(r => r.json())
    .then(resp => {
      ultimaGrade = resp.grade;
      mostrarMetricas(resp.resumo);
      animarGrafico(resp.historico);
      document.getElementById("painelGrade").style.display = "";
      setVisao("geral");
      document.getElementById("painelGrade").scrollIntoView({ behavior: "smooth" });
    })
    .catch(e => alert("Erro ao resolver: " + e))
    .finally(() => { btn.disabled = false; btn.textContent = "Gerar grade"; });
};

function mostrarMetricas(r) {
  const p = r.parametros;
  const classeFortes = r.violacoes_fortes === 0 ? "verde" : "vermelho";
  const cards = [
    ["fitness final", r.fitness.toFixed(0), ""],
    ["violacoes FORTES", r.violacoes_fortes, classeFortes],
    ["violacoes FRACAS", r.violacoes_fracas, ""],
    ["geracoes", r.geracoes, ""],
    ["tempo (ms)", r.tempo_ms, ""],
    ["populacao", p.populacao, ""],
    ["mutacao (%)", p.mutacao, ""],
    ["elitismo", p.elitismo ? "ligado" : "desligado", ""],
  ];
  document.getElementById("metricas").innerHTML = cards.map(
    ([rotulo, valor, cls]) => `<div class="metrica ${cls}"><b>${valor}</b><span>${rotulo}</span></div>`
  ).join("");
  document.getElementById("painelAG").style.display = "";
}

let animTimer = null;
function animarGrafico(historico) {
  if (animTimer) clearInterval(animTimer);
  const canvas = document.getElementById("grafico");
  const lbl = document.getElementById("lblGeracao");
  let n = 1;
  const passo = Math.max(1, Math.floor(historico.length / 60));
  animTimer = setInterval(() => {
    desenharGrafico(canvas, historico.slice(0, n));
    lbl.textContent = `Geracao ${Math.min(n, historico.length)} / ${historico.length} ` +
      `— melhor fitness: ${historico[Math.min(n, historico.length) - 1].toFixed(0)}`;
    n += passo;
    if (n >= historico.length + passo) {
      clearInterval(animTimer); animTimer = null;
      desenharGrafico(canvas, historico);
    }
  }, 25);
}

function desenharGrafico(canvas, dados) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const ml = 70, mr = 20, mt = 20, mb = 36;  
  ctx.clearRect(0, 0, W, H);

  if (dados.length === 0) return;
  const minY = Math.min(...dados), maxY = Math.max(...dados, 0);
  const rangeY = (maxY - minY) || 1;
  const px = g => ml + (g / Math.max(1, dados.length - 1)) * (W - ml - mr);
  const py = v => mt + (1 - (v - minY) / rangeY) * (H - mt - mb);

  ctx.strokeStyle = "#ccc"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(ml, mt); ctx.lineTo(ml, H - mb); ctx.lineTo(W - mr, H - mb); ctx.stroke();

  ctx.fillStyle = "#666"; ctx.font = "11px Arial"; ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const v = minY + (rangeY * i / 4);
    const y = py(v);
    ctx.strokeStyle = "#eee";
    ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(W - mr, y); ctx.stroke();
    ctx.fillText(v.toFixed(0), ml - 6, y + 4);
  }
  ctx.textAlign = "center";
  ctx.fillText("geracao", (ml + W - mr) / 2, H - 8);

  // linha de fitness
  ctx.strokeStyle = "#3a6df0"; ctx.lineWidth = 2;
  ctx.beginPath();
  dados.forEach((v, g) => {
    const x = px(g), y = py(v);
    if (g === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  const gf = dados.length - 1;
  ctx.fillStyle = "#c0392b";
  ctx.beginPath(); ctx.arc(px(gf), py(dados[gf]), 4, 0, 2 * Math.PI); ctx.fill();
}

document.getElementById("tabsVisao").addEventListener("click", e => {
  if (e.target.dataset.modo) setVisao(e.target.dataset.modo);
});

function setVisao(modo) {
  document.querySelectorAll("#tabsVisao button").forEach(b =>
    b.classList.toggle("ativo", b.dataset.modo === modo));
  renderGrade(modo);
}

function renderGrade(modo) {
  if (!ultimaGrade) return;
  const cont = document.getElementById("saidaGrade");

  if (modo === "geral") {
    cont.innerHTML = tabelaGrade(ultimaGrade, a =>
      `<div class="disc">${a.disciplina} (T${a.turma})</div>
       <div class="extra">${a.professor} &middot; ${a.sala}</div>`);
    return;
  }

  const chave = modo;  // 'turma' | 'professor' | 'sala'
  const grupos = [...new Set(ultimaGrade.map(a => a[chave]))].sort();
  let html = "";
  grupos.forEach(g => {
    const itens = ultimaGrade.filter(a => a[chave] === g);
    const titulo = { turma: "Turma", professor: "Professor", sala: "Sala" }[chave];
    html += `<div class="grupo-titulo">${titulo}: ${g}</div>`;
    html += tabelaGrade(itens, a => conteudoCelula(a, chave));
  });
  cont.innerHTML = html;
}

function conteudoCelula(a, chave) {
  if (chave === "professor")
    return `<div class="disc">${a.disciplina} (T${a.turma})</div><div class="extra">${a.sala}</div>`;
  if (chave === "sala")
    return `<div class="disc">${a.disciplina} (T${a.turma})</div><div class="extra">${a.professor}</div>`;
  return `<div class="disc">${a.disciplina}</div><div class="extra">${a.professor} &middot; ${a.sala}</div>`;
}

function tabelaGrade(itens, render) {
  const mapa = {};
  itens.forEach(a => {
    const k = a.dia + "|" + a.periodo;
    (mapa[k] = mapa[k] || []).push(a);
  });
  let html = "<table class='grade'><tr><th>Periodo \\ Dia</th>";
  estado.dias.forEach(d => html += `<th>${d}</th>`);
  html += "</tr>";
  estado.periodos.forEach(p => {
    html += `<tr><th>${p}</th>`;
    estado.dias.forEach(d => {
      const aulas = mapa[d + "|" + p] || [];
      if (!aulas.length) { html += `<td class="vazio">-</td>`; return; }
      const temConflito = aulas.some(a => a.conflito);
      html += `<td class="${temConflito ? "conflito" : ""}">` +
        aulas.map(render).join("<hr>") + "</td>";
    });
    html += "</tr>";
  });
  return html + "</table>";
}

document.getElementById("btnExportar").onclick = function () {
  const blob = new Blob([JSON.stringify(montarJSON(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "instancia.json"; a.click();
  URL.revokeObjectURL(url);
};

document.getElementById("btnImportar").onclick = () => document.getElementById("fileImport").click();
document.getElementById("fileImport").onchange = function (e) {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try { carregarInstancia(JSON.parse(reader.result)); }
    catch (err) { alert("JSON invalido: " + err.message); }
  };
  reader.readAsText(f);
  e.target.value = "";
};
