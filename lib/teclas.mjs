// Em que tecla fica cada feitico. Usado pelo servidor e pela pagina: o que se ve antes do clique e o que vai para o cliente.
export const FLASH = 4, SMITE = 11;
export const teclaDoFlash = atual => atual?.[0] === FLASH ? 'D' : atual?.[1] === FLASH ? 'F' : null;
export const mesmoPar = (a, b) => !!a && !!b && a.length === 2 && b.length === 2 && a.every(i => b.includes(i));

// par: os dois feiticos; atual: [D, F] do jogador agora, ou nada; tecla: 'D' ou 'F', onde ele usa o Flash quando nao da para ver.
// Devolve [D, F], ou null quando nao ha como saber e a tela precisa perguntar.
export function arrumar(par, atual, tecla) {
  if (mesmoPar(par, atual)) return [...atual];
  const por = (id, t) => { const outro = par.find(i => i !== id); return t === 'D' ? [id, outro] : [outro, id]; };
  if (par.includes(FLASH)) { const t = teclaDoFlash(atual) ?? tecla; return t === 'D' || t === 'F' ? por(FLASH, t) : null; }
  const comum = par.find(i => atual?.includes(i));
  return comum === undefined ? null : por(comum, atual[0] === comum ? 'D' : 'F');
}
