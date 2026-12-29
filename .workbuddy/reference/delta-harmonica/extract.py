import numpy as np, soundfile as sf, json
NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def to_midi(nm): return 12*(int(nm[-1])+1)+NAMES.index(nm[:-1])
def to_freq(m): return 440*2**((m-69)/12)

OCC = [
 ('low','C3',1.80,2.28),('low','D3',4.15,5.15),('low','E3',7.70,8.42),('low','F3',10.10,11.70),('low','G3',13.05,14.85),('low','A3',16.45,18.20),('low','B3',19.65,21.75),('low','C4',23.10,25.05),
 ('lowmid','C#3',0.75,2.05),('lowmid','D#3',3.20,5.60),('lowmid','F3',7.00,9.40),('lowmid','F#3',10.70,12.40),('lowmid','G#3',14.60,16.95),('lowmid','A#3',18.50,21.30),('lowmid','C4',23.00,25.60),('lowmid','C#4',27.10,29.40),
 ('nopress','C4',0.90,2.15),('nopress','D4',3.40,5.05),('nopress','E4',6.30,8.10),('nopress','F4',9.40,11.30),('nopress','G4',12.65,14.55),('nopress','A4',15.95,17.80),('nopress','B4',19.15,20.95),('nopress','C5',22.30,24.10),
 ('high','C5',0.75,1.75),('high','D5',2.90,4.60),('high','E5',5.90,7.55),('high','F5',9.10,10.75),('high','G5',12.10,13.95),('high','A5',15.35,17.30),('high','B5',18.85,20.70),('high','C6',22.15,23.60),
 ('midright','C#5',1.10,2.45),('midright','D#5',3.60,4.80),('midright','F5',6.40,7.40),('midright','F#5',8.60,9.95),('midright','G#5',11.35,12.95),('midright','A#5',14.40,15.95),('midright','C6',17.45,19.35),('midright','C#6',20.85,22.65),
]
FMAX=10500.0
CACHE={}
def load(file):
    if file not in CACHE:
        x,sr=sf.read(f'.tmp-delta/{file}.wav'); CACHE[file]=(x-x.mean(), sr)
    return CACHE[file]

def comb_power(S, df, cand, sr, nk=10):
    tot=0.0
    for k in range(1,nk+1):
        fk=cand*k
        if fk>sr/2-400: break
        b=fk/df; i=int(b); fr=b-i
        tot += S[i]*(1-fr)+S[i+1]*fr
    return tot

def refine(seg, sr, guess, half_st=0.5):
    N=len(seg); nfft=1<<int(np.ceil(np.log2(N*4)))
    S=np.abs(np.fft.rfft(seg*np.hanning(N),nfft))**2; df=sr/nfft
    best=(0,guess)
    for cand in guess*2**(np.arange(-half_st,half_st,0.02)/12):
        v=comb_power(S,df,cand,sr)
        if v>best[0]: best=(v,cand)
    c0=best[1]
    for cand in c0*2**(np.arange(-0.025,0.025,0.001)/12):
        v=comb_power(S,df,cand,sr)
        if v>best[0]: best=(v,cand)
    return best[1]

def profile(seg, sr, f0):
    N=len(seg); nfft=1<<int(np.ceil(np.log2(N*8)))
    X=np.fft.rfft(seg*np.hanning(N),nfft); P=np.abs(X)**2; df=sr/nfft
    hw=max(6.0, 2.5/(N/sr)); w=int(round(hw/df))
    K=int(min(90, np.floor(FMAX/f0)))
    amps=[]; phs=[]
    for k in range(1,K+1):
        b=int(round(f0*k/df))
        amps.append(float(P[max(0,b-w):b+w+1].sum()))
        c=X[max(0,b-w):b+w+1].sum()
        phs.append(float(np.angle(c)))
    amps=np.array(amps); phs=np.array(phs)
    r=1+int(np.argmax(amps[:6]))
    rho=(phs - (np.arange(1,K+1)/r)*phs[r-1])/(2*np.pi)
    rho=(rho+0.5)%1.0-0.5
    rho[r-1]=0.0
    return amps, rho

raw={}
for file,nm,te,tl in OCC:
    x,sr=load(file)
    midi=to_midi(nm); guess=to_freq(midi)
    a0=int((te-0.22)*sr); b0=int((tl+0.22)*sr)
    f0=refine(x[a0:b0],sr,guess); cents=float(1200*np.log2(f0/guess))
    rec={'file':file,'note':nm,'midi':midi,'f0':float(f0),'cents':cents}
    for key,tc in (('early',te),('late',tl)):
        wl=0.44
        a=int((tc-wl/2)*sr); b=int((tc+wl/2)*sr)
        segw=x[a:b]
        rec[key+'_rms']=float(20*np.log10(np.sqrt((segw**2).mean())+1e-9))
        amps,rho=profile(segw,sr,f0)
        rec[key]=amps; rec[key+'_c']=rho
    raw.setdefault(midi,[]).append(rec)
    d=rec['late_rms']-rec['early_rms']
    if d<-0.5 or d>12: print('  !! level anomaly', nm, file, 'early', round(rec['early_rms'],1), 'late', round(rec['late_rms'],1), 'Δrms', round(d,1))

final={}
print('note midi cents   ΔdB   K  rms_early')
for midi,recs in raw.items():
    Kmax=max(len(r['late']) for r in recs)
    pl=np.zeros(Kmax); pe=np.zeros(Kmax); cs=[]
    for r in recs:
        l=np.array(r['late']); e=np.array(r['early'])
        pl[:len(l)]+=l; pe[:len(e)]+=e; cs.append(r['cents'])
    pl/=len(recs); pe/=len(recs)
    best=max(recs, key=lambda r: float((np.array(r['late'])**2).sum()))
    # normalize using harmonic power only (exclude noise floor): subtract tiny floor?
    # pl / pe are summed FFT power per harmonic => convert to amplitudes
    al=np.sqrt(pl); ae=np.sqrt(pe)
    sl=np.sqrt((al**2).sum()); se=np.sqrt((ae**2).sum())
    delta=10*np.log10((al**2).sum()/(ae**2).sum())
    a_late=al/sl
    a_early=ae/se*10**(-delta/20)
    rho=np.array(best['late_c'])
    # pad rho
    if len(rho)<Kmax: rho=np.pad(rho,(0,Kmax-len(rho)))
    final[midi]={'note':recs[0]['note'],'cents':float(np.mean(cs)),'delta':float(delta),'early':a_early.tolist(),'late':a_late.tolist(),'phase':rho.tolist()}
    print(f"{recs[0]['note']:3s} {midi:3d} {np.mean(cs):+5.1f} {delta:+5.1f} {Kmax:3d}  {20*np.log10(10**(-delta/20)):+.1f}dB")

def db_at(db, idx):
    if idx<1: return db[0]
    if idx>len(db): return -120.0
    i=int(np.floor(idx)); fr=idx-i
    if i>=len(db): return db[-1]
    return db[i-1]*(1-fr)+db[i]*fr
for midi in (63,66,68,70):
    lo=final[midi-12]; hi=final[midi+12]; f0t=to_freq(midi)
    lo_a=np.array(lo['late']); hi_a=np.array(hi['late'])
    lo_db=20*np.log10(lo_a/lo_a.max()+1e-12); hi_db=20*np.log10(hi_a/hi_a.max()+1e-12)
    K=int(min(len(lo_db)//2, len(hi_db)*2, np.floor(FMAX/f0t)))
    amps=[]
    for k in range(1,K+1):
        amps.append(10**((db_at(lo_db,2*k)+db_at(hi_db,k/2))/2/20))
    amps=np.array(amps); amps=amps/np.sqrt((amps**2).sum())
    delta=0.5*(lo['delta']+hi['delta'])
    # phase: use low neighbour harmonic 2k
    lo_ph=np.array(lo['phase'])
    ph=[lo_ph[min(2*k-1,len(lo_ph)-1)] for k in range(1,K+1)]
    final[midi]={'note':'interp','cents':0.5*(lo['cents']+hi['cents']),'delta':float(delta),'early':(amps*10**(-delta/20)).tolist(),'late':amps.tolist(),'phase':ph}
    print(f"interp midi{midi} K{K} cents{final[midi]['cents']:+.1f} Δ{delta:+.1f}")

out=[{'midi':m,'note':final[m]['note'],'cents':final[m]['cents'],'delta':final[m]['delta'],'early':final[m]['early'],'late':final[m]['late'],'phase':final[m]['phase']} for m in range(48,86)]
json.dump(out, open('.tmp-delta/profiles2.json','w'))
print('written', len(out))
