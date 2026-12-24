// Recomendação de picks e bans: funções puras, sem rede.
import { lerComp, temEstilo } from './composicao.mjs';
import { encolher, pesosDaRota, somar, taxaDeVitoria } from './estatistica.mjs';
import { ehCarry, PARCEIRO } from './rotas.mjs';
import { listarNomes } from './texto.mjs';

const PESO_DO_CAMPEAO = 1000; // jogos que valem como "campeão médio" antes de acreditar na taxa dele
const MINIMO_DE_JOGOS_PARA_BAN = 300;
const TOTAL_DE_BANS = 3;

const emPontos = fracao => Math.round(fracao * 1000) / 10;
const comUmaCasa = valor => Math.round(valor * 10) / 10;
const limitar = (valor, limite) => Math.max(-limite, Math.min(limite, valor));

// O que faz um campeão combinar (ou não) com a comp: bom senso, sem estatística que confirme.
// Cada regra: vale(campeao, comp), os pontos que dá ou tira e o motivo que aparece na tela.
const souSuporte = comp => comp.rota === 'support';
const muitoMergulho = comp => comp.mergulho.length >= 2;
const muitosTanques = comp => comp.tanques.length >= 2;
const temDanoForte = (campeao, tipo) => campeao.dano === tipo && campeao.poder >= 2;
const REGRAS_DE_ENCAIXE = [
  {
    vale: (campeao, comp) => comp.semFrente && campeao.resistencia >= 3,
    pontos: 1,
    motivo: () => 'seu time está sem linha de frente',
  },
  {
    vale: (campeao, comp) => comp.semMagico && temDanoForte(campeao, 'kMagic'),
    pontos: 0.8,
    motivo: () => 'seu time está sem dano mágico',
  },
  {
    vale: (campeao, comp) => comp.semFisico && temDanoForte(campeao, 'kPhysical'),
    pontos: 0.8,
    motivo: () => 'seu time está sem dano físico',
  },
  {
    vale: (campeao, comp) =>
      souSuporte(comp) && temEstilo(comp.meuAtirador, 'escala') && temEstilo(campeao, 'protecao'),
    pontos: 0.8,
    motivo: comp => `protege ${comp.meuAtirador.nome}, que escala`,
  },
  {
    vale: (campeao, comp) =>
      souSuporte(comp) && temEstilo(comp.meuAtirador, 'allin') && temEstilo(campeao, 'engage'),
    pontos: 0.6,
    motivo: comp => `engaja junto com ${comp.meuAtirador.nome}`,
  },
  {
    vale: (campeao, comp) => souSuporte(comp) && muitoMergulho(comp) && temEstilo(campeao, 'protecao'),
    pontos: 0.8,
    motivo: comp => `segura ${listarNomes(comp.mergulho)}`,
  },
  {
    vale: (campeao, comp) =>
      ehCarry(comp.rota) && muitoMergulho(comp) && campeao.mobilidade <= 1 && campeao.resistencia <= 1,
    pontos: -0.6,
    motivo: comp => `sem fuga contra ${listarNomes(comp.mergulho)}`,
  },
  {
    vale: (campeao, comp) => muitosTanques(comp) && temEstilo(campeao, 'antitanque'),
    pontos: 0.8,
    motivo: comp => `derruba ${listarNomes(comp.tanques)}`,
  },
  {
    vale: (campeao, comp) =>
      muitosTanques(comp) &&
      ['support', 'mid'].includes(comp.rota) &&
      temEstilo(campeao, 'poke') &&
      !temEstilo(campeao, 'protecao') &&
      !temEstilo(campeao, 'antitanque'),
    pontos: -0.5,
    motivo: () => 'poke rende pouco contra tanques',
  },
  {
    vale: (campeao, comp) =>
      comp.poucaMobilidade &&
      ['support', 'jungle'].includes(comp.rota) &&
      (temEstilo(campeao, 'gancho') || temEstilo(campeao, 'engage')),
    pontos: 0.4,
    motivo: () => 'inimigos com pouca mobilidade',
  },
];

// Quanto o campeão combina com a comp, em pontos, e por quê. As regras valem metade: são só bom senso.
function encaixe(campeao, comp) {
  const regras = REGRAS_DE_ENCAIXE.filter(regra => regra.vale(campeao, comp));
  const pontos = comUmaCasa(limitar(somar(regras, regra => regra.pontos) / 2, 1));
  return { pontos, motivos: regras.map(regra => regra.motivo(comp)) };
}

const amostra = registro => ({
  jogos: registro?.play ?? 0,
  wr: registro?.play ? taxaDeVitoria(registro) : null,
});
const vantagemMedia = registro => (registro ? taxaDeVitoria(registro) - 0.5 : 0);

function parteDoConfronto(forca, confronto, rival, peso) {
  const esperado = forca - vantagemMedia(rival);
  const taxa = encolher(confronto?.win ?? 0, confronto?.play ?? 0, esperado, peso);
  return { tipo: 'matchup', pp: emPontos(taxa - forca), ...amostra(confronto) };
}

function parteDaSinergia(forca, juntos, parceiro, idParceiro, peso) {
  const esperado = forca + vantagemMedia(parceiro);
  const pp = juntos ? emPontos(encolher(juntos.win, juntos.play, esperado, peso) - esperado) : 0;
  return { tipo: 'sinergia', com: idParceiro, pp, ...amostra(juntos) };
}

function parteDaMaestria(pontos) {
  return { tipo: 'maestria', pp: comUmaCasa(Math.min(0.8, Math.log10(1 + pontos / 5000) / 2)), pontos };
}

// opcoes: { soMeus: só campeões que a pessoa tem, maestria: soma a experiência dela }.
export function recomendarPicks(dadosDaRota, { aliados, inimigos, bans = [] }, perfil, opcoes = {}) {
  const { champs, posicoes, matriz, sinergia, rota = 'support' } = dadosDaRota;
  const idsDosOutrosAliados = Object.entries(aliados)
    .filter(([posicao]) => posicao !== rota)
    .map(([, id]) => id);
  const indisponiveis = new Set([...bans, ...Object.values(inimigos), ...idsDosOutrosAliados]);
  const comp = lerComp(aliados, inimigos, champs, rota);
  const daRota = posicoes[rota];
  const pesos = pesosDaRota(rota);
  const rotaDoParceiro = PARCEIRO[rota];
  const idRival = inimigos[rota];
  const idParceiro = aliados[rotaDoParceiro];
  const disponiveis = perfil && new Set(perfil.disponiveis);
  const podeEscolher = id =>
    champs[id] && !indisponiveis.has(id) && !(opcoes.soMeus && disponiveis && !disponiveis.has(id));

  const avaliar = id => {
    const registro = daRota[id];
    const forca = encolher(registro.win, registro.play, 0.5, PESO_DO_CAMPEAO);
    const partes = [];
    if (idRival) partes.push(parteDoConfronto(forca, matriz[id]?.[idRival], daRota[idRival], pesos.matchup));
    if (idParceiro) {
      const parceiro = posicoes[rotaDoParceiro]?.[idParceiro];
      partes.push(parteDaSinergia(forca, sinergia[idParceiro]?.[id], parceiro, idParceiro, pesos.sinergia));
    }
    const combina = encaixe(champs[id], comp);
    if (combina.motivos.length) partes.push({ tipo: 'comp', pp: combina.pontos, motivos: combina.motivos });
    const pontosDeMaestria = perfil?.maestria?.[id] ?? 0;
    if (opcoes.maestria && pontosDeMaestria) partes.push(parteDaMaestria(pontosDeMaestria));

    const nota = partes.reduce((total, parte) => total + parte.pp, emPontos(forca - 0.5));
    return { id, nota: comUmaCasa(nota), wr: taxaDeVitoria(registro), jogos: registro.play, partes };
  };

  return Object.keys(daRota)
    .map(Number)
    .filter(podeEscolher)
    .map(avaliar)
    .sort((a, b) => b.nota - a.nota);
}

const maisCaros = bans =>
  bans
    .filter(ban => ban.custo > 0)
    .sort((a, b) => b.custo - a.custo)
    .slice(0, TOTAL_DE_BANS);

// Quanto o campeão perde, em taxa de vitória, quando enfrenta o rival.
function perdaContra(campeao, rival, confronto, rota) {
  const forca = taxaDeVitoria(campeao);
  const esperado = forca - (taxaDeVitoria(rival) - 0.5);
  return forca - encolher(confronto.win, confronto.play, esperado, pesosDaRota(rota).matchup);
}

export function sugerirBans({ posicoes, matriz, rota = 'support' }, id, indisponiveis) {
  const daRota = posicoes[rota];
  const campeao = daRota[id];
  const confrontos = matriz[id];
  if (!confrontos || !campeao) return [];
  const bans = Object.entries(confrontos)
    .filter(
      ([idRival, confronto]) =>
        !indisponiveis.has(Number(idRival)) && confronto.play >= MINIMO_DE_JOGOS_PARA_BAN && daRota[idRival],
    )
    .map(([idRival, confronto]) => ({
      id: Number(idRival),
      wr: taxaDeVitoria(confronto),
      jogos: confronto.play,
      custo: perdaContra(campeao, daRota[idRival], confronto, rota) * daRota[idRival].pick_rate,
    }));
  return maisCaros(bans);
}

// Ban que mais protege o trio: desvantagem média dos três contra o rival x frequência com que ele aparece.
export function bansDoTrio({ posicoes, matriz, rota = 'support' }, trio, indisponiveis) {
  const daRota = posicoes[rota];
  const meus = trio.filter(id => daRota[id]);
  if (!meus.length) return [];
  const bans = Object.keys(daRota)
    .map(Number)
    .filter(idRival => !indisponiveis.has(idRival) && !trio.includes(idRival))
    .map(idRival => {
      const contra = meus.map(id => {
        const confronto = matriz[id]?.[idRival] ?? { win: 0, play: 0 };
        return {
          id,
          ...amostra(confronto),
          perda: perdaContra(daRota[id], daRota[idRival], confronto, rota),
        };
      });
      const perdaMedia = somar(contra, item => item.perda) / meus.length;
      return {
        id: idRival,
        contra,
        jogos: somar(contra, item => item.jogos),
        custo: perdaMedia * daRota[idRival].pick_rate,
      };
    });
  return maisCaros(bans.filter(ban => ban.jogos >= MINIMO_DE_JOGOS_PARA_BAN));
}
