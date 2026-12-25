"""Local browser smoke test against a disposable API database."""
import os,subprocess,time,tempfile
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
api=root/'apps/api'
env=dict(os.environ,PYTHONPATH=str(api),CARSCAN_ENV='development',DATABASE_URL='sqlite:///'+str(Path(tempfile.mkdtemp())/'app.db'))
proc=subprocess.Popen(['uvicorn','carscan.main:app','--host','127.0.0.1','--port','18774'],cwd=api,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
try:
    for _ in range(60):
        try:
            with urlopen('http://127.0.0.1:18774/healthz',timeout=.5) as req:
                if req.status==200:break
        except Exception:time.sleep(.2)
    else:raise RuntimeError('server failed to start: '+proc.stderr.read().decode()[-1000:])
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        tab=browser.new_page(viewport={'width':1366,'height':900},accept_downloads=True)
        tab.goto('http://127.0.0.1:18774/',wait_until='networkidle')
        assert tab.locator('#statusText').inner_text()=='Sem alerta'
        tab.locator('#seedButton').click()
        tab.wait_for_function("document.querySelector('#sessionSelect').options.length===3 && !document.querySelector('#seedButton').disabled")
        assert tab.locator('#originText').inner_text()=='Simulada'
        tab.locator('#sessionSelect').select_option(index=1)
        tab.wait_for_function("document.querySelector('#issueCount').textContent==='1'")
        assert tab.locator('#statusText').inner_text()=='Atenção'
        with tab.expect_download() as file_info:tab.locator('#exportButton').click()
        assert file_info.value.suggested_filename.endswith('.json')
        tab.locator('#registerButton').click()
        tab.locator('#inspectionText').fill('Validar admissao com uma oficina')
        tab.locator('#inspectionForm button[type=submit]').click()
        tab.wait_for_function("document.querySelector('#modal').hidden")
        print('SMOKE PASSED: API, seeded SQLite sessions, trend, export, intervention')
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=5)
