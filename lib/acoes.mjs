// O que escreve no cliente do LoL. Só roda com um clique na página; nada aqui é chamado por tempo ou por mudança de fase.
import { acervo } from './atualizacao.mjs';
import { gravar, montar } from './conjunto.mjs';
import { erroHttp } from './erros.mjs';
import { aplicarRunas, usarFeiticos } from './lcu.mjs';
import { montarPlano } from './plano.mjs';
import { anotarTeclaDoFlash } from './preferencias.mjs';
import { perksValidos } from './runas.mjs';
import { arrumar, FEITICO, mesmoPar, teclaDoFlash } from './teclas.mjs';

const TAMANHO_DO_NOME = 25;

export async function aplicarPagina({ nome, principal, secundaria, perks }) {
  const pagina = { nome: String(nome ?? '').slice(0, TAMANHO_DO_NOME), principal, secundaria, perks };
  if (!acervo.base || !perksValidos(pagina, acervo.base.runas)) {
    throw erroHttp(400, 'Página de runas inválida.');
  }
  return aplicarRunas(pagina);
}

// A página manda [D, F] como mostrou; aqui o par tem de ser uma das opções do plano e o Flash fica na tecla em que está.
export async function trocarFeiticos(pedido) {
  const par = Array.isArray(pedido.feiticos) ? pedido.feiticos.map(Number) : [];
  const opcoes = (await montarPlano(pedido)).feiticos?.opcoes ?? [];
  const formatoCerto = par.length === 2 && par[0] !== par[1] && par.every(id => acervo.base.feiticos[id]);
  if (!formatoCerto || !opcoes.some(opcao => mesmoPar(opcao.ids, par))) {
    throw erroHttp(400, 'Estes feitiços não estão mais entre as opções. Escolha de novo.');
  }
  const escolher = (atual, rotaDoCliente) => {
    // Sem rota do cliente, quem está com Golpear pode ser o caçador: não tira sem a pessoa dizer a rota.
    const perdeGolpear = atual?.includes(FEITICO.golpear) && !par.includes(FEITICO.golpear);
    const podeSerSelva = rotaDoCliente === null || rotaDoCliente === 'jungle';
    if (perdeGolpear && podeSerSelva && !pedido.forcada) {
      throw erroHttp(400, 'Você está com Golpear. Clique na sua rota antes de trocar os feitiços.');
    }
    return arrumar(par, atual, teclaDoFlash(par)) ?? par;
  };
  const resultado = await usarFeiticos(escolher);
  await anotarTeclaDoFlash(teclaDoFlash(resultado.feiticos)).catch(() => {});
  return resultado;
}

export async function criarConjunto(pedido) {
  const plano = await montarPlano(pedido);
  const { champs, itensDoMapa, receitas } = acervo.base;
  const doMapa = new Set(itensDoMapa);
  const contexto = { rival: champs[plano.rival], receitas };
  return gravar(montar(plano, champs[plano.id], id => doMapa.has(id), contexto));
}
