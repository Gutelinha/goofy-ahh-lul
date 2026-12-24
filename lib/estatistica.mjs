// Contas usadas pelas recomendações.
export const somar = (lista, valorDe = valor => valor) =>
  lista.reduce((total, item) => total + valorDe(item), 0);
export const media = valores => somar(valores) / valores.length;
export const taxaDeVitoria = registro => registro.win / registro.play;

// Puxa amostra pequena para o valor esperado: 60% em 20 jogos não vence 53% em 5 mil.
export const encolher = (vitorias, jogos, esperado, peso) => (vitorias + peso * esperado) / (jogos + peso);

// Pesos medidos em 23/12/2026 (patch 16.24): variância real dos desvios, descontado o acaso.
// O confronto decide mais no topo e no meio do que na selva e no baixo.
// A sinergia selva-meio foi medida com poucos jogos por par: peso contido.
const PESOS = {
  top: { matchup: 500, sinergia: 3500, runas: 1000 },
  jungle: { matchup: 1600, sinergia: 1500, runas: 1000 },
  mid: { matchup: 800, sinergia: 1500, runas: 1000 },
  adc: { matchup: 1700, sinergia: 3000, runas: 1000 },
  support: { matchup: 1400, sinergia: 3000, runas: 800 },
};
export const pesosDaRota = rota => PESOS[rota] ?? PESOS.support;

// Curva: taxa de vitória por duração da partida. Até 25 min contra 30 a 40 min.
export function lerCurva(pontos) {
  const taxaAos = minutos => pontos?.find(([inicio]) => inicio === minutos)?.[1];
  const cedo = taxaAos(0);
  const faixasFinais = [taxaAos(30), taxaAos(35)];
  if (!cedo || !faixasFinais.every(Boolean)) return null;
  const tarde = media(faixasFinais);
  return { cedo, tarde, dif: tarde - cedo };
}

// Soma listas iguais de vários confrontos; a linha geral do campeão entra se tiver amostra maior.
export function juntarListas(listas, gerais, limite) {
  const porConteudo = new Map();
  const chaveDe = linha => [...linha.ids].sort((a, b) => a - b).join();
  for (const linha of listas.flat()) {
    const chave = chaveDe(linha);
    porConteudo.set(chave, { ...linha, play: (porConteudo.get(chave)?.play ?? 0) + linha.play });
  }
  for (const linha of gerais ?? []) {
    const chave = chaveDe(linha);
    if (!(porConteudo.get(chave)?.play > linha.play)) porConteudo.set(chave, linha);
  }
  return [...porConteudo.values()].sort((a, b) => b.play - a.play).slice(0, limite);
}
