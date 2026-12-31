# Racha na Madrugada: contrato entre módulos
Corrida de rua arcade offline, 3ª pessoa, noite, clima PS2 / Need for Speed Underground 2 (carreira, tuning, chefes de equipe por região). Público: PC brasileiro com máquina comum. Textos pt-BR naturais, sem emoji.
ES modules puros, sem build. `import * as THREE from 'three'` (r180; addons em `three/addons/...`). NENHUM arquivo de imagem ou modelo: tudo procedural. Única exceção: músicas próprias em `som/`. Sem logotipo de marca, só nome em texto. Nada de copiar arte/música/logo de jogos.
Leia `js/data.js` e `js/tracks.js` inteiros antes. Só edite os SEUS arquivos. Metros, segundos, radianos. x leste, z sul, y cima.
**Heading**: frente = (cos h, 0, sin h), direita = (-sin h, 0, cos h). Modelos com FRENTE em +X, direita +Z; jogo aplica `rotation.y = -h`. Origem do carro: centro, no chão.
Meta: 60 fps em notebook com GPU integrada em qualidade 'media'. Mundo < 200 draw calls, < 400 mil triângulos (merge + InstancedMesh, materiais reaproveitados, luz falsa por textura/emissivo; no máximo ~3 luzes reais). `dispose()` completo ao trocar de pista.
Sem limitador de velocidade em lugar nenhum: carros forte passam de 400 km/h.

## js/physics.js + js/race.js (BACK-END 1) — puros, sem THREE, testáveis em node
`class CarBody { constructor(stats, track); place(s, off); step(dt, input) }` input = `{throttle 0..1, brake 0..1, steer -1..1, hand:bool, nitro:bool, up:bool, down:bool /*bordas*/, manual:bool}`. Campos públicos: `x,y,z,h, v (m/s frente), vx,vz, slip (rad), drifting:bool, steer, rpm 0..1, gear (0=ré,1..n), throttle, brake, nitro 0..1, nitroOn, pitch, roll, spin (rad acumulado da roda), s, off, i, slope, hit (0..1 impacto do frame), offroad`.
stats = `{hp, mass, grip, brake, nitro, steer, shift, gears, drive}` (base 1 para brake/nitro/steer/shift).
`class Race { constructor({event, track, player:{name,carId,stats,visual}, rivals:[{name,carId,stats,visual,skill 0..1}]}); step(dt, input); drain() -> [{type,...}] }`
Campos: `state 'countdown'|'running'|'finished'`, `count (3..0)`, `time`, `racers:[{name,carId,visual,body:CarBody,isPlayer,lap,progress,finished,finishTime,eliminated,score,position}]`, `me` (o racer do jogador), `laps`, `traffic:[{x,y,z,h,v,kind 0..4,color,i}]`, `goal` (metros totais), `result` quando acaba = `{position, win:bool, time, bestLap, topSpeed kmh, score, table:[{name,carId,time,score,position,isPlayer,out}]}`.
eventos de drain(): `go, count{n}, lap{n,time}, gear{perfect}, hit{power}, nitro, drift{points}, near{points} (tirou fina do trânsito, dá nitro), overtake, eliminated{name}, finish, wrongway`.
`hud()` -> `{mode, position, total, lap, laps, time, kmh, rpm, gear, nitro, score, combo, progress 0..1, gaps:[{name,gap,position,isPlayer}], count, state, wrongway, message, eliminIn}`.
Modo livre: `event.mode==='livre'`: sem rivais/fim, com trânsito.
## js/career.js (BACK-END 2)
`class Career` (ver tarefa) + `js/audio.js` `class GameAudio { start() /*após clique*/; engine(on); update(dt,{rpm,throttle,speed kmh,gear,slip 0..1,nitro,turbo 0..3,offroad,rain}); play(nome) /*click,back,buy,deny,count,go,gear,perfect,hit,nitro,win,lose,near,drift*/; music(modo) /*'menu'|'corrida'|'off'*/; track nome atual; next(); setVolume({master,motor,musica}) }`, tudo sintetizado.
## js/world.js + js/gfx.js + js/fx.js (FRONT-END 1)
`class World { constructor(scene, {quality}); load(track, map /*MAPS[i]*/, {finishS, startS}); update(dt, {x,z,s,camera,time}); dispose() }` — tudo em volta da pista. A superfície visual do asfalto coincide com track.at(s,off).y. Barreiras em ±track.wall. Não mexe em scene.environment (o main faz). Define scene.fog e background.
`class Gfx { constructor(renderer, scene, camera, {quality}); setScene(scene,camera); render(dt,{speed 0..1, nitro 0..1}); resize(w,h); setQuality(q) }` bloom, borrão radial de velocidade, gradação de cor noturna PS2. quality 'baixa' = render direto.
`class Fx { constructor(scene,{quality}); update(dt, cars:[{x,y,z,h,v,slip,drifting,nitroOn,hit,isPlayer,exhausts:[Vector3 local], wheelsLocal:[Vector3]}], camera, {rain 0..1}); reset(); dispose() }` fumaça de pneu, marca de pneu, chama de nitro, faísca, chuva fina.
## js/ui.js + css/ui.css (FRONT-END 2)
`class UI { constructor(root, api); show(tela, dados); hide(); hud(h /*Race.hud()*/, minimapa); toast(texto,tipo); get blocking() }`. Telas e api na tarefa.
## js/cars.js, js/main.js, js/garage-scene.js (COORDENADOR)
`buildCar(carId, visual, {quality}) -> {group, wheels, exhausts, setLights, update(dt)}`; main junta tudo.
## API que o main entrega para a UI
`api.career` (Career ou null) · `api.saves()` · `api.newGame({name, carId, color, slot})` · `api.load(slot)` · `api.erase(slot)` · `api.previewCar(carId, visual|null)` (troca o carro 3D girando atrás do menu) · `api.previewVisual(visual)` (prova peça sem comprar) · `api.focus('geral'|'frente'|'traseira'|'roda'|'lateral'|'capo')` câmera da garagem · `api.startEvent(eventId)` · `api.freeRoam(mapId)` · `api.quickRace({mapId,layout,mode,carId,laps,rivals,difficulty})` · `api.resume()` · `api.restart()` · `api.quitRace()` · `api.settings` `{quality,master,motor,musica,cambio:'auto'|'manual',camera}` · `api.setSettings(p)` · `api.sound(nome)` · `api.nextTrack()`
