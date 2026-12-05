// ---------- OS BRAÇOS SÃO DO JOGADOR (primeira pessoa) — 2.6.10 ----------
//
// Pedido do usuário: "bota os braços do gorilla como se fosse o nosso, o gorilla é o nosso
// personagem, e nós olha como se fossemos ele".
//
// Como o Gorilla Tag faz (pesquisa desta rodada): o avatar não tem pernas, o corpo é cortado no
// tronco e, em primeira pessoa, o jogador vê OS PRÓPRIOS BRAÇOS/PUNHOS — não vê a própria cabeça e
// não vê o próprio tronco por dentro. É só isso que este arquivo acerta no jogo:
//
//   1. A POSE DE DESCANSO FICA NA TELA. As mãos em repouso estavam em (-0,32 · -0,62 · 0,50),
//      medidas a partir do olho: 51° abaixo do centro e a 0,86 m. Com o campo de 80° da lente
//      Cardboard, isso é o canto de baixo — na prática, nenhum braço à vista (medido no modelo:
//      1,2 % da tela coberta). Agora o descanso é (-0,20 · -0,30 · 0,55): dois punhos na parte de
//      baixo da tela, como no Gorilla Tag (medido: 14,2 % da tela).
//   2. A MÃO RASTREADA NÃO JOGA O BRAÇO PARA FORA DA TELA. O mapeamento da imagem para o mundo
//      usava 3,2 de ganho na altura e não tinha teto: uma mão em y = 0,8 (baixa no quadro) virava
//      1,11 m abaixo do olho — o braço saía inteiro do campo de visão e "desaparecia" justo quando
//      a pessoa abaixava a mão. Agora a altura tem ganho 2,2 e piso em -0,58 m (o punho fica na
//      beirada de baixo da tela), e a profundidade fica entre 0,42 m e 0,85 m — perto o bastante
//      para o braço aparecer, longe o bastante para não furar o rosto.
//   3. O BRAÇO PARTE DO OMBRO DE VERDADE. O alvo era limitado a partir de um ponto chutado 12 cm à
//      frente do olho; com o ombro real (o osso `upper_arm_*`) o braço dobra no lugar certo e o
//      punho não atravessa o peito.
//
// O que NÃO está aqui: física, mapa, lentes, rede, soco. O corpo é o mesmo (`pl`), com a cabeça fora
// de vista na partida (`LM.head.scale = 0,001`, como já era) e sem pernas — o modelo do HTML antigo
// termina no quadril, que é o "cortado no tronco" do Gorilla Tag.

/**
 * Números da primeira pessoa, medidos no modelo de verdade (three r128 + o GLB do APK):
 *   - `descanso` — punho esquerdo no mundo, em metros, relativo ao olho (x → direita, y → cima,
 *     z → frente). O direito é o espelho.
 *   - `altura`   — teto e piso da altura do punho vindo da imagem. O piso mantém o punho na beirada
 *     de baixo da tela quando a pessoa abaixa a mão.
 *   - `fundo`    — profundidade do punho (0,42 m a 0,85 m), tirada do tamanho da palma na imagem.
 *   - `lado`     — quanto o punho abre para os lados, em metros, no máximo.
 */
const NV_BRACOS = {
  descanso: [0.20, -0.30, 0.55],
  altura: [-0.58, 0.12],
  fundo: [0.42, 0.85],
  lado: 0.78,
  lateral: 1.8,
  vertical: 2.2,
  centro: -0.12,
};

/**
 * A mão da IMAGEM (x, y em 0..1 com y para baixo; `s` = largura da palma) virando um ponto do mundo
 * relativo ao olho: `{x: direita, y: cima, z: frente}`.
 *
 * O `x` não é espelhado: é assim que o rastreio do NextVR já publica (o rótulo esquerda/direita vem
 * do `left` do detector, não da posição na imagem) e é o que o jogo já usava para bater no chão.
 */
function nvMaoAlvo(s) {
  const x = Math.max(-NV_BRACOS.lado, Math.min(NV_BRACOS.lado, (s.x - .5) * NV_BRACOS.lateral));
  const y = Math.max(NV_BRACOS.altura[0], Math.min(NV_BRACOS.altura[1],
    (.5 - s.y) * NV_BRACOS.vertical + NV_BRACOS.centro));
  const z = Math.max(NV_BRACOS.fundo[0], Math.min(NV_BRACOS.fundo[1], .12 / Math.max(.05, s.s)));
  return { x, y, z };
}

/**
 * O alvo do osso da mão no MUNDO, com o braço limitado ao alcance dele e partindo do ombro real.
 *
 * `hl` é o ponto relativo ao olho (a mão rastreada, ou o descanso), `P` é o olho no mundo, `fw`/`rt`
 * são a frente e a direita do jogador (achatadas). `M` é o rig (`LM`); se o modelo ainda não chegou,
 * o ombro é estimado no lugar de sempre para o jogo não parar.
 *
 * Devolve o próprio `out` (o `tgt[i]` do laço) para não alocar a cada quadro.
 */
function nvBracoAlvo(out, i, hl, P, fw, rt, M) {
  const chave = i ? 'R' : 'L';
  const osso = M && M['u' + chave];
  const ombro = osso
    ? osso.getWorldPosition(V3())
    : V3(P.x - fw.x * .10 + rt.x * (i ? .19 : -.19), P.y - .30, P.z - fw.z * .10 + rt.z * (i ? .19 : -.19));
  const alvo = V3(
    P.x - fw.x * .12 + rt.x * hl.x + fw.x * hl.z,
    P.y + hl.y,
    P.z - fw.z * .12 + rt.z * hl.x + fw.z * hl.z,
  );
  const d = alvo.sub(ombro);
  // O braço tem (L1 + L2); `arm2()` já corta o alvo nele, mas cortar aqui mantém o `tgt` alinhado
  // com onde o punho realmente fica — é esse ponto que o soco e a rede usam.
  const alcance = Math.min(d.length(), Math.max(.2, ARM) * .995);
  out.copy(ombro).add(d.setLength(alcance));
  return out;
}
