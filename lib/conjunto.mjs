// Conjunto de itens na loja do jogo. O cliente só aceita a lista inteira de volta, então aqui a prioridade é nunca perder os do jogador:
// lê na hora, guarda uma cópia, troca só o nosso, confere e desfaz se algo mudou.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { criarFila } from './arquivos.mjs';
import { EM_JOGO } from './fases.mjs';
import { lerFase, pedir, PREFIXO } from './lcu.mjs';
import { comMaiuscula } from './texto.mjs';

const PASTA_DAS_COPIAS = path.join(import.meta.dirname, '..', 'dados', 'conjuntos');
const COPIAS_GUARDADAS = 5;
const SUMMONERS_RIFT = 11;
const TAMANHO_DO_TITULO = 60;
const MOTIVOS_FORA_DA_BUILD = 3;
export const MARCA = '600f7a44-1501-4c0a-8d1c-'; // começo do uid dos conjuntos criados aqui

const ehObjeto = valor => !!valor && typeof valor === 'object' && !Array.isArray(valor);

// Só é nosso com as duas marcas: um conjunto do jogador chamado "Dicas: ..." não entra.
export const ehNosso = conjunto =>
  ehObjeto(conjunto) &&
  typeof conjunto.uid === 'string' &&
  conjunto.uid.startsWith(MARCA) &&
  typeof conjunto.title === 'string' &&
  conjunto.title.startsWith(PREFIXO);

// ---------- Montagem

function encurtar(texto) {
  const titulo = comMaiuscula(texto);
  if (titulo.length <= TAMANHO_DO_TITULO) return titulo;
  return titulo.slice(0, TAMANHO_DO_TITULO - 1).replace(/[\s,]+\S*$/, '') + '…';
}

function contarRepetidos(ids) {
  const quantidades = new Map();
  for (const id of ids) quantidades.set(id, (quantidades.get(id) ?? 0) + 1);
  return [...quantidades];
}

// Itens com o mesmo motivo principal ficam na mesma seção: [[motivo, ids]].
function agruparPorMotivo(itens) {
  const grupos = new Map();
  for (const { id, motivos } of itens) {
    if (!motivos?.length) continue;
    const [motivo] = motivos;
    grupos.set(motivo, [...(grupos.get(motivo) ?? []), id]);
  }
  return [...grupos];
}

const somenteItens = (ids, existe) => ids.filter(id => id && existe(id));
// Duas poções viram uma, com quantidade 2.
const comQuantidade = ids => contarRepetidos(ids).map(([id, count]) => ({ id: String(id), count }));
// Na ordem de compra a repetição fica: a mesma peça pode entrar em dois itens.
const pecaPorPeca = ids => ids.map(id => ({ id: String(id), count: 1 }));

function comecoDaPartida({ itensSup, iniciais }) {
  if (itensSup.length) {
    return { titulo: 'Melhoria do item de suporte', ids: new Set(itensSup.flatMap(linha => linha.ids)) };
  }
  return { titulo: 'Começo', ids: iniciais[0]?.ids ?? [] };
}

function secoesDeBotas({ botasOpcoes, cenarios }) {
  const vemDeCenario = id => cenarios.some(cenario => cenario.compra === id);
  return botasOpcoes
    .filter(({ id, motivo, recomendada }) => (recomendada ? motivo : !vemDeCenario(id)))
    .map(({ curto, id, motivo, recomendada }) => ({
      titulo: recomendada ? `Bota recomendada: ${motivo}` : `Outra bota: ${curto ?? 'também usada'}`,
      ids: [id],
    }));
}

// Itens fora da build: primeiro os que respondem à comp, depois os dos cenários e por fim o resto.
function secoesDeTrocas({ cenarios, situacionais = [] }) {
  const comMotivo = agruparPorMotivo(situacionais).slice(0, MOTIVOS_FORA_DA_BUILD);
  const jaCitados = new Set(comMotivo.flatMap(([, ids]) => ids));
  const novos = ids => ids.filter(id => id && !jaCitados.has(id));
  return {
    porMotivo: comMotivo.map(([motivo, ids]) => ({ titulo: `Também ajuda: ${motivo}`, ids })),
    porCenario: cenarios.map(({ se, compra }) => ({ titulo: `Se ${se}`, ids: novos([compra]) })),
    resto: { titulo: 'Opções para trocar', ids: novos(situacionais.map(item => item.id)) },
  };
}

// Plano calculado pelo servidor -> seções da loja, cada uma com o porquê no título.
// existe(id): o item existe no mapa neste patch; receitas: item -> componentes diretos.
export function montar(plano, campeao, existe, { rival = null, receitas = {} } = {}) {
  const { botasOpcoes, partida } = plano;
  const [primeiro, segundo, ...ultimos] = partida.map(item => item.id);
  const botaRecomendada = botasOpcoes.find(bota => bota.recomendada)?.id;
  const nucleo = [primeiro, botaRecomendada, segundo].filter(Boolean);
  const comPecas = nucleo.flatMap(id => [...(receitas[id] ?? []), id]);
  const contraQuem = rival ? `contra ${rival.nome}` : 'para esta comp';
  const trocas = secoesDeTrocas(plano);

  const secaoDeItens = ({ titulo, ids }) => ({
    titulo,
    items: comQuantidade(somenteItens([...ids], existe)),
  });
  const secoes = [
    secaoDeItens(comecoDaPartida(plano)),
    { titulo: 'Ordem de compra, peça por peça', items: pecaPorPeca(somenteItens(comPecas, existe)) },
    ...[
      { titulo: `Build completa ${contraQuem}`, ids: new Set([...nucleo, ...ultimos]) },
      ...agruparPorMotivo(partida).map(([motivo, ids]) => ({ titulo: `Contra esta comp: ${motivo}`, ids })),
      ...trocas.porMotivo,
      ...secoesDeBotas(plano),
      ...trocas.porCenario,
      trocas.resto,
    ].map(secaoDeItens),
  ].filter(secao => secao.items.length);

  if (!secoes.length) throw new Error('Sem amostra suficiente de itens para criar o conjunto.');
  return {
    title: PREFIXO + campeao.nome + (rival ? ` contra ${rival.nome}` : ''),
    associatedChampions: [campeao.id],
    associatedMaps: [SUMMONERS_RIFT],
    blocks: secoes.map(({ titulo, items }) => ({
      type: encurtar(titulo),
      hideIfSummonerSpell: '',
      showIfSummonerSpell: '',
      items,
    })),
  };
}

// ---------- Gravação no cliente

// Cópia da resposta original em dados/conjuntos; ficam as cinco últimas.
export async function guardarCopia(original, pasta = PASTA_DAS_COPIAS) {
  await fs.mkdir(pasta, { recursive: true });
  const momento = new Date().toISOString().replace(/[:.]/g, '-');
  const nome = `conjuntos-${momento}-${randomBytes(2).toString('hex')}.json`;
  await fs.writeFile(path.join(pasta, nome), JSON.stringify(original, null, 1));
  const copias = (await fs.readdir(pasta)).filter(arquivo => /^conjuntos-.*\.json$/.test(arquivo)).sort();
  for (const antiga of copias.slice(0, -COPIAS_GUARDADAS)) {
    await fs.rm(path.join(pasta, antiga), { force: true });
  }
  return nome;
}

// Número grande demais para o JavaScript voltaria diferente do que veio.
function voltaIgual(valor) {
  if (typeof valor === 'number') return !Number.isInteger(valor) || Number.isSafeInteger(valor);
  if (valor && typeof valor === 'object') return Object.values(valor).every(voltaIgual);
  return true;
}
function extrairConjuntos(resposta) {
  const conhecida =
    ehObjeto(resposta) &&
    Array.isArray(resposta.itemSets) &&
    resposta.itemSets.every(ehObjeto) &&
    voltaIgual(resposta);
  return conhecida ? resposta.itemSets : null;
}

function criarUid(conjuntos) {
  const uid = MARCA + randomBytes(6).toString('hex');
  return conjuntos.some(conjunto => conjunto.uid === uid) ? criarUid(conjuntos) : uid;
}

const CONJUNTO_VAZIO = {
  map: 'any',
  mode: 'any',
  type: 'custom',
  startedFrom: 'blank',
  sortrank: 0,
  preferredItemSlots: [],
};
const FORMATO_ESTRANHO = 'O cliente respondeu num formato que não conheço. Não gravei nada.';

async function lerIdDoJogador(requisitar) {
  const id = (await requisitar('/lol-summoner/v1/current-summoner'))?.summonerId;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(FORMATO_ESTRANHO);
  return id;
}

// Leitura e escrita da lista de conjuntos. O id do jogador nunca aparece nas mensagens de erro.
function abrirLista(requisitar, idDoJogador) {
  const rota = `/lol-item-sets/v1/item-sets/${idDoJogador}/sets`;
  const semId = erro => String(erro.message).replaceAll(String(idDoJogador), '…');
  return {
    ler: () =>
      requisitar(rota).catch(erro => {
        throw new Error(`Não consegui ler seus conjuntos (${semId(erro)}). Não gravei nada.`);
      }),
    reler: async () => extrairConjuntos(await requisitar(rota).catch(() => null)),
    // Devolve o motivo da falha, ou null quando o cliente aceitou.
    escrever: valor => requisitar(rota, 'PUT', valor).then(() => null, semId),
  };
}

function trocarONosso(antes, conjunto) {
  const posicao = antes.findIndex(ehNosso);
  const anterior = antes[posicao];
  const uid = anterior?.uid ?? criarUid(antes);
  const novo = { ...CONJUNTO_VAZIO, ...anterior, ...conjunto, uid };
  return {
    uid,
    acao: anterior ? 'atualizado' : 'criado',
    depois: anterior ? antes.with(posicao, novo) : [...antes, novo],
  };
}

// Algo saiu diferente do pedido: volta ao que era, confere de novo e conta o que aconteceu.
async function desfazer(lista, { original, antes, agora, falha, copia }) {
  const comoEstava = conjuntos => !!conjuntos && isDeepStrictEqual(conjuntos, antes);
  let voltou = comoEstava(agora);
  if (!voltou) {
    await lista.escrever(original);
    voltou = comoEstava(await lista.reler());
  }
  const detalhe = falha ? ` (${falha})` : '';
  return voltou
    ? new Error(`O cliente não aceitou o conjunto${detalhe}. Seus conjuntos continuam como estavam.`)
    : new Error(
        `Não consegui confirmar seus conjuntos${detalhe}. Confira no cliente; a cópia de antes está em dados/conjuntos/${copia}.`,
      );
}

async function gravarAgora(conjunto, requisitar, guardar) {
  if (EM_JOGO.includes(await lerFase(requisitar))) {
    throw new Error('A partida já começou. Crie o conjunto antes da próxima.');
  }
  const lista = abrirLista(requisitar, await lerIdDoJogador(requisitar));
  const original = await lista.ler();
  const antes = extrairConjuntos(original);
  if (!antes) throw new Error(FORMATO_ESTRANHO);
  const { uid, acao, depois } = trocarONosso(antes, conjunto);
  const copia = await guardar(original).catch(() => {
    throw new Error('Não consegui guardar uma cópia dos seus conjuntos. Não gravei nada.');
  });

  const falha = await lista.escrever({ ...original, itemSets: depois });
  const agora = await lista.reler();
  const doJogador = conjuntos => conjuntos.filter(outro => outro.uid !== uid);
  const gravou = agora?.some(outro => outro.uid === uid && outro.title === conjunto.title);
  if (!falha && gravou && isDeepStrictEqual(doJogador(agora), doJogador(antes))) {
    return { acao, titulo: conjunto.title };
  }
  throw await desfazer(lista, { original, antes, agora, falha, copia });
}

const enfileirar = criarFila();
export const gravar = (conjunto, requisitar = pedir, guardar = guardarCopia) =>
  enfileirar(() => gravarAgora(conjunto, requisitar, guardar));
