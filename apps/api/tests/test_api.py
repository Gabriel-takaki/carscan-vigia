from datetime import datetime,timedelta,timezone

def test_end_to_end(client):
    v=client.post('/v1/vehicles',json={'label':'Veiculo de teste','make':'VW','model':'Polo','year':2026})
    assert v.status_code==201,v.text
    vid=v.json()['id']
    s=client.post(f'/v1/vehicles/{vid}/sessions',json={'name':'Marcha lenta','source':'manual','regime':'warm_idle','ac_on':False})
    assert s.status_code==201,s.text
    sid=s.json()['id']; start=datetime(2026,12,25,tzinfo=timezone.utc)
    samples=[{'timestamp':(start+timedelta(seconds=i)).isoformat(), 'rpm':780,'coolant_c':91,'ltft_pct':4+i*.9,'stft_pct':1.5,'battery_v':14} for i in range(25)]
    one=client.post(f'/v1/sessions/{sid}/samples',json={'samples':samples})
    assert one.status_code==200,one.text
    assert one.json()['inserted']==25
    two=client.post(f'/v1/sessions/{sid}/samples',json={'samples':samples})
    assert two.status_code==200 and two.json()['duplicates']==25
    assert client.post(f'/v1/sessions/{sid}/dtcs',json={'code':'P0171'}).status_code==200
    result=client.post(f'/v1/sessions/{sid}/evaluate').json()
    assert result['status']=='attention'
    assert {x['rule_id'] for x in result['findings']}=={'LTFT-TREND','DTC-P0171'}
    assert len(client.get(f'/v1/sessions/{sid}/report').json()['samples'])==25
    assert len(client.get('/v1/audit').json())>0
    r=client.post('/v1/interventions',json={'vehicle_id':vid,'session_id':sid,'description':'Verificar admissao em oficina'})
    assert r.status_code==201
    assert client.patch(f"/v1/interventions/{r.json()['id']}",json={'status':'verified'}).status_code==409

def test_malformed_rejected_and_no_unsafe_commands(client):
    assert client.post('/v1/obd/decode',json={'command':'04','response':'OK'}).status_code==422
    assert client.post('/v1/obd/decode',json={'command':'010C','response':'41 0C 1A F8'}).json()['value']==1726
    assert client.post('/v1/vehicles',json={'label':'x','make':'x','model':'x','year':2026,'injection':'bad'}).status_code==422
    assert client.post('/v1/sessions/missing/samples',json={'samples':[]}).status_code in (404,422)

def test_synthetic_seed_explicit(client):
    payload=client.post('/v1/demo/seed')
    assert payload.status_code==200,payload.text
    p=payload.json()
    assert p['disclaimer'].startswith('ALL DEMO')
    sess=p['sessions'][1]['id']
    outcome=client.post(f'/v1/sessions/{sess}/evaluate').json()
    assert outcome['quality']['provenance']=='synthetic'
    assert outcome['status']=='attention'

def test_comparison_requires_same_conditions(client):
    p=client.post('/v1/demo/seed').json()
    vid=p['vehicle']['id']
    a,b=p['sessions'][:2]
    r=client.get(f"/v1/vehicles/{vid}/compare?left={a['id']}&right={b['id']}")
    assert r.status_code==200 and r.json()['comparable'] is True
