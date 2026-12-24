// Números, datas e textos do jeito que aparecem na tela.
// Com menos jogos que isso a porcentagem engana: "0,0%" pode ser um jogo só.
export const POUCOS_JOGOS = 30;
export const porcentagem = fracao => (fracao * 100).toFixed(1).replace('.', ',') + '%';
export const umaCasa = valor => valor.toFixed(1).replace('.', ',');
export const comSinal = valor => (valor > 0 ? '+' : '') + umaCasa(valor);
export const milhar = numero => numero.toLocaleString('pt-BR');
export const contagem = (quantidade, singular, plural) =>
  `${quantidade} ${quantidade === 1 ? singular : plural}`;
export const comMaiuscula = texto => (texto ? texto[0].toUpperCase() + texto.slice(1) : '');
export const arredondaParaZero = valor => umaCasa(Math.abs(valor)) === '0,0';

export function corDoSinal(valor) {
  if (valor > 0) return 'bom';
  return valor < 0 ? 'ruim' : '';
}

const DIA_E_MES = { day: '2-digit', month: '2-digit' };
export const diaEMes = data => new Date(data).toLocaleDateString('pt-BR', DIA_E_MES);
export const diaEHora = data =>
  new Date(data).toLocaleString('pt-BR', { ...DIA_E_MES, hour: '2-digit', minute: '2-digit' });
export const minutosESegundos = segundos =>
  `${Math.floor(segundos / 60)}min${String(segundos % 60).padStart(2, '0')}`;

const HORA_EM_MIN = 60;
const DIA_EM_MIN = 24 * HORA_EM_MIN;
const SEMANA_EM_MIN = 7 * DIA_EM_MIN;
export function haQuantoTempo(data) {
  const minutos = Math.max(0, Date.now() - data) / 60_000;
  if (minutos < HORA_EM_MIN) return `há ${Math.max(1, Math.round(minutos))} min`;
  if (minutos < DIA_EM_MIN) return `há ${contagem(Math.floor(minutos / HORA_EM_MIN), 'hora', 'horas')}`;
  if (minutos < SEMANA_EM_MIN) return `há ${contagem(Math.floor(minutos / DIA_EM_MIN), 'dia', 'dias')}`;
  return diaEMes(data);
}

export const patchCurto = patch => patch.split('.').slice(0, 2).join('.');
// Falha de rede do Node vem em inglês e sem contexto.
export const explicarFalha = erro =>
  /fetch failed|aborted|timeout/i.test(erro) ? 'sem resposta da internet' : String(erro).replace(/\.$/, '');

// AMA: abates e assistências por morte. Sem mortes, conta como uma.
export const notaAma = (abates, mortes, assistencias) =>
  ((abates + assistencias) / Math.max(1, mortes)).toFixed(2).replace('.', ',');
