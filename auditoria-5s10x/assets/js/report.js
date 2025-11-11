const resumoContainer = document.querySelector("[data-resumo]");
const overallCard = document.getElementById("overallCard");
const printOnlySummary = document.getElementById("print-exec-summary"); // [NOVO]
const explanationDiv = document.getElementById("explanation");
const feedbackDiv = document.getElementById("feedback");
const graficoWrapper = document.querySelector("[data-grafico]");
const LOCAL_STORAGE_KEY = "auditoriaResultados";
let graficoSensos;
let pieChartInstance = null;

const valueLabelsPlugin = {
    id: "valueLabels",
    afterDatasetsDraw(chart) {
        const pluginOpts = chart.config.options?.plugins?.valueLabels;
        if (!pluginOpts) return;
        const { ctx } = chart;
        ctx.save();
        const meta = chart.getDatasetMeta(0);
        meta.data.forEach((bar, index) => {
            const valor = chart.data.datasets[0].data[index];
            if (typeof valor !== "number") return;
            const position = bar.tooltipPosition(); // Posição do topo da barra
            ctx.font = `${pluginOpts.font?.weight || "600"} ${pluginOpts.font?.size || 12}px ${
                pluginOpts.font?.family || "Inter, sans-serif"
            }`;
            ctx.fillStyle = pluginOpts.color || "#0f172a";
            ctx.textAlign = "center";
            ctx.fillText(valor.toFixed(1), position.x, position.y - 6);
        });
        ctx.restore();
    },
};

if (typeof Chart !== "undefined") {
    Chart.register(valueLabelsPlugin);
}

document.querySelector("[data-print]")?.addEventListener("click", () => window.print());

// [NOVO] Adiciona o botão e o evento para o Plano de Ação.
adicionarBotaoPlanoDeAcao();

// [NOVO] Armazena os dados do relatório para uso na impressão.
let reportDataForPrint = null;

initReport();

import { scoreSenso, scoreGeral, explainScoring } from "./scoring.js";
import { SENSO_META, APP_VER } from "./constants.js";
import { loadData } from "./dataLoader.js";

async function initReport() {
    // [MODIFICADO] Carrega o registro completo da auditoria, não apenas respostas e setor.
    const auditRecord = await carregarFonteDeDados();

    if (!auditRecord || !auditRecord.questions?.length) {
        if (resumoContainer) resumoContainer.textContent = "Nenhuma resposta encontrada. Volte para a auditoria.";
        return;
    }

    const { questions: respostas, setor, auditor, responsavel, timestamp } = auditRecord;
    const setorResolvido = await resolverSetor(setor);
    const perguntas = await loadData(`assets/data/perguntas_${setorResolvido}.json`);

    const { sensos, maturidadeGeral } = processarResultados(perguntas, respostas);

    renderCardResultado(maturidadeGeral);
    // [NOVO] Armazena os dados para a função de impressão.
    reportDataForPrint = { sensos, mediaGeral: maturidadeGeral.mediaGeral };

    renderResumo(sensos);
    renderizarGrafico(sensos);
    renderPieChart(sensos, maturidadeGeral.mediaGeral); // [NOVO] Renderiza o gráfico de pizza.
    if (explanationDiv) explanationDiv.innerHTML = explainScoring();

    // [NOVO] Renderiza o cabeçalho de metadados com os dados da auditoria.
    renderizarMetaHeader(auditRecord);

    // Limpa os dados da auditoria para garantir que uma nova sessão comece do zero
    // [MODIFICADO] Limpa a chave de auditoria dinâmica correta.
    const auditKey = getAuditKey();
    // sessionStorage.removeItem("auditoria-contexto"); // [REMOVIDO] Não limpar o contexto aqui, pois é necessário para o Plano de Ação.
}

// [NOVO] Função para criar e injetar o botão do Plano de Ação.
function adicionarBotaoPlanoDeAcao() {
    const actionsContainer = document.querySelector(".nav-actions");
    if (!actionsContainer) return;

    const btnPlanoAcao = document.createElement("button");
    btnPlanoAcao.id = "btnPlanoDeAcao";
    btnPlanoAcao.className = "btn btn-primary"; // Classe para destaque
    btnPlanoAcao.textContent = "Gerar Plano de Ação";

    btnPlanoAcao.addEventListener("click", () => {
        window.location.href = "plano-de-acao.html";
    });
    actionsContainer.appendChild(btnPlanoAcao);
}

// [MODIFICADO] Função para preencher o cabeçalho de metadados com base na nova estrutura HTML.
function renderizarMetaHeader(meta) {
    // Usa os dados do auditRecord para preencher os campos.
    // [RESPONSAVEL-PATCH] Unifica a renderização de todos os campos do cabeçalho,
    // lendo diretamente do objeto de contexto da auditoria.
    // A propriedade 'cargo' contém o valor do campo "Responsável".
    document.getElementById("metaAuditor").textContent = meta.auditor || "Não informado";
    document.getElementById("metaResponsible").textContent = meta.cargo || '—';
    // [LOCAL-PATCH] O campo "Local | Empresa auditada" é lido da propriedade 'area',
    // que é como ele é salvo no formulário inicial.
    document.getElementById("metaArea").textContent = meta.area || '—';
    document.getElementById("metaDate").textContent = meta.timestamp ? formatarData(meta.timestamp) : "Não informada";
}

// [NOVO] Utilitário para formatar a data da auditoria.
function formatarData(timestamp) {
    if (!timestamp) return "";
    try {
        // Garante que a data seja válida antes de formatar
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        }).format(new Date(timestamp));
    } catch (e) {
        console.error("Erro ao formatar data:", e);
        return "Data inválida";
    }
}

// [NOVO] Função para obter a chave de armazenamento dinâmico usada na auditoria.
function getAuditKey() {
    const contexto = JSON.parse(sessionStorage.getItem("auditoria-contexto") || "{}");
    const auditor = (contexto.auditor || '').trim();
    const area = (contexto.area || '').trim();
    const seed = (auditor || 'auditor') + '|' + (area || 'area');
    return `AUDIT_5S_STATE_${APP_VER}::${seed}`;
}

// [NOVO] Constrói o objeto `auditRecord` a partir das respostas salvas pelo patch de persistência.
function buildAuditRecord(savedAnswers, contexto) {
    if (!savedAnswers || Object.keys(savedAnswers).length === 0) {
        return null;
    }

    const questions = Object.entries(savedAnswers).map(([name, answer]) => {
        const itemId = name.replace('resposta-', ''); // ex: "resposta-U1" -> "U1"
        const sensoCode = itemId.charAt(0);

        // Os atributos `critico` e `peso` não estão no estado salvo,
        // mas a lógica de pontuação não depende deles diretamente aqui.
        // O importante é ter id, senso e a resposta (answer).
        return {
            id: itemId,
            senso: sensoCode,
            answer: answer,
            critico: false, // Valor padrão seguro
            peso: 1,        // Valor padrão seguro
        };
    });

    return {
        ...contexto,
        timestamp: Date.now(),
        questions: questions,
    };
}

async function carregarFonteDeDados() {
    // [MODIFICADO] Carrega os dados da chave de auditoria dinâmica correta.
    const auditKey = getAuditKey();
    const savedAnswers = JSON.parse(localStorage.getItem(auditKey) || "null");
    const contexto = JSON.parse(sessionStorage.getItem("auditoria-contexto") || "{}");
    // Constrói o objeto `auditRecord` que o resto do script espera.
    return buildAuditRecord(savedAnswers, contexto); // A função buildAuditRecord já mescla o contexto.
}

async function resolverSetor(preferido) {
    let setorValido = preferido || "montagem";
    try {
        const setores = await loadData("assets/data/ramos_atividade.json");
        if (!setores.some((setor) => setor.id === setorValido)) {
            setorValido = setores[0]?.id || setorValido;
        }
    } catch (error) {
        console.warn("Não foi possível validar o setor. Mantendo fallback padrão.", error);
    }
    return setorValido;
}

function processarResultados(todosOsItens, respostas) {
    // [CORRIGIDO] A lógica de processamento foi ajustada para agrupar as perguntas corretamente.
    // O filtro agora usa o 'código' do senso (ex: 'U' para Utilização) em vez do nome completo,
    // alinhando-se à forma como os dados são salvos no `auditRecord`.
    // Isso garante que cada senso receba suas perguntas correspondentes e a pontuação seja calculada corretamente.
    const sensos = Object.entries(SENSO_META).map(([code, meta], index) => {
        const perguntasDoSenso = respostas
            .filter(q => q.senso === code)
            .map(q => ({ ...q, resposta: q.answer || "NC", peso: q.weight || 1, critico: q.critico || false }));
        const resultadoSenso = scoreSenso(perguntasDoSenso); 
        // Normaliza o nome do senso, removendo caracteres invisíveis.
        const nomeLimpo = meta.title.replace(/\u200B/g, ''); 
        
        // [NOVO] Recupera a anotação do senso correspondente do localStorage.
        const sensoId = `senso${index + 1}`;
        const anotacao = localStorage.getItem(`sensoText-${sensoId}`) || "";

        return {
            nome: nomeLimpo,
            score: Number(resultadoSenso.scorePercentual) || 0,
            perguntas: perguntasDoSenso,
            pontosObtidos: resultadoSenso.pontosObtidos,
            pontosPossiveis: resultadoSenso.pontosPossiveis,
            anotacao: anotacao, // Adiciona a anotação ao objeto do senso.
        };
    });

    const maturidadeGeral = scoreGeral(sensos);
    return { sensos, maturidadeGeral };
}

function renderResumo(resultados) {
    if (!resumoContainer) return;
    resumoContainer.innerHTML = criarResumo(resultados);
}

function criarResumo(resultados) {
    return resultados
        .map((senso) => {
            const nivelInfo = obterNivelPorScore(senso.score);
            const scoreFormatado = senso.score !== null ? `${senso.score}%` : "Sem Avaliação";
            
            // [NOVO] Renderiza a seção de anotações apenas se houver texto.
            const anotacaoHtml = senso.anotacao 
                ? `
                <details class="anotacoes">
                    <summary>Ver Anotações</summary>
                    <p>${senso.anotacao.replace(/\n/g, '<br>')}</p>
                </details>` 
                : "";

            return `
                <article class="score-card ${nivelInfo.classe}">
                    <header>
                        <h3>${nivelInfo.emoji} ${senso.nome}</h3>
                        <span>${scoreFormatado}</span>
                    </header>
                    <p>${descricaoNivel(nivelInfo.label)}</p>
                    ${anotacaoHtml}
                </article>`;
        })
        .join("");
}

function renderizarGrafico(resultados) {
    if (!graficoWrapper || typeof Chart === "undefined") return;

    let canvas = document.getElementById("chartSenso");
    if (!canvas) {
        graficoWrapper.innerHTML = '<canvas id="chartSenso" aria-label="Gráfico de barras dos sensos"></canvas>';
        canvas = document.getElementById("chartSenso");
    }

    const labels = resultados.map((r) => r.nome);
    const dados = resultados.map((r) => r.score);
    const cores = dados.map((valor) => obterNivelPorScore(valor).corHex);

    if (graficoSensos) graficoSensos.destroy();

    graficoSensos = new Chart(canvas.getContext("2d"), {
        type: "bar",
        data: { labels, datasets: [{ label: "Pontuação por Senso", data: dados, backgroundColor: cores, borderRadius: 8 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false, // [NOVO] Permite que o gráfico não mantenha a proporção original.
            layout: { // [NOVO] Adiciona padding ao layout do gráfico.
                padding: {
                    top: 24 // [NOVO] Espaço extra no topo para evitar corte de rótulos.
                }
            },
            plugins: { legend: { display: false }, tooltip: { enabled: true }, valueLabels: { color: "#0f172a", font: { weight: "600", size: 12 } } }, // [MANTIDO] Plugins existentes.
            scales: {
                y: {
                    beginAtZero: true, // [NOVO] Garante que a escala comece em zero.
                    max: 150, // [MODIFICADO] Aumenta a escala máxima para 150%.
                    suggestedMax: 150, // [NOVO] Sugere um máximo para a escala.
                    ticks: { callback: (value) => `${value}%` }, // [MANTIDO] Formato de porcentagem.
                    grid: { drawBorder: false } // [NOVO] Remove a borda da grade para um visual mais limpo.
                },
                x: { // [NOVO] Configurações para o eixo X.
                    grid: { display: false } // [NOVO] Remove as linhas de grade do eixo X.
                }
            },
        },
    });
}

// [NOVO] Renderiza o gráfico de pizza (doughnut) com a distribuição dos pontos.
function renderPieChart(sensos, mediaGeral) {
    const el = document.getElementById('chart-pie');
    if (!el) return;

    if (pieChartInstance?.destroy) pieChartInstance.destroy();

    const labels = Object.values(SENSO_META).map(m => m.title.replace(/\u200B/g, ''));
    const abbr = Object.keys(SENSO_META);
    const obtained = sensos.map(s => Math.max(0, s.pontosObtidos || 0));
    const scores = sensos.map(s => (typeof s.score === 'number' ? s.score : null));
    const totalObtained = obtained.reduce((a, b) => a + b, 0);
    const dataValues = totalObtained > 0 ? obtained : [1, 0, 0, 0, 0]; // Evita gráfico vazio

    // Plugin para a etiqueta central com a pontuação geral.
    const CenterLabel = {
        id: 'centerLabel',
        afterDraw(chart) {
            const { ctx } = chart;
            const meta = chart.getDatasetMeta(0);
            if (!meta?.data?.length) return;
            const { x, y } = meta.data[0];
            const txt = (typeof mediaGeral === 'number') ? `${mediaGeral.toFixed(0)}%` : '—';
            ctx.save();
            ctx.font = '600 16px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
            ctx.fillStyle = '#222';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, x, y);
            ctx.restore();
        }
    };

    // Plugin para as etiquetas nas fatias do gráfico.
    const SliceLabels = {
        id: 'sliceLabels',
        afterDatasetsDraw(chart) {
            const { ctx, data } = chart;
            const meta = chart.getDatasetMeta(0);
            const vals = data.datasets[0].data.map(v => Number(v || 0));
            const total = vals.reduce((a, b) => a + b, 0);
            if (!total) return;
            ctx.save();
            ctx.font = '600 11px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
            ctx.fillStyle = '#222';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            vals.forEach((v, i) => {
                const pct = (v / total) * 100;
                if (pct < 6 || !meta.data[i]) return;
                const arc = meta.data[i];
                const angle = (arc.startAngle + arc.endAngle) / 2;
                const r = (arc.outerRadius + arc.innerRadius) / 2 + 12;
                const lx = arc.x + Math.cos(angle) * r;
                const ly = arc.y + Math.sin(angle) * r;
                ctx.fillText(`${abbr[i]} ${pct.toFixed(0)}%`, lx, ly);
            });
            ctx.restore();
        }
    };

    pieChartInstance = new Chart(el, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: dataValues,
                backgroundColor: ['#00B8A9', '#3A86FF', '#FFBE0B', '#FB5607', '#EF476F'],
                borderColor: '#ffffff',
                borderWidth: 2,
                hoverOffset: 4,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: { position: 'bottom' },
                tooltip: {
                    callbacks: {
                        footer: (items) => {
                            const i = items[0].dataIndex;
                            const s = scores[i];
                            return (typeof s === 'number') ? `Score: ${s.toFixed(0)}%` : '';
                        }
                    }
                }
            },
            animation: { duration: 500 }
        },
        plugins: [CenterLabel, SliceLabels]
    });
}

function renderCardResultado(resultado) {
    const { maturidade, mediaGeral, hasCriticalNC } = resultado;
    if (!overallCard) return;
    overallCard.className = `card destaque ${maturidade.classe}`;
    overallCard.innerHTML = `
        <h3>${maturidade.emoji} Maturidade 5S: ${maturidade.label}</h3>
        <p>Média Geral: <strong>${mediaGeral}%</strong></p>
        <!-- [MODIFICADO] A frase estática foi substituída por um feedback dinâmico. -->
        <p>${
            hasCriticalNC
                ? "⚠️ Maturidade ajustada devido a item crítico não conforme."
                : gerarFraseDinamica(mediaGeral)
        }</p>
    `;
}

const NIVEL_INFO = {
    critico: { label: "Crítico", emoji: "🔴", classe: "nivel-critico", corHex: "#ef4444" },
    regular: { label: "Regular", emoji: "🟠", classe: "nivel-regular", corHex: "#f97316" },
    avancado: { label: "Avançado", emoji: "🟡", classe: "nivel-bom", corHex: "#eab308" },
    excelente: { label: "Excelente", emoji: "🟢", classe: "nivel-excelente", corHex: "#22c55e" },
    nulo: { label: "Sem Avaliação", emoji: "⚪", classe: "nivel-nulo", corHex: "#9ca3af" },
};

function obterNivelPorScore(score) {
    if (score === null) return NIVEL_INFO.nulo;
    if (score < 50) return NIVEL_INFO.critico;
    if (score < 70) return NIVEL_INFO.regular;
    if (score < 85) return NIVEL_INFO.avancado;
    return NIVEL_INFO.excelente;
}

function descricaoNivel(nivel) {
    switch (nivel) {
        case "Crítico":
            return "Ações urgentes para corrigir falhas.";
        case "Regular":
            return "Necessário plano de ação para estabilizar.";
        case "Avançado":
            return "Bom nível, prossiga com a melhoria contínua.";
        case "Excelente":
            return "Práticas consolidadas e referenciais.";
        default:
            return "Este senso não foi avaliado.";
    }
}

function normalizar(valor = "") {
    return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// --- [NOVO] Lógica para Resumo Executivo de Impressão ---

/**
 * Gera uma frase de resumo com base na pontuação geral.
 */
function gerarFraseDinamica(score) {
    if (score >= 85) return "O desempenho é <strong>Excelente</strong>, refletindo práticas de 5S bem consolidadas e disciplina exemplar na área.";
    if (score >= 70) return "O desempenho é <strong>Bom</strong>, indicando que as rotinas de 5S estão estabelecidas, com oportunidades para melhoria contínua.";
    if (score >= 50) return "O desempenho é <strong>Regular</strong>. Existem fundamentos de 5S, mas é necessário um plano de ação para corrigir gaps e estabilizar os resultados.";
    if (score >= 30) return "O desempenho é <strong>Crítico</strong>. Ações corretivas imediatas são necessárias para reverter o cenário e evitar impactos na segurança e produtividade.";
    return "O desempenho é <strong>Emergencial</strong>. Recomenda-se uma intervenção imediata para conter os problemas, corrigir as causas e reavaliar a área.";
}

/**
 * Gera uma lista de pontos fortes, pontos de atenção e sugestões.
 */
function gerarDestaques(sensos, score) {
    const sorted = [...sensos].sort((a, b) => b.score - a.score);
    const pontosFortes = sorted.slice(0, 2).filter(s => s.score >= 70);
    const pontosAtencao = sorted.slice(-2).filter(s => s.score < 70);

    let highlights = "";

    if (pontosFortes.length > 0) {
        highlights += `<li><strong>Pontos Fortes:</strong> Manter as boas práticas em ${pontosFortes.map(s => s.nome).join(" e ")}.</li>`;
    }

    if (pontosAtencao.length > 0) {
        highlights += `<li><strong>Pontos de Atenção:</strong> Priorizar ações de melhoria em ${pontosAtencao.map(s => s.nome).join(" e ")}.</li>`;
    }

    // Sugestões dinâmicas
    if (score >= 85) {
        highlights += `<li><strong>Sugestões:</strong> Padronizar as práticas excelentes e compartilhar com outras áreas.</li>`;
    } else if (score >= 50) {
        highlights += `<li><strong>Sugestões:</strong> Elaborar um plano de ação focado nos sensos com menor pontuação e realizar auditorias de acompanhamento.</li>`;
    } else {
        highlights += `<li><strong>Sugestões:</strong> Implementar gestão à vista para os indicadores de 5S e realizar um mutirão de organização e limpeza.</li>`;
    }

    return highlights;
}

/**
 * Preenche o resumo executivo antes da impressão.
 */
function prepararResumoParaImpressao() {
    if (!printOnlySummary || !reportDataForPrint) return;

    const { sensos, mediaGeral } = reportDataForPrint;
    const fraseEl = document.getElementById("print-dynamic-phrase");
    const destaquesEl = document.getElementById("print-highlights");

    if (fraseEl) {
        fraseEl.innerHTML = gerarFraseDinamica(mediaGeral);
    }
    if (destaquesEl) {
        destaquesEl.innerHTML = gerarDestaques(sensos, mediaGeral);
    }
}

/**
 * Adiciona ouvintes de evento para preparar e limpar o DOM para impressão.
 */
window.addEventListener("beforeprint", prepararResumoParaImpressao);

// [NOVO] Script idempotente para ocultar o resumo executivo da visualização em tela.
// Executa após o DOM estar pronto e é seguro contra falhas.
document.addEventListener('DOMContentLoaded', () => {
    (function hideExecutiveSummary() {
        function byText(root, tag, match) {
            return Array.from(root.querySelectorAll(tag))
                .find(el => (el.textContent || '').trim().toLowerCase().includes(match));
        }
        try {
            const root = document;
            // Tenta encontrar por ID ou classes conhecidas primeiro
            const known = root.querySelector('#print-exec-summary, .executive-summary, .resumo-executivo');
            // Como fallback, busca pelo texto do cabeçalho
            const heading = byText(root, 'h2, h3', 'resumo executivo');
            const section = known || (heading ? heading.closest('section, .card') : null);
            if (section) section.classList.add('hide-executive-summary');
        } catch (e) { console.error('Falha ao ocultar resumo executivo:', e); }
    })();
});

// [NOVO] Script idempotente para remover a seção "Análise e Recomendações" da tela.
document.addEventListener('DOMContentLoaded', () => {
    (function removeAnalysisAndCloseGap() {
        function norm(s) {
            return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }

        function findByHeading(root, txt) {
            const hit = Array.from(root.querySelectorAll('h2, h3'))
                .find(h => norm(h.textContent).includes(norm(txt)));
            return hit ? hit.closest('section, .card') : null;
        }

        try {
            const root = document;
            // Tenta encontrar por classe conhecida e, como fallback, pelo texto do cabeçalho.
            const section = root.querySelector('.analise-card-container') || findByHeading(root, 'Análise e Recomendações');

            if (section && !section.classList.contains('hide-analysis')) {
                section.classList.add('hide-analysis');
            }
        } catch (e) { console.error('Falha ao ocultar seção de análise:', e); }
    })();
});
