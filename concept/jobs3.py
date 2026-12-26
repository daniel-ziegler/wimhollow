# python3 jobs3.py stills|clip > jobs.json : the third round, spirit stuff that comes off the three tails
import json,sys
U,V=4.6,-5.4; j=[]
for t in range(3):
    if sys.argv[1]=='stills':
        for time in ("day","night"): j.append({"name":f"{time}-s{t}","time":time,"at":[U+.5,V-2.1,1.28],"spirits":[[0,t,U+.5,V,1.3,.12,2.0]]})
    else: j.append({"name":f"slow-t{t}","frames":120,"at":[U+.4,V-1.3,2.2],"you":[U-.26,V,.6],"spirits":[[0,t,U+.72,V+.1,1.22,.12,0]]})
print(json.dumps(j))
