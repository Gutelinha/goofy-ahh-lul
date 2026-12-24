// Aba Como jogar: a rota com o seu campeão, os cenários da partida e as dicas por assunto.
import { estado } from './estado.js';
import { milhar, porcentagem } from './formatos.js';
import { imagemDaHabilidade, imagemDoItem, nomeDoCampeao, retrato } from './imagens.js';
import { caixa, escapar, juntar } from './pagina.js';

const TITULO_DO_GRUPO = { Rota: 'Rota', Build: 'Itens', Lutas: 'Lutas', Ritmo: 'Ritmo de jogo' };

function topicos(frases) {
  if (frases.length === 1) return `<p>${escapar(frases[0])}</p>`;
  return `<ul>${juntar(frases.map(frase => `<li>${escapar(frase)}</li>`))}</ul>`;
}

function figuraDaDica({ item, champ }) {
  if (item) return imagemDoItem(item);
  return champ ? retrato(champ) : '<i aria-hidden="true">•</i>';
}
const linhaDeDica = (dica, texto) => `<div class="dicas">${figuraDaDica(dica)}<span>${texto}</span></div>`;

function numerosDaRota({ eles, juntos, linhas, nos }) {
  const numero = (rotulo, amostra) =>
    amostra &&
    `<div class="dado"><span>${rotulo}</span><span class="num"><b>${porcentagem(amostra.wr)}</b> em ${milhar(amostra.jogos)} jogos</span></div>`;
  const nomes = ids => ids.map(nomeDoCampeao).join(' + ');
  return juntar(
    linhas.map(linha => numero(`${nomeDoCampeao(linha.a)} contra ${nomeDoCampeao(linha.b)}`, linha)),
    juntos.nos && numero(`${nomes(nos)} juntos`, juntos.nos),
    numero(`${nomes(eles)} juntos`, juntos.eles),
  );
}

function blocoDaRota({ dupla, id }) {
  if (!dupla) return '';
  const { fases, fazer, jogam } = dupla;
  const momentos = fases.map(
    ({ quando, txt }) => `<div><dt>${escapar(quando)}</dt><dd>${escapar(txt)}</dd></div>`,
  );
  const comparacao = juntar(
    jogam.length > 0 && caixa('Como eles jogam a rota', topicos(jogam)),
    fazer.length > 0 && caixa('O que fazer', topicos(fazer)),
  );
  const numeros = numerosDaRota(dupla);
  return juntar(
    fases.length > 0 &&
      caixa(`Como jogar de ${nomeDoCampeao(id)} nesta rota`, `<dl class="fases">${juntar(momentos)}</dl>`),
    comparacao && `<div class="par">${comparacao}</div>`,
    numeros && caixa('A rota em números', numeros),
  );
}

function blocoDeCenarios({ cenarios }) {
  if (!cenarios.length) return '';
  const linhas = cenarios.map(cenario =>
    linhaDeDica(cenario, `<strong>Se ${escapar(cenario.se)}:</strong> ${escapar(cenario.faca)}`),
  );
  return caixa('Se acontecer', juntar(linhas));
}

function blocoDeDicas({ dicas }) {
  const textoDa = ({ alta, txt }) => (alta ? '<span class="imp">Importante.</span> ' : '') + escapar(txt);
  const grupos = Object.entries(TITULO_DO_GRUPO).map(([grupo, titulo]) => {
    const doGrupo = dicas.filter(dica => dica.g === grupo);
    return doGrupo.length > 0 && caixa(titulo, juntar(doGrupo.map(dica => linhaDeDica(dica, textoDa(dica)))));
  });
  const conteudo = juntar(grupos);
  return conteudo && `<div class="par">${conteudo}</div>`;
}

const NOTA_DAS_RECARGAS = '<p class="nota">Q, W e E no nível 1; R em cada nível. Sem contar aceleração.</p>';
function blocoDeRecargas({ recargas }) {
  if (!recargas.length) return '';
  const segundos = valores => [...new Set(valores)].map(valor => String(valor).replace('.', ',')).join('/');
  const linha = ({ cd, img, k, nome }) =>
    `<span title="${escapar(nome)}">${imagemDaHabilidade(img)}${k} ${segundos(cd)} s</span>`;
  const caixas = recargas.map(({ id, l: habilidades }) =>
    caixa(
      `Recargas de ${nomeDoCampeao(id)}`,
      `<div class="itens num">${juntar(habilidades.map(linha))}</div>${NOTA_DAS_RECARGAS}`,
    ),
  );
  return `<div class="par">${juntar(caixas)}</div>`;
}

const blocoDoOpgg = ({ dica, dicaEmIngles }) =>
  dica &&
  caixa(
    `Dica do OP.GG${dicaEmIngles ? ' (em inglês)' : ''}`,
    `<p ${dicaEmIngles ? 'lang="en"' : ''}>${escapar(dica)}</p>`,
  );

function blocoDeBans({ bans, id }) {
  if (!bans.length || estado.banindo) return '';
  const linhas = bans.map(
    ban =>
      `<span>${retrato(ban.id)}${nomeDoCampeao(ban.id)} <span class="fraco num">você vence ${porcentagem(ban.wr)}</span></span>`,
  );
  return caixa(`Bans que mais ajudam ${nomeDoCampeao(id)}`, `<div class="itens">${juntar(linhas)}</div>`);
}

const SEM_DICAS = '<p class="fraco">As dicas aparecem quando o time inimigo começar a escolher.</p>';
export function abaComoJogar(plano) {
  const conteudo = juntar(
    blocoDaRota(plano),
    blocoDeCenarios(plano),
    blocoDeDicas(plano),
    blocoDeRecargas(plano),
    blocoDoOpgg(plano),
    blocoDeBans(plano),
  );
  return conteudo || caixa('Como jogar', SEM_DICAS);
}
