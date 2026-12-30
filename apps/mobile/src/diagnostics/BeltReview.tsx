import { lazy, Suspense, useEffect, useState } from 'react'
import { AudioLines, MapPin } from 'lucide-react'
import { recordingBytes } from '../data/engineAudio'
import { loadBeltMark, saveBeltMark } from '../data/storage'
import { analyzeAudio, type AcousticKind, type AcousticResult } from './beltAudio'

const BeltModel=lazy(()=>import('./BeltModel'))
const resultText:Record<AcousticKind,[string,string]>={
  short:['Gravação curta','Grave pelo menos 3 segundos com o celular parado.'],
  quiet:['Som muito baixo','Repita em local silencioso, sem aproximar o aparelho de peças móveis.'],
  clipped:['Áudio saturado','Afaste o celular da fonte do som e grave novamente.'],
  sustained:['Tom agudo sustentado','Pode ocorrer em caso de deslizamento. Verifique a tensão da correia e se há contaminação nas polias.'],
  repeating:['Sons agudos repetidos','O padrão pode ocorrer com polias desalinhadas, desgaste das nervuras ou rolamentos com folga.'],
  unclear:['Resultado inconclusivo','Não houve um tom agudo sustentado ou repetido que atingisse os critérios. Isso não descarta desgaste.'],
}
const sec=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})+' s'
function Wave({result}:{result:AcousticResult}) {
  const {seconds,envelope,event}=result
  const max=Math.max(.000001,...envelope)
  return <div className="belt-signal">
    <svg role="img" viewBox="0 0 320 44" aria-label="Amplitude do áudio por intervalo">
      {envelope.map((v,i)=>{
        const t=(i+.5)*seconds/envelope.length
        const h=19*Math.sqrt(v/max)
        return <path key={i} d={'M'+(i*5+2.5)+' '+(22-h)+'v'+(2*h)} strokeWidth={3} strokeLinecap="round"
          stroke={event && t>=event.start && t<=event.end?'#ffce7c':'#67dfc3'}/>
      })}
    </svg>
    <div className="row"><span>0 s</span><span>{sec(seconds)}</span></div>
  </div>
}

export function BeltReview({id,file}:{id?:string;file?:File}) {
  const [result,setResult]=useState<AcousticResult>()
  const [problem,setProblem]=useState(false)
  const [retry,setRetry]=useState(0)
  const [saved,setSaved]=useState<number>()
  const [edit,setEdit]=useState<number>()
  const [saving,setSaving]=useState(false)
  const [note,setNote]=useState('')
  useEffect(()=>{
    let active=true
    setResult(undefined);setProblem(false)
    async function inspect(){
      const bytes=file?await file.arrayBuffer():await recordingBytes(id!)
      if(!active)return
      const report=await analyzeAudio(bytes)
      if(active)setResult(report)
    }
    inspect().catch(()=>{if(active)setProblem(true)})
    if(id)loadBeltMark(id).then(mark=>{if(active)setSaved(mark)}).catch(()=>{if(active)setNote('Não foi possível abrir as anotações.')})
    return ()=>{active=false}
  },[id,file,retry])
  async function save(mark?:number) {
    setSaving(true)
    try{
      if(id)await saveBeltMark(id,mark)
      setSaved(mark);setEdit(undefined)
      setNote(!id?'Anotação temporária neste arquivo.':mark===undefined?'Marcação removida.':'Observação salva com o áudio.')
    }catch{setNote('Não foi possível salvar a marcação.')}
    finally{setSaving(false)}
  }
  if(problem)return <section className="card stack"><h2>Análise do som</h2>
    <p role="alert">Não foi possível analisar este áudio. Confira se o arquivo abre e tem até 3 minutos.</p>
    <button className="btn secondary" onClick={()=>setRetry(n=>n+1)}>Tentar novamente</button></section>
  if(!result)return <p className="card" role="status">Analisando a gravação no aparelho…</p>
  const [title,summary]=resultText[result.kind]
  const event=result.event
  const mark=edit??saved
  return <section className="card belt-review">
    <div className="row"><span className="eyebrow">Triagem acústica</span><AudioLines size={20}/></div>
    <h2>{title}</h2>
    <Wave result={result}/>
    {event&&<strong className="belt-feature">{event.hz.toLocaleString('pt-BR')} Hz · {sec(event.start)} a {sec(event.end)}
      {event.bursts>1?' · '+event.bursts+' ocorrências':''}</strong>}
    <p>{summary}</p>
    <p className="belt-limit">O microfone registra sons de várias fontes. O áudio sozinho não confirma ressecamento nem localiza danos.</p>
    <h3>Correia de acessórios</h3>
    <Suspense fallback={<p>Montando a correia em 3D…</p>}>
      <BeltModel suspect={!!event} mark={mark}/>
    </Suspense>
    <div className="belt-key"><i className={mark!==undefined||event?'marked':''}/>{
      edit!==undefined?'Prévia da sua marcação':saved!==undefined?'Trecho indicado por você em inspeção':
        event?'Vermelho · correia a inspecionar, sem dano confirmado':'Modelo de referência · sem região identificada'}</div>
    <p className="belt-limit">Vista ilustrativa, sem escala. A correia gira, então a posição no desenho é uma referência.</p>
    {edit!==undefined?<div className="belt-editor">
      <label>Selecione o trecho observado
        <input aria-label="Posição do trecho" type="range" min={0} max={99} value={edit} onChange={e=>setEdit(+e.target.value)}/>
      </label>
      <button className="btn primary" disabled={saving} onClick={()=>void save(edit)}>Confirmar observação visual</button>
      <button className="btn secondary" disabled={saving} onClick={()=>setEdit(undefined)}>Cancelar</button>
    </div>:<>
      <button className="btn secondary" onClick={()=>setEdit(saved??13)}><MapPin size={17}/>{saved!==undefined?'Ajustar trecho':'Marcar dano visto em inspeção'}</button>
      {saved!==undefined&&<button disabled={saving} className="belt-link" onClick={()=>void save()}>Remover marcação</button>}
    </>}
    {note&&<small role="status">{note}</small>}
    <h3>Possíveis causas de chiado</h3>
    <ul>
      <li>Tensão insuficiente, patinação ou desgaste da correia.</li>
      <li>Polias desalinhadas ou rolamento do tensor com desgaste.</li>
      <li>Óleo ou outro fluido nas superfícies de contato.</li>
    </ul>
    <h3>O que fazer</h3>
    <p>Peça à oficina que confira as nervuras, as bordas, o alinhamento e o tensor antes de trocar peças. Não toque no conjunto com o motor ligado nem aplique sprays na correia.</p>
    <p className="belt-limit">Esta triagem não avalia o estado da correia dentada. Se houver correia rompida ou desfiada, não ligue o motor e solicite assistência.</p>
  </section>
}
