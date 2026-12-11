"""Procedurally renders the invitation's background music (soft romantic piano + string pad).
Original composition, synthesized from scratch with numpy -> no samples, no third-party audio.
Usage: python3 tools/make-music.py   (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, sys
from scipy.signal import fftconvolve, butter, lfilter
SR=44100; BPM=66; BEAT=60/BPM; BAR=4*BEAT
rng=np.random.default_rng(7)
def hz(m): return 440*2**((m-69)/12)
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(name):  # e.g. 'F#3'
    n=N[name[0]]; i=1
    if name[i]=='#': n+=1; i+=1
    elif name[i]=='b': n-=1; i+=1
    return 12*(int(name[i:])+1)+n
LEN=32*BAR; TAIL=6.0
buf=np.zeros((2,int((LEN+TAIL)*SR)))
def piano(m,vel,dur):
    f=hz(m); n=int((dur+0.2)*SR); t=np.arange(n)/SR
    tau0=4.2*(110/f)**0.4; out=np.zeros(n)
    for k in range(1,14):
        fk=k*f*np.sqrt(1+0.0003*k*k)
        if fk>9000: break
        amp=(1/k**1.15)*(vel**(0.5+0.12*k))
        tau=tau0/(1+0.55*(k-1)); 
        for det in (-0.35,0.35):
            out+=amp*0.5*np.sin(2*np.pi*(fk+det*k**0.5*0.08)*t+rng.uniform(0,6.28))*np.exp(-t/tau)
    att=np.minimum(1,t/0.004); rel=np.minimum(1,np.maximum(0,(dur+0.2-t)/0.25))
    out*=att*rel
    th=int(0.03*SR); nz=rng.standard_normal(th)*np.exp(-np.arange(th)/(0.006*SR))
    b,a=butter(2,[300/(SR/2),2200/(SR/2)],'band'); out[:th]+=lfilter(b,a,nz)*0.05*vel
    return out*0.22
def place(sig,start,pan):
    i=int(start*SR); l=min(len(sig),buf.shape[1]-i)
    g=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])
    buf[0,i:i+l]+=sig[:l]*g[0]; buf[1,i:i+l]+=sig[:l]*g[1]
def note(name,beat,vel,dur_beats):
    m=midi(name); place(piano(m,vel,dur_beats*BEAT),beat*BEAT,np.clip((m-60)/40,-0.6,0.6))
# chord tables: (bass, [arp tones low->high])
C={'D':('D2',['A2','D3','F#3','A3','D4','F#4']),'A':('A1',['E3','A3','C#4','E4','A4','C#5']),
   'Bm':('B1',['F#3','B3','D4','F#4','B4','D5']),'F#m':('F#2',['C#3','F#3','A3','C#4','F#4','A4']),
   'G':('G1',['D3','G3','B3','D4','G4','B4']),'Em':('E2',['B2','E3','G3','B3','E4','G4']),
   'A7':('A1',['E3','G3','C#4','E4','G4','C#5']),'Dsus':('D2',['A2','D3','G3','A3','D4','G4'])}
prog=['D','A','Bm','F#m','G','D','G','A']
prog2=['D','A','Bm','F#m','G','Em','A7','Dsus']
bars=prog+prog+prog2+prog
mel={ # bar -> list of (beat_in_bar, note, dur)
 8:[(0,'F#5',3),(3,'E5',1)],9:[(0,'E5',2),(2,'C#5',2)],10:[(0,'D5',3),(3,'F#5',1)],11:[(0,'A5',4)],
 12:[(0,'B5',2),(2,'A5',2)],13:[(0,'F#5',3),(3,'D5',1)],14:[(0,'D5',2),(2,'E5',2)],15:[(0,'C#5',4)],
 24:[(0,'A5',3),(3,'F#5',1)],25:[(0,'E5',2),(2,'C#5',2)],26:[(0,'D5',4)],27:[(0,'F#5',2),(2,'A5',2)],
 28:[(0,'B5',3),(3,'A5',1)],29:[(0,'F#5',2),(2,'A5',2)],30:[(0,'G5',2),(2,'E5',2)],31:[(0,'D5',4)],
 16:[(0,'F#5',3),(3,'G5',1)],17:[(0,'E5',2),(2,'A5',2)],18:[(0,'D5',4)],19:[(0,'C#5',4)],
 20:[(0,'B5',2),(2,'G5',2)],21:[(0,'E5',2),(2,'G5',2)],22:[(0,'A5',3),(3,'G5',1)],23:[(0,'A5',4)]}
pat=[0,2,3,4,3,2,1,2] # arpeggio index pattern per eighth
for bi,ch in enumerate(bars):
    bass,tones=C[ch]; b0=bi*4
    vl=0.5 if bi<8 else 0.62
    note(bass,b0,0.62,3.8)
    if bi>=4: note(tones[0],b0+2,0.42,2)
    for e in range(8):
        if bi<2 and e%2==1: continue
        vel=vl*(1.0 if e%2==0 else 0.72)*rng.uniform(0.92,1.05)
        note(tones[pat[e]+ (1 if e in(3,5) else 0)],b0+e*0.5+rng.uniform(-0.012,0.012),vel,1.4)
    for (bt,nm,d) in mel.get(bi,[]):
        note(nm,b0+bt+rng.uniform(0,0.015),0.72,d)
# string pad: soft detuned saws through lowpass, slow swell
def pad(m,dur):
    n=int((dur+3)*SR); t=np.arange(n)/SR; f=hz(m); s=np.zeros(n)
    for d in (-6,-2,2,6):
        ff=f*2**(d/1200); s+=2*((t*ff)%1)-1
    b,a=butter(2,900/(SR/2)); s=lfilter(b,a,s)/4
    env=np.minimum(1,t/1.6)*np.minimum(1,np.maximum(0,(dur+3-t)/2.2)); return s*env*0.035
padn={'D':['D3','F#3','A3'],'A':['C#3','E3','A3'],'Bm':['D3','F#3','B3'],'F#m':['C#3','F#3','A3'],
 'G':['D3','G3','B3'],'Em':['E3','G3','B3'],'A7':['C#3','E3','G3'],'Dsus':['D3','G3','A3']}
for bi in range(8,32):
    if bi%1==0:
        for nm in padn[bars[bi]]:
            s=pad(midi(nm),BAR*1.0); sig=np.stack([s,s]); i=int(bi*BAR*SR)
            l=min(sig.shape[1],buf.shape[1]-i); buf[:,i:i+l]+=sig[:,:l]*(0.8 if bi<16 else 1)
# reverb (synthetic hall IR)
irn=int(3.2*SR); tt=np.arange(irn)/SR
ir=np.stack([rng.standard_normal(irn)*np.exp(-tt/0.95) for _ in range(2)])
b,a=butter(1,5500/(SR/2)); ir=lfilter(b,a,ir,axis=1); ir[:,:int(0.012*SR)]*=0.1
ir/=np.sqrt((ir**2).sum(1,keepdims=True))
wet=np.stack([fftconvolve(buf[c],ir[c])[:buf.shape[1]] for c in range(2)])
mix=buf*0.78+wet*0.42
# seamless loop: fold tail into the start
L=int(LEN*SR); out=mix[:,:L].copy(); tail=mix[:,L:]; out[:,:tail.shape[1]]+=tail[:,:L]
fi=int(0.02*SR); out[:,:fi]*=np.linspace(0,1,fi)
out/=np.abs(out).max()/0.7
pcm=(out.T*32767).astype('<i2').tobytes()
p=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','128k',
   '-metadata','title=Aly & Doaa - Quiet Promise','-metadata','artist=Generated for this project (CC0)','assets/audio/romantic-piano.mp3'],input=pcm)
print('done',LEN,'s',p.returncode)
