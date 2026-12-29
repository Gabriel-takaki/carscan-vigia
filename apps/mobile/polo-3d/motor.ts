import { CylinderGeometry, DoubleSide, ExtrudeGeometry, Mesh, Path, Shape } from 'three';
import { part, type Kit } from './kit';

// Formas didáticas originais. Medidas relativas, sem pretensão de desenho de fábrica.
type Color = Parameters<Kit['box']>[0];
type Vec = [number, number, number];

function boredPlate(k: Kit, width: number, depth: number, height: number, y: number, bores: [number, number, number][], color: Color = 'light') {
  const shape = new Shape();
  shape.moveTo(-width / 2, -depth / 2);
  shape.lineTo(width / 2, -depth / 2);
  shape.lineTo(width / 2, depth / 2);
  shape.lineTo(-width / 2, depth / 2);
  shape.closePath();
  for (const [x, z, radius] of bores) {
    const hole = new Path();
    hole.absarc(x, -z, radius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 40 });
  const mesh = new Mesh(geometry, k.mat(color));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y - height / 2;
  k.root.add(mesh);
  return mesh;
}

function pulley(k: Kit, radius: number, width: number, position: Vec) {
  k.cyl('metal', radius, width, position, 'z');
  k.cyl('dark', radius * .83, width + .025, position, 'z');
  k.ring('light', radius * .73, .025, [position[0], position[1], position[2] + width / 2 + .02], 'z');
  k.cyl('metal', radius * .22, width + .1, position, 'z', 12);
  k.bolt([position[0], position[1], position[2] + width / 2 + .08], 'z', .065);
}

function pleats(k: Kit, count: number, width: number, height: number, depth: number, position: Vec) {
  for (let i = 0; i < count; i++) {
    k.box('white', [width / count * .48, height, depth], [position[0] - width / 2 + (i + .5) * width / count, position[1], position[2]], .005);
  }
}

function exhaustCan(k: Kit, length: number, radius: number, y = 0) {
  const body = k.cyl('metal', radius, length, [0, y, 0], 'x', 48);
  body.scale.z = .72;
  for (const x of [-length / 2, length / 2]) {
    const seam = k.ring('light', radius * .97, .035, [x, y, 0], 'x');
    seam.scale.z = .72;
  }
  k.pipe('metal', .13, [[-length / 2 - .55, y - .1, 0], [-length / 2 - .2, y - .1, 0], [-length / 2 + .1, y, 0]]);
  k.pipe('metal', .13, [[length / 2 - .1, y, 0], [length / 2 + .2, y + .12, 0], [length / 2 + .55, y + .12, 0]]);
}

export const motor = [
  part('bloco-motor', 'Bloco do motor de três cilindros', 'motor', 'Compartimento dianteiro, na parte central do motor.', 'Abriga os cilindros e sustenta os componentes móveis do motor.', 'geral', k => {
    boredPlate(k, 2.9, 1.3, 1.35, 0, [[-.9, 0, .35], [0, 0, .35], [.9, 0, .35]], 'metal');
    boredPlate(k, 2.96, 1.36, .082, .67, [[-.9, 0, .35], [0, 0, .35], [.9, 0, .35]]);
    for (const x of [-.9, 0, .9]) {
      const liner = new Mesh(new CylinderGeometry(.348, .348, 1.38, 48, 1, true), k.mat(0x243137));
      liner.material.side = DoubleSide;
      liner.position.set(x, .02, 0);
      k.root.add(liner);
      k.cyl('black', .35, .04, [x, -.66, 0]);
      k.ring('dark', .36, .017, [x, .718, 0], 'y');
      for (const sign of [-1, 1]) {
        k.box('metal', [.085, 1.22, .14], [x + sign*.3, -.045, .68], .023);
        k.cyl('dark', .057, .016, [x+sign*.22,.718,.435]);
        k.cyl('dark', .057, .016, [x+sign*.22,.718,-.435]);
      }
      k.ring('light', .139, .025, [x, .24, .667], 'z');
      k.cyl('dark', .118, .035, [x, .24, .665], 'z');
      k.cyl('metal', .094, .031, [x, .24, .681], 'z');
      k.box('metal',[.39,.17,.16],[x,-.42,.7],.038);
      k.bolt([x,-.42,.795],'z',.067);
    }
    for (const z of [-.56, .56]) for (const x of [-1.25, -.45, .45, 1.25]) {
      k.cyl('dark',.064,.015,[x,.715,z]);
      k.ring('metal',.066,.011,[x,.722,z],'y');
    }
    k.cyl('dark',.379,.068,[1.471,-.32,0],'x');
    k.ring('light',.36,.045,[1.515,-.32,0],'x');
    k.cyl('metal',.22,.104,[1.495,-.32,0],'x');
    for (let i=0;i<6;i++) k.bolt([1.55,-.32+.3*Math.cos(i*Math.PI/3),.3*Math.sin(i*Math.PI/3)],'x',.038);
    k.box('dark',[3.03,.054,1.4],[0,-.673,0],.012);
    k.box('light', [3.1, .22, 1.48], [0, -.79, 0], .05);
    k.box('light', [.42, .5, .25], [1.15, -.1, .78], .06);
    k.cyl('dark', .15, .12, [1.15, -.1, .96], 'z');
    k.box('light', [.16, .8, 1.22], [-1.55, -.03, 0], .04);
  }),
  part('cabecote', 'Cabeçote', 'motor', 'Acima do bloco do motor.', 'Fecha os cilindros e aloja válvulas, passagens e comando.', 'geral', k => {
    k.box('light', [3.05, .68, 1.45], [0, 0, 0], .09);
    boredPlate(k, 3.12, 1.5, .1, .4, [[-.92, 0, .24], [0, 0, .24], [.92, 0, .24]], 'metal');
    for (const x of [-.92, 0, .92]) {
      for (const dx of [-.16, .16]) {
        k.cyl('dark', .13, .025, [x + dx, .475, -.22], 'y');
        k.cyl('dark', .13, .025, [x + dx, .475, .22], 'y');
      }
      k.cyl('dark', .19, .035, [x, -.02, .75], 'z');
      k.ring('metal', .2, .025, [x, -.02, .775], 'z');
      k.box('light', [.12, .35, .12], [x + .4, .05, .77], .015);
    }
    for (const z of [-.61, .61]) for (const x of [-1.35, -.45, .45, 1.35]) k.bolt([x, .48, z]);
  }),
  part('virabrequim', 'Virabrequim', 'motor', 'Na parte inferior interna do bloco.', 'Transforma o movimento dos pistões em rotação.', 'geral', k => {
    k.cyl('metal', .16, 3.65, [0, 0, 0], 'x');
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.04;
      const a = i * Math.PI * 2 / 3;
      const yy = Math.sin(a) * .37, zz = Math.cos(a) * .37;
      k.cyl('light', .19, .5, [x, yy, zz], 'x');
      for (const side of [-1, 1]) {
        const cheek = k.box('metal', [.18, .68, .56], [x + side * .32, yy * .22, zz * .22], .14);
        cheek.rotation.x = -a;
        k.cyl('metal', .3, .16, [x + side * .32, -yy * .8, -zz * .8], 'x', 24);
      }
    }
    for (const x of [-1.65, -.52, .52, 1.65]) k.cyl('light', .24, .25, [x, 0, 0], 'x');
    k.cyl('metal', .4, .13, [1.92, 0, 0], 'x');
    for (let i = 0; i < 6; i++) k.bolt([2, Math.cos(i * Math.PI / 3) * .28, Math.sin(i * Math.PI / 3) * .28], 'x', .04);
  }),
  part('pistao', 'Pistão com anéis', 'motor', 'Dentro de cada cilindro do bloco.', 'Recebe a pressão da combustão e a transmite à biela.', 'geral', k => {
    k.cyl('light', .64, .83, [0, .13, 0], 'y', 64);
    k.cyl('metal', .59, .035, [0, .565, 0], 'y', 64);
    for (const y of [.3, .4, .49]) k.ring('dark', .642, .018, [0, y, 0], 'y');
    k.cyl('dark', .21, .025, [0, -.05, .646], 'z');
    k.cyl('metal', .13, 1.4, [0, -.05, 0], 'z');
    for (const z of [-.72, .72]) k.ring('dark', .1, .025, [0, -.05, z], 'z');
    for (const x of [-.36, .36]) k.box('light', [.34, .53, .46], [x, -.42, 0], .07);
    k.cyl('dark', .22, .015, [0, .59, 0], 'y');
  }),
  part('biela', 'Biela', 'motor', 'Entre o pistão e o virabrequim.', 'Liga o pistão ao virabrequim e transmite a força de combustão.', 'geral', k => {
    k.ring('metal', .43, .13, [0, -.6, 0]);
    k.ring('light', .315, .025, [0, -.6, .03]);
    k.ring('metal', .2, .09, [0, 1, 0]);
    k.ring('gold', .16, .025, [0, 1, .035]);
    const web = k.box('metal', [.22, 1.23, .16], [0, .2, 0], .045);
    web.scale.x = .95;
    for (const z of [-.11, .11]) k.box('light', [.31, 1.2, .06], [0, .2, z], .025);
    k.box('metal', [1.03, .15, .27], [0, -.72, 0], .04);
    for (const x of [-.48, .48]) {
      k.cyl('metal', .075, .35, [x, -.66, 0]);
      k.bolt([x, -.45, 0], 'y', .1);
    }
  }),
  part('comando-valvulas', 'Árvore de comando de válvulas', 'motor', 'Na região superior do cabeçote.', 'Sincroniza a abertura e o fechamento das válvulas.', 'geral', k => {
    k.cyl('metal', .12, 3.9, [0, 0, 0], 'x');
    for (let i = 0; i < 6; i++) {
      const x = -1.42 + i * .56;
      const a = (i % 3) * Math.PI * 2 / 3;
      const lobe = k.cyl('metal', .23, .18, [x, Math.cos(a) * .08, Math.sin(a) * .08], 'x', 32);
      lobe.scale.y = 1.35;
      lobe.rotation.x = a;
    }
    for (const x of [-1.7, -.57, .57, 1.7]) k.cyl('light', .18, .22, [x, 0, 0], 'x');
    k.cyl('dark', .4, .14, [2.02, 0, 0], 'x', 48);
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10;
      k.box('metal', [.13, .055, .055], [2.02, Math.cos(a) * .4, Math.sin(a) * .4], .01);
    }
    k.bolt([2.12, 0, 0], 'x', .1);
  }),
  part('valvulas-molas', 'Válvulas e molas', 'motor', 'No cabeçote, entre os dutos e os cilindros.', 'Controlam a entrada de ar e a saída dos gases de combustão.', 'geral', k => {
    for (const x of [-.46, .46]) {
      k.cyl('metal', .055, 1.55, [x, 0, 0]);
      k.cyl('metal', x < 0 ? .3 : .25, .07, [x, -.77, 0], 'y', 48, .2);
      k.cyl('light', .15, .34, [x, .12, 0]);
      const points: Vec[] = [];
      for (let i = 0; i <= 168; i++) {
        const a = i / 168 * Math.PI * 14;
        points.push([x + Math.cos(a) * .18, .16 + i / 168 * .55, Math.sin(a) * .18]);
      }
      k.pipe('dark', .025, points);
      k.cyl('metal', .22, .06, [x, .73, 0]);
      k.cyl('metal', .21, .05, [x, .12, 0]);
      k.cyl('dark', .09, .08, [x, .8, 0]);
    }
  }),
  part('correia-dentada', 'Correia dentada', 'motor', 'Na extremidade de sincronismo do motor.', 'Mantém a relação de movimento entre virabrequim e comando.', 'geral', k => {
    const pts: Vec[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * Math.PI;
      pts.push([Math.cos(a) * .62, .8 + Math.sin(a) * .62, 0]);
    }
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + i / 24 * Math.PI;
      pts.push([Math.cos(a) * .62, -.8 + Math.sin(a) * .62, 0]);
    }
    pts.push(pts[0]);
    for (const z of [-.14, -.07, 0, .07, .14]) k.pipe('black', .048, pts.map(p => [p[0], p[1], z]));
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], next = pts[i + 1];
      const tooth = k.box('dark', [.065, .085, .31], [p[0] * .96, p[1] - Math.sign(p[1]) * .02, 0], .008);
      tooth.rotation.z = Math.atan2(next[1] - p[1], next[0] - p[0]);
    }
    for (let i = 0; i < 14; i++) for (const x of [-.6, .6]) k.box('dark', [.065, .05, .31], [x, -.7 + i * .105, 0], .008);
  }),
  part('tensor-correia', 'Tensor da correia dentada', 'motor', 'Junto à correia, na lateral de sincronismo.', 'Mantém a tensão de funcionamento da correia dentada.', 'geral', k => {
    k.box('light', [.55, 1.12, .12], [0, -.25, -.2], .12);
    k.cyl('metal', .16, .18, [0, -.68, -.12], 'z');
    pulley(k, .48, .42, [.12, .15, .05]);
    k.ring('dark', .23, .035, [.12, .15, .31]);
    k.bolt([.12, .15, .36], 'z', .1);
    k.box('metal', [.11, .45, .08], [-.25, -.15, .29], .025).rotation.z = -.5;
    k.box('teal', [.11, .06, .025], [-.36, .1, .35], .01);
  }),
  part('tampa-cabecote', 'Tampa do cabeçote', 'motor', 'No topo do motor.', 'Fecha o cabeçote e ajuda a conter o óleo lubrificante.', 'geral', k => {
    k.box('dark', [3.1, .17, 1.48], [0, -.24, 0], .12);
    k.box('black', [2.94, .5, 1.34], [0, .05, 0], .18);
    for (const x of [-.9, 0, .9]) k.cyl('dark', .23, .23, [x, .3, .08]);
    for (const z of [-.58, .58]) for (const x of [-1.3, -.45, .45, 1.3]) k.bolt([x, -.1, z]);
    k.cyl('black', .3, .16, [1.03, .36, -.24], 'y', 12);
    k.box('gold', [.3, .035, .1], [1.03, .46, -.24], .015);
    for (const z of [-.36, -.18]) k.box('dark', [1.8, .06, .045], [-.35, .32, z], .015);
    k.pipe('black', .11, [[-1.3, .18, -.55], [-1.55, .24, -.6], [-1.65, .5, -.6]]);
  }),
  part('filtro-oleo', 'Filtro de óleo', 'lubrificacao', 'Ligado ao circuito de óleo, junto ao motor.', 'Retém partículas que circulam no óleo lubrificante.', 'geral', k => {
    k.cyl('dark', .48, 1.05, [0, .05, 0], 'y', 48);
    k.cyl('metal', .46, .08, [0, -.52, 0]);
    k.ring('black', .37, .04, [0, -.575, 0], 'y');
    k.cyl('dark', .13, .015, [0, -.577, 0]);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      k.cyl('black', .045, .02, [Math.cos(a) * .26, -.57, Math.sin(a) * .26]);
      k.box('black', [.045, .2, .055], [Math.cos(a) * .47, .43, Math.sin(a) * .47], .01).rotation.y = -a;
    }
    k.box('white', [.5, .32, .018], [0, .08, .48], .025);
    k.box('teal', [.38, .06, .022], [0, .17, .49]);
  }),
  part('bomba-oleo', 'Bomba de óleo', 'lubrificacao', 'Na parte inferior do motor, junto ao circuito de lubrificação.', 'Pressuriza o óleo para lubrificar os componentes internos.', 'geral', k => {
    k.cyl('light', .65, .32, [0, 0, 0], 'z', 32);
    k.box('light', [.85, .5, .32], [.48, -.16, 0], .12);
    k.cyl('dark', .44, .035, [0, 0, .18], 'z');
    k.cyl('metal', .21, .08, [0, 0, .24], 'z', 10);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      k.cyl('metal', .075, .06, [Math.cos(a) * .34, Math.sin(a) * .34, .23], 'z', 12);
    }
    for (const p of [[-.43, -.41, .22], [-.43, .41, .22], [.45, .4, .22], [.78, -.33, .22]] as Vec[]) k.bolt(p, 'z');
    k.pipe('metal', .13, [[.6, -.35, 0], [.8, -.65, 0], [1.15, -.8, 0]]);
    k.cyl('metal', .36, .12, [1.25, -.87, 0]);
    for (let i = 0; i < 6; i++) k.box('dark', [.04, .02, .47], [1.02 + i * .09, -.94, 0]);
  }),
  part('carter-oleo', 'Cárter de óleo', 'lubrificacao', 'Na base do motor.', 'Armazena o óleo que retorna do circuito de lubrificação.', 'geral', k => {
    k.box('dark', [2.65, .78, 1.4], [0, -.2, 0], .2);
    k.box('dark', [1.45, .4, 1.32], [.5, -.68, 0], .13);
    boredPlate(k, 2.96, 1.65, .1, .27, [[-.5, 0, .5], [.55, 0, .5]], 'metal');
    for (const x of [-1.3, -.65, 0, .65, 1.3]) for (const z of [-.69, .69]) k.bolt([x, .35, z]);
    for (const x of [-1, -.5, 0, .5, 1]) k.box('dark', [.055, .44, .035], [x, -.2, .71], .015);
    k.cyl('metal', .12, .09, [.8, -.57, .69], 'z', 6);
    k.ring('gold', .115, .018, [.8, -.57, .65]);
  }),
  part('vareta-oleo', 'Vareta de nível do óleo', 'lubrificacao', 'Inserida em um tubo que alcança o cárter.', 'Permite conferir visualmente o nível do óleo do motor.', 'geral', k => {
    k.ring('gold', .21, .065, [0, 1.17, 0]);
    k.box('gold', [.15, .23, .12], [0, .94, 0], .04);
    k.cyl('black', .1, .18, [0, .75, 0]);
    k.pipe('metal', .027, [[0, .69, 0], [.03, .3, 0], [.1, -.05, 0], [.12, -.9, 0]]);
    k.box('metal', [.1, .45, .018], [.12, -1.1, 0], .025);
    for (const y of [-1.2, -.98]) k.box('dark', [.085, .02, .023], [.12, y, .012]);
  }),
  part('trocador-calor-oleo', 'Trocador de calor do óleo', 'lubrificacao', 'Junto ao alojamento do filtro de óleo, conforme motorização.', 'Ajuda a controlar a temperatura do óleo por troca de calor.', 'opcional', k => {
    for (let i = 0; i < 12; i++) k.box(i % 2 ? 'metal' : 'light', [1.25, .055, .93], [0, -.33 + i * .06, 0], .13);
    k.cyl('dark', .18, .06, [0, .4, 0]);
    for (const x of [-.4, .4]) {
      k.pipe('light', .11, [[x, 0, .43], [x, 0, .72], [x, .23, .9]]);
      k.ring('metal', .115, .02, [x, .23, .9], 'y');
    }
    for (const x of [-.45, .45]) for (const z of [-.31, .31]) k.bolt([x, .4, z]);
    k.box('light', [1.4, .1, 1.02], [0, -.42, 0], .08);
  }),
  part('elemento-filtro-ar', 'Elemento do filtro de ar', 'admissao', 'Dentro da caixa do filtro de ar.', 'Retém poeira antes de o ar seguir para o motor.', 'geral', k => {
    k.box('gold', [2, .22, 1.35], [0, 0, 0], .09);
    k.box('dark', [1.82, .08, 1.17], [0, .13, 0], .04);
    pleats(k, 28, 1.7, .28, 1.05, [0, .27, 0]);
    for (const z of [-.61, .61]) k.box('gold', [1.9, .2, .09], [0, .21, z], .025);
    for (const x of [-.95, .95]) k.box('gold', [.09, .2, 1.15], [x, .21, 0], .025);
  }),
  part('caixa-filtro-ar', 'Caixa do filtro de ar', 'admissao', 'No compartimento dianteiro, antes do duto de admissão.', 'Aloja o filtro e direciona o fluxo de ar admitido.', 'geral', k => {
    k.box('black', [2.05, .74, 1.45], [0, 0, 0], .16);
    k.box('dark', [2.12, .12, 1.5], [0, .3, 0], .09);
    for (let i = 0; i < 8; i++) k.box('dark', [.07, .12, 1.25], [-.8 + i * .23, .43, 0], .025);
    k.pipe('black', .23, [[1, 0, 0], [1.35, 0, 0], [1.55, .15, 0]]);
    k.box('black', [.58, .34, .55], [-1.2, -.02, 0], .05);
    for (const x of [-.7, .7]) for (const z of [-.75, .75]) k.box('metal', [.16, .27, .035], [x, .18, z], .025);
    for (const x of [-.7, .7]) k.box('dark', [.27, .12, .25], [x, -.4, .6], .04);
  }),
  part('duto-admissao', 'Duto de admissão', 'admissao', 'Entre a caixa do filtro e o conjunto de admissão.', 'Conduz o ar filtrado até o motor.', 'geral', k => {
    k.pipe('black', .27, [[-1.3, -.3, 0], [-.7, -.3, 0], [-.35, -.1, 0], [.15, .24, 0], [.7, .24, 0], [1.25, .05, 0]]);
    for (let i = 0; i < 10; i++) k.ring('dark', .275, .035, [-1.1 + i * .055, -.3, 0], 'x');
    for (const [x, y] of [[-1.2, -.3], [1.12, .1]]) {
      k.ring('metal', .28, .025, [x, y, 0], 'x');
      k.box('metal', [.12, .08, .16], [x, y + .27, 0], .015);
    }
    k.pipe('black', .08, [[.1, .4, 0], [.1, .65, 0], [.45, .77, 0]]);
  }),
  part('corpo-borboleta', 'Corpo de borboleta', 'admissao', 'Na entrada do coletor de admissão.', 'Regula a passagem de ar admitido pelo motor.', 'geral', k => {
    k.cyl('light', .57, .65, [0, 0, 0], 'z', 48);
    k.cyl('dark', .46, .025, [0, 0, .34], 'z', 48);
    k.ring('light', .52, .06, [0, 0, .37]);
    const butterfly = k.cyl('gold', .43, .035, [0, 0, .39], 'z', 48);
    butterfly.rotation.x = .55;
    k.cyl('metal', .045, 1.03, [0, 0, .38], 'x');
    k.box('dark', [.64, .82, .6], [.71, -.02, -.02], .12);
    k.box('black', [.28, .25, .38], [1.02, .2, .01], .04);
    for (const x of [-.48, .48]) for (const y of [-.48, .48]) {
      k.cyl('light', .13, .12, [x, y, -.25], 'z');
      k.bolt([x, y, -.16], 'z', .055);
    }
  }),
  part('coletor-admissao', 'Coletor de admissão', 'admissao', 'Na lateral do cabeçote.', 'Distribui o ar admitido entre os cilindros.', 'geral', k => {
    k.box('black', [2.8, .68, .67], [0, .48, -.3], .26);
    for (const x of [-.9, 0, .9]) {
      k.pipe('black', .21, [[x, .45, -.2], [x, .42, .23], [x, .08, .55], [x, -.5, .42], [x, -.64, .1]]);
      k.box('dark', [.62, .16, .43], [x, -.67, .08], .05);
      for (const dx of [-.24, .24]) k.bolt([x + dx, -.56, .08], 'y', .045);
      k.box('dark', [.07, .4, .12], [x, -.05, .73], .025);
    }
    k.cyl('black', .32, .5, [-1.6, .48, -.3], 'x');
    k.ring('metal', .33, .025, [-1.86, .48, -.3], 'x');
    k.pipe('black', .075, [[.9, .78, -.3], [.9, 1.01, -.3], [1.24, 1.01, -.3]]);
  }),
  part('turbocompressor', 'Turbocompressor', 'admissao', 'Próximo ao coletor de escape nas motorizações TSI.', 'Usa energia dos gases de escape para comprimir o ar de admissão.', 'tsi', k => {
    for (const [z, c, r] of [[.37, 'light', .61], [-.38, 'metal', .52]] as [number, Color, number][]) {
      const pts: Vec[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = i / 64 * Math.PI * 2.45;
        const rr = .24 + i / 64 * .28;
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr, z]);
      }
      k.pipe(c, .17, pts);
      k.cyl(c, r * .75, .24, [0, 0, z], 'z', 48);
    }
    k.cyl('dark', .23, .09, [0, 0, .55], 'z');
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      k.box('metal', [.028, .3, .045], [Math.sin(a) * .12, Math.cos(a) * .12, .61], .006).rotation.z = -a + .4;
    }
    k.cyl('metal', .22, .45, [0, 0, 0], 'z');
    k.pipe('light', .18, [[.25, -.48, .37], [.7, -.55, .37], [.92, -.33, .37]]);
    k.pipe('metal', .21, [[-.18, .4, -.38], [-.38, .75, -.38], [-.73, .75, -.38]]);
    k.cyl('metal', .2, .4, [.9, .3, -.15], 'y');
    k.pipe('metal', .035, [[.9, .12, -.15], [.69, -.21, -.19], [.35, -.25, -.25]]);
    k.pipe('gold', .035, [[0, .18, 0], [.12, .68, 0], [.5, .85, 0]]);
  }),
  part('intercooler', 'Resfriador do ar de admissão (intercooler)', 'admissao', 'Junto ao coletor nas configurações TSI com resfriador de ar integrado.', 'Resfria o ar comprimido por troca de calor com o circuito de arrefecimento.', 'tsi', k => {
    // Referência de arquitetura EA211, não desenho específico do Polo:
    // https://www.volkswagen-newsroom.com/en/the-new-up-gti-2465/the-gti-engine-2481
    k.box('dark', [2.65, 1.35, .13], [0, 0, -.42], .08);
    k.box('black', [2.4, .15, .8], [0, -.61, -.08], .04);
    for (let i = 0; i < 13; i++) k.box('light', [2.05, .035, .64], [0, -.49 + i * .081, 0], .008);
    for (let i = 0; i < 28; i++) k.box('metal', [.014, 1, .045], [-.99 + i * .0733, 0, .35]);
    for (const x of [-1.1, 1.1]) {
      k.box('light', [.19, 1.13, .72], [x, 0, 0], .045);
      k.pipe('light', .085, [[x, .42, .1], [x, .75, .1], [x * .78, .91, .1]]);
      k.ring('metal', .09, .018, [x * .78, .91, .1], 'x');
    }
    for (const x of [-1.23, 1.23]) for (const y of [-.53, .53]) k.bolt([x, y, -.3], 'z', .055);
  }),
  part('tanque-combustivel', 'Tanque de combustível', 'combustivel', 'Sob a região traseira do assoalho.', 'Armazena o combustível utilizado pelo motor.', 'geral', k => {
    k.box('dark', [2.7, .72, 1.9], [0, -.08, 0], .25);
    k.box('black', [1.2, .22, 1.55], [-.68, .36, 0], .12);
    k.box('dark', [.5, .42, .66], [1.39, .04, -.5], .13);
    for (const x of [-.8, .8]) k.box('metal', [.12, .08, 1.95], [x, -.48, 0], .025);
    for (const z of [-.97, .97]) k.box('dark', [2.3, .08, .1], [-.1, -.06, z], .025);
    k.cyl('black', .34, .12, [.5, .36, .23]);
    k.ring('metal', .29, .025, [.5, .44, .23], 'y');
    k.pipe('black', .15, [[1.2, .15, -.6], [1.65, .32, -.7], [1.85, .65, -.7]]);
    k.pipe('black', .045, [[.6, .46, .2], [.8, .55, .45], [1.2, .55, .6]]);
  }),
  part('bomba-combustivel-baixa', 'Módulo da bomba de combustível', 'combustivel', 'No interior do tanque de combustível.', 'Envia combustível do tanque ao circuito de alimentação.', 'geral', k => {
    k.cyl('white', .48, .13, [0, .85, 0], 'y', 48);
    k.cyl('white', .38, .95, [0, -.05, 0], 'y', 32);
    k.cyl('white', .45, .2, [0, -.6, 0], 'y', 32);
    for (const x of [-.3, .3]) k.cyl('metal', .027, 1.05, [x, .15, 0]);
    k.pipe('gold', .055, [[.1, -.2, 0], [.15, .4, 0], [.1, .75, 0], [.1, 1, 0], [.37, 1, 0]]);
    k.box('dark', [.23, .12, .2], [-.16, .97, .05], .03);
    k.pipe('metal', .025, [[.36, -.35, .1], [.68, -.35, .1], [.94, -.56, .1]]);
    k.box('black', [.39, .2, .27], [1.02, -.6, .1], .065);
    const sock = k.box('gold', [.9, .1, .5], [.25, -.78, 0], .12);
    sock.rotation.y = -.2;
    for (let i = 0; i < 6; i++) k.box('dark', [.017, .012, .32], [-.08 + i * .12, -.72, 0]);
  }),
  part('filtro-combustivel', 'Filtro de combustível', 'combustivel', 'No circuito entre tanque e alimentação do motor, conforme configuração.', 'Retém impurezas do combustível antes da alimentação do motor.', 'geral', k => {
    k.cyl('metal', .4, 1.1, [0, 0, 0], 'x', 48);
    for (const x of [-.55, .55]) {
      k.cyl('light', .38, .08, [x, 0, 0], 'x');
      k.cyl('dark', .1, .32, [x * 1.3, 0, 0], 'x');
      k.ring('teal', .105, .02, [x * 1.52, 0, 0], 'x');
    }
    k.ring('dark', .405, .055, [0, 0, 0], 'x');
    k.box('dark', [.25, .19, .55], [0, -.43, 0], .03);
    k.box('white', [.42, .24, .015], [-.02, 0, .406], .02);
    k.box('dark', [.24, .035, .02], [-.02, .06, .42]);
  }),
  part('bomba-alta-pressao', 'Bomba de combustível de alta pressão', 'combustivel', 'Junto ao cabeçote nas motorizações TSI.', 'Eleva a pressão do combustível para o sistema de injeção direta.', 'tsi', k => {
    k.cyl('light', .35, .73, [0, 0, 0], 'y', 12);
    k.cyl('metal', .29, .23, [0, -.48, 0]);
    k.cyl('dark', .14, .22, [0, -.69, 0]);
    k.box('light', [1.02, .12, .64], [0, -.27, 0], .08);
    for (const x of [-.43, .43]) k.bolt([x, -.17, 0], 'y', .065);
    k.box('dark', [.37, .32, .37], [.27, .42, 0], .06);
    k.box('black', [.28, .19, .24], [.52, .43, 0], .025);
    k.cyl('metal', .1, .37, [-.43, .15, 0], 'x', 6);
    k.cyl('gold', .07, .22, [-.65, .15, 0], 'x');
    k.pipe('metal', .045, [[-.7, .15, 0], [-.9, .15, 0], [-1.05, .43, 0], [-.9, .7, 0]]);
    k.cyl('metal', .09, .21, [0, .46, .29], 'z', 6);
  }),
  part('flauta-combustivel', 'Flauta de combustível', 'combustivel', 'Próxima aos injetores do motor.', 'Distribui o combustível entre os injetores.', 'geral', k => {
    k.cyl('metal', .14, 2.9, [0, .2, 0], 'x', 32);
    for (const x of [-.9, 0, .9]) {
      k.cyl('metal', .11, .32, [x, -.02, 0]);
      k.ring('black', .105, .024, [x, -.2, 0], 'y');
      k.box('metal', [.3, .35, .09], [x, .37, -.1], .035);
      k.cyl('dark', .055, .025, [x, .48, -.04], 'z');
    }
    k.cyl('metal', .19, .16, [-1.5, .2, 0], 'x', 6);
    k.pipe('metal', .075, [[-1.57, .2, 0], [-1.85, .2, 0], [-1.95, .48, 0]]);
    k.cyl('dark', .17, .21, [1.5, .2, 0], 'x', 6);
  }),
  part('bico-injetor', 'Bico injetor', 'combustivel', 'No sistema de admissão ou no cabeçote, conforme motorização.', 'Pulveriza a quantidade dosada de combustível para a combustão.', 'geral', k => {
    k.cyl('metal', .15, .95, [0, 0, 0]);
    k.cyl('dark', .2, .38, [0, .24, 0]);
    k.cyl('metal', .1, .42, [0, -.65, 0], 'y', 32, .065);
    k.cyl('dark', .055, .02, [0, -.87, 0]);
    for (const y of [-.36, .53]) k.ring('teal', .15, .026, [0, y, 0], 'y');
    k.cyl('metal', .13, .24, [0, .63, 0]);
    k.box('dark', [.29, .28, .25], [.18, .25, 0], .04).rotation.z = -.3;
    k.box('black', [.2, .12, .18], [.35, .31, 0], .02);
    k.cyl('gold', .08, .03, [0, .77, 0]);
  }),
  part('bocal-abastecimento', 'Bocal e tubo de abastecimento', 'combustivel', 'Entre a portinhola de abastecimento e o tanque.', 'Conduz o combustível abastecido para o tanque.', 'geral', k => {
    k.pipe('dark', .18, [[-.5, 1, 0], [-.5, .55, 0], [-.18, .15, 0], [.35, -.3, 0], [.75, -.95, 0]]);
    k.cyl('metal', .27, .24, [-.5, 1, 0]);
    k.ring('black', .21, .04, [-.5, 1.15, 0], 'y');
    k.cyl('dark', .17, .018, [-.5, 1.14, 0]);
    k.pipe('black', .055, [[-.24, .9, 0], [-.2, .5, 0], [.14, .12, 0], [.57, -.32, 0], [.97, -.91, 0]]);
    k.box('metal', [.43, .08, .16], [-.1, .23, -.1], .04).rotation.z = -.7;
    k.bolt([.03, .37, -.1], 'z');
    k.ring('metal', .19, .025, [.73, -.9, 0], 'y');
    k.cyl('black', .3, .13, [-1.06, .93, .08], 'z', 12);
    k.box('black', [.12, .38, .12], [-1.06, .93, .19], .035);
    k.pipe('black', .018, [[-.71, 1.01, 0], [-.9, .6, .05], [-1.18, .69, .08], [-1.15, .85, .08]]);
  }),
  part('coletor-escape', 'Coletor de escape e canais do cabeçote', 'escape', 'Na saída dos gases do cabeçote. A integração e as conexões variam com o motor.', 'Reúne os gases dos cilindros. O corte esquemático mostra os canais do cabeçote.', 'geral', k => {
    k.box('light', [2.95, 1.33, .23], [0, .03, -.56], .06);
    k.box('light', [.16, 1.33, .88], [-1.4, .03, -.2], .04);
    k.box('light', [.16, 1.33, .88], [1.4, .03, -.2], .04);
    k.box('light', [2.95, .14, .88], [0, .63, -.2], .04);
    for (const x of [-.9, 0, .9]) {
      k.cyl('dark', .19, .025, [x, .45, -.64], 'z');
      k.pipe('metal', .18, [[x, .45, -.5], [x, .43, -.1], [x * .85, .13, .29], [x * .42, -.18, .4], [0, -.45, .4]]);
      for (const dx of [-.31, .31]) k.bolt([x + dx, .45, -.46], 'z', .045);
    }
    k.cyl('metal', .28, .5, [0, -.59, .4]);
    k.box('metal', [.85, .12, .73], [0, -.87, .4], .08);
    for (const x of [-.32, .32]) k.bolt([x, -.78, .4]);
  }),
  part('catalisador', 'Conversor catalítico', 'escape', 'No trecho inicial do sistema de escape.', 'Converte parte dos poluentes dos gases de combustão.', 'geral', k => {
    k.cyl('metal', .54, 1.3, [0, 0, 0], 'x', 48);
    k.cyl('metal', .15, .38, [-.84, 0, 0], 'x', 48, .54);
    k.cyl('metal', .54, .38, [.84, 0, 0], 'x', 48, .15);
    for (const x of [-1.16, 1.16]) k.cyl('metal', .15, .3, [x, 0, 0], 'x');
    for (const x of [-.63, .63]) k.ring('light', .54, .025, [x, 0, 0], 'x');
    const shield = k.cyl('light', .59, .91, [0, 0, 0], 'x', 32);
    shield.scale.z = 1.04;
    for (let i = 0; i < 8; i++) for (const y of [-.18, .18]) k.box('dark', [.06, .04, .008], [-.35 + i * .1, y, .595], .015);
    k.cyl('metal', .12, .15, [-.93, .2, 0], 'y', 6);
    k.cyl('dark', .065, .018, [-.93, .29, 0]);
  }),
  part('junta-flexivel-escape', 'Junta flexível do escape', 'escape', 'Entre o conjunto do motor e a tubulação sob o veículo.', 'Absorve pequenos movimentos e vibrações da linha de escape.', 'geral', k => {
    k.cyl('dark', .3, 1.25, [0, 0, 0], 'x');
    for (let i = 0; i < 18; i++) k.ring('metal', .3, .027, [-.58 + i * .068, 0, 0], 'x');
    for (let strand = 0; strand < 12; strand++) for (const dir of [-1, 1]) {
      const points: Vec[] = [];
      for (let i = 0; i <= 30; i++) {
        const a = strand * Math.PI / 6 + dir * i / 30 * Math.PI * 1.4;
        points.push([-.6 + i / 30 * 1.2, Math.cos(a) * .325, Math.sin(a) * .325]);
      }
      k.pipe('light', .009, points);
    }
    for (const x of [-.7, .7]) {
      k.cyl('light', .34, .18, [x, 0, 0], 'x');
      k.cyl('metal', .23, .3, [x * 1.3, 0, 0], 'x');
    }
  }),
  part('tubo-intermediario-escape', 'Tubo intermediário de escape', 'escape', 'Sob o assoalho, entre os conjuntos do escape.', 'Conduz os gases até os silenciadores.', 'geral', k => {
    k.pipe('metal', .14, [[-1.75, -.17, 0], [-1.1, -.17, 0], [-.75, .12, .15], [.2, .12, .15], [.7, -.12, -.1], [1.75, -.12, -.1]]);
    for (const [x, y, z] of [[-1.6, -.17, 0], [1.6, -.12, -.1]]) k.ring('light', .15, .025, [x, y, z], 'x');
    k.box('metal', [.09, .41, .66], [-1.59, -.17, 0], .1);
    for (const z of [-.25, .25]) k.bolt([-1.53, -.17, z], 'x', .045);
    k.pipe('metal', .045, [[.6, -.08, -.1], [.6, .34, -.1], [.95, .46, -.1]]);
    k.box('black', [.43, .24, .16], [.95, .54, -.1], .1);
    k.ring('metal', .17, .025, [1.35, -.12, -.1], 'x');
  }),
  part('silencioso-intermediario', 'Silenciador intermediário', 'escape', 'Na região central da linha de escape, conforme configuração.', 'Atenua pulsações e parte do ruído dos gases.', 'geral', k => {
    exhaustCan(k, 1.8, .36);
    for (const x of [-.67, .67]) k.ring('dark', .365, .018, [x, 0, 0], 'x').scale.z = .72;
    k.pipe('metal', .04, [[.32, .27, 0], [.32, .62, 0], [.65, .62, 0]]);
    k.box('black', [.36, .21, .14], [.65, .69, 0], .08);
    k.box('light', [.7, .025, .25], [0, .35, 0], .02);
  }),
  part('silencioso-traseiro', 'Silenciador traseiro', 'escape', 'Sob a parte traseira do veículo.', 'Reduz o ruído do escape antes da saída dos gases.', 'geral', k => {
    exhaustCan(k, 2.05, .68);
    for (const x of [-.6, .6]) {
      k.box('metal', [.08, .2, .78], [x, -.45, 0], .025);
      k.pipe('metal', .045, [[x, .45, -.2], [x, .84, -.2], [x + .25, .84, -.2]]);
      k.box('black', [.32, .22, .16], [x + .25, .9, -.2], .08);
    }
    for (let i = 0; i < 5; i++) k.box('light', [1.5, .025, .025], [0, .57, -.25 + i * .125], .01);
  }),
  part('ponteira-escape', 'Saída do escapamento', 'escape', 'Na extremidade traseira da linha de escape.', 'Direciona os gases de escape para fora do veículo.', 'geral', k => {
    k.pipe('metal', .2, [[-.9, .18, 0], [-.3, .18, 0], [.2, .1, 0], [.65, -.14, 0]]);
    k.cyl('dark', .17, .018, [.66, -.14, 0], 'x');
    k.ring('light', .19, .025, [.68, -.14, 0], 'x');
    k.ring('dark', .205, .025, [-.7, .18, 0], 'x');
    k.box('metal', [.1, .21, .48], [-.7, .18, 0], .05);
    for (const z of [-.18, .18]) k.bolt([-.62, .18, z], 'x', .04);
    k.pipe('metal', .035, [[-.35, .3, 0], [-.35, .65, 0], [-.05, .7, 0]]);
  }),
];
