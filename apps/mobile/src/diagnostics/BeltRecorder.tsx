import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Mic, Square, FileAudio, ChevronRight } from 'lucide-react'
import { newId } from '../data/id'
import { loadSounds, saveSound, type SoundRecord } from '../data/storage'
import { authorizeMic, beginRecording, discardAudio, hasMicrophone } from '../data/engineAudio'
import { environment } from './rpm'
import { RecordingPlayer } from './EngineSound'
import { BeltReview } from './BeltReview'
import type { Session } from '../types'

type Props={vehicleId:string;sessions:Session[];onBack:()=>void;ref:Ref<{back:()=>void}>}
export default function BeltRecorder({vehicleId,sessions,onBack,ref}:Props){
  const [available,setAvailable]=useState(false)
  const [records,setRecords]=useState<SoundRecord[]>([])
  const [active,setActive]=useState<SoundRecord>()
  const [file,setFile]=useState<File>()
  const [preview,setPreview]=useState('')
  const [error,setError]=useState('')
  const [parked,setParked]=useState(false)
  const [phase,setPhase]=useState<'idle'|'starting'|'recording'|'saving'>('idle')
  const [left,setLeft]=useState(12)
  const input=useRef<HTMLInputElement>(null)
  const current=useRef<AbortController|null>(null)
  const busy=phase!=='idle'
  useImperativeHandle(ref,()=>({back(){
    if(current.current)current.current.abort()
    else if(!busy)onBack()
  }}))
  useEffect(()=>{
    let mounted=true
    environment.then(env=>{if(mounted)setAvailable(hasMicrophone&&!env.simulator)})
    loadSounds().then(rows=>{if(mounted)setRecords(rows.filter(s=>s.vehicleId===vehicleId))})
      .catch(()=>{if(mounted)setError('Não foi possível carregar as gravações.')})
    return ()=>{mounted=false;current.current?.abort()}
  },[vehicleId])
  useEffect(()=>{
    if(!file){setPreview('');return}
    const url=URL.createObjectURL(file)
    setPreview(url)
    return ()=>URL.revokeObjectURL(url)
  },[file])
  async function record(){
    if(current.current||!parked||document.hidden)return
    const task=new AbortController()
    const id=newId()
    current.current=task
    setFile(undefined);setActive(undefined);setError('');setPhase('starting')
    let timer:number|undefined,stopTimer:number|undefined
    const stop=()=>task.abort()
    try{
      await authorizeMic()
      if(task.signal.aborted || document.hidden)return
      const finish=await beginRecording(id,false,stop)
      try{
        const start=Date.now()
        setLeft(12);setPhase('recording')
        timer=window.setInterval(()=>setLeft(Math.max(0,Math.ceil(12-(Date.now()-start)/1000))),250)
        stopTimer=window.setTimeout(stop,12000)
        if(!task.signal.aborted)await new Promise<void>(resolve=>task.signal.addEventListener('abort',()=>resolve(),{once:true}))
      }finally{
        window.clearInterval(timer);window.clearTimeout(stopTimer)
      }
      setPhase('saving')
      const audio=await finish(true)
      if(!audio)throw Error('O microfone não devolveu áudio.')
      const row={id,vehicleId,audio}
      try{await saveSound(row)}catch{
        await discardAudio(id)
        throw Error('Falha ao salvar a gravação. Confira o espaço livre.')
      }
      setRecords(prev=>[row,...prev]);setActive(row)
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível gravar.')}
    finally{current.current=null;setPhase('idle');setParked(false)}
  }
  function choose(f?:File){
    if(!f)return
    if(f.size>12*1024*1024 || !f.size){setError('Escolha um áudio não vazio de até 12 MB.');return}
    setActive(undefined);setFile(f);setError('')
  }
  const history=[...records,...sessions.flatMap(s=>s.mode==='real'&&s.audio?[{id:s.id,vehicleId,audio:s.audio}]:[])]
    .sort((a,b)=>b.audio.startedMs-a.audio.startedMs)
  return <div className="stack belt-page">
    <div><span className="eyebrow">Correia de acessórios</span><h1>Analisar som da correia</h1></div>
    <section className="card stack">
      {available&&<>
        <p>Grave da cabine por 12 segundos, sem falar, acelerar ou aproximar o celular do motor. O áudio fica neste iPhone, separado dos check-ups.</p>
        {!busy&&<label className="rpm-check"><input type="checkbox" checked={parked} onChange={e=>setParked(e.target.checked)}/>Carro estacionado ao ar livre e freio de estacionamento acionado.</label>}
        {phase==='recording'?<button className="btn primary" onClick={()=>current.current?.abort()}><Square size={17}/>Parar e analisar · {left} s</button>:
          <button className="btn primary" disabled={busy||!parked} onClick={()=>void record()}><Mic size={18}/>{busy?'Preparando áudio…':'Gravar som · 12 s'}</button>}
      </>}
      <input hidden ref={input} type="file" accept="audio/*,.m4a,.wav" onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/>
      <button className="btn secondary" disabled={busy} onClick={()=>input.current?.click()}><FileAudio size={18}/>Analisar arquivo de áudio</button>
      <small>Até 3 min e 12 MB. Arquivos importados ficam só nesta tela. O processamento é local.</small>
      {error&&<p className="form-error" role="alert">{error}</p>}
    </section>
    {active&&<section className="card stack"><strong>{new Date(active.audio.startedMs).toLocaleString('pt-BR')}</strong>
      <RecordingPlayer key={active.id} id={active.id} label="Ouvir gravação selecionada"/>
      {active.audio.interrupted&&<small>A gravação foi interrompida.</small>}</section>}
    {file&&preview&&<section className="card stack"><strong>{file.name}</strong><audio controls src={preview} aria-label="Ouvir arquivo selecionado"/></section>}
    {(active||file)&&<BeltReview key={active?.id??(file!.name+file!.lastModified)} id={active?.id} file={file}/>}
    {!busy&&history.length>0&&<section className="card"><h2>Áudios deste carro</h2>
      {history.map(s=><button key={s.id} className="rpm-item" onClick={()=>{setFile(undefined);setActive(s);setError('');window.scrollTo(0,0)}}>
        <FileAudio size={19}/><span>{new Date(s.audio.startedMs).toLocaleString('pt-BR')}
        <small>{records.some(r=>r.id===s.id)?'Som da correia':'Check-up OBD2'} · {(s.audio.durationMs/1000).toFixed(1).replace('.',',')} s</small></span>
        <ChevronRight size={16}/></button>)}
    </section>}
  </div>
}
