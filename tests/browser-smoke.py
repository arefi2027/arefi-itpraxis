import json, pathlib, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html#lab'
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    context=browser.new_context(service_workers='block',accept_downloads=True)
    page=context.new_page()
    page.set_default_timeout(15000)
    errors=[]
    page.on('pageerror',lambda err: errors.append(str(err)))
    page.on('dialog',lambda dialog:dialog.accept())
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function('window.ServerLabApp && window.ArefiBackup')
    page.evaluate("""() => {
      const state=ServerLabApp.state(); state.locale='de'; ServerLabApp.save();
      localStorage.setItem('arefi-ws-course',JSON.stringify({test:{note:'Wiederherstellung prüfen',c:[true]}}));
      localStorage.setItem('arefi-subnet',JSON.stringify({total:9,best:3,streak:1}));
      localStorage.setItem('arefi-cert-name','Test Person');
      localStorage.setItem('arefi-theme','dark');
      localStorage.setItem('foreign-test','untouched');
      ServerLabApp.render();
    }""")
    with page.expect_download() as downloaded:
        page.locator('[data-action=export]').click()
    file=downloaded.value.path()
    payload=json.loads(pathlib.Path(file).read_text())
    assert payload['format']=='arefi-itpraxis-backup'
    assert payload['extra']['arefi-ws-course']['test']['note']=='Wiederherstellung prüfen'
    assert payload['extra']['arefi-subnet']['total']==9
    assert payload['extra']['arefi-cert-name']=='Test Person'
    print('Browser: JSON export includes separate data')
    page.locator('[data-action=reset]').click()
    page.locator('[data-action=confirm-reset]').click()
    assert page.evaluate("localStorage.getItem('arefi-ws-course')") is None
    assert page.evaluate("localStorage.getItem('arefi-cert-name')") is None
    assert page.evaluate("localStorage.getItem('foreign-test')")=='untouched'
    assert page.evaluate("localStorage.getItem('arefi-theme')")=='dark'
    print('Browser: reset clears learning stores, preserves preferences and foreign data')
    page.locator('#import-file').set_input_files({'name':'test-backup.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
    page.wait_for_function("localStorage.getItem('arefi-cert-name') === 'Test Person'")
    assert page.evaluate("JSON.parse(localStorage.getItem('arefi-subnet')).total")==9
    print('Browser: import restores complete backup')
    # Reject an invalid secondary store without changing either current state.
    invalid={**payload, 'extra':{'foreign-test':'overwrite'}}
    page.locator('#import-file').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(invalid).encode()})
    page.wait_for_function("document.querySelector('#toast').textContent.includes('gültige Sicherungsdatei')")
    assert page.evaluate("localStorage.getItem('foreign-test')")=='untouched'
    assert page.evaluate("JSON.parse(localStorage.getItem('arefi-subnet')).total")==9
    print('Browser: invalid backup rejected without changing existing data')
    old=payload['state']; old['locale']='en'
    page.locator('#import-file').set_input_files({'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(old).encode()})
    page.wait_for_function("window.ServerLabApp.state().locale === 'en'")
    assert page.evaluate("JSON.parse(localStorage.getItem('arefi-subnet')).total")==9
    print('Browser: legacy import preserves secondary progress')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("window.ServerLabApp && window.ServerLabApp.state().locale === 'en'")
    assert page.evaluate("JSON.parse(localStorage.getItem('arefi-subnet')).total")==9
    assert not errors,errors
    print('Browser: progress persists after reload; no JavaScript page errors')
    browser.close()
server.shutdown()
