# SCA Coffee Cupping

Aplicativo interativo para Reddit (**Devvit Web**) dedicado à avaliação sensorial de cafés especiais seguindo o protocolo da **SCA (Specialty Coffee Association)**.

## Funcionalidades

- Criação de posts interativos de cafés para avaliação pela comunidade
- Formulário de avaliação sensorial baseado nos atributos SCA com cálculo automático de pontuação e classificação
- Visualização consolidada das notas da comunidade (gráfico radar, barras por atributo e lista de avaliações)
- Armazenamento integrado via Redis do Devvit

## Tecnologias

- **Frontend:** React 19, TypeScript, Tailwind CSS, Vite
- **Backend:** Express, `@devvit/web`, Redis
- **Testes:** Vitest

## Como executar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Crie seu arquivo de configuração local a partir do template:
   ```bash
   cp devvit.example.json devvit.json
   ```
   Edite `devvit.json` com o nome do seu app Devvit e o seu subreddit de testes (`dev.subreddit`).

3. Faça login na CLI do Devvit:
   ```bash
   npm run login
   ```

4. Inicie o ambiente de desenvolvimento (client, server e `devvit playtest`):
   ```bash
   npm run dev
   ```

## Scripts disponíveis

- `npm run dev` — inicia build em modo watch e sessão `devvit playtest`
- `npm run build` — gera os bundles de produção (`dist/client` e `dist/server`)
- `npm run type-check` — executa verificação de tipos TypeScript
- `npm test` — executa os testes unitários e de integração com Vitest
- `npm run deploy` — gera o build de produção e faz upload para o Devvit

## Licença

BSD-3-Clause
