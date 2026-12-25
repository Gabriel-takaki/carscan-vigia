"""CarScan / VIGIA local research API. Fail-closed write policy at vehicle boundary."""
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated
from fastapi import FastAPI, Depends, HTTPException, Header, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from .db import Base, engine, get_db
from .models import Vehicle, CaptureSession, TelemetrySample, FaultCode, Evidence, Intervention, CaptureArtifact, AuditEvent
from .schemas import VehicleIn, SessionIn, SampleBatch, FaultIn, InterventionIn, InterventionStatus, ArtifactIn, DecodeIn
from .condition import evaluate
from .obd import READ_COMMANDS, OBDDecodeError, decode

APP_ENV=os.getenv('CARSCAN_ENV','development')
API_KEY=os.getenv('CARSCAN_API_KEY','')
if APP_ENV == 'production' and len(API_KEY) < 24:
    raise RuntimeError('CARSCAN_API_KEY (>=24 chars) is mandatory in production')
app=FastAPI(title='CarScan Condition API', version='0.2.0',
            description='Local-first research API; generic OBD2, read-only. Not an automotive safety system.',
            docs_url='/docs' if APP_ENV!='production' else None, redoc_url=None)
Base.metadata.create_all(bind=engine)  # Development bootstrap; use Alembic for deployed upgrades.

@app.middleware('http')
async def body_limit(request:Request, call_next):
    if request.headers.get('content-length'):
        try:
            if int(request.headers['content-length']) > 1024*1024:
                return JSONResponse({'detail':'payload too large'},status_code=413)
        except ValueError:
            return JSONResponse({'detail':'invalid content-length'},status_code=400)
    return await call_next(request)

def require_auth(x_api_key:Annotated[str|None,Header(alias='X-API-Key')]=None):
    if APP_ENV=='production' and (not x_api_key or not __import__('hmac').compare_digest(x_api_key,API_KEY)):
        raise HTTPException(401,'invalid API key')

Protected = Depends(require_auth)
Database = Annotated[Session, Depends(get_db)]

def need(db:Session, model, id:str):
    obj=db.get(model,id)
    if obj is None: raise HTTPException(404,'not found')
    return obj

def audit(db:Session, action:str, object_id:str, payload:dict):
    """Best-effort hash chain for local review; not tamper-proof/multiwriter-safe."""
    tail=db.scalars(select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(1)).first()
    prev=tail.entry_hash if tail else '0'*64
    digest=hashlib.sha256(json.dumps(payload,sort_keys=True,default=str,separators=(',',':')).encode()).hexdigest()
    entry=hashlib.sha256(f'{prev}:{action}:{object_id}:{digest}'.encode()).hexdigest()
    db.add(AuditEvent(action=action,object_id=object_id,payload_hash=digest,previous_hash=prev,entry_hash=entry))

def vehicle_out(v):
    return {'id':v.id,'label':v.label,'make':v.make,'model':v.model,'year':v.year,'engine':v.engine,'created_at':v.created_at}

def session_out(s):
    return {'id':s.id,'vehicle_id':s.vehicle_id,'name':s.name,'source':s.source,'regime':s.regime,'ac_on':s.ac_on,'notes':s.notes,'created_at':s.created_at}

def telemetry(db,session_id):
    samples=db.scalars(select(TelemetrySample).where(TelemetrySample.session_id==session_id).order_by(TelemetrySample.timestamp).limit(20000)).all()
    return [{'timestamp':s.timestamp.isoformat()+'Z' if s.timestamp.tzinfo is None else s.timestamp.isoformat(),
             **{key:getattr(s,key) for key in ('rpm','coolant_c','stft_pct','ltft_pct','battery_v','speed_kmh')}} for s in samples]

@app.get('/healthz')
def health(): return {'status':'ok','version':'0.2.0','mode':APP_ENV}

@app.get('/v1/capabilities',dependencies=[Protected])
def capabilities():
    return {'write_commands_supported':False,'vehicle_control_supported':False,'supported_read_commands':sorted(READ_COMMANDS),
            'supported_modules':['generic emissions/motor OBD2'], 'platform':'local research', 'hardware_connected':False}

@app.post('/v1/obd/decode',dependencies=[Protected])
def decode_obd(body:DecodeIn):
    try: return decode(body.command,body.response)
    except OBDDecodeError as exc: raise HTTPException(422,str(exc)) from exc

@app.post('/v1/vehicles',status_code=201,dependencies=[Protected])
def create_vehicle(body:VehicleIn,db:Database):
    v=Vehicle(**body.model_dump());db.add(v);db.flush()
    audit(db,'vehicle.created',v.id,{'make':v.make,'model':v.model,'year':v.year})
    db.commit();return vehicle_out(v)

@app.get('/v1/vehicles',dependencies=[Protected])
def list_vehicles(db:Database):
    return [vehicle_out(v) for v in db.scalars(select(Vehicle).order_by(Vehicle.created_at.desc()).limit(100)).all()]

@app.post('/v1/vehicles/{vehicle_id}/sessions',status_code=201,dependencies=[Protected])
def create_capture(vehicle_id:str,body:SessionIn,db:Database):
    need(db,Vehicle,vehicle_id)
    s=CaptureSession(vehicle_id=vehicle_id,**body.model_dump());db.add(s);db.flush()
    audit(db,'session.created',s.id,{'vehicle_id':vehicle_id,'source':s.source,'regime':s.regime})
    db.commit();return session_out(s)

@app.get('/v1/vehicles/{vehicle_id}/sessions',dependencies=[Protected])
def list_sessions(vehicle_id:str,db:Database):
    need(db,Vehicle,vehicle_id)
    return [session_out(s) for s in db.scalars(select(CaptureSession).where(CaptureSession.vehicle_id==vehicle_id).order_by(CaptureSession.created_at.desc()).limit(100)).all()]

@app.post('/v1/sessions/{session_id}/samples',dependencies=[Protected])
def add_samples(session_id:str,body:SampleBatch,db:Database):
    s=need(db,CaptureSession,session_id)
    new={p.timestamp.replace(tzinfo=None):p for p in body.samples}
    if len(new)!=len(body.samples):raise HTTPException(422,'duplicate timestamps within batch')
    dates=list(new)
    existing=db.scalars(select(TelemetrySample).where(TelemetrySample.session_id==s.id,TelemetrySample.timestamp.in_(dates))).all()
    for old in existing:
        if old.timestamp in new:
            value=new.pop(old.timestamp)
            for field in ('rpm','coolant_c','stft_pct','ltft_pct','battery_v','speed_kmh'):
                if getattr(old,field)!=getattr(value,field):
                    raise HTTPException(409,'timestamp collision with different sensor values')
    for timestamp, point in new.items():
        fields=point.model_dump(exclude={'timestamp'})
        db.add(TelemetrySample(session_id=s.id,timestamp=timestamp,provenance=s.source,**fields))
    audit(db,'samples.received',s.id,{'count':len(new),'timestamps':sorted(str(t) for t in new)})
    try:db.commit()
    except IntegrityError as exc:
        db.rollback();raise HTTPException(409,'concurrent timestamp conflict') from exc
    return {'inserted':len(new),'duplicates':len(existing),'total':db.scalar(select(func.count(TelemetrySample.id)).where(TelemetrySample.session_id==s.id))}

@app.get('/v1/sessions/{session_id}/samples',dependencies=[Protected])
def get_samples(session_id:str,db:Database):
    need(db,CaptureSession,session_id)
    return telemetry(db,session_id)

@app.post('/v1/sessions/{session_id}/dtcs',dependencies=[Protected])
def add_fault(session_id:str,body:FaultIn,db:Database):
    need(db,CaptureSession,session_id)
    existing=db.scalars(select(FaultCode).where(FaultCode.session_id==session_id,FaultCode.code==body.code)).first()
    if existing:return {'code':existing.code,'state':existing.state,'created':False}
    db.add(FaultCode(session_id=session_id,**body.model_dump()))
    audit(db,'dtc.recorded',session_id,body.model_dump())
    db.commit();return {'code':body.code,'state':body.state,'created':True}

@app.post('/v1/sessions/{session_id}/artifacts',status_code=201,dependencies=[Protected])
def attach_metadata(session_id:str,body:ArtifactIn,db:Database):
    need(db,CaptureSession,session_id)
    obj=CaptureArtifact(session_id=session_id,**body.model_dump());db.add(obj);db.flush()
    audit(db,'artifact.metadata_recorded',obj.id,{'session_id':session_id,'kind':obj.kind,'sha256':obj.sha256})
    db.commit();return {'id':obj.id,'kind':obj.kind,'sha256':obj.sha256,'bytes_uploaded':0}

@app.post('/v1/sessions/{session_id}/evaluate',dependencies=[Protected])
def evaluate_session(session_id:str,db:Database):
    s=need(db,CaptureSession,session_id)
    observations=telemetry(db,session_id)
    dtcs=[x.code for x in db.scalars(select(FaultCode).where(FaultCode.session_id==session_id)).all()]
    result=evaluate(observations,dtcs,s.regime,s.source)
    # Evidence is rederived from the data on every evaluation, avoiding stale/duplicate findings.
    for prior in db.scalars(select(Evidence).where(Evidence.session_id==session_id)).all():db.delete(prior)
    for entry in result['findings']:
        db.add(Evidence(session_id=session_id,**entry))
    audit(db,'session.evaluated',session_id,{'status':result['status'],'rules':[f['rule_id'] for f in result['findings']]})
    db.commit()
    return {'session':session_out(s),**result}

@app.get('/v1/sessions/{session_id}/report',dependencies=[Protected])
def report(session_id:str,db:Database):
    s=need(db,CaptureSession,session_id)
    v=need(db,Vehicle,s.vehicle_id)
    points=telemetry(db,session_id)
    dtcs=[{'code':c.code,'state':c.state} for c in db.scalars(select(FaultCode).where(FaultCode.session_id==session_id)).all()]
    return {'session':session_out(s),'vehicle':vehicle_out(v),'samples':points,'dtcs':dtcs,
            'analysis':evaluate(points,[d['code'] for d in dtcs],s.regime,s.source),
            'artifacts':[{'kind':a.kind,'sha256':a.sha256,'description':a.description} for a in db.scalars(select(CaptureArtifact).where(CaptureArtifact.session_id==session_id)).all()]}

@app.get('/v1/vehicles/{vehicle_id}/compare',dependencies=[Protected])
def compare(vehicle_id:str,left:str,right:str,db:Database):
    need(db,Vehicle,vehicle_id)
    a=need(db,CaptureSession,left);b=need(db,CaptureSession,right)
    if a.vehicle_id!=vehicle_id or b.vehicle_id!=vehicle_id: raise HTTPException(400,'sessions must belong to vehicle')
    if a.regime!=b.regime or a.ac_on!=b.ac_on:
        return {'comparable':False,'reason':'operating regime or A/C state differ','left':left,'right':right}
    def avg(session_id,field):
        pts=telemetry(db,session_id)
        valid=[p[field] for p in pts if p[field] is not None and 650<= (p['rpm'] or 0) <=1050 and 75<=(p['coolant_c'] or 0)<=115]
        return round(sum(valid)/len(valid),3) if len(valid)>=12 else None
    if a.regime!='warm_idle':return {'comparable':False,'reason':'only warm_idle currently supported'}
    data={key:{'left':avg(a.id,key),'right':avg(b.id,key)} for key in ('ltft_pct','stft_pct','rpm','coolant_c')}
    if any(x['left'] is None or x['right'] is None for x in data.values()):
        return {'comparable':False,'reason':'insufficient comparable valid samples'}
    return {'comparable':True,'label':'descriptive comparison; not failure prediction','metrics':data}

@app.post('/v1/interventions',status_code=201,dependencies=[Protected])
def create_intervention(body:InterventionIn,db:Database):
    need(db,Vehicle,body.vehicle_id)
    if body.session_id:
        s=need(db,CaptureSession,body.session_id)
        if s.vehicle_id!=body.vehicle_id: raise HTTPException(400,'session/vehicle mismatch')
    obj=Intervention(**body.model_dump());db.add(obj);db.flush()
    audit(db,'intervention.created',obj.id,{'vehicle_id':body.vehicle_id,'session_id':body.session_id})
    db.commit();return {'id':obj.id,'status':obj.status}

@app.patch('/v1/interventions/{id}',dependencies=[Protected])
def update_intervention(id:str,body:InterventionStatus,db:Database):
    obj=need(db,Intervention,id)
    allowed={'planned':{'completed','cancelled'},'completed':{'verified'},'cancelled':set(),'verified':set()}
    if body.status not in allowed[obj.status]: raise HTTPException(409,'invalid status transition')
    obj.status=body.status;audit(db,'intervention.updated',id,{'status':obj.status});db.commit()
    return {'id':id,'status':obj.status}

@app.get('/v1/vehicles/{vehicle_id}/interventions',dependencies=[Protected])
def interventions(vehicle_id:str,db:Database):
    need(db,Vehicle,vehicle_id)
    return [{'id':i.id,'status':i.status,'description':i.description,'session_id':i.session_id,'created_at':i.created_at}
        for i in db.scalars(select(Intervention).where(Intervention.vehicle_id==vehicle_id).order_by(Intervention.created_at.desc()).limit(100)).all()]

@app.get('/v1/audit',dependencies=[Protected])
def audit_tail(db:Database):
    return [{'seq':e.seq,'action':e.action,'object_id':e.object_id,'previous_hash':e.previous_hash,'entry_hash':e.entry_hash}
        for e in db.scalars(select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(100)).all()]

# Explicit synthetic fixture generator, disabled in production.
@app.post('/v1/demo/seed',dependencies=[Protected])
def seed_demo(db:Database):
    if APP_ENV=='production':raise HTTPException(404,'disabled')
    from .demo import samples_for
    v=Vehicle(label='Polo · laboratório',make='Volkswagen',model='Polo',year=2026)
    db.add(v);db.flush()
    sessions=[]
    for scenario in ('normal','degradacao','falha'):
        s=CaptureSession(vehicle_id=v.id,name={'normal':'Referência','degradacao':'Tendência','falha':'Falha simulada'}[scenario],
            source='synthetic',regime='warm_idle',ac_on=False,notes='Dados sintéticos para teste da pipeline; não coletados em um veículo.')
        db.add(s);db.flush()
        for sample in samples_for(scenario):
            db.add(TelemetrySample(session_id=s.id,provenance='synthetic',**sample))
        if scenario=='falha':
            db.add(FaultCode(session_id=s.id,code='P0171',state='stored'))
        sessions.append({'id':s.id,'name':s.name,'scenario':scenario})
    audit(db,'demo.seed',v.id,{'count':3,'data_class':'synthetic'})
    db.commit();return {'vehicle':vehicle_out(v),'sessions':sessions,'disclaimer':'ALL DEMO TELEMETRY IS SYNTHETIC'}

WEB_DIR=Path(__file__).resolve().parents[2]/'web'
app.mount('/assets',StaticFiles(directory=WEB_DIR),name='web-assets')
@app.get('/',include_in_schema=False)
def index():return FileResponse(WEB_DIR/'index.html')
