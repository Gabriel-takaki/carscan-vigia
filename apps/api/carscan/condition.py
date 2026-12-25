"""Transparent heuristics. Illustrative: no vehicle-specific validation."""
from statistics import mean

DTC_GUIDANCE = {
  'P0171': ('Mistura pobre detectada','attention','Inspecionar admissão e alimentação; o DTC não identifica a peça.'),
  'P0300': ('Falhas de combustão','priority','Verificar o motor em oficina; se a luz piscar, parar em segurança.'),
  'P0301': ('Falha de combustão no cilindro 1','priority','Diagnóstico de ignição, combustível e mecânica necessário.'),
}

def evaluate(samples: list[dict], codes: list[str], regime: str, source: str):
    findings = []
    comparable = [s for s in samples if all(isinstance(s.get(x),(int,float)) for x in ('rpm','coolant_c','ltft_pct')) and 650 <= s['rpm'] <= 1050 and 75 <= s['coolant_c'] <= 115]
    if regime == 'warm_idle' and len(comparable) >= 12:
        early = mean(s['ltft_pct'] for s in comparable[:6])
        late = mean(s['ltft_pct'] for s in comparable[-6:])
        delta = late-early
        if late >= 12 and delta >= 5:
            findings.append({'rule_id':'LTFT-TREND','severity':'attention','title':'Correção de combustível em elevação',
                'details':{'early_pct':round(early,2),'late_pct':round(late,2),'delta_pp':round(delta,2),'comparable_samples':len(comparable),
                  'guidance':'Investigar admissão e alimentação em oficina; repetir coleta equivalente após inspeção.',
                  'limitation':'Heurística demonstrativa; não determina defeito nem peça.'}})
        if sum(s.get('coolant_c',0) >= 108 for s in comparable[-6:]) == 6:
            findings.append({'rule_id':'COOLANT-WINDOW','severity':'attention','title':'Temperatura elevada na janela',
                'details':{'last_six_mean_c':round(mean(s['coolant_c'] for s in comparable[-6:]),2),
                  'guidance':'Verificar alertas do painel e manual. Interromper condução caso haja alerta de superaquecimento.',
                  'limitation':'Temperaturas normais variam conforme estratégia térmica e condições.'}})
    for code in sorted(set(codes)):
        title, severity, guide = DTC_GUIDANCE.get(code, ('Código de falha registrado','attention','Confirmar status e freeze frame antes de qualquer intervenção.'))
        findings.append({'rule_id':f'DTC-{code}','severity':severity,'title':f'{code} · {title}',
                         'details':{'code':code,'guidance':guide,'limitation':'DTC isolado não identifica a causa raiz.'}})
    severity_order={'normal':0,'attention':1,'priority':2}
    status=max(['normal']+[f['severity'] for f in findings],key=severity_order.__getitem__)
    if not samples and not codes:
        status='unknown'
    return {'status':status,'findings':findings,'quality':{'total_samples':len(samples),'comparable_samples':len(comparable),
        'ltft_assessed':regime=='warm_idle' and len(comparable)>=12,
        'provenance':source,'data_class':'synthetic' if source=='synthetic' else 'unvalidated_observation'},
        'limitations':['Regras não homologadas por fabricante/modelo.','Ausência de alerta não implica ausência de falhas.','Nenhum comando de escrita ou controle é permitido.']}
