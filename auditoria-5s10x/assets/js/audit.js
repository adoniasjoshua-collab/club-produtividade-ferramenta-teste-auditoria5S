const checklistContainer = document.querySelector("[data-checklist]");
const progressoBarra = document.querySelector("[data-progress]");
import { ANSWER_TYPES } from "./scoring.js";
import { SENSO_META, APP_VER } from "./constants.js";
import { loadData } from "./dataLoader.js";
const CONCLUSION_KEY = "auditoria-sensos-concluidos";

let eventosConectados = false;

initAudit();

async function initAudit() {
    const contextoRaw = sessionStorage.getItem("auditoria-contexto");
    if (!contextoRaw) {
        window.location.href = "index.html";
        return;
    }

    const contexto = JSON.parse(contextoRaw);
    let setorValido = contexto.setor;

    try {
        const setores = await loadData("assets/data/ramos_atividade.json");
        if (!setorValido || !setores.some((setor) => setor.id === setorValido)) {
            setorValido = setores[0]?.id;
        }
    } catch (error) {
        console.warn("Não foi possível validar o setor", error);
        setorValido = setorValido || "montagem";
    }

    const dataPath = `assets/data/perguntas_${setorValido}.json`;
    const perguntas = await loadData(dataPath);
    renderChecklist(perguntas);
}

// [MELHORIA] Adiciona ícones do Font Awesome para cada opção de resposta.
const ANSWER_OPTIONS = [
    { value: ANSWER_TYPES.CONFORME, label: "Conforme", sigla: "C", icon: "fa-solid fa-circle-check" },
    { value: ANSWER_TYPES.ATENDE_PARCIALMENTE, label: "Parcial", sigla: "AP", icon: "fa-solid fa-circle-half-stroke" },
    { value: ANSWER_TYPES.NAO_CONFORME, label: "Não Conforme", sigla: "NC", icon: "fa-solid fa-circle-xmark" },
    { value: ANSWER_TYPES.NAO_SE_APLICA, label: "Não se Aplica", sigla: "NA", icon: "fa-solid fa-ban" },
];

function renderChecklist(perguntas) {
    if (!checklistContainer) return;
    const fragment = document.createDocumentFragment();

    Object.entries(SENSO_META).forEach(([code, meta], index) => {
        const sensoId = `senso${index + 1}`;
        const nextId = index < Object.keys(SENSO_META).length - 1 ? `senso${index + 2}` : "fim";
        const itens = perguntas.filter((item) => normalizar(item.senso) === normalizar(meta.key));

        const section = document.createElement("section");
        section.id = sensoId;
        section.dataset.sensoId = sensoId;
        section.className = `container senso ${index === 0 ? "ativa" : "bloqueada"}`;
		const storedText = localStorage.getItem(`sensoText-${sensoId}`) || '';
        section.innerHTML = `
            <header>
                <h2>${meta.title}</h2>
                <p>${meta.description}</p>
            </header>
            <ul class="questoes">
                ${itens
                    .map((item, ordem) => {
                        const itemId = `${code}${ordem + 1}`;
                        const radioGroupName = `resposta-${itemId}`;
                        return `
                            <li class="check-item">
                                <span>
                                    <strong>${ordem + 1}. ${item.texto}</strong>
                                    <small>${item.exemplo}</small>
                                </span>
                                <div class="respostas-container" role="group" aria-labelledby="label-${itemId}">
                                    ${ANSWER_OPTIONS.map(
                                        (opt) => `
                                        <div class="resposta-item">
                                            <input type="radio" id="${radioGroupName}-${opt.value}" name="${radioGroupName}" value="${opt.value}" data-item-id="${itemId}" data-peso="${item.peso || 1}" data-critico="${item.critico || false}" data-senso="${sensoId}" />
                                            <label for="${radioGroupName}-${opt.value}" title="${opt.label}">
                                                <i class="${opt.icon}" aria-hidden="true"></i><span class="sigla-text">${opt.sigla}</span>
                                            </label>
                                        </div>
                                    `
                                    ).join("")}
                                </div>
                            </li>
                        `;
                    })
                    .join("")}
            </ul>
			<textarea placeholder="Anotações para este senso..." data-senso-text="${sensoId}">${storedText}</textarea>
            <button type="button" class="btn-concluir" data-next="${nextId}">Concluir etapa</button>
        `;
        fragment.appendChild(section);
    });

    checklistContainer.replaceChildren(fragment);
    configurarFluxoProgressivo();

    // [CORREÇÃO] Aplica as classes de botão corretas aos botões de concluir etapa.
    // Isso garante que eles sejam visíveis e estilizados corretamente.
    document.querySelectorAll('.btn-concluir').forEach(btn => {
        btn.classList.add('btn', 'btn-primary');
    });
}

function configurarFluxoProgressivo() {
    // [CORRIGIDO] A ordem das funções foi ajustada.
    // 1. Primeiro, aplica o estado inicial (bloqueado/desbloqueado).
    aplicarEstadoInicial(); 
    conectarEventos();
    atualizarProgresso();
}

function aplicarEstadoInicial() {
    const secoes = obterSecoes();
    secoes.forEach((secao, index) => {
        if (secao.classList.contains("concluida")) return;
        if (index === 0) {
            desbloquearSecao(secao);
        } else {
            bloquearSecao(secao);
        }
    });
}

function conectarEventos() {
    if (eventosConectados || !checklistContainer) return;
    checklistContainer.addEventListener("change", tratarAlteracaoCheckbox);
	checklistContainer.addEventListener("input", (event) => {
		if (event.target.tagName === 'TEXTAREA') {
			localStorage.setItem(`sensoText-${event.target.dataset.sensoText}`, event.target.value);
		}
	});
    checklistContainer.addEventListener("click", tratarCliqueConclusao);
    eventosConectados = true;
}

function tratarAlteracaoCheckbox(event) {
    if (!(event.target instanceof HTMLInputElement) || event.target.type !== "radio") return;
    // [REMOVIDO] A persistência agora é tratada pelo novo patch.
    atualizarProgresso();
}

function tratarCliqueConclusao(event) {
    if (!(event.target instanceof HTMLButtonElement)) return;
    if (!event.target.classList.contains("btn-concluir")) return;

    const secao = event.target.closest(".senso");
    if (!secao) return;

    if (!secaoCompleta(secao)) {
        alert("⚠️ Marque todos os itens antes de concluir esta etapa.");
        return;
    }

    marcarSecaoComoConcluida(secao);
    const proximoId = event.target.dataset.next;

    if (proximoId === "fim") {
        alert("🎉 Auditoria 5S concluída com sucesso!");
        return;
    }

    const proximaSecao = document.getElementById(proximoId);
    desbloquearSecao(proximaSecao);
    proximaSecao?.scrollIntoView({ behavior: "smooth" });
}

function atualizarProgresso() {
    if (!checklistContainer || !progressoBarra) return;
    const totalPerguntas = new Set([...checklistContainer.querySelectorAll("input[type='radio']")].map(i => i.name)).size;
    if (!totalPerguntas) return;

    const respondidas = new Set([...checklistContainer.querySelectorAll("input[type='radio']:checked")].map(i => i.name)).size;
    const progresso = Math.round((respondidas / totalPerguntas) * 100);
    progressoBarra.style.width = `${progresso}%`;
    progressoBarra.ariaValueNow = String(progresso);
}

function marcarSecaoComoConcluida(secao, options = {}) {
    if (!secao) return;
    secao.classList.add("concluida");
    secao.classList.remove("ativa");
    alternarControles(secao, true);
    if (!options.evitarRegistro) {
        const concluido = obterConcluidos();
        concluido.add(secao.id);
        salvarConcluidos(concluido);
    }
}

function desbloquearSecao(secao) {
    if (!secao || secao.classList.contains("concluida")) return;
    secao.classList.remove("bloqueada");
    secao.classList.add("ativa");
    alternarControles(secao, false);
}

function bloquearSecao(secao) {
    if (!secao) return;
    secao.classList.add("bloqueada");
    secao.classList.remove("ativa");
    alternarControles(secao, true);
}

function alternarControles(secao, desabilitar) {
    const elementos = secao.querySelectorAll("input[type='radio'], .btn-concluir");
    elementos.forEach((elemento) => {
        elemento.disabled = desabilitar;
    });
}

function secaoCompleta(secao) {
    const totalPerguntas = new Set([...secao.querySelectorAll("input[type='radio']")].map(i => i.name)).size;
    const respondidas = secao.querySelectorAll("input[type='radio']:checked").length;
    return totalPerguntas === respondidas;
}

function obterSecoes() {
    return [...(checklistContainer?.querySelectorAll(".senso") ?? [])];
}

function obterConcluidos() {
    try {
        const bruto = sessionStorage.getItem(CONCLUSION_KEY);
        if (!bruto) return new Set();
        const array = JSON.parse(bruto);
        return new Set(Array.isArray(array) ? array : []);
    } catch (error) {
        console.warn("Não foi possível ler o estado das etapas", error);
        return new Set();
    }
}

function salvarConcluidos(conjunto) {
    sessionStorage.setItem(CONCLUSION_KEY, JSON.stringify([...conjunto]));
}

function normalizar(valor = "") {
    return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

document.querySelector("[data-to-result]")?.addEventListener("click", () => {
    window.location.href = "resultado.html";
});

// ======================= [PERSISTENCE-PATCH] =======================
// Lógica para persistir e reidratar as respostas do checklist.
// Integrado diretamente no `audit.js` para melhor organização.
(function () {
    // =================== [HOTFIX GUARDS + POLYFILLS] ===================
    try {
        // 1) Page guard: run ONLY on the checklist page
        const isChecklistPage = !!document.querySelector('[data-checklist]');
        if (!isChecklistPage) return; // Aborta silenciosamente fora do checklist

        // 2) Polyfill CSS.escape (previne erros em navegadores sem suporte)
        if (!window.CSS) {
            window.CSS = {};
        }
        if (typeof window.CSS.escape !== 'function') {
            window.CSS.escape = function (value) {
                // Polyfill simples para CSS.escape
                return String(value).replace(/[^a-zA-Z0-9_\-]/g, function (s) {
                    return "\\" + s.charCodeAt(0).toString(16) + " ";
                });
            };
        }

        // 3) Safe JSON parse
        function safeParse(json, fallback = {}) {
            try {
                return JSON.parse(json) || fallback;
            } catch {
                return fallback;
            }
        }

        // Expose helpers (opcional, mas pode ser útil)
        window.__CHECKLIST_HOTFIX__ = { safeParse };

        // Sobrescreve a função loadState local para usar o safeParse
        var loadState = function () {
            return safeParse(localStorage.getItem(auditKey), {});
        };

    } catch (e) {
        // Fail-soft: nunca quebre a página
        console.error('[CHECKLIST HOTFIX] Guard/Polyfills error:', e);
        return; // não continue se algo aqui falhar
    }
    // =================== [FIM DO HOTFIX] ===================

    const auditKey = (() => {
        const contexto = JSON.parse(sessionStorage.getItem("auditoria-contexto") || "{}");
        const auditor = (contexto.auditor || '').trim();
        const area = (contexto.area || '').trim();
        const seed = (auditor || 'auditor') + '|' + (area || 'area');
        return `AUDIT_5S_STATE_${APP_VER}::${seed}`;
    })();

    function throttle(fn, ms) {
        let t = 0, lastArgs = null;
        let timeoutId;
        return function (...args) {
            lastArgs = args;
            const now = Date.now();
            if (now - t >= ms) {
                t = now;
                fn.apply(this, lastArgs);
            } else {
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => {
                    t = Date.now();
                    fn.apply(this, lastArgs);
                }, ms);
            }
        };
    }

    // A função loadState é sobrescrita pelo hotfix acima para usar safeParse.

    const saveState = throttle(function (state) {
        try { localStorage.setItem(auditKey, JSON.stringify(state)); } catch {}
    }, 200);

    function readFormRadios(root = document) {
        const out = {};
        root.querySelectorAll('input[type="radio"]:checked').forEach(r => {
            if (!r.name) return;
            out[r.name] = r.value;
        });
        return out;
    }

    function applyRadios(state, root = document) {
        if (!state || typeof state !== 'object') return;
        Object.entries(state).forEach(([name, value]) => {
            const selector = `input[type="radio"][name="${CSS.escape(name)}"][value="${CSS.escape(String(value))}"]`;
            const el = root.querySelector(selector);
            if (el) {
                el.checked = true;
                el.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
    }

    let mem = loadState();

    // A reidratação é chamada quando o checklist é renderizado.
    const observer = new MutationObserver((mutations, obs) => {
        if (document.querySelector('.questoes')) {
            applyRadios(mem, document);
            obs.disconnect(); // Executa apenas uma vez.
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('change', (ev) => {
        const el = ev.target;
        if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return;
        if (el.checked) {
            mem[el.name] = el.value;
            saveState(mem);
        }
    });
})();
