// Cliente do servidor publico (MCP) do OP.GG: gratuito e sem chave.
const URL_OPGG = 'https://mcp-api.op.gg/mcp';
let seq = 0;

export async function ferramenta(name, args) {
  let erro;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(URL_OPGG, {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++seq, method: 'tools/call', params: { name, arguments: args } }),
      });
      if (!r.ok) throw new Error('OP.GG respondeu ' + r.status);
      const j = await r.json();
      if (j.error || j.result?.isError) throw new Error('OP.GG: ' + (j.error?.message ?? j.result.content?.[0]?.text ?? 'erro').slice(0, 200));
      return j.result.content.map(c => c.text).join('\n');
    } catch (e) { erro = e; await new Promise(ok => setTimeout(ok, 500 * (t + 1))); }
  }
  throw erro;
}

// Varias ferramentas respondem em formato compacto: "class X: a,b" + "X(1,"y",[...])".
export function lerCompacto(txt) {
  const classes = {};
  for (const m of txt.matchAll(/^class (\w+): (.*)$/gm)) classes[m[1]] = m[2].split(',').map(s => s.trim());
  const s = txt.slice(txt.search(/^\w+\(/m));
  let i = 0;
  const pular = () => { while (/\s/.test(s[i] ?? '')) i++; };
  const lista = fim => {
    const out = []; i++;
    for (;;) {
      pular();
      if (s[i] === undefined) throw new Error('resposta do OP.GG incompleta');
      if (s[i] === fim) { i++; return out; }
      if (s[i] === ',') { i++; continue; }
      out.push(valor());
    }
  };
  function valor() {
    pular();
    if (s[i] === '[') return lista(']');
    if (s[i] === '"') {
      let j = i + 1;
      while (s[j] !== '"') { if (s[j] === undefined) throw new Error('texto sem fim'); j += s[j] === '\\' ? 2 : 1; }
      const v = JSON.parse(s.slice(i, j + 1)); i = j + 1; return v;
    }
    const m = /^[\w.+-]+/.exec(s.slice(i, i + 80));
    if (!m) throw new Error('formato inesperado do OP.GG: ' + s.slice(i, i + 30));
    i += m[0].length;
    if (s[i] === '(') {
      const campos = classes[m[0]] ?? [], v = lista(')');
      return Object.fromEntries(campos.map((c, k) => [c, v[k]]));
    }
    if (/^(null|none)$/i.test(m[0])) return null;
    if (/^true$/i.test(m[0])) return true;
    if (/^false$/i.test(m[0])) return false;
    return Number(m[0]);
  }
  return valor();
}

export const nomeOpgg = n => n.toUpperCase().replace(/[&'.]/g, '').trim().replace(/\s+/g, '_');
