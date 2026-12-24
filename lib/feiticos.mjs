// Feitiços: o par mais usado do campeão e as trocas que a comp inimiga pede.
import { AMEACAS } from './ameacas.mjs';
import { pedeResposta } from './alertas.mjs';
import { somar } from './estatistica.mjs';
import { ehCarry } from './rotas.mjs';
import { FEITICO } from './teclas.mjs';
import { listarNomes } from './texto.mjs';

const USO_PARA_OFERECER = 0.04;
const USO_PARA_RECOMENDAR = 0.25;
const TOTAL_DE_TROCAS = 2;

const perigoDe = campeao => AMEACAS[campeao.chave][0];

// O que a comp inimiga pede: { id do feitiço, alvos: contra quantos ele vale, txt }.
function feiticosPedidos(comp) {
  const { rota } = comp;
  if (rota === 'jungle') return [];
  const pedidos = [];
  const pedir = (id, alvos, txt) => pedidos.push({ id, alvos: alvos.length, txt });

  const paraExaustao = comp.inimigos
    .filter(campeao => pedeResposta(campeao, 'ex'))
    .sort((a, b) => perigoDe(b) - perigoDe(a))
    .slice(0, 3);
  if (paraExaustao.length && (rota === 'support' || paraExaustao.length >= 2)) {
    pedir(FEITICO.exaustao, paraExaustao, `guarde para ${listarNomes(paraExaustao)}`);
  }
  if (ehCarry(rota) && comp.limpaveis.length >= 2) {
    const nomes = listarNomes(comp.limpaveis);
    pedir(FEITICO.limpar, comp.limpaveis, `tira o controle de ${nomes}; não tira arremesso nem supressão`);
  }
  const assassinos = comp.inimigos.filter(campeao => campeao.tags.includes('Assassin'));
  if (ehCarry(rota) && assassinos.length) {
    pedir(FEITICO.barreira, assassinos, `segura a explosão de ${listarNomes(assassinos)}`);
  }
  if (rota !== 'adc' && comp.curas.length) {
    pedir(FEITICO.incendiar, comp.curas, `reduz a cura de ${listarNomes(comp.curas)}`);
  }
  // Suporte fica de fora: quase nunca é ele quem persegue ou foge a luta inteira.
  if (rota !== 'support' && comp.poucaMobilidade) {
    const lentos = comp.inimigos.filter(campeao => campeao.mobilidade < 2);
    pedir(
      FEITICO.fantasma,
      lentos,
      'eles têm pouca mobilidade: você persegue ou mantém distância a luta inteira',
    );
  }
  return pedidos;
}

// pares: [{ ids, play }], do mais usado ao menos. Só entram trocas que jogadores do campeão usam de fato.
export function feiticosDaPartida(pares, comp) {
  const [maisUsado] = pares;
  if (!maisUsado) return null;
  const jogos = somar(pares, par => par.play);
  const usoDoPar = maisUsado.play / jogos;
  const trocavel = maisUsado.ids.find(id => id !== FEITICO.flash && id !== FEITICO.golpear) ?? null;
  const fixo = maisUsado.ids.find(id => id !== trocavel);
  const usoDe = id => {
    // Fantasma muitas vezes entra no lugar do Flash: aqui só conta quem troca o outro feitiço, como a dica sugere.
    const vale = par => par.ids.includes(id) && (id !== FEITICO.fantasma || par.ids.includes(fixo));
    return somar(pares.filter(vale), par => par.play) / jogos;
  };

  const pedidos = feiticosPedidos(comp);
  const notas = pedidos.filter(pedido => maisUsado.ids.includes(pedido.id));
  const trocas = pedidos
    .filter(pedido => trocavel !== null && !maisUsado.ids.includes(pedido.id))
    .map(({ id, alvos, txt }) => {
      const uso = usoDe(id);
      const alta = uso >= USO_PARA_RECOMENDAR || (alvos >= 3 && uso >= 0.08);
      return { de: trocavel, para: id, uso, txt, alta };
    })
    .filter(troca => troca.uso >= USO_PARA_OFERECER)
    .sort((a, b) => b.alta - a.alta || b.uso - a.uso)
    .slice(0, TOTAL_DE_TROCAS);

  return {
    ids: maisUsado.ids,
    uso: usoDoPar,
    notas,
    trocas,
    opcoes: montarOpcoes(maisUsado.ids, usoDoPar, notas, trocas, comp),
  };
}

// Pares inteiros para escolher na tela, o recomendado na frente. Na selva, nenhum fica sem Golpear.
function montarOpcoes(idsMaisUsados, usoDoPar, notas, trocas, { rota }) {
  const padrao = {
    ids: idsMaisUsados,
    uso: usoDoPar,
    para: null,
    txt: notas.map(nota => nota.txt).join('; ') || null,
    alta: false,
  };
  const comTroca = trocas.map(({ de, para, uso, txt, alta }) => ({
    ids: idsMaisUsados.map(id => (id === de ? para : id)),
    uso,
    para,
    txt,
    alta,
  }));
  const opcoes = [padrao, ...comTroca].filter(
    ({ ids }) => rota !== 'jungle' || ids.includes(FEITICO.golpear),
  );
  // Só vira a recomendada se ao menos um quarto de quem joga com o campeão leva;
  // abaixo disso fica como opção, com o motivo.
  const melhor = opcoes.find(opcao => opcao.alta && opcao.uso >= USO_PARA_RECOMENDAR) ?? opcoes[0];
  return opcoes
    .map(opcao => ({
      ids: opcao.ids,
      uso: opcao.uso,
      para: opcao.para,
      txt: opcao.txt,
      recomendada: opcao === melhor,
    }))
    .sort((a, b) => b.recomendada - a.recomendada);
}
