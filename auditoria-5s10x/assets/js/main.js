﻿﻿﻿﻿﻿﻿﻿﻿﻿const themeToggle = document.querySelector("[data-toggle-theme]");
const sectorSelect = document.querySelector("[data-sector-select]");
import { loadData } from "./dataLoader.js";

init();

async function init() {
    await populateSectors();
    handleThemePreference();
    // O banner de parceiros é renderizado após o carregamento do DOM.
    document.addEventListener("DOMContentLoaded", renderPartnersBanner);
}

function handleThemePreference() {
    // [CORRIGIDO] A lista de temas foi atualizada para incluir 'dark', restaurando a funcionalidade de alternância.
    const THEMES = ["dark", "light", "smartlean"];
    const stored = localStorage.getItem("auditoria-theme");

    // Garante que o tema armazenado seja válido, caso contrário, usa o primeiro da lista.
    const currentTheme = THEMES.includes(stored) ? stored : THEMES[0]; // [MODIFICADO] Define o tema escuro como padrão.
    document.documentElement.dataset.theme = currentTheme;

    themeToggle?.addEventListener("click", () => {
        const currentThemeIndex = THEMES.indexOf(document.documentElement.dataset.theme);
        // Calcula o próximo tema na lista, voltando ao início se chegar ao fim.
        const nextThemeIndex = (currentThemeIndex + 1) % THEMES.length;
        const nextTheme = THEMES[nextThemeIndex];

        // Aplica o novo tema e salva a preferência.
        document.documentElement.dataset.theme = nextTheme;
        localStorage.setItem("auditoria-theme", nextTheme); // [SIMPLIFICADO] Lógica de salvamento direto.
    });
}

async function populateSectors() {
    if (!sectorSelect) return;
    try {
        // Limpa as opções existentes e adiciona a opção padrão.
        sectorSelect.innerHTML = '<option value="" disabled selected>-- Escolha um setor --</option>';
        const setores = await loadData("assets/data/ramos_atividade.json");
        setores.forEach((setor) => {
            const option = document.createElement("option");
            option.value = setor.id;
            option.textContent = setor.nome;
            sectorSelect.appendChild(option);
        });
        console.log(`✅ ${setores.length} setores carregados com sucesso.`);
    } catch (error) {
        console.error("❌ Erro ao carregar ramos de atividade:", error);
        const errorOption = document.createElement("option");
        errorOption.textContent = "Erro ao carregar setores. Verifique a conexão.";
        sectorSelect.appendChild(errorOption);
    }
}

document.querySelector("[data-welcome-form]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    sessionStorage.setItem("auditoria-contexto", JSON.stringify(data));
    window.location.href = "auditoria.html";
});

// [NOVO] Cria e insere o banner de parceiros na página inicial.
function renderPartnersBanner() {
    // [CORRIGIDO] A referência ao formulário foi movida para dentro da função
    // para garantir que ele seja encontrado após o carregamento completo da página.
    const form = document.querySelector("[data-welcome-form]");
    // O banner só deve aparecer na página inicial, onde o formulário existe.
    if (!form) return;

    const bannerContainer = document.createElement("div");
    // [MELHORIA] Garante que a classe CSS para a transparência seja aplicada.
    bannerContainer.className = "partners-banner"; 
    // Estilos para centralizar o banner e adicionar um espaçamento.
    bannerContainer.style.textAlign = "center";
    bannerContainer.style.marginTop = "40px";

    // [NOVO] Transforma o banner em um link clicável.
    const bannerLink = document.createElement("a");
    bannerLink.href = "#"; // Defina o URL de destino aqui.
    bannerLink.title = "Visite nossos parceiros";
    bannerLink.target = "_blank"; // Abre em uma nova aba.

    const bannerImage = document.createElement("img");
    bannerImage.src = "assets/img/parceiros.png";
    bannerImage.alt = "Empresas Parceiras";
    bannerImage.style.maxWidth = "100%";
    bannerImage.style.height = "auto";

    bannerLink.appendChild(bannerImage);
    bannerContainer.appendChild(bannerLink);
    form.insertAdjacentElement("afterend", bannerContainer);
}
// ======================= [LOCAL-PATCH] =======================
// Persiste o campo "Local | Empresa auditada" para uso futuro.
(function () {
    // [LOCAL-PATCH]
    // O seletor foi ajustado para corresponder ao input existente com `name="area"`.
    const INPUT = document.querySelector('input[name="area"]');
    const START_BTN = document.querySelector('[data-welcome-form] button[type="submit"]');
    const LS_KEY = 'AUDIT_META_V1';

    function saveLocation(val) {
        const value = String(val || '').trim();
        // in-memory
        window.__APP_STATE__ = window.__APP_STATE__ || {};
        window.__APP_STATE__.location = value;

        // merge-safe persist
        let meta = {};
        try {
            meta = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
        } catch {}
        meta.location = value;
        try {
            localStorage.setItem(LS_KEY, JSON.stringify(meta));
        } catch {}

        // non-breaking URL reflection
        try {
            const url = new URL(location.href);
            url.searchParams.set('local', value);
            history.replaceState(null, '', url);
        } catch {}
    }

    if (INPUT && START_BTN) {
        START_BTN.addEventListener('click', () => saveLocation(INPUT.value), { capture: true });
        INPUT.addEventListener('change', () => saveLocation(INPUT.value));
    }
})();


// Smooth scroll for anchors / CTA buttons
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-scroll-target], a[href^="#"]');
  if (!t) return;

  let sel = t.getAttribute('data-scroll-target');
  if (!sel && t.getAttribute('href')?.startsWith('#')) sel = t.getAttribute('href');
  if (!sel) return;

  const el = document.querySelector(sel);
  if (!el) return;

  ev.preventDefault();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Back-to-top visibility + action
const btnTop = document.querySelector('.btn-to-top');
if (btnTop){
  const sync = () => {
    const show = window.scrollY > 400;
    btnTop.hidden = !show;
    btnTop.setAttribute('aria-hidden', String(!show));
  };
  sync();
  window.addEventListener('scroll', sync);
  btnTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}
