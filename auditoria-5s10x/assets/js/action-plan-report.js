import { SENSO_META } from "./constants.js";

document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById("plano-container");
    if (!container) return;

    const contexto = JSON.parse(sessionStorage.getItem("auditoria-contexto") || "{}");
    renderizarMetaHeader(contexto);

    const fragment = document.createDocumentFragment();
    let hasContent = false;

    Object.entries(SENSO_META).forEach(([code, meta], index) => {
        const sensoId = `senso${index + 1}`;
        const anotacao = localStorage.getItem(`sensoText-${sensoId}`);

        if (anotacao && anotacao.trim() !== "") {
            hasContent = true;
            const section = document.createElement("section");
            section.className = "plano-item";
            section.innerHTML = `
                <h2>${meta.title}</h2>
                <table class="action-table">
                    <thead>
                        <tr>
                            <th>Observações (Não Conformidades)</th>
                            <th>Plano de Ação Sugerido</th>
                            <th>Responsável</th>
                            <th>Prazo</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td class="observacoes">${anotacao.trim().replace(/\n/g, '<br>')}</td>
                            <td contenteditable="true"></td>
                            <td contenteditable="true"></td>
                            <td contenteditable="true"></td>
                        </tr>
                    </tbody>
                </table>
            `;
            fragment.appendChild(section);
        }
    });

    if (hasContent) {
        container.appendChild(fragment);
    } else {
        container.innerHTML = `<p style="text-align: center;">Nenhuma anotação de não conformidade foi registrada para gerar um plano de ação.</p>`;
    }
});

function renderizarMetaHeader(meta) {
    // A função já recebe o contexto da auditoria como parâmetro 'meta'.
    // Define os valores com fallback para strings padrão.
    const auditor = meta.auditor || "Não informado";
    const areaAuditada = meta.area || "—";
    // O timestamp não é salvo no sessionStorage pelo main.js, então usaremos a data atual como fallback.
    const data = meta.timestamp; // Será undefined se não vier do contexto.

    // Atualiza o DOM com os valores corretos.
    document.getElementById("metaAuditor").textContent = auditor;
    document.getElementById("metaArea").textContent = areaAuditada;
    document.getElementById("metaDate").textContent = data ? formatarData(data) : new Intl.DateTimeFormat("pt-BR").format(new Date()); // Fallback para data atual.
}

function formatarData(timestamp) {
    if (!timestamp) return "";
    try {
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