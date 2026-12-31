/* DOS LLAVES 3D — contenido: mapa, objetos, notas y avatares */
const C3 = {
  tile: 2,
  map: [
    '############################',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........D........E........#',
    '#........D........E........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '#........#........#........#',
    '############################'
  ],
  code: '752',
  start: { A: { x: 10, z: 18 }, B: { x: 10, z: 13.6 } },
  exitPad: { x: 4.2, z: 16, r: 2.4 },
  doors: {
    D: { x: 19, z: 16, w: 1.4, d: 4, name: 'Puerta del recibidor' },
    E: { x: 37, z: 16, w: 1.4, d: 4, name: 'Puerta de la cámara' }
  },
  lasers: [
    { x: 41.4, amp: 4.4, speed: 0.85, phase: 0 },
    { x: 46.8, amp: 4.4, speed: 1.15, phase: 2.1 }
  ],
  items: [
    { id: 'notaA', kind: 'note', x: 13.4, z: 5.2, only: 'A', score: 25, title: 'El reloj de pie',
      text: 'El reloj está parado a las 7 y 5. Alguien apuntó en el borde: «PRIMERAS DOS: 7 y 5, en ese orden».' },
    { id: 'notaB', kind: 'note', x: 5.4, z: 6.6, only: 'B', score: 25, title: 'El retrato de Aurelio',
      text: 'En la esquina inferior del marco hay un 2 grabado con navaja. Debajo, una palabra: «ÚLTIMA».' },
    { id: 'moneda1', kind: 'coin', x: 8.4, z: 25.4, score: 100 },
    { id: 'balas1', kind: 'ammo', x: 15.6, z: 4.6, n: 8 },
    { id: 'tubo', kind: 'part', x: 23.4, z: 5.4, score: 50, title: 'Tubo de hierro' },
    { id: 'manivela', kind: 'part', x: 33.4, z: 27.4, score: 50, title: 'Manivela' },
    { id: 'moneda2', kind: 'coin', x: 22.4, z: 27.4, score: 100 },
    { id: 'moneda3', kind: 'coin', x: 34.4, z: 4.6, score: 100 },
    { id: 'balas2', kind: 'ammo', x: 27.6, z: 17.4, n: 8 },
    { id: 'moneda4', kind: 'coin', x: 39.4, z: 4.6, score: 100 },
    { id: 'moneda5', kind: 'coin', x: 39.4, z: 28.4, score: 100 },
    { id: 'balas3', kind: 'ammo', x: 51.4, z: 28.4, n: 8 },
    { id: 'cofre', kind: 'treasure', x: 51.4, z: 15.2, score: 1000 }
  ],
  spawns: {
    B: [ [23, 4.6], [34, 6.6], [25, 27] ],
    C: [ [49, 4.6], [41.4, 25], [48, 27] ],
    alarm: [ [52, 8], [39.4, 6], [49, 28], [41, 20], [52, 23], [42, 12] ]
  },
  rooms: {
    A: { name: 'El Recibidor', xmax: 19, music: 'bgm_ambient' },
    B: { name: 'La Biblioteca', xmax: 37, music: 'bgm_ambient' },
    C: { name: 'La cámara', xmax: 99, music: 'bgm_tension' }
  },
  objectives: [
    'Buscad las dos notas y abrid la puerta con el candado de 3 cifras.',
    'Entrad a la biblioteca. Cazad zombis y recoged el tubo y la manivela.',
    'Cruzad los láseres y recoged la reliquia dorada.',
    '¡Volved al recibidor y salid los dos por la puerta principal!'
  ],
  avatars: {
    A: { name: 'Lucía', sub: 'ella', skin: 0xe4bd9f, hair: 0x0b0b0f, eye: 0x7d97ad, top: 0x2a1f33, legs: 0x14121a, style: 'long', brow: 0.15, me: false },
    B: { name: 'Yousef', sub: 'tú', skin: 0x8d5a34, hair: 0x121013, eye: 0x4a2e18, top: 0x18242f, legs: 0x1a1a1f, style: 'curly', brow: 0.22, me: true }
  },
  howto: [
    ['Montad la sala', 'Uno pulsa CREAR SALA y le pasa el código de 4 letras al otro. El otro escribe el código y pulsa UNIRSE. Cuando salga "los dos dentro", a jugar.'],
    ['Muévete', 'Joystick en la mitad izquierda de la pantalla (o W A S D en teclado).'],
    ['Mira y dispara', 'DISPARAR o espacio: apunta solo al zombi más cercano. Las balas se cogen del suelo.'],
    ['Interactúa', 'ACCIÓN o tecla E: leer notas, teclear el candado, abrir puertas, revivir a tu pareja (mantén pulsado a su lado).'],
    ['Sois dos', 'Cada uno ve cosas que el otro no: una nota la lee solo Lucía y la otra solo Yousef. Hablad en voz alta para juntar las cifras.'],
    ['Fabricad y salid', 'Las piezas se recogen al pasar y se comparten. Con el TUBO y la MANIVELA sale el botón FABRICAR PALANCA. Abre la cámara, cruzad los láseres sin tocar el haz, coged la pieza de oro y volved los DOS a la puerta principal.']
  ]
};
