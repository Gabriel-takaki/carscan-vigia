import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, clock, distance, limits, parseChunk, type Series } from './analysis'

test('viagem • os 96 registros arquivados do Polo não bastam para inferir anomalias',()=>{
  const archived = readFileSync(new URL('../../../../docs/validacoes/2026-12-29-polo/amostras.csv',import.meta.url),'utf8')
  const series: Series = {}
  const fields = ['rpm','coolant','speed','volts','shortTrim','longTrim']
  for(const row of archived.trim().split('\n').slice(1)){
    const [ms,...values] = row.trim().split(',')
    parseChunk(series,values.map((value,i)=>[ms,fields[i],value,'OBD',0,0].join(',')).join('\n'))
  }
  assert.equal(Object.values(series).flat().length,96)
  assert.equal(limits(series.rpm!).max,987)
  const r = analyze(series,true)
  assert.equal(r.km,0)
  assert.equal(r.covered,18204)
  assert.equal(r.comparisons,0)
  assert.deepEqual(r.findings,[])
})

test('viagem • sinais ausentes, inválidos ou com outra origem não viram medições',()=>{
  const series: Series = {}
  parseChunk(series,'ms,signal,value,source,segment,background\n1,rpm,,7E8,0,0\n2,rpm,NO DATA,7E8,0,1\n3,speed,90,GPS,0,1\n4,gps,20,GPS,0,0\n5,rpm,0,7E8,0,0\n6,rpm,0,7E8,0,')
  assert.deepEqual(series,{gps:[[4,20,0]],rpm:[[5,0,0]]})
  assert.equal(analyze(series,true).km,null)
  assert.equal(analyze(series,false).mean,null)
})

test('viagem • distância exclui intervalos longos e reconexões, com média ponderada pelo tempo',()=>{
  const r = distance([[0,0,0],[1000,72,0],[3000,72,0],[9000,90,0],[10000,90,1]])
  assert.deepEqual(r,{covered:3000,gaps:2,km:0.05,mean:60})
})

test('viagem • carga de 90 minutos e detecção k-NN com uma janela fora do padrão',()=>{
  // Test-only stress workload, never installed or injected into the app.
  const series: Series = {}
  for(let s=0;s<5400;s++) {
    const volts = s>=2400 && s<2420 ? 11.8 : 13.9
    const values = {speed:80,rpm:2250,volts,load:35,coolant:90,shortTrim:1,longTrim:-1,motion:0.12,gps:79,altitude:30}
    parseChunk(series,Object.entries(values).map(([k,v])=>[s*1000,k,v,k==='motion'?'iPhone':k==='gps'||k==='altitude'?'GPS':'7E8',0,1].join(',')).join('\n'))
  }
  assert.equal(Object.values(series).flat().length,54000)
  assert.equal(clock(5400000),'01:30:00')
  const result = analyze(series,true)
  assert.equal(result.windows,270)
  assert.equal(result.findings.length,1)
  assert.equal(result.findings[0].key,'volts')
  assert.equal(result.findings[0].ms,2400000)
  assert.equal(result.findings[0].expected,13.9)
  assert.equal(result.findings[0].measured,11.8)
  assert.equal(result.mean,80)
  assert.equal(analyze({gps:series.gps,motion:series.motion},false).findings.length,0)
})
