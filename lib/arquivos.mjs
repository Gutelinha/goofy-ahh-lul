// Leitura e gravação de JSON em disco.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Grava ao lado e troca no fim: uma queda no meio não deixa o arquivo pela metade.
export async function gravarJson(arquivo, valor) {
  const temporario = `${arquivo}.${randomBytes(6).toString('hex')}.tmp`;
  await fs.mkdir(path.dirname(arquivo), { recursive: true });
  await fs.writeFile(temporario, JSON.stringify(valor));
  await fs.rename(temporario, arquivo);
}

// Arquivo ausente ou ilegível vale como "nada salvo".
export async function lerJson(arquivo) {
  try {
    return JSON.parse(await fs.readFile(arquivo, 'utf8'));
  } catch {
    return null;
  }
}

// Executa uma tarefa de cada vez, na ordem em que foram pedidas; a falha de uma não para as outras.
export function criarFila() {
  let ultima = Promise.resolve();
  return tarefa => {
    const atual = ultima.then(tarefa);
    ultima = atual.catch(() => {});
    return atual;
  };
}
