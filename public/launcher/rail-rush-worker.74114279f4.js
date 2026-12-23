"use strict";(()=>{var D=(e=new Float32Array(16))=>(e.fill(0),e[0]=e[5]=e[10]=e[15]=1,e);function pe(e,t,r){let o=new Float32Array(16);for(let a=0;a<4;a++)for(let i=0;i<4;i++)o[a*4+i]=t[i]*r[a*4]+t[4+i]*r[a*4+1]+t[8+i]*r[a*4+2]+t[12+i]*r[a*4+3];return e.set(o),e}function Pe(e,t){let[r,o,a,i,c,f,s,u,h,d,p,_,k,V,U,O]=Array.from(t),P=r*f-o*c,w=r*s-a*c,F=r*u-i*c,I=o*s-a*f,z=o*u-i*f,G=a*u-i*s,Z=h*V-d*k,$=h*U-p*k,H=h*O-_*k,ne=d*U-p*V,Y=d*O-_*V,ee=p*O-_*U,W=1/(P*ee-w*Y+F*ne+I*H-z*$+G*Z);return e[0]=(f*ee-s*Y+u*ne)*W,e[1]=(a*Y-o*ee-i*ne)*W,e[2]=(V*G-U*z+O*I)*W,e[3]=(p*z-d*G-_*I)*W,e[4]=(s*H-c*ee-u*$)*W,e[5]=(r*ee-a*H+i*$)*W,e[6]=(U*F-k*G-O*w)*W,e[7]=(h*G-p*F+_*w)*W,e[8]=(c*Y-f*H+u*Z)*W,e[9]=(o*H-r*Y-i*Z)*W,e[10]=(k*z-V*F+O*P)*W,e[11]=(d*F-h*z-_*P)*W,e[12]=(f*$-c*ne-s*Z)*W,e[13]=(r*ne-o*$+a*Z)*W,e[14]=(V*w-k*I-U*P)*W,e[15]=(h*I-d*w+p*P)*W,e}function He(e,t,r,o=[0,1,0]){let a=t[0]-r[0],i=t[1]-r[1],c=t[2]-r[2],f=Math.hypot(a,i,c)||1;a/=f,i/=f,c/=f;let s=o[1]*c-o[2]*i,u=o[2]*a-o[0]*c,h=o[0]*i-o[1]*a;f=Math.hypot(s,u,h),f<1e-8&&(c+=1e-4,s=o[1]*c-o[2]*i,u=o[2]*a-o[0]*c,h=o[0]*i-o[1]*a,f=Math.hypot(s,u,h)),s/=f,u/=f,h/=f;let d=i*h-c*u,p=c*s-a*h,_=a*u-i*s;return e.set([s,u,h,0,d,p,_,0,a,i,c,0,t[0],t[1],t[2],1]),e}function Hr(e,t,r,o,a,i,c){let f=2*i/(r-t),s=2*i/(o-a),u=(r+t)/(r-t),h=(o+a)/(o-a),d=-(c+i)/(c-i),p=-2*c*i/(c-i);return e.set([f,0,0,0,0,s,0,0,u,h,d,-1,0,0,p,0]),e}function er(e,{fov:t,aspect:r,near:o,far:a,view:i}){let c=o*Math.tan(Math.PI/180*.5*t),f=2*c,s=r*f,u=-.5*s;return i&&(u+=i.offsetX*s/i.fullWidth,c-=i.offsetY*f/i.fullHeight,s*=i.width/i.fullWidth,f*=i.height/i.fullHeight),Hr(e,u,u+s,c,c-f,o,a)}function nt(e,t,r,o,a,i,c){let f=1/(r-t),s=1/(o-a),u=1/(c-i);return e.set([2*f,0,0,0,0,2*s,0,0,0,0,-2*u,0,-(r+t)*f,-(o+a)*s,-(c+i)*u,1]),e}function tr(e,[t,r,o],a=1){let i=a?1/(e[3]*t+e[7]*r+e[11]*o+e[15]):1;return[(e[0]*t+e[4]*r+e[8]*o+e[12]*a)*i,(e[1]*t+e[5]*r+e[9]*o+e[13]*a)*i,(e[2]*t+e[6]*r+e[10]*o+e[14]*a)*i]}function at([e,t,r]){let o=Math.cos(e/2),a=Math.cos(t/2),i=Math.cos(r/2),c=Math.sin(e/2),f=Math.sin(t/2),s=Math.sin(r/2);return[c*a*i+o*f*s,o*f*i-c*a*s,o*a*s+c*f*i,o*a*i-c*f*s]}function it(e,t,r,o){let[a,i,c,f]=r,s=a+a,u=i+i,h=c+c,d=a*s,p=a*u,_=a*h,k=i*u,V=i*h,U=c*h,O=f*s,P=f*u,w=f*h;return e.set([(1-(k+U))*o[0],(p+w)*o[0],(_-P)*o[0],0,(p-w)*o[1],(1-(d+U))*o[1],(V+O)*o[1],0,(_+P)*o[2],(V-O)*o[2],(1-(d+k))*o[2],0,t[0],t[1],t[2],1]),e}function Me([e,t,r],o){let a=Math.sin(o/2);return[e*a,t*a,r*a,Math.cos(o/2)]}function wt(e,t){let[r,o,a,i]=e,[c,f,s,u]=t;return[r*u+i*c+o*s-a*f,o*u+i*f+a*c-r*s,a*u+i*s+r*f-o*c,i*u-r*c-o*f-a*s]}function rr([e,t,r],[o,a,i,c]){let f=2*(a*r-i*t),s=2*(i*e-o*r),u=2*(o*t-a*e);return[e+c*f+a*u-i*s,t+c*s+i*f-o*u,r+c*u+o*s-a*f]}var Ce=e=>`${e.x},${e.y}`,qr=(e,t)=>e.x===t.x&&e.y===t.y;var St=[{x:1,y:3},{x:2,y:3}],At=e=>[{x:e.x,y:e.y-1},{x:e.x+1,y:e.y-1}];var Et=(e,t)=>e.obstacles.find(r=>qr(r.cell,t));var J=class e{constructor(t=0,r=0,o=0){this.x=t;this.y=r;this.z=o}set(t,r,o){return this.x=t,this.y=r,this.z=o,this}setY(t){return this.y=t,this}clone(){return new e(this.x,this.y,this.z)}copy(t){return this.set(t.x,t.y,t.z)}add(t){return this.set(this.x+t.x,this.y+t.y,this.z+t.z)}sub(t){return this.set(this.x-t.x,this.y-t.y,this.z-t.z)}addScaledVector(t,r){return this.set(this.x+t.x*r,this.y+t.y*r,this.z+t.z*r)}multiplyScalar(t){return this.set(this.x*t,this.y*t,this.z*t)}lerp(t,r){return this.set(this.x+(t.x-this.x)*r,this.y+(t.y-this.y)*r,this.z+(t.z-this.z)*r)}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.lengthSq())}normalize(){return this.multiplyScalar(1/(this.length()||1))}distanceTo(t){return Math.sqrt((this.x-t.x)**2+(this.y-t.y)**2+(this.z-t.z)**2)}applyQuaternion(t){return this.set(...rr([this.x,this.y,this.z],t))}toArray(){return[this.x,this.y,this.z]}},B=(e,t,r)=>new J(e,t,r);var kt={thickness:.07,size:.05};function or(e,t,r,o){let[a,i,c]=[e,t,r].map(f=>Math.round(f*100));return .9+Math.abs(Math.sin(a*12.9+i*78.2+c*37.7+o)*43758.5)%1*.2}var _e=({x:e,y:t})=>new J(e-17/2,0,t-8/2),st=7,q=()=>(st=st*16807%2147483647)/2147483647,qe=(e,t,r,o,a,i)=>{let c={shape:t,color:r,p:[o,a,i],r:[0,0,0],s:[1,1,1]};return e.push(c),c},g=(e,t,r,o,a,i,c,f)=>qe(e,{k:"box",size:[t,r,o]},a,i,c,f),fe=(e,t,r,o,a,i,c,f,s=12)=>qe(e,{k:"cylinder",top:t,bottom:r,h:o,seg:s},a,i,c,f),we=e=>(e.r[1]=q()*6,e),Tt=(e,t,r=0,o=0)=>{we(fe(e,.09*t,.11*t,.4*t,"#9b6f4c",r,.2*t,o,6)),we(fe(e,0,.46*t,.65*t,"#3f9a6c",r,.65*t,o,6)),we(fe(e,0,.33*t,.55*t,"#4fb07c",r,1.02*t,o,6))},Rt=(e,t,r,o,a,i)=>qe(e,{k:"ico",r:t},r,o,a,i),Xr=(e,t)=>{let r=_e(t).add(B(q()*.2-.1,0,q()*.2-.1)),o=q(),a=.7+q()*.35;return o<.34?Tt(e,a):o<.62?(fe(e,.1*a,.13*a,.5*a,"#9b6f4c",0,.25*a,0,6),we(Rt(e,.42*a,"#62b56c",0,.78*a,0)),we(Rt(e,.26*a,"#7cc67a",.16*a,1.05*a,.05))):o<.8?(fe(e,.08*a,.1*a,.36*a,"#9b6f4c",0,.18*a,0,6),we(Rt(e,.32*a,"#4aa874",0,.86*a,0)).s[1]=1.8):(Tt(e,.72,-.18,-.12),Tt(e,.54,.22,.16)),r},Pt=(e,t,r,o)=>{let a=q()*6.28;return Array.from({length:r},(i,c)=>{let f=a+(c+q()*.6)/r*6.28,s=o*(.82+q()*.3);return[e+Math.cos(f)*s,-(t+Math.sin(f)*s)]})},Ct=(e,t,r,o,a)=>qe(e,{k:"slab",points:t,height:o},a,0,r,0),jr=(e,t)=>{let r=.82+q()*.36,o=q()<.4;if(q()<(t?.2:.5)){let f=q()*6.28,s=.05+q()*.09,u=Math.cos(f)*s,h=Math.sin(f)*s,d=.16+q()*.16,p=.12+q()*.12;return Ct(e,Pt(0,0,7,.48*r),.07,d,"#b9b1d4"),Ct(e,Pt(u,h,6,(.29+q()*.07)*r),.15+d,p,"#d3cde9"),o&&Ct(e,Pt(u*1.6,h*1.6,5,.18*r),.22+d+p,.14,"#b9b1d4"),!0}let i=(o?.58:.52)*r,c=(o?.66+q()*.2:.36+q()*.14)*r;return we(qe(e,{k:"bumpy",salt:q()*99,size:[i,c,i*.92]},"#b9b1d4",0,c*.55,0)),!1};function nr(e,t,r){st=1e3+e.id*97+e.cell.x*31+e.cell.y,q();let o=[];if(e.kind==="tree")return{position:Xr(o,e.cell),parts:o,layered:!1};let a=jr(o,r);return{position:_e(e.cell).add(t),parts:o,layered:a}}var _t=(e,t)=>new J(t.x-e.x,0,t.y-e.y);function ft(e,t,r){let o=t>0?_t(e[t-1],e[t]):_t(e[0],e[1]),a=t<e.length-1?_t(e[t],e[t+1]):o.clone(),i=_e(e[t]),c=i.clone().addScaledVector(o,-.5),f=i.clone().addScaledVector(a,.5),s=c.clone().multiplyScalar((1-r)**2).addScaledVector(i,2*r*(1-r)).addScaledVector(f,r*r),u=i.clone().sub(c).multiplyScalar(1-r).add(f.sub(i).multiplyScalar(r)).normalize();return{position:s,heading:u}}function Ft(e,t){let r=[],o=(a,i,c,f,s,u,h)=>{let{position:d,heading:p}=ft(e,t,a);g(r,i,c,f,s,d.x-p.z*u,h,d.z+p.x*u).r[1]=-Math.atan2(p.z,p.x)};for(let a of[.17,.5,.83])o(a,.13,.06,.72,"#a8744c",0,.04);for(let a of[-.22,.22])for(let i=0;i<6;i++)o((i+.5)/6,.2,.07,.08,"#3b4560",a,.1);return r}function Lt(e,t,r){let o=[];g(o,2,.18,.95,"#cdc6dd",0,.09,0),g(o,1.4,.7,.68,"#f5dcb0",0,.5,0);for(let[a,i]of[[-.21,-.5],[.21,.5]])g(o,1.62,.1,.54,t,0,1,a).r[0]=i;return g(o,.26,.4,.04,"#4a3028",-.3,.38,.35),g(o,.28,.22,.04,"#7fc4e8",.3,.57,.35),g(o,.06,1.3,.06,"#3b4560",.9,.83,.3),g(o,.42,.26,.04,r,1.14,1.33,.3),{position:_e(e[0]).add(B(.5,0,0)),parts:o}}function ar(){st=7;let e=t=>{let r=[];for(let o of[-.25,.25])for(let a of[-.3,.3])fe(r,.13,.13,.09,"#22203a",o,.27,a).r[0]=Math.PI/2;return t(r),r};return[e(t=>{g(t,.9,.16,.56,"#3b4560",0,.4,0),g(t,.4,.58,.58,"#e2583a",-.23,.76,0),g(t,.5,.1,.66,"#f2c14e",-.23,1.1,0),fe(t,.22,.22,.5,"#e2583a",.19,.68,0).r[2]=Math.PI/2,fe(t,.24,.24,.07,"#3b4560",.42,.68,0).r[2]=Math.PI/2,fe(t,.1,.1,.06,"#ffe9a8",.47,.7,0).r[2]=Math.PI/2,fe(t,.11,.08,.28,"#3b4560",.29,1.02,0),g(t,.1,.13,.45,"#f2c14e",.47,.42,0)}),e(t=>{g(t,.82,.14,.56,"#3b4560",0,.4,0),g(t,.76,.28,.54,"#4a86c9",0,.61,0);for(let[r,o]of[[-.14,.82],[.11,.82],[-.02,.99]])fe(t,.1,.1,.64,"#a8744c",0,o,r,8).r[2]=Math.PI/2}),e(t=>{g(t,.82,.14,.56,"#3b4560",0,.4,0),g(t,.76,.28,.54,"#f2c14e",0,.61,0);for(let r=0;r<5;r++)we(g(t,.22,.19,.22,"#c9bfe4",-.2+q()*.4,.83,-.12+q()*.24))})]}var It={r:.2,color:"#ffffff"},te={sky:["#d3ecea","#d3ecea","#a9d8e8","#7fc0e0"],hemi:{sky:"#ffffff",ground:"#9a96c8",intensity:1.9},sun:{color:"#fff4df",intensity:1.5,shadow:2048,normalBias:.03},fill:"#ffe9c9",ground:{light:"#80cba7",dark:"#76c29e"}};var zt=Math.PI/180,be=e=>Math.max(0,Math.min(1,e)),Xe=e=>{let t=be(e);return t*t*t*(t*(t*6-15)+10)},je=e=>1-(1-be(e))**3,re=(e,t,r)=>e+(t-e)*r;function ir(e,t,r,o){let a=e.clone().sub(t),i=a.length(),c=Math.tan(r*zt/2)*Math.max(1,1.3/o);return{look:t.clone(),azimuth:Math.atan2(a.x,a.z),elevation:Math.asin(a.y/i),height:2*i*c,fov:2*Math.atan(c)/zt}}function Ot(e,t,r){let o=Math.atan2(Math.sin(t.azimuth-e.azimuth),Math.cos(t.azimuth-e.azimuth));return{look:e.look.clone().lerp(t.look,r),azimuth:e.azimuth+o*r,elevation:re(e.elevation,t.elevation,r),height:e.height*(t.height/e.height)**r,fov:e.fov*(t.fov/e.fov)**r}}var lt=e=>e.height/2/Math.tan(e.fov*zt/2);function ye(e){let t=lt(e),r=Math.cos(e.elevation)*t;return new J(e.look.x+r*Math.sin(e.azimuth),e.look.y+Math.sin(e.elevation)*t,e.look.z+r*Math.cos(e.azimuth))}function mt(e){let t=lt(e);return{near:Math.max(.1,t-60),far:t+120,fogNear:t+14,fogFar:t+44}}var sr=36,Ut=Math.PI/180,ke=[{from:0,at:[-.3,.7,0],az:58,el:12,dist:5,open:.9},{from:0,at:[-.8,.75,-.3],az:12,el:14,dist:5.6,open:.9},{from:0,at:[.8,.5,0],az:-38,el:27,dist:8,open:.6},{from:.5,at:[0,.4,0],az:-50,el:30,dist:9.5,open:.45},{from:1,at:[.2,.7,-.6],az:-30,el:20,dist:7,open:.8},{from:1,at:[.5,.8,-.8],az:14,el:13,dist:5.6,open:.9},{from:1,at:[.3,.6,-.6],az:44,el:26,dist:7.5,open:.6},{from:.6,at:[0,0,0],az:24,el:44,dist:24,open:.3},{from:0,at:[1.6,.4,0],az:52,el:28,dist:9.5,open:.6}],cr=7,Qr=.2;function ur(e,t,r){let o=Math.max(1,1.25/r),a=f=>{let s=ke[(f%ke.length+ke.length)%ke.length],u=e.clone().lerp(t,s.from).add(new J(...s.at));return[u.x,u.y,u.z,s.az*Ut,s.el*Ut,Math.log(s.dist*o),s.open]},i=f=>{let s=Math.floor(f),u=f-s,[h,d,p,_]=[s-1,s,s+1,s+2].map(a),[k,V,U,O,P,w,F]=d.map((I,z)=>I+.5*u*(p[z]-h[z]+u*(2*h[z]-5*I+4*p[z]-_[z]+u*(3*(I-p[z])+_[z]-h[z]))));return{look:new J(k,V,U),azimuth:O,elevation:P,height:2*Math.exp(w)*Math.tan(sr*Ut/2),fov:sr,open:F}},c=null;return{at:i,advance:(f,s)=>{let u=i(f),h=i(f+.01),d=ye(u).distanceTo(ye(h))+u.look.distanceTo(h.look);return(f+s*Qr*.01*lt(u)/d)%ke.length},blocks:f=>{if(!c){c=[];for(let s=0;s<ke.length;s+=.08){let u=i(s);c.push({pose:u,eye:ye(u)})}}for(let{pose:s,eye:u}of c){let h=s.look.x-u.x,d=s.look.z-u.z,p=Math.max(0,Math.min(1,((f.x-u.x)*h+(f.z-u.z)*d)/(h*h+d*d)));if(p<s.open&&u.y+(s.look.y-u.y)*p<1.7&&Math.hypot(u.x+h*p-f.x,u.z+d*p-f.z)<1.1)return!0}return!1}}}var Se=.93,me=-.17,Ee=9.9,Qe=5.35,Le=-.35,Bo=Ee/Qe,Bt=Math.cos(me),Vt=Math.sin(me),Dt=Math.sin(Se),Fe=100/(2*Ee),Vo={width:`${18*Fe}cqw`,height:`${9*Fe}cqw`,left:`calc(50% - ${18*Fe/2}cqw)`,top:`calc(50% - ${9*Fe/2}cqw)`,transform:`translate(${Le*Vt*Fe}cqw, ${-Le*Dt*Bt*Fe}cqw) matrix(${Bt}, ${Dt*Vt}, ${-Vt}, ${Dt*Bt}, 0, 0)`};var $e=1500,fr=e=>Math.min(8500,4500+e*280);var Nt=1.1,$r=[0,0,0,1],lr=[0,1,0],Te=(e=new J)=>({position:e,quaternion:$r,scale:1,visible:!0}),Ke={top:0,right:0,bottom:0,left:0},mr=Math.cos(Se)*30,ge={eye:B(mr*Math.sin(me),Math.sin(Se)*30,Le+mr*Math.cos(me)),look:B(0,0,Le),near:.1,far:100},Gt={offset:B(-9,18,7),tall:.78};function dr(e,{reducedMotion:t,now:r}){let o={width:1,height:1},a={left:-Ee,right:Ee,top:Qe,bottom:-Qe},i={center:B(0,0,0),reach:18},c=(b,M)=>{i.center.copy(b),i.reach=M},f={intensity:0,position:B(0,1,0),target:B(0,0,0)},s=Ke,u=Ke,h=(b,M=1)=>{u={top:b.top*M,right:b.right*M,bottom:b.bottom*M,left:b.left*M};let{width:x,height:R}=d();return x/R},d=()=>({width:Math.max(1,o.width-u.left-u.right),height:Math.max(1,o.height-u.top-u.bottom),x:-u.left,y:-u.top}),p=null,_=0,k=[Te(),Te(),Te()],V=t?[]:[Te(),Te(),Te()],U=new Map,O=0,P=[],w="",F=0,I=0,z=0,G=0,Z=1,$=[],H="play",ne=0,Y=null,ee=null,W=Ke,ue="",rt={x:0,y:0},le={from:0,ms:1},K={solid:!1,tree:null,rock:null},X=1,Re=!1,Oe=b=>{e.clear(),O=0,U=new Map;let M=new Map(b.obstacles.filter(x=>x.kind==="rock").map(x=>[Ce(x.cell),x]));for(let x of b.obstacles){let R=new J,E=!1;if(x.kind==="rock")for(let[C,L]of[[1,0],[-1,0],[0,1],[0,-1]]){let v=M.get(Ce({x:x.cell.x+C,y:x.cell.y+L}));if(!v)continue;let y=(x.id*v.id+x.id+v.id)%5<3;R.addScaledVector(B(C,0,L),y?.15:-.07),E||=!!U.get(v.id)?.layered}let{position:n,parts:l,layered:m}=nr(x,R,E),S={...Te(n),id:x.id,layered:m,shown:1,debris:x.kind==="tree"?"#e0b07c":"#cfc8e6"};U.set(x.id,S),e.plant(S,l)}for(let{position:x,parts:R}of[Lt(St,"#3f6fc4","#f2c14e"),Lt(At(b.goal),"#e2583a","#e2583a")])e.fixed(R,x);for(let x of[0,1])e.fixed(Ft([b.goal,{x:b.goal.x+1,y:b.goal.y}],x),new J);P=[],F=I=z=b.head},ae=(b,M,x=10)=>{for(let R=0;R<x;R++){let E=.07+Math.random()*.09,n=()=>Math.random()*.5-.25,l={size:E,color:M,turn:0,age:0,position:B(b.x+n(),.4+n(),b.z+n()),velocity:B(Math.random()*4-2,2+Math.random()*2.5,Math.random()*4-2)};$.push(l),e.chip(l)}},ie=(b,M)=>{let x=`${Ce(b.goal)}`;(M.fresh||x!==w)&&(w=x,Oe(b));let R=new Set(b.obstacles.map(E=>E.id));if(U.forEach((E,n)=>{R.has(n)||(t||ae(E.position,E.debris),e.unplant(E),U.delete(n))}),b.path.length!==P.length){let E=Math.max(0,P.length-1);O>E&&e.trimRails(O=E),P=b.path;for(let n=E;n<P.length;n++)e.rail(Ft(P,n)),O++}if(b.head!==z&&(I=F,z=b.head,G=r(),Z=M.stepMs),(M.fresh||M.scene!==H)&&(ee=M.fresh?null:Y??Be(),W=u,p=null,_=0,H=M.scene,ne=r(),ue="",Re=!1,rt=b.goal,le={from:F,ms:fr(P.length-1-b.head)},H==="crash")){let E=P[P.length-2],n=P[P.length-1],l={x:2*n.x-E.x,y:2*n.y-E.y},m=Et(b,l),S=(m&&U.get(m.id))??null,C=[...St,...At(b.goal)].some(T=>Ce(T)===Ce(l));K={solid:!!m||C,tree:m?.kind==="tree"?S:null,rock:m?.kind==="rock"?S:null};let L=n.x-E.x,v=n.y-E.y,y=T=>[0,1,2].filter(Q=>Et(b,{x:n.x+L*Q-v*T,y:n.y+v*Q+L*T})).length,A=v*9+L*7>0?1:-1;X=y(A)<=y(-A)?A:-A}},Ue=(b,M)=>{let x=Math.max(-.4,Math.min(P.length-.6,M)),R=Math.max(0,Math.min(P.length-1,Math.round(x))),{position:E,heading:n}=ft(P,R,x-R+.5);b.position.copy(E),b.quaternion=Me(lr,-Math.atan2(n.z,n.x))},Be=()=>{let b=B(Math.cos(me),0,-Math.sin(me)),M=B(-Math.sin(Se)*Math.sin(me),Math.cos(Se),-Math.sin(Se)*Math.cos(me));return{look:B(0,0,Le).addScaledVector(b,(a.left+a.right)/2).addScaledVector(M,(a.top+a.bottom)/2),azimuth:me,elevation:Se,height:a.top-a.bottom,fov:2}},xe=b=>{let M=Math.max(0,Math.min(P.length-1,Math.round(b))),{position:x,heading:R}=ft(P,M,be(b-M+.5)),E=b-(P.length-.5);return{position:E>0?x.addScaledVector(R,E):x,heading:R}},ot=b=>{let M=P.length-1,x=k[0].position;if(M-F<4.2&&b>2.6){let l=xe(M).position,m=je((b-le.ms/1e3)/2+1);return{name:"platform",eye:l.clone().add(B(re(4.6,3.5,m),re(.7,1,m),re(1.5,1.9,m))),look:x.clone().lerp(l,.55).add(B(-.2,.75,-.35)),fov:38}}let R=B(0,0,0),E=B(0,0,0);for(let l=0;l<9;l++){let m=xe(F+2.4+l*.35);R.addScaledVector(m.position,1/9),E.add(m.heading)}E.normalize(),R.add(B(-E.z,0,E.x).multiplyScalar(.9));let n=R.clone().sub(x).setY(0);return n.length()<2.8&&R.copy(x).addScaledVector(n.lengthSq()>.01?n.normalize():E,2.8),{name:"chase",eye:R.setY(1),look:x.clone().add(B(0,.7,0)),fov:42}},Ve=()=>{let{position:b,heading:M}=xe(P.length-1);return{position:b,heading:M,side:B(-M.z,0,M.x)}},De=b=>{let{position:M,heading:x,side:R}=Ve(),E=M.clone().addScaledVector(x,K.solid?0:.9);if(b<3.5){let l=je(b/3.5),[m,S]=K.solid?[1.5,3.4]:[4.1,2.1];return{name:"ground",eye:M.clone().addScaledVector(x,m).addScaledVector(R,X*re(S+.7,S,l)).setY(re(.4,.7,l)),look:k[0].position.clone().lerp(E,.6).setY(.6),fov:40,width:1.8}}let n=Xe((b-3.5)/3.2);return{name:"aftermath",eye:E.clone().addScaledVector(x,-re(1.2,2.2,n)).addScaledVector(R,X*re(3.2,4.6,n)).setY(re(2.4,5.2,n)),look:k[0].position.clone().lerp(M,.4).setY(.3),fov:46,width:1.8}},se=(b,M,x,R,E,n,l)=>{let{position:m,heading:S}=xe(M),C=Me(lr,-Math.atan2(S.z,S.x)+R),L=wt(wt(C,Me([1,0,0],E)),Me([0,0,1],n));b.quaternion=L,b.position.copy(m).add(B(-S.z,0,S.x).multiplyScalar(x)).add(l.clone().applyQuaternion(C)).sub(l.clone().applyQuaternion(L))},Ne=b=>{let M=P.length-1,x=$e/1e3,R=Math.min(2.6,M-1.7);if(b<x){F=M+.1-R*(1-b/x),k.forEach((S,C)=>Ue(S,F-C*1.02));return}let{position:E,heading:n}=Ve(),l=be((b-x)/1.7),m=je(l);if(K.solid){let S=Math.sin(Math.min(1,l*2.2)*Math.PI)*.22,C=(K.tree?.16:.34)*je(l*2)+S;se(k[0],M+.1+.12*m,0,X*.22*m,0,C,B(-.4,0,0)),se(k[1],M-.92+.14*m,X*.3*m,-X*.75*m,X*S*.8,0,B(0,0,X*.34)),se(k[2],M-1.94+.2*m,-X*.12*m,X*.4*m,0,0,B(0,0,0)),K.tree&&(K.tree.quaternion=Me([n.z,0,-n.x],1.2*be(l*1.5)**2))}else{let S=be((l-.12)/.5)**2,C=Math.sin(be((l-.62)/.3)*Math.PI)*.12;se(k[0],M+.1+1.35*m,X*.4*m,-X*.6*m,X*(1.5*S-C),0,B(0,0,X*.26)),se(k[1],M-.92+1.15*m,-X*.1*m,X*.45*m,X*Math.sin(l*Math.PI)*.35,0,B(0,0,X*.34)),se(k[2],M-1.94+1.05*m,0,-X*.14*m,0,0,B(0,0,0)),U.forEach(L=>{!L.visible||Math.hypot(L.position.x-k[0].position.x,L.position.z-k[0].position.z)>.8||(ae(L.position,L.debris),L.scale=0,L.visible=!1)})}if(!Re){Re=!0;let S=E.clone().addScaledVector(n,.55);ae(S,"#a8825c",16),ae(S,"#f3ead8",12),K.tree&&ae(S,"#62b56c",12),K.rock&&ae(S,"#cfc8e6",12)}},Ge=(b,M,x)=>{U.forEach(R=>{let E=1;if(b&&R!==K.tree&&R!==K.rock){let l=b.look.x-b.eye.x,m=b.look.z-b.eye.z,S=be(((R.position.x-b.eye.x)*l+(R.position.z-b.eye.z)*m)/(l*l+m*m));Math.hypot(b.eye.x+l*S-R.position.x,b.eye.z+m*S-R.position.z)<Math.max(1.1,.75*(b.width??1))*re(1,.7,S)&&re(b.eye.y,b.look.y,S)<2.4&&(E=0)}b&&!x&&(E=Math.min(E,R.shown)),R.shown=E;let n=x?E:re(R.scale,E,Math.min(1,M*9));R.scale=Math.abs(n-E)<.01?E:n,R.visible=R.scale>.01})},xt=(b,M)=>{let x=(b-ne)/1e3,R=ee&&x<2.6;if(H==="ready"){let C=h(s);if(!p){let L=p=ur(k[0].position,_e(rt),C);U.forEach(v=>{v.visible=!L.blocks(v.position),v.scale=v.visible?1:0}),c(B(0,0,0),18)}return _=t?cr:p.advance(_,M),Y=p.at(_),ue="ready",f.intensity=Nt,f.position.copy(ye(Y)).setY(ye(Y).y+2),f.target.copy(Y.look),Y}if(t||H==="play"&&!R)return ue!=="play"&&(ue="play",K={solid:!1,tree:null,rock:null},c(B(0,0,0),18),Ge(null,0,!0)),f.intensity=0,Y=null,u=Ke,null;if(H==="play"){let C=Xe(x/2.6);return C>.35&&Ge(null,M,!1),f.intensity=Nt*(1-C),Y=Ot(ee,Be(),C),h(W,1-C),Y}let E=h(Ke),n=H==="arrive"?ot(x):De(x),l=H==="arrive"&&ee&&x<2.4;Ge(n,M,ue!==n.name&&!l),ue=n.name,c(n.look.clone().setY(0),9),Y=ir(n.eye,n.look,n.fov,E),l&&(Y=Ot(ee,Y,Xe(x/2.4)));let m=H==="crash"?x-$e/1e3:-1,S=m>0?Math.exp(-m*4)*.16:0;return Y.look.add(B(0,Math.sin(b/900)*.012+Math.sin(b/23)*S,Math.sin(b/1300)*.015+Math.sin(b/31)*S)),f.intensity=Nt*(l?Xe(x/2.4):1),f.position.copy(n.eye).setY(n.eye.y+2),f.target.copy(n.look),Y},We=b=>{let R=1.5384615384615383;return b<.2?R*b*b/(2*.2):b<1-.5?R*(b-.2/2):1-R*(1-Math.min(1,b))**2/(2*.5)},Ye=r();return{sync:ie,frame:b=>{let M=(b-ne)/1e3,x=Math.min(.05,(b-Ye)/1e3);if(Ye=b,P.length>1){H==="crash"?Ne(t?99:M):(t?F=z:H==="arrive"?F=re(le.from,P.length-1,We((b-ne)/le.ms)):F=I+(z-I)*Math.min(1,(b-G)/Z),k.forEach((n,l)=>Ue(n,F-l*1.02)));let E=H==="crash"&&M>=$e/1e3;V.forEach((n,l)=>{n.visible=!E;let m=(b/900+l/3)%1,{heading:S}=xe(F);n.position.copy(k[0].position).addScaledVector(S,.29-m*.9).setY(k[0].position.y+1.25+m*1.1),n.scale=(.4+m)*(1-m**4)})}let R=xt(b,x);return H==="crash"&&M>$e/1e3&&M<2.9&&(x*=.35),$=$.filter(E=>(E.velocity.y-=12*x,E.position.addScaledVector(E.velocity,x),E.turn+=x*6,E.age+=x,E.age<.7?!0:(e.unchip(E),!1))),R},train:k,puffs:V,ortho:a,sun:i,fill:f,get window(){return d()},get obstacles(){return U.values()},get debris(){return $},resize:({width:b,height:M,play:x,insets:R})=>{let E=2*Ee/x.width;a.left=-Ee-x.left*E,a.right=a.left+b*E,a.top=Qe+x.top*E,a.bottom=a.top-M*E,o={width:b,height:M},s=R,p=null}}}var ve=`
in vec4 aPos;
in vec2 aNor;
/** \u9802\u9EDE\u8272\uFF08three.js \u7684 vertexColors\uFF0C\u9996\u9801\u7684\u5C0F\u4EBA\u3001\u7F8A\uFF09\uFF1A\u5B58\u6210 sRGB \u7684 u8\uFF0C\u6C92\u6709\u7684\u5F62\u72C0\u662F\u5E38\u6578\u767D */
in vec3 aColor;
/** \u8CBC\u5716\u5EA7\u6A19\uFF08\u6709\u8CBC\u5716\u7684\u5F62\u72C0\u624D\u6709\uFF09 */
in vec2 aUv;
#ifdef INSTANCED
in mat4 aInst;
in vec3 aInstColor;
#endif
uniform vec3 uQMin, uQScale;
uniform mat4 uModel;
vec3 octDecode(vec2 e) {
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
mat4 modelOf() {
  #ifdef INSTANCED
    return uModel * aInst;
  #else
    return uModel;
  #endif
}
`,hr=`
uniform sampler2DShadow uShadowMap; uniform vec2 uShadowMapSize; uniform float uShadowBias, uShadowRadius, uReceive;
uniform mat4 uShadowMatrix; uniform float uNormalBias;
const float PI2 = 6.283185307179586;
float interleavedGradientNoise(vec2 position) { return fract(52.9829189 * fract(dot(position, vec2(0.06711056, 0.00583715)))); }
vec2 vogelDiskSample(int sampleIndex, int samplesCount, float phi) {
  float r = sqrt((float(sampleIndex) + 0.5) / float(samplesCount));
  float theta = float(sampleIndex) * 2.399963229728653 + phi;
  return vec2(cos(theta), sin(theta)) * r;
}
float getShadowMask(vec4 shadowCoord) {
  if (uReceive < 0.5) return 1.0;
  shadowCoord.xyz /= shadowCoord.w;
  shadowCoord.z += uShadowBias;
  bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
  if (!(inFrustum && shadowCoord.z <= 1.0)) return 1.0;
  vec2 texelSize = vec2(1.0) / uShadowMapSize;
  float radius = uShadowRadius * texelSize.x;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
  float shadow = 0.0;
  for (int i = 0; i < 5; i++) shadow += texture(uShadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 5, phi) * radius, shadowCoord.z));
  return shadow * 0.2;
}
`,Ze=`#version 300 es
precision highp float;
${ve}
uniform mat4 uView, uProj, uShadowMatrix;
uniform vec3 uCameraPos;
uniform float uNormalBias;
out vec3 vNw; out vec3 vW; out vec3 vTint; out vec3 vP; out vec3 vRay; out vec4 vShadowCoord;
void main() {
  vec3 position = uQMin + aPos.xyz * uQScale;
  mat4 m = modelOf();
  vec4 worldPosition = m * vec4(position, 1.0);
  vW = worldPosition.xyz;
  vP = position;
  vRay = position - (inverse(m) * vec4(uCameraPos, 1.0)).xyz;
  #ifdef FLAT
    vNw = vec3(0.0); // \u5E73\u9762\u5F62\u72C0\uFF1A\u6CD5\u7DDA\u5728 fragment \u7528\u4E09\u89D2\u5F62\u81EA\u5DF1\u7B97
  #else
    vNw = normalize(mat3(m) * octDecode(aNor));
  #endif
  vTint = vec3(1.0);
  #ifdef INSTANCED
    vTint = aInstColor;
  #endif
  vTint *= pow(aColor, vec3(2.2));
  gl_Position = uProj * uView * worldPosition;
  // three.js\uFF1A\u6CBF\u4E16\u754C\u6CD5\u7DDA\u5F80\u5916\u63A8 normalBias \u518D\u7B97\u9670\u5F71\u5EA7\u6A19\uFF0C\u907F\u514D\u8868\u9762\u81EA\u5DF1\u906E\u81EA\u5DF1
  vShadowCoord = uShadowMatrix * (worldPosition + vec4(vNw * uNormalBias, 0.0));
}`,Je=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uTop, uLeft, uRight, uSideRight, uShadow; uniform float uBrick, uAO, uAOBase, uCrack, uShade, uTint;
uniform vec3 uPane, uHole; uniform float uDepth;
#ifdef HAZE
/** \u9060\u666F\u5316\u9032\u7D19\u8272\uFF1A\u93E1\u982D\u5C0D\u7126\u5728\u591A\u9060\u7684\u5730\u65B9\uFF1B\u53D7\u64CA\u9583\u767D\uFF080\u20131\uFF09 */
uniform vec3 uCameraPos; uniform float uFocus, uFlash;
#endif
/** \u8349\u5730\u7684\u683C\u7DB2\uFF08three.js \u7248\u7684 CHECKER_TOP\uFF09\uFF1A\u984F\u8272\uFF0B\u683C\u5B50\u5927\u5C0F\uFF0C\u5927\u5C0F 0 \u662F\u6C92\u6709 */
uniform vec4 uChecker;
in vec3 vNw; in vec3 vW; in vec3 vTint; in vec3 vP; in vec3 vRay; in vec4 vShadowCoord;
out vec4 fragColor;
float paneSd(vec2 q){ vec2 d = abs(q) - uPane.xy + uPane.z; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uPane.z; }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
${hr}
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main(){
  #ifdef FLAT
    // \u6BCF\u500B\u9762\u4E00\u500B\u6CD5\u7DDA\uFF1A\u5834\u666F\u6A94\u4E0D\u5B58\u6CD5\u7DDA\u3001\u9802\u9EDE\u7167\u4F4D\u7F6E\u5171\u7528\uFF0C\u6A94\u6848\u5C0F\u4E09\u5206\u4E4B\u4E8C\u3002\u87A2\u5E55\u4E0A\u76F8\u9130\u5169\u9EDE\u7684\u4F4D\u7F6E\u5DEE\u505A\u5916\u7A4D\u5C31\u662F\u9762\u7684\u6CD5\u7DDA\uFF08\u671D\u93E1\u982D\uFF09
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    vec4 shadowCoord = uShadowMatrix * vec4(vW + n * uNormalBias, 1.0);
  #else
    vec3 n = normalize(vNw);
    vec4 shadowCoord = vShadowCoord;
  #endif
  vec3 col = n.y > 0.55 ? uTop : (dot(n, uSideRight) < -0.05 ? uLeft : uRight);
  if (uChecker.w > 0.0) {
    vec2 cell = floor(vW.xz / uChecker.w);
    if (n.y > 0.55 && mod(cell.x + cell.y, 2.0) > 0.5) col = uChecker.rgb;
  }
  bool side = abs(n.y) < 0.55;
  vec2 fuv = abs(n.x) > abs(n.z) ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y);
  if (uBrick > 0.5 && side) {
    vec2 uv = fuv * vec2(2.1, 4.3);
    uv.y += 0.16 * sin(uv.y * 1.9 + 0.7);
    float row = floor(uv.y);
    uv.x += h21(vec2(row, 3.7)) * 2.0;
    uv.x += 0.34 * sin(uv.x * 1.7 + row * 2.3);
    vec2 id = floor(uv), f = fract(uv);
    float pick = h21(id), patchy = h21(floor(id / vec2(3.0, 2.0)) + 9.1);
    if (pick + patchy * 0.6 > 0.95) {
      vec2 q = f / vec2(2.1, 4.3);
      float x0 = 0.045, x1 = 0.44, y0 = 0.024, R = 0.055, yt = (0.5 + 0.4 * pick) / 4.3;
      float d = q.x < x1 - R ? length(vec2(max(x0 - q.x, 0.0), q.y - y0))
        : q.y < y0 + R ? abs(length(q - vec2(x1 - R, y0 + R)) - R)
        : length(vec2(q.x - x1, max(q.y - yt, 0.0)));
      float l = 1.0 - smoothstep(0.012, 0.022, d);
      col *= 1.0 - 0.04 * step(0.6, h21(id + 4.2));
      col = mix(col, col * 0.82, l);
    }
  }
  if (uPane.x > 0.0) {
    if (paneSd(vP.zy) > 0.0) discard;
    vec3 rd = normalize(vRay);
    vec2 q = vP.zy + rd.zy * (uDepth / max(-rd.x, 0.25));
    col = uHole;
    if (paneSd(q) > 0.0) {
      vec2 out2 = normalize(max(abs(q) - uPane.xy + uPane.z, 0.0) * sign(q));
      col = out2.y < -0.6 ? uLeft : uRight * (out2.y > 0.6 ? 0.55 : 0.72);
    }
  }
  float crack = uTint > 0.5 ? 0.0 : max(uCrack, 1.0 - vTint.b);
  if (crack > 0.01 && side) {
    vec2 c = fuv * vec2(1.6, 1.15);
    float zig = c.x + 0.22 * sin(c.y * 8.0 + floor(c.x) * 3.1) + 0.07 * sin(c.y * 21.0 + floor(c.x));
    float ln = abs(fract(zig) - 0.5);
    float id = h21(vec2(floor(zig), floor(c.y)));
    float w = 0.018 + 0.02 * crack;
    if (id < crack && ln < w && fract(c.y) > 0.12) col *= 0.55;
  }
  if (uAO > 0.5) col *= mix(0.78, 1.0, smoothstep(uAOBase, uAOBase + 1.0, vW.y));
  if (uShade > 0.5) { float sh = getShadowMask(shadowCoord); col = mix(col * uShadow, col, sh); }
  fragColor = vec4(sRGB(uTint > 0.5 ? col * vTint : col * vTint.r), 1.0);
  #ifdef HAZE
    float haze = smoothstep(1.0, 24.0, distance(uCameraPos, vW) - uFocus) * (1.0 - smoothstep(12.0, 48.0, uFocus));
    fragColor.rgb = mix(mix(fragColor.rgb, vec3(1.0, 0.93, 0.78), haze * 0.45), vec3(1.0), uFlash);
  #endif
}`,dt=`#version 300 es
precision highp float;
${ve}
uniform mat4 uView, uProj;
invariant gl_Position; // \u5148\u5BEB\u6DF1\u5EA6\u3001\u518D\u7528 glassMat \u756B\u540C\u4E00\u500B\u5F62\u72C0\uFF1A\u4E0D\u52A0\u7684\u8A71\u7DE8\u8B6F\u5668\u5404\u81EA\u91CD\u6392\u7B97\u5F0F\uFF0C\u6DF1\u5EA6\u5DEE\u4E00\u9EDE\uFF0C\u73BB\u7483\u5C31\u7834\u6D1E
#ifdef TINT
out vec3 vTint;
#endif
void main() {
  #ifdef TINT
    vTint = pow(aColor, vec3(2.2));
    #ifdef INSTANCED
      vTint *= aInstColor;
    #endif
  #endif
  gl_Position = uProj * uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
}`,Wt=`#version 300 es
precision highp float;
${ve}
uniform mat4 uView, uProj;
out vec2 vUv;
void main() {
  vec3 position = uQMin + aPos.xyz * uQScale;
  #ifdef UV
    vUv = aUv; // \u5F62\u72C0\u81EA\u5DF1\u5E36\u7684\u8CBC\u5716\u5EA7\u6A19\uFF08\u9996\u9801\u7684\u68CB\u5B50\u3001\u7D19\u7C64\uFF09
  #else
    vUv = position.xy + 0.5; // \u5E73\u9762\u662F xy \u4E0A\u7684 -0.5..0.5\uFF08\u57CE\u5821\u6230\u7684\u9B54\u6CD5\u9663\uFF09
  #endif
  gl_Position = uProj * uView * modelOf() * vec4(position, 1.0);
}`,Ie=`#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
#ifdef MAP
uniform sampler2D uMap;
in vec2 vUv;
#endif
#ifdef ALPHATEST
uniform float uAlphaTest;
#endif
#ifdef TINT
in vec3 vTint;
#endif
out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  #ifdef TINT
    fragColor = vec4(sRGB(uColor * vTint), uOpacity);
  #elif defined(MAP)
    vec4 t = texture(uMap, vUv);
    #ifdef ALPHATEST
      if (t.a * uOpacity < uAlphaTest) discard;
      t.a = 1.0;
    #endif
    #ifdef OPAQUE
      t.a = 1.0;
    #endif
    #ifdef SLOT
      fragColor = vec4(sRGB(t.rgb * uColor), t.a * uOpacity); // SRGB8_ALPHA8 \u7684\u8CBC\u5716\uFF1A\u53D6\u51FA\u4F86\u5C31\u662F\u7DDA\u6027\u7684
    #else
    fragColor = vec4(t.rgb * sRGB(uColor), t.a * uOpacity);
    #endif
  #else
    fragColor = vec4(sRGB(uColor), uOpacity);
  #endif
}`,Yt=`#version 300 es
precision highp float;
${ve}
uniform mat4 uLightViewProj;
void main() { gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,Ht=`#version 300 es
precision mediump float;
void main() {}`,pr=`#version 300 es
precision highp float;
${ve}
uniform mat4 uLightViewProj;
out vec2 vUv;
void main() { vUv = aUv; gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,br=`#version 300 es
precision mediump float;
uniform sampler2D uMap; uniform float uAlphaTest, uOpacity;
in vec2 vUv;
void main() { if (texture(uMap, vUv).a * uOpacity < uAlphaTest) discard; }`,yr=`#version 300 es
precision highp float;
${ve}
uniform mat4 uView, uProj, uShadowMatrix;
uniform float uNormalBias;
out vec3 vNw; out vec3 vW; out vec3 vTint; out vec2 vUv; out vec4 vShadowCoord;
#ifdef SCENIC
out float vDepth;
#endif
void main() {
  vec3 position = uQMin + aPos.xyz * uQScale;
  mat4 m = modelOf();
  vec4 worldPosition = m * vec4(position, 1.0);
  vW = worldPosition.xyz;
  #ifdef FLAT
    vNw = vec3(0.0);
  #else
    vNw = normalize(mat3(m) * octDecode(aNor));
  #endif
  vTint = vec3(1.0);
  #ifdef INSTANCED
    vTint = aInstColor;
  #endif
  vTint *= pow(aColor, vec3(2.2));
  vUv = aUv;
  gl_Position = uProj * uView * worldPosition;
  #ifdef SCENIC
    vDepth = -(uView * worldPosition).z;
  #endif
  vShadowCoord = uShadowMatrix * (worldPosition + vec4(vNw * uNormalBias, 0.0));
}`,vr=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uColor; uniform float uOpacity;
uniform vec3 uSky, uGround, uSunDir; uniform float uHemi, uSun;
#ifdef MAP
uniform sampler2D uMap;
#endif
#ifdef SCENIC
uniform vec3 uSunColor, uFillDir, uFillColor, uFog; uniform vec2 uFogRange;
in float vDepth;
#endif
#ifdef CHECKER
uniform vec3 uChecker, uCell;
#endif
${hr}
in vec3 vNw; in vec3 vW; in vec3 vTint; in vec2 vUv; in vec4 vShadowCoord;
out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
vec3 linear(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045)))); }
void main() {
  #ifdef FLAT
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    vec4 shadowCoord = uShadowMatrix * vec4(vW + n * uNormalBias, 1.0);
  #else
    vec3 n = normalize(vNw);
    if (!gl_FrontFacing) n = -n;
    vec4 shadowCoord = vShadowCoord;
  #endif
  vec4 base = vec4(uColor * vTint, uOpacity);
  #ifdef MAP
    vec4 t = texture(uMap, vUv);
    #ifdef SLOT
      base *= t; // SRGB8_ALPHA8 \u7684\u8CBC\u5716\uFF1A\u53D6\u51FA\u4F86\u5C31\u662F\u7DDA\u6027\u7684
    #else
    base *= vec4(linear(t.rgb), t.a);
    #endif
  #endif
  #ifdef CHECKER
    vec2 cell = floor((vW.xz - uCell.yz) / uCell.x);
    if (mod(cell.x + cell.y, 2.0) > 0.5) base.rgb = uChecker;
  #endif
  // three.js\uFF08r155 \u4E4B\u5F8C\uFF09\uFF1A\u53CD\u5C04 = \u984F\u8272 / \u03C0 \xD7\uFF08\u534A\u7403\u5149 + \u592A\u967D \xD7 cos\u03B8 \xD7 \u9670\u5F71\uFF09
  #ifdef SCENIC
    vec3 irradiance = mix(uGround, uSky, 0.5 * n.y + 0.5) * uHemi + uSunColor * (max(dot(n, uSunDir), 0.0) * uSun * getShadowMask(shadowCoord)) + uFillColor * max(dot(n, uFillDir), 0.0);
  #else
  vec3 irradiance = mix(uGround, uSky, 0.5 * n.y + 0.5) * uHemi + vec3(max(dot(n, uSunDir), 0.0) * uSun * getShadowMask(shadowCoord));
  #endif
  fragColor = vec4(sRGB(base.rgb * irradiance * 0.3183098861837907), base.a);
  #ifdef SCENIC
    fragColor.rgb = mix(fragColor.rgb, uFog, smoothstep(uFogRange.x, uFogRange.y, vDepth)); // three.js \u7684\u9727\u5728\u8F49\u6210 sRGB \u4E4B\u5F8C\u624D\u6DF7
  #endif
}`,xr=`#version 300 es
precision highp float;
${ve}
uniform mat4 uView, uProj;
out float f;
void main() {
  vec4 p = uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
  vec3 n = normalize(mat3(uView * modelOf()) * octDecode(aNor));
  f = 1.0 - abs(dot(n, normalize(-p.xyz)));
  gl_Position = uProj * p;
}`,Mr=`#version 300 es
precision highp float;
in float f;
out vec4 fragColor;
void main() { fragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.62, 0.98, f) * 0.85); }`;var ht=e=>e.flatMap(t=>[t[0],t[1],t[2]]);function wr(e,t,r){let o=[e/2,t/2,r/2],a=[];for(let i=0;i<3;i++)for(let c of[1,-1]){let f=(i+1)%3,s=(i+2)%3,u=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([h,d])=>{let p=[0,0,0];return p[i]=c*o[i],p[f]=h*c*o[f],p[s]=d*o[s],p});a.push(u[0],u[1],u[2],u[0],u[2],u[3])}return ht(a)}function Sr(e,t,r,o){let a=[],i=(c,f,s)=>{let u=s/o*Math.PI*2;return[c*Math.sin(u),f,c*Math.cos(u)]};for(let c=0;c<o;c++){let f=i(e,r/2,c),s=i(t,-r/2,c),u=i(t,-r/2,c+1),h=i(e,r/2,c+1);e>0&&a.push(f,s,h,f,h,[0,r/2,0]),t>0&&a.push(s,u,h,u,s,[0,-r/2,0])}return ht(a)}var N=(1+Math.sqrt(5))/2,ce=1/N,Ar=(e,t)=>ht(t.map(r=>{let o=e[r],a=Math.hypot(o[0],o[1],o[2]);return[o[0]/a,o[1]/a,o[2]/a]}));var Er=()=>Ar([[-1,N,0],[1,N,0],[-1,-N,0],[1,-N,0],[0,-1,N],[0,1,N],[0,-1,-N],[0,1,-N],[N,0,-1],[N,0,1],[-N,0,-1],[-N,0,1]],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]),Tr=()=>Ar([[-1,-1,-1],[-1,-1,1],[-1,1,-1],[-1,1,1],[1,-1,-1],[1,-1,1],[1,1,-1],[1,1,1],[0,-ce,-N],[0,-ce,N],[0,ce,-N],[0,ce,N],[-ce,-N,0],[-ce,N,0],[ce,-N,0],[ce,N,0],[-N,0,-ce],[N,0,-ce],[-N,0,ce],[N,0,ce]],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9]);function Kr([e,t],[r,o],[a,i]){let c=e-r,f=t-o,s=a-e,u=i-t,h=Math.hypot(c,f),d=Math.hypot(s,u),p=c*u-f*s;if(Math.abs(p)<=Number.EPSILON)return c*s+f*u>0?[-f/h,c/h]:[c/h*Math.SQRT2,f/h*Math.SQRT2];let _=r-f/h,k=o+c/h,V=a-u/d,U=i+s/d,O=((V-_)*u-(U-k)*s)/p,P=_+c*O-e,w=k+f*O-t,F=P*P+w*w,I=F<=2?1:Math.sqrt(F/2);return[P/I,w/I]}function gr(e){let t=(a,i,c)=>(i[0]-a[0])*(c[1]-a[1])-(i[1]-a[1])*(c[0]-a[0]),r=e.map((a,i)=>i),o=[];for(;r.length>3;){let a=r.findIndex((c,f)=>{let[s,u,h]=[r.at(f-1),r[f],r[(f+1)%r.length]],[d,p,_]=[e[s],e[u],e[h]];return t(d,p,_)<0&&r.every(k=>k===s||k===u||k===h||!(t(d,p,e[k])<=0&&t(p,_,e[k])<=0&&t(_,d,e[k])<=0))}),i=Math.max(0,a);o.push([r.at(i-1),r[i],r[(i+1)%r.length]]),r.splice(i,1)}return o.push(r),o}function Rr(e,t,r,o){let i=e.reduce((h,d,p)=>{let _=e.at(p-1);return h+_[0]*d[1]-d[0]*_[1]},0)<0?e:[...e].reverse(),c=i.length,f=i.map((h,d)=>{let p=Kr(h,i[(d+c-1)%c],i[(d+1)%c]);return[h[0]+p[0]*o,h[1]+p[1]*o]}),s=[[i,-r],[f,0],[f,t],[i,t+r]].map(([h,d])=>h.map(([p,_])=>[p,d,-_])),u=[];for(let[h,d,p]of gr(i))u.push(s[0][h],s[0][d],s[0][p],s[3][p],s[3][d],s[3][h]);for(let h=0;h<3;h++)for(let d=0;d<c;d++){let p=(d+c-1)%c,_=s[h][d],k=s[h][p],V=s[h+1][d];u.push(_,k,V,k,s[h+1][p],V)}return ht(u)}function et(e){let t=e.length/3,r=[1/0,1/0,1/0],o=[-1/0,-1/0,-1/0];for(let i=0;i<e.length;i++)r[i%3]=Math.min(r[i%3],e[i]),o[i%3]=Math.max(o[i%3],e[i]);let a=Uint16Array.from({length:e.length},(i,c)=>Math.round((e[c]-r[c%3])/(o[c%3]-r[c%3]||1)*65535));return{v:t,i:t,min:r,max:o,big:!1,flat:!0,pos:0,nor:-1,idx:0,arrays:{pos:a,nor:null,idx:Uint16Array.from({length:t},(i,c)=>c)}}}var Zr=[1/0,1,.7],Jr=.5,Pr=e=>e!==void 0&&e<=4?1:0;function Cr({dpr:e,cap:t,width:r,height:o,level:a}){let i=Math.min(e||1,t);if(a<=0||r<1||o<1)return i;let c=Math.sqrt(2073600/(r*o))*Zr[Math.min(a,2)];return Math.max(Math.min(i,c),Math.min(i,Jr))}var qt={antialias:!0,alpha:!0,premultipliedAlpha:!0};function _r(e,t,r){let o=Cr({...e,cap:t,level:r});return[Math.max(1,Math.round(e.width*o)),Math.max(1,Math.round(e.height*o))]}var Zo=`let q=[],code,busy=0,seen=0;
const fail=e=>postMessage({type:"fail",error:String(e&&e.stack||e)});
const go=()=>{if(!code||busy||!seen||!q)return;const a=q;q=null;try{importScripts(code);for(const data of a)onmessage({data})}catch(e){fail(e)}};
onmessage=({data:d})=>{if(d.type==="code"){if(d.url.startsWith("blob:")){code=d.url;go();return}
fetch(d.url,{priority:"high"}).then(r=>{if(!r.ok)throw r.status;return r.blob()}).then(b=>{code=URL.createObjectURL(new Blob([b],{type:"text/javascript"}));go()}).catch(fail);return}
q.push(d);if(d.type!=="canvas")return;seen=1;if(!d.pixels)return go();
const c=d.canvas;[c.width,c.height]=d.pixels;const g=c.getContext("webgl2",${JSON.stringify(qt)});if(!g)return go();
g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);self.firstFrame=busy=1;postMessage({type:"cleared"});
const next=()=>{if(busy){busy=0;go()}};setTimeout(next,60);
requestAnimationFrame(()=>{const m=new MessageChannel;m.port1.onmessage=()=>{m.port1.close();next()};m.port2.postMessage(0)})}`;function kr(){let e=1,t=0,r=0,o=null,a=null,i=null,c=0,f=0,s=0,u=0,h=0,d=()=>{if(!o||!i)return;c++;let[p,_]=_r(i,e,t);a&&r&&a.setShadowSize(t>=1?Math.min(r,1024):r),o.width!==p&&(o.width=p),o.height!==_&&(o.height=_),a?.setSize(o.width,o.height)};return{start(p){t=Pr(p.deviceMemory),e=p.cap},attach(p,_){o=p,a=_,d()},shadow(p){r=p,d()},size(p){i={width:p.width,height:p.height,dpr:p.dpr},d()},get current(){return i},get version(){return c},watch(p){if(t>=2||!i)return;let _=h?p-h:0;if(h=p,!_)return;if(f<1200){f+=_;return}if(s+=_,u++,s<1500)return;let k=s/u;s=0,u=0,!(k<=45)&&(t++,f=0,d())}}}function Fr(e,t=new Float32Array(24)){for(let r=0;r<6;r++){let o=r>>1,a=r&1?-1:1,i=e[3]+a*e[o],c=e[7]+a*e[4+o],f=e[11]+a*e[8+o],s=e[15]+a*e[12+o],u=Math.hypot(i,c,f)||1;i/=u,c/=u,f/=u,s/=u,t.set([i,c,f,s],r*4)}return t}function Xt(e,t){if(!t.bounds)return!0;let r=t.model,[o,a,i]=t.bounds.c,c=r[0]*o+r[4]*a+r[8]*i+r[12],f=r[1]*o+r[5]*a+r[9]*i+r[13],s=r[2]*o+r[6]*a+r[10]*i+r[14],u=Math.sqrt(Math.max(r[0]*r[0]+r[1]*r[1]+r[2]*r[2],r[4]*r[4]+r[5]*r[5]+r[6]*r[6],r[8]*r[8]+r[9]*r[9]+r[10]*r[10])),h=t.bounds.r*u;for(let d=0;d<24;d+=4)if(e[d]*c+e[d+1]*f+e[d+2]*s+e[d+3]<-h)return!1;return!0}var j={aPos:0,aNor:1,aInst:2,aInstColor:6,aColor:7,aUv:8};function Lr(e,{lazy:t=!1,haze:r=!1}={}){let o=e.getExtension("KHR_parallel_shader_compile");function a(n,l,m){let S=v=>v.replace("#version 300 es",`#version 300 es
${m.map(y=>`#define ${y}`).join(`
`)}`),C=e.createProgram();for(let[v,y]of[[e.VERTEX_SHADER,n],[e.FRAGMENT_SHADER,l]]){let A=e.createShader(v);e.shaderSource(A,S(y)),e.compileShader(A),e.attachShader(C,A)}for(let[v,y]of Object.entries(j))e.bindAttribLocation(C,y,v);e.linkProgram(C);let L=new Map;return{program:C,ready:()=>!o||e.getProgramParameter(C,o.COMPLETION_STATUS_KHR),check(){if(!e.getProgramParameter(C,e.LINK_STATUS))throw new Error(`shader\uFF1A${e.getProgramInfoLog(C)}`)},u(v){return L.has(v)||L.set(v,e.getUniformLocation(C,v)),L.get(v)}}}let i=r?["HAZE"]:[],c=0,f={toon:()=>a(Ze,Je,i),toonInst:()=>a(Ze,Je,[...i,"INSTANCED"]),toonFlat:()=>a(Ze,Je,[...i,"FLAT"]),toonFlatInst:()=>a(Ze,Je,[...i,"FLAT","INSTANCED"]),basic:()=>a(dt,Ie,[]),basicInst:()=>a(dt,Ie,["INSTANCED"]),basicMap:()=>a(Wt,Ie,["MAP"]),depth:()=>a(Yt,Ht,[]),depthInst:()=>a(Yt,Ht,["INSTANCED"])},s={};for(let n of Object.keys(f))t?Object.defineProperty(s,n,{configurable:!0,enumerable:!1,get(){let l=f[n]();return Object.defineProperty(s,n,{value:l,enumerable:!0}),l}}):s[n]=f[n]();let u=new Map,h={lambert:[yr,vr],rim:[xr,Mr],basicUv:[Wt,Ie],basicTint:[dt,Ie],depthUv:[pr,br]};function d(n,l){let m=`${n}|${l.join(",")}`;return u.has(m)||u.set(m,a(...h[n],l)),u.get(m)}function p(n,l){let m=`custom|${l.join(",")}|${n.vs}|${n.fs}`;return u.has(m)||u.set(m,a(n.vs,n.fs,l)),u.get(m)}function _(n,l){let m=1;for(let[S,C]of Object.entries(l)){let L=n.u(S);typeof C=="number"?e.uniform1f(L,C):"length"in C?C.length===2?e.uniform2fv(L,C):C.length===3?e.uniform3fv(L,C):C.length===4?e.uniform4fv(L,C):e.uniformMatrix4fv(L,!1,C):(e.activeTexture(e.TEXTURE0+m),e.bindTexture(e.TEXTURE_2D,We(C)),e.uniform1i(L,m++))}}let k=()=>Object.values(s).every(n=>n.ready()),V={sky:[1,1,1],ground:[1,1,1],intensity:0},U=0,O=null,P=0,w=null,F=null,I=!0;function z(n){n!==P&&(w&&e.deleteTexture(w),F&&e.deleteFramebuffer(F),P=n,w=e.createTexture(),e.bindTexture(e.TEXTURE_2D,w),e.texStorage2D(e.TEXTURE_2D,1,e.DEPTH_COMPONENT24,n,n),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_FUNC,e.LEQUAL),F=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,F),e.framebufferTexture2D(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.TEXTURE_2D,w,0),e.drawBuffers([e.NONE]),e.bindFramebuffer(e.FRAMEBUFFER,null),I=!0)}let G=new Map,Z,$=0;function H(n){let l=n.arrays?n:n.pos,m=G.get(l);if(m&&m.version!==n.version&&n.arrays){let y=n.arrays,A=m.sent;e.bindVertexArray(null),y.idx!==A.idx&&(e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,m.idx),e.bufferData(e.ELEMENT_ARRAY_BUFFER,y.idx,e.DYNAMIC_DRAW)),m.uv&&y.uv&&y.uv!==A.uv&&(e.bindBuffer(e.ARRAY_BUFFER,m.uv),e.bufferData(e.ARRAY_BUFFER,y.uv,e.DYNAMIC_DRAW)),m.col&&y.col&&y.col!==A.col&&(e.bindBuffer(e.ARRAY_BUFFER,m.col),e.bufferData(e.ARRAY_BUFFER,y.col,e.DYNAMIC_DRAW)),m.sent={...y},e.bindBuffer(e.ARRAY_BUFFER,m.pos),e.bufferData(e.ARRAY_BUFFER,n.arrays.pos,e.DYNAMIC_DRAW),m.nor&&n.arrays.nor&&(e.bindBuffer(e.ARRAY_BUFFER,m.nor),e.bufferData(e.ARRAY_BUFFER,n.arrays.nor,e.DYNAMIC_DRAW)),m.version=n.version}if(m)return m;e.bindVertexArray(null);let S=(y,A)=>{let T=e.createBuffer();return e.bindBuffer(y,T),e.bufferData(y,A,e.STATIC_DRAW),T};if(n.arrays){let y={pos:S(e.ARRAY_BUFFER,n.arrays.pos),nor:n.arrays.nor&&!n.flat?S(e.ARRAY_BUFFER,n.arrays.nor):null,idx:S(e.ELEMENT_ARRAY_BUFFER,n.arrays.idx),col:n.arrays.col?S(e.ARRAY_BUFFER,n.arrays.col):null,uv:n.arrays.uv?S(e.ARRAY_BUFFER,n.arrays.uv):null,version:n.version,sent:{...n.arrays}};return G.set(l,y),y}let C=n.wide?new Int32Array(Z,$+n.idx,n.i):new Int16Array(Z,$+n.idx,n.i),L=n.big?new Uint32Array(n.i):new Uint16Array(n.i);for(let y=0,A=0;y<n.i;y++)L[y]=A+=C[y];let v={pos:S(e.ARRAY_BUFFER,new Uint16Array(Z,$+n.pos,n.v*3)),nor:n.flat?null:S(e.ARRAY_BUFFER,new Int8Array(Z,$+n.nor,n.v*2)),idx:S(e.ELEMENT_ARRAY_BUFFER,L),col:n.colored&&n.col!==void 0?S(e.ARRAY_BUFFER,new Uint8Array(Z,$+n.col,n.v*4)):null,uv:null};return G.set(l,v),v}function ne(n){let l=n.arrays?n:n.pos,m=G.get(l);if(m){for(let S of[m.pos,m.nor,m.idx,m.col,m.uv])S&&e.deleteBuffer(S);G.delete(l)}}let Y=new WeakMap;function ee(n){n.geo.arrays&&n.geo.version!==void 0&&H(n.geo);let l=Y.get(n);if(l&&l.geo!==n.geo){e.deleteVertexArray(l.vao);for(let m of[l.inst,l.color])m&&e.deleteBuffer(m);l=void 0,n.instances&&(n.dirty=!0)}if(l&&!n.dirty)return l.vao;if(!l){let m=H(n.geo),S=e.createVertexArray();e.bindVertexArray(S),e.bindBuffer(e.ARRAY_BUFFER,m.pos),e.enableVertexAttribArray(j.aPos),e.vertexAttribPointer(j.aPos,3,e.UNSIGNED_SHORT,!0,6,0),m.nor&&(e.bindBuffer(e.ARRAY_BUFFER,m.nor),e.enableVertexAttribArray(j.aNor),e.vertexAttribPointer(j.aNor,2,e.BYTE,!0,2,0)),m.col&&(e.bindBuffer(e.ARRAY_BUFFER,m.col),e.enableVertexAttribArray(j.aColor),e.vertexAttribPointer(j.aColor,3,e.UNSIGNED_BYTE,!0,4,0)),m.uv&&(e.bindBuffer(e.ARRAY_BUFFER,m.uv),e.enableVertexAttribArray(j.aUv),e.vertexAttribPointer(j.aUv,2,e.FLOAT,!1,8,0)),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,m.idx);let C=null,L=null;if(n.instances){C=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,C);for(let v=0;v<4;v++)e.enableVertexAttribArray(j.aInst+v),e.vertexAttribPointer(j.aInst+v,4,e.FLOAT,!1,64,v*16),e.vertexAttribDivisor(j.aInst+v,1);n.instances.colors&&(L=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,L),e.enableVertexAttribArray(j.aInstColor),e.vertexAttribPointer(j.aInstColor,3,e.FLOAT,!1,12,0),e.vertexAttribDivisor(j.aInstColor,1))}l={geo:n.geo,vao:S,inst:C,color:L},Y.set(n,l)}return n.instances&&(e.bindVertexArray(l.vao),e.bindBuffer(e.ARRAY_BUFFER,l.inst),e.bufferData(e.ARRAY_BUFFER,n.instances.matrices,e.DYNAMIC_DRAW),l.color&&n.instances.colors&&(e.bindBuffer(e.ARRAY_BUFFER,l.color),e.bufferData(e.ARRAY_BUFFER,n.instances.colors,e.DYNAMIC_DRAW)),n.cast&&!n.lazyShadow&&(I=!0)),n.dirty=!1,l.vao}let W=D(),ue=D(),rt=D(),le=D(),K=D(),X=D(),Re=new Float32Array(24),Oe=new Float32Array(24),ae=[0,0,0],ie={bias:0,normalBias:0,radius:1},Ue=[1,0,0],Be=[.64,.66,.82],xe=[0,1,0];function ot(n){ie=n;let l=Pe(D(),He(D(),n.position,n.target)),m=nt(D(),n.camera.left,n.camera.right,n.camera.top,n.camera.bottom,n.camera.near,n.camera.far);pe(le,m,l),Fr(le,Oe);let S=n.position[0]-n.target[0],C=n.position[1]-n.target[1],L=n.position[2]-n.target[2],v=Math.hypot(S,C,L)||1;xe=[S/v,C/v,L/v],pe(K,new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),le),z(n.size),I=!0}let Ve=new Map,De=n=>n.slot===!0,se=new Map,Ne=e.getExtension("EXT_texture_filter_anisotropic");function Ge(n,l,m=1){let S=se.get(n),C=!S;S||se.set(n,S=e.createTexture()),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,S),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.SRGB8_ALPHA8,e.RGBA,e.UNSIGNED_BYTE,l),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),C&&(e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),Ne&&m>1&&e.texParameterf(e.TEXTURE_2D,Ne.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(m,e.getParameter(Ne.MAX_TEXTURE_MAX_ANISOTROPY_EXT))))}function xt(n){let l=se.get(n);l&&(e.deleteTexture(l),se.delete(n))}function We(n){if(De(n))return se.get(n)??null;let l=Ve.get(n);return l||(l=e.createTexture(),e.bindTexture(e.TEXTURE_2D,l),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,n),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),Ve.set(n,l),l)}let Ye=n=>n.k==="basic"&&!!n.alphaTest&&!!n.map,Mt=1,b=1,M={last:0,shadow:0,seen:0,live:0};function x(n,l){e.uniform3f(n.u("uQMin"),l.min[0],l.min[1],l.min[2]),e.uniform3f(n.u("uQScale"),l.max[0]-l.min[0],l.max[1]-l.min[1],l.max[2]-l.min[2])}function R(n,l){e.bindVertexArray(ee(n)),e.uniformMatrix4fv(l.u("uModel"),!1,n.model),x(l,n.geo);let m=n.geo.big?e.UNSIGNED_INT:e.UNSIGNED_SHORT;n.instances?e.drawElementsInstanced(e.TRIANGLES,n.geo.i,m,0,n.instances.count):n.range?e.drawElements(e.TRIANGLES,n.range.count,m,n.range.start*(n.geo.big?4:2)):e.drawElements(e.TRIANGLES,n.geo.i,m,0),M.last++}function E(n){M.last=0,M.shadow=0;let l=n.filter(v=>v.visible!==!1&&(!v.instances||v.instances.count>0));Fr(pe(X,ue,W),Re);let m=l.filter(v=>Xt(Re,v));if(M.seen=m.length,M.live=l.length,l.forEach(ee),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),I&&F){e.bindFramebuffer(e.FRAMEBUFFER,F),e.viewport(0,0,P,P),e.clear(e.DEPTH_BUFFER_BIT),e.cullFace(e.FRONT);for(let v of[!1,!0]){let y=v?s.depthInst:s.depth;e.useProgram(y.program),e.uniformMatrix4fv(y.u("uLightViewProj"),!1,le);for(let A of l)A.cast&&!!A.instances===v&&!Ye(A.mat)&&Xt(Oe,A)&&(A.castBoth&&e.disable(e.CULL_FACE),R(A,y),A.castBoth&&e.enable(e.CULL_FACE))}for(let v of l){if(!v.cast||!Ye(v.mat)||!Xt(Oe,v))continue;let y=d("depthUv",v.instances?["INSTANCED"]:[]);e.useProgram(y.program),e.uniformMatrix4fv(y.u("uLightViewProj"),!1,le),e.uniform1f(y.u("uAlphaTest"),v.mat.alphaTest),e.uniform1f(y.u("uOpacity"),v.mat.opacity??1),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,We(v.mat.map)),e.uniform1i(y.u("uMap"),1),R(v,y)}e.bindFramebuffer(e.FRAMEBUFFER,null),I=!1,M.shadow=M.last}e.viewport(0,0,Mt,b),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.cullFace(e.BACK),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,w);for(let[v,y]of[[!1,!1],[!0,!1],[!1,!0],[!0,!0]]){let A=y?v?s.toonFlatInst:s.toonFlat:v?s.toonInst:s.toon;if(m.some(T=>T.mat.k==="toon"&&!!T.instances===v&&!!T.geo.flat===y)){e.useProgram(A.program),e.uniformMatrix4fv(A.u("uView"),!1,W),e.uniformMatrix4fv(A.u("uProj"),!1,ue),e.uniformMatrix4fv(A.u("uShadowMatrix"),!1,K),e.uniform3f(A.u("uCameraPos"),...ae),e.uniform1f(A.u("uNormalBias"),ie.normalBias),e.uniform3f(A.u("uSideRight"),...Ue),e.uniform3f(A.u("uShadow"),...Be),e.uniform1i(A.u("uShadowMap"),0),e.uniform2f(A.u("uShadowMapSize"),P,P),e.uniform1f(A.u("uShadowBias"),ie.bias),e.uniform1f(A.u("uShadowRadius"),ie.radius),r&&e.uniform1f(A.u("uFocus"),c),v&&e.vertexAttrib3f(j.aInstColor,1,1,1),e.vertexAttrib3f(j.aColor,1,1,1);for(let T of m){if(T.mat.k!=="toon"||!!T.instances!==v||!!T.geo.flat!==y)continue;let Q=T.mat;e.uniform3f(A.u("uTop"),...Q.top),e.uniform3f(A.u("uLeft"),...Q.left),e.uniform3f(A.u("uRight"),...Q.right),e.uniform1f(A.u("uBrick"),Q.brick),e.uniform1f(A.u("uAO"),Q.ao),e.uniform1f(A.u("uAOBase"),Q.aoBase),e.uniform1f(A.u("uCrack"),Q.crack),e.uniform1f(A.u("uShade"),Q.shade),e.uniform1f(A.u("uTint"),Q.tint),e.uniform3f(A.u("uPane"),...Q.pane),e.uniform3f(A.u("uHole"),...Q.hole),e.uniform1f(A.u("uDepth"),Q.depth),e.uniform4f(A.u("uChecker"),...Q.checker??[0,0,0,0]),e.uniform1f(A.u("uReceive"),T.receive?1:0),r&&e.uniform1f(A.u("uFlash"),Q.flash??0),Q.double&&e.disable(e.CULL_FACE),R(T,A),Q.double&&e.enable(e.CULL_FACE)}}}let S=v=>{let y=v.mat,A=[...v.instances?["INSTANCED"]:[]],T;y.k==="custom"?T=p(y,A):y.k==="rim"?T=d("rim",A):y.k==="lambert"?T=d("lambert",[...A,...v.geo.flat?["FLAT"]:[],...y.map?["MAP"]:[],...y.map&&De(y.map)?["SLOT"]:[],...O?["SCENIC"]:[],...y.checker?["CHECKER"]:[]]):y.tint?T=d("basicTint",[...A,"TINT"]):y.map&&v.geo.arrays?.uv?T=d("basicUv",[...A,"MAP","UV",...De(y.map)?["SLOT"]:[],...y.alphaTest?["ALPHATEST"]:[],...y.opaque?["OPAQUE"]:[]]):T=y.map?s.basicMap:v.instances?s.basicInst:s.basic,e.useProgram(T.program),e.uniformMatrix4fv(T.u("uView"),!1,W),e.uniformMatrix4fv(T.u("uProj"),!1,ue),y.k==="custom"?(_(T,y.uniforms),y.shadow&&(e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,w),e.uniform1i(T.u("uShadowMap"),0),e.uniformMatrix4fv(T.u("uShadowMatrix"),!1,K),e.uniform1f(T.u("uNormalBias"),ie.normalBias),e.uniform2f(T.u("uShadowMapSize"),P,P),e.uniform1f(T.u("uShadowBias"),ie.bias),e.uniform1f(T.u("uShadowRadius"),ie.radius),e.uniform1f(T.u("uReceive"),v.receive?1:0))):y.k!=="rim"&&(e.uniform3f(T.u("uColor"),...y.color),e.uniform1f(T.u("uOpacity"),y.opacity??1),y.map&&(e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,We(y.map)),e.uniform1i(T.u("uMap"),1)),y.k==="basic"&&y.alphaTest&&e.uniform1f(T.u("uAlphaTest"),y.alphaTest)),y.k==="lambert"&&(e.uniform3f(T.u("uSky"),...V.sky),e.uniform3f(T.u("uGround"),...V.ground),e.uniform1f(T.u("uHemi"),V.intensity),e.uniform3f(T.u("uSunDir"),...xe),e.uniform1f(T.u("uSun"),U),e.uniformMatrix4fv(T.u("uShadowMatrix"),!1,K),e.uniform1f(T.u("uNormalBias"),ie.normalBias),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,w),e.uniform1i(T.u("uShadowMap"),0),e.uniform2f(T.u("uShadowMapSize"),P,P),e.uniform1f(T.u("uShadowBias"),ie.bias),e.uniform1f(T.u("uShadowRadius"),ie.radius),e.uniform1f(T.u("uReceive"),v.receive?1:0),v.instances&&e.vertexAttrib3f(j.aInstColor,1,1,1),y.checker&&(e.uniform3f(T.u("uChecker"),...y.checker.color),e.uniform3f(T.u("uCell"),...y.checker.cell)),O&&(e.vertexAttrib3f(j.aColor,1,1,1),e.uniform3f(T.u("uSunColor"),...O.sun),e.uniform3f(T.u("uFillDir"),...O.fill.dir),e.uniform3f(T.u("uFillColor"),...O.fill.color),e.uniform3f(T.u("uFog"),...O.fog.color),e.uniform2f(T.u("uFogRange"),O.fog.near,O.fog.far))),(y.k==="custom"||y.k==="basic"&&y.tint)&&(e.vertexAttrib3f(j.aColor,1,1,1),e.vertexAttrib3f(j.aInstColor,1,1,1)),y.k!=="rim"&&y.double?e.disable(e.CULL_FACE):e.enable(e.CULL_FACE),R(v,T)},C=v=>v.k!=="toon"&&!!v.transparent&&(v.k==="rim"||v.k==="custom"||(v.opacity??1)>.001);for(let v of m)v.mat.k!=="toon"&&!v.mat.transparent&&S(v);let L=m.filter(v=>C(v.mat));if(L.length){let v=y=>(y.model[12]-ae[0])**2+(y.model[13]-ae[1])**2+(y.model[14]-ae[2])**2;L.sort((y,A)=>(y.order??0)-(A.order??0)||v(A)-v(y)),e.enable(e.BLEND),e.depthMask(!1);for(let y of L){"blend"in y.mat&&y.mat.blend==="add"?e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE):e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);let A=y.mat.k==="basic"&&y.mat.noDepth,T=y.mat.k==="basic"&&y.mat.depthOnly;A&&e.disable(e.DEPTH_TEST),T&&(e.colorMask(!1,!1,!1,!1),e.depthMask(!0),e.depthFunc(e.LEQUAL)),S(y),T&&(e.colorMask(!0,!0,!0,!0),e.depthMask(!1)),A&&e.enable(e.DEPTH_TEST)}e.depthMask(!0),e.depthFunc(e.LESS),e.disable(e.BLEND)}e.enable(e.CULL_FACE),e.bindVertexArray(null)}return{gl:e,programs:s,shadersReady:k,checkShaders:()=>Object.values(s).forEach(n=>n.check()),drawCalls:M,setBody(n,l){Z=n,$=l},setLight:ot,setLook(n){Ue=n.sideRight,Be=n.shadowColor},setFocus(n){c=n},setLights(n){V={sky:n.sky,ground:n.ground,intensity:n.hemi},U=n.sun},setScenic(n){O=n},moveLight(n){ot({...n,size:P})},warmCustom(n,l=!1){p(n,l?["INSTANCED"]:[])},warm(n){for(let l of n)d(l.kind,l.defines)},setCamera(n,l){rt.set(n),Pe(W,n),ue.set(l),ae=[n[12],n[13],n[14]]},setSize(n,l){Mt=n,b=l},setTexture:Ge,freeTexture:xt,freeGeo:ne,setShadowSize:z,invalidateShadow(){I=!0},render:E,dispose(){Object.values(s).forEach(n=>e.deleteProgram(n.program)),e.getExtension("WEBGL_lose_context")?.loseContext()}}}function Ir(e){let t=self,r={},o=null,a=!1,i=!1,c=!1,f=!1,s={ctx:t,marks:r,slow:1,mark:w=>{r[w]=performance.timeOrigin+performance.now()},spin(w){if(s.slow<=1)return;let F=performance.now()+(performance.now()-w)*(s.slow-1);for(;performance.now()<F;);},async body(w){return(await fetch(w.url,{priority:"high"})).body},complete(w){c||(c=!0,s.mark("complete"),t.postMessage({type:"complete",marks:r,...w}))},fail(w){f||(f=!0,t.postMessage({type:"fail",error:String(w?.stack??w)}))}};function u(w){let F=performance.now();s.mark("canvas");let I=w.canvas,z=I.getContext("webgl2",qt);if(!z)return s.fail("\u62FF\u4E0D\u5230 WebGL2");if(I.addEventListener("webglcontextlost",G=>{G.preventDefault(),a=!0,t.postMessage({type:"fail",error:"webglcontextlost"})}),e.size(I,w),t.firstFrame)return h(z,I,w);z.clearColor(0,0,0,0),z.clear(z.COLOR_BUFFER_BIT),s.spin(F),requestAnimationFrame(()=>{let G=new MessageChannel;G.port1.onmessage=()=>{G.port1.close(),h(z,I,w)},G.port2.postMessage(null)})}function h(w,F,I){if(a)return;let z=performance.now();try{o=Lr(w,{haze:e.haze}),e.canvas(o,F,I)}catch(G){return a=!0,s.fail(G)}s.spin(z),requestAnimationFrame(P)}let d=0,p=0,_=0,k=0,V=0,U=0;function O(w){if(U&&(p=Math.max(p,w-U)),U=w,_++,k+=o?.drawCalls.last??0,V+=o?.drawCalls.shadow??0,w-d<1e3)return;let F=o?.drawCalls;t.postMessage({type:"stats",maxGap:Math.round(p),frames:_,draws:F?.last??0,drawsAvg:Math.round(k/_),shadowAvg:Math.round(V/_),seen:F?.seen??0,live:F?.live??0}),d=w,p=0,_=0,k=0,V=0}function P(w){if(a||!o)return;requestAnimationFrame(P),O(w);let F=performance.now(),I;try{I=e.frame(w,o)}catch(z){return a=!0,s.fail(z)}s.spin(F),I!==!1&&!i&&(i=!0,s.mark("drawn"),t.postMessage({type:"drawn",marks:r,drawCalls:o.drawCalls.last}))}return t.onmessage=({data:w})=>{w.type==="init"?(s.mark("start"),s.slow=w.slow||1,Promise.resolve(e.init(w)).catch(F=>s.fail(F))):w.type==="canvas"?u(w):w.type==="dispose"?(a=!0,e.dispose?.(),o?.dispose(),t.close()):e.message?.(w)},s}var de=e=>[1,3,5].map(t=>{let r=parseInt(e.slice(t,t+2),16)/255;return r<=.04045?r/12.92:((r+.055)/1.055)**2.4}),oo=[1,1,1],jt=new Map;function no(e){return e.k==="box"?{key:"box",size:e.size,make:()=>wr(1,1,1)}:e.k==="ico"?{key:"ico",size:[e.r,e.r,e.r],make:Er}:e.k==="cylinder"?{key:`cylinder${Math.round(e.top/e.bottom*1e4)/1e4}|${e.seg}`,size:[e.bottom,e.h,e.bottom],make:()=>Sr(e.top/e.bottom,1,1,e.seg)}:null}function ao(e,t,r){let o=jt.get(e);o||(o={free:[],room:0,draw:{geo:et(t()),mat:{k:"lambert",color:oo},model:D(),cast:r,receive:!0,instances:{count:0,matrices:new Float32Array(0),colors:new Float32Array(0)}}},jt.set(e,o));let a=o.draw.instances,i=o.free.pop()??a.count++;if(i>=o.room){o.room=Math.max(32,o.room*2);let{matrices:c,colors:f}=a;(a.matrices=new Float32Array(o.room*16)).set(c),(a.colors=new Float32Array(o.room*3)).set(f)}return{batch:o,slot:i}}var tt=[-16,-.6,-13],pt=[32,3.4,26],bt=new Map;function io(e,t){let r=bt.get(e);if(!r){let a={v:0,i:0,min:tt,max:[tt[0]+pt[0],tt[1]+pt[1],tt[2]+pt[2]],big:!1,flat:!0,pos:0,nor:-1,idx:0,version:0,arrays:{pos:new Uint16Array(0),nor:null,idx:Uint16Array.from({length:65535},(i,c)=>c)}};r={pos:new Uint16Array(0),used:0,draw:{geo:a,mat:{k:"lambert",color:de(e)},model:D(),cast:!0,receive:!0}},bt.set(e,r)}let o=r.used;if(r.used+=t,r.used*3>r.pos.length){let a=new Uint16Array(Math.max(r.used*3,r.pos.length*2));a.set(r.pos),r.pos=a}return r.draw.geo.v=r.draw.geo.i=r.used,{batch:r,start:o}}var so=Tr().map(Math.fround);function co(e){if(e.k==="slab")return Rr(e.points,e.height,kt.thickness,kt.size);if(e.k!=="bumpy")throw new Error("\u4E0D\u662F\u77F3\u982D");let t=[...so];for(let r=0;r<t.length;r+=3){let o=or(t[r],t[r+1],t[r+2],e.salt);for(let a=0;a<3;a++)t[r+a]*=o*e.size[a]}return t}var Ae=class{constructor(t,r=!0){this.last=new Float32Array(16).fill(NaN);this.world=D();this.items=t.map(o=>{let a=no(o.shape);if(a){let s=ao(r?a.key:`${a.key}|no-shadow`,a.make,r),u=a.size.map((h,d)=>h*o.s[d]);return s.batch.draw.instances.colors.set(de(o.color),s.slot*3),{...s,local:it(D(),o.p,at(o.r),u)}}let i=co(o.shape),c=it(D(),o.p,at(o.r),o.s),f=new Float32Array(i.length);for(let s=0;s<i.length;s+=3)for(let u=0;u<3;u++)f[s+u]=c[u]*i[s]+c[4+u]*i[s+1]+c[8+u]*i[s+2]+c[12+u];return{...io(o.color,i.length/3),at:f}})}place(t,r,o){let a=it(this.world,t,r,typeof o=="number"?[o,o,o]:o);if(!a.every((i,c)=>i===this.last[c])){this.last.set(a);for(let i of this.items){if("slot"in i){let h=i.slot*16;pe(i.batch.draw.instances.matrices.subarray(h,h+16),a,i.local),i.batch.draw.dirty=!0;continue}let{batch:c,at:f,start:s}=i,{pos:u}=c;for(let h=0;h<f.length;h+=3)for(let d=0;d<3;d++)u[s*3+h+d]=Math.round((a[d]*f[h]+a[4+d]*f[h+1]+a[8+d]*f[h+2]+a[12+d]-tt[d])/pt[d]*65535);c.draw.geo.version++,Qt=!0}}}remove(){this.place([0,0,0],[0,0,0,1],0);for(let t of this.items)"slot"in t&&t.batch.free.push(t.slot);this.items=[]}},Qt=!1;function zr(){for(let e of bt.values())e.used=0}function Or(){let e=Qt,t=[...jt.values()].map(r=>r.draw);for(let r of bt.values())r.used&&(r.draw.geo.arrays.pos=r.pos.subarray(0,r.used*3),t.push(r.draw));return Qt=!1,{list:t,shadow:e}}var uo=[0,0,0,1],fo=(e,t)=>e.map(r=>r*t),Dr={geo:{...et([-100,0,-99.5,-100,0,100.5,100,0,100.5,-100,0,-99.5,100,0,100.5,100,0,-99.5]),flat:!1},mat:{k:"lambert",color:de(te.ground.dark),checker:{color:de(te.ground.light),cell:[1,0,.5]}},model:D(),cast:!1,receive:!0};Dr.geo.arrays.nor=new Int8Array(Array.from({length:6},()=>[0,127]).flat());var Jt={k:"custom",vs:`#version 300 es
precision highp float;
${ve}
out float vY;
void main() { vec2 p = (uQMin + aPos.xyz * uQScale).xy; vY = p.y * 0.5 + 0.5; gl_Position = vec4(p, 0.9999999, 1.0); }`,fs:`#version 300 es
precision highp float;
uniform vec3 uA, uB, uC, uD; uniform float uShift;
in float vY; out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  float t = clamp((vY + uShift) * 4.0 - 0.5, 0.0, 3.0);
  fragColor = vec4(sRGB(mix(mix(mix(uA, uB, min(t, 1.0)), uC, clamp(t - 1.0, 0.0, 1.0)), uD, clamp(t - 2.0, 0.0, 1.0))), 1.0);
}`,uniforms:{...Object.fromEntries(te.sky.map((e,t)=>[`u${"ABCD"[t]}`,de(e)])),uShift:0}},lo={geo:et([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),mat:Jt,model:D(),cast:!1,receive:!1},mo=[1,3,5].map(e=>parseInt(te.sky[0].slice(e,e+2),16)/255),ze=new Map,vt=new Map,yt=[],$t=[],Ur=(e,t)=>{let r=new Ae(e);return r.place(t?.toArray()??[0,0,0],uo,1),r},ho={clear(){for(let e of[...ze.values(),...yt,...$t])e.remove();ze.clear(),yt.length=0,$t=[],zr()},plant:(e,t)=>{ze.set(e,new Ae(t))},unplant(e){ze.get(e)?.remove(),ze.delete(e)},fixed:(e,t)=>{$t.push(Ur(e,t))},rail:e=>{yt.push(Ur(e))},trimRails:e=>yt.splice(e).forEach(t=>t.remove()),chip:e=>{vt.set(e,new Ae([{shape:{k:"box",size:[e.size,e.size,e.size]},color:e.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}]))},unchip(e){vt.get(e)?.remove(),vt.delete(e)}},Kt=(e,t)=>e.place(t.position.toArray(),t.quaternion,t.visible?t.scale:0),oe,Nr,Gr,he=kr(),gt=null,Zt={top:0,right:0,bottom:0,left:0},Br="",Wr=!1;function po(){if(Wr&&!gt)return;let{width:e,height:t}=he.current,r={width:e,height:t,play:gt??{left:0,top:0,width:e},insets:Zt};Br!==(Br=JSON.stringify(r))&&oe.resize(r)}var Vr="";function bo(e,t){if(!oe||!he.current)return!1;he.watch(e),po();let r=oe.frame(e);for(let[d,p]of ze)Kt(p,d);Nr.forEach((d,p)=>Kt(d,oe.train[p])),Gr.forEach((d,p)=>Kt(d,oe.puffs[p]));for(let[d,p]of vt)p.place(d.position.toArray(),Me([1,0,0],d.turn),1);let{center:o,reach:a}=oe.sun,i=`${o.toArray()}|${a}`;if(i!==Vr){Vr=i;let d=a*Gt.tall;t.moveLight({position:o.clone().add(Gt.offset).toArray(),target:o.toArray(),camera:{left:-a,right:a,top:d,bottom:-d,near:.5,far:500},bias:0,normalBias:te.sun.normalBias,radius:1})}let{fill:c}=oe,{near:f,far:s}=r?{near:mt(r).fogNear,far:mt(r).fogFar}:{near:1e3,far:2e3};if(t.setScenic({sun:de(te.sun.color),fill:{dir:c.position.clone().sub(c.target).normalize().toArray(),color:fo(de(te.fill),c.intensity)},fog:{color:mo,near:f,far:s}}),r){let{width:d,height:p,x:_,y:k}=oe.window,{near:V,far:U}=mt(r),O=he.current,P=ye(r),w=He(D(),P.toArray(),r.look.toArray()),F=er(D(),{fov:r.fov,aspect:d/p,near:V,far:U,view:{fullWidth:d,fullHeight:p,offsetX:_,offsetY:k,width:O.width,height:O.height}});t.setCamera(w,F);let I=Math.hypot(w[8],w[10]),z=pe(D(),F,Pe(D(),w)),G=tr(z,[P.x-w[8]/I*1e4,P.y,P.z-w[10]/I*1e4]);Jt.uniforms.uShift=.375-(G[1]+1)/2}else{let{left:d,right:p,top:_,bottom:k}=oe.ortho;t.setCamera(He(D(),ge.eye.toArray(),ge.look.toArray()),nt(D(),d,p,_,k,ge.near,ge.far))}let{list:u,shadow:h}=Or();h&&t.invalidateShadow(),t.render([...u,Dr,...r?[lo]:[]]),Yr.complete({drawCalls:t.drawCalls.last})}var Yr=Ir({init(e){he.start(e),oe=dr(ho,{reducedMotion:e.reducedMotion,now:()=>performance.now()}),Nr=ar().map(t=>new Ae(t)),Gr=oe.puffs.map(()=>new Ae([{shape:{k:"ico",r:It.r},color:It.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}],!1)),oe.sync(e.game,{stepMs:1,fresh:!0,scene:"ready"}),Yr.mark("built")},size(e,t){let r=t;r.insets&&(Zt=r.insets),Wr=!!r.hidden,he.size(r),he.attach(e,null)},canvas(e,t){e.setLights({sky:de(te.hemi.sky),ground:de(te.hemi.ground),hemi:te.hemi.intensity,sun:te.sun.intensity}),e.setShadowSize(te.sun.shadow),he.shadow(te.sun.shadow),he.attach(t,e),e.warm([["FLAT","SCENIC"],["INSTANCED","FLAT","SCENIC"],["SCENIC","CHECKER"]].map(r=>({kind:"lambert",defines:r}))),e.warmCustom(Jt)},frame:bo,message(e){if(e.type==="resize"){let t=e;t.insets&&(Zt=t.insets),he.size(t)}else if(e.type==="play"){let{left:t,top:r,width:o}=e;gt={left:t,top:r,width:o}}else if(e.type==="sync"){let{game:t,...r}=e;oe.sync(t,r)}}});})();
