// Qual janela do app vale: a última que o servidor abriu ou que avisou estar visível.
import { abrirTela } from './janela.mjs';

const VISTA_HA_POUCO_MS = 4000;
const TEMPO_PARA_CARREGAR_MS = 10_000;
const ANTIGA = -1;

let enderecoBase = '';
let abertaEm = 0; // também identifica a janela, pelo "t" do endereço
let vistaEm = 0;

export const definirEndereco = endereco => {
  enderecoBase = endereco;
};

export function mostrarTela() {
  abertaEm = Date.now();
  abrirTela(`${enderecoBase}/?t=${abertaEm}`);
}

// false: a janela que acabei de abrir ainda está carregando, então não abre outra.
export function abrirSePreciso() {
  const agora = Date.now();
  if (agora - vistaEm < VISTA_HA_POUCO_MS) return true;
  if (agora - abertaEm < TEMPO_PARA_CARREGAR_MS && vistaEm < abertaEm) return false;
  mostrarTela();
  return true;
}

// A página avisa se está visível; páginas antigas escondidas recebem ordem de fechar.
// Sem "rota" é página da versão anterior, que não vale como tela aberta.
export function registrarVisita(consulta) {
  const janela = consulta.has('rota') ? Number(consulta.get('t')) || 0 : ANTIGA;
  if (consulta.get('v') === '1' && janela >= abertaEm) vistaEm = Date.now();
  return { fechar: janela < abertaEm };
}
