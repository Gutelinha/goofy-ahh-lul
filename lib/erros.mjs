// Erro que vira resposta HTTP com o status certo; a mensagem aparece na tela.
export const erroHttp = (status, mensagem) => Object.assign(new Error(mensagem), { status });
