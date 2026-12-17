"""Offline foley layering. CC0 sources and download instructions in art/SOURCES.md.
Outputs self-contained MP3s; no sound synthesis runs on the player's phone.
"""
import array, hashlib, json, math, pathlib, random, subprocess, wave, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
SRC=ROOT/'art/audio-source'; OUT=ROOT/'douyin-mini-game/assets/sounds'
OUT.mkdir(parents=True,exist_ok=True)
SR=32000; rng=random.Random(7913); provenance={}
with zipfile.ZipFile(SRC/'rpg_sound_pack.zip') as z:
    for n in z.namelist():
        if n.startswith('RPG Sound Pack/') and n.endswith('.wav') and ('/battle/' in n or '/inventory/' in n or '/interface/' in n):
            p=SRC/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(n))

with zipfile.ZipFile(SRC/'sfx_breaking_and_falling.zip') as z:
    for n in z.namelist():
        if n.startswith('bfh1_') and n.endswith('.ogg') and pathlib.Path(n).name==n:
            p=SRC/'foley'/n;p.parent.mkdir(exist_ok=True);p.write_bytes(z.read(n))

with zipfile.ZipFile(SRC/'water-splash-slime-sfx.zip') as z:
    for n in ('splash_01.ogg','splash_06.ogg','splash_10.ogg'):
        (SRC/'foley'/n).write_bytes(z.read(n))

subprocess.run(['ffmpeg','-v','error','-y','-ss','75.04','-i',str(SRC/'storm_3_siren.ogg'),
                '-t','2.85','-af','highpass=f=35,lowpass=f=2550,afade=t=out:st=1.6:d=1.22',
                '-ac','1','-ar',str(SR),str(SRC/'thunder.wav')],check=True)
def sample(name,rate=1):
    p=SRC/'foley'/name if name.startswith(('bfh1_','splash_')) else SRC/'RPG Sound Pack'/name
    if name in ('river.wav','thunder.wav'):p=SRC/name
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-ac','1','-ar',str(SR),'-f','f32le','-'])
    a=array.array('f');a.frombytes(raw)
    peak=max(.001,max(map(abs,a)))
    start=max(0,next((i for i,v in enumerate(a) if abs(v)>.04*peak),0)-112)
    # Trim leading silence before mixing pitched transients.
    out=[]
    for i in range(int((len(a)-start-1)/rate)):
        pos=start+i*rate;j=int(pos)
        out.append((a[j]+(a[j+1]-a[j])*(pos-j))/peak)
    return out

def rumble(duration,pitch=90):
    low=0;phase=0;data=[]
    for i in range(int(duration*SR)):
        t=i/SR;low=.92*low+.08*rng.uniform(-1,1);phase+=2*math.pi*(pitch*math.exp(-t*5)+25)/SR
        env=min(1,t/.008)*math.exp(-t*6/duration)
        data.append((math.sin(phase)*.6+low*2)*env)
    return data

def air(duration):
    last=0;data=[]
    for i in range(int(duration*SR)):
        t=i/(duration*SR);n=rng.uniform(-1,1);last=.55*last+.45*n
        data.append(last*math.sin(math.pi*t)**2)
    return data

def chime(duration,notes):
    data=[0.0]*int(duration*SR)
    for start,freq in notes:
        for i in range(int((duration-start)*SR)):
            t=i/SR;v=0
            for harmonic,volume in [(1,1),(2,.3),(2.76,.09)]:v+=math.sin(t*2*math.pi*freq*harmonic)*volume*math.exp(-t*(2+harmonic))
            data[int(start*SR)+i]+=v*.22*min(1,t/.015)
    return data

def build(name,duration,layers,extra=None,reverb=.1,loop=False):
    data=[0.0]*int(duration*SR);used=[]
    for source,gain,offset,rate in layers:
        audio=sample(source,rate);used.append(source)
        for i,v in enumerate(audio):
            j=i+int(offset*SR)
            if j>=len(data):break
            data[j]+=v*gain
    for audio,gain,offset in extra or []:
        for i,v in enumerate(audio):
            j=i+int(offset*SR)
            if j>=len(data):break
            data[j]+=v*gain
    dry=data[:]
    for delay,amount in [(.047,reverb),(.083,reverb*.6),(.139,reverb*.3)]:
        shift=int(delay*SR)
        for i in range(shift,len(data)):data[i]+=dry[i-shift]*amount
    if loop:
        # Crossfade the last two seconds into the first two with equal power.
        for i in range(2*SR):
            a=i*math.pi/(4*SR)
            data[i]=math.cos(a)*data[-2*SR+i]+math.sin(a)*data[i]
        data=data[:-2*SR]
        duration-=2
    peak=max(max(abs(v) for v in data),.01)
    pcm=array.array('h',(int(max(-1,min(1,v/peak*.74))*32767*(1 if loop else min(1,i/48,(len(data)-i)/1280))) for i,v in enumerate(data)))
    temp=SRC/(name+'-mix.wav')
    with wave.open(str(temp),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
    out=OUT/(name+'.mp3');subprocess.run(['ffmpeg','-v','error','-y','-i',str(temp),'-codec:a','libmp3lame','-b:a','64k','-map_metadata','-1',str(out)],check=True)
    provenance[name]={'seconds':duration,'samples':used,'synthesis':bool(extra),'sha256':hashlib.sha256(out.read_bytes()).hexdigest()}

build('swing',.38,[('battle/swing.wav',1,0,.9),('inventory/cloth.wav',.14,.02,1.2)])
build('impact',.50,[('bfh1_hit_04.ogg',1,0,.84),('inventory/armor-light.wav',.28,.014,1)],[(rumble(.35,132),.77,0)])
build('impact-b',.55,[('bfh1_hit_07.ogg',.87,0,.92),('bfh1_wood_hit_03.ogg',.28,.025,.84)],[(rumble(.42,101),.64,0)])
build('metal-hit',.72,[('bfh1_metal_hit_02.ogg',.78,0,.81),('inventory/chainmail1.wav',.33,.047,1)],[(rumble(.43,110),.92,0)])
build('stone-hit',.73,[('bfh1_rock_hit_01.ogg',1,0,.78),('bfh1_rock_falling_05.ogg',.38,.03,.92)],[(rumble(.56,95),.84,0)])
build('tower',.68,[('battle/magic1.wav',.72,0,1.52),('battle/swing3.wav',.91,0,1.21)],[(rumble(.36,215),.64,0)])
build('step-a',.22,[('inventory/cloth-heavy.wav',.33,0,1.7),('bfh1_wood_hit_01.ogg',.42,.003,1.4)],[(rumble(.14,80),.32,0)],0)
build('step-b',.24,[('inventory/cloth.wav',.5,0,1.7),('bfh1_hit_12.ogg',.38,0,1.34)],[(rumble(.14,100),.36,0)],0)
build('splash',.39,[('splash_10.ogg',1,0,.97),('inventory/cloth.wav',.15,.01,1.3)],[(rumble(.19,126),.23,.01)],.034)
build('river',17,[('river.wav',1,0,1)],reverb=0,loop=True)
build('niulai-charge',.85,[('battle/swing3.wav',.75,0,.61),('inventory/cloth-heavy.wav',.53,.08,.75),('bfh1_wood_hit_03.ogg',.91,.165,.79)],[(air(.44),.84,0),(rumble(.59,94),1,.15)])
build('niulai-quake',1.35,[('bfh1_rock_breaking_02.ogg',.97,0,.77),('bfh1_rock_falling_01.ogg',.6,.115,.8),('bfh1_rock_falling_05.ogg',.52,.26,.85)],[(rumble(1.2,73),1.1,0),(air(.75),.22,.1)])
build('naiwa-hop',.85,[('splash_06.ogg',.81,.073,.81),('inventory/bubble3.wav',1,0,.9),('battle/swing2.wav',.5,.04,.65),('inventory/bubble2.wav',.57,.12,1.38)])
build('naiwa-wave',1.25,[('splash_01.ogg',1.05,0,1.23),('inventory/bubble.wav',.66,0,.7),('inventory/bubble2.wav',.68,.18,.65),('battle/magic1.wav',.49,0,.87)],[(rumble(.8,180),.52,.04),(chime(.9,[(0,784),(.13,1046)]),.65,.05)])
build('kangaroo-jump',.85,[('battle/swing2.wav',1,0,.68),('inventory/cloth.wav',.45,.1,.8),('bfh1_hit_08.ogg',.68,.21,.92)],[(air(.4),.6,0),(rumble(.5,120),.8,.2)])
build('kangaroo-bomb',1.15,[('bfh1_wood_breaking_02.ogg',.95,0,.74),('bfh1_wood_falling_02.ogg',.57,.13,.82),('inventory/metal-small1.wav',.3,.14,.8)],[(air(.3),.45,0),(rumble(.95,70),1,0)])
build('sentinel-palm',.95,[('bfh1_metal_hit_04.ogg',.55,0,.77),('bfh1_glass_hit_01.ogg',.48,.04,.72),('battle/swing.wav',.65,0,.85)],[(rumble(.8,121),1,.02)])
build('sentinel-storm',2.38,[('thunder.wav',1.4,0,1.25),('bfh1_glass_breaking_02.ogg',.25,0,1.47),('battle/magic1.wav',.18,.03,1.63)],[(rumble(.86,98),.58,0),(rumble(.88,83),.29,.28),(air(.32),.5,0)],.18)
build('heal',1.15,[('inventory/bubble2.wav',.45,0,1)],[(chime(1.1,[(0,523),(.13,659),(.28,784)]),1,0)],.15)
build('recall',3.2,[('battle/spell.wav',.25,0,1.1)],[(chime(3.1,[(0,392),(.7,523),(1.4,659),(2.1,784)]),1,0)],.22)
build('buy',.6,[('inventory/coin.wav',1,0,1.2)])
build('collapse',1.85,[('bfh1_rock_breaking_01.ogg',.89,0,.78),('bfh1_wood_breaking_03.ogg',.76,.065,.87),('bfh1_rock_falling_03.ogg',.85,.2,.74),('bfh1_glass_falling_04.ogg',.4,.44,.9)],[(rumble(1.52,54),1,0)],.19)
build('victory',2.5,[('battle/sword-unsheathe.wav',.15,0,.8)],[(chime(2.4,[(0,262),(.18,330),(.36,392),(.6,523),(.6,659),(.6,784)]),1,0)],.22)
build('defeat',2.2,[],[(chime(2.1,[(0,392),(.24,311),(.5,262),(.5,196)]),1,0)],.2)
(SRC/'mix-manifest.json').write_text(json.dumps(provenance,indent=2)+'\n')
print(f'{len(provenance)} MP3 clips, {sum(p.stat().st_size for p in OUT.glob("*.mp3")) / 1024:.1f} KiB')
