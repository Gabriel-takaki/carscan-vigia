#!/usr/bin/env python3
"""Explicit opt-in ELM327 Wi-Fi TCP reader to local CarScan API.

Supports only generic Mode 01 live PIDs. Does not clear codes, send
manufacturer-specific diagnostic requests or transmit actuator commands.
This is NOT an iPhone BLE driver or an automotive certified diagnostic tool.
"""
import argparse
import json
import socket
import time
from datetime import datetime, timezone
from urllib.request import Request,urlopen
from urllib.error import HTTPError

READ_SEQUENCE={'010C':'rpm','0105':'coolant_c','0106':'stft_pct','0107':'ltft_pct','0142':'battery_v','010D':'speed_kmh'}
INIT_COMMANDS=('ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0')
ALLOWLIST=frozenset((*INIT_COMMANDS,*READ_SEQUENCE))

class ELMConnection:
    def __init__(self,host,port,timeout=4.0):
        self.host=host;self.port=port;self.timeout=timeout;self.sock=None
    def __enter__(self):
        self.sock=socket.create_connection((self.host,self.port),timeout=self.timeout)
        self.sock.settimeout(self.timeout)
        return self
    def __exit__(self,*_):
        if self.sock:self.sock.close()
    def read(self,command):
        if command not in ALLOWLIST:
            raise ValueError('command denied by static read-only policy')
        self.sock.sendall((command+'\r').encode('ascii'))
        result=bytearray()
        while len(result)<4096:
            byte=self.sock.recv(1)
            if not byte: raise ConnectionError('adapter closed connection')
            result.extend(byte)
            if byte==b'>': return result.decode('ascii','replace')
        raise ValueError('adapter response too large')

def api(base,path,data,token):
    payload=json.dumps(data).encode()
    headers={'Content-Type':'application/json'}
    if token:headers['X-API-Key']=token
    req=Request(base.rstrip('/')+path,data=payload,headers=headers,method='POST')
    try:
        with urlopen(req,timeout=10) as r:
            return json.loads(r.read())
    except HTTPError as error:
        raise RuntimeError(f'API {error.code}: {error.read()[:500].decode()}') from error

def main():
    p=argparse.ArgumentParser(description='CarScan ELM TCP read-only capture')
    p.add_argument('--host',required=True,help='Wi-Fi OBD adapter address')
    p.add_argument('--port',type=int,default=35000)
    p.add_argument('--api',default='http://127.0.0.1:8000')
    p.add_argument('--vehicle-id',required=True)
    p.add_argument('--key',default='',help='Local API key; avoid shell history in production')
    p.add_argument('--seconds',type=int,default=30)
    p.add_argument('--enable-hardware',action='store_true',help='Explicit consent to query the device')
    args=p.parse_args()
    if not args.enable_hardware:
        p.error('hardware disabled by default; pass --enable-hardware after verifying parked vehicle conditions')
    if not 1<=args.seconds<=300:p.error('seconds must be 1..300')
    session=api(args.api,f'/v1/vehicles/{args.vehicle_id}/sessions',
        {'name':'ELM TCP read-only capture','source':'elm','regime':'warm_idle','ac_on':None,
         'notes':'Unverified read-only capture; only collect while safely parked.'},args.key)
    from pathlib import Path
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'apps'/'api'))
    from carscan.obd import decode,OBDDecodeError
    print(f"Session: {session['id']}")
    deadline=time.monotonic()+args.seconds; buffer=[]
    with ELMConnection(args.host,args.port) as elm:
        for c in INIT_COMMANDS:
            print('adapter setup:',c,repr(elm.read(c)[:100]))
        while time.monotonic()<deadline:
            point={'timestamp':datetime.now(timezone.utc).isoformat()}
            for command,field in READ_SEQUENCE.items():
                try:point[field]=decode(command,elm.read(command))['value']
                except (OBDDecodeError,TimeoutError,socket.timeout) as error:
                    print('read unavailable:',command,type(error).__name__)
            if len(point)>1:buffer.append(point)
            time.sleep(.25)
    for i in range(0,len(buffer),300):
        result=api(args.api,f"/v1/sessions/{session['id']}/samples",{'samples':buffer[i:i+300]},args.key)
        print('saved:',result['inserted'])
    print('capture complete, use /v1/sessions/<id>/report to inspect data')

if __name__=='__main__':main()
