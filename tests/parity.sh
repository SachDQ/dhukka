#!/bin/sh
# Plays the same simulated trips through the web engine (JavaScript) and the Android engine (Java) and compares every decision.
cd "$(dirname "$0")/.." && T=$(mktemp -d) && J=android/app/src/main/java/com/dhukka/nightbus
cat > "$T/trace.js" <<'JS'
const S=require(process.cwd()+'/tests/sim.js'),{Trip}=require(process.cwd()+'/web/engine.js'),fs=require('fs'),out=[],res=[];let cur;
const c=Trip.prototype.fix,k=Trip.prototype.tick;
const line=T=>[T.km,T.hr,T.pace,T.book,T.nextIn(),T.to,T.passed.length,T.events.map(e=>e.kind).join('+')].map(v=>typeof v==='number'?Math.round(v*1000)/1000:v).join(' ');
Trip.prototype.fix=function(t,la,lo,a){if(this!==cur){cur=this;out.push(['N',this.plan.dest,this.lead,this.started].join(' '));}out.push(['F',t,la,lo,a].join(' '));c.call(this,t,la,lo,a);res.push(line(this));};
Trip.prototype.tick=function(t){if(this===cur)out.push('T '+t);k.call(this,t);};
const R=S.rng(3);for(let i=0;i<+process.argv[2];i++)S.oneTrip(R,{});fs.writeFileSync(process.argv[3]+'/in.txt',out.join('\n'));fs.writeFileSync(process.argv[3]+'/js.txt',res.join('\n')+'\n');
JS
cat > "$T/Play.java" <<'JV'
package com.dhukka.nightbus;
import java.io.*;import java.nio.file.*;import java.util.*;
public class Play{static String r(double v){double x=Math.round(v*1000)/1000.0;return x==Math.rint(x)?Long.toString((long)x):new java.math.BigDecimal(Double.toString(x)).toPlainString();}
public static void main(String[] a)throws Exception{RoadNet n=new RoadNet(new InputStreamReader(new FileInputStream("shared/roads.txt"),"UTF-8"));TripEngine e=null;StringBuilder b=new StringBuilder();
for(String l:Files.readAllLines(Paths.get(a[0],"in.txt"))){String[] c=l.split(" ");if(c[0].equals("N"))e=new TripEngine(n,Integer.parseInt(c[1]),0,0,Integer.parseInt(c[2]),true,Long.parseLong(c[3]));else if(c[0].equals("T"))e.tick((long)Double.parseDouble(c[1]),100,true);
else{e.fix((long)Double.parseDouble(c[1]),Double.parseDouble(c[2]),Double.parseDouble(c[3]),Double.parseDouble(c[4]));StringBuilder k=new StringBuilder();for(TripEngine.Event v:e.events)k.append(k.length()>0?"+":"").append(v.kind);
b.append(r(e.km)+" "+r(e.hr)+" "+r(e.pace)+" "+r(e.book)+" "+e.nextIn()+" "+e.to+" "+e.passed.size()+" "+k+"\n");}}Files.write(Paths.get(a[0],"java.txt"),b.toString().getBytes("UTF-8"));}}
JV
node "$T/trace.js" "${1:-150}" "$T" && javac -nowarn -d "$T" "$J/RoadNet.java" "$J/TripEngine.java" "$T/Play.java" 2>&1 | grep -v "^Picked up" ; java -cp "$T" com.dhukka.nightbus.Play "$T" 2>&1 | grep -v "^Picked up"
python3 - "$T" <<'PY'
import sys;a=open(sys.argv[1]+'/js.txt').read().split('\n');b=open(sys.argv[1]+'/java.txt').read().split('\n');bad=0
for i,(x,y) in enumerate(zip(a,b)):
    if x==y: continue
    p,q=x.split(' '),y.split(' ')
    if len(p)==len(q) and p[4:]==q[4:] and all(abs(float(u)-float(v))<=(2 if k==3 else .002) for k,(u,v) in enumerate(zip(p[:4],q[:4]))): continue
    bad+=1; bad<4 and print(i,x,'|',y)
print(len(a)-1,'GPS fixes compared,',bad,'differences',len(a)==len(b)); sys.exit(bad>0 or len(a)!=len(b))
PY
