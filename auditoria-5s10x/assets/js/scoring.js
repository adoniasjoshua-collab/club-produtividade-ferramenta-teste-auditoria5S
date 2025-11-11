/**
 * Enumeração padronizada para as respostas do checklist.
 * @readonly
 * @enum {string}
 */
export const ANSWER_TYPES = Object.freeze({
    CONFORME: "C",
    ATENDE_PARCIALMENTE: "AP",
    NAO_CONFORME: "NC",
    NAO_SE_APLICA: "NA",
});

/**
 * Mapeamento de pontuação para cada tipo de resposta.
 * @type {Object<ANSWER_TYPES, number>}
 */
const SCORE_MAP = {
    [ANSWER_TYPES.CONFORME]: 3,
    [ANSWER_TYPES.ATENDE_PARCIALMENTE]: 1,
    [ANSWER_TYPES.NAO_CONFORME]: 0,
};

/**
 * Níveis de maturidade e suas faixas de pontuação.
 * @readonly
 */
export const MATURITY_LEVELS = Object.freeze({
    M4: { level: "M4", label: "Excelente", min: 85, emoji: "🟢" },
    M3: { level: "M3", label: "Avançado", min: 70, emoji: "🟡" },
    M2: { level: "M2", label: "Regular", min: 50, emoji: "🟠" },
    M1: { level: "M1", label: "Crítico", min: 0, emoji: "🔴" },
});

/**
 * Calcula a pontuação para uma única pergunta.
 * @param {string} resposta - Um valor de ANSWER_TYPES.
 * @param {number} [peso=1] - O peso da pergunta.
 * @returns {number | null} A pontuação calculada ou null se não aplicável.
 */
export function scorePergunta(resposta, peso = 1) {
    if (resposta === ANSWER_TYPES.NAO_SE_APLICA) {
        return null;
    }
    const baseScore = SCORE_MAP[resposta] ?? 0;
    return baseScore * peso;
}

/**
 * Calcula a pontuação consolidada para um Senso.
 * [MODIFICADO] A lógica foi atualizada para calcular uma média ponderada precisa,
 * ignorando itens "Não se Aplica" e garantindo que a divisão por zero não ocorra.
 * @param {Array<{resposta: string, peso: number}>} perguntas - Lista de perguntas do senso.
 * @returns {{pontosObtidos: number, pontosPossiveis: number, scorePercentual: number | null}}
 */
export function scoreSenso(perguntas) {
    const perguntasValidas = perguntas.filter((p) => p.resposta !== ANSWER_TYPES.NAO_SE_APLICA);
 
    if (perguntasValidas.length === 0) {
        return { pontosObtidos: 0, pontosPossiveis: 0, scorePercentual: null };
    }
 
    const pontosObtidos = perguntasValidas.reduce((acc, p) => acc + scorePergunta(p.resposta, p.peso), 0);
    // O total de pontos possíveis é a soma do score máximo (3) multiplicado pelo peso de cada pergunta válida.
    const pontosPossiveis = perguntasValidas.reduce((acc, p) => acc + (SCORE_MAP[ANSWER_TYPES.CONFORME] * p.peso), 0);
 
    // Calcula o score percentual. Se não houver pontos possíveis, o score é 0.
    const scorePercentual = pontosPossiveis > 0 ? (pontosObtidos / pontosPossiveis) * 100 : 0;
 
    return {
        pontosObtidos,
        pontosPossiveis,
        scorePercentual: Math.round(scorePercentual),
    };
}

/**
 * Calcula a maturidade geral da auditoria.
 * [MODIFICADO] A lógica foi aprimorada para usar a média dos scores dos sensos avaliados,
 * mantendo a regra de negócio de penalidade por itens críticos.
 * @param {Array<{score: number | null, perguntas: Array<{resposta: string, critico: boolean}>}>} sensos
 * @returns {{mediaGeral: number, maturidade: object, hasCriticalNC: boolean}}
 */
export function scoreGeral(sensos) {
    const sensosAvaliados = sensos.filter((s) => s.score !== null);
 
    if (sensosAvaliados.length === 0) {
        return { mediaGeral: 0, maturidade: MATURITY_LEVELS.M1, hasCriticalNC: false };
    }
 
    // A média geral é a média aritmética dos scores percentuais dos sensos que foram avaliados.
    const mediaGeral = sensosAvaliados.reduce((acc, s) => acc + s.score, 0) / sensosAvaliados.length;
 
    // Verifica se algum item crítico foi marcado como "Não Conforme".
    const hasCriticalNC = sensos.some((s) =>
        s.perguntas.some((p) => p.critico && p.resposta === ANSWER_TYPES.NAO_CONFORME)
    );
 
    let maturidadeFinal =
        Object.values(MATURITY_LEVELS).find((level) => mediaGeral >= level.min) || MATURITY_LEVELS.M1;
 
    // Aplica penalidade de criticidade
    if (hasCriticalNC && (maturidadeFinal === MATURITY_LEVELS.M4 || maturidadeFinal === MATURITY_LEVELS.M3)) {
        maturidadeFinal = MATURITY_LEVELS.M2;
    }

    return {
        mediaGeral: Math.round(mediaGeral),
        maturidade: maturidadeFinal,
        hasCriticalNC,
    };
}

/**
 * Gera uma explicação textual amigável sobre como a pontuação é calculada.
 * @returns {string}
 */
export function explainScoring() {
    return `
        <h4>Como a pontuação é calculada?</h4>
        <p>A pontuação de cada Senso é a média percentual das respostas válidas (excluindo "Não se Aplica").</p>
        <ul>
            <li><strong>Conforme (C):</strong> 3 pontos</li>
            <li><strong>Atende Parcialmente (AP):</strong> 1 ponto</li>
            <li><strong>Não Conforme (NC):</strong> 0 pontos</li>
        </ul>
        <p>A maturidade geral é a média das pontuações dos Sensos, classificada em 4 níveis (M1 a M4).</p>
        <p><strong>Atenção:</strong> Se uma pergunta crítica for marcada como "Não Conforme", a maturidade final será rebaixada para "Regular" (M2), no máximo, para garantir que pontos críticos sejam tratados.</p>
    `;
}