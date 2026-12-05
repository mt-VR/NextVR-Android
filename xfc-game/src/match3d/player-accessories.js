// Luvas são cascas skinned extraídas da mão atual: mesmos vértices/pesos,
// com folga exterior. O rig atual não possui ossos individuais de dedos.
import {THREE as T} from './engine.js';
import {ACCESSORY_COLORS} from '../data/player-customization.js';

function tattooMap(kind){
 const w=256,h=256;
 let tex;
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  g.clearRect(0,0,w,h);
  g.strokeStyle='rgba(22,18,16,0.92)';
  g.fillStyle='rgba(22,18,16,0.78)';
  g.lineCap='round';g.lineJoin='round';
  const band=(y,amp=14)=>{g.beginPath();g.moveTo(12,y);g.bezierCurveTo(70,y-amp,186,y+amp,244,y);g.stroke();};
  const star=(x,y,r)=>{g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,rr=i%2?r*.38:r;g[i?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();g.stroke();};
  g.lineWidth=2.4;
  if(kind==='sleeve'){
   g.lineWidth=3.1;band(48,10);band(96,16);band(152,12);band(208,18);
   g.lineWidth=2;star(128,78,22);star(86,168,14);star(176,188,16);
   g.beginPath();g.moveTo(128,28);g.lineTo(158,70);g.lineTo(128,92);g.lineTo(98,70);g.closePath();g.stroke();
   g.beginPath();g.moveTo(40,120);g.lineTo(70,150);g.lineTo(40,180);g.stroke();
   g.beginPath();g.moveTo(216,120);g.lineTo(186,150);g.lineTo(216,180);g.stroke();
  }else if(kind==='calf'){
   g.lineWidth=3;band(70,12);band(186,14);
   g.lineWidth=2.2;star(128,128,34);
   g.beginPath();g.arc(128,128,48,0,Math.PI*2);g.stroke();
   g.beginPath();g.moveTo(128,70);g.lineTo(128,186);g.moveTo(70,128);g.lineTo(186,128);g.stroke();
  }else{
   g.lineWidth=2.6;
   g.beginPath();g.moveTo(128,36);g.quadraticCurveTo(188,88,228,128);g.quadraticCurveTo(188,168,128,220);g.stroke();
   g.beginPath();g.moveTo(128,36);g.quadraticCurveTo(68,88,28,128);g.quadraticCurveTo(68,168,128,220);g.stroke();
   star(128,128,28);
   g.beginPath();g.arc(128,128,18,0,Math.PI*2);g.stroke();
  }
  tex=new T.CanvasTexture(c);
 }else{
  const data=new Uint8Array(w*h*4);
  tex=new T.DataTexture(data,w,h,T.RGBAFormat);
 }
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.needsUpdate=true;
 tex.colorSpace=T.SRGBColorSpace||tex.colorSpace;
 return tex;
}

function addProtectiveFaceMask(head,kind,materials,ownedGeometries){
 // Casco anatômico plano-convexo: contorno acompanha testa/maçãs/queixo e os
 // olhos e a boca são aberturas reais, não círculos pintados numa esfera.
 const shell=new T.Shape();
 shell.moveTo(0,.071);shell.bezierCurveTo(-.050,.071,-.073,.052,-.074,.020);
 shell.bezierCurveTo(-.074,-.008,-.061,-.031,-.046,-.041);
 shell.bezierCurveTo(-.038,-.061,-.022,-.071,0,-.076);
 shell.bezierCurveTo(.022,-.071,.038,-.061,.046,-.041);
 shell.bezierCurveTo(.061,-.031,.074,-.008,.074,.020);
 shell.bezierCurveTo(.073,.052,.050,.071,0,.071);
 for(const x of [-.036,.036]){const eye=new T.Path();eye.absellipse(x,.023,.025,.012,0,Math.PI*2,false);shell.holes.push(eye);}
 const mouth=new T.Path();mouth.absellipse(0,-.038,.020,.010,0,Math.PI*2,false);shell.holes.push(mouth);
 const g=new T.ExtrudeGeometry(shell,{depth:.005,bevelEnabled:true,bevelSegments:1,bevelSize:.0015,bevelThickness:.0015,curveSegments:12});
 const colors={white:0xf4f4f0,team:0x1c4fd8,france:0x153f8f,brazil:0x138447,nike:0x111214,black:0x161719};
 const material=new T.MeshStandardMaterial({color:colors[kind]||colors.black,roughness:.72,metalness:.06,side:T.DoubleSide});
 const group=new T.Group();group.name='xfc-career-facemask';
 const plate=new T.Mesh(g,material);plate.name='xfc-career-facemask-shell';group.add(plate);
 materials.push(material);ownedGeometries.push(g);
 const detail=(geometry,color,name,z=.007)=>{const m=new T.MeshStandardMaterial({color,roughness:.7,metalness:.03,side:T.DoubleSide}),mesh=new T.Mesh(geometry,m);mesh.name=name;mesh.position.z=z;group.add(mesh);materials.push(m);ownedGeometries.push(geometry);return mesh;};
 if(kind==='france'){
  // Tricolor vertical sobre a ponte/testa, como a máscara francesa de treino.
  for(const [x,color] of [[-.008,0x174a96],[0,0xf4f4ef],[.008,0xd92734]]){const bar=detail(new T.BoxGeometry(.008,.047,.0018),color,'xfc-mask-france-stripe');bar.position.set(x,.045,.007);}
 }else if(kind==='brazil'){
  const brow=detail(new T.BoxGeometry(.092,.008,.0018),0xf2d232,'xfc-mask-brazil-band');brow.position.set(0,.052,.007);
  const badge=detail(new T.CircleGeometry(.010,16),0x214eae,'xfc-mask-brazil-badge',.0082);badge.position.set(0,.052,.0082);
 }else if(kind==='nike'){
  // Swoosh em relevo: lâmina curva ascendente, branca sobre casco preto.
  const swoosh=new T.Shape();swoosh.moveTo(-.030,-.050);swoosh.quadraticCurveTo(-.010,-.059,.030,-.025);swoosh.quadraticCurveTo(.006,-.040,-.018,-.043);swoosh.quadraticCurveTo(-.025,-.044,-.030,-.050);
  detail(new T.ShapeGeometry(swoosh,8),0xf5f5f1,'xfc-mask-nike-mark',.008);
 }
 // Duas tiras laterais abraçam a cabeça e deixam o casco legível de perfil.
 const strapMaterial=new T.MeshStandardMaterial({color:kind==='white'?0xd8d8d4:0x17181a,roughness:.92});materials.push(strapMaterial);
 for(const y of [.045,-.018])for(const side of [-1,1]){
  const curve=new T.CatmullRomCurve3([new T.Vector3(side*.070,y,.001),new T.Vector3(side*.088,y-.004,-.030),new T.Vector3(side*.060,y-.008,-.105),new T.Vector3(0,y-.010,-.128)]);
  const strapG=new T.TubeGeometry(curve,10,.0032,5,false),strap=new T.Mesh(strapG,strapMaterial);strap.name='xfc-career-facemask-strap';group.add(strap);ownedGeometries.push(strapG);
 }
 group.position.set(0,-.014,.078);head.add(group);
}

export function addPlayerAccessories(model,options,materials,ownedGeometries){
 let body;model.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const micah=[].concat(o.material).some(m=>m.name==='Micah | anatomical body.body');
  const openPitchbox=o.name==='SuperHero_Male'||[].concat(o.material).some(m=>m.name==='MI_Superhero_Male');
  if(micah||openPitchbox)body=o;
 });if(!body)return;
 const gloveColor=options.gloves===undefined&&options.isKeeper?'white':options.gloves;
 const professional=options.gloveModel==='pro'||options.isKeeper&&options.gloveModel!=='winter';
 if(gloveColor&&gloveColor!=='none'){
  const source=body.geometry.index?body.geometry.toNonIndexed():body.geometry,attrs=source.attributes,p=attrs.position,n=attrs.normal,si=attrs.skinIndex,sw=attrs.skinWeight;
  const values={position:[],normal:[],uv:[],skinIndex:[],skinWeight:[]};
  const isHand=i=>{let w=0;for(let j=0;j<4;j++)if(/Hand$|hand_[lr]$/i.test(body.skeleton.bones[si.getComponent(i,j)]?.name||''))w+=sw.getComponent(i,j);return w>.55;};
  const read=i=>({p:new T.Vector3().fromBufferAttribute(p,i),n:new T.Vector3().fromBufferAttribute(n,i),uv:[attrs.uv.getX(i),attrs.uv.getY(i)],j:[0,1,2,3].map(k=>si.getComponent(i,k)),w:[0,1,2,3].map(k=>sw.getComponent(i,k))});
  function mix(a,b,t){const influence=new Map();for(const [v,f]of [[a,1-t],[b,t]])v.j.forEach((j,k)=>influence.set(j,(influence.get(j)||0)+v.w[k]*f));const list=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4);while(list.length<4)list.push([0,0]);const sum=list.reduce((s,p)=>s+p[1],0);return{p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),uv:a.uv.map((v,k)=>v+(b.uv[k]-v)*t),j:list.map(p=>p[0]),w:list.map(p=>p[1]/sum)};}
  const handCutoff=body.name==='SuperHero_Male'?Infinity:1.063;
  for(let layer=0;layer<(professional?2:1);layer++)for(let i=0;i<p.count;i+=3){
   if(![i,i+1,i+2].some(isHand))continue;
   if(layer&&![i,i+1,i+2].every(j=>n.getZ(j)<-.2&&(handCutoff===Infinity||p.getY(j)>.91)))continue;
   const tri=[read(i),read(i+1),read(i+2)],poly=[];
   for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],da=handCutoff-a.p.y,db=handCutoff-b.p.y;if(da>=0)poly.push(a);if((da>=0)!==(db>=0))poly.push(mix(a,b,da/(da-db)));}
   for(let k=1;k<poly.length-1;k++)for(const vertex of [poly[0],poly[k],poly[k+1]]){
    const padding=professional?.0045+layer*.0025:.002,out=vertex.p.clone().addScaledVector(vertex.n,padding);
    values.position.push(...out.toArray());values.normal.push(...vertex.n.toArray());values.uv.push(...vertex.uv);values.skinIndex.push(...vertex.j);values.skinWeight.push(...vertex.w);
   }
  }
  const g=new T.BufferGeometry();for(const [key,valuesArray]of Object.entries(values))g.setAttribute(key,key==='skinIndex'?new T.Uint16BufferAttribute(valuesArray,4):new T.Float32BufferAttribute(valuesArray,key==='uv'?2:key==='skinWeight'?4:3));
  const material=new T.MeshStandardMaterial({color:ACCESSORY_COLORS[gloveColor]||'#eeeede',roughness:professional?.83:1,metalness:0,side:T.DoubleSide});
  const gloves=new T.SkinnedMesh(g,material);gloves.name='xfc-fitted-gloves';gloves.userData={type:professional?'pro':'winter',padding:professional?.0045:.002};gloves.bind(body.skeleton,body.bindMatrix);gloves.frustumCulled=false;body.parent.add(gloves);materials.push(material);ownedGeometries.push(g);
  if(source!==body.geometry)source.dispose();
 }
 // Pulseiras elípticas, sem caixa azul/ciano sobre a luva. Podem combinar com ela.
 if(options.wristband&&options.wristband!=='none'){
  const sides=options.wristbandSide==='both'?['Left','Right']:options.wristbandSide==='right'?['Right']:['Left'];
  for(const side of sides){
   const hand=body.skeleton.bones.find(b=>b.name.endsWith(side+'Hand'));if(!hand)continue;
   const pos=body.geometry.attributes.position,sign=side==='Left'?1:-1,points=[];
   for(let i=0;i<pos.count;i++)if(pos.getX(i)*sign>.22&&Math.abs(pos.getY(i)-1.040)<.018)points.push([pos.getX(i),pos.getZ(i)]);
   const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),loX=xs.length?Math.min(...xs):sign*.29-.027,hiX=xs.length?Math.max(...xs):sign*.29+.027,loZ=zs.length?Math.min(...zs):.01,hiZ=zs.length?Math.max(...zs):.07;
   const padding=gloveColor&&gloveColor!=='none'?.009:.003,rx=(hiX-loX)/2+padding,rz=(hiZ-loZ)/2+padding;
   const g=new T.CylinderGeometry(1,1,.022,16,1,true);g.scale(rx,1,rz);
   const material=new T.MeshStandardMaterial({color:ACCESSORY_COLORS[options.wristband]||'#eeeede',roughness:1,metalness:0,side:T.DoubleSide}),band=new T.Mesh(g,material);
   band.name=side==='Left'?'xfc-career-wristband':'xfc-career-wristband-right';
   if(body.name==='SuperHero_Male'){
    // Quaternius: a junta da mão já é o centro do punho e o antebraço corre
    // no eixo local X. A pulseira fica filha do osso para acompanhar o mocap.
    band.rotation.z=Math.PI/2;band.position.x=side==='Left'?.018:-.018;band.userData.bindWristY=0;
   }else{
    const index=body.skeleton.bones.indexOf(hand);const bind=new T.Matrix4().makeTranslation((loX+hiX)/2,1.040,(loZ+hiZ)/2);body.skeleton.boneInverses[index].clone().multiply(bind).decompose(band.position,band.quaternion,band.scale);band.userData.bindWristY=1.040;
   }
   hand.add(band);materials.push(material);ownedGeometries.push(g);
  }
 }
 const ink=options.tattoo&&options.tattoo!=='none'?options.tattoo:null;
 if(ink){
  const boneName=ink==='calf'?'LeftUpLeg':ink==='chest'?'Spine2':'LeftArm';
  const bone=body.skeleton.bones.find(b=>b.name.endsWith(boneName)||b.name===boneName);
  if(bone){
   const g=ink==='chest'?new T.SphereGeometry(0.078,14,12):new T.CylinderGeometry(ink==='calf'?0.052:0.048,ink==='calf'?0.058:0.055,ink==='sleeve'?0.28:0.2,16,1,true);
   const material=new T.MeshStandardMaterial({
    map:tattooMap(ink),
    color:0xffffff,
    roughness:0.96,
    metalness:0,
    side:T.DoubleSide,
    transparent:true,
    depthWrite:false,
    alphaTest:0.12
   });
   const mesh=new T.Mesh(g,material);
   mesh.name='xfc-career-tattoo';
   if(ink==='chest'){mesh.position.set(0,0.05,0.055);mesh.scale.set(1.05,0.72,0.55);}
   else if(ink==='calf')mesh.position.set(0,-0.22,0);
   else mesh.position.set(0,-0.12,0);
   bone.add(mesh);materials.push(material);ownedGeometries.push(g);
  }
 }
 const mask=options.faceMask&&options.faceMask!=='none'?options.faceMask:null;
 if(mask){const head=body.skeleton.bones.find(b=>/Head$/.test(b.name));if(head)addProtectiveFaceMask(head,mask,materials,ownedGeometries);}
}
