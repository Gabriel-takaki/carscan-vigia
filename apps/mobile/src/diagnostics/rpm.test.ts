import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeBcm, oneReading, stationary, streamRpm } from './rpm'
import type { Capture, Progress } from './acquisition'
import type { Command } from './protocol'
import { elmChannel } from './bluetooth'

const conditions = { regime: 'other' as const, acOn: null }

function harness(onSample?: (progress: Progress, controller: AbortController) => void) {
  const controller = new AbortController()
  const capture: Capture = {
    vehicleId: 'test', signal: controller.signal,
    progress: update => onSample?.(update,controller), onConnection: () => {},
  }
  const commands: Command[] = []
  const query = async (cmd: Command) => {
    commands.push(cmd)
    switch (cmd) {
      case 'ATI': return 'ATI\rELM327 v2.1'
      case 'ATE0': return 'ATE0\rOK'
      case 'ATL0': case 'ATH0': case 'ATH1': case 'ATSP0': return 'OK'
      case '010D': return 'SEARCHING...\r41 0D 00 \r41 0D 00\r'
      case '010C': return '41 0C 0F 38\r41 0C 0F 38\r'
      case '0106': return '41 06 80'
      case '0107': return '41 07 75'
      case '0105': return '41 05 7C'
      case '0142': return '41 42 36 B0'
      default: throw Error('Consulta fora do escopo')
    }
  }
  return { capture, commands, query }
}

test('confere todas as respostas de velocidade, inclusive quando mais de uma central responde', () => {
  stationary('SEARCHING...\r41 0D 00\r41 0D 00')
  for (const invalid of ['NO DATA', '41 0D 00\r41 0D 03', '41 0D 01', '41 0D 00\r41 0D', '']) {
    assert.throws(() => stationary(invalid))
  }
})

test('parar e salvar mantém o ponto recebido e não inventa DTC, aceleração ou áudio', async () => {
  const { capture, commands, query } = harness((p,c) => {
    assert.equal(p.sample?.rpm,974)
    c.abort()
  })
  const run = await streamRpm(capture,conditions,query)
  assert.equal(run.status,'complete')
  assert.equal(run.dtcs,null)
  assert.equal(run.audio,undefined)
  assert.equal(run.samples.length,1)
  assert.equal(run.samples[0].speed_kmh,0)
  assert.equal(run.samples[0].acceleration,undefined)
  assert.deepEqual(commands,['ATI','ATE0','ATL0','ATH1','ATSP0','010D','010C','0142','0106'])
  assert.equal(run.samples[0].battery_v,14)
  assert.ok(run.samples[0].voltageAt)
})

test('velocidade não confirmada impede a primeira leitura de rpm', async () => {
  const {capture, commands, query} = harness()
  await assert.rejects(streamRpm(capture,conditions,c => c==='010D' ? Promise.resolve('NO DATA') : query(c)),/velocidade/)
  assert.ok(!commands.includes('010C'))
})

test('perda da conexão e movimento depois do primeiro ponto preservam a série como parcial', async () => {
  for (const msg of ['41 0D 02','NO DATA','Bluetooth']) {
    const { capture, query } = harness()
    let count=0
    const run=await streamRpm(capture,conditions,async c => {
      if(c==='010D' && ++count === 2) {
        if (msg==='Bluetooth') throw Error(msg)
        return msg
      }
      return query(c)
    })
    assert.equal(run.status,'interrupted')
    assert.equal(run.samples.length,1)
    assert.ok(run.notes)
  }
})

test('sem resposta válida de rotação, não cria registro vazio', async () => {
  const { capture, query }=harness()
  await assert.rejects(streamRpm(capture,conditions,c=>c==='010C'?Promise.resolve('NO DATA'):query(c)),/rotação/)
  await assert.rejects(streamRpm(capture,conditions,query,false,0),/Nenhuma amostra/)
})

test('mantém zero medido, rejeita respostas conflitantes e ausência de dados', () => {
  assert.equal(oneReading('0106','41 06 80\r41 06 80'),0)
  assert.equal(oneReading('0107','41 07 75\r41 07 80'),null)
  assert.equal(oneReading('0107','NO DATA'),null)
  assert.equal(oneReading('0105','41 06 80'),null)
})

test('Polo com duas respostas de RPM mantém 7E8 independentemente da ordem e aceita só sua mistura', async () => {
  const {capture,query}=harness((p,c)=>{ if(p.count===3)c.abort() })
  const frames = [
    '7E9 04 41 0C 0F 46 \r7E8 04 41 0C 0F 44',
    '7E8 04 41 0C 0F 5A\r7E9 04 41 0C 0F 54',
    '7E904410C0F60\r7E804410C0F6A',
  ]
  const run=await streamRpm(capture,conditions,async cmd=>{
    switch (cmd) {
      case '010D': return 'SEARCHING...\r7E9 03 41 0D 00 \r7E8 03 41 0D 00'
      case '010C': return frames.shift()!
      case '0106': return '7E8 03 41 06 80'
      case '0107': return '7E9 03 41 07 75'
      case '0105': return '7E9 03 41 05 80\r7E8 03 41 05 7F'
      default: return query(cmd)
    }
  })
  assert.deepEqual(run.samples.map(s=>s.rpm),[977,982.5,986.5])
  assert.ok(run.samples.every(s=>s.rpmSource==='7E8'))
  assert.equal(run.samples[0].stft_pct,0)
  assert.equal(run.samples[1].ltft_pct,undefined)
  assert.equal(run.samples[2].coolant_c,87)
  assert.throws(()=>stationary('7E9 03 41 0D 01\r7E8 03 41 0D 00'),/Movimento/)
})

test('reconfere velocidade nas retentativas e nunca substitui 7E8 por outra fonte', async () => {
  const {capture,query,commands}=harness()
  let count=0
  const run=await streamRpm(capture,conditions,async cmd=>{
    if(cmd!=='010C') return query(cmd)
    return ++count===1 ? '7E8 04 41 0C 0F 44' : '7E9 04 41 0C 0F 46'
  })
  assert.equal(run.status,'interrupted')
  assert.match(run.notes!,/7E8/)
  assert.equal(commands.filter(c=>c==='010D').length,4)
  assert.deepEqual(run.samples.map(s=>s.rpm),[977])
})

test('leitor sem cabeçalhos recupera falha transitória sem fabricar amostra', async () => {
  const {capture,query,commands}=harness((_,c)=>c.abort())
  let count=0
  const run=await streamRpm(capture,conditions,async cmd=>{
    if (cmd==='ATH1') return '?'
    if (cmd==='010C') return ++count===1 ? '41 0C 0F 4A\r41 0C 0F 42' : '41 0C 00 00'
    return query(cmd)
  })
  assert.ok(commands.includes('ATH0'))
  assert.deepEqual(run.samples.map(s=>s.rpm),[0])
})

test('intercala os PIDs de mistura e temperatura, sem copiar o último valor ou preencher lacunas', async () => {
  const { capture,query }=harness((p,c)=>{ if(p.count===4)c.abort() })
  let reads=0
  const run=await streamRpm(capture,conditions,cmd=>cmd==='0106'&&++reads===2?Promise.resolve('NO DATA'):query(cmd))
  const [a,b,c,d]=run.samples
  assert.equal(a.stft_pct,0)
  assert.equal(b.ltft_pct,-8.59375)
  assert.equal(c.coolant_c,84)
  assert.equal(d.fuelRead?.key,'stft_pct')
  assert.equal(d.stft_pct,undefined)
  assert.equal(d.ltft_pct,undefined)
  assert.ok(run.samples.every(s=>s.fuelRead && Date.parse(s.fuelRead.timestamp)>=Date.parse(s.timestamp)))
})

test('tensão vem apenas da fonte de RPM, sem preencher lacunas', () => {
  assert.equal(oneReading('0142','7E9 04 41 42 36 B0\r7E8 04 41 42 33 E4','7E8'),13.284)
  for (const raw of ['NO DATA','7E8 04 41 42 36','7E9 04 41 42 36 B0','7E8 04 41 0C 0F 38']) {
    assert.equal(oneReading('0142',raw,'7E8'),null)
  }
})

test('BCM exige o endereço de resposta, tamanho, máscara e serviço corretos, mesmo para zero', () => {
  assert.equal(decodeBcm('778 06 59 01 AF 01 00 00').count,0)
  assert.equal(decodeBcm('778 06 59 01 09 01 00 04').count,4)
  assert.equal(decodeBcm('778 03 7F 19 33').state,'refused')
  for(const reply of ['','NO DATA','HEADER','7E8 06 59 01 FF 01 00 00','778 06 59 01 FF 01 00','778 06 59 01 08 01 00 00']) {
    assert.equal(decodeBcm(reply).count,undefined)
  }
})

test('BCM é consultado uma única vez, parado, antes da nova verificação de velocidade', async () => {
  const {capture,query,commands}=harness((p,c)=>{if (p.count===2)c.abort()})
  let probes=0
  const probe=async()=>{probes++;return 'NO DATA'}
  await assert.rejects(streamRpm(capture,conditions,cmd=>cmd==='010D'?Promise.resolve('41 0D 03'):query(cmd),false,90000,probe),/Movimento/)
  assert.equal(probes,0)
  const run=await streamRpm(capture,conditions,query,false,90000,probe)
  assert.equal(probes,1)
  assert.equal(run.samples[0].bcm?.state,'unavailable')
  assert.equal(run.samples[1].bcm,undefined)
  assert.equal(commands.filter(c=>c==='010D').length,3)
})

test('consulta iOS do BCM é fixa, exige carro parado e restaura o leitor mesmo após cancelar', async () => {
  for(const mode of ['ok','cancel','movement','can29','denied']) {
    const controller=new AbortController()
    const sent:string[]=[]
    const channel=elmChannel(controller.signal,async bytes=>{
      const cmd=new TextDecoder().decode(bytes).trim()
      sent.push(cmd)
      const text=cmd==='ATDPN'?(mode==='can29'?'A7':'A6'):
        cmd==='010D'?'7E8 03 41 0D 00\r7E9 03 41 0D 0'+(mode==='movement'?'1':'0'):
        cmd==='190109'?(mode==='denied'?'778 03 7F 19 33':'778 06 59 01 AF 01 00 01'):'OK'
      if(cmd==='ATSH70E' && mode==='cancel') controller.abort()
      channel.receive(new DataView(new TextEncoder().encode(text+'\r>').buffer))
    })
    if(mode==='movement')await assert.rejects(channel.poloBcm(),/parado/)
    else {
      const reply=decodeBcm(await channel.poloBcm())
      if(mode==='ok')assert.equal(reply.count,1)
      else assert.equal(reply.count,undefined)
    }
    if(mode==='can29'||mode==='movement')assert.ok(!sent.includes('ATCRA778'))
    else assert.deepEqual(sent.slice(-2),['ATSH7DF','ATCRA'])
    assert.equal(sent.includes('190109'),mode==='ok'||mode==='denied')
  }
})
