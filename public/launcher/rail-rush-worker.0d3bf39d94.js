"use strict";(()=>{var U=(e=new Float32Array(16))=>(e.fill(0),e[0]=e[5]=e[10]=e[15]=1,e);function he(e,t,r){let n=new Float32Array(16);for(let a=0;a<4;a++)for(let s=0;s<4;s++)n[a*4+s]=t[s]*r[a*4]+t[4+s]*r[a*4+1]+t[8+s]*r[a*4+2]+t[12+s]*r[a*4+3];return e.set(n),e}function Ie(e,t){let[r,n,a,s,u,f,i,m,b,p,v,R,A,O,F,I]=Array.from(t),E=r*f-n*u,T=r*i-a*u,k=r*m-s*u,C=n*i-a*f,_=n*m-s*f,B=a*m-s*i,Q=b*O-p*A,q=b*F-v*A,X=b*I-R*A,ae=p*F-v*O,$=p*I-R*O,G=v*I-R*F,z=1/(E*G-T*$+k*ae+C*X-_*q+B*Q);return e[0]=(f*G-i*$+m*ae)*z,e[1]=(a*$-n*G-s*ae)*z,e[2]=(O*B-F*_+I*C)*z,e[3]=(v*_-p*B-R*C)*z,e[4]=(i*X-u*G-m*q)*z,e[5]=(r*G-a*X+s*q)*z,e[6]=(F*k-A*B-I*T)*z,e[7]=(b*B-v*k+R*T)*z,e[8]=(u*$-f*X+m*Q)*z,e[9]=(n*X-r*$-s*Q)*z,e[10]=(A*_-O*k+I*E)*z,e[11]=(p*k-b*_-R*E)*z,e[12]=(f*q-u*ae-i*Q)*z,e[13]=(r*ae-n*q+a*Q)*z,e[14]=(O*T-A*C-F*E)*z,e[15]=(b*C-p*T+v*E)*z,e}function qe(e,t,r,n=[0,1,0]){let a=t[0]-r[0],s=t[1]-r[1],u=t[2]-r[2],f=Math.hypot(a,s,u)||1;a/=f,s/=f,u/=f;let i=n[1]*u-n[2]*s,m=n[2]*a-n[0]*u,b=n[0]*s-n[1]*a;f=Math.hypot(i,m,b),f<1e-8&&(u+=1e-4,i=n[1]*u-n[2]*s,m=n[2]*a-n[0]*u,b=n[0]*s-n[1]*a,f=Math.hypot(i,m,b)),i/=f,m/=f,b/=f;let p=s*b-u*m,v=u*i-a*b,R=a*m-s*i;return e.set([i,m,b,0,p,v,R,0,a,s,u,0,t[0],t[1],t[2],1]),e}function co(e,t,r,n,a,s,u){let f=2*s/(r-t),i=2*s/(n-a),m=(r+t)/(r-t),b=(n+a)/(n-a),p=-(u+s)/(u-s),v=-2*u*s/(u-s);return e.set([f,0,0,0,0,i,0,0,m,b,p,-1,0,0,v,0]),e}function br(e,{fov:t,aspect:r,near:n,far:a,view:s}){let u=n*Math.tan(Math.PI/180*.5*t),f=2*u,i=r*f,m=-.5*i;return s&&(m+=s.offsetX*i/s.fullWidth,u-=s.offsetY*f/s.fullHeight,i*=s.width/s.fullWidth,f*=s.height/s.fullHeight),co(e,m,m+i,u,u-f,n,a)}function ft(e,t,r,n,a,s,u){let f=1/(r-t),i=1/(n-a),m=1/(u-s);return e.set([2*f,0,0,0,0,2*i,0,0,0,0,-2*m,0,-(r+t)*f,-(n+a)*i,-(u+s)*m,1]),e}function yr(e,[t,r,n],a=1){let s=a?1/(e[3]*t+e[7]*r+e[11]*n+e[15]):1;return[(e[0]*t+e[4]*r+e[8]*n+e[12]*a)*s,(e[1]*t+e[5]*r+e[9]*n+e[13]*a)*s,(e[2]*t+e[6]*r+e[10]*n+e[14]*a)*s]}function lt([e,t,r]){let n=Math.cos(e/2),a=Math.cos(t/2),s=Math.cos(r/2),u=Math.sin(e/2),f=Math.sin(t/2),i=Math.sin(r/2);return[u*a*s+n*f*i,n*f*s-u*a*i,n*a*i+u*f*s,n*a*s-u*f*i]}function mt(e,t,r,n){let[a,s,u,f]=r,i=a+a,m=s+s,b=u+u,p=a*i,v=a*m,R=a*b,A=s*m,O=s*b,F=u*b,I=f*i,E=f*m,T=f*b;return e.set([(1-(A+F))*n[0],(v+T)*n[0],(R-E)*n[0],0,(v-T)*n[1],(1-(p+F))*n[1],(O+I)*n[1],0,(R+E)*n[2],(O-I)*n[2],(1-(p+A))*n[2],0,t[0],t[1],t[2],1]),e}function ie([e,t,r],n){let a=Math.sin(n/2);return[e*a,t*a,r*a,Math.cos(n/2)]}function dt(e,t){let[r,n,a,s]=e,[u,f,i,m]=t;return[r*m+s*u+n*i-a*f,n*m+s*f+a*u-r*i,a*m+s*i+r*f-n*u,s*m-r*u-n*f-a*i]}function vr([e,t,r],[n,a,s,u]){let f=2*(a*r-s*t),i=2*(s*e-n*r),m=2*(n*t-a*e);return[e+u*f+a*m-s*i,t+u*i+s*f-n*m,r+u*m+n*i-a*f]}var Oe=e=>`${e.x},${e.y}`,uo=(e,t)=>e.x===t.x&&e.y===t.y;var Ft=[{x:1,y:3},{x:2,y:3}],It=e=>[{x:e.x,y:e.y-1},{x:e.x+1,y:e.y-1}];var Ot=(e,t)=>e.obstacles.find(r=>uo(r.cell,t));var j=class e{constructor(t=0,r=0,n=0){this.x=t;this.y=r;this.z=n}set(t,r,n){return this.x=t,this.y=r,this.z=n,this}setY(t){return this.y=t,this}clone(){return new e(this.x,this.y,this.z)}copy(t){return this.set(t.x,t.y,t.z)}add(t){return this.set(this.x+t.x,this.y+t.y,this.z+t.z)}sub(t){return this.set(this.x-t.x,this.y-t.y,this.z-t.z)}addScaledVector(t,r){return this.set(this.x+t.x*r,this.y+t.y*r,this.z+t.z*r)}multiplyScalar(t){return this.set(this.x*t,this.y*t,this.z*t)}lerp(t,r){return this.set(this.x+(t.x-this.x)*r,this.y+(t.y-this.y)*r,this.z+(t.z-this.z)*r)}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.lengthSq())}normalize(){return this.multiplyScalar(1/(this.length()||1))}distanceTo(t){return Math.sqrt((this.x-t.x)**2+(this.y-t.y)**2+(this.z-t.z)**2)}applyQuaternion(t){return this.set(...vr([this.x,this.y,this.z],t))}toArray(){return[this.x,this.y,this.z]}},P=(e,t,r)=>new j(e,t,r);var Gt={thickness:.07,size:.05};function xr(e,t,r,n){let[a,s,u]=[e,t,r].map(f=>Math.round(f*100));return .9+Math.abs(Math.sin(a*12.9+s*78.2+u*37.7+n)*43758.5)%1*.2}var Ce=({x:e,y:t})=>new j(e-17/2,0,t-8/2),ht=7,W=()=>(ht=ht*16807%2147483647)/2147483647,Xe=(e,t,r,n,a,s)=>{let u={shape:t,color:r,p:[n,a,s],r:[0,0,0],s:[1,1,1]};return e.push(u),u},V=(e,t,r,n,a,s,u,f)=>Xe(e,{k:"box",size:[t,r,n]},a,s,u,f),te=(e,t,r,n,a,s,u,f,i=12)=>Xe(e,{k:"cylinder",top:t,bottom:r,h:n,seg:i},a,s,u,f),we=e=>(e.r[1]=W()*6,e),zt=(e,t,r=0,n=0)=>{we(te(e,.09*t,.11*t,.4*t,"#9b6f4c",r,.2*t,n,6)),we(te(e,0,.46*t,.65*t,"#3f9a6c",r,.65*t,n,6)),we(te(e,0,.33*t,.55*t,"#4fb07c",r,1.02*t,n,6))},Ut=(e,t,r,n,a,s)=>Xe(e,{k:"ico",r:t},r,n,a,s),fo=(e,t)=>{let r=Ce(t).add(P(W()*.2-.1,0,W()*.2-.1)),n=W(),a=.7+W()*.35;return n<.34?zt(e,a):n<.62?(te(e,.1*a,.13*a,.5*a,"#9b6f4c",0,.25*a,0,6),we(Ut(e,.42*a,"#62b56c",0,.78*a,0)),we(Ut(e,.26*a,"#7cc67a",.16*a,1.05*a,.05))):n<.8?(te(e,.08*a,.1*a,.36*a,"#9b6f4c",0,.18*a,0,6),we(Ut(e,.32*a,"#4aa874",0,.86*a,0)).s[1]=1.8):(zt(e,.72,-.18,-.12),zt(e,.54,.22,.16)),r},Bt=(e,t,r,n)=>{let a=W()*6.28;return Array.from({length:r},(s,u)=>{let f=a+(u+W()*.6)/r*6.28,i=n*(.82+W()*.3);return[e+Math.cos(f)*i,-(t+Math.sin(f)*i)]})},Dt=(e,t,r,n,a)=>Xe(e,{k:"slab",points:t,height:n},a,0,r,0),lo=(e,t)=>{let r=.82+W()*.36,n=W()<.4;if(W()<(t?.2:.5)){let f=W()*6.28,i=.05+W()*.09,m=Math.cos(f)*i,b=Math.sin(f)*i,p=.16+W()*.16,v=.12+W()*.12;return Dt(e,Bt(0,0,7,.48*r),.07,p,"#b9b1d4"),Dt(e,Bt(m,b,6,(.29+W()*.07)*r),.15+p,v,"#d3cde9"),n&&Dt(e,Bt(m*1.6,b*1.6,5,.18*r),.22+p+v,.14,"#b9b1d4"),!0}let s=(n?.58:.52)*r,u=(n?.66+W()*.2:.36+W()*.14)*r;return we(Xe(e,{k:"bumpy",salt:W()*99,size:[s,u,s*.92]},"#b9b1d4",0,u*.55,0)),!1};function Mr(e,t,r,n){ht=1e3+e.id*97+e.cell.x*31+e.cell.y,W();let a=[],s=e.kind==="tree"?fo(a,e.cell):Ce(e.cell).add(t),u=e.kind==="rock"&&lo(a,r);for(let f of a)f.color=n.dye[f.color]??f.color;return{position:s,parts:a,layered:u}}var Nt=1.05;function wr(e,t){let r=[],n=Nt-.12;if(te(r,.045,.06,Nt,"#a8744c",0,Nt/2,0,8),e==="tree")V(r,.24,.2,.13,t,-.04,n,0),V(r,.2,.3,.09,t,-.2,n,0),V(r,.08,.44,.05,"#ffffff",-.33,n,0);else{V(r,.2,.17,.15,t,0,n,0);for(let a of[-1,1])te(r,0,.085,.52,t,a*.33,n-.05,0,6).r[2]=-a*(Math.PI/2+.2)}return r}var Vt=(e,t)=>new j(t.x-e.x,0,t.y-e.y);function yt(e,t,r){let n=t>0?Vt(e[t-1],e[t]):Vt(e[0],e[1]),a=t<e.length-1?Vt(e[t],e[t+1]):n.clone(),s=Ce(e[t]),u=s.clone().addScaledVector(n,-.5),f=s.clone().addScaledVector(a,.5),i=u.clone().multiplyScalar((1-r)**2).addScaledVector(s,2*r*(1-r)).addScaledVector(f,r*r),m=s.clone().sub(u).multiplyScalar(1-r).add(f.sub(s).multiplyScalar(r)).normalize();return{position:i,heading:m}}function Wt(e,t){let r=[],n=(a,s,u,f,i,m,b)=>{let{position:p,heading:v}=yt(e,t,a);V(r,s,u,f,i,p.x-v.z*m,b,p.z+v.x*m).r[1]=-Math.atan2(v.z,v.x)};for(let a of[.17,.5,.83])n(a,.13,.06,.72,"#a8744c",0,.04);for(let a of[-.22,.22])for(let s=0;s<6;s++)n((s+.5)/6,.2,.07,.08,"#3b4560",a,.1);return r}function Yt(e,t,r){let n=[];V(n,2,.18,.95,"#cdc6dd",0,.09,0),V(n,1.4,.7,.68,"#f5dcb0",0,.5,0);for(let[a,s]of[[-.21,-.5],[.21,.5]])V(n,1.62,.1,.54,t,0,1,a).r[0]=s;return V(n,.26,.4,.04,"#4a3028",-.3,.38,.35),V(n,.28,.22,.04,"#7fc4e8",.3,.57,.35),V(n,.06,1.3,.06,"#3b4560",.9,.83,.3),V(n,.42,.26,.04,r,1.14,1.33,.3),{position:Ce(e[0]).add(P(.5,0,0)),parts:n}}function Sr(e,t){let r=[],n=new Set(e.map(({x:f,y:i})=>`${f},${i}`)),{top:a,glint:s,bank:u}=t.water;for(let f of e){let{x:i,z:m}=Ce(f);V(r,1,.04,1,a,i,.02,m);let b=(f.x*7+f.y*13+700)%5;b<2&&V(r,.3+b*.18,.02,.06,s,i+(b-.5)*.3,.045,m+.2-b*.35);for(let[p,v]of[[1,0],[-1,0],[0,1],[0,-1]])n.has(`${f.x+p},${f.y+v}`)||V(r,p?.14:1.14,.13,p?1.14:.14,u,i+p*.5,.05,m+v*.5)}return r}function Tr(){ht=7;let e=t=>{let r=[];for(let n of[-.25,.25])for(let a of[-.3,.3])te(r,.13,.13,.09,"#22203a",n,.27,a).r[0]=Math.PI/2;return t(r),r};return[e(t=>{V(t,.9,.16,.56,"#3b4560",0,.4,0),V(t,.4,.58,.58,"#e2583a",-.23,.76,0),V(t,.5,.1,.66,"#f2c14e",-.23,1.1,0),te(t,.22,.22,.5,"#e2583a",.19,.68,0).r[2]=Math.PI/2,te(t,.24,.24,.07,"#3b4560",.42,.68,0).r[2]=Math.PI/2,te(t,.1,.1,.06,"#ffe9a8",.47,.7,0).r[2]=Math.PI/2,te(t,.11,.08,.28,"#3b4560",.29,1.02,0),V(t,.1,.13,.45,"#f2c14e",.47,.42,0)}),e(t=>{V(t,.82,.14,.56,"#3b4560",0,.4,0),V(t,.76,.28,.54,"#4a86c9",0,.61,0);for(let[r,n]of[[-.14,.82],[.11,.82],[-.02,.99]])te(t,.1,.1,.64,"#a8744c",0,n,r,8).r[2]=Math.PI/2}),e(t=>{V(t,.82,.14,.56,"#3b4560",0,.4,0),V(t,.76,.28,.54,"#f2c14e",0,.61,0);for(let r=0;r<5;r++)we(V(t,.22,.19,.22,"#c9bfe4",-.2+W()*.4,.83,-.12+W()*.24))})]}var Ht={r:.2,color:"#ffffff"},J={sky:["#d3ecea","#d3ecea","#a9d8e8","#7fc0e0"],hemi:{sky:"#ffffff",ground:"#9a96c8",intensity:1.9},sun:{color:"#fff4df",intensity:1.5,shadow:2048,normalBias:.03},fill:"#ffe9c9",ground:{light:"#80cba7",dark:"#76c29e"}};var ge=(e,t,r,n,a)=>({"#9b6f4c":e,"#3f9a6c":t[0],"#4fb07c":t[1],"#62b56c":r[0],"#7cc67a":r[1],"#4aa874":n,"#b9b1d4":a[0],"#d3cde9":a[1]}),je="#3b4560",qt={summer:{water:{top:"#66b4de",glint:"#9fd6f2",bank:"#ecdcb4"},ground:{light:"#80cba7",dark:"#76c29e"},sky:["#d3ecea","#d3ecea","#a9d8e8","#7fc0e0"],dye:{},tool:je},spring:{water:{top:"#6fb9c4",glint:"#b5e0e2",bank:"#f8dcc4"},ground:{light:"#acd771",dark:"#a2ce67"},sky:["#fbeae6","#fbeae6","#cfe6ea","#9ccfdc"],tool:je,pale:!0,dye:ge("#8a5743",["#3a5f44","#4a7355"],["#f290a0","#f9b1b9"],"#e86f82",["#edb8b7","#f8d5d2"])},autumn:{water:{top:"#57aeb2",glint:"#8fd2ce",bank:"#efd399"},ground:{light:"#c9d07e",dark:"#c1c974"},sky:["#fbeed6","#fbeed6","#d5e6dc","#8fd2ce"],tool:je,pale:!0,dye:ge("#96614a",["#35563f","#3f6547"],["#e46642","#ec7a55"],"#fcb44e",["#e3ad96","#f8d9c6"])},winter:{water:{top:"#7cc3dc",glint:"#c8e9f3",bank:"#b9cedb"},ground:{light:"#eaf2f4",dark:"#dfeaee"},sky:["#f1f6f8","#f1f6f8","#cfe2ea","#9fc8da"],tool:je,pale:!0,dye:ge("#7a4f3e",["#2f6262","#f6fafa"],["#3f7a78","#a9c6d3"],"#da4a3d",["#93b0c3","#b9cedb"])},canyon:{water:{top:"#3fb4ae",glint:"#8bdad2",bank:"#d99a5e"},ground:{light:"#f2cd92",dark:"#ebc384"},sky:["#fbe6c4","#fbe6c4","#cfe3d6","#86c9c4"],tool:je,pale:!0,dye:ge("#7c4732",["#4a7a5f","#5c8f72"],["#86a05c","#9bb46f"],"#f8b840",["#cd6c48","#df8a63"])},night:{water:{top:"#5fcbd6",glint:"#b4f0f2",bank:"#7682bd"},ground:{light:"#5463a0",dark:"#4c5a96"},sky:["#7682bd","#7682bd","#4a5893","#343b74"],tool:"#ffd069",dye:ge("#8d6070",["#23777f","#2f8d94"],["#4fb59b","#6cc9b0"],"#f79ab8",["#8f84c4","#aba2d8"])}};var Xt=Math.PI/180,pe=e=>Math.max(0,Math.min(1,e)),ze=e=>{let t=pe(e);return t*t*t*(t*(t*6-15)+10)},Qe=e=>1-(1-pe(e))**3,K=(e,t,r)=>e+(t-e)*r;function gt(e,t,r,n){let a=e.clone().sub(t),s=a.length(),u=Math.tan(r*Xt/2)*Math.max(1,1.3/n);return{look:t.clone(),azimuth:Math.atan2(a.x,a.z),elevation:Math.asin(a.y/s),height:2*s*u,fov:2*Math.atan(u)/Xt}}function jt(e,t,r){let n=Math.atan2(Math.sin(t.azimuth-e.azimuth),Math.cos(t.azimuth-e.azimuth));return{look:e.look.clone().lerp(t.look,r),azimuth:e.azimuth+n*r,elevation:K(e.elevation,t.elevation,r),height:e.height*(t.height/e.height)**r,fov:e.fov*(t.fov/e.fov)**r}}var vt=e=>e.height/2/Math.tan(e.fov*Xt/2);function be(e){let t=vt(e),r=Math.cos(e.elevation)*t;return new j(e.look.x+r*Math.sin(e.azimuth),e.look.y+Math.sin(e.elevation)*t,e.look.z+r*Math.cos(e.azimuth))}function xt(e){let t=vt(e);return{near:Math.max(.1,t-60),far:t+120,fogNear:t+14,fogFar:t+44}}var Er=36,Qt=Math.PI/180,Ue=[{from:0,at:[-.3,.7,0],az:58,el:12,dist:5,open:.9},{from:0,at:[-.8,.75,-.3],az:12,el:14,dist:5.6,open:.9},{from:0,at:[.8,.5,0],az:-38,el:27,dist:8,open:.6},{from:.5,at:[0,.4,0],az:-50,el:30,dist:9.5,open:.45},{from:1,at:[.2,.7,-.6],az:-30,el:20,dist:7,open:.8},{from:1,at:[.5,.8,-.8],az:14,el:13,dist:5.6,open:.9},{from:1,at:[.3,.6,-.6],az:44,el:26,dist:7.5,open:.6},{from:.6,at:[0,0,0],az:24,el:44,dist:24,open:.3},{from:0,at:[1.6,.4,0],az:52,el:28,dist:9.5,open:.6}],Ar=7,mo=.2;function Rr(e,t,r){let n=Math.max(1,1.25/r),a=f=>{let i=Ue[(f%Ue.length+Ue.length)%Ue.length],m=e.clone().lerp(t,i.from).add(new j(...i.at));return[m.x,m.y,m.z,i.az*Qt,i.el*Qt,Math.log(i.dist*n),i.open]},s=f=>{let i=Math.floor(f),m=f-i,[b,p,v,R]=[i-1,i,i+1,i+2].map(a),[A,O,F,I,E,T,k]=p.map((C,_)=>C+.5*m*(v[_]-b[_]+m*(2*b[_]-5*C+4*v[_]-R[_]+m*(3*(C-v[_])+R[_]-b[_]))));return{look:new j(A,O,F),azimuth:I,elevation:E,height:2*Math.exp(T)*Math.tan(Er*Qt/2),fov:Er,open:k}},u=null;return{at:s,advance:(f,i)=>{let m=s(f),b=s(f+.01),p=be(m).distanceTo(be(b))+m.look.distanceTo(b.look);return(f+i*mo*.01*vt(m)/p)%Ue.length},blocks:f=>{if(!u){u=[];for(let i=0;i<Ue.length;i+=.08){let m=s(i);u.push({pose:m,eye:be(m)})}}for(let{pose:i,eye:m}of u){let b=i.look.x-m.x,p=i.look.z-m.z,v=Math.max(0,Math.min(1,((f.x-m.x)*b+(f.z-m.z)*p)/(b*b+p*p)));if(v<i.open&&m.y+(i.look.y-m.y)*v<1.7&&Math.hypot(m.x+b*v-f.x,m.z+p*v-f.z)<1.1)return!0}return!1}}}var Se=.93,fe=-.17,Pe=9.9,$e=5.35,De=-.35,nn=Pe/$e,$t=Math.cos(fe),Kt=Math.sin(fe),Zt=Math.sin(Se),Be=100/(2*Pe),an={width:`${18*Be}cqw`,height:`${9*Be}cqw`,left:`calc(50% - ${18*Be/2}cqw)`,top:`calc(50% - ${9*Be/2}cqw)`,transform:`translate(${De*Kt*Be}cqw, ${-De*Zt*$t*Be}cqw) matrix(${$t}, ${Zt*Kt}, ${-Kt}, ${Zt*$t}, 0, 0)`};var Ke=1500,kr=e=>Math.min(8500,4500+e*280);var Jt=1.1,Pr=[0,0,0,1],er=[0,1,0],Te=(e=new j)=>({position:e,quaternion:Pr,scale:1,visible:!0}),_e=.8,Mt=.72,ho=-.2,po={tree:1.5,rock:1.95},bo={tree:P(1.4,.75,.75),rock:P(1.3,1.45,.8)},yo=1.45,Le={top:0,right:0,bottom:0,left:0},Cr=Math.cos(Se)*30,Ze={eye:P(Cr*Math.sin(fe),Math.sin(Se)*30,De+Cr*Math.cos(fe)),look:P(0,0,De),near:.1,far:100},tr={offset:P(-9,18,7),tall:.78};function _r(e,{reducedMotion:t,now:r}){let n={width:1,height:1},a={left:-Pe,right:Pe,top:$e,bottom:-$e},s={center:P(0,0,0),reach:18},u=(o,c)=>{s.center.copy(o),s.reach=c},f={intensity:0,position:P(0,1,0),target:P(0,0,0)},i=Le,m=Le,b=(o,c=1)=>{m={top:o.top*c,right:o.right*c,bottom:o.bottom*c,left:o.left*c};let{width:h,height:M}=p();return h/M},p=()=>({width:Math.max(1,n.width-m.left-m.right),height:Math.max(1,n.height-m.top-m.bottom),x:-m.left,y:-m.top}),v=null,R=0,A=[Te(),Te(),Te()],O=t?[]:[Te(),Te(),Te()],F=new Map,I=0,E=[],T="",k=0,C=0,_=0,B=0,Q=1,q=[],X=new Map,ae=!1,$=qt.summer,G="play",z=0,H=null,Ee=null,xe=Le,se="",ot={x:0,y:0},Ae={from:0,ms:1},g={solid:!1,tree:null,rock:null},D=1,Z=!1,nt=o=>{e.clear(),X.forEach(e.untool),X.clear(),$=qt[o.theme],e.theme($),I=0,F=new Map;let c=new Map(o.obstacles.filter(h=>h.kind==="rock").map(h=>[Oe(h.cell),h]));for(let h of o.obstacles){let M=new j,w=!1;if(h.kind==="rock")for(let[S,L]of[[1,0],[-1,0],[0,1],[0,-1]]){let ee=c.get(Oe({x:h.cell.x+S,y:h.cell.y+L}));if(!ee)continue;let He=(h.id*ee.id+h.id+ee.id)%5<3;M.addScaledVector(P(S,0,L),He?.15:-.07),w||=!!F.get(ee.id)?.layered}let{position:x,parts:d,layered:l}=Mr(h,M,w,$),y={...Te(x),id:h.id,layered:l,shown:1,debris:h.kind==="tree"?"#e0b07c":$.dye["#d3cde9"]??"#cfc8e6"};F.set(h.id,y),e.plant(y,d)}for(let{position:h,parts:M}of[Yt(Ft,"#3f6fc4","#f2c14e"),Yt(It(o.goal),"#e2583a","#e2583a")])e.fixed(M,h);o.water.length&&e.fixed(Sr(o.water,$),new j);for(let h of[0,1])e.fixed(Wt([o.goal,{x:o.goal.x+1,y:o.goal.y}],h),new j);E=[],k=C=_=o.head},ce=(o,c,h=10)=>{for(let M=0;M<h;M++){let w=.07+Math.random()*.09,x=()=>Math.random()*.5-.25,d={size:w,color:c,turn:0,age:0,position:P(o.x+x(),.4+x(),o.z+x()),velocity:P(Math.random()*4-2,2+Math.random()*2.5,Math.random()*4-2)};q.push(d),e.chip(d)}},at=(o,c)=>{let h=`${Oe(o.goal)}`;(c.fresh||h!==T)&&(T=h,nt(o));let M=new Set(o.obstacles.map(x=>x.id));F.forEach((x,d)=>{M.has(d)||(t||ce(x.position,x.debris),e.unplant(x),F.delete(d))});let w=new Map((c.work??[]).map(x=>[x.id,x]));if(X.forEach((x,d)=>{let l=w.get(d);l&&l.color===x.color&&F.has(d)||(x.plant.quaternion=Pr,e.untool(x),X.delete(d))}),w.forEach(({color:x},d)=>{let l=F.get(d);if(!l||X.has(d))return;let y=o.obstacles.find(L=>L.id===d).kind==="tree",S={...Te(l.position.clone().add(bo[y?"tree":"rock"])),scale:yo,plant:l,tree:y,color:x,t:0};X.set(d,S),e.tool(S,wr(y?"tree":"rock",x??$.tool))}),ae=!!c.paused,o.path.length!==E.length){let x=Math.max(0,E.length-1);I>x&&e.trimRails(I=x),E=o.path;for(let d=x;d<E.length;d++)e.rail(Wt(E,d)),I++}if(o.head!==_&&(C=k,_=o.head,B=r(),Q=c.stepMs),(c.fresh||c.scene!==G)&&(Ee=c.fresh?c.scene==="play"?We():null:H??Ge(),xe=c.fresh?Le:m,v=null,R=0,G=c.scene,z=r(),se="",Z=!1,ot=o.goal,Ae={from:k,ms:kr(E.length-1-o.head)},G==="crash")){let x=E[E.length-2],d=E[E.length-1],l={x:2*d.x-x.x,y:2*d.y-x.y},y=Ot(o,l),S=(y&&F.get(y.id))??null,L=[...Ft,...It(o.goal)].some(ut=>Oe(ut)===Oe(l));g={solid:!!y||L,tree:y?.kind==="tree"?S:null,rock:y?.kind==="rock"?S:null};let ee=d.x-x.x,He=d.y-x.y,hr=ut=>[0,1,2].filter(pr=>Ot(o,{x:d.x+ee*pr-He*ut,y:d.y+He*pr+ee*ut})).length,ct=He*9+ee*7>0?1:-1;D=hr(ct)<=hr(-ct)?ct:-ct}},Fe=(o,c)=>{let h=Math.max(-.4,Math.min(E.length-.6,c)),M=Math.max(0,Math.min(E.length-1,Math.round(h))),{position:w,heading:x}=yt(E,M,h-M+.5);o.position.copy(w),o.quaternion=ie(er,-Math.atan2(x.z,x.x))},Ge=()=>{let o=P(Math.cos(fe),0,-Math.sin(fe)),c=P(-Math.sin(Se)*Math.sin(fe),Math.cos(Se),-Math.sin(Se)*Math.cos(fe));return{look:P(0,0,De).addScaledVector(o,(a.left+a.right)/2).addScaledVector(c,(a.top+a.bottom)/2),azimuth:fe,elevation:Se,height:a.top-a.bottom,fov:2}},me=o=>{let c=Math.max(0,Math.min(E.length-1,Math.round(o))),{position:h,heading:M}=yt(E,c,pe(o-c+.5)),w=o-(E.length-.5);return{position:w>0?h.addScaledVector(M,w):h,heading:M}},Re=o=>{let c=E.length-1,h=A[0].position;if(c-k<4.2&&o>2.6){let d=me(c).position,l=Qe((o-Ae.ms/1e3)/2+1);return{name:"platform",eye:d.clone().add(P(K(4.6,3.5,l),K(.7,1,l),K(1.5,1.9,l))),look:h.clone().lerp(d,.55).add(P(-.2,.75,-.35)),fov:38}}let M=P(0,0,0),w=P(0,0,0);for(let d=0;d<9;d++){let l=me(k+2.4+d*.35);M.addScaledVector(l.position,1/9),w.add(l.heading)}w.normalize(),M.add(P(-w.z,0,w.x).multiplyScalar(.9));let x=M.clone().sub(h).setY(0);return x.length()<2.8&&M.copy(h).addScaledVector(x.lengthSq()>.01?x.normalize():w,2.8),{name:"chase",eye:M.setY(1),look:h.clone().add(P(0,.7,0)),fov:42}},We=()=>{A.forEach((h,M)=>Fe(h,k-M*1.02));let o=A[0].position,c={name:"docked",eye:o.clone().add(P(3.5,1,1.9)),look:o.clone().add(P(-.2,.75,-.35)),fov:38};return ke(c,0,!0),m=Le,gt(c.eye,c.look,c.fov,n.width/n.height)},_t=o=>X.forEach(c=>{let h=c.t%_e;c.t+=o;let M=(t?Mt:c.t%_e)/(t?1:_e),w=M<.55?1-ze(M/.55):M<Mt?((M-.55)/(Mt-.55))**2:1;if(c.quaternion=dt(ie(er,-.5),ie([0,0,1],K(ho,po[c.tree?"tree":"rock"],w))),t)return;let x=M*_e,d=Mt*_e;if(c.tree){let l=(x-d+_e)%_e,y=c.t>d?Math.sin(l*38)*Math.exp(-l*9)*.09:0;c.plant.quaternion=ie([0,0,1],y)}o>0&&h<d&&x>=d&&ce(c.plant.position,c.plant.debris,3)}),st=()=>{let{position:o,heading:c}=me(E.length-1);return{position:o,heading:c,side:P(-c.z,0,c.x)}},Ye=o=>{let{position:c,heading:h,side:M}=st(),w=c.clone().addScaledVector(h,g.solid?0:.9);if(o<3.5){let d=Qe(o/3.5),[l,y]=g.solid?[1.5,3.4]:[4.1,2.1];return{name:"ground",eye:c.clone().addScaledVector(h,l).addScaledVector(M,D*K(y+.7,y,d)).setY(K(.4,.7,d)),look:A[0].position.clone().lerp(w,.6).setY(.6),fov:40,width:1.8}}let x=ze((o-3.5)/3.2);return{name:"aftermath",eye:w.clone().addScaledVector(h,-K(1.2,2.2,x)).addScaledVector(M,D*K(3.2,4.6,x)).setY(K(2.4,5.2,x)),look:A[0].position.clone().lerp(c,.4).setY(.3),fov:46,width:1.8}},de=(o,c,h,M,w,x,d)=>{let{position:l,heading:y}=me(c),S=ie(er,-Math.atan2(y.z,y.x)+M),L=dt(dt(S,ie([1,0,0],w)),ie([0,0,1],x));o.quaternion=L,o.position.copy(l).add(P(-y.z,0,y.x).multiplyScalar(h)).add(d.clone().applyQuaternion(S)).sub(d.clone().applyQuaternion(L))},it=o=>{let c=E.length-1,h=Ke/1e3,M=Math.min(2.6,c-1.7);if(o<h){k=c+.1-M*(1-o/h),A.forEach((y,S)=>Fe(y,k-S*1.02));return}let{position:w,heading:x}=st(),d=pe((o-h)/1.7),l=Qe(d);if(g.solid){let y=Math.sin(Math.min(1,d*2.2)*Math.PI)*.22,S=(g.tree?.16:.34)*Qe(d*2)+y;de(A[0],c+.1+.12*l,0,D*.22*l,0,S,P(-.4,0,0)),de(A[1],c-.92+.14*l,D*.3*l,-D*.75*l,D*y*.8,0,P(0,0,D*.34)),de(A[2],c-1.94+.2*l,-D*.12*l,D*.4*l,0,0,P(0,0,0)),g.tree&&(g.tree.quaternion=ie([x.z,0,-x.x],1.2*pe(d*1.5)**2))}else{let y=pe((d-.12)/.5)**2,S=Math.sin(pe((d-.62)/.3)*Math.PI)*.12;de(A[0],c+.1+1.35*l,D*.4*l,-D*.6*l,D*(1.5*y-S),0,P(0,0,D*.26)),de(A[1],c-.92+1.15*l,-D*.1*l,D*.45*l,D*Math.sin(d*Math.PI)*.35,0,P(0,0,D*.34)),de(A[2],c-1.94+1.05*l,0,-D*.14*l,0,0,P(0,0,0)),F.forEach(L=>{!L.visible||Math.hypot(L.position.x-A[0].position.x,L.position.z-A[0].position.z)>.8||(ce(L.position,L.debris),L.scale=0,L.visible=!1)})}if(!Z){Z=!0;let y=w.clone().addScaledVector(x,.55);ce(y,"#a8825c",16),ce(y,"#f3ead8",12),g.tree&&ce(y,"#62b56c",12),g.rock&&ce(y,"#cfc8e6",12)}},ke=(o,c,h)=>{F.forEach(M=>{let w=1;if(o&&M!==g.tree&&M!==g.rock){let d=o.look.x-o.eye.x,l=o.look.z-o.eye.z,y=pe(((M.position.x-o.eye.x)*d+(M.position.z-o.eye.z)*l)/(d*d+l*l));Math.hypot(o.eye.x+d*y-M.position.x,o.eye.z+l*y-M.position.z)<Math.max(1.1,.75*(o.width??1))*K(1,.7,y)&&K(o.eye.y,o.look.y,y)<2.4&&(w=0)}o&&!h&&(w=Math.min(w,M.shown)),M.shown=w;let x=h?w:K(M.scale,w,Math.min(1,c*9));M.scale=Math.abs(x-w)<.01?w:x,M.visible=M.scale>.01})},ue=(o,c)=>{let h=(o-z)/1e3,M=Ee&&h<2.6;if(G==="ready"){let S=b(i);if(!v){let L=v=Rr(A[0].position,Ce(ot),S);F.forEach(ee=>{ee.visible=!L.blocks(ee.position),ee.scale=ee.visible?1:0}),u(P(0,0,0),18)}return R=t?Ar:v.advance(R,c),H=v.at(R),se="ready",f.intensity=Jt,f.position.copy(be(H)).setY(be(H).y+2),f.target.copy(H.look),H}if(t||G==="play"&&!M)return se!=="play"&&(se="play",g={solid:!1,tree:null,rock:null},u(P(0,0,0),18),ke(null,0,!0)),f.intensity=0,H=null,m=Le,null;if(G==="play"){let S=ze(h/2.6);return S>.35&&ke(null,c,!1),f.intensity=Jt*(1-S),H=jt(Ee,Ge(),S),b(xe,1-S),H}let w=b(Le),x=G==="arrive"?Re(h):Ye(h),d=G==="arrive"&&Ee&&h<2.4;ke(x,c,se!==x.name&&!d),se=x.name,u(x.look.clone().setY(0),9),H=gt(x.eye,x.look,x.fov,w),d&&(H=jt(Ee,H,ze(h/2.4)));let l=G==="crash"?h-Ke/1e3:-1,y=l>0?Math.exp(-l*4)*.16:0;return H.look.add(P(0,Math.sin(o/900)*.012+Math.sin(o/23)*y,Math.sin(o/1300)*.015+Math.sin(o/31)*y)),f.intensity=Jt*(d?ze(h/2.4):1),f.position.copy(x.eye).setY(x.eye.y+2),f.target.copy(x.look),H},Lt=o=>{let M=1.5384615384615383;return o<.2?M*o*o/(2*.2):o<1-.5?M*(o-.2/2):1-M*(1-Math.min(1,o))**2/(2*.5)},Me=r();return{sync:at,frame:o=>{let c=(o-z)/1e3,h=Math.min(.05,(o-Me)/1e3);if(ae&&(B+=o-Me),Me=o,_t(ae?0:h),E.length>1){G==="crash"?it(t?99:c):(t?k=_:G==="arrive"?k=K(Ae.from,E.length-1,Lt((o-z)/Ae.ms)):k=C+(_-C)*Math.min(1,(o-B)/Q),A.forEach((x,d)=>Fe(x,k-d*1.02)));let w=G==="crash"&&c>=Ke/1e3;O.forEach((x,d)=>{x.visible=!w;let l=(o/900+d/3)%1,{heading:y}=me(k);x.position.copy(A[0].position).addScaledVector(y,.29-l*.9).setY(A[0].position.y+1.25+l*1.1),x.scale=(.4+l)*(1-l**4)})}let M=ue(o,h);return G==="crash"&&c>Ke/1e3&&c<2.9&&(h*=.35),q=q.filter(w=>(w.velocity.y-=12*h,w.position.addScaledVector(w.velocity,h),w.turn+=h*6,w.age+=h,w.age<.7?!0:(e.unchip(w),!1))),M},train:A,puffs:O,ortho:a,sun:s,fill:f,get window(){return p()},get obstacles(){return F.values()},get tools(){return X.values()},get debris(){return q},resize:({width:o,height:c,play:h,insets:M})=>{let w=2*Pe/h.width;a.left=-Pe-h.left*w,a.right=a.left+o*w,a.top=$e+h.top*w,a.bottom=a.top-c*w,n={width:o,height:c},i=M,v=null}}}var ye=`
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
`,Lr=`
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
`,Je=`#version 300 es
precision highp float;
${ye}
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
}`,et=`#version 300 es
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
${Lr}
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
}`,wt=`#version 300 es
precision highp float;
${ye}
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
}`,rr=`#version 300 es
precision highp float;
${ye}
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
}`,Ne=`#version 300 es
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
}`,or=`#version 300 es
precision highp float;
${ye}
uniform mat4 uLightViewProj;
void main() { gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,nr=`#version 300 es
precision mediump float;
void main() {}`,Fr=`#version 300 es
precision highp float;
${ye}
uniform mat4 uLightViewProj;
out vec2 vUv;
void main() { vUv = aUv; gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,Ir=`#version 300 es
precision mediump float;
uniform sampler2D uMap; uniform float uAlphaTest, uOpacity;
in vec2 vUv;
void main() { if (texture(uMap, vUv).a * uOpacity < uAlphaTest) discard; }`,Or=`#version 300 es
precision highp float;
${ye}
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
}`,zr=`#version 300 es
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
${Lr}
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
}`,Ur=`#version 300 es
precision highp float;
${ye}
uniform mat4 uView, uProj;
out float f;
void main() {
  vec4 p = uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
  vec3 n = normalize(mat3(uView * modelOf()) * octDecode(aNor));
  f = 1.0 - abs(dot(n, normalize(-p.xyz)));
  gl_Position = uProj * p;
}`,Br=`#version 300 es
precision highp float;
in float f;
out vec4 fragColor;
void main() { fragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.62, 0.98, f) * 0.85); }`;var St=e=>e.flatMap(t=>[t[0],t[1],t[2]]);function Dr(e,t,r){let n=[e/2,t/2,r/2],a=[];for(let s=0;s<3;s++)for(let u of[1,-1]){let f=(s+1)%3,i=(s+2)%3,m=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([b,p])=>{let v=[0,0,0];return v[s]=u*n[s],v[f]=b*u*n[f],v[i]=p*n[i],v});a.push(m[0],m[1],m[2],m[0],m[2],m[3])}return St(a)}function Nr(e,t,r,n){let a=[],s=(u,f,i)=>{let m=i/n*Math.PI*2;return[u*Math.sin(m),f,u*Math.cos(m)]};for(let u=0;u<n;u++){let f=s(e,r/2,u),i=s(t,-r/2,u),m=s(t,-r/2,u+1),b=s(e,r/2,u+1);e>0&&a.push(f,i,b,f,b,[0,r/2,0]),t>0&&a.push(i,m,b,m,i,[0,-r/2,0])}return St(a)}var N=(1+Math.sqrt(5))/2,ne=1/N,Vr=(e,t)=>St(t.map(r=>{let n=e[r],a=Math.hypot(n[0],n[1],n[2]);return[n[0]/a,n[1]/a,n[2]/a]}));var Gr=()=>Vr([[-1,N,0],[1,N,0],[-1,-N,0],[1,-N,0],[0,-1,N],[0,1,N],[0,-1,-N],[0,1,-N],[N,0,-1],[N,0,1],[-N,0,-1],[-N,0,1]],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]),Wr=()=>Vr([[-1,-1,-1],[-1,-1,1],[-1,1,-1],[-1,1,1],[1,-1,-1],[1,-1,1],[1,1,-1],[1,1,1],[0,-ne,-N],[0,-ne,N],[0,ne,-N],[0,ne,N],[-ne,-N,0],[-ne,N,0],[ne,-N,0],[ne,N,0],[-N,0,-ne],[N,0,-ne],[-N,0,ne],[N,0,ne]],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9]);function vo([e,t],[r,n],[a,s]){let u=e-r,f=t-n,i=a-e,m=s-t,b=Math.hypot(u,f),p=Math.hypot(i,m),v=u*m-f*i;if(Math.abs(v)<=Number.EPSILON)return u*i+f*m>0?[-f/b,u/b]:[u/b*Math.SQRT2,f/b*Math.SQRT2];let R=r-f/b,A=n+u/b,O=a-m/p,F=s+i/p,I=((O-R)*m-(F-A)*i)/v,E=R+u*I-e,T=A+f*I-t,k=E*E+T*T,C=k<=2?1:Math.sqrt(k/2);return[E/C,T/C]}function xo(e){let t=(a,s,u)=>(s[0]-a[0])*(u[1]-a[1])-(s[1]-a[1])*(u[0]-a[0]),r=e.map((a,s)=>s),n=[];for(;r.length>3;){let a=r.findIndex((u,f)=>{let[i,m,b]=[r.at(f-1),r[f],r[(f+1)%r.length]],[p,v,R]=[e[i],e[m],e[b]];return t(p,v,R)<0&&r.every(A=>A===i||A===m||A===b||!(t(p,v,e[A])<=0&&t(v,R,e[A])<=0&&t(R,p,e[A])<=0))}),s=Math.max(0,a);n.push([r.at(s-1),r[s],r[(s+1)%r.length]]),r.splice(s,1)}return n.push(r),n}function Yr(e,t,r,n){let s=e.reduce((b,p,v)=>{let R=e.at(v-1);return b+R[0]*p[1]-p[0]*R[1]},0)<0?e:[...e].reverse(),u=s.length,f=s.map((b,p)=>{let v=vo(b,s[(p+u-1)%u],s[(p+1)%u]);return[b[0]+v[0]*n,b[1]+v[1]*n]}),i=[[s,-r],[f,0],[f,t],[s,t+r]].map(([b,p])=>b.map(([v,R])=>[v,p,-R])),m=[];for(let[b,p,v]of xo(s))m.push(i[0][b],i[0][p],i[0][v],i[3][v],i[3][p],i[3][b]);for(let b=0;b<3;b++)for(let p=0;p<u;p++){let v=(p+u-1)%u,R=i[b][p],A=i[b][v],O=i[b+1][p];m.push(R,A,O,A,i[b+1][v],O)}return St(m)}function tt(e){let t=e.length/3,r=[1/0,1/0,1/0],n=[-1/0,-1/0,-1/0];for(let s=0;s<e.length;s++)r[s%3]=Math.min(r[s%3],e[s]),n[s%3]=Math.max(n[s%3],e[s]);let a=Uint16Array.from({length:e.length},(s,u)=>Math.round((e[u]-r[u%3])/(n[u%3]-r[u%3]||1)*65535));return{v:t,i:t,min:r,max:n,big:!1,flat:!0,pos:0,nor:-1,idx:0,arrays:{pos:a,nor:null,idx:Uint16Array.from({length:t},(s,u)=>u)}}}var Mo=[1/0,1,.7],wo=.5,Hr=e=>e!==void 0&&e<=4?1:0;function qr({dpr:e,cap:t,width:r,height:n,level:a}){let s=Math.min(e||1,t);if(a<=0||r<1||n<1)return s;let u=Math.sqrt(2073600/(r*n))*Mo[Math.min(a,2)];return Math.max(Math.min(s,u),Math.min(s,wo))}var ar={antialias:!0,alpha:!0,premultipliedAlpha:!0};function Xr(e,t,r){let n=qr({...e,cap:t,level:r});return[Math.max(1,Math.round(e.width*n)),Math.max(1,Math.round(e.height*n))]}var wn=`let q=[],code,busy=0,seen=0;
const fail=e=>postMessage({type:"fail",error:String(e&&e.stack||e)});
const go=()=>{if(!code||busy||!seen||!q)return;const a=q;q=null;try{importScripts(code);for(const data of a)onmessage({data})}catch(e){fail(e)}};
onmessage=({data:d})=>{if(d.type==="code"){if(d.url.startsWith("blob:")){code=d.url;go();return}
fetch(d.url,{priority:"high"}).then(r=>{if(!r.ok)throw r.status;return r.blob()}).then(b=>{code=URL.createObjectURL(new Blob([b],{type:"text/javascript"}));go()}).catch(fail);return}
q.push(d);if(d.type!=="canvas")return;seen=1;if(!d.pixels)return go();
const c=d.canvas;[c.width,c.height]=d.pixels;const g=c.getContext("webgl2",${JSON.stringify(ar)});if(!g)return go();
g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);self.firstFrame=busy=1;postMessage({type:"cleared"});
const next=()=>{if(busy){busy=0;go()}};setTimeout(next,60);
requestAnimationFrame(()=>{const m=new MessageChannel;m.port1.onmessage=()=>{m.port1.close();next()};m.port2.postMessage(0)})}`;function gr(){let e=1,t=0,r=0,n=null,a=null,s=null,u=0,f=0,i=0,m=0,b=0,p=()=>{if(!n||!s)return;u++;let[v,R]=Xr(s,e,t);a&&r&&a.setShadowSize(t>=1?Math.min(r,1024):r),n.width!==v&&(n.width=v),n.height!==R&&(n.height=R),a?.setSize(n.width,n.height)};return{start(v){t=Hr(v.deviceMemory),e=v.cap},attach(v,R){n=v,a=R,p()},shadow(v){r=v,p()},size(v){s={width:v.width,height:v.height,dpr:v.dpr},p()},get current(){return s},get version(){return u},watch(v){if(t>=2||!s)return;let R=b?v-b:0;if(b=v,!R)return;if(f<1200){f+=R;return}if(i+=R,m++,i<1500)return;let A=i/m;i=0,m=0,!(A<=45)&&(t++,f=0,p())}}}function jr(e,t=new Float32Array(24)){for(let r=0;r<6;r++){let n=r>>1,a=r&1?-1:1,s=e[3]+a*e[n],u=e[7]+a*e[4+n],f=e[11]+a*e[8+n],i=e[15]+a*e[12+n],m=Math.hypot(s,u,f)||1;s/=m,u/=m,f/=m,i/=m,t.set([s,u,f,i],r*4)}return t}function sr(e,t){if(!t.bounds)return!0;let r=t.model,[n,a,s]=t.bounds.c,u=r[0]*n+r[4]*a+r[8]*s+r[12],f=r[1]*n+r[5]*a+r[9]*s+r[13],i=r[2]*n+r[6]*a+r[10]*s+r[14],m=Math.sqrt(Math.max(r[0]*r[0]+r[1]*r[1]+r[2]*r[2],r[4]*r[4]+r[5]*r[5]+r[6]*r[6],r[8]*r[8]+r[9]*r[9]+r[10]*r[10])),b=t.bounds.r*m;for(let p=0;p<24;p+=4)if(e[p]*u+e[p+1]*f+e[p+2]*i+e[p+3]<-b)return!1;return!0}var Y={aPos:0,aNor:1,aInst:2,aInstColor:6,aColor:7,aUv:8};function Qr(e,{lazy:t=!1,haze:r=!1}={}){let n=e.getExtension("KHR_parallel_shader_compile");function a(o,c,h){let M=d=>d.replace("#version 300 es",`#version 300 es
${h.map(l=>`#define ${l}`).join(`
`)}`),w=e.createProgram();for(let[d,l]of[[e.VERTEX_SHADER,o],[e.FRAGMENT_SHADER,c]]){let y=e.createShader(d);e.shaderSource(y,M(l)),e.compileShader(y),e.attachShader(w,y)}for(let[d,l]of Object.entries(Y))e.bindAttribLocation(w,l,d);e.linkProgram(w);let x=new Map;return{program:w,ready:()=>!n||e.getProgramParameter(w,n.COMPLETION_STATUS_KHR),check(){if(!e.getProgramParameter(w,e.LINK_STATUS))throw new Error(`shader\uFF1A${e.getProgramInfoLog(w)}`)},u(d){return x.has(d)||x.set(d,e.getUniformLocation(w,d)),x.get(d)}}}let s=r?["HAZE"]:[],u=0,f={toon:()=>a(Je,et,s),toonInst:()=>a(Je,et,[...s,"INSTANCED"]),toonFlat:()=>a(Je,et,[...s,"FLAT"]),toonFlatInst:()=>a(Je,et,[...s,"FLAT","INSTANCED"]),basic:()=>a(wt,Ne,[]),basicInst:()=>a(wt,Ne,["INSTANCED"]),basicMap:()=>a(rr,Ne,["MAP"]),depth:()=>a(or,nr,[]),depthInst:()=>a(or,nr,["INSTANCED"])},i={};for(let o of Object.keys(f))t?Object.defineProperty(i,o,{configurable:!0,enumerable:!1,get(){let c=f[o]();return Object.defineProperty(i,o,{value:c,enumerable:!0}),c}}):i[o]=f[o]();let m=new Map,b={lambert:[Or,zr],rim:[Ur,Br],basicUv:[rr,Ne],basicTint:[wt,Ne],depthUv:[Fr,Ir]};function p(o,c){let h=`${o}|${c.join(",")}`;return m.has(h)||m.set(h,a(...b[o],c)),m.get(h)}function v(o,c){let h=`custom|${c.join(",")}|${o.vs}|${o.fs}`;return m.has(h)||m.set(h,a(o.vs,o.fs,c)),m.get(h)}function R(o,c){let h=1;for(let[M,w]of Object.entries(c)){let x=o.u(M);typeof w=="number"?e.uniform1f(x,w):"length"in w?w.length===2?e.uniform2fv(x,w):w.length===3?e.uniform3fv(x,w):w.length===4?e.uniform4fv(x,w):e.uniformMatrix4fv(x,!1,w):(e.activeTexture(e.TEXTURE0+h),e.bindTexture(e.TEXTURE_2D,Ye(w)),e.uniform1i(x,h++))}}let A=()=>Object.values(i).every(o=>o.ready()),O={sky:[1,1,1],ground:[1,1,1],intensity:0},F=0,I=null,E=0,T=null,k=null,C=!0;function _(o){o!==E&&(T&&e.deleteTexture(T),k&&e.deleteFramebuffer(k),E=o,T=e.createTexture(),e.bindTexture(e.TEXTURE_2D,T),e.texStorage2D(e.TEXTURE_2D,1,e.DEPTH_COMPONENT24,o,o),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_FUNC,e.LEQUAL),k=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,k),e.framebufferTexture2D(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.TEXTURE_2D,T,0),e.drawBuffers([e.NONE]),e.bindFramebuffer(e.FRAMEBUFFER,null),C=!0)}let B=new Map,Q,q=0;function X(o){let c=o.arrays?o:o.pos,h=B.get(c);if(h&&h.version!==o.version&&o.arrays){let l=o.arrays,y=h.sent;e.bindVertexArray(null),l.idx!==y.idx&&(e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,h.idx),e.bufferData(e.ELEMENT_ARRAY_BUFFER,l.idx,e.DYNAMIC_DRAW)),h.uv&&l.uv&&l.uv!==y.uv&&(e.bindBuffer(e.ARRAY_BUFFER,h.uv),e.bufferData(e.ARRAY_BUFFER,l.uv,e.DYNAMIC_DRAW)),h.col&&l.col&&l.col!==y.col&&(e.bindBuffer(e.ARRAY_BUFFER,h.col),e.bufferData(e.ARRAY_BUFFER,l.col,e.DYNAMIC_DRAW)),h.sent={...l},e.bindBuffer(e.ARRAY_BUFFER,h.pos),e.bufferData(e.ARRAY_BUFFER,o.arrays.pos,e.DYNAMIC_DRAW),h.nor&&o.arrays.nor&&(e.bindBuffer(e.ARRAY_BUFFER,h.nor),e.bufferData(e.ARRAY_BUFFER,o.arrays.nor,e.DYNAMIC_DRAW)),h.version=o.version}if(h)return h;e.bindVertexArray(null);let M=(l,y)=>{let S=e.createBuffer();return e.bindBuffer(l,S),e.bufferData(l,y,e.STATIC_DRAW),S};if(o.arrays){let l={pos:M(e.ARRAY_BUFFER,o.arrays.pos),nor:o.arrays.nor&&!o.flat?M(e.ARRAY_BUFFER,o.arrays.nor):null,idx:M(e.ELEMENT_ARRAY_BUFFER,o.arrays.idx),col:o.arrays.col?M(e.ARRAY_BUFFER,o.arrays.col):null,uv:o.arrays.uv?M(e.ARRAY_BUFFER,o.arrays.uv):null,version:o.version,sent:{...o.arrays}};return B.set(c,l),l}let w=o.wide?new Int32Array(Q,q+o.idx,o.i):new Int16Array(Q,q+o.idx,o.i),x=o.big?new Uint32Array(o.i):new Uint16Array(o.i);for(let l=0,y=0;l<o.i;l++)x[l]=y+=w[l];let d={pos:M(e.ARRAY_BUFFER,new Uint16Array(Q,q+o.pos,o.v*3)),nor:o.flat?null:M(e.ARRAY_BUFFER,new Int8Array(Q,q+o.nor,o.v*2)),idx:M(e.ELEMENT_ARRAY_BUFFER,x),col:o.colored&&o.col!==void 0?M(e.ARRAY_BUFFER,new Uint8Array(Q,q+o.col,o.v*4)):null,uv:null};return B.set(c,d),d}function ae(o){let c=o.arrays?o:o.pos,h=B.get(c);if(h){for(let M of[h.pos,h.nor,h.idx,h.col,h.uv])M&&e.deleteBuffer(M);B.delete(c)}}let $=new WeakMap;function G(o){o.geo.arrays&&o.geo.version!==void 0&&X(o.geo);let c=$.get(o);if(c&&c.geo!==o.geo){e.deleteVertexArray(c.vao);for(let h of[c.inst,c.color])h&&e.deleteBuffer(h);c=void 0,o.instances&&(o.dirty=!0)}if(c&&!o.dirty)return c.vao;if(!c){let h=X(o.geo),M=e.createVertexArray();e.bindVertexArray(M),e.bindBuffer(e.ARRAY_BUFFER,h.pos),e.enableVertexAttribArray(Y.aPos),e.vertexAttribPointer(Y.aPos,3,e.UNSIGNED_SHORT,!0,6,0),h.nor&&(e.bindBuffer(e.ARRAY_BUFFER,h.nor),e.enableVertexAttribArray(Y.aNor),e.vertexAttribPointer(Y.aNor,2,e.BYTE,!0,2,0)),h.col&&(e.bindBuffer(e.ARRAY_BUFFER,h.col),e.enableVertexAttribArray(Y.aColor),e.vertexAttribPointer(Y.aColor,3,e.UNSIGNED_BYTE,!0,4,0)),h.uv&&(e.bindBuffer(e.ARRAY_BUFFER,h.uv),e.enableVertexAttribArray(Y.aUv),e.vertexAttribPointer(Y.aUv,2,e.FLOAT,!1,8,0)),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,h.idx);let w=null,x=null;if(o.instances){w=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,w);for(let d=0;d<4;d++)e.enableVertexAttribArray(Y.aInst+d),e.vertexAttribPointer(Y.aInst+d,4,e.FLOAT,!1,64,d*16),e.vertexAttribDivisor(Y.aInst+d,1);o.instances.colors&&(x=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,x),e.enableVertexAttribArray(Y.aInstColor),e.vertexAttribPointer(Y.aInstColor,3,e.FLOAT,!1,12,0),e.vertexAttribDivisor(Y.aInstColor,1))}c={geo:o.geo,vao:M,inst:w,color:x},$.set(o,c)}return o.instances&&(e.bindVertexArray(c.vao),e.bindBuffer(e.ARRAY_BUFFER,c.inst),e.bufferData(e.ARRAY_BUFFER,o.instances.matrices,e.DYNAMIC_DRAW),c.color&&o.instances.colors&&(e.bindBuffer(e.ARRAY_BUFFER,c.color),e.bufferData(e.ARRAY_BUFFER,o.instances.colors,e.DYNAMIC_DRAW)),o.cast&&!o.lazyShadow&&(C=!0)),o.dirty=!1,c.vao}let z=U(),H=U(),Ee=U(),xe=U(),se=U(),ot=U(),Ae=new Float32Array(24),g=new Float32Array(24),D=[0,0,0],Z={bias:0,normalBias:0,radius:1},nt=[1,0,0],ce=[.64,.66,.82],at=[0,1,0];function Fe(o){Z=o;let c=Ie(U(),qe(U(),o.position,o.target)),h=ft(U(),o.camera.left,o.camera.right,o.camera.top,o.camera.bottom,o.camera.near,o.camera.far);he(xe,h,c),jr(xe,g);let M=o.position[0]-o.target[0],w=o.position[1]-o.target[1],x=o.position[2]-o.target[2],d=Math.hypot(M,w,x)||1;at=[M/d,w/d,x/d],he(se,new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),xe),_(o.size),C=!0}let Ge=new Map,me=o=>o.slot===!0,Re=new Map,We=e.getExtension("EXT_texture_filter_anisotropic");function _t(o,c,h=1){let M=Re.get(o),w=!M;M||Re.set(o,M=e.createTexture()),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,M),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.SRGB8_ALPHA8,e.RGBA,e.UNSIGNED_BYTE,c),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),w&&(e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),We&&h>1&&e.texParameterf(e.TEXTURE_2D,We.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(h,e.getParameter(We.MAX_TEXTURE_MAX_ANISOTROPY_EXT))))}function st(o){let c=Re.get(o);c&&(e.deleteTexture(c),Re.delete(o))}function Ye(o){if(me(o))return Re.get(o)??null;let c=Ge.get(o);return c||(c=e.createTexture(),e.bindTexture(e.TEXTURE_2D,c),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,o),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),Ge.set(o,c),c)}let de=o=>o.k==="basic"&&!!o.alphaTest&&!!o.map,it=1,ke=1,ue={last:0,shadow:0,seen:0,live:0};function Lt(o,c){e.uniform3f(o.u("uQMin"),c.min[0],c.min[1],c.min[2]),e.uniform3f(o.u("uQScale"),c.max[0]-c.min[0],c.max[1]-c.min[1],c.max[2]-c.min[2])}function Me(o,c){e.bindVertexArray(G(o)),e.uniformMatrix4fv(c.u("uModel"),!1,o.model),Lt(c,o.geo);let h=o.geo.big?e.UNSIGNED_INT:e.UNSIGNED_SHORT;o.instances?e.drawElementsInstanced(e.TRIANGLES,o.geo.i,h,0,o.instances.count):o.range?e.drawElements(e.TRIANGLES,o.range.count,h,o.range.start*(o.geo.big?4:2)):e.drawElements(e.TRIANGLES,o.geo.i,h,0),ue.last++}function dr(o){ue.last=0,ue.shadow=0;let c=o.filter(d=>d.visible!==!1&&(!d.instances||d.instances.count>0));jr(he(ot,H,z),Ae);let h=c.filter(d=>sr(Ae,d));if(ue.seen=h.length,ue.live=c.length,c.forEach(G),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),C&&k){e.bindFramebuffer(e.FRAMEBUFFER,k),e.viewport(0,0,E,E),e.clear(e.DEPTH_BUFFER_BIT),e.cullFace(e.FRONT);for(let d of[!1,!0]){let l=d?i.depthInst:i.depth;e.useProgram(l.program),e.uniformMatrix4fv(l.u("uLightViewProj"),!1,xe);for(let y of c)y.cast&&!!y.instances===d&&!de(y.mat)&&sr(g,y)&&(y.castBoth&&e.disable(e.CULL_FACE),Me(y,l),y.castBoth&&e.enable(e.CULL_FACE))}for(let d of c){if(!d.cast||!de(d.mat)||!sr(g,d))continue;let l=p("depthUv",d.instances?["INSTANCED"]:[]);e.useProgram(l.program),e.uniformMatrix4fv(l.u("uLightViewProj"),!1,xe),e.uniform1f(l.u("uAlphaTest"),d.mat.alphaTest),e.uniform1f(l.u("uOpacity"),d.mat.opacity??1),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,Ye(d.mat.map)),e.uniform1i(l.u("uMap"),1),Me(d,l)}e.bindFramebuffer(e.FRAMEBUFFER,null),C=!1,ue.shadow=ue.last}e.viewport(0,0,it,ke),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.cullFace(e.BACK),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,T);for(let[d,l]of[[!1,!1],[!0,!1],[!1,!0],[!0,!0]]){let y=l?d?i.toonFlatInst:i.toonFlat:d?i.toonInst:i.toon;if(h.some(S=>S.mat.k==="toon"&&!!S.instances===d&&!!S.geo.flat===l)){e.useProgram(y.program),e.uniformMatrix4fv(y.u("uView"),!1,z),e.uniformMatrix4fv(y.u("uProj"),!1,H),e.uniformMatrix4fv(y.u("uShadowMatrix"),!1,se),e.uniform3f(y.u("uCameraPos"),...D),e.uniform1f(y.u("uNormalBias"),Z.normalBias),e.uniform3f(y.u("uSideRight"),...nt),e.uniform3f(y.u("uShadow"),...ce),e.uniform1i(y.u("uShadowMap"),0),e.uniform2f(y.u("uShadowMapSize"),E,E),e.uniform1f(y.u("uShadowBias"),Z.bias),e.uniform1f(y.u("uShadowRadius"),Z.radius),r&&e.uniform1f(y.u("uFocus"),u),d&&e.vertexAttrib3f(Y.aInstColor,1,1,1),e.vertexAttrib3f(Y.aColor,1,1,1);for(let S of h){if(S.mat.k!=="toon"||!!S.instances!==d||!!S.geo.flat!==l)continue;let L=S.mat;e.uniform3f(y.u("uTop"),...L.top),e.uniform3f(y.u("uLeft"),...L.left),e.uniform3f(y.u("uRight"),...L.right),e.uniform1f(y.u("uBrick"),L.brick),e.uniform1f(y.u("uAO"),L.ao),e.uniform1f(y.u("uAOBase"),L.aoBase),e.uniform1f(y.u("uCrack"),L.crack),e.uniform1f(y.u("uShade"),L.shade),e.uniform1f(y.u("uTint"),L.tint),e.uniform3f(y.u("uPane"),...L.pane),e.uniform3f(y.u("uHole"),...L.hole),e.uniform1f(y.u("uDepth"),L.depth),e.uniform4f(y.u("uChecker"),...L.checker??[0,0,0,0]),e.uniform1f(y.u("uReceive"),S.receive?1:0),r&&e.uniform1f(y.u("uFlash"),L.flash??0),L.double&&e.disable(e.CULL_FACE),Me(S,y),L.double&&e.enable(e.CULL_FACE)}}}let M=d=>{let l=d.mat,y=[...d.instances?["INSTANCED"]:[]],S;l.k==="custom"?S=v(l,y):l.k==="rim"?S=p("rim",y):l.k==="lambert"?S=p("lambert",[...y,...d.geo.flat?["FLAT"]:[],...l.map?["MAP"]:[],...l.map&&me(l.map)?["SLOT"]:[],...I?["SCENIC"]:[],...l.checker?["CHECKER"]:[]]):l.tint?S=p("basicTint",[...y,"TINT"]):l.map&&d.geo.arrays?.uv?S=p("basicUv",[...y,"MAP","UV",...me(l.map)?["SLOT"]:[],...l.alphaTest?["ALPHATEST"]:[],...l.opaque?["OPAQUE"]:[]]):S=l.map?i.basicMap:d.instances?i.basicInst:i.basic,e.useProgram(S.program),e.uniformMatrix4fv(S.u("uView"),!1,z),e.uniformMatrix4fv(S.u("uProj"),!1,H),l.k==="custom"?(R(S,l.uniforms),l.shadow&&(e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,T),e.uniform1i(S.u("uShadowMap"),0),e.uniformMatrix4fv(S.u("uShadowMatrix"),!1,se),e.uniform1f(S.u("uNormalBias"),Z.normalBias),e.uniform2f(S.u("uShadowMapSize"),E,E),e.uniform1f(S.u("uShadowBias"),Z.bias),e.uniform1f(S.u("uShadowRadius"),Z.radius),e.uniform1f(S.u("uReceive"),d.receive?1:0))):l.k!=="rim"&&(e.uniform3f(S.u("uColor"),...l.color),e.uniform1f(S.u("uOpacity"),l.opacity??1),l.map&&(e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,Ye(l.map)),e.uniform1i(S.u("uMap"),1)),l.k==="basic"&&l.alphaTest&&e.uniform1f(S.u("uAlphaTest"),l.alphaTest)),l.k==="lambert"&&(e.uniform3f(S.u("uSky"),...O.sky),e.uniform3f(S.u("uGround"),...O.ground),e.uniform1f(S.u("uHemi"),O.intensity),e.uniform3f(S.u("uSunDir"),...at),e.uniform1f(S.u("uSun"),F),e.uniformMatrix4fv(S.u("uShadowMatrix"),!1,se),e.uniform1f(S.u("uNormalBias"),Z.normalBias),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,T),e.uniform1i(S.u("uShadowMap"),0),e.uniform2f(S.u("uShadowMapSize"),E,E),e.uniform1f(S.u("uShadowBias"),Z.bias),e.uniform1f(S.u("uShadowRadius"),Z.radius),e.uniform1f(S.u("uReceive"),d.receive?1:0),d.instances&&e.vertexAttrib3f(Y.aInstColor,1,1,1),l.checker&&(e.uniform3f(S.u("uChecker"),...l.checker.color),e.uniform3f(S.u("uCell"),...l.checker.cell)),I&&(e.vertexAttrib3f(Y.aColor,1,1,1),e.uniform3f(S.u("uSunColor"),...I.sun),e.uniform3f(S.u("uFillDir"),...I.fill.dir),e.uniform3f(S.u("uFillColor"),...I.fill.color),e.uniform3f(S.u("uFog"),...I.fog.color),e.uniform2f(S.u("uFogRange"),I.fog.near,I.fog.far))),(l.k==="custom"||l.k==="basic"&&l.tint)&&(e.vertexAttrib3f(Y.aColor,1,1,1),e.vertexAttrib3f(Y.aInstColor,1,1,1)),l.k!=="rim"&&l.double?e.disable(e.CULL_FACE):e.enable(e.CULL_FACE),Me(d,S)},w=d=>d.k!=="toon"&&!!d.transparent&&(d.k==="rim"||d.k==="custom"||(d.opacity??1)>.001);for(let d of h)d.mat.k!=="toon"&&!d.mat.transparent&&M(d);let x=h.filter(d=>w(d.mat));if(x.length){let d=l=>(l.model[12]-D[0])**2+(l.model[13]-D[1])**2+(l.model[14]-D[2])**2;x.sort((l,y)=>(l.order??0)-(y.order??0)||d(y)-d(l)),e.enable(e.BLEND),e.depthMask(!1);for(let l of x){"blend"in l.mat&&l.mat.blend==="add"?e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE):e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);let y=l.mat.k==="basic"&&l.mat.noDepth,S=l.mat.k==="basic"&&l.mat.depthOnly;y&&e.disable(e.DEPTH_TEST),S&&(e.colorMask(!1,!1,!1,!1),e.depthMask(!0),e.depthFunc(e.LEQUAL)),M(l),S&&(e.colorMask(!0,!0,!0,!0),e.depthMask(!1)),y&&e.enable(e.DEPTH_TEST)}e.depthMask(!0),e.depthFunc(e.LESS),e.disable(e.BLEND)}e.enable(e.CULL_FACE),e.bindVertexArray(null)}return{gl:e,programs:i,shadersReady:A,checkShaders:()=>Object.values(i).forEach(o=>o.check()),drawCalls:ue,setBody(o,c){Q=o,q=c},setLight:Fe,setLook(o){nt=o.sideRight,ce=o.shadowColor},setFocus(o){u=o},setLights(o){O={sky:o.sky,ground:o.ground,intensity:o.hemi},F=o.sun},setScenic(o){I=o},moveLight(o){Fe({...o,size:E})},warmCustom(o,c=!1){v(o,c?["INSTANCED"]:[])},warm(o){for(let c of o)p(c.kind,c.defines)},setCamera(o,c){Ee.set(o),Ie(z,o),H.set(c),D=[o[12],o[13],o[14]]},setSize(o,c){it=o,ke=c},setTexture:_t,freeTexture:st,freeGeo:ae,setShadowSize:_,invalidateShadow(){C=!0},render:dr,dispose(){Object.values(i).forEach(o=>e.deleteProgram(o.program)),e.getExtension("WEBGL_lose_context")?.loseContext()}}}function $r(e){let t=self,r={},n=null,a=!1,s=!1,u=!1,f=!1,i={ctx:t,marks:r,slow:1,mark:T=>{r[T]=performance.timeOrigin+performance.now()},spin(T){if(i.slow<=1)return;let k=performance.now()+(performance.now()-T)*(i.slow-1);for(;performance.now()<k;);},async body(T){return(await fetch(T.url,{priority:"high"})).body},complete(T){u||(u=!0,i.mark("complete"),t.postMessage({type:"complete",marks:r,...T}))},fail(T){f||(f=!0,t.postMessage({type:"fail",error:String(T?.stack??T)}))}};function m(T){let k=performance.now();i.mark("canvas");let C=T.canvas,_=C.getContext("webgl2",ar);if(!_)return i.fail("\u62FF\u4E0D\u5230 WebGL2");if(C.addEventListener("webglcontextlost",B=>{B.preventDefault(),a=!0,t.postMessage({type:"fail",error:"webglcontextlost"})}),e.size(C,T),t.firstFrame)return b(_,C,T);_.clearColor(0,0,0,0),_.clear(_.COLOR_BUFFER_BIT),i.spin(k),requestAnimationFrame(()=>{let B=new MessageChannel;B.port1.onmessage=()=>{B.port1.close(),b(_,C,T)},B.port2.postMessage(null)})}function b(T,k,C){if(a)return;let _=performance.now();try{n=Qr(T,{haze:e.haze}),e.canvas(n,k,C)}catch(B){return a=!0,i.fail(B)}i.spin(_),requestAnimationFrame(E)}let p=0,v=0,R=0,A=0,O=0,F=0;function I(T){if(F&&(v=Math.max(v,T-F)),F=T,R++,A+=n?.drawCalls.last??0,O+=n?.drawCalls.shadow??0,T-p<1e3)return;let k=n?.drawCalls;t.postMessage({type:"stats",maxGap:Math.round(v),frames:R,draws:k?.last??0,drawsAvg:Math.round(A/R),shadowAvg:Math.round(O/R),seen:k?.seen??0,live:k?.live??0}),p=T,v=0,R=0,A=0,O=0}function E(T){if(a||!n)return;requestAnimationFrame(E),I(T);let k=performance.now(),C;try{C=e.frame(T,n)}catch(_){return a=!0,i.fail(_)}i.spin(k),C!==!1&&!s&&(s=!0,i.mark("drawn"),t.postMessage({type:"drawn",marks:r,drawCalls:n.drawCalls.last}))}return t.onmessage=({data:T})=>{T.type==="init"?(i.mark("start"),i.slow=T.slow||1,Promise.resolve(e.init(T)).catch(k=>i.fail(k))):T.type==="canvas"?m(T):T.type==="dispose"?(a=!0,e.dispose?.(),n?.dispose(),t.close()):e.message?.(T)},i}var re=e=>[1,3,5].map(t=>{let r=parseInt(e.slice(t,t+2),16)/255;return r<=.04045?r/12.92:((r+.055)/1.055)**2.4}),Ao=[1,1,1],ir=new Map;function Ro(e){return e.k==="box"?{key:"box",size:e.size,make:()=>Dr(1,1,1)}:e.k==="ico"?{key:"ico",size:[e.r,e.r,e.r],make:Gr}:e.k==="cylinder"?{key:`cylinder${Math.round(e.top/e.bottom*1e4)/1e4}|${e.seg}`,size:[e.bottom,e.h,e.bottom],make:()=>Nr(e.top/e.bottom,1,1,e.seg)}:null}function ko(e,t,r){let n=ir.get(e);n||(n={free:[],room:0,draw:{geo:tt(t()),mat:{k:"lambert",color:Ao},model:U(),cast:r,receive:!0,instances:{count:0,matrices:new Float32Array(0),colors:new Float32Array(0)}}},ir.set(e,n));let a=n.draw.instances,s=n.free.pop()??a.count++;if(s>=n.room){n.room=Math.max(32,n.room*2);let{matrices:u,colors:f}=a;(a.matrices=new Float32Array(n.room*16)).set(u),(a.colors=new Float32Array(n.room*3)).set(f)}return{batch:n,slot:s}}var rt=[-16,-.6,-13],Tt=[32,3.4,26],Et=new Map;function Co(e,t){let r=Et.get(e);if(!r){let a={v:0,i:0,min:rt,max:[rt[0]+Tt[0],rt[1]+Tt[1],rt[2]+Tt[2]],big:!1,flat:!0,pos:0,nor:-1,idx:0,version:0,arrays:{pos:new Uint16Array(0),nor:null,idx:Uint16Array.from({length:65535},(s,u)=>u)}};r={pos:new Uint16Array(0),used:0,draw:{geo:a,mat:{k:"lambert",color:re(e)},model:U(),cast:!0,receive:!0}},Et.set(e,r)}let n=r.used;if(r.used+=t,r.used*3>r.pos.length){let a=new Uint16Array(Math.max(r.used*3,r.pos.length*2));a.set(r.pos),r.pos=a}return r.draw.geo.v=r.draw.geo.i=r.used,{batch:r,start:n}}var Po=Wr().map(Math.fround);function _o(e){if(e.k==="slab")return Yr(e.points,e.height,Gt.thickness,Gt.size);if(e.k!=="bumpy")throw new Error("\u4E0D\u662F\u77F3\u982D");let t=[...Po];for(let r=0;r<t.length;r+=3){let n=xr(t[r],t[r+1],t[r+2],e.salt);for(let a=0;a<3;a++)t[r+a]*=n*e.size[a]}return t}var ve=class{constructor(t,r=!0){this.last=new Float32Array(16).fill(NaN);this.world=U();this.items=t.map(n=>{let a=Ro(n.shape);if(a){let i=ko(r?a.key:`${a.key}|no-shadow`,a.make,r),m=a.size.map((b,p)=>b*n.s[p]);return i.batch.draw.instances.colors.set(re(n.color),i.slot*3),{...i,local:mt(U(),n.p,lt(n.r),m)}}let s=_o(n.shape),u=mt(U(),n.p,lt(n.r),n.s),f=new Float32Array(s.length);for(let i=0;i<s.length;i+=3)for(let m=0;m<3;m++)f[i+m]=u[m]*s[i]+u[4+m]*s[i+1]+u[8+m]*s[i+2]+u[12+m];return{...Co(n.color,s.length/3),at:f}})}place(t,r,n){let a=mt(this.world,t,r,typeof n=="number"?[n,n,n]:n);if(!a.every((s,u)=>s===this.last[u])){this.last.set(a);for(let s of this.items){if("slot"in s){let b=s.slot*16;he(s.batch.draw.instances.matrices.subarray(b,b+16),a,s.local),s.batch.draw.dirty=!0;continue}let{batch:u,at:f,start:i}=s,{pos:m}=u;for(let b=0;b<f.length;b+=3)for(let p=0;p<3;p++)m[i*3+b+p]=Math.round((a[p]*f[b]+a[4+p]*f[b+1]+a[8+p]*f[b+2]+a[12+p]-rt[p])/Tt[p]*65535);u.draw.geo.version++,cr=!0}}}remove(){this.place([0,0,0],[0,0,0,1],0);for(let t of this.items)"slot"in t&&t.batch.free.push(t.slot);this.items=[]}},cr=!1;function Kr(){for(let e of Et.values())e.used=0}function Zr(){let e=cr,t=[...ir.values()].map(r=>r.draw);for(let r of Et.values())r.used&&(r.draw.geo.arrays.pos=r.pos.subarray(0,r.used*3),t.push(r.draw));return cr=!1,{list:t,shadow:e}}var Lo=[0,0,0,1],Fo=(e,t)=>e.map(r=>r*t),mr={geo:{...tt([-100,0,-99.5,-100,0,100.5,100,0,100.5,-100,0,-99.5,100,0,100.5,100,0,-99.5]),flat:!1},mat:{k:"lambert",color:re(J.ground.dark),checker:{color:re(J.ground.light),cell:[1,0,.5]}},model:U(),cast:!1,receive:!0};mr.geo.arrays.nor=new Int8Array(Array.from({length:6},()=>[0,127]).flat());var Pt={k:"custom",vs:`#version 300 es
precision highp float;
${ye}
out float vY;
void main() { vec2 p = (uQMin + aPos.xyz * uQScale).xy; vY = p.y * 0.5 + 0.5; gl_Position = vec4(p, 0.9999999, 1.0); }`,fs:`#version 300 es
precision highp float;
uniform vec3 uA, uB, uC, uD; uniform float uShift;
in float vY; out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  float t = clamp((vY + uShift) * 4.0 - 0.5, 0.0, 3.0);
  fragColor = vec4(sRGB(mix(mix(mix(uA, uB, min(t, 1.0)), uC, clamp(t - 1.0, 0.0, 1.0)), uD, clamp(t - 2.0, 0.0, 1.0))), 1.0);
}`,uniforms:{...Object.fromEntries(J.sky.map((e,t)=>[`u${"ABCD"[t]}`,re(e)])),uShift:0}},Io={geo:tt([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),mat:Pt,model:U(),cast:!1,receive:!1},ro=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255),oo=ro(J.sky[0]),Ve=new Map,kt=new Map,Ct=new Map,At=[],ur=[],Jr=(e,t)=>{let r=new ve(e);return r.place(t?.toArray()??[0,0,0],Lo,1),r},Oo={clear(){for(let e of[...Ve.values(),...At,...ur])e.remove();Ve.clear(),At.length=0,ur=[],Kr()},theme(e){Object.assign(mr.mat,{color:re(e.ground.dark),checker:{color:re(e.ground.light),cell:[1,0,.5]}}),e.sky.forEach((t,r)=>{Pt.uniforms[`u${"ABCD"[r]}`]=re(t)}),oo=ro(e.sky[0])},tool:(e,t)=>{Ct.set(e,new ve(t,!1))},untool(e){Ct.get(e)?.remove(),Ct.delete(e)},plant:(e,t)=>{Ve.set(e,new ve(t))},unplant(e){Ve.get(e)?.remove(),Ve.delete(e)},fixed:(e,t)=>{ur.push(Jr(e,t))},rail:e=>{At.push(Jr(e))},trimRails:e=>At.splice(e).forEach(t=>t.remove()),chip:e=>{kt.set(e,new ve([{shape:{k:"box",size:[e.size,e.size,e.size]},color:e.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}]))},unchip(e){kt.get(e)?.remove(),kt.delete(e)}},Rt=(e,t)=>e.place(t.position.toArray(),t.quaternion,t.visible?t.scale:0),oe,no,ao,le=gr(),fr=null,lr={top:0,right:0,bottom:0,left:0},eo="",so=!1;function zo(){if(so&&!fr)return;let{width:e,height:t}=le.current,r={width:e,height:t,play:fr??{left:0,top:0,width:e},insets:lr};eo!==(eo=JSON.stringify(r))&&oe.resize(r)}var to="";function Uo(e,t){if(!oe||!le.current)return!1;le.watch(e),zo();let r=oe.frame(e);for(let[p,v]of Ve)Rt(v,p);for(let[p,v]of Ct)Rt(v,p);no.forEach((p,v)=>Rt(p,oe.train[v])),ao.forEach((p,v)=>Rt(p,oe.puffs[v]));for(let[p,v]of kt)v.place(p.position.toArray(),ie([1,0,0],p.turn),1);let{center:n,reach:a}=oe.sun,s=`${n.toArray()}|${a}`;if(s!==to){to=s;let p=a*tr.tall;t.moveLight({position:n.clone().add(tr.offset).toArray(),target:n.toArray(),camera:{left:-a,right:a,top:p,bottom:-p,near:.5,far:500},bias:0,normalBias:J.sun.normalBias,radius:1})}let{fill:u}=oe,{near:f,far:i}=r?{near:xt(r).fogNear,far:xt(r).fogFar}:{near:1e3,far:2e3};if(t.setScenic({sun:re(J.sun.color),fill:{dir:u.position.clone().sub(u.target).normalize().toArray(),color:Fo(re(J.fill),u.intensity)},fog:{color:oo,near:f,far:i}}),r){let{width:p,height:v,x:R,y:A}=oe.window,{near:O,far:F}=xt(r),I=le.current,E=be(r),T=qe(U(),E.toArray(),r.look.toArray()),k=br(U(),{fov:r.fov,aspect:p/v,near:O,far:F,view:{fullWidth:p,fullHeight:v,offsetX:R,offsetY:A,width:I.width,height:I.height}});t.setCamera(T,k);let C=Math.hypot(T[8],T[10]),_=he(U(),k,Ie(U(),T)),B=yr(_,[E.x-T[8]/C*1e4,E.y,E.z-T[10]/C*1e4]);Pt.uniforms.uShift=.375-(B[1]+1)/2}else{let{left:p,right:v,top:R,bottom:A}=oe.ortho;t.setCamera(qe(U(),Ze.eye.toArray(),Ze.look.toArray()),ft(U(),p,v,R,A,Ze.near,Ze.far))}let{list:m,shadow:b}=Zr();b&&t.invalidateShadow(),t.render([...m,mr,...r?[Io]:[]]),io.complete({drawCalls:t.drawCalls.last})}var io=$r({init(e){le.start(e),oe=_r(Oo,{reducedMotion:e.reducedMotion,now:()=>performance.now()}),no=Tr().map(t=>new ve(t)),ao=oe.puffs.map(()=>new ve([{shape:{k:"ico",r:Ht.r},color:Ht.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}],!1)),oe.sync(e.game,{stepMs:1,fresh:!0,scene:"ready"}),io.mark("built")},size(e,t){let r=t;r.insets&&(lr=r.insets),so=!!r.hidden,le.size(r),le.attach(e,null)},canvas(e,t){e.setLights({sky:re(J.hemi.sky),ground:re(J.hemi.ground),hemi:J.hemi.intensity,sun:J.sun.intensity}),e.setShadowSize(J.sun.shadow),le.shadow(J.sun.shadow),le.attach(t,e),e.warm([["FLAT","SCENIC"],["INSTANCED","FLAT","SCENIC"],["SCENIC","CHECKER"]].map(r=>({kind:"lambert",defines:r}))),e.warmCustom(Pt)},frame:Uo,message(e){if(e.type==="resize"){let t=e;t.insets&&(lr=t.insets),le.size(t)}else if(e.type==="play"){let{left:t,top:r,width:n}=e;fr={left:t,top:r,width:n}}else if(e.type==="sync"){let{game:t,...r}=e;oe.sync(t,r)}}});})();
