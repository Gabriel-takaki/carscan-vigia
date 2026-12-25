from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[2] / 'CarScan_VIGIA_Preview.html'
with sync_playwright() as play:
    browser=play.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    desktop=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
    desktop.set_content(p.read_text(),wait_until='load')
    desktop.wait_for_timeout(1000)
    desktop.screenshot(path=str(p.parent/'carscan_desktop.png'),full_page=True)
    print('desktop title:',desktop.title(), 'h1:',desktop.locator('h1').inner_text(), 'status:',desktop.locator('#statusText').inner_text())
    desktop.locator('#sessionSelect').select_option('degradacao')
    desktop.wait_for_timeout(200)
    print('switch status:',desktop.locator('#statusText').inner_text(),'findings:',desktop.locator('#issueCount').inner_text())
    phone=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
    phone.set_content(p.read_text(),wait_until='load')
    phone.wait_for_timeout(250)
    phone.screenshot(path=str(p.parent/'carscan_mobile.png'),full_page=True)
    print('mobile scrollWidth:',phone.evaluate('document.documentElement.scrollWidth'))
    browser.close()
