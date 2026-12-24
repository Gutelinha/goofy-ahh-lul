// Leitura da composição: em que rota está cada um e o que o time tem de forte ou de fraco.
import { POSICOES } from './rotas.mjs';

const ESTILOS = {
  engage: [
    'Leona',
    'Nautilus',
    'Alistar',
    'Rell',
    'Rakan',
    'Amumu',
    'Maokai',
    'Galio',
    'Poppy',
    'Pantheon',
    'Camille',
    'Shen',
    'Elise',
  ],
  gancho: ['Thresh', 'Blitzcrank', 'Pyke', 'Nautilus', 'Morgana', 'Neeko', 'Zyra', 'Swain'],
  protecao: [
    'Lulu',
    'Janna',
    'Milio',
    'Nami',
    'Soraka',
    'Sona',
    'Yuumi',
    'Karma',
    'Seraphine',
    'Renata',
    'Zilean',
    'Taric',
    'Braum',
    'TahmKench',
    'Alistar',
    'Thresh',
    'Poppy',
    'Morgana',
  ],
  poke: [
    'Karma',
    'Lux',
    'Xerath',
    'Velkoz',
    'Brand',
    'Zyra',
    'Hwei',
    'Zoe',
    'Senna',
    'Ashe',
    'Seraphine',
    'Nami',
    'Sona',
    'Heimerdinger',
    'Caitlyn',
    'Ezreal',
    'Varus',
    'Ziggs',
    'Jhin',
    'Syndra',
    'Orianna',
    'Viktor',
    'Anivia',
    'Teemo',
    'Kennen',
    'Jayce',
    'Gnar',
    'Quinn',
    'Kayle',
    'Urgot',
    'Cassiopeia',
  ],
  // Rotas solo: quem decide a troca entrando em cima.
  duelo: [
    'Riven',
    'Renekton',
    'Irelia',
    'Pantheon',
    'Jax',
    'Darius',
    'Camille',
    'Fiora',
    'Olaf',
    'Sett',
    'Volibear',
    'Warwick',
    'Kled',
    'Tryndamere',
    'Ambessa',
    'Zed',
    'Talon',
    'Fizz',
    'Akali',
    'Katarina',
    'Diana',
    'Leblanc',
    'Yasuo',
    'Yone',
    'Sylas',
    'Naafiri',
    'Qiyana',
    'Ekko',
    'Kassadin',
    'Wukong',
    'MonkeyKing',
    'Nocturne',
  ],
  antitanque: [
    'Vayne',
    'KogMaw',
    'Fiora',
    'Gwen',
    'Camille',
    'Lillia',
    'Belveth',
    'MasterYi',
    'Cassiopeia',
    'Azir',
    'Trundle',
    'Kayle',
    'Brand',
  ],
  escala: ['Jinx', 'KogMaw', 'Vayne', 'Twitch', 'Aphelios', 'Zeri', 'Smolder', 'Yunara'],
  allin: ['Draven', 'Samira', 'Nilah', 'Tristana', 'Kalista', 'Lucian', 'MissFortune'],
  // Controle principal é arremesso ou supressão: Mikael e Cleanse não removem.
  arremesso: [
    'Malphite',
    'Alistar',
    'Yasuo',
    'Yone',
    'Blitzcrank',
    'Janna',
    'Gragas',
    'Rell',
    'Rakan',
    'Ornn',
    'Zac',
    'KSante',
    'Diana',
    'Sion',
    'Chogath',
    'JarvanIV',
    'Vi',
    'LeeSin',
    'XinZhao',
    'MonkeyKing',
    'Poppy',
    'Tristana',
    'Azir',
    'Aatrox',
    'Warwick',
    'Skarner',
    'Malzahar',
    'Urgot',
  ],
  escudo: [
    'Lulu',
    'Janna',
    'Karma',
    'Milio',
    'Seraphine',
    'Shen',
    'Sett',
    'Mordekaiser',
    'Lux',
    'Ivern',
    'Orianna',
    'TahmKench',
    'Rakan',
    'Taric',
  ],
  cura: [
    'Soraka',
    'Sona',
    'Yuumi',
    'Nami',
    'Milio',
    'Seraphine',
    'Aatrox',
    'Vladimir',
    'Warwick',
    'Briar',
    'Swain',
    'DrMundo',
    'Sylas',
    'Fiora',
    'Olaf',
    'Illaoi',
    'Samira',
  ],
};
export const temEstilo = (campeao, estilo) => !!campeao && ESTILOS[estilo].includes(campeao.chave);

function* permutar(lista) {
  if (lista.length < 2) {
    yield lista;
    return;
  }
  for (const [indice, primeiro] of lista.entries()) {
    for (const resto of permutar(lista.toSpliced(indice, 1))) yield [primeiro, ...resto];
  }
}

// O cliente não diz a rota do inimigo: escolhe a combinação mais provável pela frequência de cada campeão.
export function deduzirPosicoes(ids, porPosicao, fixos = {}) {
  const semRota = ids.filter(id => !Object.values(fixos).includes(id));
  const vagas = POSICOES.filter(posicao => !fixos[posicao]);
  const frequencia = (id, posicao) => (posicao ? (porPosicao[posicao]?.[id]?.role_rate ?? 0) : 0);

  let melhorOrdem = null;
  let melhorNota = -Infinity;
  for (const ordem of permutar(vagas)) {
    const nota = semRota.reduce(
      (total, id, indice) => total + Math.log(frequencia(id, ordem[indice]) + 0.005),
      0,
    );
    if (nota > melhorNota) {
      melhorNota = nota;
      melhorOrdem = ordem;
    }
  }

  const posicoes = { ...fixos };
  semRota.forEach((id, indice) => {
    if (melhorOrdem?.[indice]) posicoes[melhorOrdem[indice]] = id;
  });
  return posicoes;
}

const MINIMO_PARA_JULGAR = 3; // com menos campeões escolhidos ainda não dá para dizer o que falta ao time

export function lerComp(aliadosPorRota, inimigosPorRota, champs, rota = 'support') {
  const campeoesDe = (porRota, rotaIgnorada) =>
    Object.entries(porRota)
      .filter(([posicao, id]) => id && posicao !== rotaIgnorada)
      .map(([, id]) => champs[id])
      .filter(Boolean);
  const aliados = campeoesDe(aliadosPorRota, rota);
  const inimigos = campeoesDe(inimigosPorRota);
  const falta = teste => aliados.length >= MINIMO_PARA_JULGAR && !aliados.some(teste);
  const causa = (campeao, dano) => campeao.dano === dano || campeao.dano === 'kMixed';

  return {
    rota,
    aliados,
    inimigos,
    rival: champs[inimigosPorRota[rota]],
    meuAtirador: champs[aliadosPorRota.adc],
    suporteInimigo: champs[inimigosPorRota.support],
    atiradorInimigo: champs[inimigosPorRota.adc],
    semFrente: falta(campeao => campeao.resistencia >= 3),
    semMagico: falta(campeao => causa(campeao, 'kMagic')),
    semFisico: falta(campeao => causa(campeao, 'kPhysical')),
    mergulho: inimigos.filter(
      campeao => campeao.tags.includes('Assassin') || (campeao.mobilidade >= 3 && campeao.resistencia < 3),
    ),
    tanques: inimigos.filter(campeao => campeao.resistencia >= 3),
    controle: inimigos.filter(campeao => campeao.controle >= 3),
    curas: inimigos.filter(campeao => temEstilo(campeao, 'cura')),
    limpaveis: inimigos.filter(campeao => campeao.controle >= 3 && !temEstilo(campeao, 'arremesso')),
    escudos: inimigos.filter(campeao => temEstilo(campeao, 'escudo')),
    magicos: inimigos.filter(campeao => campeao.dano === 'kMagic' && campeao.poder >= 2),
    fisicos: inimigos.filter(campeao => campeao.dano === 'kPhysical' && campeao.poder >= 2),
    poucaMobilidade:
      inimigos.length >= MINIMO_PARA_JULGAR &&
      inimigos.filter(campeao => campeao.mobilidade >= 2).length <= 1,
  };
}
