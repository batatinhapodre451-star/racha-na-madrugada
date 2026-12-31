// Conteúdo editável do jogo. stage = região (0..4) em que o item é liberado na loja.
export const START_MONEY = 60000; // teto para comprar o primeiro carro e já mexer nele
export const brl = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
// hp cv, mass kg, grip aderência base (1 = normal), drive tração, vmax só para ficha (km/h, sem limitador)
export const CARS = [
  // opções de início (compra com os R$ 60 mil)
  { id: 'gol', brand: 'Volkswagen', name: 'Gol GTI', year: 1994, price: 22000, stage: 0, hp: 120, mass: 1000, grip: .96, drive: 'FWD', gears: 5, starter: true, from: 'Clássico das ruas brasileiras', colors: ['#c4161c', '#1b2a6b', '#e8e8e6'] },
  { id: 'civic', brand: 'Honda', name: 'Civic Coupé Si', year: 1995, price: 29000, stage: 0, hp: 145, mass: 1080, grip: 1.0, drive: 'FWD', gears: 5, starter: true, from: 'Velozes e Furiosos', colors: ['#0d0d10', '#1c7a3c', '#d8b11a'] },
  { id: 'miata', brand: 'Mazda', name: 'MX-5 Miata', year: 1999, price: 32000, stage: 0, hp: 140, mass: 1030, grip: 1.06, drive: 'RWD', gears: 5, starter: true, from: 'Underground 2', colors: ['#c4161c', '#e8e8e6', '#1456b8'] },
  { id: '240sx', brand: 'Nissan', name: '240SX S14', year: 1997, price: 38000, stage: 0, hp: 165, mass: 1220, grip: 1.0, drive: 'RWD', gears: 5, starter: true, from: 'Underground 2 e Desafio em Tóquio', colors: ['#5b2a86', '#e06a12', '#cfd3d8'] },
  { id: 'eclipse', brand: 'Mitsubishi', name: 'Eclipse GSX', year: 1995, price: 46000, stage: 0, hp: 210, mass: 1420, grip: 1.02, drive: 'AWD', gears: 5, starter: true, from: 'Velozes e Furiosos', colors: ['#52c41a', '#c4161c', '#0d0d10'] },
  // liberados na carreira
  { id: 'jetta', brand: 'Volkswagen', name: 'Jetta', year: 1996, price: 41000, stage: 1, hp: 172, mass: 1250, grip: 1.0, drive: 'FWD', gears: 5, from: 'Velozes e Furiosos', colors: ['#f0f0ee', '#1b2a6b', '#0d0d10'] },
  { id: 's2000', brand: 'Honda', name: 'S2000', year: 2001, price: 78000, stage: 1, hp: 240, mass: 1260, grip: 1.1, drive: 'RWD', gears: 6, from: '+Velozes +Furiosos', colors: ['#e0339a', '#0d0d10', '#f2c40f'] },
  { id: '350z', brand: 'Nissan', name: '350Z', year: 2003, price: 92000, stage: 1, hp: 287, mass: 1470, grip: 1.09, drive: 'RWD', gears: 6, from: 'Underground 2 e Desafio em Tóquio', colors: ['#1456b8', '#0d0d10', '#e06a12'] },
  { id: 'wrx', brand: 'Subaru', name: 'Impreza WRX STI', year: 2004, price: 110000, stage: 1, hp: 300, mass: 1490, grip: 1.14, drive: 'AWD', gears: 6, from: 'Underground 2', colors: ['#123a9c', '#e8e8e6', '#0d0d10'] },
  { id: 'evo', brand: 'Mitsubishi', name: 'Lancer Evolution', year: 2002, price: 118000, stage: 2, hp: 305, mass: 1410, grip: 1.15, drive: 'AWD', gears: 5, from: '+Velozes +Furiosos', colors: ['#d9e021', '#c4161c', '#e8e8e6'] },
  { id: 'rx7', brand: 'Mazda', name: 'RX-7 FD', year: 1993, price: 135000, stage: 2, hp: 320, mass: 1280, grip: 1.15, drive: 'RWD', gears: 5, from: 'Velozes e Furiosos', colors: ['#c4161c', '#e06a12', '#0d0d10'] },
  { id: 'charger', brand: 'Dodge', name: 'Charger R/T', year: 1970, price: 160000, stage: 2, hp: 480, mass: 1750, grip: .98, drive: 'RWD', gears: 4, from: 'Velozes e Furiosos', colors: ['#0b0b0d', '#c4161c', '#e06a12'] },
  { id: 'supra', brand: 'Toyota', name: 'Supra RZ', year: 1994, price: 190000, stage: 2, hp: 420, mass: 1510, grip: 1.15, drive: 'RWD', gears: 6, from: 'Velozes e Furiosos', colors: ['#f26a0f', '#e8e8e6', '#0d0d10'] },
  { id: 'skyline', brand: 'Nissan', name: 'Skyline GT-R R34', year: 1999, price: 260000, stage: 3, hp: 460, mass: 1560, grip: 1.22, drive: 'AWD', gears: 6, from: '+Velozes +Furiosos', colors: ['#c9ced6', '#1456b8', '#5b2a86'] },
  { id: 'm3', brand: 'BMW', name: 'M3 GTR', year: 2005, price: 340000, stage: 3, hp: 510, mass: 1350, grip: 1.26, drive: 'RWD', gears: 6, from: 'Most Wanted', colors: ['#d5d9df', '#1456b8', '#0d0d10'] },
  { id: 'gt500', brand: 'Ford', name: 'Mustang Shelby GT500', year: 2013, price: 390000, stage: 3, hp: 662, mass: 1740, grip: 1.15, drive: 'RWD', gears: 6, from: 'Need for Speed, o filme', colors: ['#b9bfc8', '#123a9c', '#0d0d10'] },
  { id: 'gallardo', brand: 'Lamborghini', name: 'Gallardo', year: 2008, price: 620000, stage: 4, hp: 560, mass: 1430, grip: 1.3, drive: 'AWD', gears: 6, from: 'Most Wanted', colors: ['#f2c40f', '#e06a12', '#e8e8e6'] },
  { id: 'veyron', brand: 'Bugatti', name: 'Veyron', year: 2010, price: 1400000, stage: 4, hp: 1200, mass: 1840, grip: 1.3, drive: 'AWD', gears: 7, from: 'Need for Speed, o filme', colors: ['#123a9c', '#0d0d10', '#c4161c'] },
  { id: 'agera', brand: 'Koenigsegg', name: 'Agera R', year: 2012, price: 1650000, stage: 4, hp: 1140, mass: 1400, grip: 1.34, drive: 'RWD', gears: 7, from: 'Need for Speed, o filme', colors: ['#e8e8e6', '#c4161c', '#0d0d10'] },
  { id: 'f312t', brand: 'Ferrari', name: '312 T2', year: 1976, price: 2200000, stage: 5, hp: 500, mass: 580, grip: 1.6, drive: 'RWD', gears: 5, from: 'Rush, carro do Lauda. Só depois de zerar', colors: ['#c4161c'], formula: true },
  { id: 'm23', brand: 'McLaren', name: 'M23', year: 1976, price: 2200000, stage: 5, hp: 490, mass: 575, grip: 1.6, drive: 'RWD', gears: 6, from: 'Rush, carro do Hunt. Só depois de zerar', colors: ['#e8442a'], formula: true },
];
// Desempenho: níveis 1..3 (rua, pro, extremo). Custo = max(min, preço do carro * f) * [1, 2, 3.6]. Nível n exige região n-1 liberada.
export const PERF = [
  { id: 'motor', name: 'Motor', desc: 'Mais potência', f: .07, min: 3500, hp: .14 }, { id: 'turbo', name: 'Turbo', desc: 'Pressão e assobio', f: .08, min: 4000, hp: .16 },
  { id: 'ecu', name: 'Injeção e ECU', desc: 'Resposta e giro', f: .04, min: 2000, hp: .07 }, { id: 'cambio', name: 'Câmbio', desc: 'Troca mais rápida', f: .04, min: 2200, shift: .22 },
  { id: 'suspensao', name: 'Suspensão', desc: 'Mais controle na curva', f: .035, min: 1800, steer: .06, grip: .03 }, { id: 'pneu', name: 'Pneus', desc: 'Mais aderência', f: .04, min: 2000, grip: .06 },
  { id: 'freio', name: 'Freios', desc: 'Freia mais tarde', f: .03, min: 1500, brake: .15 }, { id: 'peso', name: 'Redução de peso', desc: 'Carro mais leve', f: .05, min: 2500, mass: -.05 },
  { id: 'nitro', name: 'Nitro', desc: 'Garrafa maior e mais forte', f: .05, min: 2500, nitro: .34 },
];
// Visual: cada lista é um seletor. O índice é salvo em visual[key]. price em R$, stage libera, style soma no estilo do carro.
export const VISUAL = {
  finish: { name: 'Pintura', items: [{ name: 'Metálica', price: 0 }, { name: 'Fosca', price: 1800, style: 1 }, { name: 'Perolizada', price: 3200, stage: 1, style: 2 }, { name: 'Cromada', price: 9000, stage: 3, style: 4 }] },
  body: { name: 'Body kit', items: [{ name: 'Original', price: 0 }, { name: 'Rua', price: 2600, style: 2 }, { name: 'Largo', price: 6500, stage: 1, style: 4 }, { name: 'Extremo', price: 13000, stage: 2, style: 6 }] },
  spoiler: { name: 'Aerofólio', items: [{ name: 'Original', price: 0 }, { name: 'Lábio', price: 700, style: 1 }, { name: 'Médio', price: 1500, style: 2 }, { name: 'GT alto', price: 3400, stage: 1, style: 3 }, { name: 'Duplo', price: 5200, stage: 2, style: 4 }] },
  hood: { name: 'Capô', items: [{ name: 'Original', price: 0 }, { name: 'Fibra de carbono', price: 1600, style: 2 }, { name: 'Com entrada de ar', price: 2400, stage: 1, style: 3 }, { name: 'Cowl alto', price: 3800, stage: 2, style: 3 }] },
  wheel: { name: 'Rodas', items: [{ name: 'Original', price: 0 }, { name: 'Cinco raios', price: 1800, style: 1 }, { name: 'Multirraio', price: 2600, style: 2 }, { name: 'Seis pontas', price: 3200, stage: 1, style: 2 }, { name: 'Tala funda', price: 4800, stage: 2, style: 3 }, { name: 'Spinner', price: 7500, stage: 2, style: 5 }] },
  wheelSize: { name: 'Aro', items: [{ name: 'Original', price: 0 }, { name: '+1', price: 900, style: 1 }, { name: '+2', price: 2000, stage: 1, style: 2 }] },
  ride: { name: 'Altura', items: [{ name: 'Original', price: 0 }, { name: 'Rebaixado', price: 900, style: 1 }, { name: 'No chão', price: 2400, stage: 1, style: 2 }] },
  exhaust: { name: 'Escape', items: [{ name: 'Original', price: 0 }, { name: 'Ponteira única', price: 600, style: 1 }, { name: 'Ponteira dupla', price: 1300, style: 1 }, { name: 'Quádruplo', price: 2800, stage: 1, style: 2 }] },
  tint: { name: 'Vidros', items: [{ name: 'Claro', price: 0 }, { name: 'Fumê', price: 400, style: 1 }, { name: 'Preto', price: 800, style: 1 }, { name: 'Espelhado', price: 1600, stage: 1, style: 2 }] },
  vinyl: { name: 'Vinil', items: [{ name: 'Sem vinil', price: 0 }, { name: 'Faixas duplas', price: 800, style: 1 }, { name: 'Tribal', price: 1500, style: 2 }, { name: 'Chamas', price: 1900, style: 2 }, { name: 'Raio', price: 2200, stage: 1, style: 2 }, { name: 'Xadrez', price: 2200, stage: 1, style: 2 }, { name: 'Rasgo', price: 3000, stage: 2, style: 3 }] },
  neon: { name: 'Neon', items: [{ name: 'Sem neon', price: 0 }, { name: 'Neon fixo', price: 1500, style: 3 }, { name: 'Neon pulsante', price: 3200, stage: 1, style: 4 }] },
};
// cores livres (string hex) dentro de visual: color, vinylColor, wheelColor, neonColor, lightColor. Trocar cor custa COLOR_PRICE.
export const COLOR_PRICE = 500;
export const SWATCHES = ['#c4161c', '#f26a0f', '#f2c40f', '#d9e021', '#52c41a', '#0f8f7a', '#19b8e6', '#1456b8', '#1b2a6b', '#5b2a86', '#e0339a', '#f0f0ee', '#b9bfc8', '#6b7077', '#0b0b0d', '#6e3b1f'];
export const defaultVisual = car => ({ finish: 0, body: 0, spoiler: 0, hood: 0, wheel: 0, wheelSize: 0, ride: 0, exhaust: 0, tint: 0, vinyl: 0, neon: 0, color: car.colors[0], vinylColor: '#f0f0ee', wheelColor: '#b9bfc8', neonColor: '#19b8e6', lightColor: '#fff3d6' });
// Regiões. theme usado por world.js; layouts vêm de tracks.js (a, b, reta)
export const MAPS = [
  { id: 'centro', name: 'Centro Velho', theme: 'centro', accent: '#ff7a1a', wet: .75, desc: 'Prédio colado na rua, letreiro e asfalto molhado.', boss: { name: 'Marreta', team: 'Bonde do Viaduto', car: 'eclipse', visual: { color: '#c4161c', body: 2, spoiler: 3, vinyl: 3, vinylColor: '#f2c40f', wheel: 1, neon: 1, neonColor: '#ff3b1a', ride: 1, hood: 2 }, line: 'Aqui no Centro, carro original só serve de táxi.', lose: 'Tá bom, tá bom. O Centro é seu. Quero ver no Porto.' } },
  { id: 'porto', name: 'Zona Portuária', theme: 'porto', accent: '#19b8e6', wet: .45, desc: 'Contêiner, guindaste e reta larga.', boss: { name: 'Guincho', team: 'Cais 13', car: 'wrx', visual: { color: '#123a9c', body: 2, spoiler: 3, vinyl: 4, vinylColor: '#f2c40f', wheel: 3, wheelColor: '#f2c40f', neon: 1, neonColor: '#19b8e6', ride: 1, hood: 2 }, line: 'Já guinchei muito carro melhor que o seu.', lose: 'Nunca pensei que eu ia sair daqui rebocado.' } },
  { id: 'orla', name: 'Orla', theme: 'orla', accent: '#e0339a', wet: .2, desc: 'Avenida da praia, palmeira e hotel aceso.', boss: { name: 'Suki do Posto 6', team: 'Maré Alta', car: 'rx7', visual: { color: '#e0339a', body: 3, spoiler: 4, vinyl: 2, vinylColor: '#f0f0ee', wheel: 4, neon: 2, neonColor: '#e0339a', ride: 2, hood: 2 }, line: 'Bonito o carro. Pena que vai ver o meu só por trás.', lose: 'Corre assim na Serra e você não volta. Boa sorte.' } },
  { id: 'serra', name: 'Serra', theme: 'serra', accent: '#8fe05a', wet: .1, desc: 'Subida, neblina e curva fechada na beira do barranco.', boss: { name: 'Neblina', team: 'Filhos da Serra', car: 'skyline', visual: { color: '#1456b8', body: 3, spoiler: 3, vinyl: 6, vinylColor: '#b9bfc8', wheel: 3, neon: 1, neonColor: '#8fe05a', ride: 2, hood: 1 }, line: 'Eu desço isso aqui de farol apagado.', lose: 'Você freou onde eu não tive coragem. Respeito.' } },
  { id: 'anel', name: 'Anel Expresso', theme: 'anel', accent: '#ffd21a', wet: .55, desc: 'Viaduto, arranha-céu e pé embaixo sem fim.', boss: { name: 'Imperador', team: 'Coroa de Asfalto', car: 'agera', visual: { color: '#0b0b0d', body: 3, spoiler: 4, vinyl: 6, vinylColor: '#ffd21a', wheel: 4, wheelColor: '#ffd21a', neon: 2, neonColor: '#ffd21a', ride: 2 }, line: 'Todo mundo que chegou até aqui saiu a pé.', lose: 'A cidade tem outro dono agora. Cuida bem dela.' } },
];
export const RIVALS = ['Tico', 'Baiano', 'Cabeça', 'Jamanta', 'Lili', 'Russo', 'Pezão', 'Mari Turbo', 'Fumaça', 'Kenji', 'Bigode', 'Faísca', 'Duda', 'Carioca', 'Navalha', 'Sombra'];
export const MODES = {
  circuito: { name: 'Circuito', desc: 'Complete as voltas na frente' }, sprint: { name: 'Sprint', desc: 'De um ponto ao outro, sem volta' },
  arrancada: { name: 'Arrancada', desc: 'Reta curta, troca de marcha na hora certa' }, drift: { name: 'Drift', desc: 'Some mais pontos de lado do que os rivais' },
  eliminacao: { name: 'Eliminação', desc: 'O último de cada volta sai da corrida' }, chefe: { name: 'Chefe', desc: 'Um contra um, valendo a região' },
};
// Eventos por região (o mesmo molde, prêmio e dificuldade sobem). need = vitórias na região para liberar o evento.
const shape = [
  ['circuito', 'a', 2, 3, 0], ['arrancada', 'reta', 1, 3, 0], ['sprint', 'b', 1, 3, 0], ['drift', 'a', 1, 3, 1], ['circuito', 'b', 3, 4, 2], ['eliminacao', 'a', 4, 4, 2], ['sprint', 'a', 1, 4, 3],
];
export const BOSS_NEED = 5; // vitórias diferentes na região para o chefe aceitar o desafio
const basePrize = [4500, 11000, 24000, 48000, 95000];
export const EVENTS = MAPS.flatMap((m, i) => [
  ...shape.map(([mode, layout, laps, rivals, need], k) => ({ id: `${m.id}-${k}`, map: m.id, stage: i, mode, layout, laps, rivals, need, traffic: mode === 'sprint' || k === 4, prize: Math.round(basePrize[i] * (1 + k * .12) / 100) * 100, rep: 10 + i * 5 + k * 2, difficulty: Math.min(1, .12 + i * .18 + k * .02) })),
  { id: `${m.id}-chefe`, map: m.id, stage: i, mode: 'chefe', layout: 'b', laps: 3, rivals: 1, need: BOSS_NEED, traffic: false, prize: basePrize[i] * 5, rep: 60 + i * 20, difficulty: Math.min(1, .28 + i * .18), boss: true },
]);
