# Calendário CEAM

React 19 + TypeScript + Vite + Tailwind. O site continua hospedado na Vercel.
O design antigo permanece em 2026; o código de virada reconstrói a página no novo design e abre janeiro de 2027. Os 12 meses, temas, materiais, horários, e-mails, notificações e Lanche Coletivo permanecem disponíveis.

## Publicação sem Convex

O controle global reutiliza **o mesmo Supabase do Lanche Coletivo**. Não precisa criar conta, projeto, chave privada ou variável nova na Vercel.

1. Abra o projeto `faypzawxasgxaafvjpfk` no painel do Supabase.
2. Em **SQL Editor → New query**, cole o conteúdo completo de `supabase/site-control.sql` e execute **Run**.
3. O resultado deve dizer **CEAM instalado. Testes passaram; estado anterior preservado.**
4. Publique o código pelo fluxo atual do GitHub/Vercel: comando `npm run build`, saída `dist`.

O SQL cria somente objetos próprios em `ceam_private` e três funções públicas com o prefixo `ceam_control_`. Ele preserva as tabelas, reservas e usuários do Lanche. Reexecutar o arquivo preserva o ano, o bloqueio, as sessões e os códigos personalizados. Os testes embutidos executam os handlers reais numa subtransação sempre desfeita, sem ativar a virada ou o bloqueio para visitantes. Uma falha impede a instalação inteira.

A configuração pública já está em `public/lanche-coletivo-config.js` e é compartilhada entre o calendário e o Lanche. Não coloque chaves secretas ou `service_role` nesse arquivo. A antiga variável `VITE_CONVEX_URL` não é usada; não é necessário alterá-la para publicar esta versão.

## Estado global, códigos e sessão

As funções do Supabase validam os códigos e modificam o estado em transações. O navegador usa somente a chave publicável que o Lanche já usa. Os hashes dos códigos, tickets e sessões ficam em tabelas privadas sem acesso direto para visitantes; apenas os RPCs de consulta, autorização e execução são acessíveis.

A consulta é feita antes de mostrar a tela. Outros visitantes recebem mudanças em até cerca de quatro segundos com a página visível; abas ocultas consultam a cada 30 segundos e atualizam ao voltar. Só existe uma consulta por vez. Falhas usam o último estado conhecido, e nunca executam comandos apenas localmente. Sem histórico, o fallback é 2026. A primeira consulta tem limite de 4,5 segundos.

Cada comando recebe um ticket aleatório de uso único, válido por 60 segundos e ligado à revisão global. Os limites são oito tentativas por dispositivo e 80 no total por minuto. A autorização só é executada depois da contagem; fechar antes cancela a ação. Um código errado não muda o estado. Os códigos curtos são conveniências compartilhadas, não senhas fortes.

O dono recebe um token de sessão de 256 bits salvo somente no navegador. O banco guarda apenas seu hash. A sessão dura sete dias e perde validade em um novo ciclo de bloqueio. Liberar o dono não destranca o site para outras pessoas.

Para trocar um código, gere um SHA-256 com `node scripts/hash-control-code.mjs`. No SQL Editor, substitua o hash na linha correspondente, por exemplo:

```sql
update ceam_private.control_codes
set code_hash = 'COLE_AQUI_O_HASH_GERADO'
where effect = 'graduate';
```

Os valores de `effect` são `graduate` (virada), `lock` (bloqueio), `unlock` (abertura global) e `owner` (dono). Os padrões de demonstração ficam em `scripts/sandbox-code-hashes.ts` e não entram no site definitivo. Alterar um código no banco não exige republicar o frontend.

## Dados e textos editáveis

Os eventos continuam vindo da planilha Google em `src/Calendar.tsx`: as primeiras colunas são **Ano, Mês e Dia**, sempre numéricos. `2027 | 2 | 10` é 10 de fevereiro de 2027. A aba `quadros` também filtra ano e mês. A nova tela mostra apenas dados de 2027 e começa em janeiro; o arquivo de 2026 na planilha não é apagado.

As 12 frases e a despedida de dezembro ficam em **`src/control/content.ts`**, nos objetos `MONTH_MESSAGES` e `FAREWELL`.

As 16 paletas e variáveis CSS ficam em `src/design/themes.ts`. O Carnival Pink mantém só o fundo dividido: botões e datas alternam cores sólidas `#ED008C` e `#00A9E0`, preservando as cores dos eventos. Estrelas, chamas, nuvens e chifres são vetores estáticos em `src/design/ThemeDecorations.tsx`. O novo design é ativado pelo ano global; não há duas cópias do calendário.

A sequência de quebra está em `src/control/YearTransition.tsx`, com geometria e tempos em `cinematicGeometry.ts` e estilos em `year-transition.css`. Ela dura cerca de 7,8 segundos visíveis e ajusta fragmentos ao tamanho da tela. `introTimeline.ts` espera a página ficar visível e passar dois frames antes de começar e marcar a intro no localStorage, em `ceam_seen_year2027`; uma abertura em segundo plano não consome a primeira exibição. Ao sair do app, os efeitos e o relógio pausam e continuam ao voltar. Mudanças da barra do navegador, do teclado ou da orientação redimensionam o canvas sem encerrar a sequência. Com movimentos reduzidos, há uma mensagem estática por 2,5 segundos.

A marca é salva no início visível, sem esperar o fim, para não repetir se a página for fechada durante a sequência. A marca antiga `ceam_seen_graduate` também é respeitada; uma revisão nova do servidor não repete uma intro já vista. A mudança de visual continua ocorrendo na reconstrução. O histórico da demonstração fica separado, em memória, e o debug não grava essa marca. As demais animações usam marcações por revisão; os sons começam desligados. Se uma versão anterior marcou uma intro que terminou antes de aparecer, `/?debug=1` e o botão **2027** permitem revê-la só naquele navegador, sem alterar o estado global ou apagar outros dados.

A logo original está em `public/ceam-lock-logo.png`, sem edição ou recompressão. SHA-256: `a6047076f93e58d8190a1ae46b91abccf0ae78e1fc8621a0dd09dffe0ff523ba`.

## Ícone do aplicativo na virada de 2027

O aplicativo mantém a logo azul **2001** até a ativação global de 2027. Depois, oferece a logo dourada **3001**, com nome, favicon, ícone do iPhone e ícones das notificações correspondentes. O ambiente de demonstração não altera a identidade do aplicativo instalado.

`/manifest.json` conserva o endereço do manifesto anterior, mas agora é servido pela função Vercel `api/app-manifest.js`, que consulta apenas o estado de leitura do Supabase existente. `vercel.json` faz o encaminhamento; não coloque novamente um arquivo estático em `public/manifest.json`, pois ele impediria essa consulta. Não é necessário executar SQL nem configurar variáveis novas. Uma falha usa o último manifesto válido na instância; sem histórico, a função responde 503 para evitar uma troca incorreta de logo.

As regras ficam em `shared/app-identity.mjs`. Os PNGs de instalação estão em `public/icons/2026/` e `public/icons/2027/`, nos tamanhos reais de 192 e 512 pixels. Os novos arquivos originais, recebidos com 1254 pixels, estão preservados sem alteração em `assets/icon-sources/2027/`. Os ícones antigos na raiz de `public/` continuam disponíveis para versões anteriores.

A troca do ícone já instalado depende do navegador e do sistema. No Chrome compatível, a pessoa pode precisar aceitar a atualização do aplicativo; no iPhone, pode ser necessário remover o atalho e adicioná-lo novamente. O site não consegue forçar uma troca imediata na tela inicial. `id`, `start_url`, `scope` e o endereço do manifesto permanecem estáveis para atualizar o mesmo aplicativo.

Para testar sem ativar 2027 no site real, execute `npm run verify`: os testes simulam os dois estados no handler real do manifesto, verificam tamanhos dos PNGs, metadados, notificações e comportamento sem conexão. Após publicar, `/manifest.json` deve continuar mostrando a turma 2001 enquanto o estado global estiver em 2026.

## Testar sem mudar o site público

- `npm ci` instala as dependências; `npm run verify` verifica tipos, build e testes locais.
- `npm run test:site` ou `TESTAR-SITE.cmd` abre o ambiente isolado em `http://127.0.0.1:5173/`. Os códigos são simulados em memória; recarregar ou **Reiniciar teste** volta a 2026. Não conecta ao controle global nem altera reservas do Lanche.
- `npm run preview:phone` gera a prévia para testar no celular pelo mesmo Wi-Fi. Abra `ABRIR-TESTE-NO-CELULAR.cmd` na pasta gerada e use o endereço mostrado. Esse servidor entrega somente a demonstração e suas rotas de teste.
- `npm run preview:visual` gera um HTML independente para comparar os designs. Nunca publique o HTML de demonstração como o site definitivo.
- `/?debug=1` permite repetir apenas as animações, sem mudar o banco nem apagar as marcações de visitas.

| Fluxo no ambiente isolado | Resultado |
| --- | --- |
| `2027` no painel do ícone de calendário | Contagem, quebra e reconstrução; janeiro de 2027, novo design dourado e 12 meses. |
| `DELETE` no painel | Barras e tela trancada. |
| `DONO` após clicar na logo bloqueada | Libera só o navegador do dono; em produção, mantém os outros bloqueados. |
| `2DOPE` após clicar na logo | Abre para todos e preserva o ano. |
| Código errado; X/ESC durante a contagem | Erro ou cancelamento sem executar uma mudança. |

O SQL testa validação, escopo, replay, revisão concorrente, expiração, limites, hashes e permissões sem persistir as ativações de teste. Os testes locais cobrem transporte RPC, sincronização, cache, datas, geometria, isolamento dos testes e integridade da logo. A conexão real só pode ser confirmada após instalar o SQL no Supabase.

A virada em produção é permanente pelo painel. Para conferir instalação em dois perfis sem mudar o banco, use a consulta de estado; para repetir os quatro comandos, use a demonstração. Não digite os códigos no controle de produção para testar.

O bloqueio protege a interação da interface, inclusive acessos diretos ao Lanche, com foco controlado, `inert` e bloqueio de rolagem. JavaScript não protege arquivos públicos, a planilha ou o DevTools. Esses recursos mantêm suas permissões próprias.
