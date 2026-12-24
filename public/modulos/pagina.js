// Ferramentas da página: elementos, HTML e conversa com o servidor.
export const $ = id => document.getElementById(id);

const escaparLetra = letra => `&#${letra.charCodeAt(0)};`;
export const escapar = texto => String(texto ?? '').replace(/[&<>"']/g, escaparLetra);

// Junta pedaços de HTML; o que for vazio, nulo ou falso fica de fora.
export const juntar = (...pedacos) => pedacos.flat().filter(Boolean).join('');

// Todo texto do plano mora numa caixa com título; nada fica solto no painel.
export const caixa = (titulo, corpo, classe = '') =>
  `<section class="caixa ${classe}">${titulo ? `<h3>${titulo}</h3>` : ''}${corpo}</section>`;

// Texto de apoio recolhido; lembra se estava aberto no próximo desenho.
const abertos = new Set();
export const recolhido = (id, titulo, corpo, classe = '') =>
  `<details class="${classe}" data-guarda="${id}" ${abertos.has(id) ? 'open' : ''}><summary>${titulo}</summary>${corpo}</details>`;
// "toggle" não sobe pela página: escuta na descida.
document.addEventListener(
  'toggle',
  ({ target: detalhes }) => {
    const id = detalhes.dataset?.guarda;
    if (!id) return;
    if (detalhes.open) abertos.add(id);
    else abertos.delete(id);
  },
  true,
);

function seletorDe(elemento) {
  if (elemento.id) return `#${elemento.id}`;
  return [...elemento.attributes]
    .filter(({ name }) => name.startsWith('data-'))
    .map(({ name, value }) => `[${name}="${CSS.escape(value)}"]`)
    .join('');
}

// Troca o conteúdo só quando muda e devolve o foco do teclado ao mesmo botão.
const desenhado = new WeakMap();
export function preencher(elemento, html) {
  if (desenhado.get(elemento) === html) return;
  const focado = document.activeElement;
  const seletor = focado !== elemento && elemento.contains(focado) ? seletorDe(focado) : '';
  desenhado.set(elemento, html);
  elemento.innerHTML = html;
  if (seletor) elemento.querySelector(seletor)?.focus({ preventScroll: true });
}

// Leitor de tela anuncia o que muda: só escreve quando o texto é outro.
export function escrever(elemento, texto) {
  if (elemento.textContent !== texto) elemento.textContent = texto;
}

// Com corpo, é POST. Erro de rede vem marcado com "rede", para a página saber que o programa fechou.
export async function chamarApi(rota, corpo) {
  const opcoes = corpo && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  };
  const resposta = await fetch(`/api/${rota}`, opcoes).catch(() => {
    throw Object.assign(new Error('O programa não respondeu.'), { rede: true });
  });
  const conteudo = await resposta.json();
  if (!resposta.ok) throw new Error(conteudo.erro);
  return conteudo;
}
