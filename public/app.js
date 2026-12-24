// Início da página: liga os módulos entre si, os eventos e as consultas periódicas.
// A página só conversa com o servidor local; quem fala com o cliente do LoL é o servidor.
import { ligarAjustes } from './modulos/ajustes.js';
import { ligarBusca } from './modulos/busca.js';
import { ligarCliques } from './modulos/cliques.js';
import { lerDiario, ligarDiario } from './modulos/diario.js';
import { estado, ligarAcoes } from './modulos/estado.js';
import { $ } from './modulos/pagina.js';
import { consultarCliente, consultarStatus } from './modulos/sincronia.js';
import { desenharTela } from './modulos/tela.js';

const RELER_DIARIO_MS = 15_000;

const janelaVisivel = () => document.visibilityState === 'visible';

ligarAcoes({ desenhar: desenharTela, consultarStatus, consultarCliente });
ligarCliques();
ligarBusca();
ligarAjustes();
ligarDiario();

document.addEventListener('visibilitychange', () => {
  if (janelaVisivel()) consultarCliente();
});
setInterval(() => {
  const mostraDiario = estado.aba === 'diario' || !$('espera').hidden;
  if (janelaVisivel() && mostraDiario) lerDiario();
}, RELER_DIARIO_MS);

consultarStatus();
consultarCliente();
