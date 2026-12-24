// Formatação dos textos que vão para a tela.
const LISTA = new Intl.ListFormat('pt-BR');

export const listarNomes = campeoes => LISTA.format(campeoes.map(campeao => campeao.nome));
export const listarTresNomes = campeoes => listarNomes(campeoes.slice(0, 3));
export const porcentagem = valor => (valor * 100).toFixed(1).replace('.', ',') + '%';
export const comMaiuscula = texto => texto[0].toUpperCase() + texto.slice(1);
export const plural = (lista, singular, varios) => (lista.length > 1 ? varios : singular);
