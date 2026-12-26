# python3 jobs5.py stills|clip > jobs.json : the fifth round, less like fire, with wings of the same stuff, in four colors
import json,sys
U,V=4.6,-5.4; j=[]
for c in range(4):
    if sys.argv[1]=='stills':
        for time in ("day","night"): j.append({"name":f"{time}-g{c}","time":time,"at":[U+.5,V-2.05,1.36],"ghosts":[[c,0,U+.5,V,1.3,.12,[.9,2.7,4.2,5.1][c]]]})
    elif c<3: j.append({"name":f"ghost-t{c}","frames":120,"at":[U+.4,V-1.3,2.2],"you":[U-.26,V,.6],"ghosts":[[c,0,U+.72,V+.1,1.22,.12,0]]})
print(json.dumps(j))
