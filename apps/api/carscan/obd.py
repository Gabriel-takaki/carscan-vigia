"""Clean-room ELM327 Mode 01 and single-frame Mode 03 read-only decoder.

No raw command execution or arbitrary ECU access. Multi-frame responses are
intentionally rejected; do not treat an incomplete response as a healthy ECU.
"""
import re
from dataclasses import dataclass

@dataclass(frozen=True)
class Pid:
    field: str
    unit: str
    count: int

PIDS = {
 '0104': Pid('engine_load_pct','%',1),
 '0105': Pid('coolant_c','C',1),
 '0106': Pid('stft_pct','%',1),
 '0107': Pid('ltft_pct','%',1),
 '010B': Pid('map_kpa','kPa',1),
 '010C': Pid('rpm','rpm',2),
 '010D': Pid('speed_kmh','km/h',1),
 '010F': Pid('intake_c','C',1),
 '0111': Pid('throttle_pct','%',1),
 '0142': Pid('module_v','V',2),
}
READ_COMMANDS = frozenset((*PIDS.keys(),'03'))
ERROR_MARKERS = ('NO DATA','UNABLE TO CONNECT','STOPPED','BUS ERROR','CAN ERROR','DATA ERROR','ERROR','?')

class OBDDecodeError(ValueError):
    pass

def _lines(raw: str, command: str) -> list[list[int]]:
    raw = raw.upper().replace('\r','\n')
    if any(marker in raw for marker in ERROR_MARKERS):
        raise OBDDecodeError('adapter reported no usable data')
    lines = []
    for part in raw.split('\n'):
        part = part.strip().rstrip('>').strip()
        if not part:
            continue
        if re.sub(r'\s','',part) == command:
            continue
        # Headers: 7E8 04 41 0C ... or 7E8: 04 41 0C ...
        part = re.sub(r'^(?:[0-9A-F]{3}|[0-9A-F]{8})(?:\s*:\s*|\s+)','',part)
        # Some adapters prefix an indexed line as 0: / 1:
        part = re.sub(r'^[0-9A-F]:\s*','',part)
        compact = re.sub(r'\s+','',part)
        # ATS0 omits spaces. A compact 11-bit CAN header adds three
        # hex digits; a headerless reply always contains whole bytes.
        if re.fullmatch(r'[0-7][0-9A-F]{2}(?:[0-9A-F]{2})+', compact):
            compact = compact[3:]
        if not re.fullmatch(r'[0-9A-F]+',compact or 'X') or len(compact)%2:
            continue
        values = bytes.fromhex(compact)
        lines.append(list(values))
    return lines

def _payloads(raw: str, command: str, service: int, pid: int | None):
    for line in _lines(raw,command):
        # CAN single frame: leading PCI indicates length (0 to 7)
        if line and 0 < line[0] <= 7 and len(line) >= line[0]+1:
            line = line[1:line[0]+1]
        # Do not interpret transport-layer multi-frame start frames.
        if line and line[0] >> 4 in (1,2,3) and line[0] not in (0x41,0x43):
            continue
        marker = [service] + ([pid] if pid is not None else [])
        for idx in range(len(line)-len(marker)+1):
            if line[idx:idx+len(marker)] == marker:
                yield line[idx+len(marker):]

def decode(command: str, response: str) -> dict:
    command = command.replace(' ','').upper()
    if command not in READ_COMMANDS:
        raise OBDDecodeError('command denied: allowlisted read-only services only')
    if command == '03':
        for payload in _payloads(response,command,0x43,None):
            if not payload:
                return {'command':'03','codes':[]}
            # Some adapters include a count byte before DTC bytes; only use
            # unequivocal even-length pairs. Otherwise report unsupported.
            if len(payload)%2:
                raise OBDDecodeError('ambiguous or truncated Mode 03 response')
            codes = []
            for a,b in zip(payload[::2],payload[1::2]):
                if a == b == 0:
                    continue
                family = 'PCBU'[a>>6]
                codes.append(f'{family}{(a>>4)&3}{a&15:X}{b>>4:X}{b&15:X}')
            return {'command':'03','codes':codes}
        raise OBDDecodeError('no complete Mode 03 response')
    spec=PIDS[command]
    pid=int(command[-2:],16)
    for data in _payloads(response,command,0x41,pid):
        if len(data) < spec.count:
            continue
        a=data[0]; b=data[1] if len(data)>1 else 0
        if command in ('0104','0111'): value = a*100/255
        elif command in ('0105','010F'): value = a-40
        elif command in ('0106','0107'): value = (a-128)*100/128
        elif command == '010B': value=a
        elif command == '010C': value=(a*256+b)/4
        elif command == '010D': value=a
        elif command == '0142': value=(a*256+b)/1000
        else: raise AssertionError('unreachable')
        return {'command':command,'field':spec.field,'unit':spec.unit,'value':round(value,3)}
    raise OBDDecodeError('no complete response for requested PID')
