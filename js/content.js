/* DOS LLAVES — contenido del juego */
const GAME = {
  title: 'DOS LLAVES',
  roles: { A: 'Luz', B: 'Sombra', S: 'Tú' },
  story: 'Villa Aldana, 1957. Aurelio Aldana, relojero, murió con una frase entre los labios: «quien entra solo, no sale». Te despiertas en el recibidor con media llave en el bolsillo. Alguien más está en la casa. Los dos lleváis la mitad de la misma llave.'
};

const ITEMS = {
  llave_pequena: { n: 'Llave pequeña', d: 'Oxidada, con un 17 grabado. Abre algo pequeño, no una puerta.' },
  nota: { n: 'Nota doblada', d: '«Dos mitades, una cerradura. Si una se va, la otra no abre nada.» — A. A.' },
  llave_libros: { n: 'Llave dorada', d: 'Diminuta, de latón. Huele a papel viejo.' },
  pagina: { n: 'Página arrancada', d: '«…y cuando el reloj deje de latir, que cada uno cuente lo que el otro no ve. Cinco que hablan, dos que callan.»' },
  llave_hierro: { n: 'Llave de hierro', d: 'Fría y pesada. La cerradura está en el suelo.' },
  engranaje: { n: 'Engranaje', d: 'Bronce, doce dientes, todavía caliente.' }
};

/* Puzles compartidos */
const PZ = {
  p_door1: {
    type: 'code', len: 3, code: '752', title: 'Candado de la puerta',
    prompt: 'Tres ruedas de latón. La cerradura está fría.', reward: 250, sfx: 'door',
    ok: 'Las tres ruedas caen a la vez. El cerrojo cede con un chasquido húmedo y la puerta se abre hacia la oscuridad.\n\nNo hay salida: hay una escalera. Subís.',
    to: 1
  },
  p_symbols: {
    type: 'symbols', title: 'Armario bajo el espejo',
    prompt: 'Seis emblemas grabados en la madera. Cuatro huecos esperan.',
    opts: ['OJO', 'LUNA', 'CRUZ', 'LLAVE', 'ESPEJO', 'RELOJ'],
    glyph: { OJO: '👁', LUNA: '🌙', CRUZ: '✝', LLAVE: '🗝', ESPEJO: '🪞', RELOJ: '🕰' },
    code: ['OJO', 'LUNA', 'CRUZ', 'LLAVE'], reward: 300, sfx: 'drawer',
    give: 'llave_hierro',
    ok: 'Los cuatro emblemas encajan con un golpe seco. El armario se abre: dentro, una llave de hierro y un olor a aceite.'
  },
  p_desk: {
    type: 'unlock', need: 'llave_libros', title: 'Libro abierto', score: 150, sfx: 'drawer',
    ok: 'La llave dorada abre el cajón del escritorio. Dentro, una página arrancada del diario de Aldana.',
    give: 'pagina'
  },
  p_count: {
    type: 'code', len: 2, code: '52', title: 'Cajonera de boticario',
    prompt: 'Dos ruedas, del 0 al 9. La madera está marcada por dedos que contaron algo muchas veces.',
    reward: 250, sfx: 'drawer', give: 'engranaje',
    ok: 'El cajón se abre solo. Dentro, entre frascos vacíos, un engranaje de bronce con doce dientes.'
  },
  p_sync3: {
    type: 'sync', title: 'Compuerta', reward: 300, sfx: 'door',
    prompt: 'El mecanismo tiene dos palancas, una a cada lado. Una sola mano no llega a las dos.',
    ok: 'Las dos palancas bajan a la vez. La compuerta se levanta y detrás hay un pasillo que huele a tormenta.',
    to: 3
  },
  p_door4: {
    type: 'code', len: 4, code: '1952', title: 'Llavín de cuatro cifras',
    prompt: 'Cuatro ruedas de hierro en la puerta izquierda.', reward: 300, sfx: 'key',
    ok: 'Las cuatro ruedas caen en su sitio. La puerta izquierda se entreabre… pero las dos aldabas siguen echadas.'
  },
  p_sync4: {
    type: 'sync', title: 'Las dos aldabas', reward: 400, sfx: 'door',
    prompt: 'Una aldaba en cada puerta. Hay que tirar de las dos a la vez, o no se abre ninguna.',
    ok: 'Las dos aldabas ceden al mismo tiempo. Las puertas se abren hacia fuera y entra aire frío de verdad.',
    end: true
  }
};

/* Preguntas para conocerse */
const QUESTIONS = {
  q1: {
    title: 'Lo primero',
    q: 'Estáis encerrados y no os conocéis de nada. ¿Qué hace tu cuerpo antes de que pienses?',
    opts: [
      'Golpear la puerta y gritar hasta que alguien conteste',
      'Presentarme y proponer un plan en voz alta',
      'Buscar algo para forzar la puerta, ya',
      'Callarme y escuchar la casa'
    ],
    read: [
      'Instinto puro: no aguanta la incertidumbre.',
      'Orden: necesita poner nombre a lo que pasa.',
      'Impaciencia: prefiere hacer algo a entenderlo.',
      'Cautela: primero mira, luego existe.'
    ],
    after: 'Ya sabéis cómo respira el otro cuando tiene miedo. Eso no se olvida.'
  },
  q2: {
    title: 'El espejo',
    q: 'Algo se mueve en el espejo y no debería estar ahí. ¿Qué haces con eso?',
    opts: [
      'Lo digo en voz alta, para que el otro lo sepa',
      'Me lo callo para no asustarle',
      'Me río, a ver si se va',
      'Me acerco a mirar mejor'
    ],
    read: [
      'Comparte el miedo en vez de tragarlo.',
      'Protege: se come el susto para que el otro duerma.',
      'Le quita hierro: si se ríe, no puede con él.',
      'Curiosidad: el miedo le tira hacia dentro.'
    ],
    after: 'Entre los dos ya hay una regla no escrita: aquí nadie se queda con el susto a solas.'
  },
  q3: {
    title: 'La celebración',
    q: 'El mecanismo arranca después de un susto de muerte. ¿Cómo lo celebras?',
    opts: [
      'Choque de manos',
      'Un abrazo que aprieta',
      'Un grito de victoria',
      'Miro el reloj: quedan minutos'
    ],
    read: [
      'Cercanía sin aspavientos.',
      'Cercanía de las que dejan marca.',
      'Alegría ruidosa, sin vergüenza.',
      'Pragmático hasta en la victoria.'
    ],
    after: 'Puede que acabéis de descubrir si os gusta celebrar juntos o solo sobrevivir juntos.'
  },
  q4: {
    title: 'Antes de abrir',
    q: 'Queda una puerta. Hay que tirar de las dos aldabas a la vez. ¿Qué le dices antes?',
    opts: [
      '«Apártate, lo hago yo»',
      '«Confío en ti. A la de tres»',
      '«Qué miedo, ¿eh?»',
      'Nada. Solo miro la puerta'
    ],
    read: [
      'Lo lleva él solo, aunque no pueda.',
      'Confía en voz alta. Eso es raro.',
      'Se ríe del miedo para poder mirarlo.',
      'Se concentra y se olvida de hablar.'
    ],
    after: 'La casa entera escucha lo que has dicho. Y la casa también se acuerda.'
  }
};

/* Sitios */
const ROOMS = [
  /* ---------------- I. RECIBIDOR ---------------- */
  {
    id: 'recibidor', chapter: 'Capítulo I', name: 'El Recibidor', bg: 'assets/img/recibidor.webp',
    music: 'bgm_ambient', par: 300,
    intro: {
      a: 'Despiertas de pie, con la mano apoyada en una puerta que no recuerdas haber abierto. Un candelabro arde en la consola. Huele a cera, a polvo y a agua quieta.',
      b: 'Oyes una respiración que no es la tuya, y no viene de donde miras. El reloj de pie está parado. La puerta se cerró por fuera y el latón de la cerradura es nuevo.'
    },
    hints: [
      { when: s => !s.insp['alfombra'], t: 'La alfombra del recibidor tiene una esquina levantada. Alguien quería que la vieras.' },
      { when: s => !s.solved['un_cajon'], t: 'La llave pequeña tiene un número grabado: busca una cerradura igual (la cómoda).' },
      { when: s => !s.insp['reloj'] && !s.insp['retrato'], t: 'La puerta pide tres cifras. Uno de los dos ve dos cifras; el otro, la tercera.' },
      { when: s => !s.solved['p_door1'], t: 'La puerta pide 3 cifras: Sombra ve las dos del reloj (7 y 5), Luz ve la del retrato (2). En ese orden.' },
      { when: s => true, t: 'La puerta ya está abierta. Sube la escalera.' }
    ],
    hs: [
      { id: 'alfombra', x: 24, y: 63, w: 46, h: 15, roles: 'ab', name: 'Alfombra', item: 'llave_pequena', verb: 'encuentra',
        text: {
          a: 'Levantas la esquina de la alfombra y el polvo se levanta contigo. Debajo hay una llave pequeña, oxidada, con un 17 grabado a mano.',
          b: 'La esquina de la alfombra está doblada hacia arriba. Alguien la dejó así. Debajo: una llave pequeña y una pequeña montaña de polvo pisoteado por muchos pies.'
        } },
      { id: 'puerta', x: 10, y: 43, w: 17, h: 17, roles: 'ab', name: 'Puerta principal', puzzle: 'p_door1',
        text: {
          a: 'La placa de latón esconde un candado de tres ruedas. El metal está frío.',
          b: 'Esta cerradura no tiene cincuenta años. Alguien la cambió desde dentro. Tres ruedas.'
        } },
      { id: 'reloj', x: 68, y: 13, w: 24, h: 33, roles: 'b', name: 'Reloj de pie',
        text: { b: 'El reloj de pie está parado. Las agujas marcan las 7 y 5, y el péndulo no está: colgaba de aquí y alguien lo arrancó con fuerza.' } },
      { id: 'retrato', x: 34, y: 22, w: 22, h: 15, roles: 'a', name: 'Retrato',
        text: { a: 'Aurelio Aldana, de pie, con un reloj en la mano y cara de no dormir. En la esquina inferior del marco hay un 2 grabado, y dos iniciales: A. A.' } },
      { id: 'ventana', x: 23, y: 18, w: 11, h: 15, roles: 'b', name: 'Ventana',
        text: { b: 'La ventana da a la verja. En el cristal, escrito con polvo: «NO ESTÁIS SOLOS». Y una huella de mano desde el otro lado, como si alguien se hubiera apoyado desde fuera.' } },
      { id: 'escalera', x: 28, y: 36, w: 29, h: 28, roles: 'ab', name: 'Escalera',
        text: {
          a: 'La escalera sube hacia una puerta cerrada. En el tercer escalón hay arañazos. De uñas.',
          b: 'Desde arriba llega un tic-tac lento, de reloj grande. No es el reloj de este recibidor: ése está parado.'
        } },
      { id: 'cajon', x: 62, y: 47, w: 27, h: 19, roles: 'ab', name: 'Cómoda', need: 'llave_pequena',
        locked: 'El cajón de la cómoda está cerrado con un llavín diminuto. Demasiado pequeño para una puerta.',
        ok: 'La llave pequeña entra como si la hubiera hecho para ella. Dentro hay una nota doblada en cuatro y una vela a medio consumir.',
        unscore: 150, item: 'nota', sfx: 'drawer' },
      { id: 'vela', x: 68, y: 43, w: 9, h: 12, roles: 'ab', name: 'Vela', secret: true,
        text: 'La vela está encendida y no cae cera. Lleva ardiendo desde antes de que llegarais, y está exactamente igual de alta.' },
      { id: 'carta', x: 43, y: 82, w: 17, h: 10, roles: 'ab', name: 'Sobre en el suelo', q: 'q1' }
    ]
  },

  /* ---------------- II. BIBLIOTECA ---------------- */
  {
    id: 'biblioteca', chapter: 'Capítulo II', name: 'La Biblioteca', bg: 'assets/img/biblioteca.webp',
    music: 'bgm_ambient', par: 390,
    intro: {
      a: 'Los libros huelen a humedad y a cuero viejo. Alguien ha sacado uno y no lo ha devuelto a su sitio. Sobre el escritorio, una vela que se consumía hacia arriba.',
      b: 'El espejo está de cara a la puerta. Así lo puso el relojero: para ver quién entra. Y ahora señala tu espalda.'
    },
    hints: [
      { when: s => !s.solved['p_desk'] && !s.insp['sillon'], t: 'Luz debería mirar entre los cojines del sillón.' },
      { when: s => !s.solved['p_desk'], t: 'La llave dorada abre el cajón del escritorio (hace falta Luz).' },
      { when: s => !s.insp['estanteria'] && !s.insp['espejo'], t: 'El armario bajo el espejo pide cuatro emblemas. Luz ve el orden; Sombra sabe cuáles sobran.' },
      { when: s => !s.solved['p_symbols'], t: 'Los cuatro emblemas, en orden: OJO, LUNA, CRUZ, LLAVE.' },
      { when: s => !s.solved['un_trampilla'], t: 'La llave de hierro abre la trampilla del suelo.' },
      { when: s => true, t: 'Bajad por la trampilla.' }
    ],
    hs: [
      { id: 'espejo', x: 1, y: 14, w: 30, h: 41, roles: 'b', name: 'Espejo', scare: 'img2',
        text: { b: 'Primero ves tu reflejo. Después, una mano pálida saliendo del cristal, a un palmo de tu cara, con los dedos abiertos.\n\nParpadeas. Ya no está.\n\nEn el vaho que se queda en el cristal hay algo escrito con un dedo que no es el tuyo: «los que sobran no abren nada».' } },
      { id: 'estanteria', x: 53, y: 17, w: 44, h: 30, roles: 'a', name: 'Estantería',
        text: { a: 'Cuatro lomos dorados, más altos que el resto, a la altura de tus ojos. Los lees en orden, de izquierda a derecha: OJO, LUNA, CRUZ, LLAVE.' } },
      { id: 'libro', x: 57, y: 40, w: 15, h: 24, roles: 'a', name: 'Libro fuera de sitio',
        text: { a: 'Un tomo sobresale más que los demás. Dentro, una lista de nombres tachados uno a uno. El último, sin tachar, tiene tu edad y tu inicial.' } },
      { id: 'sillon', x: 69, y: 54, w: 29, h: 29, roles: 'a', name: 'Sillón', item: 'llave_libros', verb: 'encuentra',
        text: { a: 'Mete la mano entre el cojín y el brazo del sillón. Hay una llave dorada, diminuta, como de juguete.' } },
      { id: 'escritorio', x: 0, y: 69, w: 31, h: 17, roles: 'ab', name: 'Libro abierto', need: 'llave_libros',
        locked: 'El cajón del escritorio está cerrado. El libro abierto está en blanco, página tras página.',
        ok: 'La llave dorada abre el cajón del escritorio. Dentro, una página arrancada del diario de Aldana. El libro abierto sobre la mesa sigue en blanco.',
        unscore: 150, item: 'pagina', sfx: 'drawer' },
      { id: 'candelabro', x: 27, y: 64, w: 10, h: 11, roles: 'ab', name: 'Candelabro', secret: true,
        text: 'La vela se consume, pero la cera va hacia arriba. Como si el tiempo, en esta casa, se empeñara en ir al revés.' },
      { id: 'armario', x: 2, y: 56, w: 26, h: 13, roles: 'ab', name: 'Armario bajo el espejo', puzzle: 'p_symbols',
        text: {
          a: 'Un armario bajo el espejo, con seis emblemas grabados alrededor de una cerradura.',
          b: 'Un armario bajo el espejo. Seis emblemas grabados: OJO, LUNA, CRUZ, LLAVE, ESPEJO, RELOJ. Cuatro huecos esperan.'
        } },
      { id: 'trampilla', x: 37, y: 80, w: 26, h: 12, roles: 'ab', name: 'Trampilla', need: 'llave_hierro', to: 2,
        locked: 'En el suelo hay una trampilla de madera con una cerradura de hierro negro.',
        ok: 'La llave de hierro gira con un chirrido de bisagra vieja. La trampilla cede: abajo huele a aceite y a metal caliente.',
        unscore: 200, sfx: 'door' },
      { id: 'carta2', x: 12, y: 87, w: 15, h: 9, roles: 'ab', name: 'Papel entre las tablas', q: 'q2' }
    ]
  },

  /* ---------------- III. TALLER ---------------- */
  {
    id: 'taller', chapter: 'Capítulo III', name: 'El Taller', bg: 'assets/img/taller.webp',
    music: 'bgm_tension', par: 420,
    intro: {
      a: 'Un taller de relojero, intacto. Las herramientas están ordenadas por tamaño. El polvo lo cubre todo menos el banco de trabajo.',
      b: 'Los relojes de la pared no hacen tic. Solo uno, pequeño, se mueve. Y se mueve cuando no lo miras.'
    },
    hints: [
      { when: s => !s.insp['relojes_a'] && !s.insp['relojes_b'], t: 'La cajonera pide dos cifras. Luz cuenta los relojes que aún hablan; Sombra, los que callan.' },
      { when: s => !s.solved['p_count'], t: 'Cinco relojes tienen agujas (Luz); dos están mudos (Sombra). El número es 52.' },
      { when: s => !s.solved['un_mecanismo'], t: 'El mecanismo central está abierto: falta la pieza. El engranaje va ahí.' },
      { when: s => !s.solved['p_sync3'], t: 'La compuerta tiene dos palancas. Hay que bajarlas a la vez.' },
      { when: s => true, t: 'Cruzad la compuerta.' }
    ],
    hs: [
      { id: 'relojes_a', x: 4, y: 6, w: 35, h: 27, roles: 'a', name: 'Relojes que hablan',
        text: { a: 'Los cuentas dos veces: CINCO relojes tienen agujas y marcan una hora. Los otros solo son cajas adornando la pared.' } },
      { id: 'relojes_b', x: 62, y: 6, w: 37, h: 27, roles: 'b', name: 'Relojes mudos',
        text: { b: 'Dos de estos relojes no tienen agujas ni péndulo. Los abrieron y los vaciaron con cuidado: solo queda la caja.' } },
      { id: 'cajonera', x: 70, y: 49, w: 28, h: 36, roles: 'ab', name: 'Cajonera de boticario', puzzle: 'p_count',
        text: {
          a: 'Una cajonera de boticario, con un candado de dos ruedas en el cajón principal.',
          b: 'Una cajonera de boticario. El cajón principal tiene un candado de dos ruedas.'
        } },
      { id: 'mecanismo', x: 34, y: 29, w: 38, h: 27, roles: 'ab', name: 'Mecanismo central', need: 'engranaje',
        locked: 'El mecanismo central está abierto en canal: engranajes, ejes y un hueco vacío del tamaño de tu puño.',
        ok: 'El engranaje encaja con un chasquido. La casa entera tiembla.\n\nY entonces se va la luz.',
        unscore: 200, sfx: 'success', scare: 'blackout' },
      { id: 'compuerta', x: 36, y: 33, w: 34, h: 19, roles: 'ab', name: 'Compuerta', hidden: true, req: 'un_mecanismo', puzzle: 'p_sync3',
        text: {
          a: 'El mecanismo se ha partido en dos mitades. Entre ellas, una compuerta con dos palancas: una a cada lado.',
          b: 'El engranaje ha abierto una compuerta en el centro. Dos palancas, una en cada borde. Una sola mano no llega a las dos.'
        } },
      { id: 'banco', x: 12, y: 72, w: 46, h: 16, roles: 'ab', name: 'Banco de trabajo', secret: true,
        text: {
          a: 'Herramientas ordenadas por tamaño. Falta el destornillador más pequeño: está en el suelo, bajo tu pie.',
          b: 'Sobre el banco, un reloj desmontado con las tripas fuera. Las tripas todavía se mueven.'
        } },
      { id: 'lampara', x: 2, y: 53, w: 21, h: 22, roles: 'a', name: 'Lámpara',
        text: { a: 'La bombilla parpadea tres veces: dos cortas, una larga. Como si contestara a alguien que sólo tú puedes ver.' } },
      { id: 'carta3', x: 52, y: 85, w: 16, h: 10, roles: 'ab', name: 'Papel en el banco', q: 'q3' }
    ]
  },

  /* ---------------- IV. CÁMARA DEL ESPEJO ---------------- */
  {
    id: 'espejo', chapter: 'Capítulo IV', name: 'La Cámara del Espejo', bg: 'assets/img/espejo.webp',
    music: 'bgm_tension', par: 420,
    intro: {
      a: 'Un espejo enorme, más alto que una puerta. Un círculo de velas encendidas en el suelo. Dos puertas, una a cada lado, idénticas.',
      b: 'Dentro del espejo se ve una lámpara de araña que no está colgada en este techo. Y en la lámpara, algo se balancea.'
    },
    hints: [
      { when: s => !s.insp['espejo_grande'] && !s.insp['velas'], t: 'Luz ve cifras en el espejo; Sombra ve la nota entre las velas. Hay que juntar las dos.' },
      { when: s => !s.solved['p_door4'], t: 'Léelo del revés: Luz ve 2 5 9 1 → la cerradura es 1952.' },
      { when: s => !s.solved['p_sync4'], t: 'La puerta derecha tiene dos aldabas (en realidad una en cada puerta). Hay que tirar a la vez.' },
      { when: s => true, t: 'Tirad de las aldabas a la vez.' }
    ],
    hs: [
      { id: 'espejo_grande', x: 27, y: 12, w: 47, h: 54, roles: 'a', name: 'Espejo',
        text: { a: 'Cuatro cifras escritas en el cristal, como si alguien las hubiera empañado desde dentro: 2 5 9 1.\n\nCada cifra está al revés, como si las escribiera alguien que vive del otro lado.' } },
      { id: 'velas', x: 19, y: 72, w: 64, h: 17, roles: 'b', name: 'Círculo de velas', secret: true,
        text: { b: 'Las velas están encendidas y no calientan. Entre dos de ellas hay una nota doblada:\n\n«El espejo no cambia las cifras: cambia el orden. Léelo del revés y abre.»' } },
      { id: 'arana', x: 39, y: 21, w: 22, h: 18, roles: 'b', name: 'Lo que se refleja',
        text: { b: 'En el espejo se ve una araña de lámpara que no existe en esta sala. Y dentro de ella hay algo que se balancea muy despacio, como un abrigo colgado… o alguien con los pies en el aire.' } },
      { id: 'puerta_izq', x: 1, y: 30, w: 20, h: 44, roles: 'ab', name: 'Puerta izquierda', puzzle: 'p_door4',
        text: {
          a: 'La puerta izquierda tiene un llavín de cuatro cifras. La madera está reciente, como si nadie la hubiera usado nunca.',
          b: 'La puerta izquierda tiene un llavín de cuatro cifras. Antes de que llegarais, alguien lo cerró desde aquí.'
        } },
      { id: 'puerta_der', x: 79, y: 30, w: 20, h: 44, roles: 'ab', name: 'Puerta derecha', puzzle: 'p_sync4', hidden: true, req: 'p_door4',
        text: { a: 'La puerta derecha no tiene cerradura. Tiene dos aldabas de hierro y una nota: «aquí se entra tirando de las dos manos».' } },
      { id: 'carta4', x: 42, y: 88, w: 16, h: 8, roles: 'ab', name: 'Última carta', q: 'q4' }
    ]
  }
];
