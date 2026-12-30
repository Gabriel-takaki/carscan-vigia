// Acoustic screening only. Measures tones in the recording, never a material defect,
// vehicle part, fault probability or spatial location.
export type AcousticKind = 'short' | 'quiet' | 'clipped' | 'sustained' | 'repeating' | 'unclear'
export interface AcousticResult {
  kind: AcousticKind
  seconds: number
  envelope: number[]
  event?: { start: number; end: number; hz: number; bursts: number }
}

const n=1024, hop=512
const hann=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1)))
const cos=Float64Array.from({length:n/2},(_,i)=>Math.cos(-2*Math.PI*i/n))
const sin=Float64Array.from({length:n/2},(_,i)=>Math.sin(-2*Math.PI*i/n))
const reversed=Uint16Array.from({length:n},(_,i)=>{
  let j=0
  for(let k=1;k<n;k*=2){j=(j<<1)|(i&1);i>>=1}
  return j
})

// Radix-2 FFT with a Hann window. Return the dominant narrow peak only if
// it clears both its neighbours and a fraction of the whole spectrum.
function peakDetector(rate:number) {
  const real=new Float64Array(n), imag=new Float64Array(n), power=new Float64Array(n/2)
  const low=Math.ceil(1200*n/rate), high=Math.floor(7000*n/rate)
  return (pcm:Float32Array, offset:number)=>{
    for(let i=0;i<n;i++)real[reversed[i]]=pcm[offset+i]*hann[i]
    imag.fill(0)
    for(let len=2;len<=n;len*=2){
      const half=len/2
      for(let i=0;i<n;i+=len){
        for(let k=0;k<half;k++){
          const a=i+k,b=a+half,j=k*n/len
          const r=cos[j]*real[b]-sin[j]*imag[b], im=cos[j]*imag[b]+sin[j]*real[b]
          real[b]=real[a]-r;imag[b]=imag[a]-im
          real[a]+=r;imag[a]+=im
        }
      }
    }
    let total=0,band=0,bin=low
    for(let i=1;i<n/2;i++){
      power[i]=real[i]**2+imag[i]**2
      total+=power[i]
      if(i>=low && i<=high) {
        band+=power[i]
        if(power[i]>power[bin])bin=i
      }
    }
    const energy=power[bin-1]+power[bin]+power[bin+1]
    let nearby=0
    for(let j=3;j<=12;j++)nearby+=power[bin-j]+power[bin+j]
    // Background and harmonics can mask a sustained squeal. For a strong
    // component require at least 4x the average power of the 20 nearby bins.
    // For faint peaks require stronger separation to reject background noise.
    const prominence=energy>=total*.02?4:40
    if(energy<.03 || energy<total*.005 || energy<band*.23 || power[bin]<(nearby/20)*prominence) return 0
    return bin*rate/n
  }
}

type Span = { start:number; end:number; hz:number; frames:number }
export function analyzePcm(pcm:Float32Array,rate:number):AcousticResult {
  if(!Number.isFinite(rate) || rate<18000 || rate>48000 || !pcm.length || pcm.length>rate*185)
    throw Error('Duração ou frequência do áudio incompatível.')
  const seconds=pcm.length/rate
  let clipped=0,sum=0
  const envelope=Array<number>(64).fill(0)
  for(let i=0;i<pcm.length;i++){
    const a=Math.abs(pcm[i])
    if(!Number.isFinite(a))throw Error('Áudio corrompido.')
    if(a>=.995)clipped++
    sum+=a*a
    const k=Math.floor(i*64/pcm.length)
    envelope[k]=Math.max(envelope[k],a)
  }
  const result=(kind:AcousticKind):AcousticResult=>({kind,seconds,envelope})
  if(seconds<3)return result('short')
  if(clipped/pcm.length>.005)return result('clipped')
  if(Math.sqrt(sum/pcm.length)<.0004)return result('quiet')
  const detect=peakDetector(rate)
  const spans:Span[]=[]
  let current:Span|undefined
  for(let i=0;i+n<=pcm.length;i+=hop){
    const hz=detect(pcm,i)
    if(!hz)continue
    if(current && i/rate-current.end<=.04 && Math.abs(hz-current.hz)<Math.max(105,current.hz*.09)){
      current.end=(i+n)/rate
      current.hz+=(hz-current.hz)/++current.frames
    }else{
      current={start:i/rate,end:(i+n)/rate,hz,frames:1}
      spans.push(current)
    }
  }
  const usable=spans.filter(s=>s.frames>=3 && (s.end-s.start)*rate<=hop*s.frames*1.65)
  const longest=usable.slice().sort((a,b)=>b.frames-a.frames)[0]
  if(!longest)return result('unclear')
  const sustained=longest.frames*hop/rate>=.65
  let group:Span[]=[]
  if(!sustained){
    for(const s of usable){
      if(s.end-s.start>.45)continue
      const nearby=usable.filter(t=>t.start>=s.start && t.start-s.start<3 && t.end-t.start<=.45 &&
        Math.abs(t.hz-s.hz)<s.hz*.09)
      const bursts:Span[]=[]
      for(const t of nearby) if(!bursts.length || t.start-bursts.at(-1)!.end>.05) bursts.push(t)
      if(bursts.length>group.length)group=bursts
    }
    if(group.length<4)return result('unclear')
  } else group=[longest]
  return {...result(sustained?'sustained':'repeating'),event:{
    start:group[0].start,end:group.at(-1)!.end,
    hz:Math.round(group.reduce((sum,s)=>sum+s.hz,0)/group.length),bursts:group.length,
  }}
}

export async function analyzeAudio(bytes:ArrayBuffer) {
  if(!bytes.byteLength || bytes.byteLength>12*1024*1024)throw Error('Use um arquivo de áudio de até 12 MB.')
  // Offline decoding prevents playback or network uploads during analysis.
  const context=new OfflineAudioContext(1,1,22050)
  const decoded=await context.decodeAudioData(bytes)
  if(decoded.duration>185 || decoded.numberOfChannels<1)throw Error('Escolha até 3 minutos de áudio.')
  let channel=decoded.getChannelData(0)
  if(decoded.numberOfChannels>1){
    // Preserve the strongest channel rather than cancelling a stereo recording.
    let max=-1
    for(let k=0;k<decoded.numberOfChannels;k++){
      const candidate=decoded.getChannelData(k)
      let energy=0
      for(let j=0;j<candidate.length;j+=8)energy+=candidate[j]**2
      if(energy>max){max=energy;channel=candidate}
    }
  }
  return analyzePcm(channel,decoded.sampleRate)
}
