import assert from 'node:assert/strict'
import {test} from 'node:test'
import {analyzePcm} from './beltAudio'
import {beltPoint,inspectionModel} from './beltGeometry'
import {disposeModel,modelFor} from '../../polo-3d/kit'
import {Mesh} from 'three'

// Synthetic signals are restricted to DSP unit tests. No audio fixtures are shipped.
const rate=22050
const wave=(sample:(t:number)=>number)=>Float32Array.from({length:rate*5},(_,i)=>sample(i/rate))
const tone=(t:number)=>.04*Math.sin(2*Math.PI*2500*t)
test('áudio inválido ou insuficiente não produz região de dano',()=>{
  assert.throws(()=>analyzePcm(new Float32Array([NaN]),rate))
  assert.equal(analyzePcm(new Float32Array(100),rate).kind,'short')
  assert.equal(analyzePcm(wave(()=>0),rate).kind,'quiet')
  assert.equal(analyzePcm(wave(()=>1),rate).kind,'clipped')
  const low=analyzePcm(wave(t=>.1*Math.sin(2*Math.PI*120*t)),rate)
  assert.equal(low.kind,'unclear')
  assert.equal(low.event,undefined)
})
test('distingue tons sustentados de impulsos repetidos e descarta eventos isolados',()=>{
  const sustained=analyzePcm(wave(t=>t>1&&t<2.2?tone(t):0),rate)
  assert.equal(sustained.kind,'sustained')
  assert.ok(Math.abs(sustained.event!.hz-2500)<25)
  assert.ok(Math.abs(sustained.event!.start-1)<.1)
  assert.ok(Math.abs(sustained.event!.end-2.2)<.1)
  const chirps=analyzePcm(wave(t=>t%.43<.115?tone(t):0),rate)
  assert.equal(chirps.kind,'repeating')
  assert.equal(analyzePcm(wave(t=>t<.12?tone(t):0),rate).kind,'unclear')
})
test('a marcação manual afeta só o segmento indicado e a malha forma uma correia fechada',()=>{
  assert.deepEqual(beltPoint(0),beltPoint(1))
  const inspection=inspectionModel()
  const model=modelFor(inspection.piece)
  const belt=model.children[0] as Mesh
  const c=belt.geometry.getAttribute('color')
  const redCount=()=>Array.from({length:c.count},(_,i)=>c.getX(i)>.7).filter(Boolean).length
  assert.equal(redCount(),0)
  inspection.highlight(true)
  assert.equal(redCount(),c.count)
  inspection.highlight(true,0)
  assert.ok(redCount()>0 && redCount()<c.count*.12)
  inspection.highlight(false)
  assert.equal(redCount(),0)
  disposeModel(model)
})
