"""The songs of the regions, two for each, all built on the tune of the calm theme. All notes are here. docs/guide/music.md says how to make the files.
Run: python3 scripts/region-songs.py NAME OUTDIR, where NAME is meadow1-pluck, meadow2-harp, hollow1, hollow2, mountain1, mountain2, shore1, shore2, meadow3, hollow3, mountain3, shore3, or the bosses' seamantis, wartlock or bellwether (needs fluidsynth, MuseScore_General, ffmpeg, numpy, scipy, mido)"""
import warnings; warnings.filterwarnings('ignore')
import sys, os, re, random, subprocess, numpy as np, mido
from scipy.io import wavfile
from scipy.signal import fftconvolve, butter, sosfilt
NAME,_,WALK=sys.argv[1].partition('-'); OUT=sys.argv[2]+'/'+sys.argv[1];   # meadow1-harp, meadow1-pluck: what carries the Meadow's beat
os.makedirs(OUT,exist_ok=True)
SF='/usr/share/sounds/sf2/default-GM.sf2'; SR=44100; rng=random.Random(7); LEAD=1.0
S=dict(shore1=(240,6,64,0),mountain1=(76,4,32,0),meadow1=(100,4,44,0),meadow2=(76,4,32,0),hollow1=(96,4,40,0),hollow2=(80,4,32,0),shore2=(190,6,52,0),meadow3=(116,4,44,.155),hollow3=(126,3,68,0),mountain3=(108,4,40,0),shore3=(96,4,36,.04),mountain2=(72,4,32,0),seamantis=(180,3,60,0),wartlock=(126,4,32,0),bellwether=(160,4,40,0))
BPM,BB,NB,SWING=S[NAME]; LEN=NB*BB*60/BPM
def T(x):
    w=int(x//1); f=x-w
    if SWING: f=f*(1+2*SWING) if f<=.5 else .5+SWING+(f-.5)*(1-2*SWING)
    return (w+f)*60/BPM
def N(s): m=re.match(r'([A-G])([#b]?)(-?\d)$',s); return 'C D EF G A B'.index(m[1])+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)
def V(s): return [N(x) for x in s.split()]
stems={}; cc={}; INST={}; MIX={}
def inst(k,prog,db,pan,low,send,early=0,chorus=0): INST[k]=(prog,early,chorus); MIX[k]=(db,pan,low,send); stems[k]=[]; cc[k]=[]
def put(k,t,d,n,v,j=.007):
    e=INST[k][1]; a=max(-.9,T(t)+rng.gauss(0,j)-e)
    stems[k].append((a,max(a+.05,T(t+d)-e*.6),n,int(max(1,min(127,v+rng.gauss(0,2))))))
def mel(text,bar=0):   # bars divided by |, each "NOTE beats NOTE beats", r is a rest
    out=[]
    for b,s in enumerate(text.split('|')):
        t=0; w=s.split()
        for n,d in zip(w[::2],w[1::2]):
            d=float(d)
            if n!='r': out.append(((bar+b)*BB+t,d,N(n)))
            t+=d
        assert abs(t-BB)<1e-6 or not w,(b,s,t)
    return out
def lead(k,text,bar,vel,shift=0,short=1):
    ns=mel(text,bar); mid=np.mean([n for _,_,n in ns])
    for i,(t,d,n) in enumerate(ns):
        n+=shift; nxt=ns[i+1] if i+1<len(ns) else (1e9,0,0); joined=abs(nxt[0]-t-d)<.01
        long=T(t+d)-T(t)>.9; cut=.1 if (not joined or nxt[2]+shift==n) else -.02
        z=t+d*short-cut; put(k,t,z-t,n,vel+(n-shift-mid)*.7+(3 if t%BB==0 else 0),.012)
        for s in range(9):
            x=s/8; at=T(t)-.02+x*(T(z)-T(t)); shape=np.sin(np.pi*min(1,.25+x*.75))
            cc[k].append((at,11,int(88+(20 if long else 10)*shape))); cc[k].append((at,1,int(max(0,x-.35)*34) if long else 0))
def roll(k,bar,notes,v,beat=0,gap=.07,d=3):
    for i,n in enumerate(V(notes)): stems[k].append((T(bar*BB+beat)+i*gap,T(bar*BB+beat+d)+i*gap,n,int(v-6+i*2+rng.gauss(0,1.5))))
def bells(k,bar,beat,notes,v,step=.5,d=1.5):
    for i,n in enumerate(V(notes)): put(k,bar*BB+beat+i*step,d,n,v-i*2,.01)
def swell(k,bars,lo,hi):
    for x in range(NB*BB): cc[k].append((T(x)-.3,11,int(lo+(hi-lo)*np.sin(np.pi*((x/BB)%bars)/bars))))
def chords(H,C):   # beat, length, bass, tones
    for b,h in enumerate(H.split()):
        p=h.split('/')
        for i,x in enumerate(p): w=V(C[x]); yield b*BB+i*BB//len(p),BB//len(p),w[0],w[1:]

def shore1():
    global RT; RT=1.5
    inst('ocarina',79,-2.5,-.08,9000,.22); inst('recorder',74,-4,.15,7500,.24); inst('marimba',12,-5.5,-.2,9000,.18); inst('pizz',45,-10,.15,5000,.15)
    inst('harp',46,-9.5,.3,14000,.25); inst('celesta',8,-9.5,-.35,14000,.28); inst('strings',49,-15,.1,6000,.25,.3); inst('shaker','drums',-23,.4,9000,.1)
    C=dict(D='D3 F#4 A4 D5',G='G2 G4 B4 D5',Bm='B2 F#4 B4 D5',A='A2 E4 A4 C#5',Df='F#2 F#4 A4 D5',Em='E3 G4 B4 E5',Fm='F#3 F#4 A4 C#5',As='A2 E4 A4 D5')
    AH='D G Bm A Df G Em/A D '; BH='G A Fm Bm G A D As '; CH='G Df Em D G Df Em A '
    H='D G D G '+AH*2+BH+AH+CH+BH+AH+'D G D As'
    A='F#5 2 E5 1 A4 3|B4 2 D5 1 E5 3|F#5 2 E5 1 B4 2 D5 1|E5 4 r 2|F#5 2 E5 1 A4 3|B4 2 D5 1 A5 3|F#5 2 E5 1 D5 2 E5 1|D5 4 r 2'
    A2='F#5 2 E5 1 A4 2 B4 1|D5 2 E5 1 G5 3|F#5 1 G5 1 F#5 1 E5 2 D5 1|E5 4 r 2|F#5 2 E5 1 A4 3|B4 2 D5 1 A5 3|B5 2 A5 1 F#5 2 E5 1|D5 4 r 2'
    U='D5 2 C#5 1 F#4 3|G4 2 B4 1 B4 3|D5 2 C#5 1 F#4 2 B4 1|C#5 4 r 2|D5 2 C#5 1 F#4 3|G4 2 B4 1 D5 3|B4 3 A4 2 C#5 1|A4 4 r 2'
    B='B5 3 A5 2 F#5 1|A5 3 E5 3|F#5 2 A5 1 C#6 3|B5 4 r 2|B5 2 A5 1 B5 2 D6 1|C#6 2 A5 1 E5 3|F#5 2 E5 1 F#5 2 A5 1|E5 4 r 2'
    lead('ocarina',A,4,74); lead('ocarina',A2,12,76); lead('recorder',U,12,58); lead('recorder',B,20,72); lead('recorder',A,28,70)
    lead('ocarina','|||r 3 A5 1 B5 1 A5 1||||r 3 F#5 1 A5 1 B5 1',28,62)
    lead('celesta','B5 1 D6 1 E6 1 D6 3|A5 1 D6 1 F#6 1 E6 3|G6 1 E6 1 D6 1 B5 3|A5 6|B5 1 D6 1 E6 1 G6 3|F#6 1 E6 1 D6 1 A5 3|B5 1 D6 1 E6 1 D6 1 B5 1 D6 1|E6 3 r 3',36,58)
    lead('ocarina','|||r 2 A4 1 D5 1 E5 1 F#5 1||||r 2 E5 1 F#5 1 A5 1 B5 1',36,64)
    lead('ocarina',B,44,74); lead('ocarina',A2,52,74); lead('recorder',U,52,58)
    for t,d,b,c in chords(H,C):
        bar=t//BB; full=12<=bar<36 or 44<=bar<60; m=c+[c[0]+12]
        pat=[0,1,2,3,2,1] if bar%2==0 else [0,2,1,3,1,2]
        for i in range(d):
            if 36<=bar<44 and i%3==1: continue
            put('marimba',t+i,1,m[pat[i]]-(0 if full else 12 if i==0 else 0),(56 if i%3==0 else 44)+(3 if full else 0),.008)
        if bar>=4:
            for i in range(0,d,3): put('pizz',t+i,1.5,b if b>=40 else b+12 if i else b,58 if i==0 else 48)
        if 20<=bar<28 or 36<=bar<52:
            for n in c[:2]: put('strings',t,d,n-12+(12 if n<62 else 0),54,0)
        if full:
            for i in range(d):
                if i%3!=1: put('shaker',t+i,.5,82,52 if i%3==0 else 40)
    for b in(0,2,60,62): bells('celesta',b+1,1,'D6 E6 F#6' if b%4==0 else 'A6 F#6 E6',46,1)
    for b in(7,15,55): bells('celesta',b,3,'A5 C#6 E6',46,1)
    for b in(11,19,31,59): bells('celesta',b,2,'A6 F#6 E6 D6',44,1)
    for b in(23,47): bells('celesta',b,3,'F#6 E6 D6',44,1)
    for b,n in((0,'D3 A3 D4 F#4 A4 D5'),(12,'D4 F#4 A4 D5 F#5'),(20,'G3 D4 G4 B4 D5 G5'),(28,'D4 F#4 A4 D5'),(36,'G3 D4 G4 B4 D5'),(40,'G3 D4 G4 B4 D5'),(44,'G3 D4 G4 B4 D5 G5'),(52,'D4 F#4 A4 D5 F#5'),(60,'D3 A3 D4 F#4 A4')): roll('harp',b,n,52,0,.05,6)
    calls('marimba','A4 1 D5 1 E5 1 A5 3',(1,3,61,63),66); wood('celesta')
    for b in(27,51): roll('harp',b,'A4 B4 D5 E5 F#5 A5 B5 D6',44,2.5,.09,3)

def lowhorns():
    inst('horn',60,-7.5,-.12,2200,.36,.08); inst('horn2',60,-9.5,.12,1800,.36,.08)
def hum(a,b,bar,more=0):   # one steady note a bar on two low horns
    for k,t in(('horn',a),('horn2',b)): lead(k,'|'.join(x if ' ' in x else x+' 4' for x in t.split('|')),bar,54+more)

def mountain1():
    global RT; RT=2.8
    lowhorns(); inst('bell',8,-5.5,-.15,11000,.4); inst('tune',46,-7,.05,9000,.36); inst('flute',73,-4,.16,7500,.38); inst('strings',48,-7.5,.05,4000,.3,.3); inst('high',49,-15.5,.2,6000,.35,.3); inst('harp',46,-7,.28,11000,.34)
    inst('glock',9,-14,-.35,12000,.42); inst('timpani',47,-15,0,2000,.3); inst('pad',89,-17,0,2600,.3,.3)
    C={'Dm':'D2 A3 D4 F4','D5':'D2 A3 D4 A4','G':'D2 B3 D4 G4','C':'C2 G3 C4 E4','Bb':'Bb1 F3 D4 F4','FA':'A1 A3 C4 F4','Gm':'G2 G3 Bb3 D4','As':'A1 A3 D4 E4','A':'A1 A3 C#4 E4','B':'Bb1 F3 Bb3 D4','F':'F2 A3 C4 F4'}
    AH='Dm G Dm C Bb FA Gm As/A '; H='D5 G D5 C '+AH+'B C Dm F B Gm As A '+AH+'D5 G Bb As'
    A='F4 1.5 E4 .5 A3 2|B3 1 D4 1 E4 2|F4 1.5 E4 .5 A4 2|G4 3 r 1|F4 1.5 E4 .5 D4 2|A3 1 D4 1 C4 2|Bb3 1 D4 1 F4 1 G4 1|E4 3 r 1'
    B='D5 1.5 C5 .5 F5 2|E5 1 G5 1 E5 2|A5 3 G5 1|F5 2 C5 2|D5 1.5 F5 .5 A5 2|Bb5 1.5 A5 .5 G5 2|E5 1 G5 1 D5 2|C#5 3 r 1'
    hum('A3|G3|A3|G3','D3|D3|D3|C3',0); hum('F3|G3|A3|G3|F3|F3|G3|A3','D3|D3|F3|E3|D3|C3|D3|E3',4); hum('F3|G3|A3|A3|F3|G3|A3|A3','D3|E3|F3|F3|D3|D3|E3|E3',12)
    hum('F3|G3|A3|G3|F3|F3|G3|A3','D3|D3|F3|E3|D3|C3|D3|E3',20,6); hum('A3|G3|F3|A3','D3|D3|D3|D3',28)   # the horns only ever hum low, as Becca asked
    for k in('bell','tune'): lead(k,A,4,66,12); lead(k,A,20,60,12)
    lead('flute',B,12,74); lead('flute',A,20,72,12)
    calls('bell','A4 1 D5 1 E5 2',(0,2,28),56)
    lead('flute','|r 1 E5 1 D5 1 B4 1||r 2 D5 1.5 E5 .5',28,58)
    for t,d,b,c in chords(H,C):
        bar=t//BB; big=20<=bar<28
        lo=b if b>=33 else b+12; put('strings',t,d,lo,62,0); (bar<4 or bar>=28) and put('high',t,d,c[2],50,0); put('strings',t,d,lo+7 if bar not in(5,29,9,25) else lo+12,54,0)
        for n in c[:2]: put('pad',t,d,n,54,0)
        if big or bar>=16 and bar<20:
            for n in c: put('high',t,d,n+12,54,0)
        up=[b+12 if b<40 else b,c[0],c[1],c[2],c[0]+12,c[2],c[1],c[0]]
        if 1:
            for i in range(d*2): put('harp',t+i/2,min(1.5,d-i/2),up[i],(54 if i==0 else 44)+(3 if big else 0),.01)
        if bar in(0,4,8,16,20,22,24,26,28): put('timpani',t,2,38 if b in(38,34) else 45 if b==33 else 43 if b==43 else 38,54 if big else 44); big and put('timpani',t+3,1,45 if b!=43 else 43,38)
    swell('strings',4,80,108); swell('high',4,64,104)
    for b,q,n in((0,2,'A5 E6'),(1,1,'D6 B5 A5'),(2,2,'F6 E6 A5'),(3,2,'G5 C6 E6'),(7,2,'C6 E6 G6'),(11,2,'E6 C#6 A5'),(13,2,'G6 E6 C6'),(15,2,'A6 F6 C6'),(19,1,'A5 C#6 E6 A6'),(23,2,'C6 E6 G6'),(27,2,'E6 C#6 A5'),(28,1,'F6 E6 A5'),(30,1,'F6 D6 A5'),(31,2,'E6 D6 A5')): bells('glock',b,q,n,48,.5,2)

# --- A region's own sound: one instrument, one beat, one short call, and the bells in its own material. ---
def calls(k,text,bars,v):
    for b in bars: lead(k,text,b,v)
def wood(k):   # the bells doubled by soft wood
    inst('woodbells',12,-12,-.35,9000,.25); stems['woodbells']=[(a,z,n if n<=89 else n-12,v) for a,z,n,v in stems[k]]

def walker(db):
    if WALK=='harp': inst('steps',46,db+.5,-.12,9000,.24)
    elif WALK=='pluck': inst('steps',45,db+1.5,-.12,6500,.24)
    else: inst('steps',0,db,-.12,8000,.22)
def walk(H,C,busy,v=46):   # the Meadow's beat: soft piano, a steady step on every beat with light notes between
    for t,d,b,c in chords(H,C):
        bar=t//BB; fifth=b+7 if b+7<=55 else b-5
        for i in range(d):
            put('steps',t+i,1,[b,c[0],fifth,c[1]][i%4] if d==4 else [b,c[1]][i%2],(v+8 if i==0 else v+1),.009)
            if bar in busy or i%2: put('steps',t+i+.5,.5,[c[1],c[2],c[1],c[2]][i%4],v-6,.009)

def meadow1():
    global RT; RT=1.8
    inst('ocarina',79,-2.5,-.08,9000,.28); inst('flute',73,-4,.16,7000,.3); walker(-6.5); inst('musicbox',10,-9,-.35,13000,.3)
    inst('harp',46,-9.5,.3,14000,.3); inst('pizz',45,-12,.15,5000,.2); inst('strings',49,-14,.1,6000,.3,.3)
    C={'F':'F2 A3 C4 F4','Dm':'D3 A3 D4 F4','Bb':'Bb2 F3 D4 F4','C':'C3 G3 C4 E4','Am':'A2 E3 C4 E4','Fa':'A2 F3 C4 F4','Gm':'G2 G3 Bb3 D4','G7':'B2 G3 D4 F4'}
    AH='F Dm Bb C F Am Bb/C F '; H='F Bb F Bb/C '+AH*2+'Bb Fa Gm C Bb Fa G7 C '+'F Dm Bb C F Dm Gm C '+AH
    A='A5 1.5 G5 .5 C5 1 F5 1|D5 1 F5 1 G5 1 A5 1|Bb5 1 A5 .5 G5 .5 F5 1 D5 1|G5 3 r 1|A5 1.5 G5 .5 C5 1 F5 1|E5 1 G5 1 C6 2|Bb5 1 A5 .5 F5 .5 G5 1 E5 1|F5 3 r 1'
    A2='A5 1.5 G5 .5 C5 1 F5 1|D5 1 F5 1 G5 .5 A5 1.5|Bb5 1 D6 1 C6 1 A5 1|C6 2 G5 1 r 1|A5 1.5 G5 .5 C5 1 F5 1|E5 1 G5 1 C6 1 A5 1|Bb5 1 A5 .5 F5 .5 G5 1 E5 1|F5 3 r 1'
    B='D6 2 C6 1 Bb5 1|C6 1.5 A5 .5 F5 2|Bb5 1 A5 1 G5 1 D5 1|E5 1 G5 1 C6 2|D6 2 C6 1 Bb5 1|C6 1 D6 1 A5 2|B5 1 D6 1 F6 1 D6 1|C6 3 r 1'
    M='C6 .5 D6 .5 F6 1 A6 1 G6 1|F6 1 D6 1 A5 2|D6 .5 F6 .5 G6 1 F6 1 D6 1|E6 2 G6 1 r 1|C6 .5 D6 .5 F6 1 A6 1 C7 1|A6 1 F6 1 D6 2|Bb5 .5 D6 .5 G6 1 F6 1 D6 1|C6 3 r 1'
    lead('ocarina',A,4,73); lead('ocarina',A2,12,76); lead('flute',B,20,74); lead('musicbox',M,28,66); lead('ocarina',A2,36,75)
    lead('flute','|||r 2 E5 .5 G5 .5 C6 1||||r 1 C5 1 F5 1 A5 1',12,60); lead('flute','C5 4|A4 2 D5 2|F5 2 D5 2|E5 3 r 1|C5 4|C5 4|D5 2 C5 2|A4 3 r 1',36,56)
    calls('ocarina','r 1 C5 .5 F5 .5 G5 1 A5 1',(0,2,28,32),60)
    walk(H,C,range(12,28))
    for t,d,b,c in chords(H,C):
        bar=t//BB
        if WALK!='pluck' and (12<=bar<28 or bar>=36): put('pizz',t,.6,b if b>=43 else b+12,52); d==4 and put('pizz',t+2,.6,c[0],44)
        if 20<=bar<28 or bar>=36:
            for n in c[1:]: put('strings',t,d,n,54,0)
    for b,q,n in((1,1,'D6 F6 A6'),(3,1.5,'G6 E6 C6 Bb5'),(7,2.5,'E6 G6 C7'),(11,2,'A6 F6 D6 C6'),(15,2.5,'G6 E6 C6'),(19,2,'C6 D6 F6 A6'),(23,2.5,'C6 E6 G6'),(27,2,'C7 G6 E6 C6'),(39,2.5,'E6 G6 C7'),(43,1.5,'A6 F6 D6 C6')): bells('musicbox',b,q,n,52,.5,1.2)
    for b,n in((0,'F3 C4 F4 A4 C5'),(12,'F4 A4 C5 F5'),(20,'Bb3 D4 F4 Bb4 D5 F5'),(24,'Bb3 D4 F4 Bb4 D5 F5'),(28,'F4 A4 C5 F5'),(36,'F3 C4 F4 A4 C5 F5')): roll('harp',b,n,50)

def meadow2():
    global RT; RT=2.1
    inst('ocarina',79,-2.5,-.08,8500,.32); inst('flute',73,-4.5,.16,6500,.34); walker(-7); inst('musicbox',10,-10,-.35,12000,.34)
    inst('harp',46,-8,.3,13000,.32); inst('strings',49,-11.5,.1,5500,.34,.3); inst('pad',89,-17,0,2600,.3,.3)
    C={'Bb':'Bb2 F3 Bb3 D4','Gm':'G2 G3 Bb3 D4','Eb':'Eb3 Bb3 Eb4 G4','F':'F2 A3 C4 F4','Dm':'D3 A3 D4 F4','Cm':'C3 G3 C4 Eb4','Bd':'D3 F3 Bb3 F4','F7':'F2 A3 C4 Eb4'}
    AH='Bb Gm Eb F Dm Gm Cm/F Bb '; H='Bb Eb Bb F '+AH+'Eb Bd Cm Gm Eb F Gm F '+AH+'Bb Eb Bb F7'
    A='D6 2 C6 1 F5 1|G5 1 Bb5 1 C6 1 Bb5 1|Bb5 1.5 G5 .5 F5 1 Eb5 1|F5 3 r 1|F5 1 A5 1 D6 2|D6 1 Bb5 1 G5 2|Eb6 1 D6 .5 C6 .5 A5 1 C6 1|Bb5 3 r 1'
    B='G5 2 Bb5 1 C6 1|D6 3 Bb5 1|C6 1 Bb5 1 G5 1 Eb5 1|D5 3 r 1|G5 1 Bb5 1 Eb6 2|C6 2 A5 1 F5 1|Bb5 1 A5 1 G5 1 D5 1|F5 3 r 1'
    lead('ocarina',A,4,72); lead('flute',B,12,72); lead('ocarina',A,20,75); lead('flute','F5 4|D5 4|Eb5 2 Bb4 2|C5 3 r 1|A4 2 D5 2|D5 4|C5 2 F5 2|D5 3 r 1',20,56)
    lead('ocarina','|||r 1 G5 1 A5 1 Bb5 1',12,58); calls('ocarina','r 1 F5 .5 Bb5 .5 C6 1 D6 1',(2,28),58); calls('flute','r 1 F5 .5 Bb5 .5 C6 1 D6 1',(0,30),50)
    walk(H,C,range(12,28),42)
    for t,d,b,c in chords(H,C):
        bar=t//BB
        for n in c[:2]: put('pad',t,d,n,54,0)
        if bar>=8:
            for n in c[1:]: put('strings',t,d,n,54,0)
            put('strings',t,d,b if b>=43 else b+12,50,0)
        if bar%2==0: roll('harp',bar,' '.join(HARP[c0] for c0 in [H.split()[bar].split('/')[0]]),46,0,.09,3) if t%BB==0 else 0
    swell('strings',4,74,100)
    for b,q,n in((1,1,'G6 F6 Eb6'),(3,1,'C6 F6 A6'),(7,2,'A5 C6 F6'),(11,2,'D6 F6 G6 Bb6'),(15,2,'G6 D6 Bb5'),(19,1.5,'C6 F6 G6 A6'),(23,2,'A5 C6 F6'),(27,2,'Bb6 G6 F6 D6'),(29,1,'G6 F6 Eb6'),(31,1,'A6 F6 Eb6 C6')): bells('musicbox',b,q,n,50,.5,1.5)

def tiptoe(H,C,v=50):   # the Hollow's beat: quiet steps on 1, 1.5 and 3, hollow wood in the gaps
    for t,d,b,c in chords(H,C):
        bar=t//BB; put('pizz',t,.4,b if b>=40 else b+12,v+8); put('pizz',t+.5,.4,c[0],v-4)
        if d==4: put('pizz',t+2,.4,(b if b>=40 else b+12)+7 if bar%2 else c[1],v)
        if bar%4==3: put('pizz',t+d-.5,.4,c[0],v-6)
    for bar in range(NB):
        for q,n,w in(((1,76,46),(2.5,77,52)) if bar%2==0 else ((1.5,77,50),(3,76,42),(3.5,77,48))): put('taps',bar*4+q,.3,n,w,.01)

def hollow1():
    global RT; RT=1.7
    inst('clarinet',71,-2.5,-.08,5500,.24); inst('panflute',75,-4,.16,7000,.3); inst('pizz',45,-7,.05,5000,.2); inst('taps','drums',-17,.35,5000,.3); inst('drops',108,-8.5,-.35,9000,.36)
    inst('celesta',8,-12,.35,12000,.34); inst('halo',89,-17,0,2600,.3,.3); inst('harp',46,-11,.25,11000,.3)
    C={'Gm':'G2 D4 G4 Bb4','C':'C3 E4 G4 C5','Eb':'Eb3 Eb4 G4 Bb4','F':'F2 F4 A4 C5','D':'D3 D4 F#4 A4','Bb':'Bb2 D4 F4 Bb4'}
    AH='Gm C Gm C Eb F Gm/D Gm '; H='Gm C Gm C '+AH*2+'Eb Bb F C Eb F D D '+AH+'Gm C Gm D'
    A='D4 .5 r .5 C4 .5 F3 .5 r 1 G3 .5 Bb3 .5|C4 1 Bb3 .5 G3 .5 r 2|D4 .5 r .5 C4 .5 F3 .5 r .5 G3 .5 Bb3 .5 D4 .5|E4 1 D4 .5 C4 .5 r 2|G4 .5 r .5 F4 .5 D4 .5 r 1 C4 .5 Bb3 .5|C4 1 A3 .5 F3 .5 r 2|G3 .5 Bb3 .5 D4 1 C4 .5 A3 .5 F#3 1|G3 1.5 r 2.5'
    B='G5 2 F5 1 D5 1|F5 1 D5 1 Bb4 2|C5 1 A4 1 C5 1 F5 1|E5 3 r 1|G5 2 Bb5 1 G5 1|A5 1 F5 1 C5 2|D5 1 F#5 1 A5 1 C6 1|A5 2 r 2'
    lead('clarinet',A,4,80); lead('panflute',A,12,74,12); lead('panflute',B,20,72); lead('clarinet',A,28,80); lead('panflute',A,28,62,12)
    lead('clarinet','|r 2.5 G3 .5 C4 .5 E4 .5||r 2.5 G4 .5 E4 .5 C4 .5||r 2.5 F3 .5 A3 .5 C4 .5||r 2 D4 .5 C4 .5 Bb3 .5 G3 .5',12,66)
    lead('clarinet','Bb3 2 G3 2|D4 3 r 1|A3 2 F3 2|G3 1 C4 1 E4 1 r 1|Bb3 2 Eb4 2|C4 3 r 1|A3 2 F#3 2|D4 1 C4 1 A3 1 F#3 1',20,58)
    calls('clarinet','r 1 G3 .5 Bb3 .5 E4 1.5 r .5',(1,3,37),74); tiptoe(H,C)
    for t,d,b,c in chords(H,C):
        for n in c[:2]: put('halo',t,d,n,52,0)
    for b,q,n in((0,1.5,'D5 G5 Bb5'),(2,1.5,'Bb5 G5 D5'),(5,2.5,'E5 G5 C6'),(7,2.5,'C6 G5 E5'),(9,2.5,'F5 A5 C6'),(11,2,'G5 Bb5 D6 G6'),(13,2,'C6 E6'),(15,2,'G6 E6'),(17,2,'A5 C6'),(19,2.5,'D6 Bb5 G5'),(23,2.5,'C5 E5 G5'),(27,2,'A5 F#5 D5 C5'),(29,2.5,'E5 G5 C6'),(31,2.5,'C6 G5 E5'),(33,2.5,'F5 A5 C6'),(35,2,'G5 Bb5 D6 G6'),(36,1.5,'D5 G5 Bb5'),(38,1.5,'Bb5 G5 D5'),(39,1,'A5 F#5 D5 C5')): bells('drops',b,q,n,60,.5,1)
    for b,q,n in((3,2.5,'G6 E6 C6'),(19,1.5,'G6 Bb6 D7'),(23,3,'E6 G6'),(27,2,'D6 F#6 A6'),(35,2,'G6 Bb6 D7')): bells('celesta',b,q,n,46,.5,1.2)
    for b,n in((20,'Eb4 G4 Bb4 Eb5 G5'),(24,'Eb4 G4 Bb4 Eb5 G5'),(28,'G3 D4 G4 Bb4 D5')): roll('harp',b,n,48)

def hollow2():
    global RT; RT=2.2
    inst('clarinet',71,-2.5,-.08,5500,.3); inst('panflute',75,-4,.16,6500,.34); inst('pizz',45,-9.5,.05,4500,.24); inst('taps','drums',-20,.35,4500,.34); inst('drops',108,-9,-.35,9000,.4)
    inst('vibes',11,-9,.3,8000,.34); inst('halo',94,-17,0,3000,.3,.3); inst('strings',49,-14,.1,5000,.34,.3); inst('harp',46,-9.5,.25,11000,.34)
    C={'Em':'E3 G4 B4 D5','C':'C3 G4 C5 E5','A':'A2 E4 A4 C#5','G':'G2 D4 G4 B4','Am':'A2 E4 A4 C5','D':'D3 F#4 A4 D5','Bm':'B2 F#4 B4 D5'}
    AH='Em C Em A C G Am Em '; H='Em A Em A '+AH+'C D Bm Em C D A A '+AH+'Em A Em Bm'
    A='B4 1.5 A4 .5 D4 2|E4 1 G4 1 A4 1 G4 1|B4 1.5 A4 .5 E4 1 G4 1|A4 1 C#5 1 B4 1 r 1|G4 1.5 A4 .5 E4 2|D4 1 G4 1 B4 2|C5 1 B4 .5 A4 .5 E4 1 G4 1|E4 3 r 1'
    B='E5 2 D5 1 G5 1|F#5 1.5 D5 .5 A4 2|B4 1 D5 1 F#5 2|E5 3 r 1|E5 1 G5 1 C6 2|A5 1 F#5 1 D5 2|C#5 1 E5 1 A5 1 G5 1|E5 3 r 1'
    lead('clarinet',A,4,78); lead('panflute',B,12,73); lead('clarinet',A,20,80); lead('panflute','|||r 2 E5 .5 A5 .5 C#6 1||||r 2 B4 .5 E5 .5 G5 1',20,60)
    lead('clarinet','G4 4|F#4 2 A4 2|D4 4|G4 3 r 1|E4 2 G4 2|F#4 4|E4 4|A3 1 C#4 1 E4 1 r 1',12,56); calls('clarinet','r 1 E4 .5 G4 .5 C#5 1.5 r .5',(1,3,29),68); tiptoe(H,C,44)
    for t,d,b,c in chords(H,C):
        bar=t//BB
        for i,q in enumerate((.5,1.5,2.5,3.5) if bar%2==0 else (0,1,2.5,3)): put('vibes',t+q,1.4,c[(i*2+bar)%3],50-i*3,.012)
        for n in c[:2]: put('halo',t,d,n,52,0)
        if bar>=12 and bar<28:
            for n in c: put('strings',t,d,n-12 if n>66 else n,52,0)
    for b,q,n in((0,2,'B5 D6 G6'),(2,2,'G6 D6 B5'),(3,2.5,'A5 C#6 E6'),(5,2,'C6 E6 G6'),(7,2.5,'E6 C#6 A5'),(9,2,'B5 D6 G6'),(11,2,'E5 G5 B5 E6'),(15,2,'G6 E6 B5'),(19,1.5,'A5 C#6 E6 A6'),(21,2,'C6 E6 G6'),(25,2,'B5 D6 G6'),(27,1.5,'E6 B5 G5 E5'),(28,2,'B5 D6 G6'),(30,2,'G6 D6 B5'),(31,2,'F#5 B5 D6')): bells('drops',b,q,n,60,.5,1.4)
    for b,n in((4,'E3 B3 E4 G4 B4'),(12,'C4 E4 G4 C5 E5'),(16,'C4 E4 G4 C5 E5'),(20,'E3 B3 E4 G4 B4'),(28,'E3 B3 E4 G4 B4')): roll('harp',b,n,48,0,.1,3.5)

def shore2():
    global RT; RT=1.9
    inst('marimba',12,-3.5,-.12,9000,.26); inst('rock',12,-9.5,.15,6000,.22); inst('ocarina',79,-4,-.08,8500,.28); inst('recorder',74,-4.5,.16,7000,.28); inst('pizz',45,-12,.05,4500,.2)
    inst('harp',46,-7.5,.3,13000,.32); inst('celesta',8,-11,-.35,13000,.34); inst('strings',49,-14,.1,5500,.3,.3); inst('shaker','drums',-26,.4,8000,.15)
    C={'G':'G2 D4 G4 B4','Em':'E3 E4 G4 B4','D':'D3 D4 F#4 A4','Am':'A2 E4 A4 C5','C':'C3 E4 G4 C5','Dq':'D3 D4 G4 A4'}
    AH='G Em G D G Em Am/D G '; H='G C G D '+AH*2+'C G Am D C G Am D '+'Em C G D Em C Am D '+AH+'G C G C G C Am Dq'
    A='B5 3 A5 2 D5 1|E5 2 G5 1 A5 3|B5 3 D6 2 B5 1|A5 5 r 1|B5 3 A5 2 D5 1|E5 2 G5 1 D6 3|C6 2 B5 1 A5 2 F#5 1|G5 5 r 1'
    B='E5 3 D5 2 C5 1|D5 2 B4 1 G4 3|C5 2 E5 1 A5 3|F#5 5 r 1|G5 3 E5 2 C5 1|D5 2 G5 1 B5 3|A5 2 G5 1 E5 2 G5 1|F#5 5 r 1'
    Z='G5 3 E5 3|E5 2 D5 1 C5 3|B4 2 D5 1 G5 3|F#5 5 r 1|G5 3 B5 3|G5 2 E5 1 C5 3|A4 2 C5 1 E5 3|D5 5 r 1'
    lead('marimba',A,4,78); lead('marimba',A,12,78); lead('ocarina',A,12,64); lead('recorder',B,20,72); lead('ocarina',Z,28,72); lead('marimba',A,36,80); lead('ocarina',A,36,62)
    lead('marimba','|||r 2 A4 1 D5 1 E5 1 A5 1||||r 2 A5 1 F#5 1 E5 1 D5 1',20,66); lead('marimba','|||r 2 D5 1 E5 1 F#5 1 A5 1||||r 2 F#5 1 A5 1 B5 1 D6 1',28,66)
    calls('marimba','D5 1 G5 1 A5 1 D6 3',(0,2,44,46,48,50),68); lead('recorder','D5 6|B4 6|G5 6|F#5 5 r 1|D5 6|B4 6|E5 3 D5 3|B4 5 r 1',36,54)
    for t,d,b,c in chords(H,C):
        bar=t//BB
        for i in range(d): put('rock',t+i,1,[c[0]-(12 if c[0]>62 else 0),c[1],c[2],c[1],c[2],c[1]][i],(54 if i%3==0 else 42),.009)
        put('pizz',t,1.5,b if b>=40 else b+12,54)
        if 20<=bar<44:
            for n in c[:2]: put('strings',t,d,n,52,0)
        if bar%4<2:
            for i in(0,2,3,5): i<d and put('shaker',t+i,.5,82,46 if i%3==0 else 36)
    ROLL=dict(G='G3 D4 G4 B4 D5 G5',C='C4 E4 G4 C5 E5 G5',Em='E3 B3 E4 G4 B4 E5',Am='A3 E4 A4 C5 E5',D='D3 A3 D4 F#4 A4 D5')
    for b in(0,4,8,12,16,20,24,28,32,36,40,44,48): roll('harp',b,ROLL[H.split()[b]],50,0,.1,6)
    for b in(3,19,35): roll('harp',b,'D6 B5 G5 D5 B4' if b==19 else 'D6 A5 F#5 D5 A4',42,2,.12,4)
    for b,q,n in((1,1,'E6 G6 C7'),(3,2,'A6 F#6 D6'),(7,3,'D6 F#6 A6'),(11,2,'B6 G6 E6 D6'),(15,3,'D6 F#6 A6'),(19,2,'D6 G6 B6'),(23,3,'A6 F#6 D6'),(27,2,'A5 D6 F#6 A6'),(31,3,'A6 F#6 D6'),(39,3,'D6 F#6 A6'),(43,2,'B6 G6 E6 D6'),(45,1,'E6 G6 C7'),(47,1,'C7 G6 E6'),(49,1,'E6 G6 C7'),(51,2,'A6 G6 D6')): bells('celesta',b,q,n,48,1,2)
    wood('celesta')

def mountain2():
    global RT; RT=2.5
    lowhorns(); inst('bell',8,-5.5,-.15,11000,.36); inst('tune',46,-7,.05,9000,.34); inst('flute',73,-4,.16,7500,.34); inst('strings',48,-9,.05,4000,.3,.3); inst('high',49,-15,.2,6000,.32,.3); inst('harp',46,-6.5,.28,11000,.32)
    inst('glock',9,-13,-.35,12000,.38); inst('timpani',47,-16,0,2000,.3); inst('pad',89,-17,0,2600,.3,.3)
    C={'Eb':'Eb2 G3 Bb3 Eb4','Cm':'C2 G3 C4 Eb4','Ab':'Ab1 Ab3 C4 Eb4','Bb':'Bb1 F3 Bb3 D4','Gm':'G2 G3 Bb3 D4','Fm':'F2 Ab3 C4 F4','Bs':'Bb1 F3 Bb3 Eb4'}
    AH='Eb Cm Ab Bb Eb Gm Ab/Bb Eb '; H='Eb Ab Eb Bs '+AH+'Ab Bb Gm Cm Ab Fm Bs Bb '+AH+'Eb Ab Eb Bs'
    A='G4 1.5 F4 .5 Bb3 2|C4 1 Eb4 1 F4 1 G4 1|Ab4 1 G4 .5 F4 .5 Eb4 2|F4 3 r 1|G4 1.5 F4 .5 Bb3 2|D4 1 F4 1 Bb4 2|C5 1 Bb4 .5 Ab4 .5 F4 1 D4 1|Eb4 3 r 1'
    B='C6 2 Bb5 1 Ab5 1|F5 1 Bb5 1 D6 2|D6 1 Bb5 1 G5 2|Eb5 3 r 1|Eb5 1 Ab5 1 C6 2|Ab5 1 F5 1 C5 2|Eb5 1 F5 1 Bb5 2|F5 3 r 1'
    hum('G3|Ab3|G3|F3','Eb3|Eb3|Eb3|Bb2',0); hum('G3|G3|Ab3|F3|G3|Bb3|Ab3 2 F3 2|G3','Eb3|Eb3|Eb3|D3|Eb3|D3|Eb3 2 D3 2|Eb3',4); hum('Ab3|Bb3|Bb3|G3|Ab3|Ab3|Bb3|Bb3','Eb3|F3|G3|Eb3|Eb3|F3|F3|F3',12)
    hum('G3|G3|Ab3|F3|G3|Bb3|Ab3 2 F3 2|G3','Eb3|Eb3|Eb3|D3|Eb3|D3|Eb3 2 D3 2|Eb3',20,6); hum('G3|Ab3|G3|F3','Eb3|Eb3|Eb3|Bb2',28)
    for k in('bell','tune'): lead(k,A,4,66,12); lead(k,A,20,58,12)
    lead('flute',B,12,73); lead('flute',A,20,70,12)
    calls('bell','Bb4 1 Eb5 1 F5 2',(0,2,28,30),56); lead('flute','|r 1 Eb5 1 C5 1 Ab5 1||r 1 Bb4 1 Eb5 1 F5 1',28,58)
    for t,d,b,c in chords(H,C):
        bar=t//BB; lo=b if b>=36 else b+12; put('strings',t,d,lo,60,0); put('strings',t,d,lo+7,52,0)
        for n in c[:2]: put('pad',t,d,n,54,0)
        if 16<=bar<28:
            for n in c[1:]: put('high',t,d,n+12,54,0)
        up=[lo,c[0],c[1],c[2],c[0]+12,c[2],c[1],c[0]]
        for i in range(d*2): put('harp',t+i/2,min(1.5,d-i/2),up[i],(54 if i==0 else 45),.01)
        if bar in(4,12,20,28) or bar==0: put('timpani',t,2,lo if lo>=40 else lo+12,46)
    swell('strings',4,78,104); swell('high',4,64,100)
    for b,q,n in((1,1,'Eb6 C6 Ab5'),(3,1,'Bb5 Eb6 F6 Bb6'),(7,2,'D6 F6 Bb6'),(11,2,'G6 F6 Eb6 Bb5'),(13,2,'F6 D6 Bb5'),(15,2,'C6 Eb6 G6'),(19,1,'Bb5 D6 F6 Bb6'),(23,2,'D6 F6 Bb6'),(27,2,'G6 F6 Eb6 Bb5'),(29,2,'Eb6 C6 Ab5'),(31,1.5,'Bb6 F6 Eb6')): bells('glock',b,q,n,50,.5,2)

def seamantis():   # she sews and snips: a wild waltz for strings alone, with needle-quick notes and drums under it
    global RT; RT=1.5
    inst('fiddle',40,-2,-.1,10000,.24,.03); inst('violins',(20,48),-4,.12,10000,.24,.05); inst('needle',(25,48),-10,-.4,9000,.12,.055); inst('stitch',(25,45),-6.5,-.4,9000,.12); inst('pizz',45,-6,.25,7000,.16)
    inst('cello',(40,48),-4.5,-.2,7000,.14,.075); inst('bass',(50,48),-6,.05,4000,.1,.075); inst('trem',44,-10,.3,8000,.28,.05); inst('harpsi',6,-13,.35,9000,.18)
    inst('taiko',116,-5.5,0,4000,.18); inst('timpani',47,-8,.1,4000,.24); inst('kit','orch',-9,0,14000,.18); inst('snips','drums',-14,-.3,12000,.14)
    C={'Am':'A1 A3 C4 E4','E':'E2 G#3 B3 E4','E7':'E2 G#3 B3 D4','Dm':'D2 A3 D4 F4','F':'F2 A3 C4 F4','G':'G1 G3 B3 D4','C':'C2 G3 C4 E4','Bb':'Bb1 Bb3 D4 F4'}
    H='Am Am Bb E '+'Am Am E E7 Am Dm E7 Am Am Am E E7 F Dm E7 Am '+'F G C Am Dm Am E E7 F G C Am Bb Am E E7 '+'Am F Dm E7 Am F Bb E7 '+'Am Am E E7 Am Dm E7 Am Am Am E E7 F Dm E7 Am '
    A='C6 2 B5 1|E5 2 A5 1|G#5 1 B5 1 D6 1|B5 3|C6 2 B5 1|A5 1 D6 1 F6 1|E6 1 D6 1 G#5 1|A5 2 r 1|C6 2 B5 1|E6 2 C6 1|B5 .5 C6 .5 B5 1 G#5 1|E5 3|F5 1 A5 1 C6 1|D6 1 F6 1 A6 1|G#6 1 E6 .5 D6 .5 B5 .5 G#5 .5|A5 2 r 1'
    B='A5 2 C6 1|B5 2 D6 1|E6 3|C6 2 A5 1|D6 1 F6 1 E6 .5 D6 .5|C6 1 E6 1 D6 .5 C6 .5|B5 1 D6 1 C6 .5 B5 .5|G#5 3|A5 2 C6 1|B5 2 D6 1|E6 2 G6 1|E6 2 C6 1|D6 1 F6 1 D6 1|C6 1 E6 1 C6 1|B5 .5 C6 .5 D6 .5 E6 .5 F6 .5 D6 .5|G#6 3'
    lead('fiddle',A,4,88); lead('violins',B,20,90); lead('fiddle',B,20,84,-12); lead('fiddle','E5 2 D#5 1|C5 3|D5 1 F5 1 A5 1|G#5 2 B5 1|C6 2 B5 1|A5 2 F5 1|D5 1 F5 1 Bb5 1|G#5 1 B5 1 E6 1',36,84)
    lead('violins',A,44,96); lead('fiddle',A,44,92,-12)
    for t,d,b,c in chords(H,C):
        bar=t//3; quiet=36<=bar<42; full=20<=bar<36 or bar>=44; low=b if b>=36 else b+12
        put('bass',t,.8,low,96 if not quiet else 60,.004); put('cello',t,.6,low+12 if low<43 else low,96 if not quiet else 64,.004)
        for q in(1,2):
            for n in c: put('pizz',t+q,.5,n,78 if q==1 else 70,.005)
            if not quiet: put('cello',t+q,.4,c[0]-12,74,.004); put('cello',t+q+.5,.35,c[1]-12,68,.004)
            if not quiet and full: put('bass',t+q,.5,low+7 if bar%2 else low,76,.004)
        if not quiet and bar>=4:   # the needle: six quick notes a bar and more, stepping around the chord by half steps
            s=[c[0]+12,c[0]+11,c[0]+12,c[1]+12,c[2]+12,c[2]+11,c[2]+12,c[1]+12,c[0]+12,c[1]+12,c[2]+12,c[1]+12]
            for i in range(12): [put(k,t+i/4,.13,s[i],(86 if i%4==0 else 62)+(6 if full else 0),.003) for k in('needle','stitch','hands','shake','toms','log')]
        if bar<4 or full or 40<=bar<44:
            for n in c: put('trem',t,3,n+(12 if full else 0),80 if full else 88,0)
        for i,n in enumerate((c[0]+12,c[1]+12,c[2]+12)): put('harpsi',t+i,.6,n,70,.004)
        put('timpani',t,.8,b+12 if b<40 else b,96 if not quiet else 50)
    for b in(0,1,2,3): lead('violins',['A5 .25 C6 .25 E6 .5 r 2','A5 .25 C6 .25 E6 .5 r 2','Bb5 .25 D6 .25 F6 .5 r 2','E5 .5 G#5 .5 B5 .5 D6 .5 E6 .5 G#6 .5'][b],b,104)
    for bar in range(60):
        x=bar*3; quiet=36<=bar<42; full=20<=bar<36 or bar>=44
        for q,w in((.5,52),(1.5,48),(2,66),(2.5,50)) if bar%2==0 else ((.5,50),(1,64),(1.5,48),(2.5,58)): put('snips',x+q,.1,42 if w<60 else 37,w,.003)   # the scissors
        if quiet: put('taiko',x,.6,40,60); continue
        for q,n,v in((0,38,114),(1,45,72),(1.5,45,60),(2,43,88))+(((2.5,45,84),) if bar%4==3 else ()): put('taiko',x+q,.5,n,v-(0 if full else 10),.004)
        put('kit',x,.5,36,104); put('kit',x+2,.3,38,84 if full else 70,.004)
        for i in range(1,8 if bar%8==3 else 1): put('kit',x+1+i/4,.15,38,50+i*7,.003)
    for b in(0,4,12,20,28,44,52): put('kit',b*3,3,59,100)
    for b in(3,43): [put('timpani',b*3+1+i/8,.14,40,50+i*4,.002) for i in range(16)]
    swell('trem',4,86,120)

def wartlock():   # a big old toad who does magic: one even groove of a big drum, hand drums, a low bouncing line, water drops, and a low clarinet that says a little and waits
    global RT; RT=1.4
    inst('taiko',116,-1.5,-.1,4500,.18); inst('toms',117,-6,.2,6000,.18); inst('hands','drums',-5,-.3,9000,.14); inst('shake','drums',-19,.4,8000,.1); inst('timpani',47,-7.5,.1,4000,.22)
    inst('log',12,-3.5,-.3,6000,.16); inst('pluck',(50,48),-4.5,.05,3500,.1,.075); inst('cello',(40,48),-8,-.2,5000,.14,.075)
    inst('clarinet',71,-4,-.12,5000,.24); inst('choir',52,-11,.05,5000,.36,.08); inst('drops',108,-9,.35,9000,.36)
    C={'Gm':'G1 G3 Bb3 D4','C':'C2 G3 C4 E4','Eb':'Eb2 G3 Bb3 Eb4','F':'F1 A3 C4 F4','D':'D2 F#3 A3 D4','Ab':'Ab1 Ab3 C4 Eb4'}
    H='Gm Gm Gm Gm Gm Gm Gm Gm '+'Gm Gm C Gm Gm Gm Ab Gm '+'Gm Gm Gm Gm '+'Eb Eb Gm Gm Ab Ab D D '+'Gm Gm Gm Gm '
    say=lambda text,bar,v=80: lead('clarinet',text,bar,v)
    say('D4 .5 r .5 C4 .5 F3 .5 r 1 G3 .5 Bb3 .5|G3 1 r 3',8); say('E4 .5 r .5 D4 .5 C4 .5 r 2|Bb3 .5 G3 .5 r 3',10); say('D4 .5 r .5 C4 .5 F3 .5 r 1 G3 .5 Bb3 .5|D4 1 r 3',12); say('Eb4 .5 r .5 C4 .5 Ab3 .5 r 2|G3 1 r 3',14)
    say('r 2 G3 .5 Bb3 .5 Eb4 1|r 4',20); say('r 2 D4 .5 C4 .5 G3 1|r 4',22); say('r 2 Ab3 .5 C4 .5 Eb4 1|r 4',24); say('r 2 D4 .5 C4 .5 A3 .5 F#3 .5|r 4',26)
    for t,d,b,c in chords(H,C):
        bar=t//4; low=b if b>=36 else b+12; solo=16<=bar<20
        for q,n in(((0,0),(.75,0),(1.5,7),(2.5,12),(3,7),(3.5,0)) if bar%2==0 else ((0,0),(.75,0),(1.5,12),(2.25,7),(3,0),(3.5,7))):
            if solo and q>1: continue
            put('pluck',t+q,.3,low+n,104 if q==0 else 90,.004); put('log',t+q,.3,low+n+12,96 if q==0 else 82,.004); put('cello',t+q,.3,low+n,94,.004)
        for i in range(16):
            if i%4==2 and not(8<=bar<16 and bar%2==0): put('log',t+i/4,.2,c[(i//4+bar)%3]+(12 if i>7 else 0),64,.005)
        if not solo:
            for n in c: put('choir',t,3.85,n,74,0)
        if bar%2==0 and not solo: put('timpani',t,.9,low,100); put('timpani',t+2.5,.5,low,82)
    for bar in range(32):
        x=bar*4; solo=16<=bar<20
        if bar%8<2: beat=((0,38,120),(.75,38,84),(1.5,38,104),(3,38,96),(3.5,38,100))
        elif bar%2==0: beat=((0,38,120),(.75,38,90),(1.5,43,84),(2.5,38,106),(3.25,45,72))
        else: beat=((0,38,116),(.75,43,80),(1.75,38,96),(2.5,38,98),(3,45,84),(3.5,43,90))
        for q,n,v in beat: put('taiko',x+q,.6,n,v,.004)
        if bar%8>=2:
            for q in(1,3): put('toms',x+q,.4,50,92,.004)
        if bar!=0:
            for q,n,v in(((.5,63,84),(.75,63,66),(1.25,62,60),(1.5,64,94),(2,63,70),(2.25,62,58),(2.75,64,88),(3.25,63,74),(3.5,64,90),(3.75,64,72)) if bar%2==0 else ((.5,64,86),(1.25,63,74),(1.5,62,60),(1.75,64,92),(2.25,63,80),(2.75,63,66),(3,64,90),(3.5,61,84),(3.75,60,78))): put('hands',x+q,.2,n,v,.005)
        if bar%8>=2 or solo:
            for i in range(8): put('shake',x+i/2,.1,70,70 if i%2 else 48,.006)
        if bar%4==1: put('hands',x+1,.4,74,82); put('hands',x+1.5,.2,73,76)   # a croak
        if bar in(7,15,19,27): [put('toms',x+3+i/4,.2,n,86+i*3,.004) for i,n in enumerate((57,57,53,48))]   # a small turn of the drums, no more
    for b,q,n in((0,2,'G5 Bb5 D6'),(2,2,'D6 Bb5 G5'),(3,2,'G5 C6 D6'),(5,2,'G5 Bb5 D6'),(7,1,'D6 C6 G5'),(9,2,'G5 Bb5 D6'),(11,2,'C6 E6 G6'),(13,2,'D6 Bb5 G5'),(15,2,'G5 Bb5 D6'),(16,2,'G5 Bb5 D6 G6'),(17,2,'G6 D6 C6 Bb5'),(18,2,'G5 C6 D6'),(19,1,'D6 Bb5 G5'),(21,1,'Bb5 Eb6 G6'),(23,1,'D6 Bb5 G5'),(25,1,'C6 Eb6 Ab6'),(27,1,'A5 F#5 D5'),(29,2,'G5 Bb5 D6'),(30,2,'D6 Bb5 G5'),(31,2,'G5 C6 D6')): bells('drops',b,q,n,80,.5,.9)

def bellwether():   # a huge ram in a storm: horns in front, a gallop below, its bell tolling, and the mountain's own tune
    global RT; RT=2
    inst('horn',60,-1,-.15,6000,.28,.045); inst('horn2',60,-3.5,.2,4500,.3,.045); inst('trombone',57,-5,.25,5000,.22,.06); inst('tuba',58,-7,.05,3000,.16,.05); inst('brass',61,-8.5,.1,5500,.24,.03)
    inst('cello',(40,48),-5,-.2,7000,.14,.075); inst('bass',(50,48),-6.5,.05,4000,.1,.075); inst('bite',(40,45),-8,-.1,7000,.1); inst('violins',(20,48),-7,-.25,9000,.26,.05); inst('trem',44,-11,.2,8000,.28,.05); inst('choir',52,-9.5,.05,7000,.36,.08)
    inst('bell',14,-7,.15,9000,.45); inst('glock',9,-14,-.35,12000,.36); inst('taiko',116,-3.5,0,4000,.2); inst('timpani',47,-5,.1,4000,.26); inst('kit','orch',-7,0,14000,.22)
    C={'Dm':'D2 A3 D4 F4','G':'G1 B3 D4 G4','C':'C2 G3 C4 E4','Bb':'Bb1 Bb3 D4 F4','F':'F2 A3 C4 F4','Gm':'G1 Bb3 D4 G4','A':'A1 A3 C#4 E4','D5':'D2 A3 D4 A4','Eb':'Eb2 Bb3 Eb4 G4'}
    AH='Dm G Dm C Bb F Gm/A Dm '; H='D5 D5 Eb A '+AH*2+'Bb C Dm F Bb Gm A A '+'D5 Eb D5 A '+AH
    A='F4 1.5 E4 .5 A3 2|B3 1 D4 1 E4 2|F4 1.5 E4 .5 A4 2|G4 3 E4 1|F4 1.5 E4 .5 D4 2|A3 1 D4 1 C4 2|Bb3 1 D4 1 E4 1 C#4 1|D4 3 r 1'
    A2='F4 1.5 E4 .5 A4 2|B4 1.5 A4 .5 G4 2|A4 1.5 G4 .5 F4 1 D4 1|E4 3 G4 1|F4 1.5 E4 .5 D4 1 F4 1|A4 1.5 G4 .5 F4 2|G4 1 Bb4 1 A4 1 C#5 1|D5 3 r 1'
    B='D4 1.5 F4 .5 Bb4 2|C5 1.5 Bb4 .5 G4 2|A4 1 D5 2 C5 1|A4 3 F4 1|Bb4 1.5 A4 .5 F4 2|G4 1.5 A4 .5 Bb4 2|A4 1 C#5 1 E5 2|C#5 3 r 1'
    CALL='D4 1.5 A4 .5 D5 2|D4 .5 A4 .5 D5 1 A4 2|Eb4 1.5 Bb4 .5 Eb5 2|E4 .5 A4 .5 C#5 1 E5 2'
    lead('horn',CALL,0,106); lead('horn2',CALL,0,98,-12); lead('horn',A,4,96); lead('horn2',A,4,84,-12)
    lead('horn',A2,12,102); lead('horn2','A3 2 D4 2|D4 2 B3 2|D4 2 A3 2|C4 2 E4 2|D4 2 Bb3 2|C4 2 A3 2|D4 2 E4 2|A4 3 r 1',12,88); lead('violins',A2,12,84,12)
    lead('horn',B,20,106); lead('horn2',B,20,96,-12); lead('violins',B,20,92,12)
    lead('horn','D4 .5 A4 .5 D5 3|r 1 Eb4 .5 Bb4 .5 Eb5 2|D4 .5 A4 .5 D5 3|E4 .5 A4 .5 C#5 .5 E5 .5 A4 2',28,102); lead('horn2','r 2 D4 .5 A4 .5 D5 1|r 3 Eb4 .5 Bb4 .5|r 2 D4 .5 A4 .5 D5 1|r 2 C#4 .5 E4 .5 A4 1',28,84)
    lead('horn',A2,32,110); lead('horn2',A,32,100,-12); lead('violins',A2,32,96,12)
    for t,d,b,c in chords(H,C):
        bar=t//4; brk=28<=bar<30; full=12<=bar<28 or bar>=32; low=b if b>=36 else b+12
        for q in range(d):   # hooves: long, short, short
            for o,l,v in((0,.4,96),(.5,.2,72),(.75,.2,78)):
                if brk: continue
                p=low+(7 if o==.75 and q==d-1 else 0); put('cello',t+q+o,l,p+(12 if p<38 else 0),v,.004); put('bite',t+q+o,l,p+12,v-6,.004); put('bass',t+q+o,l,p,v,.004)
        for q in((0,2.5,3) if bar%2 else (0,1.5)):
            if q<d and not brk and bar>=4:
                for n in c: put('trombone',t+q,.45,n-12,102 if q==0 else 90,.004)
                put('tuba',t+q,.5,low,98,.004)
        if bar<4 or brk or full:
            for n in c: put('trem',t,d,n+12,88,0); put('choir',t,d*.97,n+(12 if 20<=bar<28 or bar>=32 else 0),86,0)
        if full and d==4 and bar%2: [put('brass',t+3.5,.4,n,98,.004) for n in c]
        if not brk: put('timpani',t,.8,b+12 if b<41 else b,110); d==4 and [put('timpani',t+q,.4,b+12 if b<41 else b,92) for q in(2.5,2.75,3)]
    for bar in range(40):
        x=bar*4; brk=28<=bar<30; big=20<=bar<28 or bar>=32
        if brk:
            put('taiko',x,1,36,112); put('kit',x,2,36,108); [put('kit',x+2+i/8,.15,36,30+i*4,.003) for i in range(16)]; continue
        for q in range(4):
            for o,v in((0,112 if q%2==0 else 92),(.5,62),(.75,72)): put('taiko',x+q+o,.4,38 if o==0 else 45,v,.004)
        put('kit',x,.5,36,114); put('kit',x+2.5,.5,36,96)
        for q in(1,3): put('kit',x+q,.4,38,108 if big else 92,.004); put('kit',x+q+.5,.1,38,52); put('kit',x+q+.75,.1,38,60)
        if bar%4==3:
            for i in range(8): put('kit',x+2+i/4,.15,38,62+i*7,.003); put('taiko',x+2+i/4,.2,[50,50,47,47,45,45,40,40][i],80+i*5,.003)
    for b in(0,2,4,12,16,20,24,28,32,36): put('kit',b*4,4,59,112)
    for b in(3,11,19,27,31,39): [put('timpani',b*4+2+i/8,.14,45,50+i*4,.002) for i in range(16)]   # thunder
    for b in(0,1,4,8,12,16,20,24,28,29,30,32,36): put('bell',b*4,4,62 if b not in(29,) else 63,104)   # its bell
    for b in(28,30): put('bell',b*4+2,2,57,86)
    for b,q,n in((7,1,'E6 G6 C7'),(11,2,'A5 D6 F6'),(15,1,'E6 G6 C7'),(23,1,'F6 C6 A5'),(27,1,'A5 C#6 E6 A6'),(29,2,'G6 Eb6 Bb5'),(35,1,'E6 G6 C7')): bells('glock',b,q,n,72,.5,1.5)
    swell('trem',4,86,120); swell('choir',4,90,118)

# --- A third song for each region, with a tune, a beat and a key of its own (Becca, 30 December 2026). No plucked strings, so nothing can pass for a guitar. ---
def meadow3():   # skipping: a swung step, someone whistles, a bassoon hops below, a xylophone plays in the middle
    global RT; RT=1.3
    inst('whistle',78,-4.5,-.06,7500,.24); inst('ocarina',79,-3,.1,8500,.26); inst('xylo',13,-6.5,.25,8500,.22); inst('bassoon',70,-7,-.1,3500,.14); inst('marimba',12,-9,-.28,7000,.18)
    inst('musicbox',10,-10.5,.38,12000,.3); inst('shaker','drums',-25,.35,8000,.1); inst('strings',49,-16,.1,5000,.25,.3)
    C={'D':'D3 F#4 A4 D5','G':'G2 G4 B4 D5','Gm':'G2 G4 Bb4 D5','A':'A2 E4 G4 C#5','Bm':'B2 F#4 B4 D5','F#m':'F#2 F#4 A4 C#5','E':'E3 E4 G#4 B4','Em':'E3 E4 G4 B4'}
    A2H='D D G Gm D A D D '; H='D G D A D D G G D D A A '+A2H+'Bm F#m G D Bm E A A G D G D Em D E A '+A2H
    HK='r .5 A5 .5 F#5 .5 A5 .5 D5 1 r 1|r .5 A5 .5 F#5 .5 A5 .5 E5 1 D5 1|r .5 B5 .5 G5 .5 B5 .5 D6 1.5 B5 .5|'
    A=HK+'A5 .5 G5 .5 E5 1 r 2|r .5 A5 .5 F#5 .5 A5 .5 D5 1 r 1|F#5 .5 G5 .5 A5 .5 B5 .5 A5 1 F#5 1|E5 .5 F#5 .5 G5 .5 E5 .5 C#5 1 E5 1|A5 2 r 2'
    A2=HK+'Bb5 1 A5 .5 G5 .5 D5 1 r 1|A5 1 F#5 .5 D5 .5 E5 1 F#5 1|G5 .5 F#5 .5 E5 .5 C#5 .5 A4 1 B4 .5 C#5 .5|D5 2 r 2|r 4'
    B='F#5 1.5 D5 .5 B4 1 D5 1|C#5 1.5 A4 .5 C#5 2|B4 1 D5 1 G5 1 F#5 1|A5 3 r 1|B5 1.5 A5 .5 F#5 1 D5 1|E5 1 G#5 1 B5 2|A5 1 C#6 .5 B5 .5 A5 1 E5 1|A5 .5 G5 .5 F#5 .5 E5 .5 r 2'
    X='B5 .5 D6 .5 B5 .5 G5 .5 D5 1 r 1|A5 .5 D6 .5 A5 .5 F#5 .5 D5 1 r 1|G5 .5 B5 .5 D6 .5 E6 .5 D6 1 B5 1|A5 2 r 2|G5 .5 E5 .5 G5 .5 B5 .5 E6 1 r 1|F#5 .5 D5 .5 F#5 .5 A5 .5 D6 1 r 1|B5 .5 G#5 .5 E5 .5 G#5 .5 B5 1 D6 1|C#6 1 A5 1 r 2'
    lead('whistle',A,4,72); lead('whistle',A2,12,74); lead('ocarina',B,20,74); lead('xylo',X,28,72); lead('whistle','|||r 2 A5 .5 B5 .5 A5 1||||r 2 E5 .5 G5 .5 A5 1',28,62)
    lead('whistle',A2,36,74); lead('xylo',HK.rstrip('|'),36,56,0); lead('xylo','r 2 A5 .5 E5 .5 C#5 1',3,58); lead('xylo','r 2 D5 .5 F#5 .5 A5 1',43,56)
    for t,d,b,c in chords(H,C):
        bar=t//BB; put('bassoon',t,.45,b,68); put('bassoon',t+2,.45,b+7 if b+7<=52 else b-5,60)
        if bar%4==3: put('bassoon',t+3,.4,b+4 if b not in(42,) else b+3,54); put('bassoon',t+3.5,.4,b+2,50)
        for q in(1,3):
            for n in c[:2] if bar<12 or 20<=bar<28 else c: put('marimba',t+q,.5,n,50)
        if bar>=4:
            for q in(1,1.5,3,3.5): put('shaker',t+q,.3,82,50 if q%1==0 else 36,.004)
        if 20<=bar<28:
            for n in c[:2]: put('strings',t,d,n,52,0)
    for b,q,n in((1,2,'B5 D6 G6'),(7,2,'G6 E6 D6'),(11,2,'E6 G6 A6'),(18,1,'D6 F#6 A6'),(23,2.5,'F#6 A6 D7'),(27,2,'C#6 E6 G6'),(42,1,'D6 F#6 A6')): bells('musicbox',b,q,n,48,.5,1)

def hollow3():   # a waltz of toadstools: little bells turn over chords that slide into each other, the low clarinet hops and later sings
    global RT; RT=2.0
    inst('celesta',8,-3,-.12,10000,.32); inst('clarinet',71,-3,.08,5500,.26); inst('hop',71,-8,.05,2600,.18); inst('vibes',11,-10,.28,7000,.3); inst('bottle',76,-10,-.25,4500,.36)
    inst('taps','drums',-21,.35,5000,.3); inst('drops',108,-10.5,-.38,9000,.4); inst('halo',89,-18,0,2600,.3,.3)
    C={'F':'F3 A4 C5 E5','G':'F3 G4 B4 D5','Dm':'D3 F4 A4 C5','E':'E3 G#4 B4 D5','Am':'A3 A4 C5 E5','A':'A3 A4 C#5 E5','C':'C4 G4 C5 E5','Ab':'Ab3 Ab4 C5 Eb5','Fm':'F3 Ab4 C5 F5'}
    two=lambda s: ' '.join(x+' '+x for x in s.split())+' '
    H=two('F G')+two('F G F G Dm E Am Am')+two('F G F G Dm E A A')+two('C Ab C Ab F Fm C E')+two('F G F G Dm E A A')
    O='A5 1 C6 1 E6 1|E6 2 C6 1|D6 2 B5 1|B5 3|A5 1 C6 1 E6 1|G6 2 E6 1|D6 3|r 3|F5 1 A5 1 D6 1|'
    A=O+'C6 2 A5 1|B5 1 G#5 1 B5 1|E5 2 r 1|A5 1 C6 1 B5 1|A5 1 E5 1 C5 1|E5 3|r 3'; A2=O+'F6 2 D6 1|E6 1 D6 1 B5 1|G#5 2 B5 1|A5 3|C#6 3|E6 3|r 3'
    B='G4 2 E4 1|C4 2 E4 1|Eb4 2 C4 1|Ab3 3|G4 2 E4 1|C5 2 G4 1|Ab4 2 Eb4 1|C4 3|A4 2 F4 1|C4 1 F4 1 A4 1|Ab4 2 F4 1|C4 3|E4 1 G4 1 C5 1|B4 2 G4 1|G#4 2 B4 1|E4 3'
    lead('celesta',A,4,70); lead('celesta',A2,20,72); lead('clarinet',B,36,76); lead('celesta',A2,52,72)
    lead('bottle','A4 3|C5 3|B4 3|G4 3|A4 3|C5 3|B4 3|D5 3|A4 3|D5 3|B4 3|G#4 3|A4 3|A4 3|C#5 3|r 3',52,62); lead('bottle','A4 3|C5 3|B4 3|G4 3',0,58)
    lead('celesta','|||r 1 C6 1 Eb6 1||||r 1 Eb6 1 C6 1||||r 1 F6 1 C6 1||||r 1 G#5 1 B5 1',36,54)
    for t,d,b,c in chords(H,C):
        bar=t//BB; put('hop',t,.7,b if bar%2==0 else b-5 if b-5>=52 else b+7 if b+7<=58 else b,64)
        for q in(1,2): 
            for n in c[:2] if q==1 else c[1:]: put('vibes',t+q,.8,n-12 if 36<=bar<52 and n>74 else n,46 if q==1 else 42,.01)
        if bar>=4 and bar%2: put('taps',t+1,.3,76,46,.008); put('taps',t+2,.3,77,42,.008)
        if bar>=20:
            for n in c[:2]: put('halo',t,d,n-12,52,0)
    for b,n in((11,'D6 G6 B6'),(19,'E6 C6 A5'),(27,'D6 G6 B6'),(35,'E6 A6 C#7'),(59,'B6 G6 D6'),(67,'C#7 A6 E6')): bells('drops',b,0,n,54,1,1)

def mountain3():   # high air: one small pattern of bells goes round and round, the ground moves below it, and pan pipes leap over it
    global RT; RT=2.6
    lowhorns(); inst('panflute',75,-2.5,.06,8000,.36); inst('ring',11,-8,-.25,9000,.32); inst('ice',8,-13,.32,12000,.36); inst('glock',9,-15,-.38,11000,.42); inst('strings',48,-13,.05,4500,.32,.3)
    inst('timpani',47,-16,0,2000,.3); inst('shaker','drums',-27,.35,8000,.15)
    C={'E':'E3 E4 G#4 B4','B':'B2 D#4 F#4 B4','C#m':'C#3 E4 G#4 C#5','A':'A2 E4 A4 C#5','G#':'G#2 E4 G#4 B4','F#m':'F#2 F#4 A4 C#5'}
    two=lambda s: ' '.join(x+' '+x for x in s.split())+' '
    AH=two('E B C#m A'); H=two('E A')+AH*2+two('A G# F#m B')+AH+two('E A')
    A='E5 1 B5 3|G#5 1 F#5 1 E5 2|F#5 1 D#5 3|r 2 B4 1 D#5 1|E5 1 C#6 3|B5 1 G#5 1 E5 2|F#5 1.5 E5 .5 C#5 2|r 4'
    A2='E5 1 B5 3|C#6 1 B5 1 G#5 2|F#5 1 D#5 1 F#5 2|r 2 F#5 1 G#5 1|G#5 1 E5 1 C#6 2|B5 1 G#5 1 E5 2|F#5 1 E5 1 A5 2|E5 3 r 1'
    B='C#6 3 B5 1|A5 1 B5 1 C#6 2|B5 3 G#5 1|E5 4|A5 3 G#5 1|F#5 1 G#5 1 A5 2|B5 4|r 2 B4 1 D#5 1'
    lead('panflute',A,4,74); lead('panflute',A2,12,76); lead('panflute',B,20,77); lead('panflute',A2,28,75)
    h=lambda s:'|'.join(s.split()); hum(h('B3 B3 A3 A3'),h('E3 E3 E3 E3'),0); hum(h('B3 B3 F#3 F#3 G#3 G#3 A3 A3'),h('E3 E3 B2 B2 C#3 C#3 E3 E3'),12); hum(h('A3 A3 B3 B3 A3 A3 B3 B3'),h('E3 E3 E3 E3 F#3 F#3 F#3 F#3'),20,4)
    hum(h('B3 B3 F#3 F#3 G#3 G#3 A3 A3 B3 B3 A3 A3'),h('E3 E3 B2 B2 C#3 C#3 E3 E3 E3 E3 E3 E3'),28)
    P=V('B4 E5 F#5 B4 E5 F#5 B4 F#5')
    for t,d,b,c in chords(H,C):
        bar=t//BB
        for i in range(8):
            n=P[i]-(b==47 and P[i]%12==4); put('ring',t+i/2,.9,n,54 if i in(0,3,6) else 42,.006)
            if bar>=12 and i in(0,3,6): put('ice',t+i/2,1,n+12,48,.008)
            if 12<=bar<36: put('shaker',t+i/2,.3,82,48 if i in(0,3,6) else 32,.004)
        if bar>=4:
            put('strings',t,d,b+12 if b<40 else b,56,0); put('strings',t,d,c[0],52,0)
            if 20<=bar<36: put('strings',t,d,c[2],50,0)
        if bar in(12,20,24,28): put('timpani',t,2,b if b>=40 else b+12,46)
    swell('strings',4,80,106)
    for b,q,n in((7,1,'F#6 D#6 B5'),(11,1,'E6 F#6 B6'),(15,0,'B6 F#6 D#6'),(19,3,'B5 E6'),(23,1,'B6 G#6 E6'),(27,0,'F#6 B6 D#7'),(31,0,'B6 F#6 D#6'),(37,1,'E6 G#6 B6'),(39,1,'B6 F#6 E6')): bells('glock',b,q,n,52,.5,1.5)

def shore3():   # barefoot: a lazy sway off the beat on low marimba, a soft steel drum has the tune, a recorder answers
    global RT; RT=1.5
    inst('steel',114,-3,-.08,7000,.24); inst('recorder',74,-6.5,.14,7500,.28); inst('low',12,-4.5,.0,4500,.14); inst('marimba',12,-9,.3,7500,.2); inst('celesta',8,-11,-.35,12000,.32)
    inst('shaker','drums',-24,.38,8000,.1); inst('taps','drums',-23,-.3,5000,.22); inst('strings',49,-15,.1,5000,.28,.3)
    C={'C':'C3 E4 G4 C5','F':'F2 F4 A4 C5','G':'G2 D4 G4 B4','Am':'A2 E4 A4 C5','Em':'E3 E4 G4 B4'}
    AH='C C F G C Am F/G C '; H='C F C G '+AH*2+'F G Em Am F G C C '+AH
    O='G4 .5 C5 .5 E5 .5 G5 1 E5 .5 r 1|G4 .5 C5 .5 E5 .5 D5 1 C5 .5 r 1|A4 .5 C5 .5 F5 .5 A5 1 F5 .5 r 1|G5 1.5 D5 .5 r 2|'
    A=O+'G4 .5 C5 .5 E5 .5 G5 1 E5 .5 r 1|A5 .5 G5 .5 E5 .5 C5 1 E5 .5 r 1|F5 1 A4 .5 C5 .5 B4 1 D5 1|C5 2 r 2'
    A2=O+'E5 .5 E5 .5 r .5 D5 .5 C5 1 r 1|E5 1 C5 .5 A4 .5 C5 1 r 1|F5 .5 E5 .5 D5 .5 C5 .5 B4 .5 G4 .5 B4 1|C5 2 r 2'
    B='A5 1.5 G5 .5 F5 1 C5 1|G5 1.5 F5 .5 D5 2|G5 1.5 E5 .5 B4 2|C5 1 E5 1 A5 2|A5 1.5 G5 .5 F5 1 A5 1|G5 1 B5 1 D6 2|C6 1.5 G5 .5 E5 2|r 4'
    lead('steel',A,4,72); lead('steel',A2,12,74); lead('recorder',B,20,74); lead('steel',A2,28,74)
    lead('recorder','|||r 2 B4 .5 D5 .5 G5 1||||r 2 E5 .5 G5 .5 C6 1',12,62); lead('recorder','E5 4|E5 4|C5 4|D5 3 r 1|E5 4|C5 4|A4 2 D5 2|E5 3 r 1',28,56)
    lead('steel','|||r 1.5 E5 .5 C5 .5 A4 .5 r 1||||r .5 G4 .5 C5 .5 E5 .5 G5 1 r 1',20,58)
    for t,d,b,c in chords(H,C):
        bar=t//BB
        for q,n,v in(((0,b,66),(1.5,b+7 if b+7<=52 else b-5,56),(3,b+12 if b<43 else b,56)) if d==4 else ((0,b,64),(1.5,b,52))): put('low',t+q,1,n,v,.008)
        for q in((1,2.5,3.5) if d==4 else (1,)):
            for n in c[:2] if bar<12 else c: put('marimba',t+q,.6,n,46,.008)
        if 20<=bar<28:
            for n in c[:2]: put('strings',t,d,n,52,0)
    for bar in range(4,NB):
        for i in range(8): put('shaker',bar*4+i/2,.3,82,46 if i%2 else 34,.004)
        if bar>=12: put('taps',bar*4+1.5,.3,77,44,.004); put('taps',bar*4+3,.3,76,40,.004)
    for b,q,n in((1,2,'A5 C6 F6'),(3,2,'D6 B5 G5'),(7,2.5,'B5 D6 G6'),(11,2,'C6 E6 G6'),(23,2.5,'E6 A6 C7'),(27,1.5,'G6 E6 D6 C6'),(31,2,'D6 G6 B6')): bells('celesta',b,q,n,48,.5,1)

HARP={'Bb':'Bb3 D4 F4 Bb4 D5','Eb':'Eb4 G4 Bb4 Eb5','Dm':'D4 F4 A4 D5','Cm':'C4 Eb4 G4 C5','Gm':'G3 D4 G4 Bb4','F':'F3 C4 F4 A4 C5'}

globals()[NAME]()
for k in [k for k in stems if not stems[k]]: del stems[k]
TUNE=dict(whistle=-13,bottle=-22,steel=11,bassoon=8)   # cents: these samples are a little off by themselves
def render(k):
    prog,_,ch=INST[k]; c=9 if prog in('drums','orch') else 0; bank,prog=prog if isinstance(prog,tuple) else (0,prog); M=lambda ty,**a: mido.Message(ty,channel=c,**a); ev=[(0,2,M('control_change',control=7,value=110))]
    if c==0: ev+=[(0,0,M('control_change',control=0,value=bank)),(0,1,M('program_change',program=prog))]
    if k in TUNE and NAME[-1]=='3': ev.append((0,2,M('pitchwheel',pitch=round(TUNE[k]/200*8192))))
    if prog=='orch': ev.append((0,1,M('program_change',program=48)))
    for t,q,v in cc[k]: ev.append((max(0,t+LEAD),3,M('control_change',control=q,value=max(0,min(127,v)))))
    for a,z,n,v in stems[k]: ev+=[(a+LEAD,5,M('note_on',note=n,velocity=v)),(z+LEAD,4,M('note_off',note=n))]
    ev.append((LEN+LEAD+6,9,M('control_change',control=7,value=110))); ev.sort(key=lambda e:(round(e[0]*1000),e[1]))
    m=mido.MidiFile(ticks_per_beat=500); tr=mido.MidiTrack(); m.tracks.append(tr); p=0
    for t,_,msg in ev: tk=round(t*1000); tr.append(msg.copy(time=tk-p)); p=tk
    f=f'{OUT}/{k}'; m.save(f+'.mid')
    subprocess.run(['fluidsynth','-niq','-R','0','-C',str(ch),'-g','0.5','-r',str(SR),'-O','float','-T','wav','-o','synth.midi-bank-select=gs','-F',f+'.wav',SF,f+'.mid'],check=True,capture_output=True)
    _,x=wavfile.read(f+'.wav'); n=int((LEN+LEAD+6)*SR); x=x.astype(np.float32); x=x/(32768 if abs(x).max()>4 else 1); return np.pad(x[:n],((0,max(0,n-len(x))),(0,0)))
def lp(x,f): return sosfilt(butter(1,f,fs=SR,output='sos'),x,axis=0)
def hp(x,f): return sosfilt(butter(2,f,'high',fs=SR,output='sos'),x,axis=0)
def loud(x):
    y=hp(x,100).mean(1); y=y+.6*hp(x,1500).mean(1); w=int(.4*SR); e=np.array([np.mean(y[i:i+w]**2) for i in range(0,len(y)-w,w)]); e=e[e>e.max()*.003]; return 10*np.log10(e.mean())
r=np.random.default_rng(3); n=int((RT+.5)*SR); t=np.arange(n)/SR
ir=r.standard_normal((n,2))*(np.exp(-t*6.9/RT)*(1-np.exp(-t/.02)))[:,None]; ir=hp(lp(lp(ir,3500),6000),180); ir=np.pad(ir,((int(.022*SR),0),(0,0))); ir/=np.sqrt((ir**2).sum(0))
dry=0; send=0
for k in stems:
    g,pan,f,rv=MIX[k]; x=hp(lp(render(k),f),35 if min(q[2] for q in stems[k])<55 else 120); L0=loud(x); x=x*10**((g-22-L0)/20)
    x=x*[np.cos((pan+1)*np.pi/4)*2**.5,np.sin((pan+1)*np.pi/4)*2**.5]; dry=dry+x; send=send+x*rv
wet=np.stack([fftconvolve(send[:,c],ir[:,c]) for c in(0,1)],1)[:len(dry)]; mix=dry+wet
a=int(LEAD*SR); L=round(LEN*SR); loop=mix[a:a+L].copy(); tail=mix[a+L:]; loop[:len(tail)]+=tail; loop[-a:]+=mix[:a]
wavfile.write(f'{OUT}/loop_raw.wav',SR,loop.astype(np.float32))
g=np.concatenate([loop[-SR:],loop,loop[:SR]]); wavfile.write(f'{OUT}/game.wav',SR,g.astype(np.float32)); print('samples in the song',L)   # the game's file: its last second, the song, and its first second again
w=int(4*SR); lv=[round(float(10*np.log10(np.mean(loop[i:i+w]**2))),1) for i in range(0,L-w//2,w)]
print(NAME,'length',round(LEN,1),'seam',round(float(abs(loop[0]-loop[-1]).max()),4),'usual step',round(float(np.percentile(abs(np.diff(loop,axis=0)),99)),4)); print('level every 4 s',lv)
allp=[(a,z,n,k) for k in stems for a,z,n,_ in stems[k] if k not in('shaker','taps')]; seen=set()
for a_,z_,n_,k_ in allp:
    for a2,z2,m,kk in allp:
        ov=min(z_,z2)-max(a_,a2)
        if kk!=k_ and abs(n_-m) in(1,13) and ov>.45 and k_ in('ocarina','recorder','clarinet','flute','bassoon','panflute','horn','whistle','celesta','steel','xylo','bottle'): print('RUB',k_,n_,kk,m,'bar',int(max(a_,a2)/(BB*60/BPM)),'for',round(ov,1))
