// A seleção de campeões: quem está em cada rota agora e o que recomendar antes de escolher.
import { alertas } from './alertas.mjs';
import { acervo, dadosDaRota, rotaPrincipal } from './atualizacao.mjs';
import { deduzirPosicoes, lerComp } from './composicao.mjs';
import { gravar, ler } from './dados.mjs';
import { SELECAO } from './fases.mjs';
import { lerEstado, lerPerfil } from './lcu.mjs';
import { bansDoTrio, recomendarPicks } from './picks.mjs';
import { anotarTeclaDoFlash, lerTeclaDoFlash } from './preferencias.mjs';
import { POSICOES } from './rotas.mjs';
import { teclaDoFlash } from './teclas.mjs';

const VALIDADE_DO_PERFIL_MS = 10 * 60_000;
const ROTA_OCUPADA = -1; // aliado com rota definida, mas ainda sem campeão

let perfil = null;
let perfilLidoEm = 0;

// Maestria e campeões da pessoa; com o cliente fechado, vale o último perfil lido.
export async function buscarPerfil() {
  if (Date.now() - perfilLidoEm <= VALIDADE_DO_PERFIL_MS) return perfil;
  try {
    perfil = await lerPerfil();
    perfilLidoEm = Date.now();
    await gravar('perfil', perfil);
  } catch {
    perfil ??= await ler('perfil');
  }
  return perfil;
}

// Só rotas conhecidas com campeões que existem.
export const limparTime = time =>
  Object.fromEntries(
    POSICOES.map(rota => [rota, Number(time?.[rota]) || 0]).filter(([, id]) => acervo.base.champs[id]),
  );
export const limparBans = bans => (Array.isArray(bans) ? bans : []).map(Number);

function deduzirAliados(aliados) {
  const { posicoes } = acervo.meta;
  const fixos = Object.fromEntries(
    aliados.filter(aliado => aliado.pos).map(aliado => [aliado.pos, aliado.id || ROTA_OCUPADA]),
  );
  const semRota = aliados.filter(aliado => !aliado.pos && aliado.id).map(aliado => aliado.id);
  const time = Object.entries(deduzirPosicoes(semRota, posicoes, fixos));
  return Object.fromEntries(time.filter(([, id]) => id !== ROTA_OCUPADA));
}

// Vale a rota do cliente, a menos que a pessoa tenha trocado na tela.
export async function lerSelecao({ rotaDaTela, rotaForcada }) {
  const situacao = await lerEstado();
  if (situacao.fase !== SELECAO || !acervo.meta) return situacao;
  const { aliados, inimigos, ...resto } = situacao;
  const eu = aliados.find(aliado => aliado.eu);
  const rotaDoCliente = eu?.pos ?? null;
  const rotaEscolhida = rotaForcada && POSICOES.includes(rotaDaTela) ? rotaDaTela : null;
  const rota = rotaEscolhida ?? rotaDoCliente ?? (await rotaPrincipal());
  if (eu && rota !== eu.pos) {
    // Quem estava na rota que escolhi fica com a minha.
    const ocupante = aliados.find(aliado => aliado !== eu && aliado.pos === rota);
    if (ocupante) ocupante.pos = eu.pos;
    eu.pos = rota;
  }
  await anotarTeclaDoFlash(teclaDoFlash(situacao.feiticos)).catch(() => {});

  return {
    ...resto,
    teclaFlash: await lerTeclaDoFlash(),
    rota,
    doCliente: rotaDoCliente,
    travado: !!eu?.travado,
    aliados: deduzirAliados(aliados),
    inimigos: deduzirPosicoes(
      inimigos.map(inimigo => inimigo.id),
      acervo.meta.posicoes,
    ),
  };
}

export const nomesDoPatch = () => ({
  nomeItem: id => acervo.base.nomes[id],
  nomeFeitico: id => acervo.base.feiticos[id].nome,
});

// Picks, bans e alertas para a comp da tela.
export async function analisar(pedido) {
  const dados = dadosDaRota(pedido.rota);
  const aliados = limparTime(pedido.aliados);
  const inimigos = limparTime(pedido.inimigos);
  const bans = limparBans(pedido.bans);
  const meuPerfil = await buscarPerfil();
  const comp = lerComp(aliados, inimigos, dados.champs, dados.rota);
  const indisponiveis = new Set([...bans, ...Object.values(inimigos), ...Object.values(aliados)]);
  const opcoes = { soMeus: !!pedido.soMeus, maestria: !!pedido.maestria };
  return {
    rota: dados.rota,
    // Antes de escolher, os alertas valem para qualquer campeão da rota.
    alertas: alertas(comp, { eu: null, ...nomesDoPatch() }),
    picks: recomendarPicks(dados, { aliados, inimigos, bans }, meuPerfil, opcoes),
    temPerfil: !!meuPerfil,
    bansTrio: Array.isArray(pedido.trio) ? bansDoTrio(dados, pedido.trio.map(Number), indisponiveis) : [],
  };
}
