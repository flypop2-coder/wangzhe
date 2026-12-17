#!/usr/bin/env python3
"""Verify Blender hero switching and replay on one explicitly selected device."""
import argparse,subprocess,time,re,pathlib,xml.etree.ElementTree as ET

parser=argparse.ArgumentParser();parser.add_argument('--serial',required=True)
parser.add_argument('--allow-device',action='store_true');parser.add_argument('--output',default='output/blender-device-qa');args=parser.parse_args()
if not args.serial.startswith('emulator-') and not args.allow_device:parser.error('Physical device requires --allow-device')
out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True)
prefix=['adb','-s',args.serial]
def adb(*a):return subprocess.check_output(prefix+list(a))
def nodes():
    result=adb('shell','uiautomator','dump','/sdcard/moba-showcase-smoke.xml').decode()
    assert 'dumped to' in result,result
    return list(ET.fromstring(adb('exec-out','cat','/sdcard/moba-showcase-smoke.xml')).iter('node'))
def locate(label,tree=None):
    for n in tree if tree is not None else nodes():
        if n.get('content-desc')==label or n.get('text')==label:
            x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds')))
            return ((x1+x2)//2,(y1+y2)//2),(x2-x1,y2-y1)
    raise AssertionError('Control missing: '+label)
def tap(label,tree=None):
    p,_=locate(label,tree);adb('shell','input','tap',str(p[0]),str(p[1]))
def shot(name):(out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def wait_ready(name):
    deadline=time.monotonic()+40
    while True:
        tree=nodes()
        try:locate('3D英雄：'+name+'；入场动画已加载',tree);return tree
        except AssertionError:
            if time.monotonic()>=deadline:raise
            time.sleep(.5)

adb('shell','am','start','-S','-W','-n','com.originalmoba/.MainActivity')
tap('英雄');tree=nodes()
for name,file in [('凌霄','lingxiao'),('月璃','yueli'),('赤焰','chiyan'),('韩信','hanxin'),('刘邦','liubang'),('萧何','xiaohe'),('项羽','xiangyu'),('秦始皇','qinshihuang')]:
    tap(name,tree)
    ready=wait_ready(name);_,size=locate('3D英雄：'+name+'；入场动画已加载',ready)
    assert size[0]>600 and size[1]>400,('Hero render surface is too small',size)
    time.sleep(3.3);shot(file+'-idle')
    remote='/sdcard/moba-'+file+'-entrance-smoke.mp4'
    record=subprocess.Popen(prefix+['shell','screenrecord','--time-limit','6','--size','1600x720','--bit-rate','4000000',remote],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    time.sleep(.5)
    tap('重播入场',ready);time.sleep(.95);shot(file+'-entrance')
    if file in ('chiyan','xiangyu'):
        time.sleep(.75);shot(file+'-impact')
    assert record.wait(timeout=20)==0,record.stderr.read().decode()
    adb('pull',remote,str(out/(file+'-entrance.mp4')))
    print('PASS: '+name+' loaded, replayed, render surface '+str(size),flush=True)
tap('韩信',tree);ready=wait_ready('韩信')
tap('使用此英雄');locate('排位赛');shot('blender-home')
pid=adb('shell','pidof','com.originalmoba').decode().strip()
logs=adb('logcat','-d','--pid='+pid).decode();(out/'showcase-logcat.txt').write_text(logs)
assert not re.search(r'FATAL EXCEPTION|SIGSEGV|SIGABRT|JNI DETECTED ERROR',logs)
print('PASS: replay recording and return home; '+str(out.resolve()),flush=True)
