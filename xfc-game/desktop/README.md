# XFC 27 para Windows

Esta versão usa o mesmo jogo e recursos locais do Android, em uma janela Electron
isolada. Abre em tela cheia; **F11** ou **Alt+Enter** alterna para janela. A
opção também fica em Configurações → Modo de tela. Salvamentos ficam no perfil
local do aplicativo de PC; eles não são sincronizados automaticamente com o
Android. O modo online requer um servidor de salas configurado no jogo.

Controles existentes: WASD ou setas para mover; Shift para correr; J ou Espaço
para passe; K ou L para chute (segure para força); E para enfiada; F para
carrinho; Q ou Tab para trocar jogador. Um controle compatível com a API Gamepad
pode navegar nos menus e jogar. Mouse seleciona opções e também permite usar os
controles virtuais. Esc abre/fecha as telas e pausa onde o jogo já suporta.

## Executar e gerar instalador

No Windows 10/11 64-bit, com Node.js 22 e acesso à internet:

```powershell
cd xfc-game/desktop
npm ci
npm start
npm run dist:win
```

O instalador NSIS é escrito em `dist/XFC-27-Instalador-1.0.0.exe`, oferece
escolha de pasta e cria atalhos no menu Iniciar e na área de trabalho. O fluxo
`XFC 27 Windows installer` gera o mesmo arquivo como artefato do GitHub Actions;
não publica automaticamente uma release. A compilação não possui certificado
de assinatura de código, portanto o Windows pode mostrar um aviso SmartScreen.
Não há instalação automática de dependências externas no computador do jogador.
