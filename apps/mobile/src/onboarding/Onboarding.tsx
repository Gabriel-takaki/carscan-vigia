import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, CarFront, Check, CircleCheck,
  Droplet, Fuel, KeyRound, Lightbulb, ScanLine, Vibrate, Wrench,
} from 'lucide-react'
import type { Survey, Vehicle } from '../types'
import { chapters, TutorialPlayer } from './TutorialPlayer'
import './onboarding.css'

interface OnboardingProps {
  vehicle: Vehicle
  tutorialOnly: boolean
  onProgress: (survey: Survey, step: number) => Promise<void>
  onFinish: (startCheckup: boolean) => Promise<void>
}

const periods = [
  ['recent', 'Há menos de 6 meses'],
  ['sixToTwelve', 'Entre 6 meses e 1 ano'],
  ['older', 'Há mais de 1 ano'],
  ['unknown', 'Não sei informar'],
] as const

const symptoms = [
  ['Consumo elevado', Fuel],
  ['Barulhos incomuns', AudioLines],
  ['Vibrações', Vibrate],
  ['Dificuldade para dar partida', KeyRound],
  ['Luzes acesas no painel', Lightbulb],
  ['Nenhum comportamento diferente', CircleCheck],
] as const

const questions = [
  'Quando foi a última troca de óleo?',
  'Quando foi a última revisão?',
  'Você percebe algo diferente no carro?',
]
const tutorialStart = questions.length
const invitation = tutorialStart + chapters.length
const poloManual = 'https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=238'

export function Onboarding({ vehicle, tutorialOnly, onProgress, onFinish }: OnboardingProps) {
  const [step, setStep] = useState(tutorialOnly ? tutorialStart : Math.max(0, vehicle.onboardingStep))
  const [survey, setSurvey] = useState(vehicle.survey)
  const none = !!survey.noSymptoms
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const chapter = step - tutorialStart
  const lesson = chapters[chapter]
  const subject = step === 0 ? 'oil' : 'review'
  const question = step < tutorialStart
  const atEnd = step === invitation
  const polo = /\bpolo\b/i.test(vehicle.model) && vehicle.year === 2026
  const lastChapter = chapter === chapters.length - 1
  const canBack = step > (tutorialOnly ? tutorialStart : 0)
  const label = question ? 'Seu veículo' : 'Instalação do OBD2'
  const stepNumber = question ? step + 1 : chapter + 1
  const stepCount = question ? tutorialStart : chapters.length
  const Icon = [Droplet, Wrench, CarFront][step]
  const answered = step === 2 ? none || survey.symptoms.length > 0 : Boolean(survey[subject])

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])

  async function move(next: number, answers = survey, start = false) {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      if (next > invitation || (tutorialOnly && next === invitation)) {
        await onFinish(start)
        return
      }
      if (!tutorialOnly) await onProgress(answers, next)
      setSurvey(answers)
      setStep(next)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  function skip() {
    if (step === 2) {
      void move(step + 1, { ...survey, symptoms: [], noSymptoms: false })
    } else {
      void move(step + 1, { ...survey, [subject]: undefined })
    }
  }

  function toggleSymptom(name: string, clear: boolean) {
    const current = survey.symptoms
    const updated = current.includes(name) ? current.filter(s => s !== name) : [...current, name]
    setSurvey({ ...survey, symptoms: clear ? [] : updated, noSymptoms: clear && !none })
  }

  return (
    <section className="guide stack" aria-busy={busy}>
      {atEnd ? (
        <div className="guide-invitation">
          <span className="guide-scan"><ScanLine size={48} strokeWidth={1.5} /></span>
          <h1 ref={title} tabIndex={-1}>Vamos fazer um pequeno check-up do seu veículo?</h1>
          <p className="muted">Escolha a demonstração com dados fictícios ou faça uma leitura do seu {vehicle.model} com um adaptador compatível.</p>
        </div>
      ) : (
        <>
          <div className="guide-steps">
            <div className="guide-label">
              <span className="eyebrow">{label}</span>
              <span>{stepNumber} de {stepCount}</span>
            </div>
            <div className="guide-segments" aria-hidden="true">
              {Array.from({ length: stepCount }, (_, i) => (
                <span key={i} className={i < stepNumber ? 'is-filled' : ''} />
              ))}
            </div>
          </div>
          <div className="guide-head">
            {question && <span className="guide-icon"><Icon size={23} /></span>}
            <h1 ref={title} tabIndex={-1}>{question ? questions[step] : lesson.title}</h1>
            {question && <p className="muted">{step === 2 ? 'Marque todas as opções que se aplicam.'
              : 'Uma estimativa já ajuda a personalizar seus avisos.'}</p>}
          </div>
          {step < 2 && (
            <div className="guide-options" role="group" aria-label={questions[step]}>
              {periods.map(([key, text]) => (
                <button key={key} type="button" className="guide-choice" disabled={busy}
                  aria-pressed={survey[subject] === key}
                  onClick={() => setSurvey({ ...survey, [subject]: key })}>
                  {text}
                  <span className="guide-tick">{survey[subject] === key && <Check size={14} />}</span>
                </button>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="guide-options" role="group" aria-label={questions[step]}>
              {symptoms.map(([name, Symbol], index) => {
                const clear = index === symptoms.length - 1
                const checked = clear ? none : survey.symptoms.includes(name)
                return (
                  <button key={name} type="button" className="guide-choice" disabled={busy}
                    aria-pressed={checked} onClick={() => toggleSymptom(name, clear)}>
                    <Symbol size={18} />
                    {name}
                    <span className="guide-tick guide-square">{checked && <Check size={14} />}</span>
                  </button>
                )
              })}
            </div>
          )}
          {lesson && (
            <>
              <TutorialPlayer chapter={chapter} />
              <p className="guide-caption">{polo && chapter === 2
                ? 'Com o carro estacionado, freio de estacionamento acionado e ignição desligada, o técnico alinha as bordas mais largas e encaixa o leitor em linha reta, sem forçar.'
                : lesson.caption}</p>
              {polo && (chapter === 1 || chapter === 2) && (
                <aside className="guide-note">
                  <BookOpen size={18} />
                  <p>Para o Polo 2026, a Volkswagen orienta que a concessionária faça a leitura da tomada.{' '}
                    <a href={poloManual} target="_blank" rel="noreferrer">Ver manual, p. 238</a>
                  </p>
                </aside>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">Não foi possível salvar o progresso. Tente novamente.</p>}
      <div className="guide-actions">
        {canBack && <button type="button" className="btn secondary" aria-label="Etapa anterior"
          disabled={busy} onClick={() => move(step - 1)}><ArrowLeft size={20} /></button>}
        <button type="button" className="btn primary" disabled={busy || (question && !answered)}
          onClick={() => move(step + 1, survey, atEnd)}>
          {atEnd ? 'Fazer check-up' : lastChapter ? 'Concluir tutorial' : question ? 'Continuar' : 'Avançar'}
          <ArrowRight size={18} />
        </button>
      </div>
      {question && <button className="guide-skip" type="button" disabled={busy} onClick={skip}>Pular pergunta</button>}
      {atEnd && <button className="guide-skip" type="button" disabled={busy}
        onClick={() => move(step + 1)}>Agora não</button>}
    </section>
  )
}
