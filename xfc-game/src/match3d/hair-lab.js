// Cabelos do protagonista: raízes projetadas sobre a cabeça real, famílias
// construídas separadamente. Materiais/coverage pertencem SOMENTE ao cabelo.
import {THREE as T} from './engine.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
import {LAB_HAIR} from '../data/player-customization.js';
const cache=new Map(),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
export {CAREER_HAIR_ALIAS} from '../data/player-customization.js';
function context(body){
 const source=body.geometry,probe=new T.Mesh(source,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),origin=V(0,1.70,.055),memo=new Map();probe.updateMatrixWorld();
 function surface(a,t,offset=0){
  const key=[a,t].join(':');let hit=memo.get(key);if(!hit){const d=V(Math.sin(t)*Math.sin(a),Math.cos(t),Math.sin(t)*Math.cos(a));ray.set(origin,d);const hits=ray.intersectObject(probe);const q=hits.find(h=>h.point.y>1.62&&Math.abs(h.point.x)<.13);if(q)hit={p:q.point.clone(),n:d};else{
   // Algumas coroas do GLB são abertas sob o cabelo: interpolar os vértices
   // reais mais próximos, sem inventar um elipsoide que atravessa o rosto.
   const pos=source.attributes.position,candidates=[];for(let i=0;i<pos.count;i++){const p=V().fromBufferAttribute(pos,i);if(p.y<1.72||Math.abs(p.x)>.12)continue;const delta=p.clone().sub(origin);candidates.push({p,score:delta.clone().normalize().dot(d),length:delta.length()});}candidates.sort((a,b)=>b.score-a.score);const top=candidates.slice(0,6),distance=top.reduce((s,q)=>s+q.length,0)/top.length;hit={p:origin.clone().addScaledVector(d,distance),n:d};
  }memo.set(key,hit);}return hit.p.clone().addScaledVector(hit.n,offset);
 }
 function scalp({raise=0,density=.8,design=false}={}){
  const g=source.index?source.toNonIndexed():source,p=g.attributes.position,n=g.attributes.normal,positions=[],uv=[],coverage=[];
  // Linha frontal acima das sobrancelhas/testa; nuca mais baixa, orelhas excluídas.
  const line=q=>1.675+.103*clamp((q.z+.065)/.225,0,1)+raise;
  for(let i=0;i<p.count;i+=3){let tri=[0,1,2].map(j=>({p:V().fromBufferAttribute(p,i+j),n:V().fromBufferAttribute(n,i+j)}));if(tri.some(q=>Math.abs(q.p.x)>.13)||tri.every(q=>q.p.y<1.65))continue;
   const poly=[];for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],da=a.p.y-line(a.p),db=b.p.y-line(b.p);if(da>=0)poly.push(a);if((da>=0)!==(db>=0)){const f=da/(da-db);poly.push({p:a.p.clone().lerp(b.p,f),n:a.n.clone().lerp(b.n,f).normalize()});}}
   for(let j=1;j<poly.length-1;j++)for(const q of [poly[0],poly[j],poly[j+1]]){positions.push(...q.p.clone().addScaledVector(q.n,.0015).toArray());uv.push(Math.atan2(q.p.x,q.p.z-.055)/Math.PI/2+.5,(q.p.y-1.65)/.2);let d=clamp((q.p.y-line(q.p))/.026,0,1)*density;if(design&&q.p.x>.055){const cut=Math.min(Math.abs(q.p.y-1.744-q.p.z*.16),Math.abs(q.p.y-1.758-q.p.z*.16));d*=T.MathUtils.smoothstep(cut,.001,.005);}coverage.push(d);}
  }
  if(g!==source)g.dispose();const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(positions,3));out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out.setAttribute('coverage',new T.Float32BufferAttribute(coverage,1));out.computeVertexNormals();return out;
 }
 return{surface,scalp,dispose(){probe.material.dispose();}};
}
// Tapered elliptical bundles; tip collapses, never an upright rectangular block.
function strand(points,width,depth,steps=9,sides=5){
 const curve=new T.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(steps,false),g=new T.TubeGeometry(curve,steps,1,sides,false),p=g.attributes.position;
 for(let i=0;i<=steps;i++){const t=i/steps,c=curve.getPointAt(t),taper=.12+.88*Math.pow(Math.sin(Math.PI*(.12+.88*t)),.55);for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,q=c.clone().addScaledVector(frames.normals[i],Math.cos(a)*width*taper).addScaledVector(frames.binormals[i],Math.sin(a)*depth*taper);p.setXYZ(i*(sides+1)+j,q.x,q.y,q.z);}}
 g.computeVertexNormals();return g;
}
function swept(c,{count,rows=1,start=.8,end=-.75,volume=.018,wave=0,width=.012,part=0,steps=8,sides=5}){
 const out=[];for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
  const x=(i-(count-1)/2)/count*1.3+.015*Math.sin(i*3.7),points=[];for(let k=0;k<6;k++){const u=k/5,t=start+(end-start)*u+.03*Math.sin(i*2.3)*(1-u),polar=Math.hypot(x,t),a=Math.atan2(x,t);const q=c.surface(a,polar,.003+volume*Math.sin(Math.PI*u)+row*.006);q.x+=wave*Math.sin(u*Math.PI*3+i*.45)+part*Math.sin(Math.PI*u);points.push(q);}out.push(strand(points,width*(.9+.12*Math.sin(i*2.7)),.004+volume*.10,steps,sides));
 }return out;
}
function curls(c,{count,extent,radius,coil}){
 const parts=[];for(let i=0;i<count;i++){
  const a=i*2.399963,t=Math.sqrt((i+.3)/count)*extent,p=c.surface(a,t,radius*.43),axis=p.clone().sub(V(0,1.70,.055)).normalize(),u=V(0,0,1).cross(axis).normalize(),w=axis.clone().cross(u),points=[];
  for(let j=0;j<=10;j++){const f=j/10,ang=f*Math.PI*coil+i*.8;points.push(p.clone().addScaledVector(u,Math.cos(ang)*radius).addScaledVector(w,Math.sin(ang)*radius*.72).addScaledVector(axis,Math.sin(Math.PI*f)*radius*.8));}
  parts.push(strand(points,radius*.49,radius*.42,8,5));
 }return parts;
}
// Mecha angular da referência: seção larga na raiz, planos facetados e ponta
// deslocada. Sem touca/volume de suporte, cada lâmina nasce no couro cabeludo.
function blade(root,tip,width,depth,lean=0){
 const p=[],uv=[],idx=[],ring=6;
 for(let r=0;r<3;r++){const t=[0,.46,.78][r],c=root.clone().lerp(tip,t);c.x+=Math.sin(Math.PI*t)*lean;const f=[1,.70,.31][r];for(let j=0;j<ring;j++){const a=j/ring*Math.PI*2;p.push(c.x+Math.cos(a)*width*f,c.y,c.z+Math.sin(a)*depth*f);uv.push(j/ring,t);if(r>0){const k=r*ring+j,b=(r-1)*ring+j,n=(j+1)%ring;idx.push(b,(r-1)*ring+n,k,k,(r-1)*ring+n,r*ring+n);}}}
 const end=p.length/3;p.push(...tip.toArray());uv.push(.5,1);for(let j=0;j<ring;j++)idx.push(12+j,12+(j+1)%ring,end);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return flat;
}
const BUILDERS={
 'lab-reference-mohawk':c=>{
  // Moicano do Neymar 2011/12: crista central ALTA e ESTREITA, varrida para a
  // FRENTE, laterais raspadas, pontas descoloridas.
  //
  // Convenção do `surface(a, t)`: `t` é a LATITUDE (0 = topo, + = testa,
  // − = nuca) e `a` é o AZIMUTE lateral (+ = +X).
  //
  // A lição de todas as tentativas anteriores: mechas soltas não formam bloco
  // e mechas que só sobem deixam vão. Aqui cada seção transversal da crista é
  // uma "tenda": cume único no centro (a=0) descendo até o couro nas duas
  // bordas (a=±0,10). Isso dá um bloco sólido, sempre encostado na cabeça.
  const parts=[];
  // Perfil do cume ao longo da cabeça (t). Mais alto na frente.
  const ridge=t=>{
    const f=Math.max(0,Math.min(1,(t+.34)/1.30));
    return .014+.054*Math.pow(f,.8);
  };
  const ROWS=9;
  for(let i=0;i<ROWS;i++){
    const t=-.34+(i/ROWS)*1.30;
    const h=ridge(t);
    // 7 mechas da tenda: -0,10 … +0,10 rad. A do centro é a mais alta.
    const SPAN=7;
    for(let j=0;j<SPAN;j++){
      const s=(j/(SPAN-1))*2-1;               // -1..1
      const a=s*.10;
      // Altura cai pela borda; na borda a mecha deita no couro.
      const lift=Math.pow(Math.cos(s*Math.PI/2),.42);
      const base=c.surface(a,t,.0012);
      // Irregularidade suave: mechas vizinhas não terminam todas no mesmo
      // plano (era isso que dava o aspecto de "dentes de pente").
      const jag=1+.08*Math.sin(i*2.1+j*1.7);
      const mid=base.clone();mid.y+=h*lift*.55;mid.z+=h*(.02+.08*Math.max(0,t));
      const tip=base.clone();tip.y+=h*lift*jag;tip.z+=h*(.05+.18*Math.max(0,t))*(.4+.6*lift);
      // Bloco levemente à frente do centro do crânio (o corte de 2011 começa
      // na linha do cabelo, não no meio da cabeça).
      const shift=.010;
      base.z+=shift;mid.z+=shift;tip.z+=shift*.6;
      parts.push(strand([base,mid,tip],.0130,.0085,5,6));
    }
  }
  // Malha contínua por baixo das mechas: fecha os vãos entre elas, que faziam
  // a crista parecer um pente visto de perfil. "Tenda" 9x14 com cume em a=0
  // caindo até o couro nas bordas.
  {
    const COLS=9,MROWS=14;
    const pos=[],uv=[],idx=[];
    for(let r=0;r<=MROWS;r++){
      const t=-.34+(r/MROWS)*1.30;
      const h=ridge(t);
      for(let col=0;col<=COLS;col++){
        const sv=(col/COLS)*2-1;
        const lift=Math.pow(Math.cos(sv*Math.PI/2),.42);
        const base=c.surface(sv*.10,t,.0010);
        const p=base.clone();
        const crown=Math.min(1,Math.max(0,(.92-Math.abs(t-.62))/.30));
        p.y+=h*lift*.95*crown+.0015;
        p.z+=h*(.05+.18*Math.max(0,t))*(.4+.6*lift)+.010;
        pos.push(p.x,p.y,p.z);uv.push(col/COLS,r/MROWS);
      }
    }
    for(let r=0;r<MROWS;r++)for(let col=0;col<COLS;col++){
      const a0=r*(COLS+1)+col,b0=a0+1,c0=a0+(COLS+1),d0=c0+1;
      idx.push(a0,c0,b0,b0,c0,d0);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    parts.push(g);
  }
  // Fios rasgados nas laterais (a de ±0,16 a ±0,95 rad), deitados no couro.
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const a=side*(.17+i*.14);
    const pts=[];
    for(let j=0;j<=4;j++){
      const t=.60-(j/4)*1.22;
      pts.push(c.surface(a,t,.0013).add(V(0,.0022,0)));
    }
    parts.push(strand(pts,.0085,.0045,4,4));
  }
  return parts;
 },
 'lab-ronaldo-2018':c=>{
  // High-and-tight de 2018: laterais bem curtas, topo compacto apontado para
  // a frente e risca alta limpa no lado direito. As mechas largas, deitadas,
  // evitam tanto o efeito de capacete quanto os antigos espinhos cônicos.
  const parts=[c.scalp({raise:.020,density:.58})];
  for(let row=0;row<3;row++)for(let i=0;i<13;i++){
   const a=-.78+i*.13,t=.58-row*.27,root=c.surface(a,t,.0025),
    mid=c.surface(a*.88,t-.19,.013+row*.004),tip=c.surface(a*.72,t-.36,.010+row*.003);
   tip.z+=.010;tip.x-=.004;parts.push(strand([root,mid,tip],.0105,.0042,5,5));
  }
  // Risca raspada alta: duas linhas escuras de couro visível delimitam a
  // separação sem abrir um buraco na cobertura do crânio.
  for(const a of [.78,.84]){const pts=[];for(let j=0;j<6;j++)pts.push(c.surface(a,.78-j*.23,.001));parts.push(strand(pts,.0015,.0012,5,4));}
  return parts;
 },
 'lab-messi-2018':c=>{
  // Taper clássico da Copa de 2018, com o topo curto escovado de lado. A
  // diagonal das pontas diferencia claramente este corte do Ronaldo.
  const parts=[c.scalp({raise:.010,density:.86})];
  for(let row=0;row<3;row++)for(let i=0;i<14;i++){
   const x=(i-6.5)*.115,t=.72-row*.34,a=Math.atan2(x,t),root=c.surface(a,Math.hypot(x,t),.003),
    mid=c.surface(a-.13,Math.max(.12,Math.hypot(x,t)-.20),.015+row*.004),
    tip=c.surface(a-.28,Math.max(.08,Math.hypot(x,t)-.38),.012+row*.003);
   tip.x-=.012;parts.push(strand([root,mid,tip],.0115,.0044,5,5));
  }
  return parts;
 },
 'lab-neymar-ragnarok-2018':c=>{
  // Neymar 2017/18: undercut baixo, raízes escuras e topo longo descolorido,
  // irregular e puxado para trás. Não reutiliza o Ragnarok genérico: possui
  // franja levantada, separação lateral e pontas quebradas próprias.
  const parts=[c.scalp({raise:.018,density:.62})];
  for(let row=0;row<4;row++)for(let i=0;i<12;i++){
   const a=-.82+i*.15,t=.92-row*.31,jag=.006*Math.sin(i*2.7+row),
    root=c.surface(a,t,.003),mid=c.surface(a*.94,t-.27,.026+row*.006),
    tip=c.surface(a*.84,t-.55,.030+row*.006+jag);
   mid.z-=.004*row;tip.y+=.008+.012*Math.max(0,Math.sin(i*1.8));tip.x+=.009*Math.sin(i*2.2);
   parts.push(strand([root,mid,tip],.0135,.0048,6,5));
  }
  // Franja frontal solta, marca visual do corte antes de ela se juntar ao topo.
  for(let i=0;i<7;i++){
   const a=-.58+i*.19,root=c.surface(a,1.00,.003),mid=c.surface(a*.92,.72,.036),tip=c.surface(a*.78,.48,.042);
   tip.z+=.012;tip.y+=.008*Math.sin(i*1.9);parts.push(strand([root,mid,tip],.014,.005,6,5));
  }
  return parts;
 },
 'lab-ragnarok':c=>{
  // Ragnarok de verdade: cabelo na cabeça INTEIRA, penteado de frente para
  // trás, topo com volume e laterais mais baixas. A base são as mechas do
  // `lab-wavy` (as que leem como cabelo penteado); o Ragnarok ganha mais
  // camadas, onda e um topete na frente.
  const parts=[c.scalp({raise:.010,density:.96})];
  // Topo: 3 camadas de mechas compridas, com onda — o comprimento que o
  // Ragnarok tem em cima.
  parts.push(...swept(c,{count:14,rows:3,start:1.02,end:-1.04,volume:.030,wave:.012,width:.015,steps:5,sides:4}));
  // Camada curta por cima: quebra as faixas de pente e dá o "despenteado".
  parts.push(...swept(c,{count:10,rows:1,start:.84,end:-.70,volume:.026,wave:.014,width:.012,steps:5,sides:4}));
  // Contorno da testa: fios que nascem na linha do cabelo e sobem para trás,
  // com altura irregular (é o topete do Ragnarok).
  const seed=(i,f)=>Math.sin(i*12.9898+f*78.233)*.5+.5;
  for(let i=0;i<11;i++){
   const a=-1.00+i*.20,jit=seed(i,1),
    t0=.88+jit*.14,
    root=c.surface(a,t0,.004),
    mid=c.surface(a*.99,t0-.18,.034),
    end=c.surface(a*.97,t0-.40,.040);
   end.y+=.012+jit*.016;end.x+=.008*(seed(i,2)-.5);
   parts.push(strand([root,mid,end],.014,.0045,5,4));
  }
  // Laterais: mechas curtas acompanhando a orelha, sem cobrir o rosto.
  for(const side of [-1,1])for(let i=0;i<5;i++){
   const a=side*(1.05+i*.16),t=.20+i*.14,
    root=c.surface(a,t,.003),
    mid=c.surface(a,t+.22,.016),
    end=c.surface(a,t+.34,.008);
   end.x+=side*.006;end.y-=.010;
   parts.push(strand([root,mid,end],.015,.0045,5,4));
  }
  // Nuca: fios mais longos caindo um pouco, dá o peso do corte.
  for(let i=0;i<8;i++){
   const a=Math.PI-.85+i*.22,
    root=c.surface(a,.30,.004),
    mid=c.surface(a,.78,.020),
    end=c.surface(a,.96,.010);
   end.y-=.022;end.z-=.004;
   parts.push(strand([root,mid,end],.016,.005,5,4));
  }
  return parts;
 },
 'lab-long':c=>{const parts=[c.scalp({density:.85})];for(let i=0;i<20;i++){const a=i/20*Math.PI*2,front=Math.cos(a)>.55,root=c.surface(a,.23,.003),part=Math.sin(a)>=0?1:-1,flow=front?part*.95:a,side=c.surface(flow,1.15,.018),end=side.clone();end.y=front?1.60:1.49+.025*Math.sin(i*2.4);end.x+=Math.sin(flow)*.017;end.z+=Math.cos(flow)*.014;parts.push(strand([root,c.surface(flow,.7,.026),side,end],.017,.006,12,5));}return parts;},
 'lab-low-fade':c=>[c.scalp({density:.93}),...swept(c,{count:14,rows:1,start:.75,end:-.95,volume:.008,width:.008})],
 'lab-mid-fade':c=>[c.scalp({raise:.009,density:.8}),...swept(c,{count:12,start:.82,end:-.55,volume:.018,width:.012,part:.018})],
 'lab-high-fade':c=>[c.scalp({raise:.024,density:.7}),...curls(c,{count:29,extent:.88,radius:.009,coil:1.4})],
 'lab-american':c=>{
  // Topo plano com contorno próprio e laterais cônicas (não uma esfera escalada).
  const parts=[c.scalp({raise:.008,density:.7})],p=[],uv=[],idx=[],rings=5,sides=20;
  for(let r=0;r<=rings;r++)for(let i=0;i<=sides;i++){const a=i/sides*Math.PI*2,t=(rings-r)/rings,base=c.surface(a,.95,0),q=base.clone();q.x*=t;q.z=.045+(q.z-.045)*t;q.y=r===0?base.y:1.833+.0015*Math.sin(i*2.1)*t;p.push(...q.toArray());uv.push(i/sides,r/rings);if(r<rings&&i<sides){const k=r*(sides+1)+i;idx.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();parts.push(g);return parts;
 },
 'lab-afro':c=>{
  // Volume crespo contínuo e irregular: não esferas/beads separadas.
  const p=[],uv=[],idx=[],sides=40,rings=18;
  for(let r=0;r<=rings;r++)for(let i=0;i<=sides;i++){const a=i/sides*Math.PI*2,t=.001+r/rings*1.36,noise=Math.sin(a*13+t*9)*Math.sin(t*18)+.5*Math.cos(a*21-t*14),volume=(.030+.008*noise*Math.sin(t))*(1-T.MathUtils.smoothstep(t,1.08,1.36)),q=c.surface(a,t,volume);p.push(...q.toArray());uv.push(i/sides,r/rings);if(r<rings&&i<sides){const k=r*(sides+1)+i;idx.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return[c.scalp({density:.9}),g,...curls(c,{count:12,extent:1.25,radius:.008,coil:1.6})];
 },
 'lab-curly':c=>[c.scalp({density:.9}),...curls(c,{count:45,extent:.98,radius:.010,coil:1.8})],
 'lab-wavy':c=>[c.scalp({density:.85}),...swept(c,{count:14,start:1.0,end:-1.15,volume:.020,wave:.008,width:.012})],
 'lab-straight':c=>[c.scalp({density:.85}),...swept(c,{count:17,start:-.85,end:1.09,volume:.014,width:.010,part:-.013})],
 'lab-dreads':c=>{const parts=[c.scalp({density:.85})];for(let i=0;i<24;i++){const a=i*2.4,t=.30+Math.sqrt(i/24)*.85,p=c.surface(a,t,.004),d=V(Math.sin(a),0,Math.cos(a)),side=Math.cos(a)>.5;parts.push(strand([p,p.clone().addScaledVector(d,.024).add(V(0,.014,0)),c.surface(a,1.13,.028),c.surface(a,1.13,.028).add(V(.007*Math.sin(i),side?-.025:-.085,.004))],.008,.008,11,6));}return parts;},
 'lab-braids':c=>{const parts=[c.scalp({density:.4})];for(let row=0;row<7;row++)for(const phase of [0,Math.PI]){const pts=[];for(let j=0;j<=22;j++){const t=1.04-j/22*2.45,x=(row-3)*.20,q=c.surface(Math.atan2(x,t),Math.min(1.42,Math.hypot(x,t)),.005);q.x+=Math.sin(j*1.7+phase)*.003;q.y+=Math.cos(j*1.7+phase)*.002;pts.push(q);}parts.push(strand(pts,.0037,.0037,22,5));}return parts;},
 'lab-shaved':c=>[c.scalp({density:.47})],
 'lab-medium':c=>{const parts=[c.scalp({density:.9})];for(let i=0;i<18;i++){const a=i/18*Math.PI*2,p=c.surface(a,.28,.006),front=Math.cos(a)>.5,tip=c.surface(a,1.18,.018).add(V(.008*Math.sin(i),front?-.012:-.065,0));parts.push(strand([p,c.surface(a,.65,.024),c.surface(a,1.03,.025),tip],.016,.009,10,5));}return parts;},
 'lab-quiff':c=>[c.scalp({raise:.006,density:.8}),...swept(c,{count:13,start:.92,end:-.7,volume:.051,width:.012,part:.01})],
 'lab-design':c=>[c.scalp({density:.8,design:true}),...swept(c,{count:10,start:.74,end:-.85,volume:.012,width:.010,part:.02})]
};
export function labHairGeometry(mesh,style,body){
 if(style==='lab-none'||!Object.hasOwn(LAB_HAIR,style)||!body)return null;
 const head=mesh.skeleton.bones.findIndex(b=>/Head$/.test(b.name)),key=style+':'+head+':'+body.geometry.uuid;if(cache.has(key))return cache.get(key);
 const c=context(body);let pieces;try{pieces=BUILDERS[style](c);}finally{c.dispose();}
 const flat=pieces.map(p=>{if(!p.attributes.coverage)p.setAttribute('coverage',new T.Float32BufferAttribute(new Float32Array(p.attributes.position.count).fill(1),1));return p.index?p.toNonIndexed():p;});
 const g=mergeGeometries(flat,false);for(const p of new Set([...pieces,...flat]))p.dispose();const n=g.attributes.position.count,skin=new Uint16Array(n*4),weights=new Float32Array(n*4);for(let i=0;i<n;i++){skin[i*4]=head;weights[i*4]=1;}
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));g.computeBoundingBox();g.computeBoundingSphere();g.userData={labHair:style,pieces:pieces.length,shared:true};cache.set(key,g);return g;
}
let texture;
/**
 * Cabelo do laboratório. `color` é a raiz e `tipColor` (opcional) pinta as
 * pontas — é assim que o moicano do Neymar 2011/12 aparece: escuro na raiz e
 * descolorido nas pontas. O degradê é feito pela coordenada `uv.y` de cada
 * mecha (0 = raiz, 1 = ponta), que é justamente o que os builders gravam.
 */
export function labHairMaterial(color,tipColor=null){
 if(!texture){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d'),data=ctx.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,noise=((Math.imul(x+7,73)^Math.imul(y+11,151))&255)/255,grain=172+noise*36+Math.sin(x*2+y*.14)*26;data.data[i]=data.data[i+1]=data.data[i+2]=grain;data.data[i+3]=255;}ctx.putImageData(data,0,0);texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.userData.shared=true;}
 const m=new T.MeshStandardMaterial({name:'XFC | isolated hair',map:texture,color,roughness:.94,metalness:0,side:T.DoubleSide});
 // Raiz escura e ponta clara só fazem sentido com cabelo escuro; com cabelo
 // já claro o degradê some (senão o topo viraria um bloco chapado).
 const tip=tipColor&&new T.Color(color).getHSL({h:0,s:0,l:0}).l<.42?new T.Color(tipColor):null;
 // O fundo do degradê começa na metade da mecha (o "loiro" de 2011 era só
 // nas pontas, não em todo o topo).
 const tipHex=tip?tip.getHexString():'';
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute float coverage; varying float vHairCoverage; varying vec2 vHairUv;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHairCoverage=coverage;vHairUv=uv;');
  s.fragmentShader='varying float vHairCoverage; varying vec2 vHairUv;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>\nfloat grain=fract(sin(dot(floor(vMapUv*512.),vec2(12.9898,78.233)))*43758.5453);if(vHairCoverage<grain)discard;`+(tip?`\n{float tipMix=smoothstep(.46,.92,vHairUv.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${tip.r.toFixed(3)},${tip.g.toFixed(3)},${tip.b.toFixed(3)}),tipMix);}`:''));
 };
 m.customProgramCacheKey=()=> 'xfc-isolated-hair-v3'+(tipHex?'t'+tipHex:'');m.userData.hairOnly=true;m.userData.tipColor=tipHex||null;return m;
}
