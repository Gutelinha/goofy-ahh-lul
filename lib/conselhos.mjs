// O que cada item responde no time inimigo. É a marcação da própria Riot, a mesma que alimenta os conselhos da loja do jogo:
// ItemData.mItemAdviceAttributes e Shop_Advice_CounteredAttribute_* em raw.communitydragon.org/latest/game/items.cdtb.bin.json.
// Lida em 23/12/2026 (patch 16.24). Ficaram de fora os itens que saíram do jogo e as marcas antigas que o texto atual do item já não sustenta.
import { somar } from './estatistica.mjs';

export const CONTRA = {
  armadura: [3071, 3033, 3036, 6694, 3302],
  vida: [3036, 3153, 6653],
  mr: [3135, 3137, 8010, 3302],
  poucaArmadura: [3179, 3142, 6676, 6693, 6696, 6697, 6698, 6699, 6701],
  poucaMr: [3118, 4645, 4646],
  fisico: [2502, 3026, 3050, 3068, 3075, 3109, 3110, 3143, 3157, 3190, 3742, 6333, 6662, 6665],
  magico: [2504, 3050, 3065, 3091, 3102, 3139, 3156, 3190, 4401, 6664, 6665],
  explosao: [3003, 3026, 3053, 3102, 3156, 3157, 3814, 6333, 6673],
  escudo: [6695],
  feitico: [3102, 3814],
  controle: [3053, 3091],
  critico: [3143],
  ataques: [3110],
  parados: [3116],
};

// Itens citados pelo nome nas dicas e nos alertas.
export const ITEM = {
  sentinelaDeControle: 2055,
  bandanaDeMercurio: 3140,
  ampulhetaDeZhonya: 3157,
  bencaoDeMikael: 3222,
};

const ITENS_CONSIDERADOS = [1, 2, 3, 4];
const JOGOS_COM_PRIMEIRO_ITEM = 100;
const JOGOS_POR_ITEM = 30;

// Média do que o campeão junta em até quatro itens, pelo que os jogadores dele compram de verdade.
// compras: [{ vez, id, play }] do OP.GG; atributos: item -> [armadura, resistência mágica, vida, crítico, velocidade de ataque].
export function perfilDeItens(compras, atributos) {
  const total = [0, 0, 0, 0, 0];
  let temAmostra = false;
  for (const vez of ITENS_CONSIDERADOS) {
    const daVez = compras.filter(compra => compra.vez === vez);
    const jogos = somar(daVez, compra => compra.play);
    if (vez === 1 && jogos < JOGOS_COM_PRIMEIRO_ITEM) return null;
    if (jogos < JOGOS_POR_ITEM) continue;
    temAmostra = true;
    for (const { id, play } of daVez) {
      (atributos[id] ?? []).forEach((valor, indice) => {
        total[indice] += (valor * play) / jogos;
      });
    }
  }
  if (!temAmostra) return null;
  const [armadura, mr, vida, critico, ataque] = total;
  return { armadura, mr, vida, critico, ataque };
}
