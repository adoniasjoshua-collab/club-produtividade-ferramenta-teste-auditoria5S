/**
 * Versão da aplicação, usada para versionar chaves de armazenamento.
 */
export const APP_VER = 'v1';

/**
 * @typedef {'U' | 'O' | 'L' | 'P' | 'D'} SensoCode
 */

/**
 * Single source of truth for Senso metadata.
 * @type {Object<SensoCode, {key: string, title: string, description: string}>}
 */
export const SENSO_META = {
    U: { key: "Utilizacao", title: "Utilização (Seiri)", description: "Remova o que não agrega valor ao ambiente." },
    O: { key: "Organizacao", title: "Organização (Seiton)", description: "Organize fluxos e materiais de forma intuitiva." },
    L: { key: "Limpeza", title: "Limpeza (Seiso)", description: "Mantenha o ambiente limpo e pronto para uso." },
    P: { key: "Padronizacao", title: "Padronização (Seiketsu)", description: "Padronize rotinas, símbolos e materiais." },
    D: { key: "Disciplina", title: "Disciplina (Shitsuke)", description: "Sustente os hábitos e cumpra as rotinas." },
};