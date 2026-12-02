# XFC 27 — auditoria e reconstrução da jogabilidade

Escopo: aproximar resposta e ritmo do FIFA 16 sem copiar arquivos proprietários, preservando menus, modos, equipes, uniformes, estádios, Ultimate Team e controles existentes.

## Arquitetura encontrada

| Sistema | Implementação atual | Integração principal |
| --- | --- | --- |
| Laço e render | `src/match3d/engine.js` | `requestAnimationFrame`, delta limitado a 0,1 s e perfil econômico Android |
| Orquestração da partida | `src/match3d/match.js` | fases, posse, comandos, colisões, regras, sincronização dos modelos e câmeras |
| Movimento | `src/match3d/movement.js` | velocidade `vx/vz`, direção corporal, limites e busca de alvos |
| Controles | `src/match3d/controls.js` + `camera.js` | touch, teclado/gamepad, carga e conversão analógico → campo |
| Bola | `src/match3d/ball.js` + `physics.js` | gravidade, arrasto, Magnus, quique, rolamento, contatos e rede |
| Passes/chutes | `match.js`, `directional-pass.js`, `football-actions.js` | seleção de alvo, força, trajetória, curva e poses de chute |
| Goleiros | `goalkeeper.js` + `ai.js` | previsão do cruzamento da linha, posicionamento, mergulho e alcance |
| IA | `ai.js` | formação 4-3-3, perseguição, apoio, marcação, passe, chute e pressão |
| Animações | `animation.js`, `models.js`, `player.js` | camadas de locomoção, eventos, IK, rig glTF e rig procedural |
| Colisões | `match.js`, `ball-contact.js` | separação jogador-jogador, faltas, carrinho e contato varrido da bola |
| Orientação dos gols | `sides.js`, `constants.js` | casa ataca `+X`, visitante `-X`; helpers de gol próprio e atacado |

## Problemas objetivos encontrados

1. O atleta humano era movido por `steerPlayer` perseguindo um ponto artificial seis metros à frente. Ao se aproximar de uma bola solta, esse alvo era substituído pela posição da bola, mesmo sem um novo comando direcional. Isso causava puxões, órbitas e deslocamentos laterais involuntários.
2. A IA somava seno/cosseno às coordenadas táticas de todos os jogadores para forçar movimento contínuo. Linhas já posicionadas continuavam balançando sem mudança da jogada.
3. A aceleração do controle humano estava misturada à lógica de chegada a um alvo, em vez de ser uma integração explícita da intenção do analógico.
4. O motor usa delta variável de até 0,1 s. Movimento e bola precisam de subpassos determinísticos nas partes sensíveis para conservar a resposta em aparelhos Android com FPS irregular.
5. A previsão do goleiro usa atrito de chão próprio (`5.4`) enquanto a bola real usa `BALL_ROLLING_DECELERATION = 3.2`; isso pode fazer a leitura divergir da trajetória real e será tratado junto à física da bola.
6. A assistência direcional de passe usa um cone fixo (`alignment >= 0.55`) e ainda não possui perfil configurável.
7. A colisão entre atletas separa posições sobrepostas, mas não resolve momento, massa, proteção de bola ou recuperação de equilíbrio como um sistema único.
8. As animações já possuem locomoção, chute, camadas e IK. Elas devem ser alimentadas pelo estado físico; não precisam ser substituídas nem usadas para fingir uma física inexistente.

## Fases

### 1. Movimento — em implementação

- Controle direto cinemático com aceleração, frenagem, inércia de curva e aderência lateral.
- Subpasso interno de 1/60 s para consistência entre 30/60/90 Hz.
- Remoção da atração automática do movimento humano pela bola solta.
- Remoção da oscilação lateral artificial da IA.
- Corpo orientado pela velocidade, com giro mais lento durante corrida rápida.
- Limites do campo cancelam velocidade para fora.

### 2. Física da bola

- Unificar os coeficientes da bola real e da previsão dos goleiros.
- Medir distâncias de parada de passe, chute e lançamento.
- Separar atrito de rolamento, restituição do quique e arrasto aéreo por estado.
- Validar contatos em subpassos para impedir atravessamentos em FPS baixo.

### 3. Passes e chutes

- Perfil de assistência configurável, sem trocar botões existentes.
- Seleção de alvo por direção, distância, corredor e velocidade do recebedor.
- Força contínua para passe rasteiro, lançamento e chute.
- Precisão influenciada por equilíbrio, orientação corporal, pressão e atributo.
- Animação de preparação vinculada ao instante físico do contato.

### 4. Goleiros

- Predição usando exatamente a mesma simulação da bola.
- Posicionamento por ângulo, distância, risco de cruzamento e cobertura da pequena área.
- Defesas baixas, médias e altas com alcance físico e tempo de reação.
- Saída, encaixe, rebote e reposição.

### 5. Inteligência artificial

- Apoio e ocupação de espaço sem ruído artificial.
- Marcação por zona/alvo, cobertura, linha defensiva e contra-ataque.
- Decisões baseadas em corredor, pressão, risco e estado da partida.

### 6. Colisões e animações

- Impulso e desaceleração coerentes em contato corporal.
- Proteção, desarme, perda de equilíbrio e recuperação.
- Máquina de estados de caminhada, corrida, arrancada, giro e ações com transições alimentadas pela física.

## Restrições de desempenho

- Sem motor físico externo pesado.
- Sem alocações de vetores no loop crítico quando números escalares bastarem.
- Subpassos somente nos sistemas sensíveis, não novas renderizações.
- Perfis de render e orçamento de sombras existentes permanecem intactos.
- Testes determinísticos devem cobrir 30/60/90 Hz antes de cada fase avançar.
