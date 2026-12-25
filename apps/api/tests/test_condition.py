from carscan.demo import samples_for
from carscan.condition import evaluate

def convert(samples):
    return [{k:v for k,v in p.items() if k!='timestamp'} for p in samples]

def test_normal_has_no_findings():
    out=evaluate(convert(samples_for('normal')),[],'warm_idle','synthetic')
    assert out['status']=='normal' and len(out['findings'])==0

def test_trend_needs_equivalent_regime():
    points=convert(samples_for('degradacao'))
    out=evaluate(points,[],'warm_idle','synthetic')
    assert any(f['rule_id']=='LTFT-TREND' for f in out['findings'])
    assert evaluate(points,[],'other','synthetic')['findings']==[]
    assert evaluate(points[:5],[],'warm_idle','synthetic')['quality']['ltft_assessed'] is False

def test_dtc_is_not_cause_assumption():
    out=evaluate([],['P0301'],'warm_idle','csv')
    assert out['status']=='priority'
    assert 'causa raiz' in out['findings'][0]['details']['limitation']
