#!/usr/bin/env python3
"""Exercise the native lobby-to-battle flow on one explicitly selected device."""
import argparse
import pathlib
import re
import subprocess
import time
import xml.etree.ElementTree as ET

parser=argparse.ArgumentParser()
parser.add_argument('--serial',required=True)
parser.add_argument('--allow-device',action='store_true')
parser.add_argument('--output',default='output/device-visual-qa')
parser.add_argument('--hero',default='月璃',choices=['月璃','韩信','刘邦','萧何','项羽','秦始皇'])
args=parser.parse_args()
hero_id,health,energy={'月璃':(1,760,120),'韩信':(3,940,100),'刘邦':(4,1240,100),'萧何':(5,860,135),'项羽':(6,1480,100),'秦始皇':(7,1020,130)}[args.hero]
if not args.serial.startswith('emulator-') and not args.allow_device:
    parser.error('Physical devices require --allow-device.')
out=pathlib.Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
def adb(*arguments,binary=False):
    result=subprocess.run(['adb','-s',args.serial,*arguments],check=True,capture_output=True)
    return result.stdout if binary else result.stdout.decode()
def snapshot():
    result=adb('shell','uiautomator','dump','/sdcard/celestial-smoke.xml')
    if 'dumped to' not in result:
        raise RuntimeError('UI dump did not refresh: '+result)
    xml=adb('exec-out','cat','/sdcard/celestial-smoke.xml')
    return ET.fromstring(xml)
def node(label):
    for element in snapshot().iter('node'):
        if element.get('content-desc')==label or element.get('text')==label:
            return element
    raise AssertionError('Missing UI control: '+label)
def wait_node(label,timeout=45):
    deadline=time.monotonic()+timeout
    while True:
        try:return node(label)
        except AssertionError:
            if time.monotonic()>=deadline:raise
            time.sleep(.5)
def bounds(element):return list(map(int,re.findall(r'\d+',element.get('bounds'))))
def tap(label):
    x1,y1,x2,y2=bounds(node(label));adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2));time.sleep(.5)
def shot(name):
    (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p',binary=True))
def log(message):print(message,flush=True)
adb('shell','am','start','-S','-W','-n','com.originalmoba/.MainActivity')
time.sleep(1.2)
node('排位赛');node('英雄');shot('lobby')
log('PASS: launch opens the home page')
tap('排位赛');node('开始排位');shot('rank')
tap('开始排位');node('确认英雄，进入战场');tap(args.hero);shot('hero-select')
log('PASS: ranked lobby and selected hero '+args.hero)
tap('确认英雄，进入战场');wait_node('战场模型已加载：Blender英雄');node('普攻按钮');node('移动摇杆');shot('battle')
log('PASS: selected hero enters a live 5v5 battle')
tap('状态按钮');info=node('英雄状态面板').get('text','')
assert args.hero in info and f'{health} / {health}' in info and f'{energy} / {energy}' in info,info
initial=re.search(r'位置\s+(-?[\d.]+),\s*(-?[\d.]+)',info).groups()
tap('英雄状态面板')
x1,y1,x2,y2=bounds(node('移动摇杆'));cx=(x1+x2)//2;cy=(y1+y2)//2
adb('shell','input','swipe',str(cx),str(cy),str(cx),str(y1+10),'1500')
tap('状态按钮');info=node('英雄状态面板').get('text','');position=re.search(r'位置\s+(-?[\d.]+),\s*(-?[\d.]+)',info).groups()
assert position!=initial,(initial,position)
tap('英雄状态面板')
log('PASS: model selection changes native stats, joystick changes player position')
tap('战刃按钮');assert node('战刃按钮').get('enabled')=='false'
tap('状态按钮');info=node('英雄状态面板').get('text','');assert '装备  1 件' in info and '金币  200' in info,info
tap('英雄状态面板');tap('领域按钮');assert '领域' in node('领域按钮').get('text','');shot('battle-skill')
log('PASS: shop deducts gold and skill control responds')
adb('shell','am','start','--activity-single-top','-n','com.originalmoba/.MainActivity','--es','debugWinner','blue')
time.sleep(.8);result=node('对局结算面板');assert 'VICTORY' in result.get('text','');shot('victory');tap('对局结算面板')
node('排位赛');shot('returned-home')
log('PASS: match result returns to the home page')
# Only inspect this game's preferences; this never clears or replaces the player's data.
prefs=adb('shell','run-as','com.originalmoba','cat','shared_prefs/celestial_profile.xml')
assert re.search(r'<int name="hero" value="'+str(hero_id)+'"',prefs),prefs
adb('shell','am','start','-S','-W','-n','com.originalmoba/.MainActivity');time.sleep(.5);node('排位赛')
log('PASS: selected hero persists after an application restart')
pid=adb('shell','pidof','com.originalmoba').strip()
logs=adb('logcat','-d','--pid='+pid)
(out/'app-logcat.txt').write_text(logs)
assert not re.search(r'FATAL EXCEPTION|UnsatisfiedLinkError|SIGSEGV|JNI DETECTED ERROR',logs),logs
log('PASS: no app crash signatures; screenshots in '+str(out))
