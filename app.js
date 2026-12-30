/* =========================================================
   Tech Fitness · Finanças
   Organização: 1) dados  2) funções de apoio  3) cálculos
   4) telas  5) formulários  6) cliques e início
   ========================================================= */

/* ---------- 1) DADOS ---------- */
const CHAVE_NO_NAVEGADOR = "financasTechFitness";
const CATEGORIAS_ENTRADA = ["Montagem", "Preventiva", "Corretiva", "Elétrica", "Outros"];
const CATEGORIAS_SAIDA = ["Salários", "Materiais", "Mão de obra", "Impostos", "Combustível", "Alimentação", "Outros"];
const FORMAS_DE_PAGAMENTO = ["Dinheiro", "Pix", "Cartão"];

function dadosVazios() {
  return { movimentacoes: [], reservas: [], meta: { valorAlvo: 0, mesAlvo: "2027-12", saldoInicial: 0 } };
}
function carregarDados() {
  try {
    const textoSalvo = localStorage.getItem(CHAVE_NO_NAVEGADOR);
    if (textoSalvo) return JSON.parse(textoSalvo);
  } catch (erro) { /* se der erro, começa vazio */ }
  return dadosVazios();
}
function salvarDados() {
  try { localStorage.setItem(CHAVE_NO_NAVEGADOR, JSON.stringify(dados)); }
  catch (erro) { alert("Não consegui salvar neste navegador."); }
  if (window.nuvem) window.nuvem.salvar(dados); // envia para a nuvem (se estiver configurada)
}

let dados = carregarDados();
let mesSelecionado = mesDeHoje();
let telaAtual = "geral";
let contaSelecionada = "tudo"; // "tudo", "empresa" ou "pessoal"

/* ---------- 2) FUNÇÕES DE APOIO ---------- */
function porId(id) { return document.getElementById(id); }
function novoId() { return Date.now() + Math.random(); }
function dinheiro(valor) { return (valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
function lerNumero(texto) { return parseFloat(String(texto).replace(",", ".")) || 0; }
function escapar(texto) {
  return String(texto || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function mesDeHoje() {
  const hoje = new Date();
  return hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, "0");
}
function dataDeHoje() { return mesDeHoje() + "-" + String(new Date().getDate()).padStart(2, "0"); }
function somarMes(mes, quantidade) {
  const [ano, numero] = mes.split("-").map(Number);
  const data = new Date(ano, numero - 1 + quantidade, 1);
  return data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0");
}
function mesesEntre(inicio, fim) {
  const [anoInicio, mesInicio] = inicio.split("-").map(Number);
  const [anoFim, mesFim] = fim.split("-").map(Number);
  return (anoFim - anoInicio) * 12 + (mesFim - mesInicio);
}
function nomeDoMes(mes, formato) {
  const [ano, numero] = mes.split("-").map(Number);
  const nome = new Date(ano, numero - 1, 1).toLocaleDateString("pt-BR", formato || { month: "long", year: "numeric" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}
function dataBR(dataISO) { const [a, m, d] = dataISO.split("-"); return d + "/" + m + "/" + a; }
// Quantos dias faltam até uma data (negativo = já passou)
function diasAte(dataISO) {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(ano, mes - 1, dia) - hoje) / 86400000);
}
function textoDoPrazo(dias) {
  if (dias < 0) return "Atrasado há " + (-dias) + (dias === -1 ? " dia" : " dias");
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  return "Em " + dias + " dias";
}
function mensagemVazia(titulo, texto) { return `<div class="vazio"><strong>${titulo}</strong>${texto || ""}</div>`; }
function opcoes(lista, escolhida) {
  return lista.map(item => `<option ${item === escolhida ? "selected" : ""}>${item}</option>`).join("");
}

/* ---------- 3) CÁLCULOS ---------- */
// Movimentações antigas (sem o campo "conta") são tratadas como da empresa
function contaDe(m) { return m.conta || "empresa"; }
// Saída paga no cartão: é um gasto, mas o dinheiro só sai do caixa quando a fatura é paga
function ehGastoNoCartao(m) { return m.tipo === "saida" && m.formaPagamento === "Cartão" && !m.pagamentoDeFatura; }
function movimentacoesDaConta() { return dados.movimentacoes.filter(m => contaSelecionada === "tudo" || contaDe(m) === contaSelecionada); }
function movimentacoesDoMes(mes) { return movimentacoesDaConta().filter(m => m.data.startsWith(mes)); }
function listaDeCategorias(tipo, conta) {
  if (conta === "pessoal") return tipo === "entrada" ? ["Salário", "Retirada da empresa", "Outros"] : ["Moradia", "Mercado", "Transporte", "Lazer", "Saúde", "Outros"];
  return tipo === "entrada" ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA;
}

// Só conta como "entrou/saiu" o que já foi pago. O que está pendente vira "a receber/a pagar".
function calcularTotais(lista) {
  const t = { entrou: 0, saiu: 0, noCartao: 0, aReceber: 0, aPagar: 0, entrouComNota: 0, entrouSemNota: 0, saiuComNota: 0, saiuSemNota: 0 };
  lista.forEach(m => {
    const pago = m.situacao === "pago";
    if (m.tipo === "entrada") {
      if (!pago) { t.aReceber += m.valor; return; }
      t.entrou += m.valor;
      if (m.comNotaFiscal) t.entrouComNota += m.valor; else t.entrouSemNota += m.valor;
    } else {
      if (!pago) { t.aPagar += m.valor; return; }
      if (!m.pagamentoDeFatura) { if (m.comNotaFiscal) t.saiuComNota += m.valor; else t.saiuSemNota += m.valor; }
      if (ehGastoNoCartao(m)) { t.noCartao += m.valor; return; } // ainda não saiu do caixa
      t.saiu += m.valor;
    }
  });
  return t;
}

/* ---------- 4) TELAS ---------- */
function desenhar() {
  porId("nomeMes").textContent = nomeDoMes(mesSelecionado);
  porId("navegadorMes").hidden = telaAtual === "meta";
  ["geral", "movimentacoes", "caixinhas", "meta"].forEach(nome => { porId("tela-" + nome).hidden = nome !== telaAtual; });
  document.querySelectorAll("#menu button").forEach(b => b.classList.toggle("ativo", b.dataset.tela === telaAtual));
  document.querySelectorAll("#filtroConta button").forEach(b => b.classList.toggle("ativo", b.dataset.conta === contaSelecionada));
  if (telaAtual === "geral") desenharGeral();
  if (telaAtual === "movimentacoes") desenharMovimentacoes();
  if (telaAtual === "caixinhas") desenharCaixinhas();
  if (telaAtual === "meta") desenharMeta();
}

// Soma o que foi pago, agrupado por forma de pagamento (barras com valor e porcentagem)
function htmlPorFormaDePagamento(lista, tipo) {
  const somaPorForma = {};
  lista.filter(m => m.tipo === tipo && m.situacao === "pago" && !m.pagamentoDeFatura).forEach(m => {
    const forma = m.formaPagamento || "Não informada";
    somaPorForma[forma] = (somaPorForma[forma] || 0) + m.valor;
  });
  const itens = Object.entries(somaPorForma).sort((a, b) => b[1] - a[1]);
  const total = itens.reduce((soma, item) => soma + item[1], 0);
  if (itens.length === 0) return '<p class="suave">Nada por aqui ainda.</p>';
  return itens.map(([nome, valor]) => {
    const porcentagem = Math.round(valor / total * 100);
    return `<div class="barra-linha"><div class="barra-texto"><span>${nome}</span><span>${dinheiro(valor)} · ${porcentagem}%</span></div><div class="barra-fundo"><div class="barra-cheia" style="width:${porcentagem}%"></div></div></div>`;
  }).join("");
}

function desenharGeral() {
  if (dados.movimentacoes.length === 0) {
    porId("tela-geral").innerHTML = `<div class="cartao">${mensagemVazia("Nada por aqui ainda", "Cadastre sua primeira movimentação ou veja o app funcionando com dados de exemplo.")}<div style="text-align:center"><button class="botao" data-acao="exemplo">Carregar dados de exemplo</button></div></div>`;
    return;
  }
  const lista = movimentacoesDoMes(mesSelecionado);
  const t = calcularTotais(lista);
  const sobrou = t.entrou - t.saiu;
  const indice = t.entrou > 0 ? Math.round(sobrou / t.entrou * 100) : null;
  const parcelasFuturasNoCartao = movimentacoesDaConta().filter(m => ehGastoNoCartao(m) && m.situacao === "pago" && !m.faturaPaga && m.data > dataDeHoje()).reduce((soma, m) => soma + m.valor, 0);
  const faturaEmAberto = movimentacoesDaConta().filter(m => ehGastoNoCartao(m) && m.situacao === "pago" && !m.faturaPaga && m.data <= dataDeHoje()).reduce((soma, m) => soma + m.valor, 0);

  // Gastos por categoria (barras horizontais)
  const somaPorCategoria = {};
  lista.filter(m => m.tipo === "saida" && m.situacao === "pago" && !m.pagamentoDeFatura).forEach(m => { somaPorCategoria[m.categoria] = (somaPorCategoria[m.categoria] || 0) + m.valor; });
  const categoriasOrdenadas = Object.entries(somaPorCategoria).sort((a, b) => b[1] - a[1]);
  const totalDasCategorias = categoriasOrdenadas.reduce((soma, item) => soma + item[1], 0);
  const htmlCategorias = categoriasOrdenadas.length === 0 ? mensagemVazia("Nada por aqui ainda", "Nenhum gasto pago neste mês.") :
    categoriasOrdenadas.map(([nome, valor]) => {
      const porcentagem = Math.round(valor / totalDasCategorias * 100);
      return `<div class="barra-linha"><div class="barra-texto"><span>${nome}</span><span>${dinheiro(valor)} · ${porcentagem}%</span></div><div class="barra-fundo"><div class="barra-cheia" style="width:${porcentagem}%"></div></div></div>`;
    }).join("");

  // Últimos 6 meses (colunas)
  const ultimosMeses = [];
  for (let i = 5; i >= 0; i--) { const mes = somarMes(mesSelecionado, -i); ultimosMeses.push({ mes, ...calcularTotais(movimentacoesDoMes(mes)) }); }
  const maiorValor = Math.max(1, ...ultimosMeses.map(x => Math.max(x.entrou, x.saiu)));
  const htmlColunas = ultimosMeses.map(x => `<div class="coluna"><div class="par"><div class="pilar entrada" style="height:${x.entrou / maiorValor * 100}%" title="Entrou ${dinheiro(x.entrou)}"></div><div class="pilar saida" style="height:${x.saiu / maiorValor * 100}%" title="Saiu ${dinheiro(x.saiu)}"></div></div><small class="suave">${nomeDoMes(x.mes, { month: "short" })}</small></div>`).join("");

  // Contas fixas x variáveis do mês: todos os gastos do mês (pagos ou não), sem contar o pagamento da fatura do cartão
  const gastosDoMes = lista.filter(m => m.tipo === "saida" && !m.pagamentoDeFatura);
  const contasFixas = gastosDoMes.filter(m => m.tipoDeConta === "fixa").sort((a, b) => b.valor - a.valor);
  const totalFixas = contasFixas.reduce((soma, m) => soma + m.valor, 0);
  const totalVariaveis = gastosDoMes.filter(m => m.tipoDeConta !== "fixa").reduce((soma, m) => soma + m.valor, 0);
  const htmlContasFixas = contasFixas.length === 0 ? mensagemVazia("Nada por aqui ainda", "Marque uma saída como “Fixa” ao cadastrá-la.") :
    contasFixas.map(m => `<div class="item"><span>${escapar(m.descricao || m.categoria)}${m.situacao !== "pago" ? '<span class="selo">A pagar</span>' : ""}</span><b>${dinheiro(m.valor)}</b></div>`).join("");

  // Entradas fixas (contratos mensais) x variáveis do mês, já recebidas ou ainda a receber
  const entradasDoMes = lista.filter(m => m.tipo === "entrada");
  const entradasFixas = entradasDoMes.filter(m => m.tipoDeConta === "fixa").sort((a, b) => b.valor - a.valor);
  const totalEntradasFixas = entradasFixas.reduce((soma, m) => soma + m.valor, 0);
  const totalEntradasVariaveis = entradasDoMes.filter(m => m.tipoDeConta !== "fixa").reduce((soma, m) => soma + m.valor, 0);
  const htmlEntradasFixas = entradasFixas.length === 0 ? mensagemVazia("Nada por aqui ainda", "Marque uma entrada como “Fixa” ao cadastrá-la, como os contratos mensais.") :
    entradasFixas.map(m => `<div class="item"><span>${escapar(m.descricao || m.categoria)}${m.situacao !== "pago" ? '<span class="selo">A receber</span>' : ""}</span><b>${dinheiro(m.valor)}</b></div>`).join("");

  // Próximos pagamentos e recebimentos (tudo o que ainda está pendente, do mais próximo ao mais distante)
  const pendentes = movimentacoesDaConta().filter(m => m.situacao !== "pago").sort((a, b) => (a.dataPrevista || a.data).localeCompare(b.dataPrevista || b.data));
  const htmlPendentes = pendentes.length === 0 ? mensagemVazia("Nada por aqui ainda", "Nenhum pagamento ou recebimento pendente.") : pendentes.slice(0, 8).map(m => {
    const ehEntrada = m.tipo === "entrada";
    const dataPrevista = m.dataPrevista || m.data;
    const dias = diasAte(dataPrevista);
    return `<div class="item"><div><b>${escapar(m.descricao || m.categoria)}</b><br><small class="suave">${ehEntrada ? "Receber" : "Pagar"} em ${dataBR(dataPrevista)}</small> <span class="selo ${dias < 0 ? "atrasado" : ""}">${textoDoPrazo(dias)}</span></div><span class="valor ${ehEntrada ? "positivo" : "negativo"}">${dinheiro(m.valor)}</span></div>`;
  }).join("");

  porId("tela-geral").innerHTML = `
    <div class="grade">
      <div class="cartao"><small>Entrou</small><span class="numero positivo">${dinheiro(t.entrou)}</span></div>
      <div class="cartao"><small>Saiu</small><span class="numero negativo">${dinheiro(t.saiu)}</span></div>
      <div class="cartao"><small>Sobrou</small><span class="numero ${sobrou >= 0 ? "positivo" : "negativo"}">${dinheiro(sobrou)}</span></div>
      <div class="cartao"><small>Índice de poupança</small><span class="numero">${indice === null ? "—" : indice + "%"}</span><small>do que entrou, quanto sobrou</small></div>
      <div class="cartao"><small>A receber</small><span class="numero">${dinheiro(t.aReceber)}</span></div>
      <div class="cartao"><small>A pagar</small><span class="numero">${dinheiro(t.aPagar)}</span></div>
      <div class="cartao"><small>Gasto no cartão no mês</small><span class="numero">${dinheiro(t.noCartao)}</span><small>ainda não saiu do caixa</small></div>
      <div class="cartao"><small>Fatura do cartão em aberto</small><span class="numero negativo">${dinheiro(faturaEmAberto)}</span>${parcelasFuturasNoCartao > 0 ? `<small>+ ${dinheiro(parcelasFuturasNoCartao)} em parcelas futuras</small><br>` : ""}<button class="botao-mini" data-acao="pagar-fatura">Pagar fatura</button></div>
    </div>
    <div class="cartao"><h2>Próximos pagamentos e recebimentos</h2>${htmlPendentes}</div>
    <div class="cartao"><h2>Notas fiscais no mês</h2>
      <div class="item"><span>Entradas com nota</span><b>${dinheiro(t.entrouComNota)}</b></div>
      <div class="item"><span>Entradas sem nota</span><b>${dinheiro(t.entrouSemNota)}</b></div>
      <div class="item"><span>Gastos com nota</span><b>${dinheiro(t.saiuComNota)}</b></div>
      <div class="item"><span>Gastos sem nota</span><b>${dinheiro(t.saiuSemNota)}</b></div></div>
    <div class="cartao"><h2>Entradas fixas e variáveis</h2>
      <div class="grade" style="margin-bottom:8px"><div class="cartao"><small>Entradas fixas</small><span class="numero positivo">${dinheiro(totalEntradasFixas)}</span></div><div class="cartao"><small>Entradas variáveis</small><span class="numero positivo">${dinheiro(totalEntradasVariaveis)}</span></div></div>
      <p class="suave" style="margin:14px 0 0">Seus contratos e entradas fixas neste mês</p>${htmlEntradasFixas}</div>
    <div class="cartao"><h2>Contas fixas e variáveis</h2>
      <div class="grade" style="margin-bottom:8px"><div class="cartao"><small>Contas fixas</small><span class="numero">${dinheiro(totalFixas)}</span></div><div class="cartao"><small>Contas variáveis</small><span class="numero">${dinheiro(totalVariaveis)}</span></div></div>
      <p class="suave" style="margin:14px 0 0">Suas contas fixas neste mês</p>${htmlContasFixas}</div>
    <div class="cartao"><h2>Gastos por forma de pagamento</h2>${htmlPorFormaDePagamento(lista, "saida")}<h2 style="margin-top:18px">Entradas por forma de pagamento</h2>${htmlPorFormaDePagamento(lista, "entrada")}</div>
    <div class="cartao"><h2>Gastos por categoria</h2>${htmlCategorias}</div>
    <div class="cartao"><h2>Últimos 6 meses</h2><div class="colunas">${htmlColunas}</div><p class="legenda"><span class="positivo">■</span> Entrou &nbsp; <span class="negativo">■</span> Saiu</p></div>
    <p style="text-align:center"><button class="botao-mini perigo" data-acao="apagar-tudo">Apagar todos os dados</button></p>`;
}

function desenharMovimentacoes() {
  const lista = movimentacoesDoMes(mesSelecionado).sort((a, b) => b.data.localeCompare(a.data));
  const htmlLista = lista.length === 0 ? mensagemVazia("Nada por aqui ainda", "Toque em “Nova movimentação” para começar.") : lista.map(m => {
    const ehEntrada = m.tipo === "entrada";
    const pendente = m.situacao !== "pago";
    const dataPrevista = m.dataPrevista || m.data;
    const diasParaPrevista = diasAte(dataPrevista);
    return `<div class="item"><div>
      <b>${escapar(m.descricao || m.categoria)}</b>${contaDe(m) === "pessoal" ? '<span class="selo">Pessoal</span>' : ""}${m.tipoDeConta === "fixa" ? '<span class="selo">Fixa</span>' : ""}${m.totalDeParcelas ? `<span class="selo">Parcela ${m.numeroDaParcela}/${m.totalDeParcelas}</span>` : ""}${ehGastoNoCartao(m) && !pendente ? `<span class="selo">${m.faturaPaga ? "Fatura paga" : (m.data > dataDeHoje() ? "Fatura futura" : "Fatura em aberto")}</span>` : ""}${m.comNotaFiscal ? '<span class="selo">Com nota</span>' : ""}${pendente ? `<span class="selo ${diasParaPrevista < 0 ? "atrasado" : ""}">${ehEntrada ? "A receber" : "A pagar"} · ${dataBR(dataPrevista)} · ${textoDoPrazo(diasParaPrevista)}</span>` : ""}<br>
      <small class="suave">${m.categoria} · ${dataBR(m.data)}${m.formaPagamento ? " · " + m.formaPagamento : ""}${m.clienteOuLocal ? " · " + escapar(m.clienteOuLocal) : ""}</small><br>
      ${m.pagamentoDeFatura ? "" : `<button class="botao-mini" data-acao="editar" data-id="${m.id}">Editar</button>`}
      ${pendente ? `<button class="botao-mini" data-acao="quitar" data-id="${m.id}">Marcar como ${ehEntrada ? "recebido" : "pago"}</button>` : ""}
      <button class="botao-mini perigo" data-acao="excluir" data-id="${m.id}">Excluir</button></div>
      <span class="valor ${ehEntrada ? "positivo" : "negativo"}">${ehEntrada ? "+" : "−"} ${dinheiro(m.valor)}</span></div>`;
  }).join("");
  porId("tela-movimentacoes").innerHTML = `<div style="margin-bottom:14px"><button class="botao" data-acao="nova-movimentacao" data-tipo="entrada">+ Entrada</button> <button class="botao" data-acao="nova-movimentacao" data-tipo="saida">+ Saída</button></div><div class="cartao">${htmlLista}</div>`;
}

function desenharCaixinhas() {
  const htmlReservas = dados.reservas.length === 0 ? mensagemVazia("Nada por aqui ainda", "Crie uma caixinha para separar dinheiro, como uma reserva de emergência.") : dados.reservas.map(r => {
    const porcentagem = r.objetivo > 0 ? Math.min(100, Math.round(r.guardado / r.objetivo * 100)) : 0;
    return `<div class="item"><div style="flex:1"><b>${escapar(r.nome)}</b><br>
      ${r.objetivo > 0 ? `<small class="suave">Objetivo: ${dinheiro(r.objetivo)} (${porcentagem}%)</small><div class="barra-fundo" style="margin-top:6px"><div class="barra-cheia" style="width:${porcentagem}%"></div></div>` : ""}
      <button class="botao-mini" data-acao="guardar" data-id="${r.id}">Guardar</button><button class="botao-mini" data-acao="retirar" data-id="${r.id}">Retirar</button><button class="botao-mini" data-acao="editar-reserva" data-id="${r.id}">Editar</button><button class="botao-mini perigo" data-acao="excluir-reserva" data-id="${r.id}">Excluir</button></div>
      <span class="valor">${dinheiro(r.guardado)}</span></div>`;
  }).join("");
  const totalReservas = dados.reservas.reduce((soma, r) => soma + r.guardado, 0);

  const vendasComNota = movimentacoesDoMes(mesSelecionado).filter(m => m.tipo === "entrada" && m.comNotaFiscal).sort((a, b) => b.data.localeCompare(a.data));
  const totalVendas = vendasComNota.reduce((soma, m) => soma + m.valor, 0);
  const htmlVendas = vendasComNota.length === 0 ? mensagemVazia("Nada por aqui ainda", "Nenhuma venda com nota fiscal neste mês.") : vendasComNota.map(m => `<div class="item"><div><b>${escapar(m.descricao || m.categoria)}</b><br><small class="suave">${m.numeroNota ? "Nota " + escapar(m.numeroNota) + " · " : ""}${dataBR(m.data)}${m.clienteOuLocal ? " · " + escapar(m.clienteOuLocal) : ""}</small><br><button class="botao-mini" data-acao="editar" data-id="${m.id}">Editar</button></div><span class="valor positivo">${dinheiro(m.valor)}</span></div>`).join("");

  porId("tela-caixinhas").innerHTML = `
    <div class="cartao"><h2>Reservas · ${dinheiro(totalReservas)}</h2>${htmlReservas}<button class="botao" style="margin-top:14px" data-acao="nova-reserva">+ Nova caixinha</button></div>
    <div class="cartao"><h2>Vendas com nota fiscal · ${dinheiro(totalVendas)}</h2>${htmlVendas}<button class="botao" style="margin-top:14px" data-acao="nova-movimentacao" data-tipo="entrada" data-nota="1">+ Registrar venda com nota</button></div>`;
}

function desenharMeta() {
  const meta = dados.meta;
  let resultado = "";
  if (meta.valorAlvo > 0) {
    const totalPago = calcularTotais(movimentacoesDaConta());
    const totalAtual = meta.saldoInicial + totalPago.entrou - totalPago.saiu;
    const falta = Math.max(meta.valorAlvo - totalAtual, 0);
    const porcentagem = Math.max(0, Math.min(100, Math.round(totalAtual / meta.valorAlvo * 100)));
    const mesesRestantes = Math.max(mesesEntre(mesDeHoje(), meta.mesAlvo), 0);
    const guardarPorMes = mesesRestantes > 0 ? falta / mesesRestantes : falta;

    // Ritmo atual = média do resultado dos últimos 3 meses que tiveram movimentação
    const resultadosRecentes = [];
    for (let i = 0; i < 3; i++) {
      const lista = movimentacoesDoMes(somarMes(mesDeHoje(), -i)).filter(m => m.situacao === "pago");
      if (lista.length > 0) { const t = calcularTotais(lista); resultadosRecentes.push(t.entrou - t.saiu); }
    }
    let frase = "Ainda não há movimentações recentes para calcular o seu ritmo.";
    if (resultadosRecentes.length > 0) {
      const ritmo = resultadosRecentes.reduce((s, v) => s + v, 0) / resultadosRecentes.length;
      const projecao = totalAtual + ritmo * mesesRestantes;
      frase = projecao >= meta.valorAlvo
        ? `No ritmo atual (${dinheiro(ritmo)} por mês), você chega a ${dinheiro(projecao)}. <b class="positivo">Meta alcançada!</b>`
        : `No ritmo atual (${dinheiro(ritmo)} por mês), você chega a ${dinheiro(projecao)}. <b class="negativo">Faltariam ${dinheiro(meta.valorAlvo - projecao)}.</b>`;
    }
    resultado = `<div class="cartao"><h2>Meu progresso</h2>
      <div class="barra-texto"><span>${dinheiro(totalAtual)} de ${dinheiro(meta.valorAlvo)}</span><b>${porcentagem}%</b></div>
      <div class="barra-fundo"><div class="barra-cheia" style="width:${porcentagem}%"></div></div>
      <div class="item"><span>Quanto falta</span><b>${dinheiro(falta)}</b></div>
      <div class="item"><span>Para chegar lá, guardar por mês (${mesesRestantes} ${mesesRestantes === 1 ? "mês" : "meses"})</span><b>${dinheiro(guardarPorMes)}</b></div>
      <p>${frase}</p></div>`;
  } else {
    resultado = `<div class="cartao">${mensagemVazia("Nada por aqui ainda", "Defina quanto você quer ter para ver o seu progresso.")}</div>`;
  }
  porId("tela-meta").innerHTML = `<div class="cartao"><h2>Minha meta</h2><div class="campos">
    <label>Quanto quero ter de dinheiro total<input id="campoMetaValor" type="number" min="0" step="100" value="${meta.valorAlvo || ""}"></label>
    <label>Até quando<input id="campoMetaMes" type="month" value="${meta.mesAlvo}"></label>
    <label>Dinheiro que eu já tinha ao começar a usar o app<input id="campoMetaSaldo" type="number" step="100" value="${meta.saldoInicial || ""}"></label></div>
    <button class="botao" data-acao="salvar-meta">Salvar meta</button></div>${resultado}`;
}

/* ---------- 5) FORMULÁRIOS (janelas) ---------- */
function abrirJanela(html) { porId("janela").innerHTML = html; porId("janela").showModal(); }
function fecharJanela() { porId("janela").close(); }

function abrirFormularioMovimentacao(id, tipoInicial, comNotaInicial) {
  const m = id ? dados.movimentacoes.find(x => x.id === id) : {
    tipo: tipoInicial || "saida", conta: contaSelecionada === "pessoal" ? "pessoal" : "empresa", descricao: "", valor: "", categoria: "", situacao: "pago", comNotaFiscal: !!comNotaInicial,
    numeroNota: "", clienteOuLocal: "", data: mesSelecionado === mesDeHoje() ? dataDeHoje() : mesSelecionado + "-01"
  };
  abrirJanela(`<form id="formularioMovimentacao"><h2>${id ? "Editar" : "Nova"} movimentação</h2><div class="campos">
    <label>Conta<select id="campoConta"><option value="empresa" ${contaDe(m) === "empresa" ? "selected" : ""}>Empresa</option><option value="pessoal" ${contaDe(m) === "pessoal" ? "selected" : ""}>Pessoal</option></select></label>
    <label>Tipo<select id="campoTipo"><option value="entrada" ${m.tipo === "entrada" ? "selected" : ""}>Entrada</option><option value="saida" ${m.tipo === "saida" ? "selected" : ""}>Saída</option></select></label>
    <label>Categoria<select id="campoCategoria"></select></label>
    <label id="rotuloTipoConta"><span id="textoTipoConta">Tipo de conta</span><select id="campoTipoConta"><option value="variavel" ${m.tipoDeConta !== "fixa" ? "selected" : ""}>Variável</option><option value="fixa" ${m.tipoDeConta === "fixa" ? "selected" : ""}>Fixa</option></select></label>
    <label>Descrição<input id="campoDescricao" value="${escapar(m.descricao)}" placeholder="Ex.: Montagem de esteira"></label>
    <label>Valor (R$)<input id="campoValor" type="number" min="0.01" step="0.01" required value="${m.valor}"></label>
    <label>Forma de pagamento<select id="campoFormaPagamento"><option value="">Não informada</option>${opcoes(FORMAS_DE_PAGAMENTO, m.formaPagamento)}</select></label>
    <label id="rotuloParcelas"><span>Número de parcelas (o valor acima é o total da compra)</span><input id="campoParcelas" type="number" min="1" max="48" value="1"></label>
    <label>Data do lançamento<input id="campoData" type="date" required value="${m.data}"></label>
    <label>Cliente ou local<input id="campoCliente" value="${escapar(m.clienteOuLocal)}"></label>
    <label>Situação<select id="campoSituacao"><option value="pago" ${m.situacao === "pago" ? "selected" : ""}>Já recebido / pago</option><option value="pendente" ${m.situacao !== "pago" ? "selected" : ""}>Ainda pendente</option></select></label>
    <label id="rotuloPrevista"><span id="textoPrevista"></span><input id="campoDataPrevista" type="date" value="${m.dataPrevista || ""}"></label>
    <label class="linha"><input id="campoNota" type="checkbox" ${m.comNotaFiscal ? "checked" : ""}> Com nota fiscal</label>
    <label>Número da nota (opcional)<input id="campoNumeroNota" value="${escapar(m.numeroNota)}"></label></div>
    <button class="botao" type="submit">Salvar</button> <button class="botao-suave" type="button" data-acao="fechar">Cancelar</button></form>`);

  const campoTipo = porId("campoTipo"), campoCategoria = porId("campoCategoria");
  function atualizarCategorias(categoriaEscolhida) {
    campoCategoria.innerHTML = opcoes(listaDeCategorias(campoTipo.value, porId("campoConta").value), categoriaEscolhida);
  }
  atualizarCategorias(m.categoria);
  // A data prevista só aparece quando a movimentação ainda está pendente
  function atualizarPrevista() {
    porId("rotuloPrevista").hidden = porId("campoSituacao").value === "pago";
    porId("rotuloParcelas").hidden = !(!id && campoTipo.value === "saida" && porId("campoFormaPagamento").value === "Cartão");
    porId("textoTipoConta").textContent = campoTipo.value === "entrada" ? "Tipo de entrada (fixa = contrato mensal)" : "Tipo de conta";
    porId("textoPrevista").textContent = campoTipo.value === "entrada" ? "Data prevista para receber" : "Data prevista para pagar";
  }
  atualizarPrevista();
  campoTipo.addEventListener("change", () => { atualizarCategorias(""); atualizarPrevista(); });
  porId("campoSituacao").addEventListener("change", atualizarPrevista);
  porId("campoFormaPagamento").addEventListener("change", atualizarPrevista);
  porId("campoConta").addEventListener("change", () => atualizarCategorias(""));

  porId("formularioMovimentacao").addEventListener("submit", evento => {
    evento.preventDefault();
    const novaMovimentacao = {
      id: id || novoId(), conta: porId("campoConta").value, formaPagamento: porId("campoFormaPagamento").value, faturaPaga: !!m.faturaPaga, grupoParcelas: m.grupoParcelas, numeroDaParcela: m.numeroDaParcela, totalDeParcelas: m.totalDeParcelas, tipoDeConta: porId("campoTipoConta").value, tipo: campoTipo.value, categoria: campoCategoria.value, descricao: porId("campoDescricao").value.trim(),
      valor: lerNumero(porId("campoValor").value), data: porId("campoData").value, clienteOuLocal: porId("campoCliente").value.trim(),
      situacao: porId("campoSituacao").value, dataPrevista: porId("campoSituacao").value === "pendente" ? porId("campoDataPrevista").value : "", comNotaFiscal: porId("campoNota").checked, numeroNota: porId("campoNumeroNota").value.trim()
    };
    if (id) dados.movimentacoes = dados.movimentacoes.map(x => x.id === id ? novaMovimentacao : x);
    else {
      const quantidadeDeParcelas = Math.max(1, Math.min(48, parseInt(porId("campoParcelas").value, 10) || 1));
      if (novaMovimentacao.tipo === "saida" && novaMovimentacao.formaPagamento === "Cartão" && quantidadeDeParcelas > 1) dados.movimentacoes.push(...criarParcelas(novaMovimentacao, quantidadeDeParcelas));
      else dados.movimentacoes.push(novaMovimentacao);
    }
    mesSelecionado = novaMovimentacao.data.slice(0, 7);
    salvarDados(); fecharJanela(); desenhar();
  });
}

function abrirFormularioReserva(id) {
  const r = id ? dados.reservas.find(x => x.id === id) : { nome: "", guardado: "", objetivo: "" };
  abrirJanela(`<form id="formularioReserva"><h2>${id ? "Editar" : "Nova"} caixinha</h2><div class="campos">
    <label>Nome<input id="campoNomeReserva" required value="${escapar(r.nome)}" placeholder="Ex.: Reserva de emergência"></label>
    <label>Já guardado (R$)<input id="campoGuardado" type="number" min="0" step="0.01" value="${r.guardado}"></label>
    <label>Objetivo (R$, opcional)<input id="campoObjetivo" type="number" min="0" step="0.01" value="${r.objetivo}"></label></div>
    <button class="botao" type="submit">Salvar</button> <button class="botao-suave" type="button" data-acao="fechar">Cancelar</button></form>`);
  porId("formularioReserva").addEventListener("submit", evento => {
    evento.preventDefault();
    const reservaNova = { id: id || novoId(), nome: porId("campoNomeReserva").value.trim(), guardado: lerNumero(porId("campoGuardado").value), objetivo: lerNumero(porId("campoObjetivo").value) };
    if (id) dados.reservas = dados.reservas.map(x => x.id === id ? reservaNova : x);
    else dados.reservas.push(reservaNova);
    salvarDados(); fecharJanela(); desenhar();
  });
}

function mudarSaldoDaReserva(id, sinal) {
  const reserva = dados.reservas.find(x => x.id === id);
  const valor = lerNumero(prompt(sinal > 0 ? "Quanto você quer guardar? (R$)" : "Quanto você quer retirar? (R$)") || "0");
  if (valor <= 0) return;
  reserva.guardado = Math.max(0, reserva.guardado + sinal * valor);
  salvarDados(); desenhar();
}

// Divide uma compra no cartão em parcelas mensais (a última parcela leva a diferença dos centavos)
function criarParcelas(compra, quantidade) {
  const totalEmCentavos = Math.round(compra.valor * 100);
  const parcelaEmCentavos = Math.floor(totalEmCentavos / quantidade);
  const [ano, mes, dia] = compra.data.split("-").map(Number);
  const grupoParcelas = novoId();
  const parcelas = [];
  for (let numero = 1; numero <= quantidade; numero++) {
    const ultimoDiaDoMes = new Date(ano, mes - 1 + numero, 0).getDate();
    const dataDaParcela = new Date(ano, mes - 1 + (numero - 1), Math.min(dia, ultimoDiaDoMes));
    const dataTexto = dataDaParcela.getFullYear() + "-" + String(dataDaParcela.getMonth() + 1).padStart(2, "0") + "-" + String(dataDaParcela.getDate()).padStart(2, "0");
    const valorEmCentavos = numero === quantidade ? totalEmCentavos - parcelaEmCentavos * (quantidade - 1) : parcelaEmCentavos;
    parcelas.push({ ...compra, id: novoId(), valor: valorEmCentavos / 100, data: dataTexto,
      descricao: (compra.descricao || compra.categoria) + " (" + numero + "/" + quantidade + ")",
      grupoParcelas, numeroDaParcela: numero, totalDeParcelas: quantidade });
  }
  return parcelas;
}

function abrirPagamentoDaFatura() {
  const abertos = movimentacoesDaConta().filter(m => ehGastoNoCartao(m) && m.situacao === "pago" && !m.faturaPaga && m.data <= dataDeHoje());
  const total = abertos.reduce((soma, m) => soma + m.valor, 0);
  if (abertos.length === 0) { alert("Não há fatura em aberto."); return; }
  abrirJanela(`<form id="formularioFatura"><h2>Pagar fatura do cartão</h2>
    <p>Em aberto: <b>${dinheiro(total)}</b> (${abertos.length} ${abertos.length === 1 ? "compra" : "compras"}). Esse valor sai do caixa na data do pagamento.</p>
    <div class="campos"><label>Data do pagamento<input id="campoDataFatura" type="date" required value="${dataDeHoje()}"></label>
    <label>Pago com<select id="campoFormaFatura">${opcoes(["Pix", "Dinheiro"], "Pix")}</select></label></div>
    <button class="botao" type="submit">Confirmar pagamento</button> <button class="botao-suave" type="button" data-acao="fechar">Cancelar</button></form>`);
  porId("formularioFatura").addEventListener("submit", evento => {
    evento.preventDefault();
    const dataDoPagamento = porId("campoDataFatura").value;
    ["empresa", "pessoal"].forEach(conta => {
      const dessaConta = abertos.filter(m => contaDe(m) === conta);
      if (dessaConta.length === 0) return;
      const valorPago = Math.round(dessaConta.reduce((soma, m) => soma + m.valor, 0) * 100) / 100;
      dados.movimentacoes.push({ id: novoId(), conta, tipo: "saida", categoria: "Fatura do cartão", descricao: "Pagamento da fatura do cartão",
        valor: valorPago, data: dataDoPagamento, situacao: "pago", formaPagamento: porId("campoFormaFatura").value,
        comNotaFiscal: false, numeroNota: "", clienteOuLocal: "", pagamentoDeFatura: true, idsPagos: dessaConta.map(m => m.id) });
      dessaConta.forEach(m => { m.faturaPaga = true; });
    });
    mesSelecionado = dataDoPagamento.slice(0, 7);
    salvarDados(); fecharJanela(); desenhar();
  });
}

function carregarExemplo() {
  if (dados.movimentacoes.length > 0 && !confirm("Isso vai substituir os dados atuais pelos de exemplo. Continuar?")) return;
  const hoje = mesDeHoje();
  const lista = [];
  function adicionar(mes, dia, tipo, categoria, descricao, valor, comNota, situacao) {
    lista.push({ id: novoId(), tipo, categoria, descricao, valor: Math.round(valor), data: mes + "-" + String(dia).padStart(2, "0"),
      situacao: situacao || "pago", formaPagamento: ["Pix", "Cartão", "Dinheiro"][lista.length % 3], tipoDeConta: tipo === "saida" ? (["Salários", "Mão de obra", "Impostos"].includes(categoria) ? "fixa" : "variavel") : (categoria === "Preventiva" ? "fixa" : "variavel"), comNotaFiscal: comNota, numeroNota: comNota ? String(100 + lista.length) : "", clienteOuLocal: "" });
  }
  for (let i = 5; i >= 0; i--) {
    const mes = somarMes(hoje, -i);
    const variacao = 1 + ((i * 7) % 5) / 20;
    adicionar(mes, 5, "entrada", "Montagem", "Montagem de esteiras", 4500 * variacao, true);
    adicionar(mes, 9, "entrada", "Preventiva", "Contrato de preventiva", 2200, true);
    adicionar(mes, 14, "entrada", "Corretiva", "Conserto de equipamento", 1800 * variacao, false);
    adicionar(mes, 20, "entrada", "Elétrica", "Serviço elétrico", 3100 * variacao, true);
    adicionar(mes, 5, "saida", "Salários", "Folha do mês", 4200, false);
    adicionar(mes, 8, "saida", "Materiais", "Peças e cabos", 1900 * variacao, true);
    adicionar(mes, 12, "saida", "Mão de obra", "Ajudante", 1200, false);
    adicionar(mes, 15, "saida", "Impostos", "Impostos do mês", 900, true);
    adicionar(mes, 18, "saida", "Combustível", "Combustível", 650, true);
    adicionar(mes, 22, "saida", "Alimentação", "Alimentação da equipe", 480, false);
  }
  adicionar(hoje, 27, "entrada", "Preventiva", "Preventiva a receber", 2500, true, "pendente");
  adicionar(hoje, 28, "saida", "Impostos", "Imposto a vencer", 950, false, "pendente");
  lista[lista.length - 2].dataPrevista = somarMes(hoje, 1) + "-05";
  lista[lista.length - 1].dataPrevista = somarMes(hoje, 1) + "-10";
  dados = {
    movimentacoes: lista,
    reservas: [{ id: novoId(), nome: "Reserva de emergência", guardado: 6000, objetivo: 15000 }, { id: novoId(), nome: "Equipamentos", guardado: 2500, objetivo: 8000 }],
    meta: { valorAlvo: 80000, mesAlvo: "2027-12", saldoInicial: 12000 }
  };
  mesSelecionado = hoje; salvarDados(); desenhar();
}

/* ---------- 6) CLIQUES E INÍCIO ---------- */
document.addEventListener("click", evento => {
  const botaoTela = evento.target.closest("#menu button");
  if (botaoTela) { telaAtual = botaoTela.dataset.tela; desenhar(); return; }

  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;
  const acao = botao.dataset.acao;
  const id = Number(botao.dataset.id);

  if (acao === "mes-anterior") { mesSelecionado = somarMes(mesSelecionado, -1); desenhar(); }
  if (acao === "mes-seguinte") { mesSelecionado = somarMes(mesSelecionado, 1); desenhar(); }
  if (acao === "conta") { contaSelecionada = botao.dataset.conta; desenhar(); }
  if (acao === "sair") window.nuvem.sair();
  if (acao === "pagar-fatura") abrirPagamentoDaFatura();
  if (acao === "exemplo") carregarExemplo();
  if (acao === "fechar") fecharJanela();
  if (acao === "nova-movimentacao") abrirFormularioMovimentacao(null, botao.dataset.tipo, botao.dataset.nota === "1");
  if (acao === "editar") abrirFormularioMovimentacao(id);
  if (acao === "quitar") { dados.movimentacoes.find(m => m.id === id).situacao = "pago"; salvarDados(); desenhar(); }
  if (acao === "excluir" && confirm("Excluir esta movimentação?")) {
    const apagada = dados.movimentacoes.find(m => m.id === id);
    // Se for um pagamento de fatura, as compras voltam a ficar "em aberto"
    if (apagada && apagada.pagamentoDeFatura) dados.movimentacoes.forEach(m => { if (apagada.idsPagos.includes(m.id)) m.faturaPaga = false; });
    let idsParaApagar = [id];
    if (apagada && apagada.grupoParcelas && confirm("Esta compra é parcelada. Excluir também as outras parcelas que ainda estão em aberto?")) {
      idsParaApagar = dados.movimentacoes.filter(m => m.grupoParcelas === apagada.grupoParcelas && (m.id === id || !m.faturaPaga)).map(m => m.id);
    }
    dados.movimentacoes = dados.movimentacoes.filter(m => !idsParaApagar.includes(m.id)); salvarDados(); desenhar(); }
  if (acao === "nova-reserva") abrirFormularioReserva(null);
  if (acao === "editar-reserva") abrirFormularioReserva(id);
  if (acao === "guardar") mudarSaldoDaReserva(id, 1);
  if (acao === "retirar") mudarSaldoDaReserva(id, -1);
  if (acao === "excluir-reserva" && confirm("Excluir esta caixinha?")) { dados.reservas = dados.reservas.filter(r => r.id !== id); salvarDados(); desenhar(); }
  if (acao === "salvar-meta") {
    dados.meta = { valorAlvo: lerNumero(porId("campoMetaValor").value), mesAlvo: porId("campoMetaMes").value || "2027-12", saldoInicial: lerNumero(porId("campoMetaSaldo").value) };
    salvarDados(); desenhar();
  }
  if (acao === "apagar-tudo" && confirm("Apagar TODOS os dados do app? Isso não pode ser desfeito.")) { dados = dadosVazios(); salvarDados(); desenhar(); }
});

/* ---------- 7) NUVEM (estas funções são chamadas pelo arquivo nuvem.js) ---------- */
function pegarDados() { return dados; }
function avisarNuvem(texto) { alert(texto); }
function receberDadosDaNuvem(dadosDaNuvem) {
  dados = dadosDaNuvem;
  try { localStorage.setItem(CHAVE_NO_NAVEGADOR, JSON.stringify(dados)); } catch (erro) { /* sem problema */ }
  desenhar();
}
function mostrarLogin(mostrar, mensagem) {
  porId("portaoLogin").hidden = !mostrar;
  porId("botaoSair").hidden = mostrar;
  porId("mensagemLogin").textContent = mensagem || "";
}
porId("formularioLogin").addEventListener("submit", evento => {
  evento.preventDefault();
  porId("mensagemLogin").textContent = "";
  window.nuvem.entrar(porId("campoEmail").value.trim(), porId("campoSenha").value)
    .catch(() => { porId("mensagemLogin").textContent = "E-mail ou senha incorretos."; });
});

desenhar();
