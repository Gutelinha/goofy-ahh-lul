// O que a página pode pedir ao servidor: 'MÉTODO /caminho' -> função(corpo, consulta).
import { aplicarPagina, criarConjunto, trocarFeiticos } from './acoes.mjs';
import { acervo, lerPosicoes, lerSituacao, rotaPrincipal } from './atualizacao.mjs';
import * as diario from './diario.mjs';
import { definirInicio, inicioLigado } from './janela.mjs';
import { aceitarPartida } from './lcu.mjs';
import { montarPlano } from './plano.mjs';
import * as preferencias from './preferencias.mjs';
import { POSICOES } from './rotas.mjs';
import { analisar, buscarPerfil, lerSelecao } from './selecao.mjs';
import { registrarVisita } from './tela.mjs';

function lerBaseDaPagina() {
  const posicoes = lerPosicoes();
  const idsDaRota = rota => [rota, Object.keys(posicoes[rota]).map(Number)];
  return { ...acervo.base, porPosicao: Object.fromEntries(POSICOES.map(idsDaRota)) };
}

async function lerEstadoDaPagina(_corpo, consulta) {
  const { fechar } = registrarVisita(consulta);
  const selecao = await lerSelecao({
    rotaDaTela: consulta.get('rota'),
    rotaForcada: consulta.get('f') === '1',
  });
  return { ...selecao, fechar };
}

async function lerPreferencias() {
  const posicoes = lerPosicoes();
  return preferencias.ler(posicoes, (await buscarPerfil())?.maestria, await rotaPrincipal());
}

function encerrar() {
  setTimeout(() => process.exit(0), 300); // dá tempo de a resposta chegar à página
  return { ok: true };
}

export const criarRotas = versao => ({
  'GET /api/status': () => ({ app: versao, ...lerSituacao() }),
  'GET /api/base': lerBaseDaPagina,
  'GET /api/estado': lerEstadoDaPagina,
  'POST /api/analise': analisar,
  'POST /api/plano': montarPlano,

  'GET /api/diario': () => diario.ver(),
  'POST /api/diario': () => diario.coletarEVer(),

  'GET /api/preferencias': lerPreferencias,
  'POST /api/preferencias': mudancas => preferencias.salvar(mudancas, lerPosicoes()),
  'GET /api/inicio': () => ({ ligado: inicioLigado() }),
  'POST /api/inicio': ({ ligar }) => definirInicio(!!ligar),
  'POST /api/encerrar': encerrar,

  // Escritas no cliente do LoL
  'POST /api/aceitar': () => aceitarPartida(),
  'POST /api/feiticos': trocarFeiticos,
  'POST /api/runas': aplicarPagina,
  'POST /api/conjunto': criarConjunto,
});
