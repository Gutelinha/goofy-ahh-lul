// Planos para ler antes do jogo: "se isto acontecer, faça aquilo". São regras do app sobre a comp; nada acompanha a partida.
import { pedeResposta } from './alertas.mjs';
import { AMEACAS } from './ameacas.mjs';
import { naoCabemJuntos } from './itens.mjs';
import { comMaiuscula, listarNomes, plural } from './texto.mjs';

const MINIMO_DE_CENARIOS = 2;
const MAXIMO_DE_CENARIOS = 4;

const PERDENDO = {
  top: {
    se: 'você perder a rota',
    faca: 'segure a onda perto da sua torre e espere a selva; não persiga no lado deles.',
  },
  jungle: {
    se: 'eles chegarem antes no objetivo',
    faca: 'não conteste com menos gente: pegue algo do outro lado do mapa.',
  },
  mid: {
    se: 'você perder a rota',
    faca: 'limpe a onda debaixo da torre e acompanhe a sua selva em vez de trocar.',
  },
  adc: {
    se: 'vocês perderem a rota',
    faca: 'farme debaixo da torre e evite luta até fechar o segundo item.',
  },
  support: {
    se: 'vocês perderem a rota',
    faca: 'deixe o carry farmar na torre e use o tempo para fazer visão e ajudar o meio.',
  },
};

// Quem entra em cima pede companhia; quem bate parado de longe pede ângulo.
const CONTRA_QUEM_ENTRA = {
  support: (nome, carry) => `não faça visão sozinho: ande com ${carry} ou com a selva`,
  adc: nome => `não farme rota lateral sem saber onde ${nome} está`,
  mid: nome => `não farme rota lateral sem saber onde ${nome} está`,
  top: () => 'não brigue sozinho: chame a selva antes',
  jungle: () => 'não dispute o rio sozinho e proteja a rota mais atacada',
};
const CONTRA_QUEM_BATE_DE_LONGE = {
  support: nome => `faça visão nas laterais para o time pegar ${nome} fora de posição`,
  adc: nome => `não troque de frente com ${nome}: espere a sua linha de frente chegar primeiro`,
  mid: nome => `não troque de frente com ${nome}: espere a sua linha de frente chegar primeiro`,
  top: nome => `entre pelo lado, onde ${nome} fica sem proteção`,
  jungle: nome => `procure ${nome} fora de posição antes de brigar por objetivo`,
};

const DEFESA_CONTRA = { kMagic: 'mr', kPhysical: 'armadura' };
const TIPOS_DE_DANO = [
  { defesa: 'mr', nome: 'mágico', grupo: 'magicos', bota: 3111 },
  { defesa: 'armadura', nome: 'físico', grupo: 'fisicos', bota: 3047 },
];

// Escolhe um item real do campeão que ainda não apareceu nas dicas; o primeiro da build já vem cedo.
function criarSugestaoDeCompra({ usados = [], partida, itens, dicas = [], alertas = [] }) {
  const respostas = alertas.flatMap(alerta => alerta.respostas);
  const textosNaTela = [...dicas, ...respostas].map(({ txt }) => txt).join(' ');
  const citados = new Set();
  return efeito => {
    const podeSugerir = ({ id, nome }) =>
      itens[id]?.includes(efeito) &&
      id !== partida[0]?.id &&
      !citados.has(id) &&
      !textosNaTela.includes(nome) &&
      !partida.some(daBuild => naoCabemJuntos(daBuild.id, id));
    const item = usados.find(podeSugerir);
    if (!item) return null;
    citados.add(item.id);
    const verbo = partida.some(daBuild => daBuild.id === item.id) ? 'Antecipe' : 'Inclua';
    return { item: item.id, txt: `${verbo} ${item.nome}.` };
  };
}

// Quem mais assusta se crescer: ameaça que causa dano; sem nenhuma, quem tem mais poder.
function maisPerigoso(comp) {
  const perigo = campeao =>
    (AMEACAS[campeao.chave]?.[0] ?? 0) + (campeao === comp.rival ? 0.5 : 0) + campeao.poder / 10;
  const causaDano = campeao => campeao.resistencia < 3 && campeao.poder >= 2;
  const [primeiro] = comp.inimigos
    .filter(campeao => causaDano(campeao) || pedeResposta(campeao, 'ex') || pedeResposta(campeao, 'bar'))
    .sort((a, b) => perigo(b) - perigo(a));
  return primeiro;
}

function cenarioDoMaisPerigoso(comp, campeao, compra) {
  const bateDeLonge = campeao.tags.some(tag => tag === 'Marksman' || tag === 'Mage');
  const entra = comp.mergulho.includes(campeao) || !bateDeLonge;
  const acoes = entra ? CONTRA_QUEM_ENTRA : CONTRA_QUEM_BATE_DE_LONGE;
  const acao = acoes[comp.rota](campeao.nome, comp.meuAtirador?.nome ?? 'o seu carry');
  return {
    se: `${campeao.nome} sair na frente`,
    faca: `${acao}.${compra ? ` ${compra.txt}` : ''}`,
    champ: campeao.id,
    compra: compra?.item,
  };
}

// Tipo de dano que mais pesa: item do campeão ou, sem ele, a bota que jogadores dele usam.
function cenarioDoTipoDeDano(comp, defesaJaCitada, botas, comprar) {
  const [tipo] = TIPOS_DE_DANO.map(dano => ({ ...dano, campeoes: comp[dano.grupo] }))
    .filter(dano => dano.campeoes.length >= 2 && dano.defesa !== defesaJaCitada)
    .sort((a, b) => b.campeoes.length - a.campeoes.length);
  if (!tipo) return null;
  const se = `o dano ${tipo.nome} de ${listarNomes(tipo.campeoes)} pesar`;
  const compra = comprar(tipo.defesa);
  if (compra) {
    const porque =
      comp.rota === 'support' ? '' : ' Sobreviver ao primeiro golpe rende mais que outro item de dano.';
    return { se, faca: compra.txt + porque, item: compra.item, compra: compra.item };
  }
  const bota = botas?.find(opcao => opcao.id === tipo.bota && !opcao.recomendada);
  return bota ? { se, faca: `Troque a bota por ${bota.nome}.`, item: bota.id, compra: bota.id } : null;
}

function cenarioDaCura({ curas }, { partida, itens }) {
  if (!curas.length) return null;
  const temCortaCura = partida.some(item => itens[item.id]?.includes('cortacura'));
  return {
    se: `a cura de ${listarNomes(curas)} virar as lutas`,
    faca: temCortaCura
      ? 'só entrem com o corta-cura já aplicado no alvo.'
      : 'escolham um alvo só e derrubem de uma vez: troca longa favorece eles.',
    champ: curas[0].id,
  };
}

function cenarioDosTanques({ rota, tanques }, comprar) {
  if (tanques.length < 2) return null;
  const se = `${listarNomes(tanques)} ficarem resistentes demais`;
  const compra = rota === 'support' ? null : comprar('penetracao');
  if (compra) {
    return {
      se,
      faca: `${compra.txt} Até lá, bata em quem está atrás deles.`,
      item: compra.item,
      compra: compra.item,
    };
  }
  const faca = 'não gastem tudo neles: mirem quem está atrás e deixem os tanques por último.';
  return { se, faca, champ: tanques[0].id };
}

function cenarioDoControle({ controle }) {
  if (!controle.length) return null;
  return {
    se: `${listarNomes(controle)} ${plural(controle, 'acertar', 'acertarem')} o primeiro controle`,
    faca: 'recuem juntos em vez de entrar um por um; voltem enquanto as habilidades deles recarregam.',
    champ: controle[0].id,
  };
}

// dados: { usados (itens que jogadores do campeão compram), partida, itens (efeitos), botas (opções), dicas e alertas já exibidos }.
export function cenarios(comp, dados) {
  if (!comp.inimigos.length) return [];
  const comprar = criarSugestaoDeCompra(dados);

  // A ordem importa: cada compra sugerida deixa de valer para os cenários seguintes.
  const perigoso = maisPerigoso(comp);
  const defesa = DEFESA_CONTRA[perigoso?.dano];
  const compraDefensiva = defesa ? comprar(defesa) : null;
  const lista = [
    perigoso && cenarioDoMaisPerigoso(comp, perigoso, compraDefensiva),
    cenarioDoTipoDeDano(comp, compraDefensiva && defesa, dados.botas, comprar),
    cenarioDaCura(comp, dados),
    cenarioDosTanques(comp, comprar),
    cenarioDoControle(comp),
    PERDENDO[comp.rota],
  ].filter(Boolean);

  if (lista.length < MINIMO_DE_CENARIOS) return [];
  return lista
    .slice(0, MAXIMO_DE_CENARIOS)
    .map(cenario => ({ ...cenario, faca: comMaiuscula(cenario.faca) }));
}
