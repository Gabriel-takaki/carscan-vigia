import pytest
from carscan.obd import decode, OBDDecodeError

@pytest.mark.parametrize('command,raw,expected',[
 ('010C','41 0C 1A F8 >',1726.0),
 ('010C','410C1AF8\r>',1726.0),
 ('010C','410C1AF8 >',1726.0),
 ('0105','410580\r>',88),
 ('010C','7E804410C1AF8\r>',1726.0),
 ('010C','18DAF110 04 41 0C 1A F8',1726.0),
 ('010C','7E8 04 41 0C 1A F8 00 00 >',1726.0),
 ('0105','41 05 80',88),
 ('0107','41 07 9A',20.312),
 ('010D','41 0D 3C',60),
 ('0142','41 42 36 B0',14.0),
])
def test_supported_reads(command,raw,expected):
    assert decode(command,raw)['value'] == expected

def test_dtc_mode03():
    assert decode('03','43 01 71 03 01 00 00')['codes']==['P0171','P0301']

def test_unsafe_and_ambiguous_rejected():
    for command in ('04','08','22F190','2EF190','3101','1003','ATSH7E0'):
        with pytest.raises(OBDDecodeError):decode(command,'OK')
    with pytest.raises(OBDDecodeError):decode('010C','NO DATA')
    with pytest.raises(OBDDecodeError):decode('010C','41 0C 1A')
    with pytest.raises(OBDDecodeError):decode('03','43 01 71 03')
