// Aba Itens: a build desta partida, as botas pela situação e o que mais ajuda contra a comp.
import { comMaiuscula, milhar, porcentagem } from './formatos.js';
import { imagemDoItem, nomeDoCampeao } from './imagens.js';
import { caixa, escapar, juntar, recolhido } from './pagina.js';

const AJUDAM_TAMBEM = 4;

const linhaDeItem = ({ id, nome }, detalhe, destaque) =>
  `<div class="linha">${imagemDoItem(id)}<span><b>${escapar(nome)}</b><small class="${destaque ? 'bom' : ''}">${detalhe}</small></span></div>`;

const listaDeItens = ({ ids, ids_names: nomes }) =>
  juntar(ids.map((id, indice) => `<span>${imagemDoItem(id)}${escapar(nomes[indice])}</span>`));

function buildDaPartida({ id, partida }) {
  if (!partida.length) return '';
  const linhas = partida.map(item => {
    const razoes = [
      item.primeiro && `primeiro item mais comprado (${porcentagem(item.uso)})`,
      escapar(item.motivos.join('; ')),
    ].filter(Boolean);
    const detalhe = comMaiuscula(razoes.join('; ')) || `Base da build de ${nomeDoCampeao(id)}`;
    return linhaDeItem(item, detalhe, item.motivos.length > 0);
  });
  return caixa('Para esta partida, em ordem', juntar(linhas));
}

function linhaDeBota({ id, motivo, nome, recomendada, se, uso }) {
  const porque = motivo ? `recomendada: ${escapar(motivo)}` : 'recomendada: a mais usada';
  return juntar(
    `<div class="linha">${imagemDoItem(id)}<span><b>${escapar(nome)}</b>`,
    recomendada && `<small class="${motivo ? 'bom' : ''}">${porque}</small>`,
    `<small>${se ? `Faça esta se ${escapar(se)}. ` : ''}<span class="num">${porcentagem(uso)} usam.</span></small></span></div>`,
  );
}

function itensQueAjudam({ situacionais }) {
  const comMotivo = situacionais.filter(item => item.motivos.length).slice(0, AJUDAM_TAMBEM);
  if (!comMotivo.length) return '';
  const linhas = comMotivo.map(item =>
    linhaDeItem(item, escapar(comMaiuscula(item.motivos.join('; '))), true),
  );
  return caixa('Também ajudam contra esta comp', juntar(linhas));
}

// Suporte começa pelo item de suporte; os outros, pelos itens iniciais.
function itensDoComeco({ iniciais, itensSup }) {
  const linhas = [...itensSup, ...iniciais];
  if (!linhas.length) return '';
  const titulo = itensSup.length ? 'Item de suporte mais usado' : 'Itens iniciais mais usados';
  return caixa(titulo, juntar(linhas.map(linha => `<div class="itens">${listaDeItens(linha)}</div>`)));
}

function buildsMaisUsadas({ botas, itens }) {
  const linhas = itens.map(
    build =>
      `<div class="itens">${listaDeItens(build)}<span class="fraco num">${milhar(build.play)} jogos</span></div>`,
  );
  const deBotas = `<div class="itens">${juntar(botas.map(listaDeItens))}</div>`;
  const corpo = `<div style="margin-top:10px">${juntar(linhas, deBotas)}</div>`;
  return recolhido('builds', 'Builds mais usadas no geral', corpo, 'caixa');
}

export function abaItens(plano) {
  const { botasOpcoes } = plano;
  const build = buildDaPartida(plano);
  const botas = botasOpcoes.length > 0 && caixa('Botas pela situação', juntar(botasOpcoes.map(linhaDeBota)));
  const semAmostra = '<p class="fraco">Sem amostra suficiente de itens para este campeão.</p>';
  return juntar(
    build || botas ? `<div class="par">${juntar(build, botas)}</div>` : caixa('Itens', semAmostra),
    itensQueAjudam(plano),
    itensDoComeco(plano),
    buildsMaisUsadas(plano),
  );
}
