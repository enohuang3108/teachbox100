"use strict";(()=>{var D=(e=new Float32Array(16))=>(e.fill(0),e[0]=e[5]=e[10]=e[15]=1,e);function ye(e,t,r){let o=new Float32Array(16);for(let n=0;n<4;n++)for(let a=0;a<4;a++)o[n*4+a]=t[a]*r[n*4]+t[4+a]*r[n*4+1]+t[8+a]*r[n*4+2]+t[12+a]*r[n*4+3];return e.set(o),e}function _e(e,t){let[r,o,n,a,i,l,c,f,p,d,b,R,S,O,_,B]=Array.from(t),E=r*l-o*i,v=r*c-n*i,T=r*f-a*i,z=o*c-n*l,F=o*f-a*l,H=n*f-a*c,ae=p*O-d*S,Z=p*_-b*S,Q=p*B-R*S,J=d*_-b*O,W=d*B-R*O,ie=b*B-R*_,g=1/(E*ie-v*W+T*J+z*Q-F*Z+H*ae);return e[0]=(l*ie-c*W+f*J)*g,e[1]=(n*W-o*ie-a*J)*g,e[2]=(O*H-_*F+B*z)*g,e[3]=(b*F-d*H-R*z)*g,e[4]=(c*Q-i*ie-f*Z)*g,e[5]=(r*ie-n*Q+a*Z)*g,e[6]=(_*T-S*H-B*v)*g,e[7]=(p*H-b*T+R*v)*g,e[8]=(i*W-l*Q+f*ae)*g,e[9]=(o*Q-r*W-a*ae)*g,e[10]=(S*F-O*T+B*E)*g,e[11]=(d*T-p*F-R*E)*g,e[12]=(l*Z-i*J-c*ae)*g,e[13]=(r*J-o*Z+n*ae)*g,e[14]=(O*v-S*z-_*E)*g,e[15]=(p*z-d*v+b*E)*g,e}function Ue(e,t,r,o=[0,1,0]){let n=t[0]-r[0],a=t[1]-r[1],i=t[2]-r[2],l=Math.hypot(n,a,i)||1;n/=l,a/=l,i/=l;let c=o[1]*i-o[2]*a,f=o[2]*n-o[0]*i,p=o[0]*a-o[1]*n;l=Math.hypot(c,f,p),l<1e-8&&(i+=1e-4,c=o[1]*i-o[2]*a,f=o[2]*n-o[0]*i,p=o[0]*a-o[1]*n,l=Math.hypot(c,f,p)),c/=l,f/=l,p/=l;let d=a*p-i*f,b=i*c-n*p,R=n*f-a*c;return e.set([c,f,p,0,d,b,R,0,n,a,i,0,t[0],t[1],t[2],1]),e}function Gr(e,t,r,o,n,a,i){let l=2*a/(r-t),c=2*a/(o-n),f=(r+t)/(r-t),p=(o+n)/(o-n),d=-(i+a)/(i-a),b=-2*i*a/(i-a);return e.set([l,0,0,0,0,c,0,0,f,p,d,-1,0,0,b,0]),e}function Zt(e,{fov:t,aspect:r,near:o,far:n,view:a}){let i=o*Math.tan(Math.PI/180*.5*t),l=2*i,c=r*l,f=-.5*c;return a&&(f+=a.offsetX*c/a.fullWidth,i-=a.offsetY*l/a.fullHeight,c*=a.width/a.fullWidth,l*=a.height/a.fullHeight),Gr(e,f,f+c,i,i-l,o,n)}function ot(e,t,r,o,n,a,i){let l=1/(r-t),c=1/(o-n),f=1/(i-a);return e.set([2*l,0,0,0,0,2*c,0,0,0,0,-2*f,0,-(r+t)*l,-(o+n)*c,-(i+a)*f,1]),e}function Jt(e,[t,r,o],n=1){let a=n?1/(e[3]*t+e[7]*r+e[11]*o+e[15]):1;return[(e[0]*t+e[4]*r+e[8]*o+e[12]*n)*a,(e[1]*t+e[5]*r+e[9]*o+e[13]*n)*a,(e[2]*t+e[6]*r+e[10]*o+e[14]*n)*a]}function nt([e,t,r]){let o=Math.cos(e/2),n=Math.cos(t/2),a=Math.cos(r/2),i=Math.sin(e/2),l=Math.sin(t/2),c=Math.sin(r/2);return[i*n*a+o*l*c,o*l*a-i*n*c,o*n*c+i*l*a,o*n*a-i*l*c]}function at(e,t,r,o){let[n,a,i,l]=r,c=n+n,f=a+a,p=i+i,d=n*c,b=n*f,R=n*p,S=a*f,O=a*p,_=i*p,B=l*c,E=l*f,v=l*p;return e.set([(1-(S+_))*o[0],(b+v)*o[0],(R-E)*o[0],0,(b-v)*o[1],(1-(d+_))*o[1],(O+B)*o[1],0,(R+E)*o[2],(O-B)*o[2],(1-(d+S))*o[2],0,t[0],t[1],t[2],1]),e}function we([e,t,r],o){let n=Math.sin(o/2);return[e*n,t*n,r*n,Math.cos(o/2)]}function Mt(e,t){let[r,o,n,a]=e,[i,l,c,f]=t;return[r*f+a*i+o*c-n*l,o*f+a*l+n*i-r*c,n*f+a*c+r*l-o*i,a*f-r*i-o*l-n*c]}function er([e,t,r],[o,n,a,i]){let l=2*(n*r-a*t),c=2*(a*e-o*r),f=2*(o*t-n*e);return[e+i*l+n*f-a*c,t+i*c+a*l-o*f,r+i*f+o*c-n*l]}var Fe=e=>`${e.x},${e.y}`,gr=(e,t)=>e.x===t.x&&e.y===t.y;var wt=[{x:1,y:3},{x:2,y:3}],St=e=>[{x:e.x,y:e.y-1},{x:e.x+1,y:e.y-1}];var At=(e,t)=>e.obstacles.find(r=>gr(r.cell,t));var te=class e{constructor(t=0,r=0,o=0){this.x=t;this.y=r;this.z=o}set(t,r,o){return this.x=t,this.y=r,this.z=o,this}setY(t){return this.y=t,this}clone(){return new e(this.x,this.y,this.z)}copy(t){return this.set(t.x,t.y,t.z)}add(t){return this.set(this.x+t.x,this.y+t.y,this.z+t.z)}sub(t){return this.set(this.x-t.x,this.y-t.y,this.z-t.z)}addScaledVector(t,r){return this.set(this.x+t.x*r,this.y+t.y*r,this.z+t.z*r)}multiplyScalar(t){return this.set(this.x*t,this.y*t,this.z*t)}lerp(t,r){return this.set(this.x+(t.x-this.x)*r,this.y+(t.y-this.y)*r,this.z+(t.z-this.z)*r)}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.lengthSq())}normalize(){return this.multiplyScalar(1/(this.length()||1))}distanceTo(t){return Math.sqrt((this.x-t.x)**2+(this.y-t.y)**2+(this.z-t.z)**2)}applyQuaternion(t){return this.set(...er([this.x,this.y,this.z],t))}toArray(){return[this.x,this.y,this.z]}},V=(e,t,r)=>new te(e,t,r);var kt={thickness:.07,size:.05};function tr(e,t,r,o){let[n,a,i]=[e,t,r].map(l=>Math.round(l*100));return .9+Math.abs(Math.sin(n*12.9+a*78.2+i*37.7+o)*43758.5)%1*.2}var Ie=({x:e,y:t})=>new te(e-17/2,0,t-8/2),it=7,Y=()=>(it=it*16807%2147483647)/2147483647,We=(e,t,r,o,n,a)=>{let i={shape:t,color:r,p:[o,n,a],r:[0,0,0],s:[1,1,1]};return e.push(i),i},K=(e,t,r,o,n,a,i,l)=>We(e,{k:"box",size:[t,r,o]},n,a,i,l),fe=(e,t,r,o,n,a,i,l,c=12)=>We(e,{k:"cylinder",top:t,bottom:r,h:o,seg:c},n,a,i,l),Se=e=>(e.r[1]=Y()*6,e),Rt=(e,t,r=0,o=0)=>{Se(fe(e,.09*t,.11*t,.4*t,"#9b6f4c",r,.2*t,o,6)),Se(fe(e,0,.46*t,.65*t,"#3f9a6c",r,.65*t,o,6)),Se(fe(e,0,.33*t,.55*t,"#4fb07c",r,1.02*t,o,6))},Et=(e,t,r,o,n,a)=>We(e,{k:"ico",r:t},r,o,n,a),qr=(e,t)=>{let r=Ie(t).add(V(Y()*.2-.1,0,Y()*.2-.1)),o=Y(),n=.7+Y()*.35;return o<.34?Rt(e,n):o<.62?(fe(e,.1*n,.13*n,.5*n,"#9b6f4c",0,.25*n,0,6),Se(Et(e,.42*n,"#62b56c",0,.78*n,0)),Se(Et(e,.26*n,"#7cc67a",.16*n,1.05*n,.05))):o<.8?(fe(e,.08*n,.1*n,.36*n,"#9b6f4c",0,.18*n,0,6),Se(Et(e,.32*n,"#4aa874",0,.86*n,0)).s[1]=1.8):(Rt(e,.72,-.18,-.12),Rt(e,.54,.22,.16)),r},Ct=(e,t,r,o)=>{let n=Y()*6.28;return Array.from({length:r},(a,i)=>{let l=n+(i+Y()*.6)/r*6.28,c=o*(.82+Y()*.3);return[e+Math.cos(l)*c,-(t+Math.sin(l)*c)]})},Tt=(e,t,r,o,n)=>We(e,{k:"slab",points:t,height:o},n,0,r,0),Yr=(e,t)=>{let r=.82+Y()*.36,o=Y()<.4;if(Y()<(t?.2:.5)){let l=Y()*6.28,c=.05+Y()*.09,f=Math.cos(l)*c,p=Math.sin(l)*c,d=.16+Y()*.16,b=.12+Y()*.12;return Tt(e,Ct(0,0,7,.48*r),.07,d,"#b9b1d4"),Tt(e,Ct(f,p,6,(.29+Y()*.07)*r),.15+d,b,"#d3cde9"),o&&Tt(e,Ct(f*1.6,p*1.6,5,.18*r),.22+d+b,.14,"#b9b1d4"),!0}let a=(o?.58:.52)*r,i=(o?.66+Y()*.2:.36+Y()*.14)*r;return Se(We(e,{k:"bumpy",salt:Y()*99,size:[a,i,a*.92]},"#b9b1d4",0,i*.55,0)),!1};function rr(e,t,r){it=1e3+e.id*97+e.cell.x*31+e.cell.y,Y();let o=[];if(e.kind==="tree")return{position:qr(o,e.cell),parts:o,layered:!1};let n=Yr(o,r);return{position:Ie(e.cell).add(t),parts:o,layered:n}}var Pt=(e,t)=>new te(t.x-e.x,0,t.y-e.y);function ut(e,t,r){let o=t>0?Pt(e[t-1],e[t]):Pt(e[0],e[1]),n=t<e.length-1?Pt(e[t],e[t+1]):o.clone(),a=Ie(e[t]),i=a.clone().addScaledVector(o,-.5),l=a.clone().addScaledVector(n,.5),c=i.clone().multiplyScalar((1-r)**2).addScaledVector(a,2*r*(1-r)).addScaledVector(l,r*r),f=a.clone().sub(i).multiplyScalar(1-r).add(l.sub(a).multiplyScalar(r)).normalize();return{position:c,heading:f}}function _t(e,t){let r=[],o=(n,a,i,l,c,f,p)=>{let{position:d,heading:b}=ut(e,t,n);K(r,a,i,l,c,d.x-b.z*f,p,d.z+b.x*f).r[1]=-Math.atan2(b.z,b.x)};for(let n of[.17,.5,.83])o(n,.13,.06,.72,"#a8744c",0,.04);for(let n of[-.22,.22])for(let a=0;a<6;a++)o((a+.5)/6,.2,.07,.08,"#3b4560",n,.1);return r}function Ft(e,t,r){let o=[];K(o,2,.18,.95,"#cdc6dd",0,.09,0),K(o,1.4,.7,.68,"#f5dcb0",0,.5,0);for(let[n,a]of[[-.21,-.5],[.21,.5]])K(o,1.62,.1,.54,t,0,1,n).r[0]=a;return K(o,.26,.4,.04,"#4a3028",-.3,.38,.35),K(o,.28,.22,.04,"#7fc4e8",.3,.57,.35),K(o,.06,1.3,.06,"#3b4560",.9,.83,.3),K(o,.42,.26,.04,r,1.14,1.33,.3),{position:Ie(e[0]).add(V(.5,0,0)),parts:o}}function or(){it=7;let e=t=>{let r=[];for(let o of[-.25,.25])for(let n of[-.3,.3])fe(r,.13,.13,.09,"#22203a",o,.27,n).r[0]=Math.PI/2;return t(r),r};return[e(t=>{K(t,.9,.16,.56,"#3b4560",0,.4,0),K(t,.4,.58,.58,"#e2583a",-.23,.76,0),K(t,.5,.1,.66,"#f2c14e",-.23,1.1,0),fe(t,.22,.22,.5,"#e2583a",.19,.68,0).r[2]=Math.PI/2,fe(t,.24,.24,.07,"#3b4560",.42,.68,0).r[2]=Math.PI/2,fe(t,.1,.1,.06,"#ffe9a8",.47,.7,0).r[2]=Math.PI/2,fe(t,.11,.08,.28,"#3b4560",.29,1.02,0),K(t,.1,.13,.45,"#f2c14e",.47,.42,0)}),e(t=>{K(t,.82,.14,.56,"#3b4560",0,.4,0),K(t,.76,.28,.54,"#4a86c9",0,.61,0);for(let[r,o]of[[-.14,.82],[.11,.82],[-.02,.99]])fe(t,.1,.1,.64,"#a8744c",0,o,r,8).r[2]=Math.PI/2}),e(t=>{K(t,.82,.14,.56,"#3b4560",0,.4,0),K(t,.76,.28,.54,"#f2c14e",0,.61,0);for(let r=0;r<5;r++)Se(K(t,.22,.19,.22,"#c9bfe4",-.2+Y()*.4,.83,-.12+Y()*.24))})]}var It={r:.2,color:"#ffffff"},oe={sky:["#d3ecea","#d3ecea","#a9d8e8","#7fc0e0"],hemi:{sky:"#ffffff",ground:"#9a96c8",intensity:1.9},sun:{color:"#fff4df",intensity:1.5,shadow:2048,normalBias:.03},fill:"#ffe9c9",ground:{light:"#80cba7",dark:"#76c29e"}};var zt=Math.PI/180,ve=e=>Math.max(0,Math.min(1,e)),Ge=e=>{let t=ve(e);return t*t*t*(t*(t*6-15)+10)},ge=e=>1-(1-ve(e))**3,ne=(e,t,r)=>e+(t-e)*r;function nr(e,t,r,o){let n=e.clone().sub(t),a=n.length(),i=Math.tan(r*zt/2)*Math.max(1,1.3/o);return{look:t.clone(),azimuth:Math.atan2(n.x,n.z),elevation:Math.asin(n.y/a),height:2*a*i,fov:2*Math.atan(i)/zt}}function Lt(e,t,r){let o=Math.atan2(Math.sin(t.azimuth-e.azimuth),Math.cos(t.azimuth-e.azimuth));return{look:e.look.clone().lerp(t.look,r),azimuth:e.azimuth+o*r,elevation:ne(e.elevation,t.elevation,r),height:e.height*(t.height/e.height)**r,fov:e.fov*(t.fov/e.fov)**r}}var lt=e=>e.height/2/Math.tan(e.fov*zt/2);function xe(e){let t=lt(e),r=Math.cos(e.elevation)*t;return new te(e.look.x+r*Math.sin(e.azimuth),e.look.y+Math.sin(e.elevation)*t,e.look.z+r*Math.cos(e.azimuth))}function ft(e){let t=lt(e);return{near:Math.max(.1,t-60),far:t+120,fogNear:t+14,fogFar:t+44}}var ar=36,Vt=Math.PI/180,ze=[{from:0,at:[-.3,.7,0],az:58,el:12,dist:5,open:.9},{from:0,at:[-.8,.75,-.3],az:12,el:14,dist:5.6,open:.9},{from:0,at:[.8,.5,0],az:-38,el:27,dist:8,open:.6},{from:.5,at:[0,.4,0],az:-50,el:30,dist:9.5,open:.45},{from:1,at:[.2,.7,-.6],az:-30,el:20,dist:7,open:.8},{from:1,at:[.5,.8,-.8],az:14,el:13,dist:5.6,open:.9},{from:1,at:[.3,.6,-.6],az:44,el:26,dist:7.5,open:.6},{from:.6,at:[0,0,0],az:24,el:44,dist:24,open:.3},{from:0,at:[1.6,.4,0],az:52,el:28,dist:9.5,open:.6}],ir=7,Hr=.2;function sr(e,t,r){let o=Math.max(1,1.25/r),n=l=>{let c=ze[(l%ze.length+ze.length)%ze.length],f=e.clone().lerp(t,c.from).add(new te(...c.at));return[f.x,f.y,f.z,c.az*Vt,c.el*Vt,Math.log(c.dist*o),c.open]},a=l=>{let c=Math.floor(l),f=l-c,[p,d,b,R]=[c-1,c,c+1,c+2].map(n),[S,O,_,B,E,v,T]=d.map((z,F)=>z+.5*f*(b[F]-p[F]+f*(2*p[F]-5*z+4*b[F]-R[F]+f*(3*(z-b[F])+R[F]-p[F]))));return{look:new te(S,O,_),azimuth:B,elevation:E,height:2*Math.exp(v)*Math.tan(ar*Vt/2),fov:ar,open:T}},i=null;return{at:a,advance:(l,c)=>{let f=a(l),p=a(l+.01),d=xe(f).distanceTo(xe(p))+f.look.distanceTo(p.look);return(l+c*Hr*.01*lt(f)/d)%ze.length},blocks:l=>{if(!i){i=[];for(let c=0;c<ze.length;c+=.08){let f=a(c);i.push({pose:f,eye:xe(f)})}}for(let{pose:c,eye:f}of i){let p=c.look.x-f.x,d=c.look.z-f.z,b=Math.max(0,Math.min(1,((l.x-f.x)*p+(l.z-f.z)*d)/(p*p+d*d)));if(b<c.open&&f.y+(c.look.y-f.y)*b<1.7&&Math.hypot(f.x+p*b-l.x,f.z+d*b-l.z)<1.1)return!0}return!1}}}var Ae=.93,me=-.17,Ce=9.9,qe=5.35,Ve=-.35,Vo=Ce/qe,Ot=Math.cos(me),Bt=Math.sin(me),Nt=Math.sin(Ae),Le=100/(2*Ce),Oo={width:`${18*Le}cqw`,height:`${9*Le}cqw`,left:`calc(50% - ${18*Le/2}cqw)`,top:`calc(50% - ${9*Le/2}cqw)`,transform:`translate(${Ve*Bt*Le}cqw, ${-Ve*Nt*Ot*Le}cqw) matrix(${Ot}, ${Nt*Bt}, ${-Bt}, ${Nt*Ot}, 0, 0)`};var Ye=1500,cr=e=>Math.min(8500,4500+e*280);var Dt=1.1,Qr=[0,0,0,1],ur=[0,1,0],Te=(e=new te)=>({position:e,quaternion:Qr,scale:1,visible:!0}),He={top:0,right:0,bottom:0,left:0},lr=Math.cos(Ae)*30,Qe={eye:V(lr*Math.sin(me),Math.sin(Ae)*30,Ve+lr*Math.cos(me)),look:V(0,0,Ve),near:.1,far:100},Ut={offset:V(-9,18,7),tall:.78};function fr(e,{reducedMotion:t,now:r}){let o={width:1,height:1},n={left:-Ce,right:Ce,top:qe,bottom:-qe},a={center:V(0,0,0),reach:18},i=(s,h)=>{a.center.copy(s),a.reach=h},l={intensity:0,position:V(0,1,0),target:V(0,0,0)},c=He,f=He,p=(s,h=1)=>{f={top:s.top*h,right:s.right*h,bottom:s.bottom*h,left:s.left*h};let{width:m,height:y}=d();return m/y},d=()=>({width:Math.max(1,o.width-f.left-f.right),height:Math.max(1,o.height-f.top-f.bottom),x:-f.left,y:-f.top}),b=null,R=0,S=[Te(),Te(),Te()],O=t?[]:[Te(),Te(),Te()],_=new Map,B=0,E=[],v="",T=0,z=0,F=0,H=0,ae=1,Z=[],Q="play",J=0,W=null,ie=null,g=He,pe="",Me={x:0,y:0},ue={from:0,ms:1},ee={solid:!1,tree:null,rock:null},q=1,Pe=!1,Ze=s=>{e.clear(),B=0,_=new Map;let h=new Map(s.obstacles.filter(m=>m.kind==="rock").map(m=>[Fe(m.cell),m]));for(let m of s.obstacles){let y=new te,w=!1;if(m.kind==="rock")for(let[j,$]of[[1,0],[-1,0],[0,1],[0,-1]]){let se=h.get(Fe({x:m.cell.x+j,y:m.cell.y+$}));if(!se)continue;let et=(m.id*se.id+m.id+se.id)%5<3;y.addScaledVector(V(j,0,$),et?.15:-.07),w||=!!_.get(se.id)?.layered}let{position:A,parts:k,layered:C}=rr(m,y,w),I={...Te(A),id:m.id,layered:C,shown:1,debris:m.kind==="tree"?"#e0b07c":"#cfc8e6"};_.set(m.id,I),e.plant(I,k)}for(let{position:m,parts:y}of[Ft(wt,"#3f6fc4","#f2c14e"),Ft(St(s.goal),"#e2583a","#e2583a")])e.fixed(y,m);for(let m of[0,1])e.fixed(_t([s.goal,{x:s.goal.x+1,y:s.goal.y}],m),new te);E=[],T=z=F=s.head},be=(s,h,m=10)=>{for(let y=0;y<m;y++){let w=.07+Math.random()*.09,A=()=>Math.random()*.5-.25,k={size:w,color:h,turn:0,age:0,position:V(s.x+A(),.4+A(),s.z+A()),velocity:V(Math.random()*4-2,2+Math.random()*2.5,Math.random()*4-2)};Z.push(k),e.chip(k)}},Je=(s,h)=>{let m=`${Fe(s.goal)}`;(h.fresh||m!==v)&&(v=m,Ze(s));let y=new Set(s.obstacles.map(w=>w.id));if(_.forEach((w,A)=>{y.has(A)||(t||be(w.position,w.debris),e.unplant(w),_.delete(A))}),s.path.length!==E.length){let w=Math.max(0,E.length-1);B>w&&e.trimRails(B=w),E=s.path;for(let A=w;A<E.length;A++)e.rail(_t(E,A)),B++}if(s.head!==F&&(z=T,F=s.head,H=r(),ae=h.stepMs),(h.fresh||h.scene!==Q)&&(ie=h.fresh?null:W??De(),g=f,b=null,R=0,Q=h.scene,J=r(),pe="",Pe=!1,Me=s.goal,ue={from:T,ms:cr(E.length-1-s.head)},Q==="crash")){let w=E[E.length-2],A=E[E.length-1],k={x:2*A.x-w.x,y:2*A.y-w.y},C=At(s,k),I=(C&&_.get(C.id))??null,j=[...wt,...St(s.goal)].some(rt=>Fe(rt)===Fe(k));ee={solid:!!C||j,tree:C?.kind==="tree"?I:null,rock:C?.kind==="rock"?I:null};let $=A.x-w.x,se=A.y-w.y,et=rt=>[0,1,2].filter(Kt=>At(s,{x:A.x+$*Kt-se*rt,y:A.y+se*Kt+$*rt})).length,tt=se*9+$*7>0?1:-1;q=et(tt)<=et(-tt)?tt:-tt}},Ne=(s,h)=>{let m=Math.max(-.4,Math.min(E.length-.6,h)),y=Math.max(0,Math.min(E.length-1,Math.round(m))),{position:w,heading:A}=ut(E,y,m-y+.5);s.position.copy(w),s.quaternion=we(ur,-Math.atan2(A.z,A.x))},De=()=>{let s=V(Math.cos(me),0,-Math.sin(me)),h=V(-Math.sin(Ae)*Math.sin(me),Math.cos(Ae),-Math.sin(Ae)*Math.cos(me));return{look:V(0,0,Ve).addScaledVector(s,(n.left+n.right)/2).addScaledVector(h,(n.top+n.bottom)/2),azimuth:me,elevation:Ae,height:n.top-n.bottom,fov:2}},re=s=>{let h=Math.max(0,Math.min(E.length-1,Math.round(s))),{position:m,heading:y}=ut(E,h,ve(s-h+.5)),w=s-(E.length-.5);return{position:w>0?m.addScaledVector(y,w):m,heading:y}},vt=s=>{let h=E.length-1,m=S[0].position;if(h-T<4.2&&s>2.6){let k=re(h).position,C=ge((s-ue.ms/1e3)/2+1);return{name:"platform",eye:k.clone().add(V(ne(4.6,3.5,C),ne(.7,1,C),ne(1.5,1.9,C))),look:m.clone().lerp(k,.55).add(V(-.2,.75,-.35)),fov:38}}let y=V(0,0,0),w=V(0,0,0);for(let k=0;k<9;k++){let C=re(T+2.4+k*.35);y.addScaledVector(C.position,1/9),w.add(C.heading)}w.normalize(),y.add(V(-w.z,0,w.x).multiplyScalar(.9));let A=y.clone().sub(m).setY(0);return A.length()<2.8&&y.copy(m).addScaledVector(A.lengthSq()>.01?A.normalize():w,2.8),{name:"chase",eye:y.setY(1),look:m.clone().add(V(0,.7,0)),fov:42}},ke=()=>{let{position:s,heading:h}=re(E.length-1);return{position:s,heading:h,side:V(-h.z,0,h.x)}},xt=s=>{let{position:h,heading:m,side:y}=ke(),w=h.clone().addScaledVector(m,ee.solid?0:.9);if(s<3.5){let k=ge(s/3.5),[C,I]=ee.solid?[1.5,3.4]:[4.1,2.1];return{name:"ground",eye:h.clone().addScaledVector(m,C).addScaledVector(y,q*ne(I+.7,I,k)).setY(ne(.4,.7,k)),look:S[0].position.clone().lerp(w,.6).setY(.6),fov:40,width:1.8}}let A=Ge((s-3.5)/3.2);return{name:"aftermath",eye:w.clone().addScaledVector(m,-ne(1.2,2.2,A)).addScaledVector(y,q*ne(3.2,4.6,A)).setY(ne(2.4,5.2,A)),look:S[0].position.clone().lerp(h,.4).setY(.3),fov:46,width:1.8}},u=(s,h,m,y,w,A,k)=>{let{position:C,heading:I}=re(h),j=we(ur,-Math.atan2(I.z,I.x)+y),$=Mt(Mt(j,we([1,0,0],w)),we([0,0,1],A));s.quaternion=$,s.position.copy(C).add(V(-I.z,0,I.x).multiplyScalar(m)).add(k.clone().applyQuaternion(j)).sub(k.clone().applyQuaternion($))},x=s=>{let h=E.length-1,m=Ye/1e3,y=Math.min(2.6,h-1.7);if(s<m){T=h+.1-y*(1-s/m),S.forEach((I,j)=>Ne(I,T-j*1.02));return}let{position:w,heading:A}=ke(),k=ve((s-m)/1.7),C=ge(k);if(ee.solid){let I=Math.sin(Math.min(1,k*2.2)*Math.PI)*.22,j=(ee.tree?.16:.34)*ge(k*2)+I;u(S[0],h+.1+.12*C,0,q*.22*C,0,j,V(-.4,0,0)),u(S[1],h-.92+.14*C,q*.3*C,-q*.75*C,q*I*.8,0,V(0,0,q*.34)),u(S[2],h-1.94+.2*C,-q*.12*C,q*.4*C,0,0,V(0,0,0)),ee.tree&&(ee.tree.quaternion=we([A.z,0,-A.x],1.2*ve(k*1.5)**2))}else{let I=ve((k-.12)/.5)**2,j=Math.sin(ve((k-.62)/.3)*Math.PI)*.12;u(S[0],h+.1+1.35*C,q*.4*C,-q*.6*C,q*(1.5*I-j),0,V(0,0,q*.26)),u(S[1],h-.92+1.15*C,-q*.1*C,q*.45*C,q*Math.sin(k*Math.PI)*.35,0,V(0,0,q*.34)),u(S[2],h-1.94+1.05*C,0,-q*.14*C,0,0,V(0,0,0)),_.forEach($=>{!$.visible||Math.hypot($.position.x-S[0].position.x,$.position.z-S[0].position.z)>.8||(be($.position,$.debris),$.scale=0,$.visible=!1)})}if(!Pe){Pe=!0;let I=w.clone().addScaledVector(A,.55);be(I,"#a8825c",16),be(I,"#f3ead8",12),ee.tree&&be(I,"#62b56c",12),ee.rock&&be(I,"#cfc8e6",12)}},P=(s,h,m)=>{_.forEach(y=>{let w=1;if(s&&y!==ee.tree&&y!==ee.rock){let k=s.look.x-s.eye.x,C=s.look.z-s.eye.z,I=ve(((y.position.x-s.eye.x)*k+(y.position.z-s.eye.z)*C)/(k*k+C*C));Math.hypot(s.eye.x+k*I-y.position.x,s.eye.z+C*I-y.position.z)<Math.max(1.1,.75*(s.width??1))*ne(1,.7,I)&&ne(s.eye.y,s.look.y,I)<2.4&&(w=0)}s&&!m&&(w=Math.min(w,y.shown)),y.shown=w;let A=m?w:ne(y.scale,w,Math.min(1,h*9));y.scale=Math.abs(A-w)<.01?w:A,y.visible=y.scale>.01})},G=(s,h)=>{let m=(s-J)/1e3,y=ie&&m<2.6;if(Q==="ready"){let j=p(c);if(!b){let $=b=sr(S[0].position,Ie(Me),j);_.forEach(se=>{se.visible=!$.blocks(se.position),se.scale=se.visible?1:0}),i(V(0,0,0),18)}return R=t?ir:b.advance(R,h),W=b.at(R),pe="ready",l.intensity=Dt,l.position.copy(xe(W)).setY(xe(W).y+2),l.target.copy(W.look),W}if(t||Q==="play"&&!y)return pe!=="play"&&(pe="play",ee={solid:!1,tree:null,rock:null},i(V(0,0,0),18),P(null,0,!0)),l.intensity=0,W=null,f=He,null;if(Q==="play"){let j=Ge(m/2.6);return j>.35&&P(null,h,!1),l.intensity=Dt*(1-j),W=Lt(ie,De(),j),p(g,1-j),W}let w=p(He),A=Q==="arrive"?vt(m):xt(m),k=Q==="arrive"&&ie&&m<2.4;P(A,h,pe!==A.name&&!k),pe=A.name,i(A.look.clone().setY(0),9),W=nr(A.eye,A.look,A.fov,w),k&&(W=Lt(ie,W,Ge(m/2.4)));let C=Q==="crash"?m-Ye/1e3:-1,I=C>0?Math.exp(-C*4)*.16:0;return W.look.add(V(0,Math.sin(s/900)*.012+Math.sin(s/23)*I,Math.sin(s/1300)*.015+Math.sin(s/31)*I)),l.intensity=Dt*(k?Ge(m/2.4):1),l.position.copy(A.eye).setY(A.eye.y+2),l.target.copy(A.look),W},L=s=>{let y=1.5384615384615383;return s<.2?y*s*s/(2*.2):s<1-.5?y*(s-.2/2):1-y*(1-Math.min(1,s))**2/(2*.5)},N=r();return{sync:Je,frame:s=>{let h=(s-J)/1e3,m=Math.min(.05,(s-N)/1e3);if(N=s,E.length>1){Q==="crash"?x(t?99:h):(t?T=F:Q==="arrive"?T=ne(ue.from,E.length-1,L((s-J)/ue.ms)):T=z+(F-z)*Math.min(1,(s-H)/ae),S.forEach((A,k)=>Ne(A,T-k*1.02)));let w=Q==="crash"&&h>=Ye/1e3;O.forEach((A,k)=>{A.visible=!w;let C=(s/900+k/3)%1,{heading:I}=re(T);A.position.copy(S[0].position).addScaledVector(I,.29-C*.9).setY(S[0].position.y+1.25+C*1.1),A.scale=(.4+C)*(1-C**4)})}let y=G(s,m);return Q==="crash"&&h>Ye/1e3&&h<2.9&&(m*=.35),Z=Z.filter(w=>(w.velocity.y-=12*m,w.position.addScaledVector(w.velocity,m),w.turn+=m*6,w.age+=m,w.age<.7?!0:(e.unchip(w),!1))),y},train:S,puffs:O,ortho:n,sun:a,fill:l,get window(){return d()},get obstacles(){return _.values()},get debris(){return Z},resize:({width:s,height:h,play:m,insets:y})=>{let w=2*Ce/m.width;n.left=-Ce-m.left*w,n.right=n.left+s*w,n.top=qe+m.top*w,n.bottom=n.top-h*w,o={width:s,height:h},c=y,b=null}}}var Re=`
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
`,mr=`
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
`,je=`#version 300 es
precision highp float;
${Re}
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
}`,Xe=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uTop, uLeft, uRight, uSideRight, uShadow; uniform float uBrick, uAO, uAOBase, uCrack, uShade, uTint;
uniform vec3 uPane, uHole; uniform float uDepth;
/** \u8349\u5730\u7684\u683C\u7DB2\uFF08three.js \u7248\u7684 CHECKER_TOP\uFF09\uFF1A\u984F\u8272\uFF0B\u683C\u5B50\u5927\u5C0F\uFF0C\u5927\u5C0F 0 \u662F\u6C92\u6709 */
uniform vec4 uChecker;
in vec3 vNw; in vec3 vW; in vec3 vTint; in vec3 vP; in vec3 vRay; in vec4 vShadowCoord;
out vec4 fragColor;
float paneSd(vec2 q){ vec2 d = abs(q) - uPane.xy + uPane.z; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uPane.z; }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
${mr}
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
}`,mt=`#version 300 es
precision highp float;
${Re}
uniform mat4 uView, uProj;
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
${Re}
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
}`,Oe=`#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
#ifdef MAP
uniform sampler2D uMap;
in vec2 vUv;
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
    fragColor = vec4(t.rgb * sRGB(uColor), t.a * uOpacity);
  #else
    fragColor = vec4(sRGB(uColor), uOpacity);
  #endif
}`,Gt=`#version 300 es
precision highp float;
${Re}
uniform mat4 uLightViewProj;
void main() { gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,gt=`#version 300 es
precision mediump float;
void main() {}`,dr=`#version 300 es
precision highp float;
${Re}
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
}`,hr=`#version 300 es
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
${mr}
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
    base *= vec4(linear(t.rgb), t.a);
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
}`,pr=`#version 300 es
precision highp float;
${Re}
uniform mat4 uView, uProj;
out float f;
void main() {
  vec4 p = uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
  vec3 n = normalize(mat3(uView * modelOf()) * octDecode(aNor));
  f = 1.0 - abs(dot(n, normalize(-p.xyz)));
  gl_Position = uProj * p;
}`,br=`#version 300 es
precision highp float;
in float f;
out vec4 fragColor;
void main() { fragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.62, 0.98, f) * 0.85); }`;var dt=e=>e.flatMap(t=>[t[0],t[1],t[2]]);function yr(e,t,r){let o=[e/2,t/2,r/2],n=[];for(let a=0;a<3;a++)for(let i of[1,-1]){let l=(a+1)%3,c=(a+2)%3,f=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,d])=>{let b=[0,0,0];return b[a]=i*o[a],b[l]=p*i*o[l],b[c]=d*o[c],b});n.push(f[0],f[1],f[2],f[0],f[2],f[3])}return dt(n)}function vr(e,t,r,o){let n=[],a=(i,l,c)=>{let f=c/o*Math.PI*2;return[i*Math.sin(f),l,i*Math.cos(f)]};for(let i=0;i<o;i++){let l=a(e,r/2,i),c=a(t,-r/2,i),f=a(t,-r/2,i+1),p=a(e,r/2,i+1);e>0&&n.push(l,c,p,l,p,[0,r/2,0]),t>0&&n.push(c,f,p,f,c,[0,-r/2,0])}return dt(n)}var U=(1+Math.sqrt(5))/2,le=1/U,xr=(e,t)=>dt(t.map(r=>{let o=e[r],n=Math.hypot(o[0],o[1],o[2]);return[o[0]/n,o[1]/n,o[2]/n]})),Mr=()=>xr([[-1,U,0],[1,U,0],[-1,-U,0],[1,-U,0],[0,-1,U],[0,1,U],[0,-1,-U],[0,1,-U],[U,0,-1],[U,0,1],[-U,0,-1],[-U,0,1]],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]),wr=()=>xr([[-1,-1,-1],[-1,-1,1],[-1,1,-1],[-1,1,1],[1,-1,-1],[1,-1,1],[1,1,-1],[1,1,1],[0,-le,-U],[0,-le,U],[0,le,-U],[0,le,U],[-le,-U,0],[-le,U,0],[le,-U,0],[le,U,0],[-U,0,-le],[U,0,-le],[-U,0,le],[U,0,le]],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9]);function jr([e,t],[r,o],[n,a]){let i=e-r,l=t-o,c=n-e,f=a-t,p=Math.hypot(i,l),d=Math.hypot(c,f),b=i*f-l*c;if(Math.abs(b)<=Number.EPSILON)return i*c+l*f>0?[-l/p,i/p]:[i/p*Math.SQRT2,l/p*Math.SQRT2];let R=r-l/p,S=o+i/p,O=n-f/d,_=a+c/d,B=((O-R)*f-(_-S)*c)/b,E=R+i*B-e,v=S+l*B-t,T=E*E+v*v,z=T<=2?1:Math.sqrt(T/2);return[E/z,v/z]}function Xr(e){let t=(n,a,i)=>(a[0]-n[0])*(i[1]-n[1])-(a[1]-n[1])*(i[0]-n[0]),r=e.map((n,a)=>a),o=[];for(;r.length>3;){let n=r.findIndex((i,l)=>{let[c,f,p]=[r.at(l-1),r[l],r[(l+1)%r.length]],[d,b,R]=[e[c],e[f],e[p]];return t(d,b,R)<0&&r.every(S=>S===c||S===f||S===p||!(t(d,b,e[S])<=0&&t(b,R,e[S])<=0&&t(R,d,e[S])<=0))}),a=Math.max(0,n);o.push([r.at(a-1),r[a],r[(a+1)%r.length]]),r.splice(a,1)}return o.push(r),o}function Sr(e,t,r,o){let a=e.reduce((p,d,b)=>{let R=e.at(b-1);return p+R[0]*d[1]-d[0]*R[1]},0)<0?e:[...e].reverse(),i=a.length,l=a.map((p,d)=>{let b=jr(p,a[(d+i-1)%i],a[(d+1)%i]);return[p[0]+b[0]*o,p[1]+b[1]*o]}),c=[[a,-r],[l,0],[l,t],[a,t+r]].map(([p,d])=>p.map(([b,R])=>[b,d,-R])),f=[];for(let[p,d,b]of Xr(a))f.push(c[0][p],c[0][d],c[0][b],c[3][b],c[3][d],c[3][p]);for(let p=0;p<3;p++)for(let d=0;d<i;d++){let b=(d+i-1)%i,R=c[p][d],S=c[p][b],O=c[p+1][d];f.push(R,S,O,S,c[p+1][b],O)}return dt(f)}function $e(e){let t=e.length/3,r=[1/0,1/0,1/0],o=[-1/0,-1/0,-1/0];for(let a=0;a<e.length;a++)r[a%3]=Math.min(r[a%3],e[a]),o[a%3]=Math.max(o[a%3],e[a]);let n=Uint16Array.from({length:e.length},(a,i)=>Math.round((e[i]-r[i%3])/(o[i%3]-r[i%3]||1)*65535));return{v:t,i:t,min:r,max:o,big:!1,flat:!0,pos:0,nor:-1,idx:0,arrays:{pos:n,nor:null,idx:Uint16Array.from({length:t},(a,i)=>i)}}}var $r=[1/0,1,.7],Kr=.5,Ar=e=>e!==void 0&&e<=4?1:0;function Rr({dpr:e,cap:t,width:r,height:o,level:n}){let a=Math.min(e||1,t);if(n<=0||r<1||o<1)return a;let i=Math.sqrt(2073600/(r*o))*$r[Math.min(n,2)];return Math.max(Math.min(a,i),Math.min(a,Kr))}var Er={antialias:!0,alpha:!0,premultipliedAlpha:!0};function Cr(e,t,r){let o=Rr({...e,cap:t,level:r});return[Math.max(1,Math.round(e.width*o)),Math.max(1,Math.round(e.height*o))]}function Tr(){let e=1,t=0,r=0,o=null,n=null,a=null,i=0,l=0,c=0,f=0,p=()=>{if(!o||!a)return;let[d,b]=Cr(a,e,t);n&&r&&n.setShadowSize(t>=1?Math.min(r,1024):r),o.width!==d&&(o.width=d),o.height!==b&&(o.height=b),n?.setSize(o.width,o.height)};return{start(d){t=Ar(d.deviceMemory),e=d.cap},attach(d,b){o=d,n=b,p()},shadow(d){r=d,p()},size(d){a={width:d.width,height:d.height,dpr:d.dpr},p()},get current(){return a},watch(d){if(t>=2||!a)return;let b=f?d-f:0;if(f=d,!b)return;if(i<1200){i+=b;return}if(l+=b,c++,l<1500)return;let R=l/c;l=0,c=0,!(R<=45)&&(t++,i=0,p())}}}function Pr(e,t=new Float32Array(24)){for(let r=0;r<6;r++){let o=r>>1,n=r&1?-1:1,a=e[3]+n*e[o],i=e[7]+n*e[4+o],l=e[11]+n*e[8+o],c=e[15]+n*e[12+o],f=Math.hypot(a,i,l)||1;a/=f,i/=f,l/=f,c/=f,t.set([a,i,l,c],r*4)}return t}function kr(e,t){if(!t.bounds)return!0;let r=t.model,[o,n,a]=t.bounds.c,i=r[0]*o+r[4]*n+r[8]*a+r[12],l=r[1]*o+r[5]*n+r[9]*a+r[13],c=r[2]*o+r[6]*n+r[10]*a+r[14],f=Math.sqrt(Math.max(r[0]*r[0]+r[1]*r[1]+r[2]*r[2],r[4]*r[4]+r[5]*r[5]+r[6]*r[6],r[8]*r[8]+r[9]*r[9]+r[10]*r[10])),p=t.bounds.r*f;for(let d=0;d<24;d+=4)if(e[d]*i+e[d+1]*l+e[d+2]*c+e[d+3]<-p)return!1;return!0}var X={aPos:0,aNor:1,aInst:2,aInstColor:6,aColor:7,aUv:8};function _r(e){let t=e.getExtension("KHR_parallel_shader_compile");function r(u,x,P){let G=M=>M.replace("#version 300 es",`#version 300 es
${P.map(s=>`#define ${s}`).join(`
`)}`),L=e.createProgram();for(let[M,s]of[[e.VERTEX_SHADER,u],[e.FRAGMENT_SHADER,x]]){let h=e.createShader(M);e.shaderSource(h,G(s)),e.compileShader(h),e.attachShader(L,h)}for(let[M,s]of Object.entries(X))e.bindAttribLocation(L,s,M);e.linkProgram(L);let N=new Map;return{program:L,ready:()=>!t||e.getProgramParameter(L,t.COMPLETION_STATUS_KHR),check(){if(!e.getProgramParameter(L,e.LINK_STATUS))throw new Error(`shader\uFF1A${e.getProgramInfoLog(L)}`)},u(M){return N.has(M)||N.set(M,e.getUniformLocation(L,M)),N.get(M)}}}let o={toon:r(je,Xe,[]),toonInst:r(je,Xe,["INSTANCED"]),toonFlat:r(je,Xe,["FLAT"]),toonFlatInst:r(je,Xe,["FLAT","INSTANCED"]),basic:r(mt,Oe,[]),basicInst:r(mt,Oe,["INSTANCED"]),basicMap:r(Wt,Oe,["MAP"]),depth:r(Gt,gt,[]),depthInst:r(Gt,gt,["INSTANCED"])},n=new Map,a={lambert:[dr,hr],rim:[pr,br],basicUv:[Wt,Oe],basicTint:[mt,Oe]};function i(u,x){let P=`${u}|${x.join(",")}`;return n.has(P)||n.set(P,r(...a[u],x)),n.get(P)}function l(u,x){let P=`custom|${x.join(",")}|${u.vs}|${u.fs}`;return n.has(P)||n.set(P,r(u.vs,u.fs,x)),n.get(P)}function c(u,x){let P=1;for(let[G,L]of Object.entries(x)){let N=u.u(G);typeof L=="number"?e.uniform1f(N,L):"length"in L?L.length===2?e.uniform2fv(N,L):L.length===3?e.uniform3fv(N,L):L.length===4?e.uniform4fv(N,L):e.uniformMatrix4fv(N,!1,L):(e.activeTexture(e.TEXTURE0+P),e.bindTexture(e.TEXTURE_2D,Je(L)),e.uniform1i(N,P++))}}let f=()=>Object.values(o).every(u=>u.ready()),p={sky:[1,1,1],ground:[1,1,1],intensity:0},d=0,b=null,R=0,S=null,O=null,_=!0;function B(u){u!==R&&(S&&e.deleteTexture(S),O&&e.deleteFramebuffer(O),R=u,S=e.createTexture(),e.bindTexture(e.TEXTURE_2D,S),e.texStorage2D(e.TEXTURE_2D,1,e.DEPTH_COMPONENT24,u,u),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_FUNC,e.LEQUAL),O=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,O),e.framebufferTexture2D(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.TEXTURE_2D,S,0),e.drawBuffers([e.NONE]),e.bindFramebuffer(e.FRAMEBUFFER,null),_=!0)}let E=new Map,v,T=0;function z(u){let x=u.arrays?u:u.pos,P=E.get(x);if(P&&P.version!==u.version&&u.arrays&&(e.bindVertexArray(null),e.bindBuffer(e.ARRAY_BUFFER,P.pos),e.bufferData(e.ARRAY_BUFFER,u.arrays.pos,e.DYNAMIC_DRAW),P.nor&&u.arrays.nor&&(e.bindBuffer(e.ARRAY_BUFFER,P.nor),e.bufferData(e.ARRAY_BUFFER,u.arrays.nor,e.DYNAMIC_DRAW)),P.version=u.version),P)return P;e.bindVertexArray(null);let G=(s,h)=>{let m=e.createBuffer();return e.bindBuffer(s,m),e.bufferData(s,h,e.STATIC_DRAW),m};if(u.arrays){let s={pos:G(e.ARRAY_BUFFER,u.arrays.pos),nor:u.arrays.nor&&!u.flat?G(e.ARRAY_BUFFER,u.arrays.nor):null,idx:G(e.ELEMENT_ARRAY_BUFFER,u.arrays.idx),col:u.arrays.col?G(e.ARRAY_BUFFER,u.arrays.col):null,uv:u.arrays.uv?G(e.ARRAY_BUFFER,u.arrays.uv):null,version:u.version};return E.set(x,s),s}let L=u.wide?new Int32Array(v,T+u.idx,u.i):new Int16Array(v,T+u.idx,u.i),N=u.big?new Uint32Array(u.i):new Uint16Array(u.i);for(let s=0,h=0;s<u.i;s++)N[s]=h+=L[s];let M={pos:G(e.ARRAY_BUFFER,new Uint16Array(v,T+u.pos,u.v*3)),nor:u.flat?null:G(e.ARRAY_BUFFER,new Int8Array(v,T+u.nor,u.v*2)),idx:G(e.ELEMENT_ARRAY_BUFFER,N),col:u.colored&&u.col!==void 0?G(e.ARRAY_BUFFER,new Uint8Array(v,T+u.col,u.v*4)):null,uv:null};return E.set(x,M),M}let F=new WeakMap;function H(u){u.geo.arrays&&u.geo.version!==void 0&&z(u.geo);let x=F.get(u);if(x&&!u.dirty)return x.vao;if(!x){let P=z(u.geo),G=e.createVertexArray();e.bindVertexArray(G),e.bindBuffer(e.ARRAY_BUFFER,P.pos),e.enableVertexAttribArray(X.aPos),e.vertexAttribPointer(X.aPos,3,e.UNSIGNED_SHORT,!0,6,0),P.nor&&(e.bindBuffer(e.ARRAY_BUFFER,P.nor),e.enableVertexAttribArray(X.aNor),e.vertexAttribPointer(X.aNor,2,e.BYTE,!0,2,0)),P.col&&(e.bindBuffer(e.ARRAY_BUFFER,P.col),e.enableVertexAttribArray(X.aColor),e.vertexAttribPointer(X.aColor,3,e.UNSIGNED_BYTE,!0,4,0)),P.uv&&(e.bindBuffer(e.ARRAY_BUFFER,P.uv),e.enableVertexAttribArray(X.aUv),e.vertexAttribPointer(X.aUv,2,e.FLOAT,!1,8,0)),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,P.idx);let L=null,N=null;if(u.instances){L=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,L);for(let M=0;M<4;M++)e.enableVertexAttribArray(X.aInst+M),e.vertexAttribPointer(X.aInst+M,4,e.FLOAT,!1,64,M*16),e.vertexAttribDivisor(X.aInst+M,1);u.instances.colors&&(N=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,N),e.enableVertexAttribArray(X.aInstColor),e.vertexAttribPointer(X.aInstColor,3,e.FLOAT,!1,12,0),e.vertexAttribDivisor(X.aInstColor,1))}x={vao:G,inst:L,color:N},F.set(u,x)}return u.instances&&(e.bindVertexArray(x.vao),e.bindBuffer(e.ARRAY_BUFFER,x.inst),e.bufferData(e.ARRAY_BUFFER,u.instances.matrices,e.DYNAMIC_DRAW),x.color&&u.instances.colors&&(e.bindBuffer(e.ARRAY_BUFFER,x.color),e.bufferData(e.ARRAY_BUFFER,u.instances.colors,e.DYNAMIC_DRAW)),u.cast&&!u.lazyShadow&&(_=!0)),u.dirty=!1,x.vao}let ae=D(),Z=D(),Q=D(),J=D(),W=D(),ie=D(),g=new Float32Array(24),pe=new Float32Array(24),Me=[0,0,0],ue={bias:0,normalBias:0,radius:1},ee=[1,0,0],q=[.64,.66,.82],Pe=[0,1,0];function Ze(u){ue=u;let x=_e(D(),Ue(D(),u.position,u.target)),P=ot(D(),u.camera.left,u.camera.right,u.camera.top,u.camera.bottom,u.camera.near,u.camera.far);ye(J,P,x),Pr(J,pe);let G=u.position[0]-u.target[0],L=u.position[1]-u.target[1],N=u.position[2]-u.target[2],M=Math.hypot(G,L,N)||1;Pe=[G/M,L/M,N/M],ye(W,new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),J),B(u.size),_=!0}let be=new Map;function Je(u){let x=be.get(u);return x||(x=e.createTexture(),e.bindTexture(e.TEXTURE_2D,x),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,u),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),be.set(u,x),x)}let Ne=1,De=1,re={last:0,shadow:0,seen:0,live:0};function vt(u,x){e.uniform3f(u.u("uQMin"),x.min[0],x.min[1],x.min[2]),e.uniform3f(u.u("uQScale"),x.max[0]-x.min[0],x.max[1]-x.min[1],x.max[2]-x.min[2])}function ke(u,x){e.bindVertexArray(H(u)),e.uniformMatrix4fv(x.u("uModel"),!1,u.model),vt(x,u.geo);let P=u.geo.big?e.UNSIGNED_INT:e.UNSIGNED_SHORT;u.instances?e.drawElementsInstanced(e.TRIANGLES,u.geo.i,P,0,u.instances.count):e.drawElements(e.TRIANGLES,u.geo.i,P,0),re.last++}function xt(u){re.last=0,re.shadow=0;let x=u.filter(M=>M.visible!==!1&&(!M.instances||M.instances.count>0));Pr(ye(ie,Z,ae),g);let P=x.filter(M=>kr(g,M));if(re.seen=P.length,re.live=x.length,x.forEach(H),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),_&&O){e.bindFramebuffer(e.FRAMEBUFFER,O),e.viewport(0,0,R,R),e.clear(e.DEPTH_BUFFER_BIT),e.cullFace(e.FRONT);for(let M of[!1,!0]){let s=M?o.depthInst:o.depth;e.useProgram(s.program),e.uniformMatrix4fv(s.u("uLightViewProj"),!1,J);for(let h of x)h.cast&&!!h.instances===M&&kr(pe,h)&&ke(h,s)}e.bindFramebuffer(e.FRAMEBUFFER,null),_=!1,re.shadow=re.last}e.viewport(0,0,Ne,De),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.cullFace(e.BACK),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S);for(let[M,s]of[[!1,!1],[!0,!1],[!1,!0],[!0,!0]]){let h=s?M?o.toonFlatInst:o.toonFlat:M?o.toonInst:o.toon;if(P.some(m=>m.mat.k==="toon"&&!!m.instances===M&&!!m.geo.flat===s)){e.useProgram(h.program),e.uniformMatrix4fv(h.u("uView"),!1,ae),e.uniformMatrix4fv(h.u("uProj"),!1,Z),e.uniformMatrix4fv(h.u("uShadowMatrix"),!1,W),e.uniform3f(h.u("uCameraPos"),...Me),e.uniform1f(h.u("uNormalBias"),ue.normalBias),e.uniform3f(h.u("uSideRight"),...ee),e.uniform3f(h.u("uShadow"),...q),e.uniform1i(h.u("uShadowMap"),0),e.uniform2f(h.u("uShadowMapSize"),R,R),e.uniform1f(h.u("uShadowBias"),ue.bias),e.uniform1f(h.u("uShadowRadius"),ue.radius),M&&e.vertexAttrib3f(X.aInstColor,1,1,1),e.vertexAttrib3f(X.aColor,1,1,1);for(let m of P){if(m.mat.k!=="toon"||!!m.instances!==M||!!m.geo.flat!==s)continue;let y=m.mat;e.uniform3f(h.u("uTop"),...y.top),e.uniform3f(h.u("uLeft"),...y.left),e.uniform3f(h.u("uRight"),...y.right),e.uniform1f(h.u("uBrick"),y.brick),e.uniform1f(h.u("uAO"),y.ao),e.uniform1f(h.u("uAOBase"),y.aoBase),e.uniform1f(h.u("uCrack"),y.crack),e.uniform1f(h.u("uShade"),y.shade),e.uniform1f(h.u("uTint"),y.tint),e.uniform3f(h.u("uPane"),...y.pane),e.uniform3f(h.u("uHole"),...y.hole),e.uniform1f(h.u("uDepth"),y.depth),e.uniform4f(h.u("uChecker"),...y.checker??[0,0,0,0]),e.uniform1f(h.u("uReceive"),m.receive?1:0),ke(m,h)}}}let G=M=>{let s=M.mat,h=[...M.instances?["INSTANCED"]:[]],m;s.k==="custom"?m=l(s,h):s.k==="rim"?m=i("rim",h):s.k==="lambert"?m=i("lambert",[...h,...M.geo.flat?["FLAT"]:[],...s.map?["MAP"]:[],...b?["SCENIC"]:[],...s.checker?["CHECKER"]:[]]):s.tint?m=i("basicTint",[...h,"TINT"]):s.map&&M.geo.arrays?.uv?m=i("basicUv",["MAP","UV"]):m=s.map?o.basicMap:M.instances?o.basicInst:o.basic,e.useProgram(m.program),e.uniformMatrix4fv(m.u("uView"),!1,ae),e.uniformMatrix4fv(m.u("uProj"),!1,Z),s.k==="custom"?c(m,s.uniforms):s.k!=="rim"&&(e.uniform3f(m.u("uColor"),...s.color),e.uniform1f(m.u("uOpacity"),s.opacity??1),s.map&&(e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,Je(s.map)),e.uniform1i(m.u("uMap"),1))),s.k==="lambert"&&(e.uniform3f(m.u("uSky"),...p.sky),e.uniform3f(m.u("uGround"),...p.ground),e.uniform1f(m.u("uHemi"),p.intensity),e.uniform3f(m.u("uSunDir"),...Pe),e.uniform1f(m.u("uSun"),d),e.uniformMatrix4fv(m.u("uShadowMatrix"),!1,W),e.uniform1f(m.u("uNormalBias"),ue.normalBias),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S),e.uniform1i(m.u("uShadowMap"),0),e.uniform2f(m.u("uShadowMapSize"),R,R),e.uniform1f(m.u("uShadowBias"),ue.bias),e.uniform1f(m.u("uShadowRadius"),ue.radius),e.uniform1f(m.u("uReceive"),M.receive?1:0),M.instances&&e.vertexAttrib3f(X.aInstColor,1,1,1),s.checker&&(e.uniform3f(m.u("uChecker"),...s.checker.color),e.uniform3f(m.u("uCell"),...s.checker.cell)),b&&(e.vertexAttrib3f(X.aColor,1,1,1),e.uniform3f(m.u("uSunColor"),...b.sun),e.uniform3f(m.u("uFillDir"),...b.fill.dir),e.uniform3f(m.u("uFillColor"),...b.fill.color),e.uniform3f(m.u("uFog"),...b.fog.color),e.uniform2f(m.u("uFogRange"),b.fog.near,b.fog.far))),(s.k==="custom"||s.k==="basic"&&s.tint)&&(e.vertexAttrib3f(X.aColor,1,1,1),e.vertexAttrib3f(X.aInstColor,1,1,1)),s.k!=="rim"&&s.double?e.disable(e.CULL_FACE):e.enable(e.CULL_FACE),ke(M,m)},L=M=>M.k!=="toon"&&!!M.transparent&&(M.k==="rim"||M.k==="custom"||(M.opacity??1)>.001);for(let M of P)M.mat.k!=="toon"&&!M.mat.transparent&&G(M);let N=P.filter(M=>L(M.mat));if(N.length){let M=s=>(s.model[12]-Me[0])**2+(s.model[13]-Me[1])**2+(s.model[14]-Me[2])**2;N.sort((s,h)=>(s.order??0)-(h.order??0)||M(h)-M(s)),e.enable(e.BLEND),e.depthMask(!1);for(let s of N)"blend"in s.mat&&s.mat.blend==="add"?e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE):e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA),G(s);e.depthMask(!0),e.disable(e.BLEND)}e.enable(e.CULL_FACE),e.bindVertexArray(null)}return{gl:e,programs:o,shadersReady:f,checkShaders:()=>Object.values(o).forEach(u=>u.check()),drawCalls:re,setBody(u,x){v=u,T=x},setLight:Ze,setLook(u){ee=u.sideRight,q=u.shadowColor},setLights(u){p={sky:u.sky,ground:u.ground,intensity:u.hemi},d=u.sun},setScenic(u){b=u},moveLight(u){Ze({...u,size:R})},warmCustom(u,x=!1){l(u,x?["INSTANCED"]:[])},warm(u){for(let x of u)i(x.kind,x.defines)},setCamera(u,x){Q.set(u),_e(ae,u),Z.set(x),Me=[u[12],u[13],u[14]]},setSize(u,x){Ne=u,De=x},setShadowSize:B,invalidateShadow(){_=!0},render:xt,dispose(){Object.values(o).forEach(u=>e.deleteProgram(u.program)),e.getExtension("WEBGL_lose_context")?.loseContext()}}}function Fr(e){let t=self,r={},o=null,n=!1,a=!1,i=!1,l=!1,c={ctx:t,marks:r,slow:1,mark:v=>{r[v]=performance.timeOrigin+performance.now()},spin(v){if(c.slow<=1)return;let T=performance.now()+(performance.now()-v)*(c.slow-1);for(;performance.now()<T;);},async body(v){return(await fetch(v.url,{priority:"high"})).body},complete(v){i||(i=!0,c.mark("complete"),t.postMessage({type:"complete",marks:r,...v}))},fail(v){l||(l=!0,t.postMessage({type:"fail",error:String(v?.stack??v)}))}};function f(v){let T=performance.now();c.mark("canvas");let z=v.canvas,F=z.getContext("webgl2",Er);if(!F)return c.fail("\u62FF\u4E0D\u5230 WebGL2");if(z.addEventListener("webglcontextlost",H=>{H.preventDefault(),n=!0,t.postMessage({type:"fail",error:"webglcontextlost"})}),e.size(z,v),t.firstFrame)return p(F,z,v);F.clearColor(0,0,0,0),F.clear(F.COLOR_BUFFER_BIT),c.spin(T),requestAnimationFrame(()=>{let H=new MessageChannel;H.port1.onmessage=()=>{H.port1.close(),p(F,z,v)},H.port2.postMessage(null)})}function p(v,T,z){if(n)return;let F=performance.now();try{o=_r(v),e.canvas(o,T,z)}catch(H){return n=!0,c.fail(H)}c.spin(F),requestAnimationFrame(E)}let d=0,b=0,R=0,S=0,O=0,_=0;function B(v){if(_&&(b=Math.max(b,v-_)),_=v,R++,S+=o?.drawCalls.last??0,O+=o?.drawCalls.shadow??0,v-d<1e3)return;let T=o?.drawCalls;t.postMessage({type:"stats",maxGap:Math.round(b),frames:R,draws:T?.last??0,drawsAvg:Math.round(S/R),shadowAvg:Math.round(O/R),seen:T?.seen??0,live:T?.live??0}),d=v,b=0,R=0,S=0,O=0}function E(v){if(n||!o)return;requestAnimationFrame(E),B(v);let T=performance.now(),z;try{z=e.frame(v,o)}catch(F){return n=!0,c.fail(F)}c.spin(T),z!==!1&&!a&&(a=!0,c.mark("drawn"),t.postMessage({type:"drawn",marks:r,drawCalls:o.drawCalls.last}))}return t.onmessage=({data:v})=>{v.type==="init"?(c.mark("start"),c.slow=v.slow||1,Promise.resolve(e.init(v)).catch(T=>c.fail(T))):v.type==="canvas"?f(v):v.type==="dispose"?(n=!0,e.dispose?.(),o?.dispose(),t.close()):e.message?.(v)},c}var de=e=>[1,3,5].map(t=>{let r=parseInt(e.slice(t,t+2),16)/255;return r<=.04045?r/12.92:((r+.055)/1.055)**2.4}),to=[1,1,1],qt=new Map;function ro(e){return e.k==="box"?{key:"box",size:e.size,make:()=>yr(1,1,1)}:e.k==="ico"?{key:"ico",size:[e.r,e.r,e.r],make:Mr}:e.k==="cylinder"?{key:`cylinder${Math.round(e.top/e.bottom*1e4)/1e4}|${e.seg}`,size:[e.bottom,e.h,e.bottom],make:()=>vr(e.top/e.bottom,1,1,e.seg)}:null}function oo(e,t,r){let o=qt.get(e);o||(o={free:[],room:0,draw:{geo:$e(t()),mat:{k:"lambert",color:to},model:D(),cast:r,receive:!0,instances:{count:0,matrices:new Float32Array(0),colors:new Float32Array(0)}}},qt.set(e,o));let n=o.draw.instances,a=o.free.pop()??n.count++;if(a>=o.room){o.room=Math.max(32,o.room*2);let{matrices:i,colors:l}=n;(n.matrices=new Float32Array(o.room*16)).set(i),(n.colors=new Float32Array(o.room*3)).set(l)}return{batch:o,slot:a}}var Ke=[-16,-.6,-13],ht=[32,3.4,26],pt=new Map;function no(e,t){let r=pt.get(e);if(!r){let n={v:0,i:0,min:Ke,max:[Ke[0]+ht[0],Ke[1]+ht[1],Ke[2]+ht[2]],big:!1,flat:!0,pos:0,nor:-1,idx:0,version:0,arrays:{pos:new Uint16Array(0),nor:null,idx:Uint16Array.from({length:65535},(a,i)=>i)}};r={pos:new Uint16Array(0),used:0,draw:{geo:n,mat:{k:"lambert",color:de(e)},model:D(),cast:!0,receive:!0}},pt.set(e,r)}let o=r.used;if(r.used+=t,r.used*3>r.pos.length){let n=new Uint16Array(Math.max(r.used*3,r.pos.length*2));n.set(r.pos),r.pos=n}return r.draw.geo.v=r.draw.geo.i=r.used,{batch:r,start:o}}var ao=wr().map(Math.fround);function io(e){if(e.k==="slab")return Sr(e.points,e.height,kt.thickness,kt.size);if(e.k!=="bumpy")throw new Error("\u4E0D\u662F\u77F3\u982D");let t=[...ao];for(let r=0;r<t.length;r+=3){let o=tr(t[r],t[r+1],t[r+2],e.salt);for(let n=0;n<3;n++)t[r+n]*=o*e.size[n]}return t}var Ee=class{constructor(t,r=!0){this.last=new Float32Array(16).fill(NaN);this.world=D();this.items=t.map(o=>{let n=ro(o.shape);if(n){let c=oo(r?n.key:`${n.key}|no-shadow`,n.make,r),f=n.size.map((p,d)=>p*o.s[d]);return c.batch.draw.instances.colors.set(de(o.color),c.slot*3),{...c,local:at(D(),o.p,nt(o.r),f)}}let a=io(o.shape),i=at(D(),o.p,nt(o.r),o.s),l=new Float32Array(a.length);for(let c=0;c<a.length;c+=3)for(let f=0;f<3;f++)l[c+f]=i[f]*a[c]+i[4+f]*a[c+1]+i[8+f]*a[c+2]+i[12+f];return{...no(o.color,a.length/3),at:l}})}place(t,r,o){let n=at(this.world,t,r,typeof o=="number"?[o,o,o]:o);if(!n.every((a,i)=>a===this.last[i])){this.last.set(n);for(let a of this.items){if("slot"in a){let p=a.slot*16;ye(a.batch.draw.instances.matrices.subarray(p,p+16),n,a.local),a.batch.draw.dirty=!0;continue}let{batch:i,at:l,start:c}=a,{pos:f}=i;for(let p=0;p<l.length;p+=3)for(let d=0;d<3;d++)f[c*3+p+d]=Math.round((n[d]*l[p]+n[4+d]*l[p+1]+n[8+d]*l[p+2]+n[12+d]-Ke[d])/ht[d]*65535);i.draw.geo.version++,Yt=!0}}}remove(){this.place([0,0,0],[0,0,0,1],0);for(let t of this.items)"slot"in t&&t.batch.free.push(t.slot);this.items=[]}},Yt=!1;function Ir(){for(let e of pt.values())e.used=0}function zr(){let e=Yt,t=[...qt.values()].map(r=>r.draw);for(let r of pt.values())r.used&&(r.draw.geo.arrays.pos=r.pos.subarray(0,r.used*3),t.push(r.draw));return Yt=!1,{list:t,shadow:e}}var so=[0,0,0,1],co=(e,t)=>e.map(r=>r*t),Br={geo:{...$e([-100,0,-99.5,-100,0,100.5,100,0,100.5,-100,0,-99.5,100,0,100.5,100,0,-99.5]),flat:!1},mat:{k:"lambert",color:de(oe.ground.dark),checker:{color:de(oe.ground.light),cell:[1,0,.5]}},model:D(),cast:!1,receive:!0};Br.geo.arrays.nor=new Int8Array(Array.from({length:6},()=>[0,127]).flat());var $t={k:"custom",vs:`#version 300 es
precision highp float;
${Re}
out float vY;
void main() { vec2 p = (uQMin + aPos.xyz * uQScale).xy; vY = p.y * 0.5 + 0.5; gl_Position = vec4(p, 0.9999999, 1.0); }`,fs:`#version 300 es
precision highp float;
uniform vec3 uA, uB, uC, uD; uniform float uShift;
in float vY; out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  float t = clamp((vY + uShift) * 4.0 - 0.5, 0.0, 3.0);
  fragColor = vec4(sRGB(mix(mix(mix(uA, uB, min(t, 1.0)), uC, clamp(t - 1.0, 0.0, 1.0)), uD, clamp(t - 2.0, 0.0, 1.0))), 1.0);
}`,uniforms:{...Object.fromEntries(oe.sky.map((e,t)=>[`u${"ABCD"[t]}`,de(e)])),uShift:0}},uo={geo:$e([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),mat:$t,model:D(),cast:!1,receive:!1},lo=[1,3,5].map(e=>parseInt(oe.sky[0].slice(e,e+2),16)/255),Be=new Map,yt=new Map,bt=[],Ht=[],Lr=(e,t)=>{let r=new Ee(e);return r.place(t?.toArray()??[0,0,0],so,1),r},fo={clear(){for(let e of[...Be.values(),...bt,...Ht])e.remove();Be.clear(),bt.length=0,Ht=[],Ir()},plant:(e,t)=>{Be.set(e,new Ee(t))},unplant(e){Be.get(e)?.remove(),Be.delete(e)},fixed:(e,t)=>{Ht.push(Lr(e,t))},rail:e=>{bt.push(Lr(e))},trimRails:e=>bt.splice(e).forEach(t=>t.remove()),chip:e=>{yt.set(e,new Ee([{shape:{k:"box",size:[e.size,e.size,e.size]},color:e.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}]))},unchip(e){yt.get(e)?.remove(),yt.delete(e)}},Qt=(e,t)=>e.place(t.position.toArray(),t.quaternion,t.visible?t.scale:0),ce,Nr,Dr,he=Tr(),jt=null,Xt={top:0,right:0,bottom:0,left:0},Vr="",Ur=!1;function mo(){if(Ur&&!jt)return;let{width:e,height:t}=he.current,r={width:e,height:t,play:jt??{left:0,top:0,width:e},insets:Xt};Vr!==(Vr=JSON.stringify(r))&&ce.resize(r)}var Or="";function ho(e,t){if(!ce||!he.current)return!1;he.watch(e),mo();let r=ce.frame(e);for(let[d,b]of Be)Qt(b,d);Nr.forEach((d,b)=>Qt(d,ce.train[b])),Dr.forEach((d,b)=>Qt(d,ce.puffs[b]));for(let[d,b]of yt)b.place(d.position.toArray(),we([1,0,0],d.turn),1);let{center:o,reach:n}=ce.sun,a=`${o.toArray()}|${n}`;if(a!==Or){Or=a;let d=n*Ut.tall;t.moveLight({position:o.clone().add(Ut.offset).toArray(),target:o.toArray(),camera:{left:-n,right:n,top:d,bottom:-d,near:.5,far:500},bias:0,normalBias:oe.sun.normalBias,radius:1})}let{fill:i}=ce,{near:l,far:c}=r?{near:ft(r).fogNear,far:ft(r).fogFar}:{near:1e3,far:2e3};if(t.setScenic({sun:de(oe.sun.color),fill:{dir:i.position.clone().sub(i.target).normalize().toArray(),color:co(de(oe.fill),i.intensity)},fog:{color:lo,near:l,far:c}}),r){let{width:d,height:b,x:R,y:S}=ce.window,{near:O,far:_}=ft(r),B=he.current,E=xe(r),v=Ue(D(),E.toArray(),r.look.toArray()),T=Zt(D(),{fov:r.fov,aspect:d/b,near:O,far:_,view:{fullWidth:d,fullHeight:b,offsetX:R,offsetY:S,width:B.width,height:B.height}});t.setCamera(v,T);let z=Math.hypot(v[8],v[10]),F=ye(D(),T,_e(D(),v)),H=Jt(F,[E.x-v[8]/z*1e4,E.y,E.z-v[10]/z*1e4]);$t.uniforms.uShift=.375-(H[1]+1)/2}else{let{left:d,right:b,top:R,bottom:S}=ce.ortho;t.setCamera(Ue(D(),Qe.eye.toArray(),Qe.look.toArray()),ot(D(),d,b,R,S,Qe.near,Qe.far))}let{list:f,shadow:p}=zr();p&&t.invalidateShadow(),t.render([...f,Br,...r?[uo]:[]]),Wr.complete({drawCalls:t.drawCalls.last})}var Wr=Fr({init(e){he.start(e),ce=fr(fo,{reducedMotion:e.reducedMotion,now:()=>performance.now()}),Nr=or().map(t=>new Ee(t)),Dr=ce.puffs.map(()=>new Ee([{shape:{k:"ico",r:It.r},color:It.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}],!1)),ce.sync(e.game,{stepMs:1,fresh:!0,scene:"ready"}),Wr.mark("built")},size(e,t){let r=t;r.insets&&(Xt=r.insets),Ur=!!r.hidden,he.size(r),he.attach(e,null)},canvas(e,t){e.setLights({sky:de(oe.hemi.sky),ground:de(oe.hemi.ground),hemi:oe.hemi.intensity,sun:oe.sun.intensity}),e.setShadowSize(oe.sun.shadow),he.shadow(oe.sun.shadow),he.attach(t,e),e.warm([["FLAT","SCENIC"],["INSTANCED","FLAT","SCENIC"],["SCENIC","CHECKER"]].map(r=>({kind:"lambert",defines:r}))),e.warmCustom($t)},frame:ho,message(e){if(e.type==="resize"){let t=e;t.insets&&(Xt=t.insets),he.size(t)}else if(e.type==="play"){let{left:t,top:r,width:o}=e;jt={left:t,top:r,width:o}}else if(e.type==="sync"){let{game:t,...r}=e;ce.sync(t,r)}}});})();
