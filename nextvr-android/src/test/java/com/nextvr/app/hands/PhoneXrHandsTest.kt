package com.nextvr.app.hands
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark
import com.google.mediapipe.tasks.components.containers.Landmark
import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult
import org.junit.Assert.*
import org.junit.Test

class PhoneXrHandsTest {
    private fun points(gap:Float,fist:Boolean=false):List<NormalizedLandmark> {
        val p=MutableList(21){NormalizedLandmark.create(.5f,.4f,0f)}
        fun set(i:Int,x:Float,y:Float){p[i]=NormalizedLandmark.create(x,y,0f)}
        set(0,.5f,.85f);set(2,.35f,.62f);set(5,.4f,.6f);set(17,.7f,.6f);set(9,.5f,.58f);set(13,.6f,.6f)
        set(6,.4f,.5f);set(10,.5f,.45f);set(14,.6f,.5f);set(18,.7f,.52f)
        set(12,.5f,.22f);set(16,.6f,.25f);set(20,.7f,.3f)
        val y=if(fist).75f else .35f
        set(4,.5f-gap*.15f,y);set(8,.5f+gap*.15f,y)
        if(fist){set(12,.5f,.75f);set(16,.55f,.75f);set(20,.6f,.75f)}
        return p
    }
    private fun result(p:List<NormalizedLandmark>?,stamp:Long,world:List<Landmark>?=null)=object:HandLandmarkerResult(){
        override fun timestampMs()=stamp
        override fun landmarks()=if(p==null) emptyList() else listOf(p)
        override fun worldLandmarks()=if(p==null||world==null) emptyList() else listOf(world)
        override fun handednesses()=handedness()
        override fun handedness()=if(p==null) emptyList() else listOf(listOf(Category.create(1f,0,"Right","Right")))
    }
    private fun worldPoints(indexGapX:Float,indexGapZ:Float):List<Landmark> {
        val points=MutableList(21){Landmark.create(0f,0f,0f)}
        fun set(i:Int,x:Float,y:Float=0f,z:Float=0f){points[i]=Landmark.create(x,y,z)}
        set(5,-.5f);set(17,.5f) // palm width = 1 metre in this normalized fixture
        set(4,0f);set(8,indexGapX,0f,indexGapZ)
        return points
    }
    /** A two-hand result: one landmark list per hand, one handedness label per hand. */
    private fun twoResults(hands:List<List<NormalizedLandmark>>,sides:List<String>,stamp:Long):HandLandmarkerResult {
        // handednesses() is deprecated and handedness() is the current member of the real abstract
        // class; the JVM harness stub used to make handedness() optional, which hid the override the
        // Android build demands. Both return the same list here.
        val labels=sides.map{listOf(Category.create(1f,0,it,it))}
        return object:HandLandmarkerResult(){
            override fun timestampMs()=stamp
            override fun landmarks()=hands
            override fun worldLandmarks()=emptyList<List<Landmark>>()
            override fun handednesses()=labels
            override fun handedness()=labels
        }
    }
    @Test fun twoHandsLabelledTheSameSideGetDistinctIdsAndTheirOwnGestures() {
        // MediaPipe labels both hands the same side when they cross or are seen edge-on. The two
        // hands must never share one published `id` - the web layer owns presses, drags and the
        // reach/consumed sets per id - nor one filter/pinch state: one hand's samples then pulled
        // the other's One Euro filters and updated its latch, so an open hand could release a
        // pinch that its neighbour was really holding.
        val engine=PhoneXrHands()
        val frame=engine.process(twoResults(listOf(points(.2f),points(.9f)),listOf("Right","Right"),1000),1f,1f)
        assertEquals(2,frame.hands.size)
        assertEquals(2,frame.hands.map{it.left}.toSet().size)
        assertEquals(2,frame.hands.map{it.pinching}.toSet().size)
        assertTrue(frame.hands.any{it.pinching})
        // The order the detector reports the two hands in must not change any of that.
        val reversed=PhoneXrHands().process(twoResults(listOf(points(.9f),points(.2f)),listOf("Right","Right"),1000),1f,1f)
        assertEquals(2,reversed.hands.map{it.left}.toSet().size)
        assertEquals(2,reversed.hands.map{it.pinching}.toSet().size)
    }
    @Test fun theNeighbourHandCannotReleaseAHeldPinch() {
        val engine=PhoneXrHands()
        repeat(4) { i ->
            val frame=engine.process(twoResults(listOf(points(.2f),points(.9f)),listOf("Right","Right"),1000+i*16L),1f,1f)
            // One hand stays pinched across every frame; the open neighbour never releases it.
            assertEquals(1,frame.hands.count{it.pinching})
        }
        repeat(4) { i ->
            val frame=engine.process(twoResults(listOf(points(.9f),points(.2f)),listOf("Right","Right"),2000+i*16L),1f,1f)
            assertEquals(1,frame.hands.count{it.pinching})
        }
    }
    @Test fun aCollapsedDetectionIsNeverAPinch() {
        // A model glitch can return every landmark on the same point. The pinch gap is a RATIO to
        // the palm, so 0/0.02 = 0 used to reach the latch as a fully closed pinch: a click with no
        // hand behind it. A sub-pixel palm is not a measurement, so the hand is reported open.
        val collapsed=MutableList(21){NormalizedLandmark.create(.5f,.5f,0f)}
        val shape=HandGestures.shape(collapsed,false)
        assertFalse(shape.pinch)
        assertFalse(shape.fist)
        assertEquals(1f,shape.pinchGap,0f)
        assertFalse(HandGestures.PinchLatch().update(shape))
        // Uma detecção colapsada não pode virar clique. Com a página o palpite é um leque do tamanho
        // mínimo (não dá para medir direção com a mão inteira num ponto), mas a PINÇA sai do detector
        // e ele não está pinçando.
        val collapsedHand = PhoneXrHands().process(result(collapsed,1000),1f,1f).hands.single()
        assertFalse("mão colapsada não clica", collapsedHand.pinching)
        // A hand measured at half a pixel across (0.5 % of the image) reads the same.
        val speck=collapsed.map{NormalizedLandmark.create(.5f+(it.x()-.5f)*.005f,.5f,.0f)}
        assertEquals(1f,HandGestures.shape(speck,false).pinchGap,0f)
        // And a real hand at the detection limit still measures its own gap.
        assertTrue(HandGestures.shape(points(.2f).map{NormalizedLandmark.create(.5f+(it.x()-.5f)*.1f,.4f+(it.y()-.4f)*.1f,0f)},false).pinch)
    }
    @Test fun pinchThresholdsMatchPhoneXrAndRemainHysteretic() {
        val latch=HandGestures.PinchLatch()
        assertFalse(latch.update(HandGestures.shape(points(.39f),false)))
        assertTrue(latch.update(HandGestures.shape(points(.37f),false)))
        assertTrue(latch.update(HandGestures.shape(points(.55f),false)))
        assertFalse(latch.update(HandGestures.shape(points(.57f),false)))
    }
    @Test fun metricThreeDimensionalPinchWorksWhenCameraProjectionLooksOpen() {
        val engine=PhoneXrHands()
        // The image landmarks show a 0.4-palm-width gap (too wide for the 2D close threshold),
        // but depth separation makes the true 3D gap sqrt(.28^2 + .21^2) = .35; pinchGap3d scales it
        // to .28 (the same scale as the 2D ratio), so the rotated-hand pinch must register.
        val pressed=engine.process(result(points(.4f),1000,worldPoints(.28f,.21f)),1f,1f).hands.single()
        assertEquals(.28f,pressed.shape.pinchGap,1e-5f)
        assertTrue(pressed.pinching)

        val released=engine.process(result(points(.4f),1040,worldPoints(.6f,.45f)),1f,1f).hands.single()
        assertEquals(.6f,released.shape.pinchGap,1e-5f)
        assertFalse(released.pinching)
    }
    @Test fun fistIsNotAClick() {
        val shape=HandGestures.shape(points(.2f,true),false)
        assertTrue(shape.fist);assertFalse(HandGestures.PinchLatch().update(shape))
    }
    @Test fun aSlowlySampledOpenPinchReleasesOnItsFirstObservedOpenFrame() {
        val latch=HandGestures.PinchLatch()
        assertFalse(latch.update(HandGestures.shape(points(.8f),false)))
        assertTrue(latch.update(HandGestures.shape(points(.2f),false)))
        // No elapsed-time or consecutive-frame debounce: the next completed inference is enough.
        assertFalse(latch.update(HandGestures.shape(points(.8f),false)))
        assertFalse(latch.pinching)
    }
    /**
     * O cursor é a PONTA DA PÁ e o raio sai de onde a mão aponta.
     *
     * Antes de 2.6.9 o cursor era a palma esticada ao longo de pulso → médio ([HandGestures.AIM_REACH])
     * sobre a malha do detector. Com a forma rígida, a ponta da pá fica um pouco à frente da base do
     * dedo médio — a mesma direção, e agora sempre o mesmo número, sem depender de como o detector
     * viu os dedos naquele quadro.
     */
    @Test fun nativeRearHandednessAndTheRayAimExactlyWhereTheHandPoints() {
        val hand=PhoneXrHands().process(result(points(.2f),1000),1f,1f).hands.single()
        assertTrue(hand.left) // raw MediaPipe Right is physical Left for an unmirrored rear image
        val p=points(.2f)
        // O cursor é palma + eixo da mão (pulso → base do dedo médio) * AIM_REACH, com o eixo CRU:
        // na primeira amostra o filtro devolve o cru, então dá para comparar número a número.
        val palmX=(p[0].x()+p[5].x()+p[9].x()+p[17].x())/4
        val palmY=(p[0].y()+p[5].y()+p[9].y()+p[17].y())/4
        // A conta é a MESMA que `HandGestures.shape` faz (é o que o olho do usuário vê na ponta do
        // dedo): eixo pulso → médio * AIM_REACH. Aqui a pá publicada tem de concordar com ela.
        val reference=HandGestures.shape(p,false)
        assertEquals(reference.aimX,hand.shape.aimX,1e-5f)
        assertEquals(reference.aimY,hand.shape.aimY,1e-5f)
        // A palma publicada é a MEDIDA (a média dos quatro pontos do `shape`), não a média dos pontos
        // da pá: é ela que a pega das janelas e a profundidade leem.
        assertEquals(palmX,hand.shape.palmX,1e-5f)
        assertEquals(palmY,hand.shape.palmY,1e-5f)
        // E ele fica À FRENTE da ponta da pá, no sentido pulso → médio do DETECTOR: o feixe sai de
        // fora da mão, nunca "pra dentro" dela.
        val sense = (p[9].y()-p[0].y())
        assertTrue("a ponta aponta no sentido do dedo médio", (hand.shape.aimY-hand.shape.palmY)*sense > 0f)
        assertTrue("o cursor passa da ponta da pá",
            kotlin.math.abs(hand.shape.aimY-hand.points[12*3+1]) > .02f)
        // A pinça continua sendo medida nos dedos de VERDADE, não na ponta da pá.
        assertNotEquals(hand.shape.pinchX,hand.shape.aimX)
        // `base` sai do MESMO ponto e, na primeira amostra, o filtro devolve o valor cru: nada de
        // viés fixo no eixo Y (o antigo +25% mirando alto) e nada de amplificação por ombro.
        assertEquals(hand.baseX,hand.aimX,1e-5f)
        assertEquals(hand.baseY,hand.aimY,1e-5f)
        // NDC do `base`: y inverte (0,5 = centro da tela), igual ao que o renderer desenha.
        assertEquals((.5f-hand.shape.aimY)*2f,hand.baseY,1e-5f)
    }
    /**
     * 2.6.9, o contrato do palito: a forma publicada é RÍGIDA e reconstruída da BASE. O detector pode
     * mandar uma mão torta, com um dedo fora de lugar ou com um landmark pulando — a pá desenhada
     * continua com as mesmas proporções, só transladada/g irada. É por isso que ela não tem como
     * tremer nem deformar.
     */
    @Test fun thePublishedShapeIsTheSameRigidStickForAnyDetection() {
        fun signature(h: PhoneXrHands.Hand): List<Float> {
            val palm = span(h, 0, 9)
            return listOf(0 to 5, 0 to 12, 0 to 17, 0 to 4, 9 to 20, 5 to 17)
                .map { (a, b) -> span(h, a, b) / palm }
        }
        val reference = signature(PhoneXrHands().process(result(points(.2f), 1000), 1f, 1f).hands.single())
        // Uma detecção "deformada": dedos espalhados e um nó fora de lugar.
        val twisted = points(.9f).toMutableList()
        twisted[12] = NormalizedLandmark.create(.9f, .1f, 0f)
        twisted[5] = NormalizedLandmark.create(.2f, .55f, 0f)
        val deformed = PhoneXrHands().process(result(twisted, 1000), 1f, 1f).hands.single()
        // Girar a mão também não muda a assinatura (rotação não é deformação).
        val rotated = points(.2f).map {
            NormalizedLandmark.create(.5f + (it.y() - .8f), .8f - (it.x() - .5f), it.z())
        }
        val turned = PhoneXrHands().process(result(rotated, 1000), 1f, 1f).hands.single()
        for (other in listOf(deformed, turned)) {
            val sig = signature(other)
            for (k in reference.indices) {
                assertEquals("proporção rígida #${'$'}k", reference[k], sig[k], .02f)
            }
        }
        // E o polegar da pá fica do MESMO lado do polegar medido (nada de mão espelhada).
        val measured = twisted[2].x() - ((twisted[0].x() + twisted[5].x() + twisted[9].x() + twisted[17].x()) / 4f)
        val drawn = deformed.points[2 * 3] - deformed.points[9 * 3]
        assertEquals("o polegar desenhado segue o medido", kotlin.math.sign(measured), kotlin.math.sign(drawn), 0f)
    }

    /** O punho continua sendo do DETECTOR (a pega das janelas depende dele), não da pá. */
    @Test fun theFistStillComesFromTheRealFingers() {
        // Cinco quadros em cada pose: um quadro só é a primeira amostra do filtro (o cru), e a
        // comparação é entre duas mãos ASSENTADAS.
        fun settled(fist: Boolean): PhoneXrHands.Hand {
            val engine = PhoneXrHands()
            var h = engine.process(result(points(.2f, fist), 1000), 1f, 1f).hands.single()
            for (i in 1..4) h = engine.process(result(points(.2f, fist), 1000 + i * 33L), 1f, 1f).hands.single()
            return h
        }
        val fist = settled(true)
        val open = settled(false)
        // O gesto vem do DETECTOR: é sobre os landmarks crus que o `fist` é calculado, e é ele que o
        // rastreio publica. (A mão do `points` pode não ser um punho perfeito — o que importa é que o
        // que o detector diz é o que sai.)
        assertEquals(fist.shape.fist, HandGestures.shape(points(.2f, true), false).fist)
        assertEquals(open.shape.fist, HandGestures.shape(points(.2f), false).fist)
        assertNotEquals("as duas poses são gestos diferentes", open.shape.fist, fist.shape.fist)
        // A pá desenhada é a MESMA FORMA nos dois: o punho muda o gesto, não a silhueta. O que se
        // compara é a assinatura rígida (proporções em relação ao comprimento da palma publicada),
        // nunca a distância crua — no fixture do punho a "palma" medida é outra, porque os dedos
        // fechados mudam o nó 9; a pá publicada continua sendo a tabela STICK.
        fun signature(h: PhoneXrHands.Hand): List<Float> {
            val palm = span(h, 0, 9)
            return listOf(0 to 5, 0 to 12, 9 to 20, 5 to 17).map { (a, b) -> span(h, a, b) / palm }
        }
        for ((a, b) in signature(open).zip(signature(fist))) {
            assertEquals("a forma é a mesma pá", a, b, .03f)
        }
        // E a largura publicada (`palmWidth`) continua sendo a do DETECTOR (é dela que sai a
        // profundidade), não a da pá — que é rígida e não muda com a pose.
        assertEquals(HandGestures.shape(points(.2f), false).palmWidth, open.shape.palmWidth, 1e-6f)
        assertEquals(HandGestures.shape(points(.2f, true), false).palmWidth, fist.shape.palmWidth, 1e-6f)
    }

    @Test fun briefMissIsBridgedByAPredictionThatHoldsButNeverStartsAGesture() {
        val engine=PhoneXrHands()
        val pinching=engine.process(result(points(.2f),1000),1f,1f).hands.single()
        assertTrue(pinching.pinching);assertFalse(pinching.predicted)
        // A missed detection no longer blinks the hand away: the motion model bridges it, holding
        // the pinch that really started (continuity) and marking itself as a prediction.
        val bridged=engine.process(result(null,1016),1f,1f).hands.single()
        assertTrue(bridged.predicted)
        assertTrue(bridged.pinching)
        assertTrue(bridged.confidence>0f && bridged.confidence<1f)
        // Predictions never START a gesture: an open hand that blinks out stays open.
        val engine2=PhoneXrHands()
        engine2.process(result(points(.8f),1000),1f,1f)
        assertFalse(engine2.process(result(null,1016),1f,1f).hands.single().pinching)
        // A real detection still releases on its first observed open frame.
        assertFalse(engine.process(result(points(.8f),1032),1f,1f).hands.single().pinching)
    }
    @Test fun predictionContinuesTheLastMotionAndDecaysConfidence() {
        val engine=PhoneXrHands()
        var last=PhoneXrHands.Frame(emptyList(),0L)
        for ((i,stampMs) in listOf(1000L,1040L,1080L).withIndex()) {
            val p=points(.2f).map { NormalizedLandmark.create(it.x()+.04f*i,it.y(),it.z()) }
            last=engine.process(result(p,stampMs),1f,1f,stampMs*1_000_000L)
        }
        val third=last.hands.single()
        val bridged=engine.process(result(null,1160),1f,1f,1_160_000_000L).hands.single()
        assertTrue(bridged.predicted)
        // 80 ms into a 600 ms horizon: confidence has decayed but is still substantial.
        assertTrue(bridged.confidence>.5f && bridged.confidence<1f)
        // The bridge continues along the motion (+x here) without teleporting away.
        assertTrue(bridged.points[0]>third.points[0])
        assertTrue(bridged.points[0]<third.points[0]+.1f)
    }
    @Test fun prolongedLossHidesTheHandInsteadOfPredictingForever() {
        val engine=PhoneXrHands()
        engine.process(result(points(.2f),1000),1f,1f,1_000_000_000L)
        assertTrue(engine.process(result(null,1300),1f,1f,1_300_000_000L).hands.isNotEmpty())
        // Past the prediction horizon the hand is hidden outright; the web layer then cancels any
        // held press — it is never completed as a click by tracking loss.
        assertTrue(engine.process(result(null,1700),1f,1f,1_700_000_000L).hands.isEmpty())
    }
    @Test fun reacquisitionEasesInsteadOfSnapping() {
        val engine=PhoneXrHands()
        val before=engine.process(result(points(.8f),1000),1f,1f,1_000_000_000L).hands.single()
        engine.process(result(null,1100),1f,1f,1_100_000_000L) // brief miss keeps the filter state
        val moved=points(.8f).map { NormalizedLandmark.create(it.x()+.2f,it.y(),it.z()) }
        val back=engine.process(result(moved,1200),1f,1f,1_200_000_000L).hands.single()
        assertFalse(back.predicted)
        // The first reacquired sample lands strictly between the pre-loss pose and the raw one:
        // the One Euro state survived the miss, so the hand eases back instead of snapping.
        val rawX=moved[0].x()
        assertTrue(back.points[0]>before.points[0]+.01f)
        assertTrue(back.points[0]<rawX)
    }
    @Test fun prolongedLossDropsTheStateSoAReturningHandStartsFresh() {
        val engine=PhoneXrHands()
        assertTrue(engine.process(result(points(.2f),1000),1f,1f,1_000_000_000L).hands.single().pinching)
        // 2.6 s later the state is gone: no stale prediction and a fresh latch on return.
        assertTrue(engine.process(result(null,2600),1f,1f,2_600_000_000L).hands.isEmpty())
        val back=engine.process(result(points(.2f),2640),1f,1f,2_640_000_000L).hands.single()
        assertFalse(back.predicted)
        assertTrue(back.pinching)
    }
    @Test fun fistUsesTheForkGrabFilterNotTheFarPointerFilter() {
        val engine=PhoneXrHands()
        val first=engine.process(result(points(.2f,true),1000),1f,1f).hands.single()
        assertTrue(first.shape.fist)
        // O grab segue a PALMA (é onde a janela é agarrada) — a direção do cursor é outra coisa.
        assertEquals(first.shape.palmX,first.grabX,1e-4f)
        // O punho continua fechado nos quadros seguintes: o filtro do grab NÃO pode ser reiniciado a
        // cada quadro (era isso que fazia a pega das janelas pular para a palma crua).
        var previous=first
        var stamp=1000L
        repeat(5) {
            stamp+=33
            val h=engine.process(result(points(.2f,true),stamp),1f,1f).hands.single()
            assertEquals("a pega é a mesma do ponto medido (${'$'}it)", h.shape.palmX, h.grabX, 1e-4f)
            previous=h
        }
        // Agora a mão anda de uma vez: o grab sai do ponto antigo e chega ao novo, atrás da palma.
        val moved=points(.2f,true).map { NormalizedLandmark.create(it.x()+.15f,it.y(),it.z()) }
        val next=engine.process(result(moved,stamp+33),1f,1f).hands.single()
        val delta=next.shape.palmX-previous.shape.palmX
        assertTrue("a palma andou para a direita",delta>.05f)
        assertTrue("o grab acompanhou",next.grabX>previous.grabX)
        assertTrue("sem adiantar a palma",next.grabX-previous.grabX<delta)
    }
    @Test fun slowInferenceIsFreshOnCompletionNotOnCapture() {
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f,2_000_000_000L)
        assertEquals(1_000_000_000L,frame.timestampNs)
        assertTrue(frame.isFresh(2_100_000_000L)) // old renderer rejected this immediately
        assertTrue(frame.isFresh(2_700_000_000L)) // CPU cadence, not a hard 500 ms timer
        assertFalse(frame.isFresh(3_500_000_001L)) // stalled detector still expires
        assertEquals(1_500_000_000L,frame.validForNs)
    }
    @Test fun fastInferenceStillExpiresPromptly() {
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f,1_020_000_000L)
        assertEquals(500_000_000L,frame.validForNs)
        assertFalse(frame.isFresh(1_520_000_001L))
    }
    @Test fun cameraFrameAgeDoesNotAssumeTheSensorAndElapsedClocksShareAnEpoch() {
        // Capture timestamp is near zero here while completion is elapsedRealtime-like. Production
        // supplies the age measured from camera callback entry instead of subtracting these clocks.
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f,2_000_000_000L,300_000_000L)
        assertEquals(750_000_000L,frame.validForNs)
        assertTrue(frame.isFresh(2_700_000_000L))
        assertFalse(frame.isFresh(2_750_000_001L))
    }
    @Test fun briefMissKeepsOnlyTheSilhouetteNeverTheClick() {
        val engine=PhoneXrHands();val presentation=HandPresentation()
        val seen=engine.process(result(points(.2f),1000),1f,1f,1_050_000_000L)
        assertSame(seen,presentation.silhouette(seen,1_050_000_000L))
        // A missed detection is bridged by a prediction (the silhouette follows it), while the held
        // pinch is held — the miss itself never starts, completes, or cancels a click.
        val missing=engine.process(result(null,1050),1f,1f,1_100_000_000L)
        assertTrue(missing.hands.single().predicted)
        assertSame(missing,presentation.silhouette(missing,1_100_000_000L))
        // Past the horizon the frame is empty: retention keeps ONLY the fading silhouette while a
        // stalled detector runs out its window, and never a press.
        val gone=engine.process(result(null,1700),1f,1f,1_750_000_000L)
        assertTrue(gone.hands.isEmpty())
        assertNull(presentation.silhouette(gone,2_500_000_000L))
    }
    @Test fun stalledResultCannotKeepASilhouetteForever() {
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f)
        val presentation=HandPresentation()
        assertSame(frame,presentation.silhouette(frame,1_100_000_000L))
        // The bug this guards: the same frame object is drawn every display frame while the
        // detector is stalled (app open, GPU contention). A stale delivery must keep the last
        // pose instead of blinking the hand off until the next result arrives.
        assertSame(frame,presentation.silhouette(frame,1_600_000_000L))
        assertNull(presentation.silhouette(frame,1_750_000_000L))
    }
    @Test fun silhouetteFadesOutAtTheEndOfRetentionInsteadOfPopping() {
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f)
        val presentation=HandPresentation()
        assertSame(frame,presentation.silhouette(frame,1_100_000_000L))
        assertEquals(1f,presentation.fade(frame,1_500_000_000L),0f)      // full while recent
        assertEquals(.5f,presentation.fade(frame,1_600_000_000L),.01f)   // fading over the last 200 ms
        assertEquals(0f,presentation.fade(frame,1_750_000_000L),0f)
    }
    @Test fun slowTrackerKeepsItsOwnValidityAsMinimumRetention() {
        // A detector legitimately reporting every ~1 s (validForNs 1.5 s) must not be hidden
        // between results: retention stretches to the frame's own validity window.
        val frame=PhoneXrHands().process(result(points(.2f),1000),1f,1f,2_000_000_000L)
        assertEquals(1_500_000_000L,frame.validForNs)
        val presentation=HandPresentation()
        assertSame(frame,presentation.silhouette(frame,2_000_000_000L))
        assertSame(frame,presentation.silhouette(frame,3_100_000_000L))
        assertNull(presentation.silhouette(frame,3_501_000_000L))
    }
    @Test fun nativeFilterHasRestingDeadZone() {
        val filter=HandGestures.OneEuro(minCutoff=1.2f,beta=8f,deadZone=.0012f)
        assertEquals(.5f,filter.filter(.5f,1000000000),0f)
        assertEquals(.5f,filter.filter(.5001f,1016000000),0f)
        assertTrue(filter.filter(.8f,1032000000)>.6f)
    }
    @Test fun predictionExtendsTheLastVelocityAtMostOneInterval() {
        val engine=PhoneXrHands()
        val h0=engine.process(result(points(.2f),1000),1f,1f).hands.single()
        val a=h0.copy(points=FloatArray(63){.10f},baseX=.10f,aimX=.10f)
        val b=h0.copy(points=FloatArray(63){.20f},baseX=.20f,aimX=.20f)
        val first=PhoneXrHands.Frame(listOf(a),1_000_000_000L,1_000_000_000L)
        val second=PhoneXrHands.Frame(listOf(b),1_040_000_000L,1_040_000_000L,500_000_000L,0L,first)
        // At the detection instant: exactly the detection, zero added latency.
        assertArrayEquals(b.points,second.predicted(1_040_000_000L).hands.single().points,0f)
        // Half an interval later: halfway along the velocity.
        assertArrayEquals(FloatArray(63){.25f},second.predicted(1_060_000_000L).hands.single().points,1e-6f)
        // One full interval: the velocity endpoint.
        assertArrayEquals(FloatArray(63){.30f},second.predicted(1_080_000_000L).hands.single().points,1e-6f)
        assertEquals(.30f,second.predicted(1_080_000_000L).hands.single().baseX,1e-6f)
        // Far beyond one interval: clamped, the hand never runs away on a stale velocity.
        assertArrayEquals(FloatArray(63){.30f},second.predicted(1_500_000_000L).hands.single().points,1e-6f)
    }
    @Test fun predictionKeepsGesturesFromTheNewestDetectionAndNeedsNoHistory() {
        val engine=PhoneXrHands()
        val h0=engine.process(result(points(.2f),1000),1f,1f).hands.single()
        val pinching=h0.copy(pinching=true)
        val first=PhoneXrHands.Frame(listOf(h0),1_000_000_000L,1_000_000_000L)
        val second=PhoneXrHands.Frame(listOf(pinching),1_040_000_000L,1_040_000_000L,500_000_000L,0L,first)
        assertTrue(second.predicted(1_080_000_000L).hands.single().pinching)
        assertSame(first,first.predicted(1_500_000_000L))
    }
    @Test fun predictionNeverExtrapolatesAcrossALongGap() {
        val engine=PhoneXrHands()
        val h0=engine.process(result(points(.2f),1000),1f,1f).hands.single()
        val a=h0.copy(points=FloatArray(63){.10f})
        val b=h0.copy(points=FloatArray(63){.90f})
        val first=PhoneXrHands.Frame(listOf(a),1_000_000_000L,1_000_000_000L)
        // 2 s gap (hand lost and found again): show exactly where it was detected.
        val second=PhoneXrHands.Frame(listOf(b),3_000_000_000L,3_000_000_000L,500_000_000L,0L,first)
        assertArrayEquals(b.points,second.predicted(3_040_000_000L).hands.single().points,0f)
    }
    @Test fun aHandThatBlinksOutBrieflyResumesFilteredInsteadOfSnapping() {
        val engine=PhoneXrHands()
        repeat(6){ engine.process(result(points(.2f),1000+it*33L),1f,1f) }
        val settled=engine.process(result(points(.2f),1200),1f,1f).hands.single()
        // One missed inference (occlusion, palm-detector miss) is BRIDGED by the motion model -
        // the hand is never hidden while the prediction horizon holds.
        assertTrue(engine.process(result(null,1233),1f,1f).hands.single().predicted)
        val moved=points(.2f).map{ NormalizedLandmark.create(it.x()+.2f,it.y(),it.z()) }
        val back=engine.process(result(moved,1266),1f,1f).hands.single()
        val wristX=back.points[0]
        // Smooth correction: the resumed filter is between where the hand was and the raw sample,
        // not on it - a reset state would show the raw 0.7 and snap the silhouette. The measured
        // resumed sample for this 66 ms gap sits at ~0.67 with the beta=12 landmark filter: fast
        // enough to track real hand motion, but still short of the raw 0.7.
        assertTrue(wristX>settled.points[0]+.01f)
        assertTrue(wristX<moved[0].x()-.02f)
    }
    @Test fun aHandAbsentLongerThanTheGraceResumesFromTheRawDetection() {
        val engine=PhoneXrHands()
        repeat(6){ engine.process(result(points(.2f),1000+it*33L),1f,1f) }
        engine.process(result(points(.2f),1200),1f,1f)
        assertTrue(engine.process(result(null,1233),1f,1f).hands.single().predicted)
        val moved=points(.2f).map{ NormalizedLandmark.create(it.x()+.2f,it.y(),it.z()) }
        // 2 s absent: the hand may be anywhere; the old filter state must not drag it back.
        // (The bridge expires at the horizon; the state is pruned before this result may reuse it.)
        val back=engine.process(result(moved,3200),1f,1f).hands.single()
        // O estado foi descartado: a base é a medida CRUA da nova detecção (com o filtro NOVO, a
        // primeira amostra sai como entrou).
        val palm=(moved[0].x()+moved[5].x()+moved[9].x()+moved[17].x())/4
        val oldPalm=(points(.2f)[0].x()+points(.2f)[5].x()+points(.2f)[9].x()+points(.2f)[17].x())/4
        // O filtro é NOVO (o estado foi descartado): a base publicada é a medida crua de agora, não
        // uma média com o ponto em que a mão sumiu.
        assertEquals(palm,back.shape.palmX,1e-5f)
        assertTrue("a mão voltou no lugar novo (${'$'}{back.shape.palmX} de ${'$'}oldPalm)",
            kotlin.math.abs(back.shape.palmX-oldPalm) > kotlin.math.abs(palm-oldPalm)*.9f)
    }
    /** Distância entre dois landmarks publicados, em unidades da imagem. */
    private fun span(h: PhoneXrHands.Hand, a: Int, b: Int): Float {
        val dx = h.points[a * 3] - h.points[b * 3]
        val dy = h.points[a * 3 + 1] - h.points[b * 3 + 1]
        return kotlin.math.hypot(dx, dy)
    }
    @Test fun reappearingAfterAMissKeepsTheShapeInsteadOfStretchingThePalm() {
        // A mão pisca por um quadro e reaparece 20 cm ao lado (a pessoa mexeu o braço). O ajuste de
        // reaquisição tem de ser uma TRANSLACÃO: a distância pulso→nós dos dedos não pode mudar. Antes
        // só o pulso era misturado com o quadro antigo e os dedos iam para o lugar novo, então a
        // palma esticava e a mão aparecia torcida por alguns quadros.
        val engine = PhoneXrHands()
        repeat(4) { engine.process(result(points(.2f), 1000 + it * 33L), 1f, 1f) }
        val before = engine.process(result(points(.2f), 1150), 1f, 1f).hands.single()
        engine.process(result(null, 1183), 1f, 1f) // falha curta: o estado do filtro sobrevive
        val moved = points(.2f).map { NormalizedLandmark.create(it.x() + .2f, it.y(), it.z()) }
        val after = engine.process(result(moved, 1216), 1f, 1f).hands.single()
        assertTrue("a mão reapareceu mais para a direita", after.points[0] > before.points[0] + .05f)
        assertEquals("a palma não estica na reaquisição", span(before, 0, 5), span(after, 0, 5), .01f)
        assertEquals("nem o dedo indicador", span(before, 0, 8), span(after, 0, 8), .01f)
    }
    @Test fun aSingleFrameLandmarkSpikeIsHeldNearTheLastPose() {
        // Ruído de profundidade/oclusão fazia um landmark saltar de uma vez; o limite antigo o
        // esticava até um teto fixo e ele voltava no quadro seguinte (a mão se contorcia).
        val engine = PhoneXrHands()
        val steady = points(.2f)
        repeat(4) { engine.process(result(steady, 1000 + it * 33L), 1f, 1f) }
        val before = engine.process(result(steady, 1150), 1f, 1f).hands.single()
        val spike = steady.toMutableList()
        spike[8] = NormalizedLandmark.create(steady[0].x() + .9f, steady[0].y() - .9f, 0f)
        val after = engine.process(result(spike, 1183), 1f, 1f).hands.single()
        val reachBefore = span(before, 0, 8)
        val reachAfter = span(after, 0, 8)
        assertTrue("o dedo não salta num quadro: $reachBefore -> $reachAfter",
            reachAfter < reachBefore * 1.35f + .03f)
        // O resto da mão continua exatamente no lugar: não é a mão inteira que encolhe.
        assertEquals(before.points[2 * 3], after.points[2 * 3], .01f)
    }
    @Test fun aHandThatComesCloserIsNotHeldBack() {
        // O corte é só contra solavanco de um quadro. Uma mão que se aproxima cresce ~9 % por quadro
        // (1 px por vez) e tem de chegar ao tamanho real — o teto do solavanco é ABSOLUTO, não um
        // fator sobre a palma, senão a mão "engessa" no tamanho em que o filtro estava.
        val engine = PhoneXrHands()
        var last = engine.process(result(points(.2f), 1000), 1f, 1f).hands.single()
        var stamp = 1000L
        for (step in 1..10) {
            stamp += 33
            val grow = 1f + step * .09f
            val opening = points(.2f).mapIndexed { i, p ->
                val dx = p.x() - .5f; val dy = p.y() - .85f
                NormalizedLandmark.create(.5f + dx * grow, .85f + dy * grow, p.z())
            }
            last = engine.process(result(opening, stamp), 1f, 1f).hands.single()
        }
        val reference = points(.2f).mapIndexed { i, p ->
            val dx = p.x() - .5f; val dy = p.y() - .85f
            NormalizedLandmark.create(.5f + dx * 1.9f, .85f + dy * 1.9f, p.z())
        }
        // A pá publicada acompanhou o crescimento real (sem ficar presa perto do começo): o
        // COMPRIMENTO da palma publicado é a medida real da mão que chegou perto.
        val measured = kotlin.math.hypot(reference[9].x() - reference[0].x(), reference[9].y() - reference[0].y())
        assertTrue("a mão cresceu de verdade: ${'$'}{last.shape.palmWidth} vs ${'$'}measured",
            last.shape.palmWidth > measured * .8f)
    }
    /**
     * A regra 2D de "palma para a câmera" (o enrolamento pulso → índice → mínimo) tem de concordar
     * com a mão física. Ela estava invertida — e, como a normal 3D estava invertida no mesmo
     * sentido, as duas concordavam entre si e o erro só aparecia no aparelho: a bolinha nascia com o
     * DORSO da mão voltado para a câmera.
     */
    @Test fun the2DPalmSideRuleMatchesThePhysicalHand() {
        // y para baixo (coordenadas da imagem). Mão direita com a palma para a câmera: o polegar
        // aparece do lado direito da imagem, então o índice fica à direita do mínimo.
        fun shapeOf(left: Boolean, palmToCamera: Boolean) = HandGestures.shape(
            points(.2f).mapIndexed { i, p ->
                when (i) {
                    5 -> NormalizedLandmark.create(if (palmToCamera) .53f else .47f, .60f, p.z())
                    17 -> NormalizedLandmark.create(if (palmToCamera) .47f else .53f, .60f, p.z())
                    else -> p
                }
            }, left)
        assertTrue("direita, palma para a câmera", shapeOf(left = false, palmToCamera = true).palmToFace)
        assertTrue("esquerda, palma para a câmera", shapeOf(left = true, palmToCamera = false).palmToFace)
        assertTrue("direita, dorso", !shapeOf(left = false, palmToCamera = false).palmToFace)
        assertTrue("esquerda, dorso", !shapeOf(left = true, palmToCamera = true).palmToFace)
        // E o lado errado da mesma pose nunca passa (o sinal é por mão, não global).
        assertTrue("a pose da direita não vale para a esquerda", !shapeOf(left = true, palmToCamera = true).palmToFace)
    }

    /* ================= os dez cenários de rastreamento, onde dá para medir sem aparelho ========= */

    /** Mão parada com ruído de detector: o que sai não pode tremer. */
    @Test fun aStillHandDoesNotTremble() {
        val engine = PhoneXrHands()
        repeat(8) { engine.process(result(points(.2f), 1000 + it * 33L), 1f, 1f) }
        var previous: FloatArray? = null
        var path = 0f
        var rawPath = 0f
        var lastRawX = 0f
        var stamp = 1300L
        repeat(60) { frame ->
            stamp += 33
            val noise = if (frame % 2 == 0) .0008f else -.0008f
            val jittered = points(.2f).mapIndexed { i, p ->
                // Ruído oposto no pulso e no indicador: é o pior caso (a mão "respira").
                val n = if (i == 0 || i == 5) noise else if (i == 9) -noise else 0f
                NormalizedLandmark.create(p.x() + n, p.y() + n * .5f, p.z())
            }
            val h = engine.process(result(jittered, stamp), 1f, 1f).hands.single()
            if (previous != null) {
                path += kotlin.math.abs(h.points[0] - previous!![0])
                rawPath += kotlin.math.abs(jittered[0].x() - lastRawX)
            }
            lastRawX = jittered[0].x()
            previous = h.points.copyOf()
        }
        assertTrue("a mão parada não pode andar (pacote publicado: $path)", path < .02f)
        assertTrue("e muito menos que o ruído cru ($path vs $rawPath)", path < rawPath * .85f)
    }

    /** Ruído pequeno de verdade (abaixo da zona morta) não move NADA do que é publicado. */
    @Test fun jitterBelowTheDeadZoneIsNotPublishedAtAll() {
        val filter = HandGestures.OneEuro(minCutoff = 1.2f, beta = 12f, deadZone = .0007f)
        var t = 1_000_000_000L
        val settled = filter.filter(.5f, t)
        var moved = 0f
        repeat(120) { i ->
            t += 33_000_000L
            val out = filter.filter(.5f + if (i % 2 == 0) .0005f else -.0005f, t)
            moved = maxOf(moved, kotlin.math.abs(out - settled))
        }
        assertEquals("tremor abaixo da zona morta não aparece", 0f, moved, 1e-6f)
    }

    /** Movimento rápido não pode ficar atrás: o filtro entrega quase tudo no segundo quadro. */
    @Test fun aFastMoveIsNotHeldBack() {
        // 2.6.9: o filtro que manda na tela é o da BASE (o perfil da interface), não o da malha.
        val filter = HandGestures.OneEuro(minCutoff = 1.2f, beta = 12f, deadZone = .0007f)
        var t = 1_000_000_000L
        filter.filter(.2f, t)
        t += 33_000_000L
        val first = filter.filter(.5f, t)   // salto de 0,3 (mão atravessando a tela)
        t += 33_000_000L
        val second = filter.filter(.5f, t)
        assertTrue("segue no primeiro quadro ($first)", first > .35f)
        assertTrue("e chega no segundo ($second)", second > .47f)
    }

    /** Girar o pulso não pode esticar nem encolher a mão (é rotação, não deformação). */
    @Test fun rotatingTheWristKeepsTheProportions() {
        fun rotated(deg: Float): List<NormalizedLandmark> {
            val a = Math.toRadians(deg.toDouble()).toFloat()
            val cs = kotlin.math.cos(a); val sn = kotlin.math.sin(a)
            val base = points(.2f)
            val wx = base[0].x(); val wy = base[0].y()
            return base.map { p ->
                val dx = p.x() - wx; val dy = p.y() - wy
                NormalizedLandmark.create(wx + dx * cs - dy * sn, wy + dx * sn + dy * cs, p.z())
            }
        }
        val engine = PhoneXrHands()
        var reference = 0f
        var stamp = 1000L
        // Cada ângulo é mantido por vinte quadros: girar o pulso e parar é o que uma pessoa faz, e
        // medir a palma no quadro do salto mediria o atraso do filtro (25 % por quadro no repouso),
        // não a forma da mão.
        for ((i, deg) in listOf(0f, 45f, 90f, 135f, 180f).withIndex()) {
            var h = engine.process(result(rotated(deg), stamp), 1f, 1f).hands.single()
            repeat(19) {
                stamp += 33
                h = engine.process(result(rotated(deg), stamp), 1f, 1f).hands.single()
            }
            stamp += 33
            val palm = span(h, 0, 9)
            if (i == 0) reference = palm
            assertEquals("palma intacta a ${'$'}deg graus", reference, palm, reference * .03f)
            // Os dedos são tocos na linha dos nós: o que se garante é que a pá inteira girou e que
            // a ponta do médio continua longe do pulso (a forma não colapsou numa rotação).
            assertTrue("a pá continua inteira a ${'$'}deg graus", span(h, 0, 12) > .05f)
            // E a mão inteira girou de verdade: o nó do dedo médio saiu do lugar.
            if (i == 0) assertTrue("a rotação não é identidade", span(h, 0, 12) > .1f)
        }
    }
    /**
     * 2.6.9 — o teste antigo (`closingAndOpeningTheFingersIsNotUndoneByTheBonePass`) media o
     * corretor de comprimento de osso. Esse corretor não existe mais: a forma publicada é a pá
     * rígida reconstruída da base, e fechar/abrir os dedos NÃO pode mais mexer nela. É esse o
     * contrato novo, e ele é testado aqui.
     */
    @Test fun closingAndOpeningTheFingersNeverDeformsTheStick() {
        fun folded(amount: Float): List<NormalizedLandmark> {
            val base = points(.9f)
            val out = base.toMutableList()
            val chains = listOf(intArrayOf(5, 6, 7, 8), intArrayOf(9, 10, 11, 12),
                intArrayOf(13, 14, 15, 16), intArrayOf(17, 18, 19, 20))
            for (chain in chains) {
                val ax = base[chain[0]].x(); val ay = base[chain[0]].y()
                for (k in 1 until 4) {
                    val i = chain[k]
                    val px = base[i].x(); val py = base[i].y()
                    out[i] = NormalizedLandmark.create(
                        px + (ax - px) * amount, py + (ay - py) * amount, base[i].z())
                }
            }
            return out
        }
        val extended = PhoneXrHands().process(result(folded(0f), 1000), 1f, 1f).hands.single()
        val reference = span(extended, 0, 8)
        val engine = PhoneXrHands()
        engine.process(result(folded(0f), 1000), 1f, 1f)
        var stamp = 1000L
        for (step in 1..8) {
            stamp += 33
            val h = engine.process(result(folded(step * .09f), stamp), 1f, 1f).hands.single()
            // A pá não muda de forma: o indicador desenhado continua do mesmo tamanho.
            assertEquals("o dedo não pode esticar ao fechar (passo ${'$'}step)", reference, span(h, 0, 8), .006f)
        }
    }

    /**
     * Um dedo que colapsa num ÚNICO quadro é falha de detecção: com a base rígida ele não tem como
     * virar dedo torto — o que se verifica é que a pá publicada não se moveu.
     */
    @Test fun aFingerThatCollapsesInOneFrameDoesNotMoveTheBase() {
        val engine = PhoneXrHands()
        repeat(6) { i -> engine.process(result(points(.2f), 1000 + i * 33L), 1f, 1f) }
        val base = points(.2f)
        val before = engine.process(result(base, 1300), 1f, 1f).hands.single()
        val reference = span(before, 7, 8)
        val palmBefore = span(before, 0, 9)
        // O detector perde a ponta do indicador por UM quadro: o osso 7→8 cai a 40 % do tamanho.
        val p7 = base[7]; val p8 = base[8]
        val squashed = base.toMutableList()
        squashed[8] = NormalizedLandmark.create(
            p7.x() + (p8.x() - p7.x()) * .4f, p7.y() + (p8.y() - p7.y()) * .4f, 0f)
        val after = engine.process(result(squashed, 1333), 1f, 1f).hands.single()
        val bone = span(after, 7, 8)
        assertEquals("a forma não encolheu junto ($bone de $reference)", reference, bone, .004f)
        assertEquals("e a palma também não", palmBefore, span(after, 0, 9), .004f)
    }

    /** Perto e longe da câmera: a mão cresce e encolhe junto, e continua com a mesma forma. */
    @Test fun movingTowardsAndAwayFromTheCameraKeepsTheShape() {
        val engine = PhoneXrHands()
        val ratios = mutableListOf<Float>()
        var stamp = 1000L
        // Aproximar e afastar sem pular: passos de 20 % da distância, com o filtro assentado.
        for (scale in listOf(1f, 1.2f, 1.4f, 1.2f, 1f)) {
            var h = engine.process(result(nearFar(scale), stamp), 1f, 1f).hands.single()
            repeat(11) {
                stamp += 33
                h = engine.process(result(nearFar(scale), stamp), 1f, 1f).hands.single()
            }
            stamp += 33
            val palm = span(h, 0, 9)
            // O comprimento dos dedos em fração da palma não muda com a distância.
            ratios.add(span(h, 0, 12) / palm)
            // 2.6.9: `palmWidth` continua sendo a medida REAL (é dela que sai a profundidade).
            assertTrue("a largura real da palma acompanha a distância", h.shape.palmWidth > 0f)
            // E a palma acompanhou o movimento (não ficou presa).
            if (ratios.size == 3) assertTrue("a mão chegou perto ($palm)", palm > .32f)
        }
        val spread = ratios.maxOrNull()!! - ratios.minOrNull()!!
        assertTrue("a proporção não muda com a distância ($ratios)", spread < .10f)
    }

    /** A mesma mão de [points], em escala em torno do centro da palma. */
    private fun nearFar(scale: Float): List<NormalizedLandmark> = points(.2f).mapIndexed { _, p ->
        val dx = p.x() - .5f; val dy = p.y() - .8f
        NormalizedLandmark.create(.5f + dx * scale, .8f + dy * scale, p.z())
    }

    /** Pinça repetida: cada ciclo dá exatamente um DOWN e um UP. */
    @Test fun repeatedPinchesEachProduceOneClick() {
        val engine = PhoneXrHands()
        var stamp = 1000L
        val states = mutableListOf<Boolean>()
        repeat(3) {
            for (gap in listOf(.8f, .2f, .2f, .8f, .8f)) {
                stamp += 33
                states.add(engine.process(result(points(gap), stamp), 1f, 1f).hands.single().pinching)
            }
        }
        val edges = states.zipWithNext().count { (a, b) -> a != b }
        assertEquals("três ciclos de pinça são três bordas de subida e três de descida", 6, edges)
        assertTrue("e termina solta", !states.last())
    }

    @Test fun processChainsThePreviousDetectionAndResetClearsIt() {
        val engine=PhoneXrHands()
        val first=engine.process(result(points(.2f),1000),1f,1f,1_000_000_000L)
        val second=engine.process(result(points(.2f),1040),1f,1f,1_040_000_000L)
        assertNotSame(first,second.previous)
        assertSame(first.hands,second.previous?.hands)
        assertNull(second.previous?.previous) // Prediction history stays one sample deep, not session-long.
        val third=engine.process(result(points(.2f),1080),1f,1f,1_080_000_000L)
        assertNotSame(second,third.previous)
        assertSame(second.hands,third.previous?.hands)
        assertNull(third.previous?.previous)
        engine.reset()
        val afterReset=engine.process(result(points(.2f),2000),1f,1f,2_000_000_000L)
        assertNull(afterReset.previous)
        // An empty result neither breaks nor replaces the chain: its bridged prediction is not a
        // detection, so the previous link still points at the last real sample.
        val engine2=PhoneXrHands()
        val a=engine2.process(result(points(.2f),1000),1f,1f,1_000_000_000L)
        val empty=engine2.process(result(null,1040),1f,1f,1_040_000_000L)
        assertTrue(empty.hands.single().predicted)
        val b=engine2.process(result(points(.2f),1080),1f,1f,1_080_000_000L)
        assertNotSame(a,b.previous)
        assertSame(a.hands,b.previous?.hands)
        assertNull(b.previous?.previous)
    }
}
