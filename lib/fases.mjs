// Fases do cliente do LoL que o app precisa reconhecer. Usado pelo servidor e pela página.
export const PARTIDA_ENCONTRADA = 'ReadyCheck';
export const SELECAO = 'ChampSelect';
export const EM_JOGO = ['GameStart', 'InProgress', 'Reconnect'];
export const FIM_DE_JOGO = ['WaitForStats', 'PreEndOfGame', 'EndOfGame'];
