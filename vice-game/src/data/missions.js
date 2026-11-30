// Protagonistas, armas e campanha de missões de Vice Leonida (GTA VI Mobile).

export const CHARACTERS = Object.freeze([
  {
    id: 'lucia',
    name: 'Lucia Caminos',
    role: 'Especialista em assaltos e velocidade',
    bio: 'Nascida para dominar as ruas de Leonida. Ágil a pé, mira firme e reflexos rápidos no volante.',
    outfitTop: '#ff2a85',
    outfitBottom: '#2b4570',
    skin: '#c98a63',
    hair: '#1f1412',
    speedBonus: 1.06,
    maxHealth: 120,
    maxArmor: 100
  },
  {
    id: 'jason',
    name: 'Jason Duval',
    role: 'Piloto de fuga e força tática',
    bio: 'Veterano das estradas costeiras de Vice. Aguenta mais impacto e domina muscle cars e motos.',
    outfitTop: '#2ec4b6',
    outfitBottom: '#3d405b',
    skin: '#dca884',
    hair: '#5c4028',
    speedBonus: 1.0,
    maxHealth: 135,
    maxArmor: 100
  }
]);

export function getCharacter(id) {
  return CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
}

export const WEAPONS = Object.freeze([
  {
    id: 'fist',
    name: 'Punhos',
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
    slot: 1,
    damage: 34,
    range: 52,
    fireRate: 0.24,
    spread: 0.025,
    ammoCost: 1,
    defaultAmmo: 120,
    price: 650,
    color: '#00f5d4'
  },
  {
    id: 'smg',
    name: 'Micro-SMG Vice',
    slot: 2,
    damage: 22,
    range: 46,
    fireRate: 0.095,
    spread: 0.055,
    ammoCost: 1,
    defaultAmmo: 240,
    price: 1800,
    color: '#ff9f1c'
  },
  {
    id: 'shotgun',
    name: 'Escopeta Leonida',
    slot: 3,
    damage: 19,
    pellets: 6,
    range: 26,
    fireRate: 0.68,
    spread: 0.14,
    ammoCost: 1,
    defaultAmmo: 48,
    price: 2600,
    color: '#ff2a85'
  },
  {
    id: 'rifle',
    name: 'Carabina Assalto AR',
    slot: 4,
    damage: 32,
    range: 74,
    fireRate: 0.12,
    spread: 0.03,
    ammoCost: 1,
    defaultAmmo: 210,
    price: 4200,
    color: '#9b6bff'
  }
]);

export function getWeapon(id) {
  return WEAPONS.find(w => w.id === id) || WEAPONS[0];
}

// Campanha de Missões em Vice Leonida: cada missão tem estágios claros com coordenadas no mapa
export const MISSIONS = Object.freeze([
  {
    id: 'welcome-vice',
    number: 1,
    title: 'Bem-vindo a Vice Beach',
    giver: 'Lucia & Jason',
    reward: 2500,
    start: { x: 274, z: 22 },
    summary: 'Pegue um esportivo na Ocean Drive, atravesse a cidade até o Clube Babylon e entregue a encomenda no Hotel.',
    stages: [
      {
        type: 'enter-vehicle',
        prompt: 'Entre em qualquer carro ou moto na Ocean Drive (botão ENTRAR).',
        x: 300,
        z: 18,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Dirija até a frente do Clube Babylon na Washington Strip.',
        x: 170,
        z: -190,
        radius: 13
      },
      {
        type: 'checkpoint',
        prompt: 'Atravesse o Midtown até o mirante do Canal de Biscayne.',
        x: -90,
        z: 0,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Volte para o Hotel Ocean Star para guardar o dinheiro.',
        x: 300,
        z: 36,
        radius: 14
      }
    ]
  },
  {
    id: 'neon-sprint',
    number: 2,
    title: 'Corrida Neon na Orla',
    giver: 'Rafa · Street Club',
    reward: 5000,
    timeLimit: 95,
    start: { x: 300, z: -120 },
    summary: 'Complete o circuito de alta velocidade pela Ocean Drive e Washington Strip antes do cronômetro zerar.',
    stages: [
      {
        type: 'enter-vehicle',
        prompt: 'Assuma o volante de um carro ou moto rápida para largar!',
        x: 300,
        z: -120,
        radius: 16
      },
      {
        type: 'checkpoint',
        prompt: 'Checkpoint 1/4 — Rasgue o sul da Ocean Drive!',
        x: 300,
        z: 275,
        radius: 15
      },
      {
        type: 'checkpoint',
        prompt: 'Checkpoint 2/4 — Curva fechada para a Washington Strip!',
        x: 170,
        z: 280,
        radius: 15
      },
      {
        type: 'checkpoint',
        prompt: 'Checkpoint 3/4 — Acelere rumo ao norte de Leonida!',
        x: 170,
        z: -280,
        radius: 15
      },
      {
        type: 'checkpoint',
        prompt: 'Linha de Chegada — Feche na frente do Píer de Vice Beach!',
        x: 300,
        z: -140,
        radius: 16
      }
    ]
  },
  {
    id: 'canal-courier',
    number: 3,
    title: 'Conexão Downtown',
    giver: 'Dre · Marina Docks',
    reward: 8500,
    start: { x: 335, z: -140 },
    summary: 'Busque a maleta blindada nas docas do Porto de Gellhorn, mas cuidado: a VCPD está monitorando a ponte!',
    stages: [
      {
        type: 'checkpoint',
        prompt: 'Cruze a ponte central até o Distrito Portuário de Gellhorn.',
        x: -420,
        z: 240,
        radius: 14,
        addWanted: 2
      },
      {
        type: 'checkpoint',
        prompt: 'A polícia cercou a ponte! Passe na Oficina Neon Customs para despistar a VCPD ou fuja.',
        x: 40,
        z: -68,
        radius: 13,
        clearWanted: true
      },
      {
        type: 'checkpoint',
        prompt: 'Entregue a maleta limpa na cobertura comercial de Midtown.',
        x: -90,
        z: 140,
        radius: 14
      }
    ]
  },
  {
    id: 'bank-heist-leonida',
    number: 4,
    title: 'O Grande Golpe de Leonida',
    giver: 'Lucia & Jason · Plano Final',
    reward: 25000,
    start: { x: -216, z: -65 },
    summary: 'Invada o cofre externo do Banco Nacional em Downtown, enfrente o cerco policial de 4 estrelas e escape até a Marina!',
    stages: [
      {
        type: 'checkpoint',
        prompt: 'Posicione-se na porta do Banco Nacional de Leonida para abrir o cofre.',
        x: -240,
        z: -65,
        radius: 13,
        addWanted: 4
      },
      {
        type: 'escape-wanted',
        prompt: 'Alarme disparado (4 ★)! Despiste as viaturas ou use uma Oficina Customs!',
        x: 40,
        z: -68,
        radius: 14
      },
      {
        type: 'checkpoint',
        prompt: 'Leve o ouro até o Píer de Vice Beach para comemorar o golpe perfeito!',
        x: 375,
        z: -140,
        radius: 15
      }
    ]
  }
]);

export function nextAvailableMission(completedIds = []) {
  const done = new Set(completedIds);
  return MISSIONS.find(m => !done.has(m.id)) || MISSIONS[0];
}
