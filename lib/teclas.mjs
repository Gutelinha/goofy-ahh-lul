// Em que tecla fica cada feitiço. Usado pelo servidor e pela página: o que se vê antes do clique é o que vai para o cliente.
export const FEITICO = {
  limpar: 1,
  exaustao: 3,
  flash: 4,
  fantasma: 6,
  golpear: 11,
  incendiar: 14,
  barreira: 21,
};

// Um par é sempre [feitiço no D, feitiço no F].
export function teclaDoFlash(par) {
  if (par?.[0] === FEITICO.flash) return 'D';
  if (par?.[1] === FEITICO.flash) return 'F';
  return null;
}

export const mesmoPar = (parA, parB) =>
  !!parA && !!parB && parA.length === 2 && parB.length === 2 && parA.every(id => parB.includes(id));

export function porNaTecla(par, id, tecla) {
  const outro = par.find(feitico => feitico !== id);
  return tecla === 'D' ? [id, outro] : [outro, id];
}

// desejado: os dois feitiços; atual: [D, F] do jogador agora, ou nada; teclaPreferida: 'D' ou 'F', onde ele usa o Flash quando não dá para ver.
// Devolve [D, F], ou null quando não há como saber e a tela precisa perguntar.
export function arrumar(desejado, atual, teclaPreferida) {
  if (mesmoPar(desejado, atual)) return [...atual];
  if (desejado.includes(FEITICO.flash)) {
    const tecla = teclaDoFlash(atual) ?? teclaPreferida;
    return tecla === 'D' || tecla === 'F' ? porNaTecla(desejado, FEITICO.flash, tecla) : null;
  }
  const emComum = desejado.find(id => atual?.includes(id));
  return emComum === undefined ? null : porNaTecla(desejado, emComum, atual[0] === emComum ? 'D' : 'F');
}
