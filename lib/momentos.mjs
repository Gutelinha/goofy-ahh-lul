// O seu campeão contra a dupla deles, em três momentos da rota.
import { AMEACAS } from './ameacas.mjs';
import { preencherAlvo } from './alertas.mjs';
import { temEstilo } from './composicao.mjs';
import { daRota, daSelva } from './jeito.mjs';
import { ehRotaDeBaixo } from './rotas.mjs';
import { comMaiuscula } from './texto.mjs';

// Depois da primeira volta à base, conforme quem cresce mais com o tempo.
const DEPOIS_DA_VOLTA = {
  baixo: {
    nos: 'Lutem por dragão só com visão e o time perto: o tempo joga a favor de vocês.',
    eles: 'Chamem luta no dragão antes que eles cresçam.',
    igual: 'Cheguem primeiro ao dragão, com visão e a onda empurrada.',
  },
  top: {
    nos: 'Pressione a rota sem arriscar: o tempo joga a favor de vocês.',
    eles: 'Force a torre e a luta no rio antes que eles cresçam.',
    igual: 'Empurre a onda antes de sair para ajudar no rio.',
  },
  mid: {
    nos: 'Limpe a onda e só saia com luta boa: o tempo joga a favor de vocês.',
    eles: 'Empurre a onda e leve a luta para outra rota antes que eles cresçam.',
    igual: 'Empurre a onda e chegue primeiro na luta do rio.',
  },
  jungle: {
    nos: 'Farme bem e troque objetivo em vez de lutar em desvantagem: o tempo joga a favor de vocês.',
    eles: 'Marque luta em cada objetivo antes que eles cresçam.',
    igual: 'Deixe visão no rio e chegue primeiro ao objetivo.',
  },
};

// Nome com a tecla; habilidade com duas formas fica só com a primeira. Sem o nome, só a tecla.
export function nomeDaHabilidade(habilidades, tecla) {
  const nome =
    habilidades?.nomes?.[tecla] ?? habilidades?.l?.find(habilidade => habilidade.k === tecla)?.nome;
  return nome ? `${nome.split(/ [/|] /)[0]} (${tecla})` : tecla;
}
// "{Q}" no texto vira o nome da habilidade.
const comNomes = (texto, habilidades) =>
  comMaiuscula(texto.replace(/\{([QWER])\}/g, (_, tecla) => nomeDaHabilidade(habilidades, tecla))) + '.';

// O que guardar para responder à ameaça deles; sem resposta própria, vale o cuidado contra quem desgasta de longe.
function comoSeDefender(guarda, ameacas, minhas, habilidadesPorCampeao) {
  const ameaca = ameacas.find(campeao => daRota(campeao.chave)?.ameaca);
  if (guarda && ameaca) {
    const golpe = nomeDaHabilidade(habilidadesPorCampeao[ameaca.id], daRota(ameaca.chave).ameaca);
    return `Guarde ${nomeDaHabilidade(minhas, guarda)} para quando ${ameaca.nome} usar ${golpe}.`;
  }
  const desgasta = ameacas.find(campeao => temEstilo(campeao, 'poke'));
  return desgasta ? `Contra ${desgasta.nome}, não fique parado nem troque vida de graça.` : null;
}

function ultimateMaisPerigosa(rota, ameacas) {
  const [campeao] = ameacas
    .filter(({ chave }) => /ultimate/.test(AMEACAS[chave]?.[1] ?? ''))
    .sort((a, b) => AMEACAS[b.chave][0] - AMEACAS[a.chave][0]);
  if (!campeao) return null;
  const alvos =
    rota === 'support' ? { onde: 'no seu carry', quem: 'seu carry' } : { onde: 'em você', quem: 'você' };
  return `Do outro lado, ${campeao.nome} ${preencherAlvo(AMEACAS[campeao.chave][1], alvos)}.`;
}

// ameacas: os dois inimigos, do que mais importa na rota para o outro.
// habs: habilidades por campeão; ritmo: quem cresce mais; item: nome do primeiro da build.
export function momentos(rota, eu, ameacas, { habs = {}, ritmo = null, item = null } = {}) {
  const naSelva = rota === 'jungle';
  const jeito = (naSelva ? daSelva : daRota)(eu.chave) ?? { seis: daRota(eu.chave)?.seis };
  const minhas = habs[eu.id];
  const fases = [
    {
      quando: naSelva ? 'Primeiros ganks' : 'Níveis 1 a 3',
      frases: [
        jeito.troca && comNomes(jeito.troca, minhas),
        !naSelva && comoSeDefender(jeito.guarda, ameacas, minhas, habs),
      ],
    },
    {
      quando: 'Nível 6',
      frases: [jeito.seis && comNomes(jeito.seis, minhas), ultimateMaisPerigosa(rota, ameacas)],
    },
    {
      quando: 'Depois da primeira volta',
      frases: [
        item && `Feche ${item} primeiro.`,
        DEPOIS_DA_VOLTA[ehRotaDeBaixo(rota) ? 'baixo' : rota][ritmo ?? 'igual'],
      ],
    },
  ];
  return fases
    .map(({ quando, frases }) => ({ quando, txt: frases.filter(Boolean).join(' ') }))
    .filter(fase => fase.txt);
}
