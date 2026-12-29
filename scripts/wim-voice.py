"""Wim's voice: a big sigh for when it waits for you, and a short friendly hello, three takes of each (src/client/wim-voice.ts).
A free synthetic voice (flite's "slt", free also in sold products, see public/licenses.txt) says made-up syllables. WORLD then gives them a little boy's smaller mouth, a drawn melody and some breath.
Needs: apt install flite ffmpeg; pip install numpy scipy pyworld
Run: python3 scripts/wim-voice.py   -> src/client/sounds/wim.mp3, with one call every SLOT seconds. It prints when each syllable begins, for BEATS in wim-voice.ts."""
import os, json, subprocess, tempfile, numpy as np, pyworld as pw
from scipy.io import wavfile
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=tempfile.mkdtemp()
SR=44100; VR=32000; SLOT=2.5; LEAD=.1; 
# id: three takes, each: syllables as [phones, begins, lasts, melody in Hz (evenly spaced), loudness (evenly spaced), breath 0..1]
CALLS={
'sigh':[[['hh aa',0,.55,[620,560,450,360],[.6,1,.7,.25],.65],['m',.6,.2,[340,320],[.5,.2],.35]],
        [['hh ah uw',0,.65,[680,620,480,380,330],[.6,1,.7,.5,.2],.65]],
        [['hh uh',0,.16,[420,560],[.4,.7],.7],['hh aa ow',.22,.58,[660,600,460,350],[.8,1,.6,.2],.6]]],
# New kinds go to the end: each call's place in the file is also what its small irregularities are made from.
'hello':[[['hh ah',0,.14,[470,520],[.6,.8],.3],['y ow',.17,.36,[640,790,680,600],[.8,1,.8,.4],.2]],
         [['uw',0,.17,[600,640],[.6,.8],.25],['hh iy',.23,.34,[760,840,740,660],[.8,1,.75,.35],.25]],
         [['hh ae',0,.12,[500,560],[.6,.8],.3],['y ah',.16,.13,[600,660],[.8,.8],.2],['y uw',.32,.34,[740,840,760,680],[.8,1,.75,.35],.2]]],
}
# How much smaller its mouth is than the speaker's, how high it speaks, how lively its melody is, and how rough.
WHO=('slt',1.17,.76,.8,.02)
S=CALLS
def curve(points,n): return np.interp(np.linspace(0,1,n),np.linspace(0,1,len(points)),points)
def smooth(x,w): k=np.hanning(w+2)[1:-1]; return np.convolve(np.pad(x,w//2,'edge'),k/k.sum(),'same')[w//2:w//2+len(x)]
def say(phones,lasts,melody,loud,breath,seed):
    name,SMALL,high,lively,rough=WHO; mid=np.mean(melody); melody=[(mid+(m-mid)*lively)*high for m in melody]
    r=np.random.default_rng(seed); f=f'{OUT}/raw.wav'
    subprocess.run(['flite','-voice',name,'-p','pau '+phones+' pau','-o',f],check=True,capture_output=True)
    fs,x=wavfile.read(f); x=resample_poly(x/32768.,VR,fs); e=np.sqrt(np.convolve(x**2,np.ones(400)/400,'same')); on=np.nonzero(e>e.max()*.06)[0]; x=x[max(0,on[0]-200):on[-1]+200].copy()
    f0,t=pw.harvest(x,VR,f0_floor=70,f0_ceil=400,frame_period=5.); sp=pw.cheaptrick(x,f0,t,VR); ap=pw.d4c(x,f0,t,VR)
    n=int(lasts/.005); at=np.linspace(0,len(f0)-1.001,n); i=at.astype(int); k=(at-i)[:,None]
    sp2=np.exp(np.log(sp[i]+1e-16)*(1-k)+np.log(sp[np.minimum(i+1,len(f0)-1)]+1e-16)*k); ap2=ap[i]*(1-k)+ap[np.minimum(i+1,len(f0)-1)]*k; voiced=f0[np.round(at).astype(int)]>0
    # A smaller mouth: every resonance sits higher.
    b=np.arange(sp2.shape[1]); src=b/SMALL; sp2=np.stack([np.interp(src,b,s) for s in sp2]); ap2=np.stack([np.interp(src,b,s) for s in ap2])
    freq=b*VR/2/(len(b)-1); airy=np.clip((freq-300)/3500,0,1); ap2=np.clip(ap2+(1-ap2)*breath*airy,1e-4,1-1e-9)
    m=smooth(curve(melody,n),9); wob=smooth(r.standard_normal(n),7); wob/=np.abs(wob).max()+1e-9; m=m*(1+rough*r.uniform(-1,1,n)+.012*wob+.012*np.sin(np.arange(n)*.005*2*np.pi*6)*np.linspace(0,1,n))
    y=pw.synthesize(np.where(voiced,m,0.).astype(np.float64),sp2.copy(order='C'),ap2.copy(order='C'),VR,5.)
    # The voice's own loudness is flattened a little, so that the drawn one decides.
    env=np.sqrt(np.convolve(y**2,np.ones(640)/640,'same')); y=y/(env+env.max()*.15); y*=smooth(curve(loud,len(y)),801)
    fi,fo=int(.018*VR),int(.05*VR); y[:fi]*=np.linspace(0,1,fi)**2; y[-fo:]*=np.linspace(1,0,fo)**2; return y,voiced.mean()
def lp(x,f): return sosfilt(butter(1,f,fs=SR,output='sos'),x,axis=0)
def hp(x,f): return sosfilt(butter(2,f,'high',fs=SR,output='sos'),x,axis=0)
r=np.random.default_rng(5); t=np.arange(int(1.6*SR))/SR
ir=r.standard_normal((len(t),2))*(np.exp(-t*5)*(1-np.exp(-t/.03)))[:,None]; ir=hp(lp(lp(ir,3000),4500),300); ir/=np.sqrt((ir**2).sum(0))
n=int(SLOT*SR); slots=[(k,i,take) for k in S for i,take in enumerate(S[k])]; out=np.zeros((n*len(slots),2),np.float32)
for s,(k,i,take) in enumerate(slots):
    d=np.zeros(n)
    for j,(ph,a,lasts,mel,loud,breath) in enumerate(take):
        y,v=say(ph,lasts,mel,loud,breath,s*10+j); y=resample_poly(y,441,320); p=int((LEAD+a)*SR); d[p:p+len(y)]+=y
        if v<.4: print('  mostly breath:',k,i,ph,round(v,2))
    d=lp(lp(hp(d,220),6500),8000)
    # A second, fainter Wim just behind it gives it something of a spirit.
    late=int(.021*SR); two=np.pad(d,(late,0))[:n]*.28; st=np.stack([d+two*.5,d+two],1)
    y=st+.26*np.stack([fftconvolve(d,ir[:,c])[:n] for c in(0,1)],1); a,b=int(1.7*SR),int(2.4*SR); y[a:b]*=(np.cos(np.linspace(0,np.pi,b-a))[:,None]+1)/2; y[b:]=0
    y=y/np.abs(y).max()*.5; f=f'{OUT}/{k}{i}.wav'; wavfile.write(f,SR,y.astype(np.float32))
    err=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    M=max(float(l.split('M:')[1].split()[0]) for l in err.splitlines() if ' M:' in l and 'nan' not in l)
    y*=10**((-20-M)/20); out[s*n:(s+1)*n]=y
    f0,_=pw.harvest(resample_poly(y[:,0].astype(np.float64),320,441),VR,f0_floor=150,f0_ceil=1000); q=f0[f0>0]; print(k,i,'peak',round(float(np.abs(y).max()),2),'pitch',int(np.percentile(q,5)),int(np.percentile(q,95)),'dry length',round(max(c[1]+c[2] for c in take),2))
wavfile.write(f'{OUT}/voice.wav',SR,out); subprocess.run(['ffmpeg','-v','error','-y','-i',f'{OUT}/voice.wav','-b:a','96k',f'{ROOT}/src/client/sounds/wim.mp3'],check=True)
print(json.dumps({k:[[c[1] for c in t] for t in S[k]] for k in S}))
