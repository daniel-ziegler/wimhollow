# python3 jobs2.py stills|clip > jobs.json : the second round, the Wisp in six colors and with three trails
import json,sys
U,V=4.6,-5.4; j=[]
if sys.argv[1]=='stills':
    for c in range(6):
        for time in ("day","night"): j.append({"name":f"{time}-c{c}","time":time,"at":[U+.47,V-1.58,1.3],"wisps":[[c,0,U+.5,V+.16,1.3,0]]})
    for t in range(3):
        for time in ("day","night"): j.append({"name":f"{time}-t{t}","time":time,"at":[U+.42,V-1.72,1.72],"wisps":[[0,t,U+.42,V+.14,1.3,.62]]})
else:
    for t in range(3): j.append({"name":f"clip-t{t}","frames":96,"at":[U+.46,V-.98,2.4],"you":[U-.3,V,.6],"wisps":[[0,t,U+.78,V,1.3,0]]})
print(json.dumps(j))
