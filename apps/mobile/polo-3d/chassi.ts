import { CatmullRomCurve3, ExtrudeGeometry, LatheGeometry, Mesh, Shape, Path, TubeGeometry, Vector2, Vector3 } from 'three';
import { part, type Kit } from './kit';

type Color = Parameters<Kit['mat']>[0];
type Point = [number, number, number];

// Illustrative component geometry. Dimensions and fitment are not workshop data.
function annulus(k: Kit, color: Color, outside: number, inside: number, depth: number, p: Point = [0, 0, 0], axis: 'x' | 'y' | 'z' = 'z') {
  const outline = new Shape();
  outline.absarc(0, 0, outside, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, inside, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  // A coarser outline prevents degenerate triangles at the bevel of small rings.
  const geometry = new ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSize: Math.min(.025, depth / 6), bevelThickness: Math.min(.025, depth / 6), bevelSegments: 2, steps: 1, curveSegments: outside <= .15 ? 32 : 48 });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new Mesh(geometry, k.mat(color));
  if (axis === 'y') mesh.rotation.x = -Math.PI / 2;
  if (axis === 'x') mesh.rotation.y = Math.PI / 2;
  mesh.position.set(...p);
  k.root.add(mesh);
  return mesh;
}

function helix(k: Kit, radius: number, height: number, turns: number, wire: number, color: Color = 'dark', p: Point = [0, 0, 0]) {
  const count = Math.ceil(turns * 40) + 1;
  const points = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const angle = t * Math.PI * 2 * turns;
    return new Vector3(p[0] + Math.cos(angle) * radius, p[1] - height / 2 + t * height, p[2] + Math.sin(angle) * radius);
  });
  k.root.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), points.length * 2, wire, 10, false), k.mat(color)));
}

function radialBolts(k: Kit, radius: number, count: number, z: number, size = .065) {
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    k.bolt([Math.cos(a) * radius, Math.sin(a) * radius, z], 'z', size);
  }
}

function gear(k: Kit, radius: number, depth: number, p: Point, teeth = 24) {
  annulus(k, 'metal', radius, radius * .28, depth, p);
  for (let i = 0; i < teeth; i++) {
    const a = i / teeth * Math.PI * 2;
    k.box('metal', [radius * .15, radius * .19, depth * .93], [p[0] + Math.cos(a) * radius, p[1] + Math.sin(a) * radius, p[2]], .012).rotation.z = a;
  }
}

function boot(k: Kit, p: Point, count = 7, radius = .29, axis: 'x' | 'y' | 'z' = 'x') {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const q: Point = [...p];
    q[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] += (t - .5) * .9;
    k.ring('black', radius * (.7 + Math.sin(t * Math.PI) * .3), .063, q, axis);
  }
}

export const chassi = [
  part('cambio-manual', 'Câmbio manual', 'transmissao', 'Compartimento do motor, junto ao motor transversal.', 'Seleciona relações de marcha por acionamento manual.', 'manual', k => {
    k.cyl('light', .89, .66, [-.48, 0, 0], 'x', 12, .74);
    k.cyl('light', .63, 1.38, [.43, 0, 0], 'x', 12, .45);
    k.box('light', [1.35, .45, .96], [.28, -.43, 0], .15);
    annulus(k, 'metal', .94, .69, .1, [-.83, 0, 0], 'x');
    k.cyl('dark', .14, .53, [-1.08, 0, 0], 'x');
    for (let i = 0; i < 7; i++) k.box('metal', [.045, .91 - i * .025, .89], [-.13 + i * .17, -.04, 0], .02);
    k.box('dark', [.38, .24, .42], [.28, .66, 0], .05);
    k.pipe('metal', .065, [[.3, .7, 0], [.3, 1.04, 0], [.66, 1.04, .15]]);
    k.cyl('dark', .21, .35, [.3, -.36, .64], 'z');
    for (const y of [-.65, .65]) for (const z of [-.48, .48]) k.bolt([-.9, y, z], 'x');
    k.bolt([1.16, -.26, .13], 'x', .09);
  }),
  part('cambio-automatico', 'Câmbio automático', 'transmissao', 'Compartimento do motor, acoplado ao motor.', 'Seleciona automaticamente as relações de transmissão.', 'auto', k => {
    k.cyl('light', .95, .58, [-.65, .08, 0], 'x', 16, .8);
    annulus(k, 'metal', .99, .76, .09, [-.98, .08, 0], 'x');
    k.box('light', [1.42, 1.23, 1.22], [.24, .03, 0], .24);
    k.cyl('light', .58, .42, [1, .05, 0], 'x', 12, .48);
    k.box('dark', [1.48, .16, 1.23], [.25, -.66, 0], .06);
    for (let i = 0; i < 7; i++) k.box('metal', [.07, .89, 1.28], [-.34 + i * .18, .03, 0], .02);
    for (const x of [-.4, .05, .5, .9]) for (const z of [-.54, .54]) k.bolt([x, -.76, z], 'y');
    k.box('black', [.48, .2, .32], [.2, .75, -.2], .04);
    k.pipe('metal', .045, [[.65, .35, .68], [.4, .63, .8], [-.36, .63, .8]]);
    k.pipe('metal', .045, [[.65, .17, .68], [.42, .44, .87], [-.36, .44, .87]]);
    k.cyl('dark', .22, .27, [.15, -.24, .75], 'z');
  }),
  part('disco-embreagem', 'Disco de embreagem', 'transmissao', 'Entre o motor e o câmbio manual.', 'Transmite torque pelo contato das superfícies de atrito.', 'manual', k => {
    annulus(k, 'dark', 1.05, .62, .09);
    annulus(k, 'metal', .72, .18, .07, [0, 0, .02]);
    annulus(k, 'dark', .24, .13, .26);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      k.box('black', [.02, .35, .012], [Math.sin(a) * .86, Math.cos(a) * .86, .06]).rotation.z = -a;
      k.cyl('metal', .025, .015, [Math.sin(a) * .76, Math.cos(a) * .76, .062], 'z');
    }
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2;
      k.box('dark', [.36, .19, .09], [Math.sin(a) * .43, Math.cos(a) * .43, .1], .03).rotation.z = -a;
      for (let j = -2; j <= 2; j++) k.ring('gold', .067, .019, [Math.sin(a) * .43 + Math.cos(a) * j * .05, Math.cos(a) * .43 - Math.sin(a) * j * .05, .16], i % 2 === 0 ? 'x' : 'y');
    }
    radialBolts(k, .56, 8, .08, .03);
  }),
  part('volante-motor', 'Volante do motor', 'transmissao', 'Extremidade do virabrequim voltada ao câmbio.', 'Estabiliza a rotação e oferece uma superfície de acoplamento.', 'manual', k => {
    gear(k, 1.03, .2, [0, 0, 0], 48);
    annulus(k, 'light', .93, .29, .13, [0, 0, .15]);
    annulus(k, 'dark', .98, .92, .025, [0, 0, .23]);
    annulus(k, 'metal', .39, .15, .24, [0, 0, .04]);
    radialBolts(k, .26, 6, .18, .045);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      k.cyl('dark', .036, .016, [Math.cos(a) * .84, Math.sin(a) * .84, .23], 'z');
    }
  }),
  part('conversor-torque', 'Conversor de torque', 'transmissao', 'Entre o motor e o câmbio automático.', 'Transfere torque ao câmbio por circulação de fluido.', 'auto', k => {
    k.cyl('metal', 1.02, .42, [0, 0, 0], 'z', 64, .92);
    k.cyl('light', .92, .22, [0, 0, .31], 'z', 64, .67);
    k.cyl('metal', .67, .14, [0, 0, .49], 'z', 48, .25);
    k.cyl('dark', .16, .26, [0, 0, .67], 'z');
    k.ring('dark', 1.02, .04, [0, 0, -.05]);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      k.box('metal', [.23, .22, .15], [Math.cos(a) * .83, Math.sin(a) * .83, -.26], .035).rotation.z = a;
      k.bolt([Math.cos(a) * .83, Math.sin(a) * .83, -.36], 'z', .055);
    }
    radialBolts(k, .55, 8, .43, .035);
  }),
  part('semieixo', 'Semieixo de transmissão', 'transmissao', 'Entre o diferencial e cada roda dianteira.', 'Leva o torque do diferencial às rodas motrizes.', 'geral', k => {
    k.cyl('metal', .105, 2.6, [0, 0, 0], 'x');
    k.cyl('dark', .15, 1.3, [.07, 0, 0], 'x');
    for (const x of [-1.3, 1.3]) {
      k.cyl('metal', .29, .44, [x, 0, 0], 'x', 18);
      boot(k, [x, 0, 0], 7, .3);
      k.cyl('metal', .12, .4, [x < 0 ? -1.9 : 1.9, 0, 0], 'x', 20);
      k.ring('metal', .28, .025, [x - .29, 0, 0], 'x');
      k.ring('metal', .28, .025, [x + .29, 0, 0], 'x');
    }
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      k.box('dark', [.25, .025, .025], [1.96, Math.cos(a) * .12, Math.sin(a) * .12]);
    }
  }),
  part('junta-homocinetica', 'Junta homocinética', 'transmissao', 'Extremidades dos semieixos dianteiros.', 'Permite transmitir torque com variação do ângulo da roda.', 'geral', k => {
    k.cyl('metal', .57, .48, [-.26, 0, 0], 'x', 24, .48);
    annulus(k, 'light', .57, .37, .09, [0, 0, 0], 'x');
    k.ball('dark', .31, [.04, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      k.ball('light', .105, [.03, Math.cos(a) * .37, Math.sin(a) * .37]);
    }
    k.cyl('metal', .17, 1.1, [.63, 0, 0], 'x', 24);
    k.cyl('metal', .2, .5, [-.76, 0, 0], 'x', 24);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      k.box('dark', [.4, .025, .025], [-.85, Math.cos(a) * .2, Math.sin(a) * .2]);
    }
    k.ring('dark', .2, .025, [-1.01, 0, 0], 'x');
  }),
  part('coxim-cambio', 'Coxim do câmbio', 'transmissao', 'Entre a carcaça do câmbio e a carroceria.', 'Sustenta o conjunto e reduz a transmissão de vibrações.', 'geral', k => {
    k.box('light', [1.65, .16, .84], [0, -.34, 0], .09);
    for (const x of [-.66, .66]) for (const z of [-.27, .27]) k.bolt([x, -.23, z], 'y', .07);
    k.box('black', [.95, .53, .68], [0, .02, 0], .13);
    k.box('metal', [.75, .15, .64], [0, .36, 0], .05);
    k.cyl('metal', .13, .45, [0, .64, 0], 'y', 12);
    k.cyl('dark', .22, .08, [0, .43, 0], 'y');
    for (let i = 0; i < 3; i++) k.box('dark', [.77, .035, .69], [0, -.12 + i * .12, 0], .02);
  }),
  part('diferencial', 'Diferencial', 'transmissao', 'Integrado à transmissão, entre as saídas dos semieixos.', 'Distribui torque e permite diferentes velocidades entre as rodas.', 'geral', k => {
    gear(k, .95, .15, [0, 0, -.26], 38);
    annulus(k, 'dark', .65, .38, .58);
    k.cyl('metal', .18, 1.85, [0, 0, 0], 'x');
    for (const x of [-.55, .55]) {
      k.cyl('light', .29, .23, [x, 0, 0], 'x', 12, .18);
      annulus(k, 'metal', .33, .17, .08, [x * 1.25, 0, 0], 'x');
    }
    k.cyl('metal', .09, 1.0, [0, 0, 0], 'y');
    for (const y of [-.28, .28]) k.cyl('light', .22, .19, [0, y, 0], 'y', 12, .11);
    radialBolts(k, .76, 10, -.15, .045);
    for (const x of [-.46, .46]) k.box('light', [.15, 1.02, .12], [x, 0, .29], .05);
  }),
  part('amortecedor-dianteiro', 'Amortecedor dianteiro', 'suspensao', 'Conjunto da suspensão dianteira, junto à manga de eixo.', 'Controla as oscilações da suspensão.', 'geral', k => {
    k.cyl('dark', .24, 1.52, [0, -.37, 0]);
    k.cyl('light', .09, 1.38, [0, .84, 0]);
    k.cyl('black', .17, .28, [0, .26, 0]);
    k.cyl('metal', .56, .1, [0, -.02, 0], 'y', 48);
    annulus(k, 'dark', .56, .24, .06, [0, .04, 0], 'y');
    k.cyl('metal', .34, .12, [0, 1.48, 0]);
    k.bolt([0, 1.61, 0], 'y', .1);
    for (const z of [-.25, .25]) {
      k.box('metal', [.38, .67, .09], [.21, -.84, z], .04);
      for (const y of [-.66, -1.01]) k.bolt([.31, y, z], 'z', .075);
    }
    k.box('metal', [.25, .12, .09], [-.28, -.27, 0], .025);
  }),
  part('mola-helicoidal', 'Mola helicoidal', 'suspensao', 'Entre os apoios da suspensão e da carroceria.', 'Sustenta o peso do veículo e absorve deslocamentos da roda.', 'geral', k => {
    helix(k, .57, 1.9, 6.25, .085, 'dark');
    k.ring('dark', .57, .085, [0, -.95, 0], 'y');
    k.ring('dark', .57, .085, [0, .95, 0], 'y');
    k.box('teal', [.03, .11, .13], [.58, -.05, 0], .015);
    k.box('white', [.03, .08, .13], [.58, .12, 0], .015);
  }),
  part('batente-coifa-amortecedor', 'Batente e coifa do amortecedor', 'suspensao', 'Ao redor da haste do amortecedor.', 'Limita o fim de curso e protege a haste contra sujeira.', 'geral', k => {
    for (let i = 0; i < 4; i++) k.cyl('gold', .2 + i * .025, .13, [0, .66 - i * .13, 0], 'y', 32, .18 + i * .025);
    for (let i = 0; i < 11; i++) k.ring('black', .27, .058, [0, -.19 + i * .1, 0], 'y');
    annulus(k, 'black', .32, .15, .09, [0, -.31, 0], 'y');
    annulus(k, 'gold', .22, .09, .08, [0, .78, 0], 'y');
  }),
  part('bandeja-suspensao', 'Bandeja de suspensão', 'suspensao', 'Parte inferior da suspensão dianteira.', 'Guia o movimento da roda em relação ao agregado.', 'geral', k => {
    k.pipe('dark', .14, [[-1, 0, -.5], [-.55, -.04, -.34], [.73, 0, .24]]);
    k.pipe('dark', .14, [[-1, 0, .63], [-.38, -.04, .56], [.73, 0, .24]]);
    k.pipe('dark', .13, [[-.67, -.02, -.38], [-.5, -.02, .56]]);
    k.box('dark', [.7, .1, .65], [.12, -.04, .23], .12).rotation.y = -.23;
    for (const z of [-.5, .63]) {
      annulus(k, 'black', .22, .1, .32, [-1, 0, z], 'x');
      annulus(k, 'metal', .11, .065, .35, [-1, 0, z], 'x');
    }
    k.cyl('metal', .24, .16, [.78, .02, .24]);
    k.ball('black', .19, [.78, .18, .24]);
    k.cyl('metal', .07, .26, [.78, .35, .24], 'y', 12);
    for (const z of [.05, .43]) k.bolt([.55, .09, z], 'y', .045);
  }),
  part('bucha-suspensao', 'Bucha de suspensão', 'suspensao', 'Articulações da bandeja e pontos de fixação da suspensão.', 'Permite movimento controlado e filtra vibrações.', 'geral', k => {
    annulus(k, 'metal', .68, .57, .68);
    annulus(k, 'black', .57, .24, .72);
    annulus(k, 'light', .24, .14, .83);
    for (const y of [-.35, .35]) k.box('dark', [.27, .12, .74], [0, y, 0], .05);
    k.ring('dark', .61, .025, [0, 0, .36]);
    k.ring('dark', .61, .025, [0, 0, -.36]);
  }),
  part('pivo-suspensao', 'Pivô de suspensão', 'suspensao', 'Ligação entre a bandeja e a manga de eixo dianteira.', 'Permite a articulação da suspensão e o esterçamento.', 'geral', k => {
    k.box('metal', [1.1, .13, .82], [0, -.26, 0], .15);
    k.cyl('dark', .33, .3, [0, -.05, 0]);
    k.cyl('black', .29, .24, [0, .18, 0], 'y', 32, .16);
    k.ring('metal', .28, .025, [0, .09, 0], 'y');
    k.cyl('metal', .12, .46, [0, .47, 0], 'y', 24, .08);
    k.bolt([0, .74, 0], 'y', .12);
    for (const x of [-.4, .4]) for (const z of [-.24, .24]) k.bolt([x, -.15, z], 'y', .055);
  }),
  part('bieleta', 'Bieleta da barra estabilizadora', 'suspensao', 'Entre a barra estabilizadora e a suspensão dianteira.', 'Transmite os esforços da suspensão para a barra estabilizadora.', 'geral', k => {
    k.cyl('metal', .065, 1.9, [0, 0, 0]);
    for (const y of [-1, 1]) {
      k.ball('dark', .22, [0, y, 0]);
      k.cyl('black', .17, .19, [0, y, .18], 'z', 24, .11);
      k.cyl('metal', .07, .37, [0, y, .39], 'z', 16);
      k.bolt([0, y, .59], 'z', .1);
      k.ring('metal', .16, .02, [0, y, .21]);
    }
    k.cyl('dark', .09, .16, [0, -.66, 0], 'y', 6);
    k.cyl('dark', .09, .16, [0, .66, 0], 'y', 6);
  }),
  part('barra-estabilizadora', 'Barra estabilizadora', 'suspensao', 'Atravessa a suspensão dianteira, fixada ao agregado.', 'Reduz a inclinação lateral da carroceria em curvas.', 'geral', k => {
    k.pipe('dark', .09, [[-1.65, .1, .8], [-1.5, 0, .35], [-1.1, 0, 0], [-.8, 0, -.1], [.8, 0, -.1], [1.1, 0, 0], [1.5, 0, .35], [1.65, .1, .8]]);
    for (const x of [-.75, .75]) {
      annulus(k, 'black', .18, .095, .28, [x, 0, -.1], 'x');
      k.box('metal', [.35, .07, .57], [x, -.17, -.1], .04);
      k.pipe('metal', .035, [[x, -.14, -.35], [x, .18, -.25], [x, .2, .05], [x, -.14, .15]]);
      for (const z of [-.31, .11]) k.bolt([x, -.1, z], 'y', .05);
    }
    for (const x of [-1.65, 1.65]) annulus(k, 'metal', .17, .08, .1, [x, .1, .81], 'y');
  }),
  part('eixo-torcao', 'Eixo de torção traseiro', 'suspensao', 'Sob a carroceria, ligando as rodas traseiras.', 'Guia as rodas traseiras e contribui para a rigidez à rolagem.', 'geral', k => {
    k.box('dark', [2.7, .24, .22], [0, 0, 0], .04);
    k.box('dark', [2.7, .05, .38], [0, -.12, 0], .025);
    for (const x of [-1.42, 1.42]) {
      k.pipe('dark', .16, [[x, .05, -.8], [x, -.1, -.35], [x, -.05, .52], [x, .12, .9]]);
      annulus(k, 'black', .22, .1, .31, [x, .05, -.8], 'x');
      k.cyl('metal', .25, .2, [x, .12, .9], 'x');
      k.cyl('metal', .11, .43, [x < 0 ? x - .2 : x + .2, .12, .9], 'x');
      k.cyl('dark', .36, .06, [x * .82, .04, .51]);
      annulus(k, 'black', .3, .12, .045, [x * .82, .09, .51], 'y');
      k.box('metal', [.16, .3, .16], [x, .12, .43], .025);
    }
  }),
  part('caixa-direcao', 'Caixa de direção', 'direcao', 'Fixada ao agregado dianteiro, atrás do conjunto motriz.', 'Transforma o giro do volante em deslocamento das barras de direção.', 'geral', k => {
    k.cyl('metal', .17, 1.82, [0, 0, 0], 'x');
    k.cyl('light', .26, .52, [-.48, .03, 0], 'x');
    k.cyl('light', .21, .5, [-.48, .3, 0], 'y', 16, .15);
    k.cyl('metal', .09, .4, [-.48, .66, 0]);
    for (const x of [-1.14, 1.14]) {
      boot(k, [x, 0, 0], 8, .22);
      k.cyl('metal', .065, .76, [x < 0 ? -1.8 : 1.8, 0, 0], 'x');
    }
    for (const x of [-.74, .74]) {
      k.box('light', [.23, .18, .68], [x, -.17, 0], .06);
      for (const z of [-.25, .25]) k.bolt([x, -.06, z], 'y', .065);
    }
  }),
  part('assistencia-eletrica-direcao', 'Assistência elétrica da direção', 'direcao', 'Associada ao mecanismo da direção assistida.', 'Acrescenta força ao comando de direção por um motor elétrico.', 'geral', k => {
    k.cyl('metal', .4, .98, [-.35, 0, 0], 'x', 40);
    k.cyl('dark', .41, .12, [-.89, 0, 0], 'x');
    k.cyl('light', .48, .43, [.37, 0, 0], 'z', 16);
    k.cyl('metal', .13, .6, [.37, .06, .39], 'z', 20);
    k.box('dark', [.8, .25, .55], [-.23, .44, 0], .06);
    k.box('black', [.32, .19, .23], [-.34, .48, .36], .03);
    for (let i = 0; i < 6; i++) k.box('light', [.66, .035, .035], [-.29, .63, -.2 + i * .08], .008);
    radialBolts(k, .35, 6, .25, .04);
    k.pipe('black', .045, [[-.74, .2, .22], [-.91, .6, .3], [-.35, .71, .3], [-.27, .55, .3]]);
  }),
  part('barra-axial', 'Barra axial de direção', 'direcao', 'Entre a cremalheira e o terminal de direção.', 'Transmite o deslocamento da caixa ao terminal de direção.', 'geral', k => {
    k.cyl('metal', .085, 2.03, [.12, 0, 0], 'x');
    k.ball('metal', .21, [-.98, 0, 0]);
    k.cyl('dark', .22, .35, [-1.17, 0, 0], 'x', 12, .16);
    k.cyl('metal', .13, .23, [-1.45, 0, 0], 'x', 12);
    k.cyl('dark', .11, .5, [.99, 0, 0], 'x', 24);
    for (let i = 0; i < 11; i++) k.ring('metal', .11, .009, [.77 + i * .042, 0, 0], 'x');
    k.cyl('metal', .145, .12, [.68, 0, 0], 'x', 6);
  }),
  part('terminal-direcao', 'Terminal de direção', 'direcao', 'Ligação da barra axial à manga de eixo.', 'Articula o comando de direção junto à roda.', 'geral', k => {
    k.cyl('dark', .15, 1.25, [-.4, 0, 0], 'x', 12, .1);
    k.pipe('dark', .15, [[.1, 0, 0], [.45, -.05, 0], [.62, -.04, .14]]);
    k.cyl('metal', .27, .24, [.66, -.01, .17]);
    k.cyl('black', .24, .19, [.66, .18, .17], 'y', 24, .13);
    k.ring('metal', .23, .02, [.66, .12, .17], 'y');
    k.cyl('metal', .09, .42, [.66, .45, .17], 'y', 16, .065);
    k.bolt([.66, .67, .17], 'y', .1);
    annulus(k, 'dark', .15, .075, .06, [-1.04, 0, 0], 'x');
    k.cyl('metal', .17, .12, [-.71, 0, 0], 'x', 6);
  }),
  part('coluna-direcao', 'Coluna de direção', 'direcao', 'Entre o volante e a caixa de direção.', 'Transmite o giro do volante ao mecanismo de direção.', 'geral', k => {
    k.cyl('metal', .16, 1.58, [0, .38, 0]);
    k.cyl('dark', .24, .68, [0, .55, 0]);
    k.cyl('metal', .1, .72, [0, -.78, 0]);
    k.box('metal', [.83, .15, .55], [0, .72, 0], .07);
    for (const x of [-.32, .32]) k.bolt([x, .83, 0], 'y', .07);
    for (const y of [-1.17, -.39]) {
      k.box('metal', [.38, .23, .11], [0, y, -.12], .035);
      k.box('metal', [.38, .23, .11], [0, y, .12], .035);
      k.cyl('dark', .09, .48, [0, y, 0], 'x');
      k.bolt([.25, y, 0], 'x', .09);
    }
    k.box('black', [.24, .3, .25], [.27, .32, .03], .03);
    k.pipe('dark', .04, [[-.13, .35, .17], [-.48, .18, .17], [-.52, .04, .17]]);
  }),
  part('volante-direcao', 'Volante de direção', 'direcao', 'Posto de condução, à frente do motorista.', 'Permite ao motorista comandar o esterçamento das rodas.', 'geral', k => {
    k.ring('black', 1.01, .11, [0, 0, 0]);
    k.box('black', [.86, .62, .3], [0, -.03, .01], .19);
    for (const side of [-1, 1]) {
      k.box('dark', [.64, .23, .16], [side * .61, -.05, -.015], .06).rotation.z = side * -.13;
      k.box('metal', [.48, .035, .03], [side * .66, -.16, .09], .01).rotation.z = side * -.13;
      for (let i = 0; i < 3; i++) k.box('dark', [.09, .075, .035], [side * (.52 + i * .1), .01, .11], .015);
    }
    k.box('dark', [.23, .64, .1], [0, -.61, -.01], .045);
    k.box('metal', [.11, .44, .025], [0, -.66, .055], .02);
    k.cyl('dark', .11, .035, [0, .01, .19], 'z', 32);
    k.ring('metal', .1, .012, [0, .01, .21]);
    k.cyl('dark', .23, .47, [0, 0, -.31], 'z');
  }),
  part('disco-freio', 'Disco de freio dianteiro', 'freios', 'Cubo de cada roda dianteira.', 'Recebe o atrito das pastilhas para reduzir a velocidade da roda.', 'geral', k => {
    annulus(k, 'metal', 1.12, .49, .095, [0, 0, -.1]);
    annulus(k, 'light', 1.12, .49, .095, [0, 0, .1]);
    annulus(k, 'dark', .58, .27, .29, [0, 0, .05]);
    annulus(k, 'metal', .49, .27, .085, [0, 0, .23]);
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      k.box('metal', [.49, .026, .12], [Math.cos(a) * .79, Math.sin(a) * .79, 0]).rotation.z = a;
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      k.cyl('dark', .054, .009, [Math.cos(a) * .37, Math.sin(a) * .37, .28], 'z');
    }
    for (const r of [.62, .87, 1.04]) k.ring('dark', r, .003, [0, 0, .151]);
  }),
  part('pinca-freio', 'Pinça de freio', 'freios', 'Abraça a borda do disco de freio dianteiro.', 'Pressiona as pastilhas contra o disco por pressão hidráulica.', 'geral', k => {
    k.box('dark', [.95, 1.05, .23], [0, 0, -.36], .13);
    k.cyl('metal', .36, .43, [0, 0, -.27], 'z', 32);
    k.box('metal', [1.08, .27, .9], [0, .4, .04], .09);
    k.box('metal', [1.08, .27, .9], [0, -.4, .04], .09);
    k.box('light', [.83, .65, .18], [0, 0, .46], .1);
    for (const x of [-.38, .38]) {
      k.cyl('metal', .1, .94, [x, 0, .04], 'z');
      for (const z of [-.39, .37]) k.ring('black', .13, .03, [x, 0, z]);
    }
    k.box('dark', [.65, .7, .09], [0, 0, .23], .04);
    k.pipe('metal', .035, [[-.29, -.14, .58], [0, -.24, .61], [.29, -.14, .58]]);
    k.cyl('metal', .055, .23, [.28, .57, -.22], 'y', 6);
    k.ball('black', .07, [.28, .71, -.22]);
  }),
  part('pastilhas-freio', 'Jogo de pastilhas de freio', 'freios', 'Dentro da pinça, uma em cada face do disco.', 'Produz atrito sobre o disco durante a frenagem.', 'geral', k => {
    for (const z of [-.26, .26]) {
      k.box('metal', [1.05, .66, .07], [0, 0, z], .1);
      k.box('dark', [.89, .54, .16], [0, .015, z + .1], .09);
      k.box('black', [.035, .49, .015], [0, .015, z + .19], .005);
      for (const x of [-.58, .58]) k.box('metal', [.18, .2, .06], [x, -.03, z], .025);
      k.pipe('metal', .022, [[-.29, .35, z], [-.21, .44, z], [.21, .44, z], [.29, .35, z]]);
    }
  }),
  part('tambor-freio', 'Tambor de freio traseiro', 'freios', 'Conjunto de freio das rodas traseiras, conforme configuração.', 'Oferece a superfície interna de atrito para as sapatas.', 'opcional', k => {
    annulus(k, 'dark', 1.08, .89, .6);
    annulus(k, 'metal', 1.04, .24, .11, [0, 0, -.31]);
    annulus(k, 'metal', .89, .85, .58);
    annulus(k, 'dark', .39, .24, .17, [0, 0, -.37]);
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2;
      k.box('dark', [.075, .08, .48], [Math.cos(a) * 1.07, Math.sin(a) * 1.07, -.01], .012).rotation.z = a;
    }
    radialBolts(k, .36, 5, -.47, .05);
  }),
  part('sapatas-freio', 'Sapatas do freio traseiro', 'freios', 'Interior do tambor de freio traseiro, conforme configuração.', 'Expande contra o tambor para frear a roda.', 'opcional', k => {
    for (const side of [-1, 1]) {
      const points: Point[] = [];
      for (let i = 0; i <= 22; i++) {
        const a = -.98 + i / 22 * 1.96;
        points.push([side * Math.cos(a) * .79, Math.sin(a) * .79, 0]);
      }
      k.pipe('metal', .085, points);
      for (let i = 0; i < 14; i++) {
        const a = -.94 + i / 13 * 1.88;
        k.box('dark', [.12, .14, .33], [side * Math.cos(a) * .88, Math.sin(a) * .88, 0], .018).rotation.z = side * a;
      }
      k.box('metal', [.11, 1.17, .06], [side * .51, 0, 0], .02);
      k.cyl('metal', .055, .22, [side * .54, -.04, .13], 'z');
    }
    for (const y of [-.47, .47]) {
      k.pipe('metal', .025, [[-.47, y, .16], [.47, y, .16]]);
      for (let i = 0; i < 12; i++) k.ring('gold', .065, .018, [-.28 + i * .05, y, .16], 'x');
    }
    k.cyl('dark', .1, .65, [0, .69, 0], 'x');
    k.cyl('metal', .075, .61, [0, -.69, 0], 'x');
  }),
  part('cilindro-mestre-freio', 'Cilindro mestre do freio', 'freios', 'Compartimento do motor, junto ao servo-freio.', 'Converte a força no pedal em pressão hidráulica.', 'geral', k => {
    k.cyl('metal', .24, 1.47, [0, -.18, 0], 'x', 24, .2);
    k.cyl('metal', .35, .12, [-.8, -.18, 0], 'x', 24);
    k.cyl('dark', .14, .43, [-1.04, -.18, 0], 'x');
    k.box('white', [1.08, .64, .63], [.05, .35, 0], .14);
    for (const x of [-.29, .35]) k.cyl('black', .09, .19, [x, -.02, 0]);
    k.cyl('dark', .22, .13, [-.2, .73, 0]);
    k.ring('gold', .16, .02, [-.2, .8, 0], 'y');
    for (const x of [-.3, .35]) {
      k.cyl('gold', .075, .16, [x, -.1, .24], 'z', 6);
      k.pipe('metal', .026, [[x, -.1, .33], [x, .02, .53], [x + .23, .02, .63]]);
    }
    k.box('black', [.22, .12, .18], [.51, .28, .37], .02);
  }),
  part('servo-freio', 'Servo-freio', 'freios', 'Parede corta-fogo, atrás do cilindro mestre.', 'Amplifica a força aplicada ao pedal de freio.', 'geral', k => {
    k.cyl('dark', .98, .39, [0, 0, 0], 'z', 64);
    k.cyl('dark', .87, .23, [0, 0, .29], 'z', 64, .68);
    k.cyl('metal', .19, .19, [0, 0, .5], 'z');
    k.ring('metal', .98, .025, [0, 0, -.02]);
    k.cyl('metal', .08, .81, [0, 0, -.61], 'z');
    annulus(k, 'metal', .14, .07, .08, [0, 0, -1.07], 'x');
    for (const x of [-.3, .3]) k.cyl('metal', .045, .37, [x, 0, .48], 'z');
    k.cyl('black', .11, .2, [-.53, .42, .39], 'z');
    k.pipe('black', .08, [[-.53, .42, .48], [-.53, .66, .62], [-.93, .71, .62]]);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      k.box('metal', [.1, .07, .08], [Math.cos(a) * .97, Math.sin(a) * .97, -.02], .01).rotation.z = a;
    }
  }),
  part('modulo-hidraulico-abs', 'Módulo hidráulico ABS', 'freios', 'Compartimento do motor, ligado às tubulações de freio.', 'Modula a pressão de frenagem para ajudar a evitar o travamento.', 'geral', k => {
    k.box('light', [1.04, .83, .64], [0, .03, 0], .07);
    k.box('dark', [1.09, .89, .2], [0, .03, -.44], .05);
    k.cyl('dark', .32, .84, [.58, -.05, 0], 'y', 32);
    k.cyl('metal', .33, .08, [.58, .42, 0], 'y');
    for (const x of [-.31, .02, .32]) for (const z of [-.19, .19]) {
      k.cyl('gold', .069, .12, [x, .51, z], 'y', 6);
      k.pipe('metal', .023, [[x, .57, z], [x, .85, z], [x - .12, .96, z + .15]]);
    }
    k.box('black', [.64, .3, .24], [0, .12, -.64], .04);
    for (let i = 0; i < 6; i++) k.box('dark', [.04, .2, .035], [-.23 + i * .09, .12, -.78]);
    for (const x of [-.39, .39]) for (const y of [-.28, .34]) k.bolt([x, y, .36], 'z', .04);
    k.box('metal', [1.3, .08, .83], [.1, -.47, 0], .03);
  }),
  part('roda-liga-leve', 'Roda de liga leve', 'rodas', 'Fixada ao cubo de cada roda, conforme configuração.', 'Sustenta o pneu e transmite as forças entre ele e o cubo.', 'opcional', k => {
    annulus(k, 'light', 1.15, 1.04, .64);
    annulus(k, 'metal', 1.17, 1.07, .075, [0, 0, .35]);
    annulus(k, 'metal', 1.17, 1.07, .075, [0, 0, -.35]);
    annulus(k, 'light', .35, .13, .15, [0, 0, .22]);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      for (const side of [-1, 1]) {
        const x = Math.sin(a) * .66 + Math.cos(a) * side * .09;
        const y = Math.cos(a) * .66 - Math.sin(a) * side * .09;
        k.box('light', [.1, .8, .14], [x, y, .17], .035).rotation.z = -a + side * .17;
      }
      k.cyl('dark', .065, .025, [Math.sin(a) * .255, Math.cos(a) * .255, .31], 'z');
      k.bolt([Math.sin(a) * .255, Math.cos(a) * .255, .33], 'z', .046);
    }
    k.cyl('dark', .14, .04, [0, 0, .33], 'z');
    k.pipe('black', .025, [[.81, -.78, .13], [.85, -.82, .39]]);
  }),
  part('pneu', 'Pneu', 'rodas', 'Montado no aro de cada roda.', 'Garante contato com o solo e suporta as forças de condução.', 'geral', k => {
    const profile = [new Vector2(.94, -.35), new Vector2(.96, -.43), new Vector2(1.16, -.47), new Vector2(1.35, -.42), new Vector2(1.44, -.3), new Vector2(1.46, -.2), new Vector2(1.46, .2), new Vector2(1.44, .3), new Vector2(1.35, .42), new Vector2(1.16, .47), new Vector2(.96, .43), new Vector2(.94, .35), new Vector2(.94, -.35)];
    const tire = new Mesh(new LatheGeometry(profile, 80), k.mat('black'));
    tire.geometry.normalizeNormals();
    tire.rotation.x = Math.PI / 2;
    k.root.add(tire);
    for (const z of [-.22, -.075, .075, .22]) k.ring('dark', 1.46, .014, [0, 0, z]);
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2;
      for (const side of [-1, 1]) {
        const block = k.box('dark', [.105, .025, .23], [Math.cos(a) * 1.461, Math.sin(a) * 1.461, side * .31], .007);
        block.rotation.z = a - Math.PI / 2;
        block.rotation.y = side * .18;
      }
    }
    for (const z of [-.463, .463]) {
      k.ring('dark', 1.12, .008, [0, 0, z]);
      k.ring('dark', 1.25, .009, [0, 0, z]);
    }
  }),
  part('cubo-roda', 'Cubo de roda', 'rodas', 'Centro da roda, apoiado no rolamento.', 'Conecta a roda ao conjunto de suspensão e permite sua rotação.', 'geral', k => {
    annulus(k, 'metal', .77, .2, .15, [0, 0, .16]);
    annulus(k, 'light', .37, .2, .42, [0, 0, -.06]);
    annulus(k, 'dark', .31, .2, .2, [0, 0, .36]);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const x = Math.cos(a) * .57;
      const y = Math.sin(a) * .57;
      annulus(k, 'dark', .091, .052, .025, [x, y, .255]);
      k.cyl('metal', .052, .17, [x, y, .15], 'z', 20);
    }
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * Math.PI * 2;
      k.box('dark', [.025, .025, .28], [Math.cos(a) * .21, Math.sin(a) * .21, .19]).rotation.z = a;
    }
  }),
  part('rolamento-roda', 'Rolamento de roda', 'rodas', 'Entre o cubo e seu alojamento na suspensão.', 'Permite o giro da roda com baixo atrito e suporta cargas.', 'geral', k => {
    annulus(k, 'metal', .82, .66, .49);
    annulus(k, 'light', .43, .29, .58);
    for (const z of [-.16, .16]) {
      annulus(k, 'gold', .64, .44, .035, [0, 0, z]);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        k.ball('light', .115, [Math.cos(a) * .545, Math.sin(a) * .545, z]);
      }
    }
    annulus(k, 'dark', .79, .7, .035, [0, 0, .27]);
    annulus(k, 'dark', .79, .43, .035, [0, 0, -.27]);
    k.ring('metal', .8, .021, [0, 0, -.2]);
  }),
];
