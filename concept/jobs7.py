# python3 jobs7.py stills|clip > jobs.json : the seventh round, floating pieces as solid as the body, in three colors
import json,sys
U,V=4.6,-5.4; j=[]
for c in range(3):
    if sys.argv[1]=='stills':
        for time in ("day","night"): j.append({"name":f"{time}-f{c}","time":time,"at":[U+.5,V-2.35,1.5],"firm":[[c,0,U+.5,V,1.3,.12,[1.3,2.7,4.2][c]]]})
    else: j.append({"name":f"firm-t{c}","frames":120,"at":[U+.4,V-1.4,2.25],"you":[U-.26,V,.6],"firm":[[c,0,U+.72,V+.1,1.22,.12,0]]})
print(json.dumps(j))
