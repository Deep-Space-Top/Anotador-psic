# CLAUDE.md — Prontuário Livre

Prontuário de psicologia local-first, acoplado ao ciclo menstrual, ao humor e ao sono. React 19 + TypeScript + Vite (PWA), Tauri 2 para desktop, sincronização cifrada por um Worker da Cloudflare. O projeto completo está em `docs/PROJETO.md`.

## Antes de mexer em qualquer tela

1. **Leia o `DESIGN.md`** (tokens, tipografia, pontos de quebra, alvos de toque e regras clínicas). Toda mudança de interface segue esse arquivo. Se precisar fugir dele, mude o `DESIGN.md` no mesmo PR e explique o motivo.
2. **Teste em todos os tipos de tela** antes de abrir ou atualizar o PR. São estes:
   - Pequena: 320x568 e 375x667. iPhone: 390x844 e 430x932. Android: 360x800 e 412x915.
   - Dobrável Samsung fechado (344x882) e aberto (690x829). Tablet: 768x1024 e 820x1180.
   - Todos os anteriores também em paisagem.
   - Notebook e desktop: 1366x768, 1440x900 e 1920x1080. Ultrawide: 2560x1080 e 3440x1440.
   - Modo escuro em 390 e 1440, e texto a 200% em 390.
3. Critérios de aceite: sem rolagem lateral (`scrollWidth <= clientWidth`), nenhum alvo de toque abaixo de 44 px nas telas de toque, axe-core sem violação séria e as capturas olhadas uma a uma. Os scripts de captura estão em `scripts/`: rode-os contra o `npm run preview`.

## Comandos

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173   # o service worker só roda no build
npm run site:dev                                  # app + relay no Worker local (wrangler)
```

No ambiente de nuvem, o Playwright e o Chromium já vêm instalados: não rode `playwright install`. Não há WebKit, então o Safari real fica sem teste. Avise quando algo depender do iPhone.

## Regras do projeto

- Responda e escreva em português do Brasil.
- **Economize o GitHub Actions.** Não dispare o workflow Desktop (instaladores), nem por tag nem por execução manual, sem o ok do usuário ou sem o app estar num estado bom. Agrupe as mudanças em poucos pushes e poucos PRs.
- Descrição de PR: só o mínimo para os agentes revisores (o que mudou, com os arquivos, e como verificar), sem prosa para humanos.
- Fases, sinais e médias nunca são gravados: são recalculados a partir dos dados brutos (`src/domain/`). A interface não inventa números (ver `DESIGN.md`, regras clínicas).
- Áreas com dona: `relay/`, `src/sync/`, `worker/`, `src/ui/Sincronizacao.tsx` e o pareamento em `src/ui/Entrada.tsx` são da frente de sincronização. Combine antes de mudar.
- Cada iteração de uma parte da interface passa por uma revisão de usabilidade e design antes da próxima. Espere umas três rodadas.
- No fim de cada plano, revise o `README.md` (em especial a instalação no Linux) e avise o usuário.
