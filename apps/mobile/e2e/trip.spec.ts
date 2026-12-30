import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Only the isolated browser test replays the archived Polo. No production demo stream.
test('viagem · painel, sinais ausentes, relatório e histórico por carro',async({page})=>{
  const archived = await readFile(new URL('../../../docs/validacoes/2026-12-29-polo/amostras.csv',import.meta.url),'utf8')
  const fields = ['rpm','coolant','speed','volts','shortTrim','longTrim']
  const csv = archived.trim().split('\n').slice(1).flatMap(line=>{
    const [ms,...values] = line.trim().split(',')
    return values.map((v,i)=>[ms,fields[i],v,'OBD',0,0].join(','))
  })
  await page.addInitScript(lines=>{
    const methods:Record<string,string> = {
      VigiaTrip:'begin finish state history read share',
      BluetoothLe:'initialize isEnabled requestLEScan stopLEScan',
      CapacitorSQLite:'checkConnectionsConsistency createConnection open execute query',
      Filesystem:'readdir', Haptics:'impact'
    }
    const callbacks = new Map<string,(value:unknown)=>void>()
    const car = {id:'polo',make:'Volkswagen',model:'Polo',year:2026,mileage:0,usage:'unknown',onboardingStep:-1,survey:{symptoms:[]}}
    const recent:Record<string,number[][]>={}
    for(const row of lines){
      const [ms,k,v]=row.split(',')
      ;(recent[k]??=[]).push([Number(ms),Number(v)])
    }
    const trip={id:'archive',vehicle:'polo',obd:true,gps:false,label:'Volkswagen Polo · 2026',start:Date.now(),
      count:lines.length,duration:18204,drops:0,background:0,status:'finished'}
    const active=()=>sessionStorage.getItem('active')==='yes'
    const state=()=>({busy:active(),message:'OBD2 conectado',elapsed:18204,recent,obd:true,gps:false,
      vehicle:trip.vehicle,label:trip.label,trip:active()?{...trip,status:'recording'}:undefined})
    Object.assign(window,{
      CapacitorCustomPlatform:{name:'ios'},
      Capacitor:{
        PluginHeaders:Object.entries(methods).map(([name,list])=>({name,methods:[
          ...list.split(' ').map(name=>({name,rtype:'promise'})),{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}
        ]})),
        nativeCallback(_plugin:string,_method:string,args:{eventName:string},callback:(value:unknown)=>void){
          callbacks.set(args.eventName,callback)
          return args.eventName
        },
        async nativePromise(plugin:string,name:string,args:{offset:number;vehicle:string;adapter:string;parked:boolean}){
          if(name==='checkConnectionsConsistency')return {result:true}
          if(name==='query')return {values:[{key:'vehicle:polo',payload:JSON.stringify(car)}]}
          if(name==='readdir')return {files:[]}
          if(name==='isEnabled')return {value:true}
          if(name==='requestLEScan')callbacks.get('onScanResult')!({device:{deviceId:'test',name:'ELM teste'}})
          if(plugin==='VigiaTrip'){
            if(name==='state')return state()
            if(name==='begin'){
              if(args.vehicle!=='polo'||!args.parked||args.adapter!=='test')throw Error('Escolha inválida')
              sessionStorage.setItem('active','yes')
              return state()
            }
            if(name==='finish'){
              sessionStorage.setItem('active','no')
              sessionStorage.setItem('done','1')
              return {...state(),trip}
            }
            if(name==='history')return {trips:sessionStorage.getItem('done')?[trip]:[]}
            if(name==='read')return {csv:lines.slice(args.offset,args.offset+48).join('\n'),next:args.offset?0:48}
          }
          return {}
        },
      },
    })
  },csv)
  const fit=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  page.on('pageerror',err=>{throw err})
  page.on('dialog',dialog=>dialog.accept())
  await page.goto('/')
  await page.getByRole('button',{name:'Modo viagem'}).click()
  const picker=page.getByLabel('Veículo da viagem')
  await expect(picker).toHaveValue('travel:toyota-corolla-cross:conventional')
  await expect(page.getByText(/Versão convencional/)).toBeVisible()
  await expect(page.getByRole('button',{name:'Iniciar viagem'})).toBeDisabled()
  await fit()
  await picker.selectOption('polo')
  await page.getByText('Buscar leitor OBD2').click()
  await page.getByText(/ELM teste/).click({timeout:11000})
  await page.getByRole('checkbox',{name:/Incluir/}).uncheck()
  await page.getByRole('checkbox',{name:/estacionado/}).check()
  await page.getByRole('button',{name:'Iniciar viagem'}).click()
  await expect(page.getByText('Gravando',{exact:true})).toBeVisible()
  await expect(page.locator('.trip-tile').filter({hasText:'Rotação'})).toContainText('979')
  await expect(page.locator('.trip-tile').filter({hasText:'Carga do motor'})).toContainText('Sem leitura')
  await fit()
  await page.screenshot({path:'ios/DerivedData/trip-live-test.png',fullPage:true})
  await page.reload()
  await expect(page.getByText('Gravando',{exact:true})).toBeVisible()
  await page.getByText('Encerrar e analisar').click()
  await expect(page.getByText(/Dados insuficientes/)).toBeVisible()
  await page.getByLabel('Sinal no gráfico').selectOption('rpm')
  await expect(page.getByText(/Máx. 987 rpm/)).toBeVisible()
  await fit()
  await page.getByText('Voltar às viagens').click()
  await expect(page.getByText('OBD2 · 96 valores')).toBeVisible()
  await picker.selectOption({index:0})
  await expect(page.getByText('Nenhuma viagem registrada para este veículo.')).toBeVisible()
})

test('viagem · sem acesso aos sensores no navegador',async({page})=>{
  await page.goto('/')
  await page.getByText('Modo viagem').click()
  await expect(page.getByText(/iPhone físico/)).toBeVisible()
  await expect(page.getByText('Buscar leitor OBD2')).toBeDisabled()
  await page.getByText('Só iPhone').click()
  await expect(page.getByText('Iniciar viagem')).toBeDisabled()
})
