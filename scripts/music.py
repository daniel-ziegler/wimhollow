"""The calm music of the game. All notes are here. docs/guide/music.md says how to make the file.
Needs: apt install fluidsynth musescore-general-soundfont-lossless ffmpeg; pip install numpy scipy mido
Run: python3 scripts/music.py OUTDIR"""
import sys, os, random, subprocess, numpy as np, mido
from concurrent.futures import ThreadPoolExecutor
from scipy.io import wavfile
from scipy.signal import fftconvolve, butter, sosfilt, lfilter
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
SF='/usr/share/sounds/sf2/default-GM.sf2'; SR=44100; rng=random.Random(7)
BPM=84
# chord: piano pattern (8 eighths), strings/pad notes
C={'G':([43,50,57,59,62,66,62,57],[55,59,62]),'G6':([43,50,57,59,64,59,57,62],[55,59,62]),
'Em':([40,47,55,57,62,59,55,59],[55,59,62]),'C':([48,55,59,62,64,67,62,59],[55,59,64]),
'Dsus':([38,45,52,55,60,55,52,57],[55,57,60]),'Bm':([47,54,57,62,66,62,57,54],[57,62,66]),
'Am':([45,52,55,59,64,59,55,60],[55,59,64]),'D':([38,45,54,57,62,64,57,54],[54,57,62]),
'F':([41,48,57,64,67,64,57,52],[57,60,64]),'Cm':([48,55,57,63,57,55,51,55],[55,57,63])}
P=dict(D5=74,E5=76,Eb5=75,Fs5=78,G5=79,A5=81,B5=83,D6=86,E6=88,G6=91,B4=71,r=0)
def mel(bars):   # one string per bar: "note beats note beats"
    out=[]
    for b,s in enumerate(bars):
        t=0; w=s.split()
        for n,d in zip(w[::2],w[1::2]):
            d=float(d)
            if n!='r': out.append((b*4+t,d,P[n]))
            t+=d
        assert t in(0,4),(b,s,t)
    return out
A1=mel(["B5 1.5 A5 .5 D5 2","E5 1 G5 1 A5 2","B5 1.5 A5 .5 E5 1 G5 1","A5 3 r 1",
        "B5 1.5 A5 .5 D5 2","E5 1 G5 1 D6 2","B5 1 A5 .5 G5 .5 E5 1 A5 1","G5 3 r 1"])
A2=mel(["B5 1.5 A5 .5 D5 2","E5 1 G5 1 A5 2","B5 1.5 D6 .5 E6 2","D6 3 r 1",
        "B5 1.5 A5 .5 D5 2","E5 1 G5 1 A5 2","B5 1 A5 .5 G5 .5 A5 1 E5 1","G5 3 r 1"])
B =mel(["E6 2 D6 1 B5 1","D6 1.5 B5 .5 A5 2","B5 1 D6 1 A5 2","G5 3 r 1",
        "E6 2 G6 1 E6 1","D6 1 B5 1 A5 2","G5 1 A5 1 B5 1 D6 1","A5 3 r 1"])
A3=mel(["B5 1.5 A5 .5 D5 2","E5 1 G5 1 A5 2","B5 1.5 A5 .5 E5 1 G5 1","A5 3 r 1",
        "B5 1.5 A5 .5 D5 2","E5 1 G5 1 D6 2","B5 1 A5 1 G5 1 A5 1","G5 4"])
A2f=mel(["","","","r 2 E5 .5 G5 .5 A5 1","","","","r 2 D5 .5 E5 .5 G5 .5 B5 .5"])
A3f=mel(["","","","","G5 1.5 E5 .5 B4 2","B4 1 D5 1 G5 2","G5 1 E5 1 Eb5 2","D5 4"])
A4=mel(["B5 1.5 A5 .5 D5 2","E5 1 G5 1 A5 2","B5 1.5 D6 .5 E6 2","D6 3 r 1",
        "B5 1.5 A5 .5 D5 2","E5 1 G5 1 D6 2","B5 1 A5 .5 G5 .5 E5 1 A5 1","G5 3 r 1"])
CC=mel(["G5 2 B5 2","A5 3 r 1","G5 1 E5 1 D5 2","D5 3 r 1","G5 2 B5 2","D6 3 r 1","B5 1 A5 1 G5 1 E5 1","A5 3 r 1"])
B2f=mel(["G5 4","Fs5 4","Fs5 2 D5 2","B4 3 r 1","G5 4","E5 4","E5 4","D5 3 r 1"])
Of =mel(["B5 1.5 A5 .5 D5 2","E5 1 G5 3"])
H=['G','C','G','C', 'G','Em','C','Dsus','Bm','Em','Am/Dsus','G6', 'G','Em','C','Dsus','Bm','Em','Am/Dsus','G6',
   'C','D','Bm','Em','C','F','Am','Dsus', 'C','Em','Am','Dsus','G','Em','C/Cm','G6', 'Em','C','Am','Dsus',
   'G','C','G','C', 'G','Em','C','Dsus','Bm','Em','Am/Dsus','G6', 'Em','Bm','C','G','Em','Bm','Am','Dsus',
   'C','D','Bm','Em','C','F','Am','Dsus', 'C','Em','Am','Dsus','G','Em','C/Cm','G6', 'Em','C','Am','Dsus']
NB=len(H); I,a1,a2,b_,a3,o=0,4,12,20,28,36
a4,c_,b2,a5,o2=44,52,60,68,76
high=lambda b: b_<=b<a3 or b2<=b<a5
quiet=lambda b: b<4 or 36<=b<44 or b>=76
SLOW={11:.97,19:.97,27:.94,35:.95,51:.97,59:.97,67:.94,75:.96}   # none near the loop point
bt=[0]
for b in range(NB):
    for q in range(4): bt.append(bt[-1]+60/BPM/(1+(SLOW.get(b,1)-1)*(q+1)/4))
def T(x):
    i=min(int(x),NB*4-1); return bt[i]+(x-i)*(bt[i+1]-bt[i])
LEN=bt[-1]; LEAD=1.0   # 1 s of silence first so early attacks fit
stems={k:[] for k in('ocarina','flute','piano','strings','pad','harp','celesta','pizz')}; cc={k:[] for k in stems}
def put(k,t,d,n,v,j=.007,early=0):
    t0=max(-.9,T(t)+rng.gauss(0,j)-early); stems[k].append((t0,T(min(t+d,NB*4))+max(0,t+d-NB*4)*.7,n,int(max(1,min(127,v+rng.gauss(0,2))))))
def lead(k,notes,bar,vel):
    for i,(t,d,n) in enumerate(notes):
        t+=bar*4; nxt=notes[i+1][0]+bar*4 if i+1<len(notes) else 1e9
        long=d>=2; leg= .02 if abs(nxt-t-d)<.01 else 0
        put(k,t,d-(.12 if leg==0 or long and n==notes[min(i+1,len(notes)-1)][2] else -.01),n,vel+(n-81)*.8+(3 if t%4==0 else 0),.012,.02)
        a,z=T(t),T(min(t+d,NB*4))
        for s in range(9):   # breath swell, and vibrato late in long notes
            x=s/8; shape=np.sin(np.pi*min(1,.25+x*.75))
            cc[k].append((a-.02+x*(z-a),11,int(88+(20 if long else 10)*shape)))
            cc[k].append((a-.02+x*(z-a),1,int(max(0,(x-.35))*38) if long else 0))
lead('ocarina',A1,a1,72); lead('ocarina',A2,a2,76); lead('flute',A2f,a2,62)
lead('flute',B,b_,76); lead('ocarina',A3,a3,72); lead('flute',A3f,a3,58); lead('flute',Of,o,62)
lead('flute',A4,a4,72); lead('ocarina',CC,c_,68); lead('ocarina',B,b2,72); lead('flute',B2f,b2,54); lead('ocarina',A3,a5,72); lead('flute',A3f,a5,58); lead('flute',Of,o2,62)
halves=[]   # (beat, length, chord)
for b,h in enumerate(H):
    c=h.split('/'); halves+= [(b*4+i*4/len(c),4/len(c),x) for i,x in enumerate(c)]
for t,d,c in halves:
    arp,pad=C[c]; b=int(t//4); soft=quiet(b)
    for i in range(int(d*2)):
        put('piano',t+i/2,.5,arp[i],[54,42,45,47,50,45,43,41][i]+(4 if high(b) else -4 if soft else 0),.009)
    cc['piano']+=[(T(t)-.01,64,0),(T(t)+.06,64,110)]
    for n in pad: put('pad',t,d,n,60,0,.3)
    if a2<=b<o or c_<=b<o2:
        for n in pad[1:]: put('strings',t,d,n+(12 if high(b) else 0),58,0,.3)
        put('strings',t,d,arp[0] if arp[0]>=43 else arp[0]+12,52,0,.3)
for x in range(NB*4):
    b=x//4; m=1 if a2<=b<a3 else .0
    cc['strings'].append((T(x),11,int(76+18*np.sin(np.pi*((b-4)%8+x%4/4)/8))))
def roll(bar,notes,v=52,beat=0,gap=.07):
    for i,n in enumerate(notes): put('harp',bar*4+beat+i*gap*1.4,2.5,n,v-6+i*2,.004)
roll(0,[55,62,69,74,78],46); roll(a2,[55,62,66,71,74,78]); roll(a2+4,[59,66,69,74]); roll(b_,[60,64,67,71,76,79],56)
roll(b_+4,[60,64,67,71,76,79],56); roll(b_+5,[65,69,72,76],50); roll(a3,[60,67,71,74],46); roll(a3+7,[55,62,69,71,74,79],46); roll(40,[55,62,69,74,78],44); roll(a4+4,[59,66,69,74],46); roll(c_,[64,67,71,74],44); roll(c_+4,[64,67,71,74,79],44)
roll(b2,[60,64,67,71,76,79],54); roll(b2+4,[60,64,67,71,76,79],54); roll(b2+5,[65,69,72,76],48); roll(a5,[60,67,71,74],46); roll(a5+7,[55,62,69,71,74,79],46)
roll(79,[62,67,69,72,76],42); roll(39,[62,67,69,72,76],42)
roll(b_-1,[67,69,71,74,76,79,81,83],40,2.6,.12)
for bar,beat,ns in [(1,2,[83,86,88]),(3,1.5,[79,83,86,91]),(a1+3,2.5,[88,86,81]),(a1+7,2,[86,88,91]),(b_+3,2,[83,86,91]),(b_+7,2,[93,91,88,86]),(a3+3,2,[91,88,86]),(38,1,[83,86,88]),(39,1,[93,91,88,86]),
  (41,2,[83,86,88]),(43,1.5,[79,83,86,91]),(a4+3,2.5,[88,86,81]),(a4+7,2,[86,88,91]),(c_+1,2,[86,88,91]),(c_+3,2,[83,86,88]),(c_+5,2,[93,91,88]),(c_+7,1.5,[93,91,88,86]),
  (b2+3,2,[83,86,91]),(b2+7,2,[93,91,88,86]),(a5+3,2,[91,88,86]),(78,1,[83,86,88]),(79,1,[93,91,88,86])]:
    for i,n in enumerate(ns): put('celesta',bar*4+beat+i*.5,1.2,n,48-i*2,.01)
for t,d,c in halves:
    b=int(t//4)
    if a2+4<=b<a3 or b2<=b<a5:
        arp,_=C[c]; put('pizz',t,.5,arp[0] if arp[0]>=43 else arp[0]+12,50,.008)
        if d==4:
            for bb,n in((1.5,arp[2]+(0 if arp[2]>=55 else 12)),(3,arp[4])): put('pizz',t+bb,.5,n,42,.008)
PROG=dict(ocarina=(0,79),flute=(0,73),piano=(8,0),strings=(0,49),pad=(0,89),harp=(0,46),celesta=(0,8),pizz=(0,45))
def render(k):
    ev=[(0,0,mido.Message('control_change',control=0,value=PROG[k][0])),(0,1,mido.Message('program_change',program=PROG[k][1])),(0,2,mido.Message('control_change',control=7,value=110))]
    for t,c,v in cc[k]: ev.append((max(0,t+LEAD),3,mido.Message('control_change',control=c,value=max(0,min(127,v)))))
    for a,z,n,v in stems[k]: ev+=[(a+LEAD,5,mido.Message('note_on',note=n,velocity=v)),(max(z,a+.05)+LEAD,4,mido.Message('note_off',note=n))]
    ev.append((LEN+LEAD+6,9,mido.Message('control_change',control=7,value=110)))
    ev.sort(key=lambda e:(round(e[0]*1000),e[1])); m=mido.MidiFile(ticks_per_beat=500); tr=mido.MidiTrack(); m.tracks.append(tr); p=0
    for t,_,msg in ev: tk=round(t*1000); tr.append(msg.copy(time=tk-p)); p=tk
    mid=f'{OUT}/{k}.mid'; m.save(mid)
    subprocess.run(['fluidsynth','-niq','-R','0','-C','1' if k=='pad' else '0','-g','0.5','-r',str(SR),'-O','float','-T','wav','-o','synth.midi-bank-select=gs','-F',f'{OUT}/{k}.wav',SF,mid],check=True,capture_output=True)
    _,x=wavfile.read(f'{OUT}/{k}.wav'); N=int((LEN+LEAD+6)*SR); x=x.astype(np.float32); x=x/(32768 if abs(x).max()>4 else 1)
    return k,np.pad(x[:N],((0,max(0,N-len(x))),(0,0)))
def lp(x,f): return sosfilt(butter(1,f,fs=SR,output='sos'),x,axis=0)
def hp(x,f): return sosfilt(butter(2,f,'high',fs=SR,output='sos'),x,axis=0)
def loud(x):  # active loudness in dB, K-weighted-ish
    y=hp(x,100).mean(1); y=y+.6*hp(x,1500).mean(1); w=int(.4*SR); e=np.array([np.mean(y[i:i+w]**2) for i in range(0,len(y)-w,w)])
    e=e[e>e.max()*.003]; return 10*np.log10(e.mean())
with ThreadPoolExecutor(4) as ex: S=dict(ex.map(render,stems))
#        level dB, pan, lowpass, reverb send
MIX=dict(ocarina=(-2.5,-.08,9000,.34),flute=(-3.5,.14,6500,.36),piano=(-6.5,-.12,9500,.24),strings=(-12,.1,6000,.4),pad=(-15,0,2600,.3),
         harp=(-8.5,.3,14000,.36),celesta=(-10.5,-.35,14000,.42),pizz=(-13,.2,5000,.3))
r=np.random.default_rng(3); n=int(2.8*SR); t=np.arange(n)/SR
ir=r.standard_normal((n,2))*(np.exp(-t*6.9/2.3)*(1-np.exp(-t/.02)))[:,None]; ir=hp(lp(lp(ir,3500),6000),180); ir=np.pad(ir,((int(.022*SR),0),(0,0))); ir/=np.sqrt((ir**2).sum(0))
dry=0; send=0
for k,x in S.items():
    g,pan,f,rv=MIX[k]; x=hp(lp(x,f),35 if k in('piano','strings','pizz') else 120); x=x*10**((g-22-loud(x))/20)
    x=x*[np.cos((pan+1)*np.pi/4)*2**.5,np.sin((pan+1)*np.pi/4)*2**.5]; S[k]=x; dry=dry+x; send=send+x*rv
wet=np.stack([fftconvolve(send[:,c],ir[:,c]) for c in(0,1)],1)[:len(dry)]
mix=dry+wet; a=int(LEAD*SR); L=int(LEN*SR)
single=mix[a-int(.25*SR):].copy(); fade=int(3*SR); single[-fade:]*=(np.cos(np.linspace(0,np.pi,fade))[:,None]+1)/2
loop=mix[a:a+L].copy(); tail=mix[a+L:]; loop[:len(tail)]+=tail; loop[-a:]+=mix[:a]
for name,x in(('single',single),('loop',loop)): wavfile.write(f'{OUT}/{name}_raw.wav',SR,x.astype(np.float32))
np.savez(f'{OUT}/notes.npz',**{k:np.array(v) for k,v in stems.items()},LEN=LEN)
print('length',round(LEN,1)); 
for k in S: print(k,round(loud(S[k]),1),'notes',len(stems[k]),'range',min(n[2] for n in stems[k]),max(n[2] for n in stems[k]))
# checks: semitone rubs (1 or 13) between a lead note and other sounding notes, for over 0.3 s
allp=[(a,z,n,k) for k in stems for a,z,n,_ in stems[k]]
for a_,z_,n_,k_ in allp:
    if k_ in('ocarina','flute'):
        for a2_,z2_,m,kk in allp:
            ov=min(z_,z2_)-max(a_,a2_)
            if kk!=k_ and abs(n_-m) in(1,13) and ov>.2: print('RUB',k_,n_,kk,m,'at',round(a_,1),round(ov,2))
# tuning of lead notes, and attack delay
for k in('ocarina','flute','strings'):
    cents=[];lag=[]; x=S[k].mean(1)
    for a_,z_,n_,_ in stems[k]:
        if z_-a_<.9: continue
        s=x[int((a_+LEAD+.2)*SR):int((a_+LEAD+.85)*SR)]; e=np.abs(x[int((a_+LEAD)*SR):int((z_+LEAD)*SR)]); e=np.convolve(e,np.ones(900)/900,'same')[::50]; lag.append(np.argmax(e>.6*np.median(e))*50/SR)
        X=np.abs(np.fft.rfft(s*np.hanning(len(s)),1<<19)); f0=440*2**((n_-69)/12); lo,hi=[int(f0*q*(1<<19)/SR) for q in(.96,1.04)]; cents.append(1200*np.log2((lo+np.argmax(X[lo:hi]))*SR/(1<<19)/f0))
    print(k,'cents off median',round(np.median(cents),1),'worst',round(max(cents,key=abs),1),'attack s',round(np.median(lag),3))
# The game's file: the last second, the song, and its first second again
wavfile.write(f'{OUT}/game.wav',SR,(np.concatenate([loop[-SR:],loop,loop[:SR]])*10**(-.3/20)).astype(np.float32)); print('samples in the song',len(loop))
