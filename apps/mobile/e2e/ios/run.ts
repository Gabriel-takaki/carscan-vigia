import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite } from '@capacitor-community/sqlite'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { garageDatabase, loadGarage } from '../../src/data/storage'
import { releasePhoto } from '../../src/data/photos'

const reopen = location.pathname.endsWith('reopen.html')
const phase = reopen ? 'reopen' : 'create'
const checks: string[] = []
const banner = document.getElementById('test-status')!
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const find = (css: string) => document.querySelector<HTMLElement>(css)
const has = (text: string) => !!find('#root')?.textContent?.includes(text)
const button = (label: string, area = '#root') =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(area + ' button'))
    .find(b => (b.getAttribute('aria-label') || b.textContent || '').trim().startsWith(label) && !b.disabled)
let step = 'Início'

async function report(status: 'running' | 'pass' | 'fail') {
  banner.textContent = (status === 'running' ? 'Teste automático' : status === 'pass' ? 'Teste concluído' : 'Falha no teste') + ' · ' + step
  await Filesystem.writeFile({
    path: 'vigia-check-' + phase + '.json',
    data: JSON.stringify({ phase, status, step, checks }),
    encoding: Encoding.UTF8,
    directory: Directory.Cache,
  })
}
async function mark(label: string) {
  checks.push(label)
  step = label
  await report('running')
}
async function until(label: string, test: () => unknown, timeout = 6500) {
  step = label
  const stop = Date.now() + timeout
  while (!test()) {
    if (Date.now() > stop) throw Error(label)
    await wait(80)
  }
}
async function click(label: string, area = '#root') {
  await until(label, () => button(label, area))
  button(label, area)!.click()
  await wait(160)
}
function fill(css: string, value: string) {
  step = css
  const field = find(css)
  if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) {
    throw Error('Campo ausente: ' + css)
  }
  const proto = field instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, value)
  field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
async function picture(plate: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 300
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 960, 300)
  ctx.fillStyle = '#111'
  ctx.font = 'bold 150px Helvetica'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(plate ? 'ABC1234' : 'VIGIA', 480, 150)
  const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/jpeg'))
  const transfer = new DataTransfer()
  transfer.items.add(new File([blob], 'test.jpg', { type: 'image/jpeg' }))
  const field = find(plate ? '.plate-scan input' : '.photo-picker input') as HTMLInputElement
  field.files = transfer.files
  field.dispatchEvent(new Event('change', { bubbles: true }))
}
async function cleanTestRecords() {
  if (garageDatabase !== 'vigiatest') throw Error('Base incorreta')
  const garage = await loadGarage()
  for (const vehicle of garage.vehicles) await releasePhoto(vehicle.photo)
  await CapacitorSQLite.execute({ database: 'vigiatest', statements: 'DELETE FROM garage;' })
}
async function addCar(model: string) {
  await click('Adicionar veículo')
  await until('Formulário de ' + model, () => find('[placeholder="Volkswagen"]'))
  fill('[placeholder="Volkswagen"]', model === 'Polo' ? 'Volkswagen' : 'Honda')
  fill('[placeholder="Polo"]', model)
  fill('[placeholder="2026"]', '2026')
  fill('[name="engine"]', '1.0')
  fill('[name="mileage"]', '12000')
  fill('[name="fuel"]', 'Flex')
  if (model === 'Polo') {
    await until('Uso do Polo', () => find('[name=usage]'))
    fill('[name=usage]', 'normal')
    step = 'Foto de teste'
    await picture(false)
    await until(step, () => has('Trocar foto'))
    await mark('Anexo de foto')
    step = 'Placa impressa de teste'
    await picture(true)
    await until('OCR local', () => has('Usar placa') || !!find('[role=alert]'), 14000)
    if (has('Usar placa') && has('ABC1234')) {
      await click('Usar placa')
      await mark('Vision reconheceu ABC1234')
    } else {
      await mark('OCR sem confirmação')
      fill('[placeholder="ABC1D23"]', 'ABC1234')
    }
  }
  await click('Cadastrar veículo')
  await until('Cadastro de ' + model, () => has('última troca de óleo'))
  await mark('Cadastro de ' + model)
}
async function create() {
  await addCar('Polo')
  await click('Há mais de 1 ano')
  await click('Continuar')
  await click('Pular pergunta')
  await click('Barulhos incomuns')
  await click('Continuar')
  await until('Tutorial', () => has('Conheça o leitor'))
  await until('Renderização', () => button('Repetir') || find('.guide-still'), 11000)
  if (button('Repetir')) {
    await click('Repetir')
    const value = () => (find('.guide-controls progress') as HTMLProgressElement).value
    await until('Animação', () => value() > 0.04)
    await click('Pausar')
    const paused = value()
    await wait(300)
    if (value() !== paused) throw Error('Pausa')
    await click('Repetir')
    await mark('WebGL com pausa e repetição')
  } else await mark('Ilustração de contingência')
  for (const text of ['Encontre a tomada', 'Alinhe o conector', 'Prepare a leitura', 'Conecte ao iPhone']) {
    await click('Avançar')
    await until(text, () => has(text))
    await wait(350)
  }
  await click('Concluir tutorial')
  await mark('Cinco capítulos')
  await click('Fazer check-up')
  await click('Demonstração')
  await click('Iniciar demonstração')
  await until('Relatório de exemplo', () => has('Relatório do check-up') && has('P0171'), 15500)
  await mark('Relatório P0171')
  await click('Ver demonstrações')
  await click('Avisos', '.segments')
  await until('Avisos simulados', () => has('P0171'))
  await click('Início', 'nav')
  await until('Painel real', () => has('Primeiro check-up pendente') && !has('P0171'))
  await click('Avisos', 'nav')
  if (has('P0171')) throw Error('Mistura de modos')
  await mark('Avisos e histórico separados')
  await click('Registrar manutenção', '.mon-service')
  await until('Formulário de manutenção', () => find('form.mon-service input[name=mileage]'))
  fill('form.mon-service input[name=mileage]', '12500')
  fill('form.mon-service input[name=description]', 'Serviço de teste')
  await click('Salvar serviço')
  await until('Manutenção', () => has('Manutenção registrada'))
  await click('Garagem', 'nav')
  await addCar('Civic')
  await click('Voltar', 'header')
  await click('Histórico')
  if (has('Serviço de teste')) throw Error('Mistura de veículos')
  await click('Garagem', 'nav')
  await click('Selecionar')
  await until('Troca', () => has('12.500 km'))
  await mark('Segundo carro e troca de seleção')
}
async function afterRestart() {
  await until('Retomada', () => has('12.500 km') && has('Polo') && !has('P0171'))
  const image = () => find('.car-hero img') as HTMLImageElement | null
  await until('Arquivo de foto', () => image()?.alt === 'Foto do veículo' && image()!.naturalWidth > 0)
  await mark('Foto e painel após reinício')
  await click('Histórico')
  await until('Histórico', () => has('Serviço de teste') && !has('P0171'))
  find('.mon-tech summary')!.click()
  await until('Guia salvo', () => has('Barulhos incomuns'))
  await mark('Respostas e serviço persistentes')
  await click('Início', 'nav')
  await click('Ver demonstrações')
  await click('Iniciar demonstração')
  await click('Referência')
  await click('Iniciar demonstração')
  await until('Segunda leitura', () => has('Relatório do check-up'), 15500)
  await click('Ver demonstrações')
  await click('Comparar check-ups')
  await until('Comparação', () => has('Médias de 2 check-ups') && find('svg.mon-plot'))
  await mark('Comparação e gráfico após reinício')
}
async function run() {
  if (Capacitor.getPlatform() !== 'ios' || garageDatabase !== 'vigiatest') return
  await report('running')
  if (!reopen) await cleanTestRecords()
  await import('../../src/main')
  if (reopen) await afterRestart()
  else await create()
  step = 'Conferência dos registros SQLite'
  const data = await loadGarage()
  const car = data.vehicles.find(v => v.id === data.selectedId)
  if (!car || car.model !== 'Polo' || car.mileage !== 12500 || car.plate !== 'ABC1234' ||
      data.vehicles.length !== 2 || data.services.length !== 1 ||
      data.services[0].vehicleId !== car.id || data.sessions.length !== (reopen ? 2 : 1) ||
      data.sessions.some(s => s.mode !== 'demo' || s.vehicleId !== car.id || s.samples.length !== 40)) {
    throw Error('Registros inválidos')
  }
  await mark('SQLite consistente')
  if (reopen) {
    await cleanTestRecords()
    if ((await loadGarage()).vehicles.length) throw Error('Limpeza incompleta')
    await mark('Registros de teste removidos')
  }
  await report('pass')
}
run().catch(error => {
  checks.push(String(error).slice(0, 170))
  return report('fail')
})
