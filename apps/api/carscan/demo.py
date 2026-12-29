"""Deterministic synthetic sensor series. No physical measurements."""
import math
from datetime import datetime,timedelta,timezone

def samples_for(scenario:str,count:int=40):
    day={'normal':1,'degradacao':8,'falha':15}[scenario]
    t0=datetime(2026,10,day,12,0,tzinfo=timezone.utc)
    points=[]
    for i in range(count):
        phase=i/(count-1)
        wave=math.sin(i*.72)*.4
        ltft=3.3 + wave if scenario=='normal' else 3.5+phase*(13 if scenario=='degradacao' else 18)+wave
        stft=1.8+math.cos(i*.55)*1.1 if scenario=='normal' else 2.7+phase*5+math.cos(i*.6)*1.2
        points.append({'timestamp':(t0+timedelta(seconds=15*i)).replace(tzinfo=None),
         'rpm':round(770+math.sin(i*.92)*18,2), 'coolant_c':round(89+phase*3,2),
         'stft_pct':round(stft,2),'ltft_pct':round(ltft,2),
         'battery_v':round(14.0+math.sin(i*.37)*.08,2),'speed_kmh':0})
    return points
