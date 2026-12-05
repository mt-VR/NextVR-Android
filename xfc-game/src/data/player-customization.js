// Catálogo opt-in do laboratório: não migra nem troca cortes do elenco.
export const LAB_HAIR={
 'lab-none':'Sem cabelo',
 'lab-reference-mohawk':'Moicano Neymar 2011/12 · faixa alta, laterais raspadas',
 'lab-ronaldo-2018':'Cristiano Ronaldo 2018 · risca alta e mechas loiras',
 'lab-messi-2018':'Lionel Messi 2018 · degradê clássico e mechas douradas',
 'lab-neymar-ragnarok-2018':'Neymar Ragnarok 2017/18 · topo descolorido e revolto',
 'lab-ragnarok':'Ragnarok clássico · topo volumoso penteado para trás','lab-long':'Longo · camadas soltas',
 'lab-low-fade':'Degradê baixo · topo curto','lab-mid-fade':'Degradê médio · penteado','lab-high-fade':'Degradê alto · topo separado',
 'lab-american':'Corte americano · topo plano','lab-afro':'Crespo · volume texturizado','lab-curly':'Cacheado · cachos 3D','lab-wavy':'Ondulado · ondas',
 'lab-straight':'Liso · mechas','lab-dreads':'Dreads · cordões','lab-braids':'Tranças · fileiras',
 'lab-shaved':'Raspado rente','lab-medium':'Médio · camadas','lab-quiff':'Topete · volume frontal','lab-design':'Desenhos laterais · sulcos'
};
export const ACCESSORY_COLORS={white:'#eeeede',black:'#161719',red:'#be242d',green:'#529442',orange:'#e37d24',yellow:'#e1cb36',purple:'#7954a5'};
export const ACCESSORY_LABELS={none:'Sem acessório',white:'Branca',black:'Preta',red:'Vermelha',green:'Verde',orange:'Laranja',yellow:'Amarela',purple:'Roxa'};
export const GLOVE_LABELS={none:'Sem luvas',black:'Pretas',white:'Brancas',red:'Vermelhas',green:'Verdes',orange:'Laranjas',yellow:'Amarelas',purple:'Roxas'};

// IDs antigos continuam válidos no save; o editor oferece apenas os cortes novos.
// `lab-mohawk` (crista estriada) foi RETIRADO a pedido do usuário; saves que
// ainda apontam para ele caem no moicano da referência em vez de ficarem
// carecas (o estilo deixaria de existir no laboratório).
export const CAREER_HAIR_ALIAS={short:'lab-low-fade',fade:'lab-mid-fade',curly:'lab-curly',afro:'lab-afro',bald:'lab-shaved',mohawk:'lab-reference-mohawk','lab-mohawk':'lab-reference-mohawk',side:'lab-straight',long:'lab-medium',neymar:'lab-ragnarok',braids:'lab-braids',dreads:'lab-dreads'};
