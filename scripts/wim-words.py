"""Wim's words "Follow!" and "C'mon!", three takes each (src/client/wim-voice.ts). The free voice Kokoro (Apache 2.0, see public/licenses.txt) says them, then WORLD gives it a little boy's smaller mouth and the drawn melody of a call, and a soft shimmer rings behind it.
Needs: ffmpeg; pip install numpy scipy pyworld sherpa-onnx; the folder kokoro-multi-lang-v1_0 from github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
Run: python3 scripts/wim-words.py KOKORO_FOLDER   -> src/client/sounds/wim-words.mp3, with one call every SLOT seconds. It prints when each syllable begins, for BEATS in wim-voice.ts."""
import os,sys,json,tempfile,subprocess,numpy as np,pyworld as pw,sherpa_onnx as so
from scipy.io import wavfile
from scipy.interpolate import PchipInterpolator
from scipy.signal import fftconvolve,medfilt,butter,sosfiltfilt,resample_poly
K=sys.argv[1]; OUT=tempfile.mkdtemp(); TO=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/src/client/sounds/wim-words.mp3'; SR=44100; VR=24000; SLOT=2.5; LEAD=.1
# The little boy: which speaker, how much smaller the mouth is. Then how far his voice jumps (1 as drawn in WORDS), how high it is, and how hard he calls, in dB of brightness
KIDS={'eager':(18,1.33,.8,.9,2)}
# Three takes each: what it reads, and how fast. Then how many syllables, for Wim's hops.
WORDS={
 'follow':[('Follow!',.82,[(0,310),(.28,470),(.5,430),(.75,340),(1,270)],2),('Follow!',.78,[(0,300),(.25,370),(.5,350),(.72,500),(1,400)],2),('Follow!',.85,[(0,360),(.22,510),(.55,410),(1,290)],2)],
 'cmon':[("Come on!",.95,[(0,290),(.25,320),(.55,500),(.75,440),(1,280)],2),("Come on!!",.85,[(0,300),(.25,340),(.5,470),(.75,520),(1,370)],2),("Come on, come on!",1.15,[(0,290),(.25,410),(.45,320),(.6,360),(.8,520),(1,310)],4)],}
m=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=K+'/model.onnx',voices=K+'/voices.bin',tokens=K+'/tokens.txt',data_dir=K+'/espeak-ng-data',lexicon=K+'/lexicon-us-en.txt',dict_dir=K+'/dict'),num_threads=4)
tts=so.OfflineTts(so.OfflineTtsConfig(model=m))
def band(x,lo,hi): return sosfiltfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
def say(text,speed,line,kid):
    sid,small,jumps,high,hard=KIDS[kid]; g=tts.generate(text,sid=sid,speed=speed); x=np.array(g.samples,np.float64); assert g.sample_rate==VR
    e=np.sqrt(np.convolve(x**2,np.ones(240)/240,'same')); on=np.nonzero(e>e.max()*.02)[0]; x=x[max(0,on[0]-480):on[-1]+960].copy()
    f0,t=pw.harvest(x,VR,f0_floor=70,f0_ceil=600,frame_period=5.); f0=pw.stonemask(x,f0,t,VR); sp=pw.cheaptrick(x,f0,t,VR); ap=pw.d4c(x,f0,t,VR)
    v=f0>0; mid=np.exp(np.median(np.log(f0[v])))
    # Jumps of the pitch that no mouth makes would sound like cracks, so they are drawn along from their neighbours.
    lg=np.log(np.maximum(f0,1)/mid); ok=v&(np.abs(lg)<.5)&(np.abs(lg-medfilt(np.interp(np.arange(len(lg)),np.nonzero(v)[0],lg[v]),9))<.12); lg=np.interp(np.arange(len(lg)),np.nonzero(ok)[0],lg[ok]); lg=np.convolve(np.pad(lg,4,'edge'),np.hanning(11)[1:-1]/np.hanning(11).sum(),'same')[4:-4]; f0=mid*np.exp(lg)
    own=np.log(f0/mid); wide=np.pad(own,15,'edge'); own=own-np.convolve(wide,np.hanning(31)/np.hanning(31).sum(),'same')[15:-15]
    # The melody of a call: drawn, with the small unevenness of the speaker's own voice kept on top. The end of the voice counts, not the end of the sound.
    w=np.nonzero(v)[0]; q=np.clip((np.arange(len(f0))-w[0])/max(1,w[-1]-w[0]),0,1); low=350; tune=PchipInterpolator(*zip(*line))(q); f1=np.where(v,low*high*(tune/low)**jumps*np.exp(own),0)
    b=np.arange(sp.shape[1]); src=b/small
    y=pw.synthesize(f1,np.stack([np.interp(src,b,s) for s in sp]),np.stack([np.interp(src,b,s) for s in ap]),VR,5.)
    # Whoever calls out is brighter, and loudest where the voice is highest.
    y=y+(10**(hard/20)-1)*sosfiltfilt(butter(1,1500,'high',fs=VR,output='sos'),y); g=np.interp(np.arange(len(y)),np.arange(len(tune))*VR*.005,np.where(np.arange(len(tune))<w[0]+6,1,(tune/tune.max())**.6)); y*=g
    fi,fo=120,720; y[:fi]*=np.linspace(0,1,fi); y[-fo:]*=np.linspace(1,0,fo); return resample_poly(y,147,80),f1
r=np.random.default_rng(5); t=np.arange(int(1.5*SR))/SR
# A soft hall for the shimmer: it swells in after the voice, so that the word itself stays clear.
hall=r.standard_normal((2,len(t)))*np.exp(-t*4)*(1-np.exp(-t/.06)); hall=np.stack([band(h,900,7000) for h in hall]); hall/=np.sqrt((hall**2).sum(1))[:,None]
def shimmer(d):
    """The voice an octave higher, only as a ringing behind it."""
    up=octave(d); return np.stack([fftconvolve(.6*d+up,h)[:len(d)] for h in hall],1)
def octave(d):
    # Overlapping grains, each read at twice the speed.
    n=2048; h=n//4; w=np.hanning(n); out=np.zeros(len(d)+n); pad=np.pad(d,(0,2*n))
    for i in range(0,len(d)-n,h): out[i:i+n]+=pad[i:i+2*n:2]*w
    return out[:len(d)]*.5
beats={}; n=int(SLOT*SR)
for kid in KIDS:
    out=np.zeros((0,2),np.float32); beats[kid]={}
    for word,takes in WORDS.items():
        beats[kid][word]=[]
        for i,(text,speed,line,k) in enumerate(takes):
            y,f=say(text,speed,line,kid); y=y[:n-int(LEAD*SR)]; d=np.zeros(n); d[int(LEAD*SR):int(LEAD*SR)+len(y)]=y; wet=shimmer(d)
            z=d[:,None]+.2*wet*np.sqrt((d**2).sum()/((wet**2).sum()/2)); a,b=int(1.9*SR),int(2.4*SR); z[a:b]*=np.linspace(1,0,b-a)[:,None]; z[b:]=0; z*=.5/np.abs(z).max()
            wavfile.write(f'{OUT}/t.wav',SR,z.astype(np.float32)); err=subprocess.run(['ffmpeg','-hide_banner','-i',f'{OUT}/t.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
            M=max(float(l.split('M:')[1].split()[0]) for l in err.splitlines() if ' M:' in l and 'nan' not in l); z*=min(10**((-20-M)/20),.9/np.abs(z).max())
            out=np.concatenate([out,z.astype(np.float32)]); L=len(y)/SR; beats[kid][word].append([round(.03+L*.9*j/k,2) for j in range(k)])
            v=f[f>0]; print(kid,word,i,'length',round(L,2),'pitch',int(v.min()),int(np.median(v)),int(v.max()))
    wavfile.write(f'{OUT}/t.wav',SR,out); subprocess.run(['ffmpeg','-v','error','-y','-i',f'{OUT}/t.wav','-b:a','96k',TO],check=True)
print(json.dumps(beats['eager']))
