"""Optional end-to-end checks. Run from the repository root after npm run build."""
from playwright.sync_api import sync_playwright
import os
import subprocess,tempfile
from pathlib import Path
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pl:
 env={k:v for k,v in os.environ.items() if not k.startswith(('RELAY_','TWILIO_','RESEND_','VAPID_'))}
 env.update(RELAY_PRIVATE_DIR=folder,PORT='4228')
 proc=subprocess.Popen(['node','scripts/club.cjs'],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 first=proc.stdout.readline();code=proc.stdout.readline().strip().split()[-1]
 assert '127.0.0.1' in first
 b=pl.chromium.launch(executable_path=os.environ.get('CHROME_BIN') or None);errors=[]
 def page(key=None,w=390):
  p=b.new_page(viewport={'width':w,'height':844},is_mobile=w<800,has_touch=True)
  p.set_default_timeout(5500)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(first.strip().split()[-1] if key else Path('dist/index.html').resolve().as_uri())
  if key:
   p.fill('#secret',key);click(p,'login')
   p.wait_for_selector('.rolepill')
  return p
 def el(p,k):
  return p.locator(k if k.startswith(('#','.')) else ('dialog[open] ' if p.locator('dialog[open]').count() else '')+'[data-act="'+k+'"]:visible').first
 def click(p,k):
  el(p,k).click()
  assert not errors,errors
 def shot(p,k):
  p.wait_for_timeout(140);p.screenshot(path=Path(folder)/(k+'.png'))
 def getkey(p,name):
  click(p,'people');click(p,'edituser:'+name);click(p,'pass')
  who=p.locator('#newpass').input_value()
  click(p,'close');return who
 def note(p,body):
  p.fill('#body',body);click(p,'sendpost');p.locator('.bubble').filter(has_text=body).first.wait_for()
 try:
  from PIL import Image
  import zxingcpp
  def scan(p,name):
   png=Path(folder)/(name+'.png')
   p.locator('.qrbox').screenshot(path=png)
   result=zxingcpp.read_barcode(Image.open(png))
   assert result, 'QR could not be decoded'
   return result.text
  preview=page()
  shot(preview,'ui3')
  click(preview,'qr')
  assert 'No closure posted' in scan(preview,'snapshot')
  click(preview,'close');click(preview,'weather');click(preview,'compare');click(preview,'apply')
  click(preview,'close');click(preview,'qr')
  assert 'Weather delay' in scan(preview,'changes')
  click(preview,'close');click(preview,'switcher');click(preview,'assume:parent');click(preview,'alerts')
  assert 'Falcons vs Foxes' in preview.inner_text('.recents')
  preview.locator('#notifyemail').check();click(preview,'savealerts');click(preview,'alerts')
  assert preview.locator('#notifyemail').is_checked()
  shot(preview,'alerts3')
  print('Preview QR decoding, preview choices and scoped update feed PASS',flush=True)
  owner=page(code,390)
  coach=page(getkey(owner,'coach'))
  parent=page(getkey(owner,'parent'))
  other=page(getkey(owner,'outside'))
  click(owner,'qr');click(owner,'flipboard')
  owner.wait_for_selector('.boardurl')
  address=scan(owner,'service')
  assert address==owner.inner_text('.boardurl')
  guest=b.new_page(viewport={'width':390,'height':844})
  assert guest.goto(address).status==200
  for private in ['Falcons','Jordan','Coach Blue','Riley','pass','Ice cream','Comets']:
   assert private not in guest.content()
  assert 'Oak Field' in guest.inner_text('body') and 'Soccer' in guest.inner_text('body')
  click(owner,'close')
  click(coach,'reload');coach.wait_for_timeout(200)
  click(coach,'adjust:b0');coach.select_option('#memberplace','maple');click(coach,'savemove')
  coach.wait_for_selector('dialog',state='hidden')
  parent.wait_for_selector('text=Alerts · 1',timeout=6500)
  assert 'Maple' in parent.locator('.memberrow').first.inner_text()
  click(parent,'alerts')
  assert 'Maple' in parent.inner_text('.recents')
  assert parent.locator('#notifysms').is_disabled()
  assert other.locator('[data-act=alerts]').inner_text()=='Alerts'
  print('Separate accounts refreshed, parent alert, unrelated account excluded PASS',flush=True)
  owner.wait_for_selector('text=Alerts · 1',timeout=6400)
  click(owner,'weather');click(owner,'compare');click(owner,'apply');owner.wait_for_selector('#msgbody')
  guest.reload()
  assert 'Weather delay' in guest.inner_text('body')
  shot(guest,'board3')
  click(owner,'close');click(owner,'qr')
  assert address==scan(owner,'serviceagain')
  click(owner,'flipboard');owner.wait_for_selector('.boardurl',state='hidden')
  assert guest.goto(address).status==403
  print('Permanent QR code, visitor privacy, page refresh and unsharing PASS',flush=True)
  click(parent,'close');click(parent,'talk')
  parent.select_option('#recipient','coach');parent.fill('#body','My unsent reply')
  click(coach,'reload');coach.wait_for_timeout(250);click(coach,'talk')
  coach.select_option('#recipient','parent');note(coach,'The north gate is open.')
  parent.wait_for_selector('#feed >> text=The north gate is open.',timeout=8000)
  assert parent.input_value('#body')=='My unsent reply'
  assert parent.input_value('#recipient')=='coach'
  assert not errors,errors
  print('Direct replies update without losing an unsent draft PASS',flush=True)
  if os.environ.get('CHECK_WEATHER')=='yes':
   click(owner,'close');click(owner,'reload');owner.wait_for_timeout(250);click(owner,'monitor');click(owner,'checkweather')
   owner.wait_for_selector('text=Checked',timeout=15500)
   print('Weather panel',owner.inner_text('.mininote')[:130],flush=True)
   shot(owner,'watch3')
   assert 'No active alerts returned' in owner.inner_text('.mininote') or 'NWS alert' in owner.inner_text('.mininote')
   click(owner,'stopweather');owner.wait_for_selector('text=Start monitoring')
   assert not errors,errors
   print('Operator weather start and stop PASS',flush=True)
  click(parent,'refreshchat')
  assert parent.input_value('#body')=='My unsent reply' and parent.input_value('#recipient')=='coach'
  click(parent,'close');click(coach,'close')
  if owner.locator('dialog[open]').count():click(owner,'close')
  click(owner,'reload')
  owner.wait_for_timeout(280)
  click(owner,'book:b0');click(owner,'cancelbook');click(owner,'onecancel')
  owner.locator('dialog').wait_for(state='hidden')
  click(owner,'undo')
  owner.wait_for_selector('[data-act="book:b0"]:visible')
  click(coach,'reload')
  coach.wait_for_selector('[data-act="adjust:b0"]')
  print('Restored fixture retained coach permissions and manual refresh retained draft PASS',flush=True)
  click(owner,'people');click(owner,'edituser:outside');click(owner,'revoke');click(owner,'confirmrevoke')
  owner.wait_for_selector('text=Access & assignments')
  click(other,'reload') if other.locator('[data-act="reload"]').count() else None
  other.wait_for_selector('#secret')
  click(owner,'close');click(owner,'leave');owner.wait_for_selector('#secret')
  assert not errors,errors
  print('Revoked session returned to sign in and operator signed out PASS',flush=True)
 finally:
  b.close();proc.terminate();proc.wait()
