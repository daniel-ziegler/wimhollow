# python3 jobs.py > jobs.json : each Wim up close, by day beside the character, and at night
import json
U,V=4.6,-5.4
turn=[.5,.3,.35,.5]
j=[]
for n in range(4):
    # it comes round behind the character's back and rises to the shoulder
    way=[[U+.35,V+.12,1.25],[U+.1,V-.45,1.45],[U-.45,V-.5,1.4],[U-.75,V-.05,1.05],[U-.62,V+.4,.75],[U-.2,V+.62,.62]]
    wim=[n,U+.72,V+.3,1.32,turn[n],1,way,17]
    j.append({"name":f"close-{n}","at":[U+.6,V-1.33,1.15],"wims":[[n,U+.6,V+.25,1.32,turn[n],1,[[U+.25,V+.1,1.35],[U-.05,V+.3,1.25],[U-.3,V+.6,1.0]],9]]})
    for time in ("day","night"): j.append({"name":f"{time}-{n}","time":time,"at":[U+.08,V-.55,2.75],"you":[U,V,.55],"wims":[wim]})
j.append({"name":"together","at":[U-.1,V-.75,3.3],"you":[U-.1,V-.1,.35],
  "wims":[[0,U-1.0,V-.75,1.25,.75,1,[[U-1.3,V-.95,1.35],[U-1.55,V-.7,1.3],[U-1.8,V-.95,1.2]],8],[1,U+.68,V-.9,1.35,-.2,1,[[U+.95,V-1.1,1.4],[U+1.15,V-1.5,1.4],[U+.8,V-1.9,1.3]],8],[2,U-1.5,V+.75,.9,.5,1,[[U-1.8,V+.5,1.0],[U-2.1,V+.75,.9],[U-2.4,V+.5,.9]],8],[3,U+1.0,V+.7,.95,-.5,1,[[U+1.3,V+.45,1.0],[U+1.55,V+.75,.95],[U+1.9,V+.5,.9]],8]],
  "kites":[[9,0,U+1.95,V-1.1,1.1,-.4,.3],[10,0,U+2.35,V-.4,1.1,-.5,.9]]})
print(json.dumps(j))
