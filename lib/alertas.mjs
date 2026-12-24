// Pontos de alerta: o que cada inimigo vai fazer e o que ganha valor contra ele nesta rota.
import { AMEACAS } from './ameacas.mjs';
import { ITEM } from './conselhos.mjs';
import { ehCarry } from './rotas.mjs';
import { FEITICO } from './teclas.mjs';

const RESPOSTAS_POR_ALERTA = 2;

// resposta: uma das siglas explicadas em ameacas.mjs ("ex", "lim", "bar", "qss", "zho" ou "mik").
export const pedeResposta = (campeao, resposta) =>
  !!AMEACAS[campeao.chave]?.[2].split(' ').includes(resposta);

// Quem o inimigo costuma procurar, do ponto de vista de quem está na rota.
function alvosDaRota(rota) {
  if (rota === 'support') return { onde: 'no seu carry', quem: 'seu carry' };
  if (ehCarry(rota)) return { onde: 'em você', quem: 'você' };
  return { onde: 'nos seus carries', quem: 'seus carries' };
}
export const preencherAlvo = (texto, { onde, quem }) => texto.replace('{a}', onde).replace('{o}', quem);

// eu: o meu campeão. Sem ele (ainda não escolhi), o que depende dele vem com a condição.
export function alertas(comp, { eu, nomeItem, nomeFeitico }) {
  const { rota } = comp;
  const souSuporte = rota === 'support';
  const souMago = !eu || eu.dano === 'kMagic';
  const alvos = alvosDaRota(rota);

  const listarRespostas = campeao => {
    const respostas = [];
    const pede = resposta => pedeResposta(campeao, resposta);
    const feitico = (id, texto) => respostas.push({ feitico: id, txt: texto(nomeFeitico(id)) });
    const item = (id, texto) => respostas.push({ item: id, txt: texto(nomeItem(id)) });
    if (pede('ex')) {
      feitico(FEITICO.exaustao, nome => (souSuporte ? `${nome} ganha valor` : `peça ${nome} ao suporte`));
    }
    if (ehCarry(rota) && pede('lim')) feitico(FEITICO.limpar, nome => `${nome} ganha valor`);
    if (ehCarry(rota) && pede('bar')) feitico(FEITICO.barreira, nome => `${nome} ganha valor`);
    if (souSuporte && pede('mik')) item(ITEM.bencaoDeMikael, nome => `${nome} limpa seu carry`);
    if (!souSuporte && pede('qss')) item(ITEM.bandanaDeMercurio, nome => `só ${nome} tira a supressão`);
    if (souMago && !souSuporte && pede('zho')) {
      item(ITEM.ampulhetaDeZhonya, nome => `${nome} ganha valor${eu ? '' : ' se você for de mago'}`);
    }
    return respostas;
  };

  return comp.inimigos
    .filter(campeao => AMEACAS[campeao.chave])
    .map(campeao => {
      const [perigo, oQueFaz, , conselho] = AMEACAS[campeao.chave];
      const respostas = listarRespostas(campeao);
      return {
        champ: campeao.id,
        peso: perigo + (campeao === comp.rival ? 0.5 : 0) + (respostas.length ? 0.3 : 0),
        nome: campeao.nome,
        faz: preencherAlvo(oQueFaz, alvos),
        respostas: respostas.slice(0, RESPOSTAS_POR_ALERTA),
        plano: conselho ?? null,
      };
    })
    .sort((a, b) => b.peso - a.peso);
}
