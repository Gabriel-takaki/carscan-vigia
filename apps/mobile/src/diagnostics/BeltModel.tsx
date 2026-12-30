import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { studio } from '../../polo-3d/studio'
import { inspectionModel } from './beltGeometry'

export default function BeltModel({suspect,mark}:{suspect:boolean;mark?:number}) {
  const ref=useRef<HTMLCanvasElement>(null)
  const view=useRef<ReturnType<typeof studio>|null>(null)
  const model=useRef<ReturnType<typeof inspectionModel>|null>(null)
  const [fallback,setFallback]=useState(false)
  useEffect(()=>{
    try {
      const scene=studio(ref.current!)
      view.current=scene
      model.current=inspectionModel()
      scene.show(model.current.piece)
      scene.zoom(1.55)
    }catch{setFallback(true)}
    return ()=>{view.current?.dispose();view.current=null;model.current=null}
  },[])
  useEffect(()=>{
    model.current?.highlight(suspect,mark)
    view.current?.draw()
  },[suspect,mark])
  if(fallback) return <div className="belt-stage">
    <svg role="img" aria-label="Esquema da correia" viewBox="0 0 320 180">
      {[72,248].map(x=><g key={x}><circle cx={x} cy="90" r="49" fill="#78919c"/>
        <circle cx={x} cy="90" r="36" fill="#27434c"/><circle cx={x} cy="90" r="14" fill="#e5edef"/></g>)}
      <path d="M72 37H248A53 53 0 0 1 248 143H72A53 53 0 0 1 72 37Z" stroke="#243438" strokeWidth="10" fill="none"/>
      {(mark!==undefined||suspect)&&<path d="M72 37H248A53 53 0 0 1 248 143H72A53 53 0 0 1 72 37Z" pathLength={100}
        strokeDasharray={mark===undefined?undefined:'10 90'} strokeDashoffset={mark===undefined?0:5-mark} stroke="#e32737" strokeWidth="10" fill="none"/>}
    </svg><small>Esquema 2D · WebGL indisponível</small></div>
  return <div className="belt-stage">
    <canvas ref={ref} role="img" aria-label="Modelo 3D giratório da correia de acessórios"/>
    <div className="belt-tools"><small>Arraste para girar</small>
      <button aria-label="Reduzir modelo" onClick={()=>view.current?.zoom(.8)}><Minus size={17}/></button>
      <button aria-label="Ampliar modelo" onClick={()=>view.current?.zoom(1.25)}><Plus size={17}/></button>
      <button aria-label="Restaurar vista" onClick={()=>{view.current?.reset();view.current?.zoom(1.55)}}><RotateCcw size={16}/></button>
    </div>
  </div>
}
