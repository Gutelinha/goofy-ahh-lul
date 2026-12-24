// Servidor local do goofy ahh lul: entrega a página e responde à API, só para esta máquina.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { criarRotas } from './lib/api.mjs';
import { anotarUso, manterAtualizado } from './lib/atualizacao.mjs';
import { vigiar as vigiarDiario } from './lib/diario.mjs';
import { erroHttp } from './lib/erros.mjs';
import { vigiarSelecao } from './lib/janela.mjs';
import { querAbrirNaPartida } from './lib/preferencias.mjs';
import { abrirSePreciso, definirEndereco, mostrarTela } from './lib/tela.mjs';

const PORTA = Number(process.env.PORTA) || 4747;
const ENDERECO = `http://localhost:${PORTA}`;
const HOSTS = [`127.0.0.1:${PORTA}`, `localhost:${PORTA}`];
const TAMANHO_MAXIMO_DO_PEDIDO = 20_000;
const TIPO_JSON = 'application/json';
const ABRIR_JANELA = process.argv.includes('--abrir');

// Só estes arquivos saem para a página: a lista fica pronta ao iniciar e nenhum caminho é montado a partir da URL.
const ARQUIVOS = {
  '/': { arquivo: 'public/index.html', tipo: 'text/html' },
  '/estilo.css': { arquivo: 'public/estilo.css', tipo: 'text/css' },
  '/logo.svg': { arquivo: 'public/logo.svg', tipo: 'image/svg+xml' },
  '/fontes/titulo.woff2': { arquivo: 'public/fontes/titulo.woff2', tipo: 'font/woff2' },
  '/fontes/texto.woff2': { arquivo: 'public/fontes/texto.woff2', tipo: 'font/woff2' },
};
const nomesDosModulos = await fs.readdir(path.join(import.meta.dirname, 'public/modulos'));
const MODULOS_DA_PAGINA = ['public/app.js', ...nomesDosModulos.map(nome => `public/modulos/${nome}`)];
const MODULOS_COMPARTILHADOS = ['lib/fases.mjs', 'lib/rotas.mjs', 'lib/teclas.mjs'];
for (const arquivo of MODULOS_DA_PAGINA) {
  ARQUIVOS[arquivo.replace('public', '')] = { arquivo, tipo: 'text/javascript' };
}
for (const arquivo of MODULOS_COMPARTILHADOS) {
  ARQUIVOS[arquivo.replace('lib', '')] = { arquivo, tipo: 'text/javascript' };
}

const { version: versao } = JSON.parse(
  await fs.readFile(path.join(import.meta.dirname, 'package.json'), 'utf8'),
);
const rotas = criarRotas(versao);

// Só esta máquina e só esta página: outro site aberto no navegador não mexe nas suas runas.
function vemDaPagina({ headers: { host, origin } }) {
  return HOSTS.includes(host) && (!origin || HOSTS.some(permitido => origin === `http://${permitido}`));
}

async function lerCorpo(requisicao) {
  if (requisicao.method !== 'POST') return {};
  if (!requisicao.headers['content-type']?.startsWith(TIPO_JSON)) throw erroHttp(415, 'envie JSON');
  let texto = '';
  for await (const pedaco of requisicao) {
    texto += pedaco;
    if (texto.length > TAMANHO_MAXIMO_DO_PEDIDO) throw erroHttp(413, 'grande demais');
  }
  try {
    return JSON.parse(texto) ?? {};
  } catch {
    throw erroHttp(400, 'JSON inválido');
  }
}

async function responderApi(requisicao, caminho, consulta) {
  const responder = rotas[`${requisicao.method} ${caminho}`];
  if (!responder) throw erroHttp(404, 'não existe');
  anotarUso();
  const corpo = await lerCorpo(requisicao);
  return responder(corpo, new URLSearchParams(consulta));
}

async function atender(requisicao, resposta) {
  const enviar = (status, conteudo, tipo) => {
    resposta.writeHead(status, { 'Content-Type': `${tipo}; charset=utf-8`, 'Cache-Control': 'no-store' });
    resposta.end(conteudo);
  };
  const enviarJson = (status, valor) => enviar(status, JSON.stringify(valor), TIPO_JSON);

  try {
    if (!vemDaPagina(requisicao)) throw erroHttp(403, 'origem não permitida');
    const [caminho, consulta = ''] = requisicao.url.split('?');
    if (requisicao.method === 'GET' && Object.hasOwn(ARQUIVOS, caminho)) {
      const { arquivo, tipo } = ARQUIVOS[caminho];
      enviar(200, await fs.readFile(path.join(import.meta.dirname, arquivo)), tipo);
      return;
    }
    enviarJson(200, await responderApi(requisicao, caminho, consulta));
  } catch (erro) {
    const status = erro.status >= 400 && erro.status < 600 ? erro.status : 500;
    enviarJson(status, { erro: erro.message });
  }
}

definirEndereco(ENDERECO);
const servidor = http.createServer(atender);
servidor.on('error', erro => {
  if (erro.code !== 'EADDRINUSE') {
    console.error(erro.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Já está aberto em ${ENDERECO}`);
  if (ABRIR_JANELA) mostrarTela();
});
servidor.listen(PORTA, '127.0.0.1', () => {
  console.log(`goofy ahh lul em ${ENDERECO}`);
  if (ABRIR_JANELA) mostrarTela();
  vigiarSelecao(abrirSePreciso, querAbrirNaPartida);
  vigiarDiario();
  manterAtualizado();
});
