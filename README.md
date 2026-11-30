# Calendário CEAM

## Proposta visual para avaliação

O calendário mantém o layout antigo em 2026. A ativação de 2027 usa a mesma sequência de quebra e reconstrução para mudar também o design, começando em janeiro. O layout é escolhido pelo estado global do ano; a troca acontece no ponto de reconstrução, e quem já viu a animação recebe o novo layout diretamente nas próximas visitas. Só há uma instância do calendário na página.

Para avaliar sem alterar o site público, gere o HTML isolado com `npm run preview:visual`: `../outputs/calendario-ceam-PROPOSTA-VISUAL-v6.html` abre diretamente no navegador. Ele começa em 2026, com o layout antigo. Clique no ícone do calendário ou em **Testar códigos** e envie o código de 2027 para ver a transformação completa. Recarregar restaura o início em 2026.

No novo layout, o botão de paleta abre 16 opções de aparência, também no celular. Além das nove originais, estão disponíveis:

| Tema | Cores de identidade | Fundo decorativo |
| --- | --- | --- |
| Carnival Pink | `#ED008C`, `#00A9E0` | Fundo dividido; controles alternados em uma cor sólida |
| Royal Gold | `#FFC52C`, `#161616` | Preto e dourado |
| Riddle Green | `#94C83D`, `#8C429B` | Roxo e verde |
| Mystic Crimson | `#EB0208`, `#C0C0C0` | Prata com estrelas vermelhas |
| Infernal Orange | `#FF7900`, `#FFDC00` | Chamas amarelas pequenas e estáticas |
| Shangri-La | `#78A9DF`, `#E50914`, `#FFDE00` | Céu azul, nuvens brancas e dois chifres amarelos nas laterais |
| Hell's Pit | `#D85B16`, `#E50914`, `#FFDE00` | Lava, brasas e chamas em fundo escuro |

A escolha muda fundo, textos, cartões, descrições, bordas e botões, mantendo as cores dos eventos. As cores de identidade são exatas; tons de apoio e a cor do texto dos botões garantem contraste. O ano de 2027 inicia em dourado e lembra a escolha neste navegador. As paletas e variáveis semânticas estão em `src/design/themes.ts`. Os novos temas foram acrescentados ao final da lista para preservar as escolhas já salvas.

O Carnival Pink usa `src/design/carnival-pink.css`: somente o fundo da página mantém a divisão ao meio. Os botões e os dias alternam entre as cores sólidas exatas `#ED008C` e `#00A9E0`; cada elemento usa uma única cor inteira. Os textos e os ícones não têm letras ou traços cortados por gradientes. Preto e fundos neutros dão legibilidade aos controles vivos. As datas alternam pela paridade do número do dia, mantendo a alternância mesmo quando o mês começa em outro dia da semana. As cores de atividades existentes continuam vindo da planilha.

Os enfeites estão em `src/design/ThemeDecorations.tsx` e `decorations.css`: são vetores estáticos, sem loop de animação. Ficam atrás do conteúdo, não capturam cliques e não ocupam espaço no layout. No celular, são menores e mais discretos. O seletor tem rolagem interna para alcançar todos os temas em telas pequenas.

Na faixa **PRÉVIA VISUAL**, **Ver 2027** pula a animação para conferir rapidamente o resultado. Depois da virada, **Atual / Proposta** permite comparar os layouts; voltar a 2026 sempre restaura o antigo. **Sem exemplos / Com exemplos** alterna o calendário vazio e as atividades fictícias. **Testar códigos** volta a 2026 e abre o painel, permitindo repetir a transformação. Nenhum desses controles altera a planilha ou o estado público. Materiais, horários e e-mails continuam disponíveis; o Lanche Coletivo é um atalho demonstrativo neste HTML.

O acabamento está em `src/design/proposal.css`, com cores em variáveis CSS e regras limitadas a `.ceam-redesign`. `DesignYearProvider`, em `src/design/DesignPreview.tsx`, liga esse estilo ao ano entregue por `SiteControl`. A barra de comparação e os dados fictícios exigem o modo `sandbox` e a flag de build `VITE_DESIGN_PREVIEW=1`; visitantes do site definitivo recebem o layout correspondente ao estado global, sem controles de teste.

### Como preencher os eventos de 2027

O calendário usa as três primeiras colunas da planilha: **Ano, Mês e Dia**, sempre numéricos. Por exemplo, `2027 | 2 | 10` corresponde a **10 de fevereiro de 2027**. Use meses de `1` (janeiro) a `12` (dezembro). Preencher apenas o ano não substitui o mês e o dia. Os eventos de 2027 aparecem quando o modo 2027 estiver ativo; a visualização de 2026 filtra outro ano. A aba `quadros` também usa ano e mês numéricos nas duas primeiras colunas.

React 19 + TypeScript + Vite + Tailwind. Os eventos e suas cores vêm da planilha Google definida em `src/Calendar.tsx`, incluindo a aba `quadros` para fotos e PDFs. O Lanche Coletivo mantém sua integração atual com Supabase. O Firebase continua responsável pelas notificações.

## Estado global e publicação

O controle reutiliza o **Convex que já está no projeto**. Não cria outro banco nem modifica os eventos existentes. `convex/siteControl.ts` salva o ano ativo, o bloqueio e as revisões das transições. As consultas reativas propagam mudanças para todas as visitas conectadas. O Lanche Coletivo também passa pelo bloqueio em acessos diretos.

1. Instale com `npm ci`.
2. Entre na conta do projeto com `npx convex login`. Rode `npx convex dev` e **selecione o projeto existente**. Não crie outro projeto sem necessidade.
3. Confira `VITE_CONVEX_URL` no arquivo local de ambiente e na Vercel. Há um exemplo em `.env.example`. Essa URL identifica o backend; não é uma senha.
4. Publique primeiro as novas funções e o schema com `npx convex deploy`, na implantação correta. As tabelas antigas são preservadas.
5. Publique esta branch na Vercel com o mesmo processo usado atualmente (`npm run build`, saída `dist`). Mantenha a variável `VITE_CONVEX_URL` apontando para a produção do mesmo projeto.

Apenas publicar o frontend **não** instala as funções novas no Convex. Sem elas, o calendário mantém o último estado salvo e os comandos ficam indisponíveis. As credenciais do Convex/Vercel não ficam neste repositório.

## Códigos e sessão do dono

A comparação acontece no servidor, ignorando espaços externos e maiúsculas/minúsculas. Os hashes padrão ficam exclusivamente em `convex/controlSecurity.ts`; eles não entram no bundle do navegador. A autorização gera um ticket aleatório válido por 60 segundos, usado uma única vez depois da contagem. Uma mudança global concorrente invalida tickets antigos.

Para trocar um código, rode `node scripts/hash-control-code.mjs` e copie o SHA-256 para a variável correspondente **no dashboard do Convex**:

| Função | Variável do servidor |
| --- | --- |
| Ativar terceiro ano | `CONTROL_GRADUATE_HASH` |
| Trancar | `CONTROL_LOCK_HASH` |
| Destrancar para todos | `CONTROL_UNLOCK_HASH` |
| Entrar como dono | `CONTROL_OWNER_HASH` |

Nunca coloque códigos, hashes de autorização ou chaves em variáveis `VITE_*`. Existem limites de oito tentativas por dispositivo e 80 no total por minuto. Os códigos curtos são uma conveniência compartilhada, não uma autenticação forte; substitua os padrões no servidor se precisar de sigilo.

O acesso do dono usa um token aleatório de 256 bits no `localStorage`; somente seu hash é salvo no servidor. Ele dura sete dias e deixa de valer quando um novo ciclo de bloqueio começa. Acesso de dono não altera a flag global de bloqueio. Outros visitantes continuam bloqueados.

## Animações, cache e temas

O calendário só aparece depois da primeira resposta de estado. Após 4,5 segundos sem resposta, usa o último estado conhecido; sem histórico, usa 2026. Uma perda posterior de conexão preserva o estado mais recente. Comandos nunca mudam o estado apenas localmente quando o servidor está indisponível.

As revisões de cada animação vista ficam no `localStorage`, separadas do estado global. Uma graduação pendente espera o site ser destrancado. A animação completa dura aproximadamente 7,8 segundos; movimentos reduzidos usam transições curtas. Sons começam desligados.

A virada usa rachaduras ramificadas, recortes irregulares dos próprios elementos da página, queda com aceleração e rotação, partículas leves e reconstrução das peças douradas. Os limites de fragmentos e partículas se adaptam à tela. A sequência está em `src/control/YearTransition.tsx`, a geometria e os tempos em `cinematicGeometry.ts` e os efeitos em `year-transition.css`. Interromper o teste limpa as peças e restaura a página.

Cada mês ocupa exatamente a largura do calendário. O texto longo de dezembro não pode expandir a grade; a navegação usa as posições reais dos meses e mantém a seleção ao redimensionar a janela.

As cores são variáveis `--ceam-*` em `src/control/control.css`, complementadas pelas paletas em `src/design/themes.ts`. O modo 2027 começa em dourado e permite escolher as outras aparências no novo layout. O calendário abre sempre em **janeiro de 2027**, com os 12 meses. Somente eventos, cores e Quadros/PDFs de 2027 entram na nova tela: os dados de 2026 não aparecem nesse recomeço.

A logo original está em `public/ceam-lock-logo.png`, sem edição ou recompressão. SHA-256: `a6047076f93e58d8190a1ae46b91abccf0ae78e1fc8621a0dd09dffe0ff523ba`.

## Textos editáveis

As 12 frases estão no objeto `MONTH_MESSAGES` e os dois parágrafos finais em `FAREWELL`, ambos em `src/control/content.ts`. A despedida aparece abaixo do calendário de dezembro de 2027.

## Testar

### Em um celular real pelo Wi-Fi

Rode `npm run preview:phone` para gerar `../outputs/teste-ceam-celular-v5`. A pasta contém a página de teste independente e `ABRIR-TESTE-NO-CELULAR.cmd`; pode ser copiada para outra pasta sem instalar dependências do projeto. O computador precisa do Node.js. Encerre o teste anterior, abra o CMD atualizado, conecte o celular ao Wi-Fi do mesmo roteador e digite no Chrome um dos endereços `http://...:4173/` mostrados no terminal. Mantenha a janela aberta; Ctrl+C encerra.

Esse servidor só entrega a página demonstrativa e três rotas de comandos de teste. Não serve a pasta do projeto nem lê credenciais. Os códigos são validados no computador, permitindo testar por HTTP local em celulares sem depender de APIs de criptografia do navegador. Dados e estado continuam simulados; nada é enviado ao controle global do site. O teste pelo Wi-Fi verifica a interface e as animações no aparelho; instalação e funcionamento offline como PWA devem ser conferidos posteriormente em uma prévia HTTPS.

O arquivo independente **calendario-ceam-TESTE-v2.html**, fornecido junto com esta versão, abre diretamente no Brave ou Chrome e funciona sem servidor. A logo e os estilos estão incluídos; os eventos anteriores são exemplos fictícios. Digite os códigos no painel e clique em **Reiniciar teste** para repetir. Este HTML simula os comandos em memória e valida hashes localmente; é somente uma demonstração, sem conexão com o controle público. Não publique esse HTML como o site definitivo.

Para **digitar os códigos sem mudar o site público**, dê dois cliques em `TESTAR-SITE.cmd` na pasta do projeto, ou execute `npm run test:site`. Quando o servidor indicar que está pronto, abra **http://127.0.0.1:5173/** no Brave ou Chrome.

Essa versão mostra uma faixa **AMBIENTE DE TESTE**. Clique no ícone do calendário e teste os códigos normalmente, incluindo a contagem e as animações. Use **Reiniciar teste** para voltar ao início e repetir a virada; recarregar a página também reinicia. O Convex e o registro de notificações ficam desligados nesse modo. A validação usa apenas o servidor local, com tickets descartáveis em memória. A página de Lanche Coletivo desativa reservas e sugestões durante os testes.

O modo isolado é selecionado pelo comando de desenvolvimento, não por um parâmetro na URL pública. Não exige configurar Convex, entrar numa conta ou publicar uma versão. Deixe o terminal aberto durante o teste; feche-o ou pressione Ctrl+C quando terminar.

`npm run verify` executa os tipos do frontend/backend, o build e os testes dos handlers reais em contexto transacional de memória. Isso verifica datas, preservação do arquivo de 2026, escopo de dono, códigos incorretos, expiração, replay, concorrência por revisão, limites de tentativas e integridade da logo. Não substitui um teste na implantação real do Convex.

Para rever só o visual, abra `/?debug=1`. A barra permite rever painel, graduação, barras fechando e abrindo sem executar comandos globais nem apagar marcações. Digitar códigos nesse debug não envia comandos de produção. Para testar a digitação com os efeitos completos e reset, use `npm run test:site`. O debug visual não aparece para visitantes realmente bloqueados.

Faça os testes globais primeiro na implantação de desenvolvimento, em dois perfis de navegador com armazenamento separado:

| Fluxo | Verificação |
| --- | --- |
| Terceiro ano | Clique no ícone do calendário, envie o código de graduação e aguarde os três segundos. Os dois perfis recebem a transição uma vez e passam aos 12 meses de 2027. Confira janeiro começando numa sexta-feira e dezembro começando numa quarta-feira. |
| Trancar | Envie o código de bloqueio pelo painel. Os dois perfis recebem as barras; recarregar mantém o bloqueio sem repetir a animação. Teste também o endereço do Lanche Coletivo diretamente. |
| Dono | Na tela bloqueada, clique na logo e envie o código do dono. Só esse navegador abre; o segundo continua bloqueado. |
| Abrir para todos | No segundo navegador bloqueado, clique na logo e envie o código de abertura global. Todos abrem, preservando o ano ativo. |
| Erros e cancelamento | Envie códigos incorretos nos dois campos. Feche o painel durante a contagem com X/ESC: nenhum comando deve executar. |
| Reconexão e acessibilidade | Desligue a conexão após carregar, recarregue e reconecte. Confira o último estado, foco por teclado, celular e a preferência do sistema por movimentos reduzidos. |

A graduação é permanente pelo painel; não há um código de retorno a 2026. Para repetir somente a animação, use o debug.
A permanência vale para o site definitivo. Na cópia de teste, o botão **Reiniciar teste** ou recarregar a página desfaz a simulação, permitindo digitar o código de novo.

## Limite do bloqueio

O bloqueio impede interação com a interface usando `inert`, foco controlado, camadas, bloqueio de rolagem e atalhos comuns. **JavaScript não consegue impedir de verdade o DevTools ou proteger recursos públicos.** A planilha, arquivos públicos e as regras atuais do Supabase mantêm seus próprios níveis de acesso; este efeito visual não os transforma em dados privados. Para confidencialidade real seria necessário servir esses dados por endpoints autenticados.
