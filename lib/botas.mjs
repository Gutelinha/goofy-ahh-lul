// Botas: a recomendada para a comp e quando cada uma das outras vale a pena.
import { somar } from './estatistica.mjs';
import { listarNomes, listarTresNomes } from './texto.mjs';

const BOTA = { armadura: 3047, resistenciaMagica: 3111 };
const USO_PARA_RECOMENDAR = 0.08;
const USO_PARA_MOSTRAR = 0.05;
const TOTAL_DE_OPCOES = 3;

// condicao: quando a bota vale a pena; curta: o mesmo em poucas palavras, para o título na loja do jogo.
// Bota fora da lista aparece só com o uso.
const QUANDO_USAR = {
  3006: {
    condicao: () => 'der para atacar sem ser pego: é a que mais acelera seus ataques',
    curta: 'para atacar mais rápido',
  },
  3008: {
    condicao: () => 'a rota for de trocas longas e você quiser se curar causando dano',
    curta: 'para se curar causando dano',
  },
  3009: {
    condicao: () => 'você precisar perseguir, desviar ou sair de lentidão',
    curta: 'para perseguir ou desviar',
  },
  3020: {
    condicao: () => 'ninguém chegar em você e o plano for causar dano',
    curta: 'para causar mais dano',
  },
  [BOTA.armadura]: {
    condicao: ({ fisicos }) =>
      fisicos.length
        ? `o dano físico de ${listarTresNomes(fisicos)} for o que mais tira sua vida`
        : 'os ataques deles forem o que mais tira sua vida',
    curta: 'se o dano físico pesar',
  },
  [BOTA.resistenciaMagica]: {
    condicao: ({ controle, magicos }) => {
      if (controle.length) return `o controle de ${listarTresNomes(controle)} estiver pegando você`;
      if (magicos.length) return `o dano mágico de ${listarTresNomes(magicos)} pesar`;
      return 'o controle ou o dano mágico deles pesar';
    },
    curta: 'se o controle ou a magia pesar',
  },
  3158: {
    condicao: () => 'você estiver seguro e quiser habilidades e feitiços mais vezes',
    curta: 'para habilidades mais vezes',
  },
};

const idDa = bota => bota.ids[0];

export function botasDaPartida(botas, comp) {
  const jogos = somar(botas, bota => bota.play);
  const usada = id => botas.find(bota => idDa(bota) === id && bota.play / jogos >= USO_PARA_RECOMENDAR);
  const deResistenciaMagica = usada(BOTA.resistenciaMagica);
  const deArmadura = usada(BOTA.armadura);

  if (deResistenciaMagica && comp.controle.length >= 3) {
    return { ...deResistenciaMagica, motivo: `muito controle (${listarNomes(comp.controle)})` };
  }
  if (deResistenciaMagica && comp.magicos.length >= 3) {
    return { ...deResistenciaMagica, motivo: `dano mágico de ${listarNomes(comp.magicos)}` };
  }
  if (deArmadura && comp.fisicos.length >= 3) {
    return { ...deArmadura, motivo: `dano físico de ${listarNomes(comp.fisicos)}` };
  }
  return botas[0] ? { ...botas[0], motivo: null } : null;
}

// Até três botas que jogadores do campeão usam de fato (5% ou mais), a desta comp na frente.
export function opcoesDeBotas(botas, comp) {
  const recomendada = botasDaPartida(botas, comp);
  if (!recomendada) return [];
  const jogos = somar(botas, bota => bota.play);
  const outras = botas
    .filter(bota => idDa(bota) !== idDa(recomendada) && bota.play / jogos >= USO_PARA_MOSTRAR)
    .sort((a, b) => b.play - a.play);
  return [recomendada, ...outras].slice(0, TOTAL_DE_OPCOES).map(bota => ({
    id: idDa(bota),
    nome: bota.ids_names[0],
    uso: bota.play / jogos,
    se: QUANDO_USAR[idDa(bota)]?.condicao(comp) ?? null,
    curto: QUANDO_USAR[idDa(bota)]?.curta ?? null,
    motivo: bota === recomendada ? bota.motivo : null,
    recomendada: bota === recomendada,
  }));
}
