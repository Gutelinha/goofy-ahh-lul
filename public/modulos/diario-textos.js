// Os textos fixos do diário: o foco da próxima partida e o nome de cada meta.
const FOCOS = {
  cedo: {
    titulo: 'Sobreviver à fase de rotas',
    conselhos: {
      support: 'Recue quando o caçador inimigo sumir do mapa e só entre em troca com o seu atirador junto.',
      adc: 'Recue quando o caçador inimigo sumir do mapa e só troque com o seu suporte junto. Perder uns minions custa menos que morrer.',
      jungle:
        'Só invada ou entre em gank sabendo onde está o caçador inimigo e se a rota ao lado pode chegar antes.',
      todas: 'Recue quando o caçador inimigo sumir do mapa. Perder uns minions custa menos que morrer.',
    },
  },
  isoladas: {
    titulo: 'Não morrer sozinho',
    conselhos: {
      support: 'Faça visão com alguém por perto e volte para o time antes de o mapa escurecer.',
      jungle: 'Não entre sozinho na selva inimiga sem visão, principalmente depois dos 14 min.',
      todas: 'Só empurre rota lateral ou passe do rio se souber onde estão os inimigos.',
    },
  },
  objetivo: {
    titulo: 'Estar vivo no objetivo',
    conselhos: {
      support:
        'No minuto antes de dragão ou Barão, pare de disputar arbusto sozinho: chegue cedo, com o time, e fique vivo até a luta.',
      jungle:
        'No minuto antes de dragão ou Barão, evite gank arriscado: vivo, você disputa o objetivo com Golpear.',
      todas:
        'No minuto antes de dragão ou Barão, pare de brigar por minion: empurre a rota e ande com o time.',
    },
  },
  mortes: {
    titulo: 'Baixar o total de mortes',
    conselhos: {
      todas: 'As mortes estão espalhadas. Antes de cada entrada, confira se o time consegue seguir.',
    },
  },
};
export const tituloDoFoco = foco => FOCOS[foco].titulo;
export const conselhoDoFoco = (foco, rota) => FOCOS[foco].conselhos[rota] ?? FOCOS[foco].conselhos.todas;

export const NOME_DA_METRICA = {
  mortes: 'Mortes por jogo',
  cedo: 'Antes dos 14 min',
  isoladas: 'Isoladas',
  objetivo: 'Antes de objetivo deles',
};
export const TENDENCIAS = {
  melhorou: '<span class="bom">melhorou</span>',
  piorou: '<span class="ruim">piorou</span>',
  estavel: 'dentro da oscilação normal',
};
