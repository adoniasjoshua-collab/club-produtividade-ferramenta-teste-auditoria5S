﻿﻿﻿# Ferramenta de Auditoria 5S 10X

Aplicação web completa para realização de auditorias 5S, com múltiplos ramos de atividade, painéis de resultado dinâmicos, gráficos e exportação para PDF.

## Estrutura resumida

```
auditoria-5s10x/
├── assets/
│   ├── css/
│   │   ├── main.css
│   │   ├── theme.css
│   │   └── print.css
│   ├── data/
│   │   ├── ramos_atividade.json
│   │   ├── perguntas_alimentacao.json
│   │   ├── perguntas_agro.json
│   │   ├── perguntas_construcao.json
│   │   ├── perguntas_educacao.json
│   │   ├── perguntas_escritorio.json
│   │   ├── perguntas_energia.json
│   │   ├── perguntas_hospital.json
│   │   ├── perguntas_mineracao.json
│   │   ├── perguntas_montagem.json
│   │   ├── perguntas_oficina.json
│   │   ├── perguntas_igrejas.json
│   │   ├── perguntas_comercio.json
│   │   └── perguntas_residencia.json
│   ├── img/
│   │   ├── banner_auditoria.png
│   │   ├── icones_sensos.svg
│   │   ├── logo.png
│   │   └── parceiros.png
│   └── js/
│       ├── audit.js
│       ├── dataLoader.js
│       ├── export.js
│       ├── main.js
│       └── report.js
├── auditoria.html
├── index.html
├── manifest.json
├── README.md
└── resultado.html
```

## Componentes principais

- **CSS**: `main.css` controla layout, botões e responsividade; `theme.css` habilita modos claro/escuro; `print.css` garante compatibilidade com PDF/A4.
- **JS**: `main.js` carrega o ramo selecionado antes de iniciar o checklist; `dataLoader.js` centraliza fetch de JSONs; `audit.js` compõe o checklist dinâmico e salva respostas; `report.js` agrega notas e feedbacks; `export.js` dispara pdf via html2canvas + jsPDF (com os scripts desses vendors incluídos quando subir para produção).
- **Dados**: `ramos_atividade.json` lista cada setor com `id`, `nome` e `descrição`; cada `perguntas_<ramo>.json` entrega perguntas exemplares para os primeiros sensos do 5S e pode ser expandido.
- **HTML**: `index.html` captura auditor e setor; `auditoria.html` apresenta o checklist com barra de progresso; `resultado.html` mostra dashboard, gráficos fictícios e botões de imprimir/exportar.
- **Manifest**: `manifest.json` para uma futura implementação como Progressive Web App (PWA).

## Funcionalidades

- **Checklist Dinâmico**: As perguntas da auditoria são carregadas de acordo com o ramo de atividade selecionado.
- **Múltiplos Temas**: Suporte aos temas "Light", "Dark" e "Smart Lean".
- **Painel de Resultados**: Geração de um dashboard completo com pontuação geral, score por senso, gráficos de barras e de pizza.
- **Exportação para PDF**: O relatório final pode ser exportado como um arquivo PDF profissional.
- **Persistência de Dados**: As respostas da auditoria são salvas localmente, permitindo que o usuário continue de onde parou.
