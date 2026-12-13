"""Browser journeys for the static Amplify build. Uses isolated local browser profiles only."""
from pathlib import Path
import os, sys, tempfile, subprocess, time, traceback, json, re
from playwright.sync_api import sync_playwright, expect
from PIL import Image
import zxingcpp
root=Path.cwd()
port=os.environ.get('QA_PORT','4298')
url='http://127.0.0.1:'+port+'/'
all_errors=[]; successes=[]
def act(k):
 s='[data-act="'+k+'"]:visible'
 return (p.locator('dialog[open] ') if p.locator('dialog[open]').count() else p).locator(s).first
def click(*args):
 for k in args:act(k).click()
def tour(*args):
 for k in args:p.locator('[data-do="'+k+'"]:visible').first.click()
def val(k,v):p.locator('#'+k).fill(v)
def choose(k,v):p.locator('#'+k).select_option(v)
def inp(k):return p.locator('#'+k).input_value()
def txt(k='body'):return p.locator(k).inner_text()
def state():return p.evaluate("JSON.parse(localStorage.getItem('rainout-relay-venue-2')).data")
def groups():return p.evaluate("JSON.parse(localStorage.getItem('relay-groups-v2'))")
def file(page,hit,name):
 with page.expect_download() as download:hit()
 target=Path(folder)/name;download.value.save_as(target)
 return target
def keyboard(id,n):
 for _ in range(abs(n)):p.locator('#'+id).press('ArrowDown' if n>0 else 'ArrowUp')
def role(id):click('switcher','assume:'+id)
def full():
 assert '15 bookings' in txt() and len(state()['bookings'])==32
 home=inp('jumpdate'); click('next');assert inp('jumpdate')!=home
 click('prev');assert inp('jumpdate')==home
 click('view:week');assert p.locator('.vday').count()==7
 click('day:'+home);assert '15 bookings' in txt()
 click('filter:Indoor'); assert not act('book:b0').count() and act('book:b12').count()
 click('filter:Courts');choose('sportfilter','Tennis');assert act('book:b7').count()
 choose('sportfilter','');click('filter:All','manage','favmanage:birch','close','filter:Stars')
 assert act('book:b10').count() and not act('book:b0').count()
 p.reload();click('filter:Stars');assert act('book:b10').count()
 click('filter:All','today');assert inp('jumpdate')==home
def indoor():
 click('find');choose('fsport','Tennis');choose('fwhere','Indoor only');val('ftime','14:00')
 assert '2:35 PM' in txt('#found')
 click('take:0');assert inp('vplace')=='birch' and '2:35 PM' in txt('#vwhy')
 click('savebooking');assert 'name' in txt('#feedback')
 val('vtitle','Summer 🎾');choose('vrepeat','3');assert '3 of 3' in txt('#vseries')
 click('savebooking');p.reload()
 series=[x for x in state()['bookings'] if x['title']=='Summer 🎾']
 assert len(series)==3 and series[0]['start']==875
 click('book:'+series[0]['id']);val('vtitle','Singles');click('savebooking')
 assert len([x for x in state()['bookings'] if x['title']=='Singles'])==1
 click('book:'+series[0]['id'],'cancelbook','futurecancel');assert len(state()['bookings'])==32
 click('undo');assert len(state()['bookings'])==35
def conflicts():
 click('book:b0');choose('vplace','maple');val('vtags','Academy')
 assert act('savebooking').is_enabled()
 val('vtags','Thunder');assert act('savebooking').is_disabled() and 'Shared' in txt('#vwhy')
 click('soon');assert act('savebooking').is_enabled()
 click('close','new');val('vtitle','Wait test');choose('vplace','oak');val('vlength','180')
 assert act('savebooking').is_disabled();click('queue')
 assert len(state()['queue'])==1
 click('inbox','offer:'+state()['queue'][0]['id'],'soon','savebooking')
 assert len(state()['queue'])==0 and any(x['title']=='Wait test' for x in state()['bookings'])
def recurrence():
 click('find');choose('fsport','Basketball');val('ftime','17:30');click('take:0')
 val('vtitle','Wednesday');choose('vrepeat','8');val('vlength','90')
 assert 'weekly dates available' in txt('#vseries')
 click('close','new');choose('vsport','Tennis');choose('vplace','cedar');val('vtitle','Visitors');val('vlength','120')
 assert act('inside').count();click('inside');assert inp('vplace')=='birch'
 click('close','new');val('vtitle','Weekly games');choose('vplace','oak');val('vlength','150');choose('vrepeat','3')
 assert act('savebooking').is_disabled() and p.locator('#skip').count()
 p.check('#skip');click('savebooking');assert len([x for x in state()['bookings'] if x['title']=='Weekly games'])==2
def weather():
 orig=state();click('weather');val('impactend','08:00');assert act('compare').is_disabled()
 click('fullday');assert 'bookings affected' in txt('#impactline')
 val('impactstart','09:00');click('delay:120');val('wnote','Check in at the gate')
 click('compare','option:1');assert '505 min' in txt('#planresult')
 click('option:2');assert '5,760' in txt('#planresult')
 click('option:3');assert '5 pending' in txt('#planresult')
 click('revise');assert inp('wnote')=='Check in at the gate'
 click('compare','option:0');assert '225 fewer' in txt('#planresult')
 click('apply');choose('aud','1');assert 'Falcons' in inp('msgbody') and 'Comets' not in inp('msgbody')
 path=file(p,lambda:click('savetext'),'message.txt');assert path.read_text()==inp('msgbody')
 click('copytext');p.wait_for_function("""()=>document.querySelector('#clip')||document.querySelector('#feedback')?.innerText.includes('Copied')""");assert 'Copied' in txt('#feedback') or p.locator('#clip').count()
 click('close','log','message:0');assert 'Check in' in inp('msgbody')
 click('close','qr');assert 'Weather delay' in scan()
 assert '<svg' in file(p,lambda:click('saveqr'),'status.svg').read_text()
 click('close','hold:'+state()['holds'][0]['id'],'reopen');assert len(state()['holds'])==0
 click('undo','undo');assert orig==state()
def scan():
 pic=Path(folder)/'code.png';p.locator('.qrbox').screenshot(path=pic)
 return zxingcpp.read_barcode(Image.open(pic)).text
def hold():
 click('weather','compare','option:3','apply','close','inbox','book:b0')
 assert act('savebooking').is_disabled()
 click('soon','savebooking');p.reload();assert sum(bool(x.get('pending')) for x in state()['bookings'])==4
def filters():
 if not act('guest').count(): click('menu')
 click('guest');choose('which','birch');assert 'Tennis lessons' in txt('#public') and 'Falcons' not in txt('#public')
 ics=file(p,lambda:click('ics'),'test.ics').read_text();assert ics.count('BEGIN:VEVENT')==2 and 'Coach May' not in ics
 visit=file(p,lambda:click('snapshot'),'visit.html')
 v=p.context.new_page();v.on('pageerror',lambda e:errors.append(str(e)));v.goto(visit.as_uri());v.set_default_timeout(2500)
 v.locator('[data-free]').first.click();v.fill('#title','Visiting team');v.fill('#len','1440');assert v.is_disabled('#save')
 v.fill('#len','60');req=file(v,lambda:v.click('#save'),'request.json');v.close()
 click('close','inbox');p.set_input_files('#requestfile',req);click('checknew','savebooking')
 assert any(x['title']=='Visiting team' for x in state()['bookings'])
 click('inbox');p.set_input_files('#requestfile',req);expect(act('checknew')).to_contain_text('another opening')
 click('standby');assert len(state()['queue'])==1
 click('inbox','drop:'+state()['queue'][0]['id']);assert not state()['queue']
def admin():
 click('people','addroom');val('roomname','New juniors');p.check('.assignlist input[value=b0]');click('storegroup','adduser')
 val('username','Test coach');choose('urole','Coach');p.check('.assignlist input[value=soccer]');click('storeuser')
 assert 'team' in txt('#feedback')
 p.check('.assignlist input[value=falcons]');click('storeuser','close')
 u=next(u for u in groups()['users'] if u['name']=='Test coach')
 role(u['id']);assert act('adjust:b0').count() and not act('adjust:b1').count()
 role('owner');click('people','edituser:'+u['id'],'revoke','confirmrevoke','audit')
 assert 'Revoked' in txt('dialog');assert not any(x['id']==u['id'] for x in groups()['users'])
def roles():
 role('admin');assert act('adjust:b4').count() and not act('adjust:b7').count()
 role('coach');click('adjust:b0');assert act('savemove').is_disabled()
 choose('memberplace','maple');click('savemove')
 role('parent');assert not p.locator('[data-act^="adjust:"]').count()
 choose('memberfilter','falcons');assert p.locator('.memberrow').count()==1
 click('alerts');assert 'Maple' in txt('.recents');p.check('#notifyemail');click('savealerts','alerts');assert p.is_checked('#notifyemail')
 click('close','talk');val('body','Group test');click('sendpost');choose('recipient','coach');val('body','Just for you');click('sendpost');assert 'Just for you' in txt('#feed')
 click('close');role('other');click('talk');assert 'Group test' in txt('#feed') and 'Just for you' not in txt('#feed')
 click('close');role('coach');click('talk');choose('recipient','parent');assert 'Just for you' in txt('#feed')
 click('mute');assert 'blocked' in txt('dialog');click('mute','close')
 role('outside');assert 'Falcons' not in txt() and 'Alerts ·' not in txt()
def undo_assignment():
 click('book:b0','cancelbook','onecancel','undo');assert act('book:b0').count()
 role('other');assert 'Falcons vs Foxes' in txt(), 'Undo lost team assignment'
def draft():
 role('parent');click('talk');choose('recipient','coach');val('body','Keep this draft');click('refreshchat')
 assert inp('body')=='Keep this draft','Manual refresh lost unsent message'
def backup():
 data=state();backup=file(p,lambda:click('export'),'today.json')
 click('menu','createpark');val('parkname','Second Park');val('spname','East')
 click('storespace','addspace');val('spname','East');click('storespace');assert 'unique' in txt('#feedback')
 val('spname','West');choose('spindoor','Indoor');click('storespace');assert len(state()['venues'])==2
 click('manage','editspace:'+state()['venues'][1]['id'],'deletespace')
 assert len(state()['venues'])==1
 click('menu');p.set_input_files('#loadfile',{'name':'bad.json','mimeType':'application/json','buffer':b'{}'})
 expect(p.locator('#feedback')).to_contain_text('valid facility')
 p.set_input_files('#loadfile',backup);click('replace');p.reload();assert state()==data
def tournament():
 click('tournament');p.wait_for_selector('[data-do=flex]');assert '1 game pending' in txt()
 tour('original','plan','flex');assert 'All games covered' in txt()
 tour('updates');choose('audience','comets');assert 'Otters' in txt('.msg') and 'Wolves' not in txt('.msg')
 tour('preview');assert 'Comets' in txt('dialog') and 'Tigers' not in txt('dialog')
 tour('return')
 if engine=='webkit':
  # Test the manual-copy path on a browser with no clipboard access.
  p.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true})")
 tour('link')
 p.wait_for_function("()=>document.querySelector('dialog textarea')||document.querySelector('#notice')?.innerText.includes('Copied')")
 link=p.input_value('dialog textarea') if p.locator('dialog textarea').count() else p.evaluate('navigator.clipboard.readText()')
 assert '#view=' in link
 q=p.context.new_page();q.goto(link);assert 'Comets' in q.inner_text('body') and 'Wolves' not in q.inner_text('body');q.close()
 tour('exit','undo','schedule');p.click('#savetime');assert 'All games covered' in txt()
 tour('field:0','reopen');p.click('#fieldform button');tour('undo')
 bk=file(p,lambda:tour('backup'),'cup.json')
 tour('new');p.fill('#eventform [name=name]','School day');p.click('#eventform button.primary');tour('cell:0')
 p.fill('[name=a]','Bears');p.fill('[name=b]','Sharks');p.check('[name=lock]');p.click('#gameform .primary')
 assert 'Bears' in txt();tour('openfile');p.set_input_files('#pick',bk);p.wait_for_selector('text=Riverside Cup')
 tour('park');p.wait_for_selector('.vhero');click('menu','importboard','prepare','replace');assert len(state()['bookings'])==10
def rollover():
 click('new');val('vtitle','Overnight');val('vlength','1440');assert act('savebooking').is_disabled()
 click('close');val('jumpdate','2099-12-31');click('new');keyboard('wr0',1);val('vtitle','Next century')
 assert p.locator('#w0-1').get_attribute('aria-disabled')=='true','Time picker offered an unsupported date'
def weather_fail():
 p.route('https://api.weather.gov/**',lambda r:r.abort())
 click('monitor');val('point','123,456');click('checkweather');assert 'latitude' in txt('#feedback') or 'range' in txt('#feedback')
 val('point','36,-86');click('checkweather');expect(p.locator('#weatherLabel')).to_contain_text('unavailable')
 click('reviewweather','compare');assert '225 fewer' in txt('#planresult')
def filtering():
 choose('sportfilter','Tennis');click('new');assert inp('vsport')=='Tennis'
 click('close','filter:Fields');assert act('clear').count(),'No way to clear empty filter combination'
def turnover():
 click('weather');val('impactstart','10:05');val('impactend','10:15');click('compare')
 assert 'Falcons vs Foxes' not in txt('#planresult'), 'A closure during turnover rebooks the entire finished game'
def shortcut():
 before=state();click('trial');assert '225 fewer' in txt('dialog') and '505 min' in txt('dialog')
 assert p.locator('.ontime').count()==2
 p.locator('.impactdetails').focus();p.keyboard.press('End')
 click('close');assert state()==before
 click('trial','apply','close');assert not act('trial').count()
 p.reload();assert len(state()['holds'])==1 and '11:00 AM' in txt()
 role('parent');click('alerts');assert 'Falcons' in txt('.recents') and '11:00 AM' in txt('.recents')
def two_tabs():
 other=p.context.new_page();other.set_default_timeout(3000);other.goto(url);other.wait_for_selector('.vhero')
 other.locator('[data-act="new"]').click();other.fill('#vtitle','Old tab')
 click('new');val('vtitle','First edit');click('savebooking')
 other.locator('#savebooking').click()
 expect(other.locator('#feedback')).to_contain_text('Another tab')
 other.close();p.reload();assert 'First edit' in txt() and 'Old tab' not in txt()
def space_validations():
 click('manage','editspace:oak');val('spopen','11:00');click('storespace')
 assert 'hours' in txt('#feedback');click('close','manage');val('parkname','Test & Recreation');click('rename');p.reload()
 assert state()['name']=='Test & Recreation'
 click('menu','reset','replace');assert state()['name']=='Riverside Sports Park' and not act('undo').count()
def moderator():
 role('parent');click('talk');val('body','A sample question');click('sendpost','close')
 role('owner');click('talk');assert 'A sample question' in txt('#feed')
 p.locator('[data-act^="deletepost:"]').first.click()
 expect(p.locator('#feed')).not_to_contain_text('A sample question')
 click('close','people','editroom:falcons');val('roomname','Falcons U10');click('storegroup','close')
 role('other');click('talk');assert 'Falcons U10' in txt('dialog')
def demo_restart():
 click('new');val('vtitle','Trial');choose('vkind','Practice');click('savebooking','tournament')
 p.wait_for_selector('[data-do="flex"]');tour('help','exit','field:2','allday');p.click('#fieldform button');tour('reset','demo','edit')
 p.fill('#eventform [name=name]','Renamed Cup');p.click('#eventform button.primary');assert 'Renamed Cup' in txt()
 tour('original','cell:0','remove:0');assert 'Falcons' not in txt()
 tour('undo');assert 'Falcons' in txt()
 tour('park');p.wait_for_selector('.vhero');assert 'Trial' in txt()
def booking_keys():
 click('book:b7');keyboard('wr2',1);assert '9:01 AM' in txt('#vwhy')
 keyboard('wr0',1);click('savebooking');assert next(x for x in state()['bookings'] if x['id']=='b7')['start']==541
 click('undo')
 click('weather');choose('impactkind','Maintenance');click('delay:30','compare','apply','close')
 assert 'Maintenance' in txt()
def advisory_feed():
 data={'type':'FeatureCollection','features':[{'properties':{'status':'Actual','event':'Training example','headline':'Test only','expires':'2099-12-31T00:00:00Z'}},{'properties':{'status':'Test','event':'Excluded'}}]}
 p.route('https://api.weather.gov/**',lambda r:r.fulfill(json=data,headers={'access-control-allow-origin':'*'}))
 click('monitor','checkweather');expect(p.locator('#weatherLabel')).to_contain_text('1 NWS alert');assert 'Training example' in txt('dialog') and 'Excluded' not in txt('dialog')
 click('checkweather');expect(p.locator('#feedback')).to_contain_text('30 seconds')
 click('close');assert not state()['holds']
def offline():
 p.context.set_offline(True)
 click('weather','compare','apply','close');assert len(state()['holds'])==1
 click('undo');assert not state()['holds']
 p.context.set_offline(False)
 p.reload();assert '15 bookings' in txt()
cases=[shortcut,two_tabs,space_validations,moderator,demo_restart,booking_keys,advisory_feed,offline,full,indoor,conflicts,recurrence,weather,hold,filters,admin,roles,undo_assignment,draft,backup,tournament,rollover,weather_fail,filtering,turnover]
engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
width=int(sys.argv[2]) if len(sys.argv)>2 else 390
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
 srv=subprocess.Popen(['node','scripts/serve.cjs'],env={**os.environ,'PORT':port},stdout=subprocess.PIPE)
 try:
  assert srv.stdout.readline()
  b=getattr(pw,engine).launch(executable_path=os.getenv('CHROME_BIN') if engine=='chromium' else pw.webkit.executable_path)
  for f in cases:
   if len(sys.argv)>3 and f.__name__ not in sys.argv[3:]:continue
   errors=[]
   ctx=b.new_context(viewport={'width':width,'height':844},has_touch=width<=768,is_mobile=width<=768,timezone_id='America/Chicago',accept_downloads=True)
   if engine=='chromium':ctx.grant_permissions(['clipboard-read','clipboard-write'])
   p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(4500)
   try:
    p.goto(url);p.wait_for_selector('.vhero');f()
    assert not errors,errors
    successes.append(f.__name__);print('PASS',f.__name__,flush=True)
   except Exception as e:
    fail=(f.__name__,str(e)[:220],errors[:2]);all_errors.append(fail);print('FAIL',fail,flush=True)
    traceback.print_exc(limit=3)
   finally:ctx.close()
  b.close()
 finally:srv.terminate();srv.wait()
print(engine,width,len(successes),'passed,',len(all_errors),'failed')
sys.exit(bool(all_errors))
