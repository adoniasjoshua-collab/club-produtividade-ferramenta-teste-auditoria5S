/**
 * Gera um PDF a partir do conteúdo do relatório.
 */
async function generatePDF() {
  const el = document.getElementById("resultado");
  if (!el) {
    alert("⚠️ Seção de resultados não encontrada.");
    return;
  }

  const { jsPDF } = window.jspdf;
  if (!jsPDF) {
    alert("⚠️ Biblioteca jsPDF não carregada corretamente.");
    return;
  }

  const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff" });
  const imgData = canvas.toDataURL("image/png");

  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const imgHeight = (canvas.height * pageWidth) / canvas.width;

  pdf.addImage(imgData, "PNG", 0, 0, pageWidth, imgHeight);
  pdf.save("relatorio_5s10x.pdf");

  console.log("📄 PDF exportado com sucesso!");
}

document.addEventListener("DOMContentLoaded", () => {
    const btnPDF = document.getElementById("btnExportPDF");
    
    if (btnPDF) {
        btnPDF.addEventListener("click", async () => {
            if (typeof generatePDF === "function") {
                await generatePDF();
            } else {
                alert("Função de exportação de PDF não encontrada!");
            }
        });
    }
});
