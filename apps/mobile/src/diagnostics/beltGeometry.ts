import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Color } from 'three'
import { part } from '../../polo-3d/kit'

// Reference poly-V drive. Its two pulleys illustrate belt contact, not the measured
// dimensions or routing of any particular engine. t follows the entire moving loop.
export function beltPoint(t:number) {
  const r=.53, half=.88
  let s=(t%1)*(4*half+2*Math.PI*r)
  if(s<2*half)return {x:s-half,y:r,nx:0,ny:1}
  s-=2*half
  if(s<Math.PI*r) {
    const a=s/r, nx=Math.sin(a),ny=Math.cos(a)
    return {x:half+r*nx,y:r*ny,nx,ny}
  }
  s-=Math.PI*r
  if(s<2*half)return {x:half-s,y:-r,nx:0,ny:-1}
  const a=(s-2*half)/r,nx=-Math.sin(a),ny=-Math.cos(a)
  return {x:-half+r*nx,y:r*ny,nx,ny}
}

export function inspectionModel() {
  const geometry=new BufferGeometry()
  const segments=240
  const section=[[.035,-.26],[.035,.26],[-.018,.26]]
  for(let j=0;j<6;j++){
    const z=.24-j*.08
    section.push([-.018,z],[-.056,z-.025],[-.056,z-.055],[-.018,z-.08])
  }
  section.push([-.018,-.26],[.035,-.26])
  const xyz:number[]=[], indices:number[]=[]
  for(let i=0;i<=segments;i++){
    const {x,y,nx,ny}=beltPoint(i/segments)
    section.forEach(([offset,z],j)=>{
      const a=xyz.length/3,b=a+section.length
      xyz.push(x+nx*offset,y+ny*offset,z)
      if(i<segments && j<section.length-1) indices.push(a,a+1,b,b,a+1,b+1)
    })
  }
  const colors=new Float32BufferAttribute(new Float32Array(xyz.length),3)
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',colors)
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const rubber=new MeshStandardMaterial({vertexColors:true,roughness:.77,metalness:.02})
  const dark=new Color(0x20343e), edge=new Color(0x415963), red=new Color(0xf12536)
  function highlight(suspect:boolean,mark?:number){
    for(let i=0;i<=segments;i++){
      const distance=mark===undefined?0:Math.abs(mark/100-i/segments)
      const active=mark===undefined?suspect:Math.min(distance,1-distance)<.048
      for(let j=0;j<section.length;j++){
        const color=active?red:(j===1||j===2?edge:dark)
        colors.setXYZ(i*section.length+j,color.r,color.g,color.b)
      }
    }
    colors.needsUpdate=true
  }
  highlight(false)
  const piece=part('inspecao-correia','Correia de acessórios','eletrica','Acionamento de acessórios','Inspeção visual','geral',k=>{
    k.root.add(new Mesh(geometry,rubber))
    for(const x of [-.88,.88]){
      k.cyl('metal',.472,.54,[x,0,0],'z',64)
      k.cyl('dark',.4,.56,[x,0,0],'z',64)
      k.cyl('metal',.18,.64,[x,0,0],'z')
      for (const side of [-1,1]){
        k.ring('light',.432,.014,[x,0,side*.27])
        k.ring('metal',.356,.015,[x,0,side*.28])
        k.cyl('black',.118,.025,[x,0,side*.327],'z')
        k.bolt([x,0,side*.343],'z',.086)
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4
          k.cyl('black',.055,.014,[x+.267*Math.cos(a),.267*Math.sin(a),side*.281],'z',16)
        }
      }
      for(let j=0;j<6;j++)k.ring('metal',.476,.024,[x,0,-.2+j*.08])
    }
  })
  return {piece,highlight}
}
