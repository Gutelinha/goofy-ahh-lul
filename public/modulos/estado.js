// Tudo o que a página sabe agora. Os módulos leem e mudam este objeto e depois chamam desenhar().
export const compVazia = () => ({ aliados: {}, inimigos: {}, bans: [] });

export const estado = {
  // Vindo do servidor
  base: null, // campeões, runas, itens e feitiços do patch
  runasPorId: {},
  preferencias: null, // rota principal, trio de cada rota e ajustes
  status: null, // última resposta de /api/status
  cliente: null, // última resposta de /api/estado
  falhasDeRede: 0, // seguidas

  // O que está na tela
  aba: 'partida', // ou 'diario'
  modo: null, // seleção fora do cliente: 'manual', 'rever' ou nada
  aoVivo: false, // seleção de verdade em andamento
  aceite: null, // último pedido de aceite: { indo } ou { mensagem }

  // Seleção
  comp: compVazia(),
  compManual: { comp: null, rota: null },
  ultimaSelecao: null, // a última de verdade, para rever
  rota: 'support',
  rotaForcada: false, // a pessoa trocou na tela a rota que o cliente informou
  trio: [],
  usarTrio: false,
  banindo: false,
  travado: false,
  rivalCorrigido: null, // "este é o meu adversário"

  // Análise da comp
  picks: [],
  alertasGerais: [],
  bansDoTrio: [],
  erroDosPicks: '',
  analisado: false,
  temPerfil: false,
  foco: null, // campeão cujo plano está aberto
  focoManual: false,
  verMaisPicks: false,
  verMaisAlertas: false,
  verOutrasOpcoes: false,

  // Plano do campeão em foco
  plano: null,
  erroDoPlano: '',
  abaDoPlano: 'runas',
  opcaoDeRunas: 0,
  trocasDeRunas: {}, // índice da runa -> runa posta no lugar
  aplicacaoDeRunas: null, // último pedido: { chave, indo, ok, mensagem }
  feiticoEscolhido: null, // { idCampeao, ids } escolhido à mão
  teclaRespondida: null, // 'D' ou 'F', quando não dá para saber
  trocaDeFeiticos: null, // último pedido: { ids, indo, mensagem }
  envioDeItens: null, // último pedido: { plano, indo, ok, mensagem }

  // Diário
  diario: null,
  rotaDoDiario: 'support',
};

// O que qualquer módulo pode pedir sem conhecer quem executa; app.js liga cada ação ao iniciar.
let acoes = null;
export const ligarAcoes = novas => {
  acoes = novas;
};
export const desenhar = () => acoes.desenhar();
export const consultarStatus = () => acoes.consultarStatus();
export const consultarCliente = () => acoes.consultarCliente();

// ---------- Leituras derivadas

export const rotaPrincipal = () => estado.preferencias?.principal ?? 'support';
export const meuCampeao = () => estado.comp.aliados[estado.rota];
export const temCampeao = comp =>
  !!comp && Object.keys(comp.aliados).length + Object.keys(comp.inimigos).length > 0;
export const programaFechado = () => estado.falhasDeRede >= 2;
export const revendo = () => !estado.aoVivo && estado.modo === 'rever';
export const montandoAMao = () => !estado.aoVivo && estado.modo === 'manual';

export const picksDoTrio = () => estado.picks.filter(pick => estado.trio.includes(pick.id));
// Com o trio ligado, só os seus três disputam; se nenhum estiver livre, volta à lista geral.
export function picksVisiveis() {
  const doTrio = estado.usarTrio ? picksDoTrio() : [];
  return doTrio.length ? doTrio : estado.picks;
}
// O plano só abre com um campeão seu na comp ou quando você clica numa opção para espiar.
export const planoAberto = () => !!meuCampeao() || estado.focoManual;
