import { ExtrudeGeometry, Mesh, Shape } from 'three';
import { part, type Kit } from './kit';

type Vec = [number, number, number];
type Color = Parameters<Kit['box']>[0];
type Axis = 'x' | 'y' | 'z';

// Ilustrações didáticas: forma, conectores e localização são aproximados.
function studs(k: Kit, points: Vec[], axis: Axis = 'z', radius = .055) {
  points.forEach(p => k.bolt(p, axis, radius));
}
function socket(k: Kit, p: Vec, width = .42, height = .24, depth = .32) {
  k.box('dark', [width, height, depth], p, .035);
  k.box('black', [width * .73, height * .57, .035], [p[0], p[1], p[2] + depth / 2], .012);
  k.box('metal', [width * .32, .045, depth * .6], [p[0], p[1] + height / 2, p[2]], .01);
}
function core(k: Kit, width: number, height: number, depth: number, color: Color = 'metal') {
  k.box('dark', [width, height, depth], [0, 0, 0], .025);
  for (let i = 0; i < 29; i++) {
    const x = -width / 2 + .04 + i * (width - .08) / 28;
    k.box(color, [.016, height - .08, depth + .025], [x, 0, 0]);
  }
  for (let i = 0; i < 6; i++) k.box('light', [width, .027, depth + .04], [0, -height / 2 + .04 + i * (height - .08) / 5, .01]);
}
function outline(k: Kit, color: Color, points: [number, number][], depth: number, z = 0) {
  const s = new Shape();
  s.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(p => s.lineTo(p[0], p[1]));
  s.closePath();
  const mesh = new Mesh(new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .035, bevelThickness: .025 }), k.mat(color));
  mesh.position.z = z;
  k.root.add(mesh);
  return mesh;
}
function plugSensor(k: Kit, bodyRadius: number, tipLength: number) {
  k.cyl('metal', bodyRadius, .25, [0, 0, 0], 'y', 6);
  k.cyl('metal', bodyRadius * .65, tipLength, [0, -.12 - tipLength / 2, 0]);
  k.ring('gold', bodyRadius * .78, .025, [0, -.13, 0], 'y');
  k.box('dark', [bodyRadius * 1.75, .35, bodyRadius * 1.5], [0, .28, 0], .05);
  socket(k, [0, .43, .13], bodyRadius * 1.8, .18, .25);
}

export const sistemas = [
  part('radiador-motor', 'Radiador do motor', 'arrefecimento', 'Na parte dianteira do compartimento do motor.', 'Transfere para o ar o calor transportado pelo líquido de arrefecimento.', 'geral', k => {
    core(k, 3.5, 2.15, .28);
    [-1, 1].forEach(s => {
      k.box('black', [.27, 2.25, .48], [s * 1.88, 0, 0], .09);
      k.box('dark', [.18, .25, .18], [s * 1.76, -1.2, 0], .025);
      k.box('dark', [.24, .19, .1], [s * 1.9, 1.17, 0], .025);
      k.cyl('dark', .17, .5, [s * 2.03, s * .72, -.03], 'x');
      for (let i = 0; i < 8; i++) k.box('metal', [.08, .085, .5], [s * 1.75, -.95 + i * .27, 0], .01);
    });
    k.cyl('dark', .075, .16, [1.94, -1.12, .19], 'z');
  }),
  part('bomba-agua', "Bomba d'água", 'arrefecimento', 'Acoplada ao motor, junto ao circuito de arrefecimento.', 'Faz o líquido de arrefecimento circular pelo motor e pelo radiador.', 'geral', k => {
    k.cyl('light', .66, .28, [0, 0, 0], 'z');
    k.cyl('metal', .45, .48, [0, 0, -.28], 'z');
    k.cyl('metal', .14, .85, [0, 0, .2], 'z');
    k.cyl('dark', .48, .1, [0, 0, .68], 'z');
    k.cyl('metal', .23, .12, [0, 0, .76], 'z');
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const b = k.box('light', [.12, .43, .18], [Math.cos(a) * .27, Math.sin(a) * .27, -.61], .02);
      b.rotation.z = a - .6;
    }
    k.pipe('light', .19, [[.48, .05, 0], [.83, .12, -.06], [1.04, .4, -.1]]);
    [[-.65, -.48], [.65, -.48], [0, .78]].forEach(([x,y]) => {
      k.cyl('light', .18, .25, [x,y,0], 'z'); k.bolt([x,y,.15], 'z', .075);
    });
  }),
  part('reservatorio-expansao', 'Reservatório de expansão', 'arrefecimento', 'Na lateral do compartimento do motor.', 'Acomoda a expansão do líquido de arrefecimento e permite conferir seu nível.', 'geral', k => {
    k.ball('white', .78, [0, 0, 0]).scale.set(1.1, .85, .8);
    k.ring('light', .76, .035, [0, 0, 0], 'y').scale.set(1.1, 1, .8);
    k.cyl('white', .25, .24, [.15, .68, 0]);
    k.cyl('blue', .31, .16, [.15, .86, 0], 'y', 24);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      k.box('dark', [.025, .11, .045], [.15 + .3 * Math.cos(a), .87, .3 * Math.sin(a)], .008);
    }
    k.pipe('white', .095, [[.64,.3,0],[.99,.4,0],[1.15,.4,0]]);
    k.pipe('white', .14, [[-.4,-.46,0],[-.65,-.67,0],[-.94,-.67,0]]);
    [-.12, .14].forEach(y => k.box('teal', [.43,.025,.025], [0,y,.61]));
    k.box('white', [.22,.25,.16], [-.8,.12,-.1], .025);
    k.cyl('dark', .055,.18,[-.8,.12,0],'z');
  }),
  part('valvula-termostatica', 'Válvula termostática e carcaça', 'arrefecimento', 'No motor, na ligação com as mangueiras de arrefecimento.', 'Controla a passagem do líquido conforme a temperatura de funcionamento.', 'geral', k => {
    k.box('dark', [1.15,.75,.62], [0,0,0], .12);
    k.cyl('dark', .43,.18,[0,0,.39],'z');
    k.ring('black', .33,.045,[0,0,.5],'z');
    k.cyl('gold', .22,.07,[0,0,.52],'z');
    k.cyl('metal', .065,.32,[0,0,.7],'z');
    for(let i=0;i<5;i++) k.ring('metal',.12,.018,[0,0,.57+i*.055],'z');
    k.pipe('dark',.21,[[.4,0,0],[.8,0,0],[1,.28,0],[1,.55,0]]);
    k.cyl('dark',.18,.58,[-.74,0,0],'x');
    [-1,1].forEach(s => {k.cyl('dark',.13,.12,[s*.6,-.33,.26],'z'); k.bolt([s*.6,-.33,.35],'z');});
    socket(k,[.25,.47,0]);
  }),
  part('eletroventilador-radiador', 'Eletroventilador do radiador', 'arrefecimento', 'Atrás do radiador, no compartimento do motor.', 'Força a passagem de ar pelo conjunto de troca de calor.', 'geral', k => {
    k.box('dark',[2.8,2.8,.12],[0,0,-.22],.13);
    k.cyl('black',1.24,.15,[0,0,-.12],'z',64);
    k.ring('dark',1.26,.085,[0,0,.04],'z');
    k.cyl('dark',.32,.4,[0,0,.11],'z');
    k.cyl('metal',.2,.08,[0,0,.35],'z');
    for(let i=0;i<7;i++) {
      const a=i*2*Math.PI/7;
      const blade=outline(k,'dark',[[.22,-.1],[.6,-.2],[1.12,-.05],[1.12,.18],[.57,.18],[.25,.08]],.045,.1);
      blade.rotation.z=a;
    }
    studs(k,[[-1.22,1.22,-.12],[1.22,1.22,-.12],[-1.22,-1.22,-.12],[1.22,-1.22,-.12]]);
    socket(k,[1.15,-.75,.1],.32,.32,.3);
    k.pipe('black',.035,[[1.17,-.7,.1],[.88,-.48,.19],[.28,-.2,.22]]);
  }),
  part('mangueiras-arrefecimento', 'Mangueiras de arrefecimento', 'arrefecimento', 'Entre motor, radiador e reservatório.', 'Conduzem o líquido pelos diferentes trechos do circuito de arrefecimento.', 'geral', k => {
    k.pipe('black',.18,[[-1.6,-.7,0],[-1.1,-.7,0],[-.85,-.4,.1],[-.8,.25,.1],[-.45,.55,0],[.3,.55,0],[.7,.9,0],[1.2,.9,0]]);
    k.pipe('black',.13,[[-1.2,.95,-.3],[-.8,.95,-.3],[-.5,.7,-.3],[-.35,-.1,-.3],[.1,-.5,-.3],[1,-.5,-.3],[1.35,-.75,-.3]]);
    [[-1.46,-.7,0],[1.06,.9,0],[-1.05,.95,-.3]].forEach(p => {
      k.ring('metal',p[2]===-.3?.13:.18,.025,p as Vec,'x');
      k.box('metal',[.13,.09,.12],[p[0],p[1]+.19,p[2]],.02);
    });
    k.box('dark',[.3,.3,.3],[.3,.55,0],.04);
    k.cyl('dark',.09,.4,[.3,.8,0]);
  }),
  part('tampa-reservatorio', 'Tampa pressurizada do reservatório', 'arrefecimento', 'No bocal do reservatório de expansão.', 'Veda o reservatório e ajuda a regular a pressão do circuito de arrefecimento.', 'geral', k => {
    k.cyl('blue',.65,.3,[0,.2,0],'y',48);
    k.cyl('blue',.56,.1,[0,.39,0],'y',48);
    for(let i=0;i<18;i++) {
      const a=i*Math.PI/9;
      k.box('blue',[.095,.27,.075],[Math.cos(a)*.65,.21,Math.sin(a)*.65],.018).rotation.y=-a;
    }
    k.box('dark',[.57,.025,.19],[0,.46,0],.025);
    k.cyl('dark',.44,.27,[0,-.09,0]);
    k.ring('black',.43,.055,[0,-.17,0],'y');
    k.cyl('metal',.26,.1,[0,-.29,0]);
    for(let i=0;i<5;i++) k.ring('metal',.15,.02,[0,-.36-i*.065,0],'y');
    k.cyl('metal',.08,.38,[0,-.47,0]);
    k.cyl('gold',.23,.065,[0,-.67,0]);
    k.cyl('black',.19,.04,[0,-.72,0]);
    k.ring('dark',.4,.025,[0,-.02,0],'y');
  }),
  part('bateria-12v', 'Bateria de 12 V', 'eletrica', 'No compartimento do motor.', 'Armazena energia para a partida e para os consumidores elétricos.', 'geral', k => {
    k.box('dark',[1.85,1.3,1.2],[0,0,0],.08);
    k.box('black',[1.96,.16,1.28],[0,.7,0],.035);
    k.box('dark',[2.02,.12,1.34],[0,-.65,0],.02);
    [-1,1].forEach(s => {
      k.cyl('metal',.115,.15,[s*.64,.85,.25]);
      k.ring('metal',.14,.035,[s*.64,.87,.25],'y');
      k.box(s===1?'red':'black',[.36,.18,.35],[s*.64,.91,.25],.035);
    });
    k.pipe('black',.065,[[-.45,.8,-.18],[-.45,1.06,-.18],[.45,1.06,-.18],[.45,.8,-.18]]);
    for(let i=0;i<6;i++) k.cyl('dark',.065,.03,[-.7+i*.28,.8,-.35]);
    k.box('white',[1.12,.62,.02],[0,.05,.61],.015);
    k.box('teal',[.86,.08,.025],[0,.2,.63]);
    for(let i=0;i<4;i++) k.box('dark',[.55-i*.07,.035,.027],[-.12,-.02-i*.09,.63]);
  }),
  part('alternador', 'Alternador', 'eletrica', 'Na lateral do motor, movido pela correia de acessórios.', 'Gera energia elétrica e recarrega a bateria com o motor em funcionamento.', 'geral', k => {
    k.cyl('light',.6,1.03,[0,0,0],'z',32);
    [-.46,.46].forEach(z => {k.cyl('metal',.64,.13,[0,0,z],'z'); k.ring('dark',.43,.035,[0,0,z+.08],'z');});
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      k.box('dark',[.13,.33,.13],[Math.cos(a)*.47,Math.sin(a)*.47,.55],.02).rotation.z=a;
      k.box('light',[.055,.1,.7],[Math.cos(a)*.6,Math.sin(a)*.6,0],.01).rotation.z=a;
    }
    k.cyl('dark',.28,.35,[0,0,.83],'z');
    for(let i=0;i<4;i++) k.ring('metal',.28,.015,[0,0,.7+i*.07],'z');
    k.bolt([0,0,1.04],'z',.09);
    [[-.64,-.4],[.64,-.4],[0,.72]].forEach(([x,y])=>{k.cyl('light',.19,.28,[x,y,-.05],'z'); k.cyl('dark',.085,.3,[x,y,-.04],'z');});
    socket(k,[.35,-.5,-.48]);
  }),
  part('motor-partida', 'Motor de partida', 'eletrica', 'Na união entre motor e câmbio.', 'Gira o motor durante a partida.', 'geral', k => {
    k.cyl('dark',.43,1.3,[0,0,0],'x');
    k.cyl('light',.47,.28,[-.75,0,0],'x');
    k.cyl('light',.36,.5,[.84,0,0],'x',32,.16);
    k.cyl('metal',.12,.5,[1.1,0,0],'x');
    k.cyl('metal',.2,.22,[1.23,0,0],'x',12);
    k.cyl('metal',.24,.8,[-.08,.58,0],'x');
    k.cyl('dark',.26,.14,[-.55,.58,0],'x');
    [-.12,.12].forEach(z=>{k.cyl('gold',.06,.18,[-.65,.58,z],'x'); k.bolt([-.78,.58,z],'x',.07);});
    k.pipe('black',.065,[[-.62,.44,.12],[-.85,.3,.15],[-.8,.08,.2]]);
    [-1,1].forEach(s=>{k.box('light',[.22,.3,.25],[.62,s*.44,0],.04);k.cyl('dark',.075,.27,[.62,s*.47,0],'z');});
    studs(k,[[-.91,.26,.24],[-.91,-.26,-.24]],'x');
  }),
  part('caixa-fusiveis', 'Caixa de fusíveis e relés', 'eletrica', 'No compartimento do motor ou sob o painel, conforme o conjunto.', 'Agrupa proteções e comandos de circuitos elétricos.', 'geral', k => {
    k.box('dark',[1.9,.52,1.4],[0,-.2,0],.06);
    k.box('black',[1.75,.08,1.25],[0,.08,0],.02);
    for(let row=0;row<3;row++) for(let col=0;col<6;col++) {
      const x=-.72+col*.23,z=-.47+row*.25;
      k.box(['red','blue','gold'][col%3] as Color,[.14,.2,.1],[x,.21,z],.02);
      k.box('light',[.05,.018,.04],[x,.32,z]);
    }
    [-.52,0,.52].forEach(x=>{k.box('dark',[.38,.4,.4],[x,.32,.44],.025);k.box('metal',[.17,.018,.17],[x,.53,.44],.01);});
    [-1,1].forEach(s=>{k.box('black',[.16,.25,.4],[s*1.01,-.04,0],.025);socket(k,[s*.62,-.42,.76],.45,.22,.2);});
    k.box('dark',[1.92,.12,1.42],[0,.9,-.28],.05).rotation.x=-.22;
  }),
  part('modulo-motor-ecu', 'Módulo de controle do motor', 'eletrica', 'No compartimento do motor, protegido em suporte próprio.', 'Processa sinais dos sensores e comanda funções do motor.', 'geral', k => {
    k.box('light',[1.9,.28,1.4],[0,0,0],.06);
    k.box('metal',[1.75,.08,1.25],[0,.18,0],.025);
    for(let i=0;i<13;i++) k.box('light',[.045,.12,1.14],[-.78+i*.13,.26,0],.008);
    [-.48,.48].forEach(x=>{k.box('dark',[.75,.38,.46],[x,.03,.87],.04);k.box('black',[.6,.23,.05],[x,.03,1.12],.02);for(let i=0;i<6;i++)k.box('gold',[.018,.1,.025],[x-.23+i*.09,.03,1.15]);});
    [-1,1].forEach(x=>[-1,1].forEach(z=>{k.box('metal',[.25,.1,.22],[x*.98,-.06,z*.61],.025);k.bolt([x*.98,.02,z*.61]);}));
  }),
  part('tomada-obd', 'Tomada de diagnóstico OBD', 'eletrica', 'Na região inferior do painel, próxima ao motorista.', 'Disponibiliza a conexão física para leitura de dados de diagnóstico.', 'geral', k => {
    outline(k,'dark',[[-.86,.38],[.86,.38],[.66,-.38],[-.66,-.38]],.42,-.21);
    outline(k,'black',[[-.7,.24],[.7,.24],[.57,-.24],[-.57,-.24]],.025,.23);
    for(let row=0;row<2;row++) for(let i=0;i<8;i++) k.box('gold',[.055,.09,.03],[-.52+i*.15,row===0?.12:-.12,.28],.01);
    [-1,1].forEach(s=>{k.box('dark',[.22,.23,.21],[s*.93,0,0],.02);k.cyl('black',.055,.24,[s*.94,0,.1],'z');});
    for(let i=0;i<5;i++)k.pipe(i%2?'red':'black',.027,[[-.4+i*.2,0,-.22],[-.4+i*.2,-.04,-.65],[-.25+i*.14,-.35,-.9]]);
  }),
  part('bobina-ignicao', 'Bobina de ignição', 'eletrica', 'Na parte superior do motor, ligada à vela.', 'Eleva a tensão elétrica para produzir a centelha da ignição.', 'geral', k => {
    k.box('dark',[.62,.47,.53],[0,.72,0],.065);
    k.cyl('dark',.2,.53,[0,.25,0]);
    k.cyl('black',.16,1.1,[0,-.48,0]);
    k.ring('black',.2,.045,[0,-.05,0],'y');
    k.cyl('black',.2,.2,[0,-1.1,0]);
    socket(k,[.34,.74,.04],.4,.23,.4);
    k.box('dark',[.3,.13,.35],[-.4,.58,0],.03);
    k.cyl('metal',.075,.15,[-.43,.59,0]);
    for(let i=0;i<4;i++) k.ring('dark',.16,.017,[0,-.8+i*.18,0],'y');
  }),
  part('vela-ignicao', 'Vela de ignição', 'eletrica', 'Rosqueada no cabeçote do motor.', 'Produz a centelha que inicia a combustão da mistura.', 'geral', k => {
    k.cyl('white',.14,.83,[0,.43,0]);
    for(let i=0;i<5;i++)k.ring('white',.15,.027,[0,.2+i*.13,0],'y');
    k.cyl('metal',.075,.25,[0,1,0]);
    k.cyl('metal',.105,.12,[0,1.12,0]);
    k.cyl('metal',.24,.22,[0,-.13,0],'y',6);
    k.cyl('metal',.17,.65,[0,-.55,0]);
    for(let i=0;i<10;i++)k.ring('metal',.17,.013,[0,-.3-i*.055,0],'y');
    k.ring('gold',.2,.025,[0,-.26,0],'y');
    k.cyl('white',.075,.13,[0,-.92,0]);
    k.cyl('metal',.025,.15,[0,-1.02,0]);
    k.pipe('metal',.035,[[.14,-.85,0],[.14,-1.1,0],[.04,-1.1,0]]);
  }),
  part('correia-acessorios', 'Correia de acessórios', 'eletrica', 'Na lateral do motor, conectando as polias dos acessórios.', 'Transmite rotação do motor a acessórios como o alternador.', 'geral', k => {
    const path: Vec[]=[[-.85,-.55,0],[-1.1,-.1,0],[-1,.55,0],[-.55,.96,0],[.15,.95,0],[.75,.55,0],[1.1,-.15,0],[.8,-.7,0],[0,-.9,0],[-.85,-.55,0]];
    for(let j=0;j<6;j++) k.pipe('black',.025,path.map(p=>[p[0],p[1],-.16+j*.064] as Vec));
    k.pipe('dark',.035,path.map(p=>[p[0],p[1],-.22] as Vec));
    k.pipe('dark',.035,path.map(p=>[p[0],p[1],.22] as Vec));
    for(let i=0;i<6;i++)k.box('dark',[.13,.03,.4],[-.43+i*.17,-.84+i*.013,0],.01);
  }),
  part('chicote-eletrico', 'Chicote elétrico do motor', 'eletrica', 'Distribuído ao redor do motor e dos seus periféricos.', 'Conduz alimentação elétrica e sinais entre módulos, sensores e atuadores.', 'geral', k => {
    const trunk: Vec[]=[[-1.6,-.3,0],[-.8,0,0],[0,.1,0],[.75,.05,0],[1.55,.36,0]];
    k.pipe('black',.105,trunk);
    for(let i=0;i<4;i++) {
      const x=-1.05+i*.66;
      k.pipe('black',.065,[[x,0,0],[x,.4,.08],[x+.17,.73,.08]]);
      socket(k,[x+.17,.85,.08],.36,.25,.35);
      k.ring('dark',.11,.025,[x,0,0],'x');
    }
    k.pipe('black',.08,[[-.45,0,0],[-.4,-.45,.1],[.1,-.7,.1]]);
    socket(k,[.2,-.73,.1],.47,.3,.38);
    k.box('white',[.27,.11,.22],[.35,.08,0],.01);
  }),
  part('sonda-lambda', 'Sonda lambda', 'sensores', 'Rosqueada no sistema de escapamento.', 'Mede o oxigênio dos gases para apoiar o controle da mistura e das emissões.', 'geral', k => {
    k.cyl('metal',.19,.25,[0,0,0],'y',6);
    k.cyl('metal',.13,.45,[0,-.35,0]);
    for(let i=0;i<6;i++)k.ring('metal',.13,.012,[0,-.13-i*.04,0],'y');
    k.cyl('metal',.105,.35,[0,-.72,0]);
    for(let i=0;i<4;i++) for(let s=-1;s<=1;s+=2) k.box('black',[.04,.09,.015],[s*.065,-.62-i*.065,.087],.008);
    k.cyl('light',.13,.55,[0,.42,0]);
    k.cyl('black',.08,.16,[0,.77,0]);
    k.pipe('black',.045,[[0,.83,0],[.08,1.12,0],[.55,1.25,0],[.85,.98,0]]);
    socket(k,[.96,.9,0],.34,.32,.4);
  }),
  part('sensor-map', 'Sensor de pressão do coletor (MAP)', 'sensores', 'No coletor de admissão ou na tubulação de ar.', 'Informa a pressão do ar de admissão ao controle do motor.', 'geral', k => {
    k.box('dark',[.85,.35,.4],[0,.22,0],.06);
    k.cyl('dark',.12,.5,[-.16,-.19,0]);
    k.ring('teal',.13,.025,[-.16,-.34,0],'y');
    k.cyl('dark',.16,.13,[-.16,-.48,0]);
    k.box('dark',[.27,.15,.35],[.49,.12,0],.02);
    k.cyl('metal',.075,.17,[.5,.13,0]);
    socket(k,[-.03,.46,.02],.55,.25,.4);
    k.box('metal',[.2,.025,.16],[-.14,.41,-.05],.01);
  }),
  part('sensor-rotacao', 'Sensor de rotação do virabrequim', 'sensores', 'No bloco do motor, próximo à referência de rotação.', 'Informa a posição e a velocidade de rotação do virabrequim.', 'geral', k => {
    k.cyl('dark',.13,.62,[0,-.17,0]);
    k.cyl('metal',.105,.12,[0,-.54,0]);
    k.ring('teal',.135,.022,[0,.02,0],'y');
    k.box('dark',[.46,.2,.29],[.12,.18,0],.04);
    k.cyl('metal',.07,.22,[.3,.18,0]);
    k.pipe('black',.047,[[0,.28,0],[-.15,.55,0],[-.18,.94,0],[.12,1.1,0],[.52,1,0]]);
    socket(k,[.64,.94,0],.36,.26,.4);
  }),
  part('sensor-fase', 'Sensor de fase do comando', 'sensores', 'No cabeçote, próximo ao comando de válvulas.', 'Identifica a fase do comando para sincronizar o controle do motor.', 'geral', k => {
    k.cyl('dark',.18,.43,[0,-.2,0]);
    k.cyl('black',.17,.06,[0,-.44,0]);
    k.ring('teal',.19,.025,[0,-.02,0],'y');
    k.box('dark',[.66,.21,.43],[.1,.11,0],.045);
    k.cyl('metal',.075,.23,[.34,.11,0]);
    k.box('dark',[.32,.38,.33],[-.13,.34,0],.035);
    socket(k,[-.13,.55,.02],.39,.25,.4);
  }),
  part('sensor-temperatura-liquido', 'Sensor de temperatura do líquido', 'sensores', 'Na carcaça do circuito de arrefecimento do motor.', 'Mede a temperatura do líquido de arrefecimento.', 'geral', k => {
    plugSensor(k,.22,.45);
    k.cyl('gold',.13,.2,[0,-.67,0]);
    k.ring('black',.17,.035,[0,-.24,0],'y');
    k.box('blue',[.37,.22,.3],[0,.36,-.02],.035);
    socket(k,[0,.49,.12],.38,.2,.29);
  }),
  part('sensor-abs-roda', 'Sensor de velocidade da roda (ABS)', 'sensores', 'Junto ao cubo de cada roda.', 'Mede a velocidade da roda para os sistemas de frenagem e estabilidade.', 'geral', k => {
    k.cyl('dark',.11,.4,[-.6,-.4,0]);
    k.box('dark',[.38,.12,.26],[-.51,-.18,0],.025);
    k.cyl('metal',.055,.13,[-.39,-.18,0]);
    k.pipe('black',.036,[[-.6,-.12,0],[-.82,.23,0],[-.5,.65,0],[.05,.74,0],[.58,.49,0],[.74,.08,0]]);
    socket(k,[.78,-.08,0],.3,.28,.33);
    [[-.65,.43,0],[.25,.66,0]].forEach(p=>{k.box('dark',[.15,.18,.15],p as Vec,.025);k.box('metal',[.18,.025,.24],[p[0],p[1]+.12,p[2]],.01);});
  }),
  part('sensor-detonacao', 'Sensor de detonação', 'sensores', 'Fixado ao bloco do motor.', 'Detecta vibrações características de detonação na combustão.', 'geral', k => {
    k.cyl('dark',.4,.25,[0,0,0],'z');
    k.ring('metal',.23,.07,[0,0,.15],'z');
    k.cyl('black',.145,.3,[0,0,.05],'z');
    k.ring('metal',.35,.025,[0,0,-.15],'z');
    k.box('dark',[.45,.28,.25],[.42,.12,0],.045);
    socket(k,[.66,.14,.03],.39,.27,.32);
    k.box('metal',[.2,.025,.1],[-.08,.25,.15],.01);
  }),
  part('interruptor-pressao-oleo', 'Interruptor de pressão do óleo', 'sensores', 'No circuito de lubrificação do motor.', 'Fornece indicação elétrica associada à pressão do óleo.', 'geral', k => {
    k.cyl('gold',.19,.35,[0,-.38,0]);
    for(let i=0;i<7;i++)k.ring('gold',.19,.013,[0,-.25-i*.043,0],'y');
    k.cyl('metal',.28,.25,[0,-.05,0],'y',6);
    k.cyl('dark',.21,.45,[0,.3,0]);
    k.ring('metal',.22,.025,[0,.12,0],'y');
    socket(k,[0,.62,.02],.3,.28,.3);
    k.cyl('black',.035,.02,[0,-.57,0]);
  }),
  part('sensor-estacionamento', 'Sensor de estacionamento', 'sensores', 'Encaixado no para-choque, quando equipado.', 'Detecta a proximidade de obstáculos em manobras.', 'opcional', k => {
    k.cyl('dark',.31,.11,[0,0,.29],'z');
    k.cyl('metal',.25,.025,[0,0,.36],'z');
    k.ring('black',.27,.018,[0,0,.37],'z');
    k.cyl('dark',.23,.52,[0,0,-.04],'z');
    [-1,1].forEach(s=>k.box('dark',[.14,.12,.33],[s*.28,0,.06],.02));
    socket(k,[0,-.24,-.33],.31,.26,.3);
    k.box('dark',[.38,.12,.2],[0,-.2,-.17],.025);
  }),
  part('compressor-ar-condicionado', 'Compressor do ar-condicionado', 'climatizacao', 'Na lateral inferior do motor.', 'Comprime e faz circular o fluido refrigerante do ar-condicionado.', 'geral', k => {
    k.cyl('light',.5,1.35,[0,0,0],'z');
    k.cyl('metal',.53,.18,[0,0,-.67],'z');
    k.cyl('dark',.55,.29,[0,0,.85],'z');
    for(let i=0;i<5;i++)k.ring('metal',.55,.018,[0,0,.73+i*.055],'z');
    k.cyl('metal',.38,.075,[0,0,1.04],'z');
    k.cyl('dark',.18,.09,[0,0,1.1],'z');
    for(let i=0;i<6;i++) {const a=i*Math.PI/3;k.box('light',[.1,.16,.99],[Math.cos(a)*.48,Math.sin(a)*.48,-.05],.015).rotation.z=a;}
    k.box('light',[.67,.25,.46],[0,.55,-.3],.04);
    [-.2,.2].forEach(x=>{k.cyl('dark',x<0?.13:.18,.05,[x,.7,-.3]);k.ring('metal',x<0?.14:.19,.025,[x,.73,-.3],'y');});
    [-1,1].forEach(s=>{k.box('light',[.24,.26,.28],[s*.55,-.3,-.3],.025);k.bolt([s*.55,-.3,-.1],'z');});
    socket(k,[.45,.07,-.58],.28,.24,.28);
  }),
  part('condensador-ar', 'Condensador do ar-condicionado', 'climatizacao', 'Na frente do radiador do motor.', 'Dissipa para o ambiente o calor retirado da cabine.', 'geral', k => {
    core(k,3.6,1.9,.14,'light');
    [-1,1].forEach(s=>{k.cyl('metal',.095,2.03,[s*1.84,0,0]);k.box('metal',[.25,.17,.14],[s*1.69,.99,0],.02);});
    k.cyl('light',.16,1.65,[2.1,-.1,0]);
    k.pipe('metal',.065,[[1.84,.7,0],[2.1,.7,0],[2.1,.96,0]]);
    k.pipe('metal',.075,[[1.84,-.7,0],[2.1,-.7,0],[2.37,-.48,0],[2.37,-.23,0]]);
    k.box('light',[.28,.22,.2],[2.37,-.15,0],.025);
    k.bolt([2.37,.02,0]);
  }),
  part('evaporador-ar', 'Evaporador do ar-condicionado', 'climatizacao', 'Dentro da caixa de climatização, atrás do painel.', 'Absorve calor do ar que atravessa o sistema de climatização.', 'geral', k => {
    core(k,1.9,1.65,.65,'light');
    k.box('metal',[2.01,.12,.73],[0,.86,0],.025);
    k.box('metal',[2.01,.12,.73],[0,-.86,0],.025);
    k.pipe('metal',.11,[[.55,.86,0],[.55,1.18,0],[.87,1.46,0],[1.1,1.46,0]]);
    k.pipe('metal',.075,[[-.3,.86,0],[-.3,1.23,0],[.45,1.65,0],[1.1,1.65,0]]);
    k.box('light',[.3,.48,.35],[1.16,1.54,0],.04);
    k.cyl('dark',.09,.04,[1.18,1.67,.2],'z');
    k.cyl('dark',.12,.04,[1.18,1.45,.2],'z');
    k.box('black',[2.11,.12,.85],[0,-.98,0],.025);
  }),
  part('filtro-cabine', 'Filtro de cabine', 'climatizacao', 'No percurso de admissão de ar da caixa de climatização.', 'Retém partículas do ar que entra no habitáculo.', 'geral', k => {
    k.box('dark',[2.1,.24,1.6],[0,0,0],.025);
    k.box('white',[1.94,.23,1.44],[0,.04,0],.01);
    for(let i=0;i<25;i++) {
      const x=-.91+i*.076;
      k.box(i%2?'white':'light',[.027,.2,1.38],[x,.18,0]);
    }
    [-1,1].forEach(s=>{k.box('dark',[2.08,.13,.075],[0,.2,s*.77],.01);k.box('dark',[.075,.13,1.6],[s*1.01,.2,0],.01);});
    k.box('teal',[.1,.028,.55],[.96,.28,.1],.008);
    k.box('dark',[.32,.12,.23],[0,0,.88],.025);
  }),
  part('ventilador-cabine', 'Ventilador da cabine', 'climatizacao', 'Dentro da caixa de ar, sob o painel.', 'Movimenta o ar pelos dutos e difusores da cabine.', 'geral', k => {
    k.cyl('dark',.9,.12,[0,-.48,0]);
    k.cyl('dark',.75,.09,[0,.48,0]);
    k.cyl('dark',.35,.9,[0,0,0]);
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16;
      k.box('light',[.035,.83,.19],[Math.cos(a)*.69,0,Math.sin(a)*.69],.008).rotation.y=-a-.45;
    }
    k.cyl('metal',.1,.13,[0,.59,0]);
    k.cyl('dark',.4,.4,[0,-.74,0]);
    [-1,1].forEach(s=>{k.box('dark',[.27,.12,.35],[s*.91,-.48,0],.03);k.bolt([s*.96,-.39,0]);});
    socket(k,[.45,-.73,.17],.37,.25,.33);
  }),
  part('radiador-ar-quente', 'Radiador do ar quente', 'climatizacao', 'Na caixa de climatização, atrás do painel.', 'Transfere calor do líquido de arrefecimento para o ar da cabine.', 'geral', k => {
    core(k,1.75,1.1,.52,'light');
    [-1,1].forEach(s=>k.box('dark',[1.84,.13,.6],[0,s*.6,0],.025));
    k.pipe('light',.12,[[.66,.6,0],[.66,.95,0],[.9,1.22,0],[1.33,1.22,0]]);
    k.pipe('light',.12,[[-.55,.6,0],[-.55,1.1,0],[.15,1.52,0],[1.33,1.52,0]]);
    [1.22,1.52].forEach(y=>k.ring('black',.13,.025,[1.21,y,0],'x'));
    k.box('black',[.12,.58,.39],[.98,1.37,0],.035);
  }),
  part('farol-dianteiro', 'Farol dianteiro', 'iluminacao', 'Na extremidade dianteira da carroceria.', 'Ilumina a via e reúne funções de sinalização dianteira.', 'geral', k => {
    const border: [number,number][]=[[-1.4,.18],[-1.16,.58],[.8,.52],[1.42,.1],[1.12,-.5],[-.85,-.44]];
    outline(k,'dark',border,.47,-.3);
    outline(k,'metal',border.map(([x,y])=>[x*.92,y*.83] as [number,number]),.07,.19);
    [-.57,.46].forEach((x,i)=>{
      k.cyl('dark',i===0?.37:.3,.075,[x,.02,.29],'z');
      k.cyl('light',i===0?.31:.25,.08,[x,.02,.34],'z');
      k.ball('glass',i===0?.23:.19,[x,.02,.38]).scale.z=.45;
      k.ring('light',i===0?.34:.27,.025,[x,.02,.4],'z');
    });
    k.pipe('white',.045,[[-1.04,-.23,.42],[-.76,-.33,.42],[.7,-.35,.42],[1,-.19,.42]]);
    k.box('gold',[.15,.37,.12],[1.03,.05,.35],.035).rotation.z=-.35;
    outline(k,'glass',border.map(([x,y])=>[x*.98,y*.97] as [number,number]),.035,.47);
    [-1,1].forEach(s=>k.box('dark',[.23,.2,.3],[s*1.1,.6,-.12],.025));
    socket(k,[0,-.12,-.4],.5,.3,.32);
  }),
  part('lanterna-traseira', 'Lanterna traseira', 'iluminacao', 'Nas extremidades traseiras da carroceria.', 'Reúne luzes traseiras de posição, frenagem e sinalização.', 'geral', k => {
    const border: [number,number][]=[[-1.13,.55],[.92,.55],[1.23,.19],[.94,-.58],[-.9,-.48],[-1.2,-.13]];
    outline(k,'dark',border,.37,-.25);
    outline(k,'red',border.map(([x,y])=>[x*.95,y*.91] as [number,number]),.12,.13);
    outline(k,'dark',[[-.85,.3],[.68,.3],[.91,.1],[.72,-.31],[-.74,-.29]],.025,.27);
    k.pipe('red',.07,[[-.91,.35,.33],[.69,.35,.33],[.96,.15,.33],[.77,-.37,.33],[-.79,-.34,.33]]);
    k.box('white',[1.3,.15,.08],[-.06,-.06,.32],.035);
    for(let i=0;i<13;i++)k.box('light',[.022,.12,.018],[-.65+i*.1,-.06,.37]);
    k.box('gold',[.13,.4,.07],[.88,.02,.32],.03).rotation.z=-.3;
    outline(k,'glass',border.map(([x,y])=>[x*.98,y*.97] as [number,number]),.025,.43);
    [-.7,.7].forEach(x=>{k.cyl('metal',.045,.34,[x,0,-.4],'z');k.cyl('dark',.16,.12,[x,0,-.3],'z');});
  }),
  part('luz-freio-elevada', 'Luz de freio elevada', 'iluminacao', 'Na região superior da traseira.', 'Reforça a indicação visual de frenagem.', 'geral', k => {
    outline(k,'dark',[[-1.5,-.13],[-1.35,.16],[1.35,.16],[1.5,-.13]],.26,-.13);
    outline(k,'red',[[-1.32,-.08],[-1.22,.1],[1.22,.1],[1.32,-.08]],.055,.15);
    for(let i=0;i<16;i++) {
      const x=-1.16+i*.155;
      k.box('light',[.105,.105,.025],[x,.01,.22],.02);
      k.box('red',[.08,.075,.035],[x,.01,.245],.015);
    }
    [-1,1].forEach(s=>{k.box('dark',[.18,.14,.23],[s*1.2,-.2,0],.025);k.cyl('metal',.04,.12,[s*1.2,-.2,-.17],'z');});
    socket(k,[0,-.05,-.22],.33,.2,.25);
  }),
  part('farol-neblina', 'Farol de neblina', 'iluminacao', 'Na região inferior dianteira, quando equipado.', 'Acrescenta iluminação baixa e ampla próxima à frente do veículo.', 'opcional', k => {
    k.cyl('dark',.57,.5,[0,0,-.16],'z');
    k.ring('dark',.57,.075,[0,0,.17],'z');
    k.cyl('metal',.47,.08,[0,0,.15],'z');
    k.cyl('dark',.31,.08,[0,0,.22],'z');
    k.ball('glass',.33,[0,0,.25]).scale.z=.5;
    k.ring('light',.45,.025,[0,0,.25],'z');
    k.cyl('glass',.51,.04,[0,0,.41],'z');
    for(let i=0;i<6;i++)k.box('metal',[.64,.018,.1],[0,-.23+i*.092,.23]);
    [-1,1].forEach(s=>{k.box('dark',[.28,.24,.19],[s*.64,0,-.04],.04);k.cyl('metal',.055,.22,[s*.68,0,.08],'z');});
    socket(k,[0,-.15,-.52],.35,.28,.28);
  }),
];
