// Itens da partida: uso real no campeão somado ao que a comp inimiga pede.
import { encolher, somar } from './estatistica.mjs';
import { necessidades, necessidadesAtendidas, pesoTotal, temCortaCura } from './necessidades.mjs';

// Grupos em que o jogo só deixa ter um item (regra "limitado a 1"). Fonte: mItemGroups dos dados do jogo, patch 16.24.
const LIMITADOS_A_UM = [
  [3033, 3036, 6694, 3071, 3302],
  [3135, 3137, 8010, 3302],
  [3074, 3748, 6698, 6631],
  [3003, 3004, 3119, 2526],
  [3156, 3053, 6673, 2525, 3003],
  [3078, 3508, 3100, 6662, 2510],
  [3068, 6664],
  [3102, 3814],
];
export const naoCabemJuntos = (idA, idB) =>
  idA !== idB && LIMITADOS_A_UM.some(grupo => grupo.includes(idA) && grupo.includes(idB));

// Item que só vale para quem já está ganhando não entra em recomendação.
const SO_GANHANDO = [3041];
const USO_MINIMO = 0.015;
const COMPRAS_MINIMAS = 40;
const PESO_DO_GERAL = 300; // compras gerais misturadas às do confronto, para amostra pequena não mandar sozinha
const JOGOS_PARA_COMPARAR = 500;
const JOGOS_PARA_PRIMEIRO_ITEM = 300;
const TRINCAS_MINIMAS = 100;
const MOTIVOS_POR_ITEM = 2;
const PESO_QUE_ANTECIPA = 0.9;

// Itens além das botas. Atirador faz seis: a missão da rota de baixo dá um espaço só para as botas (patch 26.1).
const ITENS_POR_ROTA = { support: 4, adc: 6 };
const quantosItens = rota => ITENS_POR_ROTA[rota] ?? 5;

const podeRecomendar = item => item.play >= COMPRAS_MINIMAS && !SO_GANHANDO.includes(item.id);

// Quanto cada item aparece do 2º item em diante. Cada altura do jogo pesa igual:
// assim o item de fim de jogo não some atrás dos primeiros.
function medirPresenca(compras, rota) {
  const itens = new Map();
  let alturas = 0;
  let jogos = 0;
  for (let vez = 2; vez <= quantosItens(rota); vez++) {
    const daVez = compras.filter(compra => compra.vez === vez);
    const jogosDaVez = somar(daVez, compra => compra.play);
    jogos += jogosDaVez;
    if (jogosDaVez < 100 && vez > 2) continue;
    alturas++;
    for (const { id, nome, play } of daVez) {
      const item = itens.get(id) ?? { id, nome, play: 0, uso: 0, vez: 0 };
      item.play += play;
      item.uso += play / jogosDaVez;
      item.vez += (vez * play) / jogosDaVez;
      itens.set(id, item);
    }
  }
  for (const item of itens.values()) {
    item.vez /= item.uso;
    item.uso /= alturas;
  }
  return { itens, jogos };
}

// Compram bem mais contra este rival do que contra os outros: é o dado dizendo que o item responde a ele.
export function maisContraRival(gerais, doConfronto, comp) {
  const contraEle = medirPresenca(doConfronto ?? [], comp.rota);
  const noGeral = medirPresenca(gerais, comp.rota);
  const semCasas = valor => Math.round(valor * 100) + '%';
  const temAmostra = contraEle.jogos >= JOGOS_PARA_COMPARAR && noGeral.jogos >= JOGOS_PARA_COMPARAR;
  return id => {
    if (!comp.rival || !temAmostra) return null;
    const uso = contraEle.itens.get(id)?.uso ?? 0;
    const usoGeral = noGeral.itens.get(id)?.uso ?? 0;
    const variancia = Math.max(usoGeral * (1 - usoGeral), 0.01);
    const erro = Math.sqrt(variancia * (1 / contraEle.jogos + 1 / noGeral.jogos));
    const bemMais = uso >= 1.3 * usoGeral && uso - usoGeral >= Math.max(0.03, 4 * erro);
    if (!bemMais) return null;
    return `mais comprado contra ${comp.rival.nome}: ${semCasas(uso)} contra ${semCasas(usoGeral)} no geral`;
  };
}

function somarCompras(compras) {
  const porItem = new Map();
  for (const { id, nome, play, win } of compras) {
    const soma = porItem.get(id) ?? { id, nome, play: 0, win: 0 };
    soma.play += play;
    soma.win += win;
    porItem.set(id, soma);
  }
  return [...porItem.values()];
}
const comprasNaVez = (compras, vez) => somarCompras(compras.filter(compra => compra.vez === vez));
const totalDeJogos = itens => somar(itens, item => item.play);

// Primeiro item: o mais comprado, de preferência contra este rival.
function escolherPrimeiro(doConfronto, todas) {
  const contraEle = comprasNaVez(doConfronto, 1);
  const candidatos = totalDeJogos(contraEle) >= JOGOS_PARA_PRIMEIRO_ITEM ? contraEle : comprasNaVez(todas, 1);
  const [primeiro] = candidatos.sort((a, b) => b.play - a.play);
  return primeiro && { ...primeiro, uso: primeiro.play / totalDeJogos(candidatos) };
}

// Taxa de vitória só se compara entre itens fechados na mesma vez: quem chega ao 3º item já costuma estar ganhando.
function medirGanhoDeVitoria(compras) {
  const ganhos = new Map();
  for (const vez of [2, 3]) {
    const itens = comprasNaVez(compras, vez);
    const jogos = totalDeJogos(itens);
    const taxaMedia = jogos ? somar(itens, item => item.win) / jogos : 0.5;
    for (const { id, win, play } of itens) {
      const ganho = encolher(win, play, taxaMedia, 500) - taxaMedia;
      ganhos.set(id, (ganhos.get(id) ?? 0) + ganho / 2);
    }
  }
  return ganhos;
}

// Penaliza o item que quase nunca aparece na mesma build do primeiro.
function criarAfinidade(trincas, idPrimeiro) {
  const jogosCom = (...ids) => {
    const comTodos = trincas.filter(trinca => ids.every(id => trinca.ids.includes(id)));
    return somar(comTodos, trinca => trinca.play);
  };
  const usoDoPrimeiro = jogosCom(idPrimeiro) / (jogosCom() || 1);
  return id => {
    const jogos = jogosCom(id);
    if (jogos < TRINCAS_MINIMAS || !usoDoPrimeiro) return 0;
    const juntos = jogosCom(id, idPrimeiro) / jogos / usoDoPrimeiro;
    return Math.log(Math.min(1, Math.max(0.05, juntos)));
  };
}

function listarCandidatos(doConfronto, todas, primeiro, comp, trincas) {
  const geral = medirPresenca(todas, comp.rota);
  const contraEle = medirPresenca(doConfronto, comp.rota);
  const ganhos = medirGanhoDeVitoria(todas);
  const afinidade = criarAfinidade(trincas, primeiro.id);
  return [...geral.itens.values()]
    .filter(item => item.id !== primeiro.id && podeRecomendar(item) && !naoCabemJuntos(item.id, primeiro.id))
    .map(item => {
      const usoContraEle = contraEle.itens.get(item.id)?.uso ?? 0;
      const uso =
        (usoContraEle * contraEle.jogos + PESO_DO_GERAL * item.uso) / (contraEle.jogos + PESO_DO_GERAL);
      return { ...item, uso, base: Math.log(uso) + afinidade(item.id) + 5 * (ganhos.get(item.id) ?? 0) };
    })
    .filter(item => item.uso >= USO_MINIMO);
}

// Entre dois que não cabem juntos, fica o que responde à comp; havendo cura deles, fica o corta-cura.
function escolherEntreExcludentes(candidatos, novidadesDe) {
  const [favorito] = candidatos;
  const cortaCura = item => temCortaCura(novidadesDe(item));
  const respondeAComp = item => novidadesDe(item).length > 0;
  const rivais = candidatos.filter(item => naoCabemJuntos(item.id, favorito.id));
  if (cortaCura(favorito)) return favorito;
  const rivalCortaCura = rivais.find(cortaCura);
  if (rivalCortaCura) return rivalCortaCura;
  if (respondeAComp(favorito)) return favorito;
  return rivais.find(respondeAComp) ?? favorito;
}

// gerais e doConfronto: compras [{ vez, id, nome, play, win }].
// trincas: conjuntos de três itens que jogadores fecham juntos; separam a build de dano físico da build de magia do mesmo campeão.
export function itensDaPartida(gerais, doConfronto, comp, catalogo, trincas = []) {
  const contraEle = doConfronto ?? [];
  const todas = [...contraEle, ...gerais];
  const primeiro = escolherPrimeiro(contraEle, todas);
  if (!primeiro) return [];

  const faltas = necessidades(comp);
  const atendidasPor = id => necessidadesAtendidas(id, faltas, catalogo);
  const motivoDoRival = maisContraRival(gerais, contraEle, comp);
  const explicar = (id, atendidas) =>
    [motivoDoRival(id), ...atendidas.map(necessidade => necessidade.txt(id))]
      .filter(Boolean)
      .slice(0, MOTIVOS_POR_ITEM);

  const jaAtendidas = new Set(atendidasPor(primeiro.id).map(necessidade => necessidade.tipo));
  const novidadesDe = item => atendidasPor(item.id).filter(necessidade => !jaAtendidas.has(necessidade.tipo));
  const notaDe = item => item.base + pesoTotal(novidadesDe(item));

  const seguintes = [];
  let candidatos = listarCandidatos(contraEle, todas, primeiro, comp, trincas);
  while (seguintes.length < quantosItens(comp.rota) - 1 && candidatos.length) {
    candidatos.sort((a, b) => notaDe(b) - notaDe(a));
    const escolhido = escolherEntreExcludentes(candidatos, novidadesDe);
    const novidades = novidadesDe(escolhido);
    candidatos = candidatos.filter(item => item !== escolhido && !naoCabemJuntos(item.id, escolhido.id));
    novidades.forEach(necessidade => jaAtendidas.add(necessidade.tipo));

    const { id, nome, uso, play, vez } = escolhido;
    // Sem nada novo, ainda vale dizer a que ele responde; menos corta-cura, que um só basta.
    const paraExplicar = novidades.length
      ? novidades
      : atendidasPor(id).filter(necessidade => necessidade.tipo !== 'cortacura');
    const altura = vez - (novidades[0]?.peso >= PESO_QUE_ANTECIPA ? 0.5 : 0);
    seguintes.push({ altura, item: { id, nome, uso, play, motivos: explicar(id, paraExplicar) } });
  }

  const { id, nome, uso, play } = primeiro;
  return [
    { id, nome, uso, play, motivos: explicar(id, atendidasPor(id)), primeiro: true },
    ...seguintes.sort((a, b) => a.altura - b.altura).map(({ item }) => item),
  ];
}

// O que jogadores do campeão compram do 2º item em diante, do mais usado ao menos; mesmo alcance e piso de itensDaPartida.
// O que só aparece contra este rival também entra, com piso maior: a amostra é menor.
export function itensUsados(gerais, rota, doConfronto = []) {
  const contraEle = medirPresenca(doConfronto, rota).itens;
  const todos = medirPresenca([...doConfronto, ...gerais], rota).itens;
  const usadoContraEle = ({ id }) =>
    contraEle.get(id)?.play >= COMPRAS_MINIMAS && contraEle.get(id).uso >= 0.03;
  return [...todos.values()]
    .filter(item => podeRecomendar(item) && (item.uso >= USO_MINIMO || usadoContraEle(item)))
    .sort((a, b) => b.uso - a.uso);
}
