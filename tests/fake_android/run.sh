#!/bin/sh
# Runs the app's real service code on this computer against stand-ins for Android. Needs a JDK (21) and an android.jar: run.sh /path/to/android.jar [nights]
set -e; cd "$(dirname "$0")/../.."; AJ=$1; T=$(mktemp -d); H=tests/fake_android; S=android/app/src/main/java/com/dhukka/nightbus; X="--add-exports java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED --add-exports java.base/jdk.internal.org.objectweb.asm.tree=ALL-UNNAMED"
mkdir -p "$T/src" "$T/tool" "$T/fake" "$T/app" "$T/ride"; python3 - "$H/Fakes.java" "$T/src" <<'P'
import sys,os,re
for part in open(sys.argv[1],encoding='utf-8').read().split('//FILE ')[1:]:
    name,body=part.split('\n',1); p=os.path.join(sys.argv[2],name.strip()); os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'w',encoding='utf-8').write(body)
P
q() { "$@" 2>&1 | grep -v "^Picked up\|^Note:\|^warning\|warnings\?$" || true; }
q javac -nowarn $X -d "$T/tool" $H/Hollow.java; q java $X -cp "$T/tool" Hollow jar "$AJ" "$T/hollow.jar"
q javac -nowarn -Xlint:-options -source 8 -target 8 -cp "$T/hollow.jar" -d "$T/fake" $(find "$T/src" -name '*.java')
printf 'package com.dhukka.nightbus; final class R { static final class raw { static final int alarm = 1, chime = 3; } static final class drawable { static final int ic_bus = 2, ic_alarm = 4, alarm_bg = 5; } }' > "$T/R.java"
q javac -nowarn -Xlint:-options -source 11 -target 11 -cp "$AJ" -d "$T/app" "$T/R.java" $S/*.java; q java $X -cp "$T/tool" Hollow clock "$T/app/com/dhukka/nightbus"
q javac -nowarn -Xlint:-options -source 11 -target 11 -cp "$T/fake:$T/app:$T/hollow.jar" -d "$T/ride" $H/Ride.java
node -e "
const S=require(process.cwd()+'/tests/sim.js'),fs=require('fs'),{dist}=require(process.cwd()+'/web/engine.js');const R=S.rng(42),out=[];const n=S.net;
for(let q=0;q<+process.argv[1];q++){let a,b,rt;do{a=R()*n.places.length|0;b=R()*n.places.length|0;if(a===b)continue;rt=S.route(a,b,R()<.7);}while(!rt||a===b||rt.km<110||rt.km>600);const base={42:36+27*R(),32:27+19*R(),24:18+18*R()},gap=[R()*600,5+R()*35],meal=60+R()*120;let x=0,t=0,L=[];while(x<rt.km){const w=S.where(rt,x),m=t/60;let v=base[w.r.typ];if(m>meal&&m<meal+35)v=0;L.push(w.p[0].toFixed(5)+' '+w.p[1].toFixed(5)+' '+(m>gap[0]&&m<gap[0]+gap[1]?0:1));x+=v/360;t+=10;}out.push('R '+L.length+' '+b);out.push(...L);}fs.writeFileSync(process.argv[2],out.join('\n')+'\n');" "${2:-60}" "$T/rides.txt"
for sdk in 24 29 34 36; do echo "Android API $sdk:"; java -Dsdk=$sdk -cp "$T/ride:$T/fake:$T/app:$T/hollow.jar" com.dhukka.nightbus.Ride "$T/rides.txt" 2>&1 | grep -v "^Picked up"; done
