// O que cada item responde no time inimigo. E a marcacao da propria Riot, a mesma que alimenta os conselhos da loja do jogo:
// ItemData.mItemAdviceAttributes e Shop_Advice_CounteredAttribute_* em raw.communitydragon.org/latest/game/items.cdtb.bin.json.
// Lida em 23/12/2026 (patch 16.24). Ficaram de fora os itens que sairam do jogo e as marcas antigas que o texto atual do item ja nao sustenta.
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

// Media do que o campeao junta em ate quatro itens, pelo que os jogadores dele compram de verdade.
// porItem: [{vez, id, play}] do OP.GG; numeros: item -> [armadura, rm, vida, critico, velocidade de ataque].
export function perfilDeItens(porItem, numeros) {
  const s = [0, 0, 0, 0, 0]; let tem = false;
  for (const vez of [1, 2, 3, 4]) {
    const l = porItem.filter(x => x.vez === vez), t = l.reduce((a, x) => a + x.play, 0);
    if (vez === 1 && t < 100) return null;
    if (t < 30) continue;
    tem = true;
    for (const x of l) (numeros[x.id] ?? []).forEach((v, i) => { s[i] += v * x.play / t; });
  }
  return tem ? { armadura: s[0], mr: s[1], vida: s[2], critico: s[3], ataque: s[4] } : null;
}
