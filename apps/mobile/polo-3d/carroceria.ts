import { ExtrudeGeometry, Mesh, Shape } from 'three'
import { part, type Kit, type Color, type Point } from './kit'

// Flat patterns in the local XY plane, with a small rolled edge on both faces.
function panel(k: Kit, color: Color, outline: [number, number][], depth: number, at: Point = [0,0,0]) {
  const s = new Shape()
  outline.forEach(([x,y], i) => i ? s.lineTo(x,y) : s.moveTo(x,y))
  s.closePath()
  const geometry = new ExtrudeGeometry(s, { depth, bevelSize: .022, bevelThickness: .018, bevelSegments: 3 })
  const mesh = new Mesh(geometry, k.mat(color))
  mesh.position.fromArray(at)
  k.root.add(mesh)
  return mesh
}

function blade(k: Kit, x: number, y: number, z: number) {
  k.pipe('black', .035, [[x-1.38,y-.12,z],[x-.8,y-.03,z],[x,y,z],[x+.8,y-.03,z],[x+1.38,y-.12,z]])
  k.pipe('dark', .047, [[x-1.35,y-.05,z],[x-.7,y+.07,z],[x,y+.11,z],[x+.7,y+.07,z],[x+1.35,y-.05,z]])
  k.box('black', [.4,.17,.19], [x,y+.15,z], .045)
  k.box('teal', [.19,.084,.2], [x,y+.2,z], .025)
}

const paint = 0x527d8b
export const carroceria = [
  part('capo','Capô','carroceria','Acima do motor','Protege o compartimento do motor e dá acesso aos componentes.','geral', k => {
    const outline: [number,number][] = [[-1.7,1.2],[0,1.29],[1.7,1.2],[1.67,.35],[1.41,-.86],[1.14,-1.04],[0,-1.17],[-1.14,-1.04],[-1.41,-.86],[-1.67,.35]]
    panel(k,paint,outline,.064).rotation.x = -1.04
    for (const s of [-1,1]) {
      k.pipe(paint,.046,[[1.42*s,.67,-.83],[1.24*s,.39,-.36],[.94*s,-.25,.73]])
      k.box('dark',[.28,.11,.2],[s*1.33,.55,-.98],.04)
    }
    k.ring('metal',.084,.023,[0,-.61,.9])
  }),
  part('para-choque-dianteiro','Para-choque dianteiro','carroceria','Frente do carro, abaixo dos faróis','Reveste a estrutura dianteira e delimita as entradas de ar.','geral', k => {
    k.box(paint,[4,.88,.36],[0,0,0],.16)
    k.box('black',[2.33,.57,.14],[0,-.05,.18],.066)
    for (let i = 0; i < 5; i++) k.box('dark',[2.23,.03,.06],[0,-.24+i*.093,.263])
    for (const s of [-1,1]) {
      k.box(paint,[.35,.82,.95],[1.88*s,0,-.42],.14).rotation.y = -.2*s
      k.box('dark',[.51,.37,.14],[1.55*s,-.03,.16],.065)
      k.box('teal',[.41,.045,.056],[1.55*s,-.16,.235])
    }
    k.box('black',[3.65,.085,.29],[0,-.43,.08],.035)
  }),
  part('grade-frontal','Grade dianteira','carroceria','Entre os faróis','Orienta a passagem de ar e protege a parte frontal do conjunto de arrefecimento.','geral', k => {
    k.box('black',[3.8,.74,.19],[0,0,0],.09)
    for (let i=0;i<6;i++) k.box('dark',[3.61,.048,.13],[0,i*.11-.275,.11],.02)
    for (let i=-7;i<=7;i++) k.box('dark',[.032,.63,.05],[i*.24,0,.12])
    k.box('light',[3.63,.052,.034],[0,.15,.192])
    k.cyl('black',.36,.12,[0,0,.22],'z')
    k.ring('metal',.33,.024,[0,0,.284])
  }),
  part('para-lama','Para-lama dianteiro','carroceria','Acima da roda dianteira','Forma o arco da roda e protege a lateral de resíduos lançados pelo pneu.','geral', k => {
    const arc = Array.from({length:25},(_,i):[number,number]=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)*1.1-.61])
    panel(k,paint,[[-1.55,-.61],[-1.55,.35],[-.82,.7],[1.08,1.06],[1.42,.86],[1.33,-.61],...arc],.09)
    k.pipe('metal',.031,arc.map(([x,y])=>[x,y,.12]))
    k.pipe(paint,.038,[[-1.41,.31,.1],[-.71,.56,.1],[1.33,.78,.1]])
  }),
  part('porta-dianteira','Porta dianteira','carroceria','Lateral dianteira da cabine','Permite acesso à cabine e abriga o vidro, a fechadura e o revestimento.','geral', k => {
    panel(k,paint,[[-1.23,-.95],[1.22,-.95],[1.31,.28],[-1.28,.18]],.14)
    panel(k,'glass',[[-1.21,.17],[1.25,.26],[1.25,1.23],[-.35,1.13]],.045)
    for (const [a,b] of [[[1.28,.21],[1.28,1.25]],[[1.28,1.25],[-.35,1.16]],[[-.35,1.16],[-1.26,.16]]]) {
      k.pipe('dark',.055,[[a[0],a[1],.06],[b[0],b[1],.06]])
    }
    k.box('dark',[2.62,.07,.1],[0,.226,.15]).rotation.z=.035
    k.box('light',[.42,.094,.11],[.88,.006,.184],.04)
    k.box('dark',[2.31,.069,.07],[0,-.77,.156],.03)
  }),
  part('retrovisor-externo','Retrovisor externo','carroceria','Na frente da porta, ao lado da janela','Amplia a visão das laterais e da traseira.','geral', k => {
    panel(k,'black',[[-1.6,-.7],[-1.53,.62],[-1,-.56]],.21)
    k.box('dark',[.8,.22,.32],[-.97,-.46,.06],.1).rotation.z=.28
    k.box(paint,[2.12,1.16,.72],[.26,.08,-.11],.32)
    k.box('black',[2.05,1.09,.17],[.26,.09,.2],.084)
    k.box(0x94bbc6,[1.89,.96,.07],[.26,.09,.298],.03)
    k.box('white',[.19,.79,.012],[.7,.09,.337]).rotation.z=-.47
  }),
  part('para-brisa','Para-brisa','carroceria','Entre o painel e o teto','Protege os ocupantes e permite enxergar a via.','geral', k => {
    const corners: [number,number][] = [[-1.88,-1.1],[1.88,-1.1],[1.46,1.07],[-1.46,1.07]]
    panel(k,'glass',corners,.046).rotation.x=-.45
    for (let i=0;i<4;i++) {
      const points=[corners[i],corners[(i+1)%4]].map(([x,y]):Point=>[x,y*Math.cos(.45),-y*Math.sin(.45)])
      k.pipe('dark',.058,points)
    }
    k.box('dark',[.21,.25,.11],[0,.8,-.33],.03).rotation.x=-.45
  }),
  part('palheta','Palheta do limpador','carroceria','Em contato com o para-brisa ou o vidro traseiro','Remove água e resíduos da superfície do vidro.','geral', k => blade(k,0,0,0)),
  part('motor-limpador','Motor do limpador','carroceria','Na base do para-brisa, sob a cobertura','Converte o movimento elétrico em vaivém dos braços do limpador.','geral', k => {
    k.cyl('metal',.46,1.45,[-.84,0,0],'x')
    k.cyl('dark',.47,.17,[-1.51,0,0],'x')
    k.cyl('light',.68,.51,[.44,0,0],'z')
    k.cyl('dark',.59,.07,[.44,0,.3],'z')
    k.cyl('metal',.14,.49,[.44,0,.49],'z')
    k.box('light',[1.19,.18,.09],[.98,0,.61],.04)
    k.bolt([1.46,0,.69],'z',.105)
    k.box('black',[.58,.32,.34],[-.5,.47,.04],.04)
  }),
  part('reservatorio-lavador','Reservatório do lavador','carroceria','Compartimento dianteiro, junto à carroceria','Armazena o líquido aplicado no vidro pelos esguichos.','geral', k => {
    k.box('white',[1.44,1.5,.82],[0,0,0],.22)
    k.box('white',[.8,.72,.8],[.82,-.39,0],.18)
    k.pipe('white',.2,[[-.38,.61,0],[-.34,1.12,0],[0,1.38,0],[0,1.66,0]])
    k.cyl('blue',.3,.12,[0,1.71,0])
    k.box('blue',[.22,.07,.2],[.25,1.74,0],.02)
    k.cyl('black',.14,.54,[.88,-.25,.41])
    k.pipe('dark',.046,[[.88,-.5,.46],[1.29,-.41,.51],[1.35,.5,.4]])
  }),
  part('tampa-porta-malas','Tampa do porta-malas','carroceria','Traseira do hatch','Dá acesso ao porta-malas e sustenta o vidro traseiro.','geral', k => {
    panel(k,paint,[[-1.58,.04],[1.58,.04],[1.34,-1.07],[-1.34,-1.07]],.17)
    panel(k,'glass',[[-1.57,0],[1.57,0],[1.3,1.1],[-1.3,1.1]],.07)
    for (const s of [-1,1]) k.box(paint,[.14,1.18,.17],[s*1.44,.55,.04],.04).rotation.z=.24*s
    k.box(paint,[2.77,.13,.31],[0,1.14,.12],.05)
    k.box('red',[.81,.065,.044],[0,1.13,.283],.02)
    k.box('dark',[1.35,.38,.06],[0,-.65,.18],.024)
    k.box('black',[1.03,.055,.08],[.49,.13,.148])
    k.cyl('metal',.13,.09,[0,-.2,.18],'z')
  }),
  part('banco-dianteiro','Banco dianteiro','cabine','Na primeira fileira','Sustenta o ocupante e permite ajustar a posição de condução ou de passageiro.','geral', k => {
    k.box('dark',[1.3,.35,1.45],[0,0,0],.16)
    k.box('dark',[1.28,1.79,.36],[0,.95,-.66],.17).rotation.x=-.16
    for (const s of [-1,1]) {
      k.box('black',[.26,.38,1.36],[s*.56,.1,0],.125)
      k.box('black',[.26,1.61,.4],[s*.54,1,-.51],.12).rotation.x=-.16
      k.box('metal',[.1,.13,1.25],[s*.47,-.24,0])
      k.cyl('light',.036,.37,[s*.23,1.95,-.8])
    }
    k.box('black',[.88,.49,.33],[0,2.25,-.84],.125)
    for (let i=0;i<5;i++) k.box(0x53656b,[.73,.15,.06],[0,.48+i*.243,-.38-i*.04],.03)
    k.cyl('dark',.156,.1,[.694,.16,-.48],'x')
  }),
  part('cinto','Cinto de segurança','cabine','Junto aos bancos e colunas','Retém o ocupante e limita seu deslocamento em desacelerações.','geral', k => {
    k.box('dark',[.82,.81,.52],[-.44,-.8,0],.08)
    k.cyl('metal',.32,.58,[-.44,-.8,0],'z')
    k.cyl('black',.236,.61,[-.44,-.8,0],'z')
    k.box('black',[.23,1.7,.07],[-.44,.37,0])
    k.box('metal',[.57,.28,.18],[-.44,1.22,0],.07)
    k.box('dark',[.23,1.78,.075],[.04,.45,.13]).rotation.z=.55
    k.box('metal',[.28,.48,.07],[.54,-.45,.12],.02)
    k.box('black',[.44,.55,.3],[.54,-.89,.12],.08)
    k.box('red',[.3,.15,.08],[.54,-.72,.278],.03)
  }),
  part('airbag-motorista','Módulo do airbag do motorista','cabine','Centro do volante','A bolsa inflável complementa a proteção do cinto nas colisões previstas pelo sistema.','geral', k => {
    k.cyl('metal',.92,.44,[0,0,-.22],'z')
    k.cyl('black',1.03,.36,[0,0,.04],'z')
    k.box('dark',[1.98,1.73,.48],[0,0,.28],.23)
    k.ring('metal',.39,.025,[0,.13,.53])
    k.box('black',[.68,.06,.015],[0,-.54,.53],.015)
    for(const s of [-1,1]) k.bolt([s*.91,0,-.33],'x',.098)
    k.box('gold',[.43,.21,.18],[0,-.32,-.47],.045)
  }),
  part('painel-instrumentos','Painel de instrumentos','cabine','Atrás do volante','Apresenta velocidade, rotação e avisos ao motorista. A disposição muda entre versões.','geral', k => {
    k.box('black',[3.37,1.52,.56],[0,0,0],.24)
    for (const x of [-.94,.94]) {
      k.ring('metal',.59,.045,[x,0,.32])
      k.cyl('dark',.54,.05,[x,0,.3],'z')
      for(let i=-10;i<=10;i++) {
        const a=i*.22
        k.box('light',[.025,.084,.027],[x+.455*Math.sin(a),.455*Math.cos(a),.352]).rotation.z=-a
      }
      k.box('red',[.042,.39,.031],[x-.15,.11,.38]).rotation.z=.93
      k.cyl('metal',.07,.085,[x,0,.364],'z')
    }
    for(let i=0;i<4;i++) k.box(i?'metal':'teal',[.42,.042,.02],[0,.17-.12*i,.29])
  }),
  part('pedal-acelerador','Pedal do acelerador','cabine','À direita, na área dos pés do motorista','Envia ao controle do motor a solicitação de aceleração.','geral', k => {
    k.box('dark',[.78,.82,.33],[0,.92,-.43],.09)
    k.cyl('metal',.19,.89,[0,.76,-.27],'x')
    k.pipe('black',.12,[[0,.78,-.25],[0,.24,-.16],[.18,-.21,.17],[.18,-.71,.33]])
    k.box('dark',[.56,1.15,.2],[.18,-.68,.39],.082).rotation.x=-.21
    for(let i=0;i<9;i++) k.box('black',[.46,.054,.055],[.18,-1.1+.105*i,.6-.022*i],.021)
    k.box('black',[.32,.21,.29],[0,1.38,-.43],.04)
  }),
  part('seletor-cambio','Alavanca de câmbio','cabine','Console entre os bancos dianteiros','Permite escolher as marchas. O desenho do seletor depende do câmbio.','geral', k => {
    k.box('metal',[1.67,.12,1.44],[0,-.67,0],.055)
    for(let i=0;i<6;i++) k.box('black',[1.55-i*.18,.14,1.31-i*.15],[0,-.575+i*.095,0],.065)
    k.cyl('metal',.118,.64,[0,.16,0])
    k.cyl('dark',.25,.18,[0,.39,0])
    k.ball('black',.41,[0,.72,0]).scale.y=1.13
    k.ring('light',.338,.024,[0,.97,0],'y')
    k.cyl('dark',.249,.058,[0,1.099,0])
  }),
  part('freio-estacionamento','Alavanca do freio de estacionamento','cabine','Entre os bancos dianteiros','Aciona o mecanismo que mantém o veículo imobilizado quando estacionado.','geral', k => {
    k.box('dark',[1.06,.4,.55],[-.82,-.3,0],.1)
    k.cyl('metal',.22,.65,[-.76,-.12,0],'z')
    k.box('dark',[1.13,.26,.31],[-.35,.03,0],.09).rotation.z=.36
    k.box('black',[1.43,.34,.39],[.65,.405,0],.13).rotation.z=.36
    k.cyl('light',.108,.28,[1.34,.67,0],'x').rotation.z=-Math.PI/2+.36
  }),
]
