// Páginas de runas: qual recomendar, se é válida e o que trocar pela comp inimiga.
import { temEstilo } from './composicao.mjs';
import { encolher, pesosDaRota, somar, taxaDeVitoria } from './estatistica.mjs';
import { ehRotaDeBaixo, ehRotaSolo } from './rotas.mjs';
import { listarNomes } from './texto.mjs';

const USO_MINIMO_GERAL = 0.03;
const USO_MINIMO_NO_CONFRONTO = 0.1;
const JOGOS_PARA_VALER_O_CONFRONTO = 200;
const TOTAL_DE_OPCOES = 3;

// Runas citadas nas trocas, pelo número que o jogo usa.
const RUNA = {
  condicionamento: 8429,
  ventosRevigorantes: 8444,
  ossoRevestido: 8473,
  crescimentoExcessivo: 8451,
  inabalavel: 8242,
};
const FRAGMENTO_TENACIDADE = 5013;
const INDICE_ULTIMO_FRAGMENTO = 8;
export const FRAGMENTOS = [
  [5008, 5005, 5007],
  [5008, 5010, 5001],
  [5011, FRAGMENTO_TENACIDADE, 5001],
];

const idDaPagina = pagina =>
  [
    pagina.primary_page_id,
    pagina.secondary_page_id,
    ...pagina.primary_rune_ids,
    ...[...pagina.secondary_rune_ids].sort(),
    ...pagina.stat_mod_ids,
  ].join('-');

function somarPaginas(paginas) {
  const porId = new Map();
  for (const pagina of paginas) {
    const id = idDaPagina(pagina);
    const soma = porId.get(id) ?? { pagina, play: 0, win: 0 };
    soma.play += pagina.play;
    soma.win += pagina.win;
    porId.set(id, soma);
  }
  return porId;
}

const resumirAmostra = registro => (registro ? { jogos: registro.play, wr: taxaDeVitoria(registro) } : null);

// Três opções: a melhor, a mais usada e, de preferência, uma com outra runa-chave.
function escolherOpcoes(paginas, jogosNoConfronto) {
  const valeOConfronto = jogosNoConfronto >= JOGOS_PARA_VALER_O_CONFRONTO;
  const porUso = paginas.toSorted((a, b) => (valeOConfronto ? b.usoC - a.usoC : 0) || b.uso - a.uso);
  const [melhor] = paginas;
  const outraRunaChave = paginas.find(pagina => pagina.perks[0] !== melhor.perks[0]);
  const preferidas = [melhor, porUso[0], outraRunaChave, ...paginas].filter(Boolean);
  return [...new Set(preferidas)].slice(0, TOTAL_DE_OPCOES);
}

const SEM_JOGOS = { play: 0, win: 0 };
// Nota de uma página: a taxa de vitória, puxada para a média quando a amostra é pequena, menos a incerteza dela.
function avaliarPagina(geral, confronto, taxaDoCampeao, peso) {
  const noGeral = geral ?? SEM_JOGOS;
  const contraEle = confronto ?? SEM_JOGOS;
  const taxaGeral = encolher(noGeral.win, noGeral.play, taxaDoCampeao, peso);
  const taxa = encolher(contraEle.win, contraEle.play, taxaGeral, peso);
  return taxa - 0.5 / Math.sqrt(noGeral.play + contraEle.play + peso);
}

const parteDoTotal = (registro, total) => (registro && total ? registro.play / total : 0);

// Junta as páginas usadas contra os rivais mais comuns (gerais) com as usadas contra o rival de agora.
export function recomendarRunas(gerais, doConfronto, taxaDoCampeao, rota = 'support') {
  const peso = pesosDaRota(rota).runas;
  const noGeral = somarPaginas(gerais);
  const noConfronto = new Map((doConfronto ?? []).map(pagina => [idDaPagina(pagina), pagina]));
  const jogosNoGeral = somar(gerais, pagina => pagina.play);
  const jogosNoConfronto = somar([...noConfronto.values()], pagina => pagina.play);

  const descrever = id => {
    const geral = noGeral.get(id);
    const confronto = noConfronto.get(id);
    const pagina = geral?.pagina ?? confronto;
    return {
      principal: pagina.primary_page_id,
      secundaria: pagina.secondary_page_id,
      perks: [...pagina.primary_rune_ids, ...pagina.secondary_rune_ids, ...pagina.stat_mod_ids],
      nota: avaliarPagina(geral, confronto, taxaDoCampeao, peso),
      uso: parteDoTotal(geral, jogosNoGeral),
      usoC: parteDoTotal(confronto, jogosNoConfronto),
      geral: resumirAmostra(geral),
      confronto: resumirAmostra(confronto),
    };
  };
  const paginas = [...new Set([...noGeral.keys(), ...noConfronto.keys()])]
    .map(descrever)
    .filter(({ uso, usoC }) => uso >= USO_MINIMO_GERAL || usoC >= USO_MINIMO_NO_CONFRONTO)
    .sort((a, b) => b.nota - a.nota);
  return paginas.length ? escolherOpcoes(paginas, jogosNoConfronto) : [];
}

export function perksValidos({ principal, secundaria, perks }, arvores) {
  const arvorePrincipal = arvores.find(arvore => arvore.id === principal);
  const arvoreSecundaria = arvores.find(arvore => arvore.id === secundaria);
  if (!arvorePrincipal || !arvoreSecundaria || arvorePrincipal === arvoreSecundaria) return false;
  if (!Array.isArray(perks) || perks.length !== 9 || !perks.every(Number.isInteger)) return false;

  const temRuna = (linha, id) => linha.runes.some(runa => runa.id === id);
  if (!arvorePrincipal.slots.every((linha, indice) => temRuna(linha, perks[indice]))) return false;

  // Na secundária valem duas linhas diferentes, nunca a da runa-chave.
  const linhaSecundaria = id =>
    arvoreSecundaria.slots.findIndex((linha, indice) => indice > 0 && temRuna(linha, id));
  const primeira = linhaSecundaria(perks[4]);
  const segunda = linhaSecundaria(perks[5]);
  if (primeira <= 0 || segunda <= 0 || primeira === segunda) return false;
  return FRAGMENTOS.every((permitidos, indice) => permitidos.includes(perks[6 + indice]));
}

// Quem, na sua rota, desgasta de longe e quem entra em cima. A de baixo olha a dupla; solo, só o rival; selva não tem rota.
function pressaoNaRota(comp) {
  if (ehRotaDeBaixo(comp.rota)) {
    return {
      poke: [comp.suporteInimigo, comp.atiradorInimigo].filter(campeao => temEstilo(campeao, 'poke')),
      allin: [comp.suporteInimigo].filter(
        campeao => temEstilo(campeao, 'engage') || temEstilo(campeao, 'gancho'),
      ),
    };
  }
  if (ehRotaSolo(comp.rota)) {
    return {
      poke: [comp.rival].filter(campeao => temEstilo(campeao, 'poke')),
      allin: [comp.rival].filter(campeao => temEstilo(campeao, 'duelo')),
    };
  }
  return { poke: [], allin: [] };
}

// Trocas pontuais pela comp inimiga. "de" e "para" ficam sempre na mesma linha da árvore.
export function ajustes({ perks }, comp) {
  const trocas = [];
  const trocar = (de, para, txt) => {
    const indice = perks.indexOf(de);
    if (indice >= 0 && !perks.includes(para)) trocas.push({ indice, de, para, txt });
  };

  const { poke, allin } = pressaoNaRota(comp);
  if (poke.length && !allin.length) {
    const motivo = `rota de poke (${listarNomes(poke)})`;
    trocar(RUNA.ossoRevestido, RUNA.ventosRevigorantes, motivo);
    trocar(RUNA.condicionamento, RUNA.ventosRevigorantes, motivo);
  }
  if (allin.length && !poke.length) {
    const motivo = `${listarNomes(allin)} entra em all-in`;
    trocar(RUNA.ventosRevigorantes, RUNA.ossoRevestido, motivo);
    trocar(RUNA.condicionamento, RUNA.ossoRevestido, motivo);
  }
  if (comp.controle.length >= 3) {
    const fragmentoAtual = perks[INDICE_ULTIMO_FRAGMENTO];
    if (fragmentoAtual !== FRAGMENTO_TENACIDADE) {
      trocas.push({
        indice: INDICE_ULTIMO_FRAGMENTO,
        de: fragmentoAtual,
        para: FRAGMENTO_TENACIDADE,
        txt: `muito controle de grupo (${listarNomes(comp.controle)})`,
      });
    }
    trocar(RUNA.crescimentoExcessivo, RUNA.inabalavel, 'controle de grupo pesado no time inimigo');
  }
  return trocas;
}
