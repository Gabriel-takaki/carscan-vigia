#!/usr/bin/env python3
"""Import a normalized OBD2 CSV into the local API.

Expected headers: timestamp,rpm,coolant_c,stft_pct,ltft_pct,battery_v,speed_kmh
All sensor columns optional, timestamp mandatory, ISO UTC timestamps required.
Proprietary app CSV mappings must be reviewed manually, not guessed.
"""
import argparse,csv,json
from urllib.request import Request,urlopen

def post(base,path,data,key):
    headers={'Content-Type':'application/json'}
    if key:headers['X-API-Key']=key
    req=Request(base.rstrip('/')+path,data=json.dumps(data).encode(),headers=headers,method='POST')
    with urlopen(req,timeout=15) as r:return json.loads(r.read())

def main():
    p=argparse.ArgumentParser()
    p.add_argument('file')
    p.add_argument('--vehicle-id',required=True)
    p.add_argument('--api',default='http://127.0.0.1:8000')
    p.add_argument('--key',default='')
    p.add_argument('--name',default='CSV import')
    p.add_argument('--regime',choices=['warm_idle','cold_idle','other'],default='other')
    args=p.parse_args()
    allowed=('rpm','coolant_c','stft_pct','ltft_pct','battery_v','speed_kmh')
    with open(args.file,encoding='utf-8-sig',newline='') as f:
        raw=list(csv.DictReader(f))
    if not raw:raise ValueError('CSV empty')
    samples=[]
    for row in raw:
        point={'timestamp':row['timestamp']}
        for name in allowed:
            if row.get(name) not in (None,''):point[name]=float(row[name])
        samples.append(point)
    session=post(args.api,f'/v1/vehicles/{args.vehicle_id}/sessions',{'name':args.name,'source':'csv','regime':args.regime,'ac_on':None,'notes':'Imported data; original file must be kept for provenance.'},args.key)
    for i in range(0,len(samples),300):
        out=post(args.api,f"/v1/sessions/{session['id']}/samples",{'samples':samples[i:i+300]},args.key)
        print('received:',out)
    print('session:',session['id'])
if __name__=='__main__':main()
