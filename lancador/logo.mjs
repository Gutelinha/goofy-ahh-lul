// Desenha a logo uma vez só e gera public/logo.svg e lancador/logo.ico. Para mudar: edite as formas e rode "node lancador/logo.mjs".
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PASTA = import.meta.dirname;
const QUADRO = 256; // a logo é desenhada num quadro de 256 x 256
const CANTO = 60;
const FUNDO = '#3DDC84';
// Dois olhos esbugalhados, cada um olhando para um lado; quem vem depois fica por cima.
const CIRCULOS = [
  { x: 89, y: 136, raio: 53, cor: '#FFFFFF' },
  { x: 184, y: 118, raio: 38, cor: '#FFFFFF' },
  { x: 105, y: 152, raio: 25, cor: '#0E0F11' },
  { x: 173, y: 103, raio: 18, cor: '#0E0F11' },
];
const TAMANHOS = [16, 20, 24, 32, 40, 48, 64, 256];
const AMOSTRAS = 8; // 8 x 8 pontos por pixel, para a borda sair lisa
const CANAIS = 4; // RGBA

// ---------- SVG

function desenharSvg() {
  const circulos = CIRCULOS.map(
    ({ x, y, raio, cor }) => `<circle cx="${x}" cy="${y}" r="${raio}" fill="${cor}"/>`,
  );
  const fundo = `<rect width="${QUADRO}" height="${QUADRO}" rx="${CANTO}" fill="${FUNDO}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${QUADRO} ${QUADRO}">${fundo}${circulos.join('')}</svg>\n`;
}

// ---------- Pixels

const lerCor = hexadecimal => [1, 3, 5].map(inicio => parseInt(hexadecimal.slice(inicio, inicio + 2), 16));

// Cor do ponto no quadro, ou null fora do canto arredondado.
function corDoPonto(x, y) {
  const foraEmX = Math.max(CANTO - x, x - QUADRO + CANTO, 0);
  const foraEmY = Math.max(CANTO - y, y - QUADRO + CANTO, 0);
  if (foraEmX ** 2 + foraEmY ** 2 > CANTO ** 2) return null;
  const circulo = CIRCULOS.findLast(({ x: cx, y: cy, raio }) => (x - cx) ** 2 + (y - cy) ** 2 <= raio ** 2);
  return lerCor(circulo?.cor ?? FUNDO);
}

// Média das amostras do pixel: [vermelho, verde, azul, opacidade].
function corDoPixel(coluna, linha, passo) {
  const soma = [0, 0, 0];
  let pintadas = 0;
  for (let amostra = 0; amostra < AMOSTRAS ** 2; amostra++) {
    const x = (coluna * AMOSTRAS + (amostra % AMOSTRAS) + 0.5) * passo;
    const y = (linha * AMOSTRAS + Math.floor(amostra / AMOSTRAS) + 0.5) * passo;
    const cor = corDoPonto(x, y);
    if (!cor) continue;
    pintadas++;
    cor.forEach((valor, canal) => {
      soma[canal] += valor;
    });
  }
  if (!pintadas) return [0, 0, 0, 0];
  return [
    ...soma.map(valor => Math.round(valor / pintadas)),
    Math.round((255 * pintadas) / AMOSTRAS / AMOSTRAS),
  ];
}

// RGBA de cima para baixo.
function desenharPixels(lado) {
  const pixels = Buffer.alloc(lado * lado * CANAIS);
  const passo = QUADRO / lado / AMOSTRAS;
  for (let linha = 0; linha < lado; linha++) {
    for (let coluna = 0; coluna < lado; coluna++) {
      pixels.set(corDoPixel(coluna, linha, passo), (linha * lado + coluna) * CANAIS);
    }
  }
  return pixels;
}

// ---------- PNG

const ASSINATURA_PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const OITO_BITS_RGBA = [8, 6];

const inteiro32 = valor => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(valor);
  return bytes;
};
function blocoPng(tipo, dados) {
  const conteudo = Buffer.concat([Buffer.from(tipo), dados]);
  return Buffer.concat([inteiro32(dados.length), conteudo, inteiro32(zlib.crc32(conteudo))]);
}

function gerarPng(lado) {
  const pixels = desenharPixels(lado);
  const bytesPorLinha = lado * CANAIS;
  const semFiltro = Buffer.from([0]); // todo começo de linha diz o filtro usado
  const linhas = Array.from({ length: lado }, (_, linha) =>
    Buffer.concat([semFiltro, pixels.subarray(linha * bytesPorLinha, (linha + 1) * bytesPorLinha)]),
  );
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(lado, 0);
  cabecalho.writeUInt32BE(lado, 4);
  cabecalho.set(OITO_BITS_RGBA, 8);
  return Buffer.concat([
    ASSINATURA_PNG,
    blocoPng('IHDR', cabecalho),
    blocoPng('IDAT', zlib.deflateSync(Buffer.concat(linhas), { level: 9 })),
    blocoPng('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- BMP

const CABECALHO_BMP = 40;
const BITS_POR_PIXEL = 32;

// No ícone, o BMP vai de baixo para cima, em BGRA, seguido de uma máscara que aqui fica vazia.
function gerarBmp(lado) {
  const pixels = desenharPixels(lado);
  const cabecalho = Buffer.alloc(CABECALHO_BMP);
  cabecalho.writeUInt32LE(CABECALHO_BMP, 0);
  cabecalho.writeInt32LE(lado, 4);
  cabecalho.writeInt32LE(lado * 2, 8); // conta a imagem e a máscara
  cabecalho.writeUInt16LE(1, 12);
  cabecalho.writeUInt16LE(BITS_POR_PIXEL, 14);

  const corpo = Buffer.alloc(pixels.length);
  for (let pixel = 0; pixel < lado * lado; pixel++) {
    const coluna = pixel % lado;
    const linha = Math.floor(pixel / lado);
    const [vermelho, verde, azul, opacidade] = pixels.subarray(pixel * CANAIS);
    corpo.set([azul, verde, vermelho, opacidade], ((lado - 1 - linha) * lado + coluna) * CANAIS);
  }
  const mascara = Buffer.alloc(Math.ceil(lado / 32) * 4 * lado);
  return Buffer.concat([cabecalho, corpo, mascara]);
}

// ---------- Ícone

const CABECALHO_DO_ICONE = 6;
const ENTRADA_DO_ICONE = 16;

function gerarIcone() {
  // Tamanhos pequenos em BMP: o .NET do ícone perto do relógio não lê PNG neles.
  const imagens = TAMANHOS.map(lado => ({ lado, dados: lado === QUADRO ? gerarPng(lado) : gerarBmp(lado) }));
  const cabecalho = Buffer.alloc(CABECALHO_DO_ICONE + ENTRADA_DO_ICONE * imagens.length);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(imagens.length, 4);
  let posicaoDosDados = cabecalho.length;
  imagens.forEach(({ lado, dados }, indice) => {
    const entrada = CABECALHO_DO_ICONE + ENTRADA_DO_ICONE * indice;
    cabecalho.set([lado % 256, lado % 256], entrada); // 256 se escreve 0
    cabecalho.writeUInt16LE(1, entrada + 4);
    cabecalho.writeUInt16LE(BITS_POR_PIXEL, entrada + 6);
    cabecalho.writeUInt32LE(dados.length, entrada + 8);
    cabecalho.writeUInt32LE(posicaoDosDados, entrada + 12);
    posicaoDosDados += dados.length;
  });
  return Buffer.concat([cabecalho, ...imagens.map(imagem => imagem.dados)]);
}

fs.writeFileSync(path.join(PASTA, 'logo.ico'), gerarIcone());
fs.writeFileSync(path.join(PASTA, '..', 'public', 'logo.svg'), desenharSvg());
