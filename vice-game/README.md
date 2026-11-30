# VICE VI Mobile — Estado de Leonida (GTA VI Mobile)

Jogo mobile em mundo aberto 3D inspirado em **GTA VI** (Vice Beach & Estado de Leonida), rodando 100% offline em **HTML + CSS + JavaScript + Three.js** e empacotado em APK Android nativo (`vice-game/android`).

## Destaques da Jogabilidade

- **Mundo Aberto 3D (Vice Leonida)**:
  - **Ocean Drive & Vice Beach**: hotéis Art Déco iluminados em neon, palmeiras, areia branca, guarda-sóis, ondas do Atlântico e Píer.
  - **Washington Strip & Midtown**: comércio, avenidas largas, cruzamentos sinalizados e Oficinas *Neon Customs* (Pay & Spray).
  - **Canal de Biscayne & Downtown Leonida**: pontes iluminadas ligando a ilha costeira aos arranha-céus corporativos, Banco Nacional e Distrito Portuário de Gellhorn.
  - **Ciclo Atmosférico**: dia tropical, pôr do sol rosa/laranja característico de Leonida e noite neon.
- **Dupla de Protagonistas**: alterne a qualquer momento entre **Lucia Caminos** e **Jason Duval**.
- **Física de Veículos & Tráfego**:
  - Supercarros (*Infernus Vice GT*), conversíveis (*Banshee Ocean Cabrio*), muscle V8 (*Dominator*), SUVs, táxis, motos (*NRG-600*) e viaturas *VCPD Interceptor*.
  - Aceleração, freio/ré, derrapagem com freio de mão (*drift*), dano com fumaça e reparo/pintura nas oficinas.
- **Sistema Policial VCPD (1 a 5 ★)**: viaturas com giroflex e sirene sintetizada perseguem o jogador; despiste fugindo do raio visual ou pintando o carro numa oficina.
- **Rádio FM Sintetizada em Tempo Real (WebAudio)**: 4 estações procedurais (*Flash Neon 86.6*, *Sol Caliente 98.3*, *Leonida Bass 104.9* e *Vice Sunset 91.1*) sem depender de internet.
- **Campanha de Missões**: 4 capítulos jogáveis com rota GPS no minimapa, corridas contra o relógio e o *Grande Golpe de Leonida*.
- **Controles Mobile & Desktop**:
  - **Touch (Android/iOS)**: analógico esquerdo, zona livre de rotação de câmera 360°, botões dedicados a pé (Atirar, Correr, Pular, Entrar) e no volante (Acelerar, Freio/Ré, Drift, Buzina, Sair).
  - **Teclado (PC)**: `WASD`/Setas, `F` ou `E` (entrar/sair do veículo), `Espaço` (pulo / freio de mão), `Shift` (sprint), `J` (atirar), `Q` (arma), `R` (rádio FM), `C` (trocar Lucia/Jason), `M` (mapa GPS), `Esc`/`P` (pausa).

## Como rodar localmente

```bash
# Servidor local (abre em http://0.0.0.0:8090)
node vice-game/serve.mjs --port 8090

# Gerar bundle offline (file://)
node vice-game/tools/build-bundle.mjs

# Rodar suíte de testes automatizados
node --test tests/vice-game.test.mjs

# Compilar APK Android isolado
./gradlew -p vice-game/android assembleRelease
```
