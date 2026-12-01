// Protagonista único (Rafael), arsenal 3D realista e campanha de missões de Vice Leonida (GTA VI Mobile).

export const CHARACTERS = Object.freeze([
  {
    id: 'rafael',
    name: 'Rafael',
    role: 'Protagonista · Rei das Ruas de Vice Leonida',
    bio: 'Especialista em fugas de alta velocidade, assaltos a cofres bancários e combate tático pelas pontes e rodovias de Leonida.',
    outfitTop: '#1f6feb',
    outfitBottom: '#1c2541',
    skin: '#d49a74',
    hair: '#1b1411',
    speedBonus: 1.06,
    maxHealth: 135,
    maxArmor: 100
  }
]);

export function getCharacter(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}

// `grip`: 'none' | 'pistol' | 'rifle' (usado pela animação 3D das mãos/braços e pela malha 3D detalhada!)
export const WEAPONS = Object.freeze([
  {
    id: 'fist',
    name: 'Punhos',
    grip: 'none',
    slot: 0,
    damage: 24,
    range: 2.8,
    fireRate: 0.36,
    spread: 0,
    ammoCost: 0,
    price: 0,
    color: '#ffffff'
  },
  {
    id: 'pistol',
    name: 'Pistola 9mm Tática',
    grip: 'pistol',
    slot: 1,
    damage: 36,
    range: 55,
    fireRate: 0.24,
    spread: 0.022,
    ammoCost: 1,
    defaultAmmo: 120,
    price: 650,
    color: '#00f5d4'
  },
  {
    id: 'smg',
    name: 'Submetralhadora MP-Vice',
    grip: 'pistol',
    slot: 2,
    damage: 24,
    range: 48,
    fireRate: 0.095,
    spread: 0.05,
    ammoCost: 1,
    defaultAmmo: 240,
    price: 1800,
    color: '#ff9f1c'
  },
  {
    id: 'shotgun',
    name: 'Escopeta Tática 12GA',
    grip: 'rifle',
    slot: 3,
    damage: 21,
    pellets: 6,
    range: 28,
    fireRate: 0.66,
    spread: 0.13,
    ammoCost: 1,
    defaultAmmo: 48,
    price: 2600,
    color: '#ff2a85'
  },
  {
    id: 'rifle',
    name: 'Fuzil Carabina M4-AR',
    grip: 'rifle',
    slot: 4,
    damage: 35,
    range: 78,
    fireRate: 0.115,
    spread: 0.025,
    ammoCost: 1,
    defaultAmmo: 240,
    price: 4200,
    color: '#9b6bff'
  }
]);

export function getWeapon(id) {
  return WEAPONS.find(w => w.id === id) || WEAPONS[0];
}

// Campanha de Missões de Rafael em Vice Leonida, Palm Bay e Vice Keys
export const MISSIONS = Object.freeze([
  {
    id: 'welcome-vice',
    number: 1,
    title: 'Chegada de Rafael em Vice Beach',
    giver: 'Rafael · Safehouse',
    reward: 2500,
    start: { x: 274, z: 22 },
    summary: 'Pegue um carro na Ocean Drive, passe pelo Clube Babylon e teste a ponte rumo ao continente.',
    stages: [
      {
        type: 'enter-vehicle',
        prompt: 'Entre em um carro ou moto na Ocean Drive (botão ENTRAR).',
        x: 300,
        z: 18,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Dirija até a frente do Clube Babylon na Washington Strip.',
        x: 170,
        z: -190,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Cruze a Ponte Central sobre o Canal de Biscayne.',
        x: -154,
        z: 0,
        radius: 16
      },
      {
        type: 'checkpoint',
        prompt: 'Volte para o Hotel Ocean Star para guardar o pagamento.',
        x: 300,
        z: 36,
        radius: 14
      }
    ]
  },
  {
    id: 'corvette-container',
    number: 2,
    title: 'O Corvette Secreto do Container',
    giver: 'Docas de Port Gellhorn',
    reward: 6500,
    start: { x: -240, z: 140 },
    summary: 'Vá até o Pátio do Porto em Port Gellhorn, encontre o container especial aberto, resgate o Corvette Stingray exclusivo e leve-o até a praia!',
    stages: [
      {
        type: 'checkpoint',
        prompt: 'Vá até o container especial no Porto de Port Gellhorn (sudoeste).',
        x: -432,
        z: 312,
        radius: 14
      },
      {
        type: 'enter-vehicle',
        prompt: 'Entre no Corvette Stingray Especial guardado dentro do container!',
        x: -432,
        z: 320,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Acelere com o Corvette Especial até a entrada do Píer da Roda-Gigante em Vice Beach!',
        x: 300,
        z: -140,
        radius: 16
      }
    ]
  },
  {
    id: 'bank-heist-leonida',
    number: 3,
    title: 'Golpe ao Cofre Nacional (6 Estrelas)',
    giver: 'Rafael · Operação Cofre',
    reward: 18000,
    start: { x: -240, z: -30 },
    summary: 'Entre a pé pelas portas abertas do Banco Nacional de Leonida, invada o cofre nos fundos (ativa 6 ESTRELAS na hora!) e escape para a cidade norte de Palm Bay!',
    stages: [
      {
        type: 'checkpoint',
        prompt: 'Entre pela porta principal do Banco Nacional de Leonida e chegue até o COFRE nos fundos!',
        x: -292,
        z: -65,
        radius: 5.5,
        addWanted: 6
      },
      {
        type: 'checkpoint',
        prompt: '6 ESTRELAS ATIVADAS! Saia do banco, pegue o carro de fuga e atravesse a Ponte Norte rumo a Palm Bay!',
        x: 40,
        z: -650,
        radius: 18
      },
      {
        type: 'escape-wanted',
        prompt: 'Despiste a VCPD em Palm Bay ou passe numa Oficina Neon Customs!',
        x: 40,
        z: -68,
        radius: 15,
        clearWanted: true
      }
    ]
  },
  {
    id: 'keys-run',
    number: 4,
    title: 'Fuga pelas Pontes de Vice Keys',
    giver: 'Marina Sul',
    reward: 12000,
    timeLimit: 135,
    start: { x: 170, z: 280 },
    summary: 'Rasgue a rodovia costeira sul, atravesse a grande ponte oceânica até a ilha de Vice Keys e chegue ao Farol antes do tempo acabar!',
    stages: [
      {
        type: 'enter-vehicle',
        prompt: 'Pegue um veículo veloz para cruzar a Ponte Oceânica Sul!',
        x: 170,
        z: 280,
        radius: 16
      },
      {
        type: 'checkpoint',
        prompt: 'Cruze a Ponte Suspensa sobre o mar rumo a Vice Keys!',
        x: 170,
        z: 530,
        radius: 18
      },
      {
        type: 'checkpoint',
        prompt: 'Contorne a estrada costeira da ilha de Vice Keys até o Farol!',
        x: 245,
        z: 690,
        radius: 18
      }
    ]
  }
]);

export function nextAvailableMission(completedIds = []) {
  const done = new Set(completedIds);
  return MISSIONS.find(m => !done.has(m.id)) || MISSIONS[0];
}
