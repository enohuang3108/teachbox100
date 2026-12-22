"use strict";(()=>{var B=(e=new Float32Array(16))=>(e.fill(0),e[0]=e[5]=e[10]=e[15]=1,e);function me(e,t,r){let o=new Float32Array(16);for(let n=0;n<4;n++)for(let i=0;i<4;i++)o[n*4+i]=t[i]*r[n*4]+t[4+i]*r[n*4+1]+t[8+i]*r[n*4+2]+t[12+i]*r[n*4+3];return e.set(o),e}function ke(e,t){let[r,o,n,i,c,l,s,u,h,m,p,P,k,V,z,L]=Array.from(t),C=r*l-o*c,S=r*s-n*c,_=r*u-i*c,F=o*s-n*l,I=o*u-i*l,G=n*u-i*s,K=h*V-m*k,j=h*z-p*k,W=h*L-P*k,re=m*z-p*V,U=m*L-P*V,$=p*L-P*z,N=1/(C*$-S*U+_*re+F*W-I*j+G*K);return e[0]=(l*$-s*U+u*re)*N,e[1]=(n*U-o*$-i*re)*N,e[2]=(V*G-z*I+L*F)*N,e[3]=(p*I-m*G-P*F)*N,e[4]=(s*W-c*$-u*j)*N,e[5]=(r*$-n*W+i*j)*N,e[6]=(z*_-k*G-L*S)*N,e[7]=(h*G-p*_+P*S)*N,e[8]=(c*U-l*W+u*K)*N,e[9]=(o*W-r*U-i*K)*N,e[10]=(k*I-V*_+L*C)*N,e[11]=(m*_-h*I-P*C)*N,e[12]=(l*j-c*re-s*K)*N,e[13]=(r*re-o*j+n*K)*N,e[14]=(V*S-k*F-z*C)*N,e[15]=(h*F-m*S+p*C)*N,e}function Ge(e,t,r,o=[0,1,0]){let n=t[0]-r[0],i=t[1]-r[1],c=t[2]-r[2],l=Math.hypot(n,i,c)||1;n/=l,i/=l,c/=l;let s=o[1]*c-o[2]*i,u=o[2]*n-o[0]*c,h=o[0]*i-o[1]*n;l=Math.hypot(s,u,h),l<1e-8&&(c+=1e-4,s=o[1]*c-o[2]*i,u=o[2]*n-o[0]*c,h=o[0]*i-o[1]*n,l=Math.hypot(s,u,h)),s/=l,u/=l,h/=l;let m=i*h-c*u,p=c*s-n*h,P=n*u-i*s;return e.set([s,u,h,0,m,p,P,0,n,i,c,0,t[0],t[1],t[2],1]),e}function Wr(e,t,r,o,n,i,c){let l=2*i/(r-t),s=2*i/(o-n),u=(r+t)/(r-t),h=(o+n)/(o-n),m=-(c+i)/(c-i),p=-2*c*i/(c-i);return e.set([l,0,0,0,0,s,0,0,u,h,m,-1,0,0,p,0]),e}function Zt(e,{fov:t,aspect:r,near:o,far:n,view:i}){let c=o*Math.tan(Math.PI/180*.5*t),l=2*c,s=r*l,u=-.5*s;return i&&(u+=i.offsetX*s/i.fullWidth,c-=i.offsetY*l/i.fullHeight,s*=i.width/i.fullWidth,l*=i.height/i.fullHeight),Wr(e,u,u+s,c,c-l,o,n)}function nt(e,t,r,o,n,i,c){let l=1/(r-t),s=1/(o-n),u=1/(c-i);return e.set([2*l,0,0,0,0,2*s,0,0,0,0,-2*u,0,-(r+t)*l,-(o+n)*s,-(c+i)*u,1]),e}function Jt(e,[t,r,o],n=1){let i=n?1/(e[3]*t+e[7]*r+e[11]*o+e[15]):1;return[(e[0]*t+e[4]*r+e[8]*o+e[12]*n)*i,(e[1]*t+e[5]*r+e[9]*o+e[13]*n)*i,(e[2]*t+e[6]*r+e[10]*o+e[14]*n)*i]}function at([e,t,r]){let o=Math.cos(e/2),n=Math.cos(t/2),i=Math.cos(r/2),c=Math.sin(e/2),l=Math.sin(t/2),s=Math.sin(r/2);return[c*n*i+o*l*s,o*l*i-c*n*s,o*n*s+c*l*i,o*n*i-c*l*s]}function it(e,t,r,o){let[n,i,c,l]=r,s=n+n,u=i+i,h=c+c,m=n*s,p=n*u,P=n*h,k=i*u,V=i*h,z=c*h,L=l*s,C=l*u,S=l*h;return e.set([(1-(k+z))*o[0],(p+S)*o[0],(P-C)*o[0],0,(p-S)*o[1],(1-(m+z))*o[1],(V+L)*o[1],0,(P+C)*o[2],(V-L)*o[2],(1-(m+k))*o[2],0,t[0],t[1],t[2],1]),e}function ye([e,t,r],o){let n=Math.sin(o/2);return[e*n,t*n,r*n,Math.cos(o/2)]}function Mt(e,t){let[r,o,n,i]=e,[c,l,s,u]=t;return[r*u+i*c+o*s-n*l,o*u+i*l+n*c-r*s,n*u+i*s+r*l-o*c,i*u-r*c-o*l-n*s]}function er([e,t,r],[o,n,i,c]){let l=2*(n*r-i*t),s=2*(i*e-o*r),u=2*(o*t-n*e);return[e+c*l+n*u-i*s,t+c*s+i*l-o*u,r+c*u+o*s-n*l]}var _e=e=>`${e.x},${e.y}`,qr=(e,t)=>e.x===t.x&&e.y===t.y;var wt=[{x:1,y:3},{x:2,y:3}],St=e=>[{x:e.x,y:e.y-1},{x:e.x+1,y:e.y-1}];var At=(e,t)=>e.obstacles.find(r=>qr(r.cell,t));var Z=class e{constructor(t=0,r=0,o=0){this.x=t;this.y=r;this.z=o}set(t,r,o){return this.x=t,this.y=r,this.z=o,this}setY(t){return this.y=t,this}clone(){return new e(this.x,this.y,this.z)}copy(t){return this.set(t.x,t.y,t.z)}add(t){return this.set(this.x+t.x,this.y+t.y,this.z+t.z)}sub(t){return this.set(this.x-t.x,this.y-t.y,this.z-t.z)}addScaledVector(t,r){return this.set(this.x+t.x*r,this.y+t.y*r,this.z+t.z*r)}multiplyScalar(t){return this.set(this.x*t,this.y*t,this.z*t)}lerp(t,r){return this.set(this.x+(t.x-this.x)*r,this.y+(t.y-this.y)*r,this.z+(t.z-this.z)*r)}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.lengthSq())}normalize(){return this.multiplyScalar(1/(this.length()||1))}distanceTo(t){return Math.sqrt((this.x-t.x)**2+(this.y-t.y)**2+(this.z-t.z)**2)}applyQuaternion(t){return this.set(...er([this.x,this.y,this.z],t))}toArray(){return[this.x,this.y,this.z]}},O=(e,t,r)=>new Z(e,t,r);var kt={thickness:.07,size:.05};function tr(e,t,r,o){let[n,i,c]=[e,t,r].map(l=>Math.round(l*100));return .9+Math.abs(Math.sin(n*12.9+i*78.2+c*37.7+o)*43758.5)%1*.2}var Fe=({x:e,y:t})=>new Z(e-17/2,0,t-8/2),st=7,X=()=>(st=st*16807%2147483647)/2147483647,We=(e,t,r,o,n,i)=>{let c={shape:t,color:r,p:[o,n,i],r:[0,0,0],s:[1,1,1]};return e.push(c),c},g=(e,t,r,o,n,i,c,l)=>We(e,{k:"box",size:[t,r,o]},n,i,c,l),ae=(e,t,r,o,n,i,c,l,s=12)=>We(e,{k:"cylinder",top:t,bottom:r,h:o,seg:s},n,i,c,l),ve=e=>(e.r[1]=X()*6,e),Et=(e,t,r=0,o=0)=>{ve(ae(e,.09*t,.11*t,.4*t,"#9b6f4c",r,.2*t,o,6)),ve(ae(e,0,.46*t,.65*t,"#3f9a6c",r,.65*t,o,6)),ve(ae(e,0,.33*t,.55*t,"#4fb07c",r,1.02*t,o,6))},Tt=(e,t,r,o,n,i)=>We(e,{k:"ico",r:t},r,o,n,i),Xr=(e,t)=>{let r=Fe(t).add(O(X()*.2-.1,0,X()*.2-.1)),o=X(),n=.7+X()*.35;return o<.34?Et(e,n):o<.62?(ae(e,.1*n,.13*n,.5*n,"#9b6f4c",0,.25*n,0,6),ve(Tt(e,.42*n,"#62b56c",0,.78*n,0)),ve(Tt(e,.26*n,"#7cc67a",.16*n,1.05*n,.05))):o<.8?(ae(e,.08*n,.1*n,.36*n,"#9b6f4c",0,.18*n,0,6),ve(Tt(e,.32*n,"#4aa874",0,.86*n,0)).s[1]=1.8):(Et(e,.72,-.18,-.12),Et(e,.54,.22,.16)),r},Rt=(e,t,r,o)=>{let n=X()*6.28;return Array.from({length:r},(i,c)=>{let l=n+(c+X()*.6)/r*6.28,s=o*(.82+X()*.3);return[e+Math.cos(l)*s,-(t+Math.sin(l)*s)]})},Ct=(e,t,r,o,n)=>We(e,{k:"slab",points:t,height:o},n,0,r,0),Yr=(e,t)=>{let r=.82+X()*.36,o=X()<.4;if(X()<(t?.2:.5)){let l=X()*6.28,s=.05+X()*.09,u=Math.cos(l)*s,h=Math.sin(l)*s,m=.16+X()*.16,p=.12+X()*.12;return Ct(e,Rt(0,0,7,.48*r),.07,m,"#b9b1d4"),Ct(e,Rt(u,h,6,(.29+X()*.07)*r),.15+m,p,"#d3cde9"),o&&Ct(e,Rt(u*1.6,h*1.6,5,.18*r),.22+m+p,.14,"#b9b1d4"),!0}let i=(o?.58:.52)*r,c=(o?.66+X()*.2:.36+X()*.14)*r;return ve(We(e,{k:"bumpy",salt:X()*99,size:[i,c,i*.92]},"#b9b1d4",0,c*.55,0)),!1};function rr(e,t,r){st=1e3+e.id*97+e.cell.x*31+e.cell.y,X();let o=[];if(e.kind==="tree")return{position:Xr(o,e.cell),parts:o,layered:!1};let n=Yr(o,r);return{position:Fe(e.cell).add(t),parts:o,layered:n}}var Pt=(e,t)=>new Z(t.x-e.x,0,t.y-e.y);function lt(e,t,r){let o=t>0?Pt(e[t-1],e[t]):Pt(e[0],e[1]),n=t<e.length-1?Pt(e[t],e[t+1]):o.clone(),i=Fe(e[t]),c=i.clone().addScaledVector(o,-.5),l=i.clone().addScaledVector(n,.5),s=c.clone().multiplyScalar((1-r)**2).addScaledVector(i,2*r*(1-r)).addScaledVector(l,r*r),u=i.clone().sub(c).multiplyScalar(1-r).add(l.sub(i).multiplyScalar(r)).normalize();return{position:s,heading:u}}function _t(e,t){let r=[],o=(n,i,c,l,s,u,h)=>{let{position:m,heading:p}=lt(e,t,n);g(r,i,c,l,s,m.x-p.z*u,h,m.z+p.x*u).r[1]=-Math.atan2(p.z,p.x)};for(let n of[.17,.5,.83])o(n,.13,.06,.72,"#a8744c",0,.04);for(let n of[-.22,.22])for(let i=0;i<6;i++)o((i+.5)/6,.2,.07,.08,"#3b4560",n,.1);return r}function Ft(e,t,r){let o=[];g(o,2,.18,.95,"#cdc6dd",0,.09,0),g(o,1.4,.7,.68,"#f5dcb0",0,.5,0);for(let[n,i]of[[-.21,-.5],[.21,.5]])g(o,1.62,.1,.54,t,0,1,n).r[0]=i;return g(o,.26,.4,.04,"#4a3028",-.3,.38,.35),g(o,.28,.22,.04,"#7fc4e8",.3,.57,.35),g(o,.06,1.3,.06,"#3b4560",.9,.83,.3),g(o,.42,.26,.04,r,1.14,1.33,.3),{position:Fe(e[0]).add(O(.5,0,0)),parts:o}}function or(){st=7;let e=t=>{let r=[];for(let o of[-.25,.25])for(let n of[-.3,.3])ae(r,.13,.13,.09,"#22203a",o,.27,n).r[0]=Math.PI/2;return t(r),r};return[e(t=>{g(t,.9,.16,.56,"#3b4560",0,.4,0),g(t,.4,.58,.58,"#e2583a",-.23,.76,0),g(t,.5,.1,.66,"#f2c14e",-.23,1.1,0),ae(t,.22,.22,.5,"#e2583a",.19,.68,0).r[2]=Math.PI/2,ae(t,.24,.24,.07,"#3b4560",.42,.68,0).r[2]=Math.PI/2,ae(t,.1,.1,.06,"#ffe9a8",.47,.7,0).r[2]=Math.PI/2,ae(t,.11,.08,.28,"#3b4560",.29,1.02,0),g(t,.1,.13,.45,"#f2c14e",.47,.42,0)}),e(t=>{g(t,.82,.14,.56,"#3b4560",0,.4,0),g(t,.76,.28,.54,"#4a86c9",0,.61,0);for(let[r,o]of[[-.14,.82],[.11,.82],[-.02,.99]])ae(t,.1,.1,.64,"#a8744c",0,o,r,8).r[2]=Math.PI/2}),e(t=>{g(t,.82,.14,.56,"#3b4560",0,.4,0),g(t,.76,.28,.54,"#f2c14e",0,.61,0);for(let r=0;r<5;r++)ve(g(t,.22,.19,.22,"#c9bfe4",-.2+X()*.4,.83,-.12+X()*.24))})]}var It={r:.2,color:"#ffffff"},ee={sky:["#d3ecea","#d3ecea","#a9d8e8","#7fc0e0"],hemi:{sky:"#ffffff",ground:"#9a96c8",intensity:1.9},sun:{color:"#fff4df",intensity:1.5,shadow:2048,normalBias:.03},fill:"#ffe9c9",ground:{light:"#80cba7",dark:"#76c29e"}};var Lt=Math.PI/180,de=e=>Math.max(0,Math.min(1,e)),qe=e=>{let t=de(e);return t*t*t*(t*(t*6-15)+10)},Xe=e=>1-(1-de(e))**3,te=(e,t,r)=>e+(t-e)*r;function nr(e,t,r,o){let n=e.clone().sub(t),i=n.length(),c=Math.tan(r*Lt/2)*Math.max(1,1.3/o);return{look:t.clone(),azimuth:Math.atan2(n.x,n.z),elevation:Math.asin(n.y/i),height:2*i*c,fov:2*Math.atan(c)/Lt}}function zt(e,t,r){let o=Math.atan2(Math.sin(t.azimuth-e.azimuth),Math.cos(t.azimuth-e.azimuth));return{look:e.look.clone().lerp(t.look,r),azimuth:e.azimuth+o*r,elevation:te(e.elevation,t.elevation,r),height:e.height*(t.height/e.height)**r,fov:e.fov*(t.fov/e.fov)**r}}var ft=e=>e.height/2/Math.tan(e.fov*Lt/2);function he(e){let t=ft(e),r=Math.cos(e.elevation)*t;return new Z(e.look.x+r*Math.sin(e.azimuth),e.look.y+Math.sin(e.elevation)*t,e.look.z+r*Math.cos(e.azimuth))}function mt(e){let t=ft(e);return{near:Math.max(.1,t-60),far:t+120,fogNear:t+14,fogFar:t+44}}var ar=36,Ot=Math.PI/180,Ie=[{from:0,at:[-.3,.7,0],az:58,el:12,dist:5,open:.9},{from:0,at:[-.8,.75,-.3],az:12,el:14,dist:5.6,open:.9},{from:0,at:[.8,.5,0],az:-38,el:27,dist:8,open:.6},{from:.5,at:[0,.4,0],az:-50,el:30,dist:9.5,open:.45},{from:1,at:[.2,.7,-.6],az:-30,el:20,dist:7,open:.8},{from:1,at:[.5,.8,-.8],az:14,el:13,dist:5.6,open:.9},{from:1,at:[.3,.6,-.6],az:44,el:26,dist:7.5,open:.6},{from:.6,at:[0,0,0],az:24,el:44,dist:24,open:.3},{from:0,at:[1.6,.4,0],az:52,el:28,dist:9.5,open:.6}],ir=7,Hr=.2;function sr(e,t,r){let o=Math.max(1,1.25/r),n=l=>{let s=Ie[(l%Ie.length+Ie.length)%Ie.length],u=e.clone().lerp(t,s.from).add(new Z(...s.at));return[u.x,u.y,u.z,s.az*Ot,s.el*Ot,Math.log(s.dist*o),s.open]},i=l=>{let s=Math.floor(l),u=l-s,[h,m,p,P]=[s-1,s,s+1,s+2].map(n),[k,V,z,L,C,S,_]=m.map((F,I)=>F+.5*u*(p[I]-h[I]+u*(2*h[I]-5*F+4*p[I]-P[I]+u*(3*(F-p[I])+P[I]-h[I]))));return{look:new Z(k,V,z),azimuth:L,elevation:C,height:2*Math.exp(S)*Math.tan(ar*Ot/2),fov:ar,open:_}},c=null;return{at:i,advance:(l,s)=>{let u=i(l),h=i(l+.01),m=he(u).distanceTo(he(h))+u.look.distanceTo(h.look);return(l+s*Hr*.01*ft(u)/m)%Ie.length},blocks:l=>{if(!c){c=[];for(let s=0;s<Ie.length;s+=.08){let u=i(s);c.push({pose:u,eye:he(u)})}}for(let{pose:s,eye:u}of c){let h=s.look.x-u.x,m=s.look.z-u.z,p=Math.max(0,Math.min(1,((l.x-u.x)*h+(l.z-u.z)*m)/(h*h+m*m)));if(p<s.open&&u.y+(s.look.y-u.y)*p<1.7&&Math.hypot(u.x+h*p-l.x,u.z+m*p-l.z)<1.1)return!0}return!1}}}var xe=.93,se=-.17,Te=9.9,Ye=5.35,ze=-.35,Oo=Te/Ye,Vt=Math.cos(se),Bt=Math.sin(se),Dt=Math.sin(xe),Le=100/(2*Te),Vo={width:`${18*Le}cqw`,height:`${9*Le}cqw`,left:`calc(50% - ${18*Le/2}cqw)`,top:`calc(50% - ${9*Le/2}cqw)`,transform:`translate(${ze*Bt*Le}cqw, ${-ze*Dt*Vt*Le}cqw) matrix(${Vt}, ${Dt*Bt}, ${-Bt}, ${Dt*Vt}, 0, 0)`};var He=1500,cr=e=>Math.min(8500,4500+e*280);var Nt=1.1,jr=[0,0,0,1],ur=[0,1,0],Re=(e=new Z)=>({position:e,quaternion:jr,scale:1,visible:!0}),je={top:0,right:0,bottom:0,left:0},lr=Math.cos(xe)*30,Qe={eye:O(lr*Math.sin(se),Math.sin(xe)*30,ze+lr*Math.cos(se)),look:O(0,0,ze),near:.1,far:100},Ut={offset:O(-9,18,7),tall:.78};function fr(e,{reducedMotion:t,now:r}){let o={width:1,height:1},n={left:-Te,right:Te,top:Ye,bottom:-Ye},i={center:O(0,0,0),reach:18},c=(b,E)=>{i.center.copy(b),i.reach=E},l={intensity:0,position:O(0,1,0),target:O(0,0,0)},s=je,u=je,h=(b,E=1)=>{u={top:b.top*E,right:b.right*E,bottom:b.bottom*E,left:b.left*E};let{width:M,height:a}=m();return M/a},m=()=>({width:Math.max(1,o.width-u.left-u.right),height:Math.max(1,o.height-u.top-u.bottom),x:-u.left,y:-u.top}),p=null,P=0,k=[Re(),Re(),Re()],V=t?[]:[Re(),Re(),Re()],z=new Map,L=0,C=[],S="",_=0,F=0,I=0,G=0,K=1,j=[],W="play",re=0,U=null,$=null,N=je,pe="",Se={x:0,y:0},le={from:0,ms:1},J={solid:!1,tree:null,rock:null},q=1,Ce=!1,Ae=b=>{e.clear(),L=0,z=new Map;let E=new Map(b.obstacles.filter(M=>M.kind==="rock").map(M=>[_e(M.cell),M]));for(let M of b.obstacles){let a=new Z,f=!1;if(M.kind==="rock")for(let[v,y]of[[1,0],[-1,0],[0,1],[0,-1]]){let A=E.get(_e({x:M.cell.x+v,y:M.cell.y+y}));if(!A)continue;let R=(M.id*A.id+M.id+A.id)%5<3;a.addScaledVector(O(v,0,y),R?.15:-.07),f||=!!z.get(A.id)?.layered}let{position:d,parts:w,layered:x}=rr(M,a,f),T={...Re(d),id:M.id,layered:x,shown:1,debris:M.kind==="tree"?"#e0b07c":"#cfc8e6"};z.set(M.id,T),e.plant(T,w)}for(let{position:M,parts:a}of[Ft(wt,"#3f6fc4","#f2c14e"),Ft(St(b.goal),"#e2583a","#e2583a")])e.fixed(a,M);for(let M of[0,1])e.fixed(_t([b.goal,{x:b.goal.x+1,y:b.goal.y}],M),new Z);C=[],_=F=I=b.head},Q=(b,E,M=10)=>{for(let a=0;a<M;a++){let f=.07+Math.random()*.09,d=()=>Math.random()*.5-.25,w={size:f,color:E,turn:0,age:0,position:O(b.x+d(),.4+d(),b.z+d()),velocity:O(Math.random()*4-2,2+Math.random()*2.5,Math.random()*4-2)};j.push(w),e.chip(w)}},Je=(b,E)=>{let M=`${_e(b.goal)}`;(E.fresh||M!==S)&&(S=M,Ae(b));let a=new Set(b.obstacles.map(f=>f.id));if(z.forEach((f,d)=>{a.has(d)||(t||Q(f.position,f.debris),e.unplant(f),z.delete(d))}),b.path.length!==C.length){let f=Math.max(0,C.length-1);L>f&&e.trimRails(L=f),C=b.path;for(let d=f;d<C.length;d++)e.rail(_t(C,d)),L++}if(b.head!==I&&(F=_,I=b.head,G=r(),K=E.stepMs),(E.fresh||E.scene!==W)&&($=E.fresh?null:U??De(),N=u,p=null,P=0,W=E.scene,re=r(),pe="",Ce=!1,Se=b.goal,le={from:_,ms:cr(C.length-1-b.head)},W==="crash")){let f=C[C.length-2],d=C[C.length-1],w={x:2*d.x-f.x,y:2*d.y-f.y},x=At(b,w),T=(x&&z.get(x.id))??null,v=[...wt,...St(b.goal)].some(ot=>_e(ot)===_e(w));J={solid:!!x||v,tree:x?.kind==="tree"?T:null,rock:x?.kind==="rock"?T:null};let y=d.x-f.x,A=d.y-f.y,R=ot=>[0,1,2].filter(Kt=>At(b,{x:d.x+y*Kt-A*ot,y:d.y+A*Kt+y*ot})).length,H=A*9+y*7>0?1:-1;q=R(H)<=R(-H)?H:-H}},Be=(b,E)=>{let M=Math.max(-.4,Math.min(C.length-.6,E)),a=Math.max(0,Math.min(C.length-1,Math.round(M))),{position:f,heading:d}=lt(C,a,M-a+.5);b.position.copy(f),b.quaternion=ye(ur,-Math.atan2(d.z,d.x))},De=()=>{let b=O(Math.cos(se),0,-Math.sin(se)),E=O(-Math.sin(xe)*Math.sin(se),Math.cos(xe),-Math.sin(xe)*Math.cos(se));return{look:O(0,0,ze).addScaledVector(b,(n.left+n.right)/2).addScaledVector(E,(n.top+n.bottom)/2),azimuth:se,elevation:xe,height:n.top-n.bottom,fov:2}},be=b=>{let E=Math.max(0,Math.min(C.length-1,Math.round(b))),{position:M,heading:a}=lt(C,E,de(b-E+.5)),f=b-(C.length-.5);return{position:f>0?M.addScaledVector(a,f):M,heading:a}},et=b=>{let E=C.length-1,M=k[0].position;if(E-_<4.2&&b>2.6){let w=be(E).position,x=Xe((b-le.ms/1e3)/2+1);return{name:"platform",eye:w.clone().add(O(te(4.6,3.5,x),te(.7,1,x),te(1.5,1.9,x))),look:M.clone().lerp(w,.55).add(O(-.2,.75,-.35)),fov:38}}let a=O(0,0,0),f=O(0,0,0);for(let w=0;w<9;w++){let x=be(_+2.4+w*.35);a.addScaledVector(x.position,1/9),f.add(x.heading)}f.normalize(),a.add(O(-f.z,0,f.x).multiplyScalar(.9));let d=a.clone().sub(M).setY(0);return d.length()<2.8&&a.copy(M).addScaledVector(d.lengthSq()>.01?d.normalize():f,2.8),{name:"chase",eye:a.setY(1),look:M.clone().add(O(0,.7,0)),fov:42}},Pe=()=>{let{position:b,heading:E}=be(C.length-1);return{position:b,heading:E,side:O(-E.z,0,E.x)}},Ee=b=>{let{position:E,heading:M,side:a}=Pe(),f=E.clone().addScaledVector(M,J.solid?0:.9);if(b<3.5){let w=Xe(b/3.5),[x,T]=J.solid?[1.5,3.4]:[4.1,2.1];return{name:"ground",eye:E.clone().addScaledVector(M,x).addScaledVector(a,q*te(T+.7,T,w)).setY(te(.4,.7,w)),look:k[0].position.clone().lerp(f,.6).setY(.6),fov:40,width:1.8}}let d=qe((b-3.5)/3.2);return{name:"aftermath",eye:f.clone().addScaledVector(M,-te(1.2,2.2,d)).addScaledVector(a,q*te(3.2,4.6,d)).setY(te(2.4,5.2,d)),look:k[0].position.clone().lerp(E,.4).setY(.3),fov:46,width:1.8}},ie=(b,E,M,a,f,d,w)=>{let{position:x,heading:T}=be(E),v=ye(ur,-Math.atan2(T.z,T.x)+a),y=Mt(Mt(v,ye([1,0,0],f)),ye([0,0,1],d));b.quaternion=y,b.position.copy(x).add(O(-T.z,0,T.x).multiplyScalar(M)).add(w.clone().applyQuaternion(v)).sub(w.clone().applyQuaternion(y))},xt=b=>{let E=C.length-1,M=He/1e3,a=Math.min(2.6,E-1.7);if(b<M){_=E+.1-a*(1-b/M),k.forEach((T,v)=>Be(T,_-v*1.02));return}let{position:f,heading:d}=Pe(),w=de((b-M)/1.7),x=Xe(w);if(J.solid){let T=Math.sin(Math.min(1,w*2.2)*Math.PI)*.22,v=(J.tree?.16:.34)*Xe(w*2)+T;ie(k[0],E+.1+.12*x,0,q*.22*x,0,v,O(-.4,0,0)),ie(k[1],E-.92+.14*x,q*.3*x,-q*.75*x,q*T*.8,0,O(0,0,q*.34)),ie(k[2],E-1.94+.2*x,-q*.12*x,q*.4*x,0,0,O(0,0,0)),J.tree&&(J.tree.quaternion=ye([d.z,0,-d.x],1.2*de(w*1.5)**2))}else{let T=de((w-.12)/.5)**2,v=Math.sin(de((w-.62)/.3)*Math.PI)*.12;ie(k[0],E+.1+1.35*x,q*.4*x,-q*.6*x,q*(1.5*T-v),0,O(0,0,q*.26)),ie(k[1],E-.92+1.15*x,-q*.1*x,q*.45*x,q*Math.sin(w*Math.PI)*.35,0,O(0,0,q*.34)),ie(k[2],E-1.94+1.05*x,0,-q*.14*x,0,0,O(0,0,0)),z.forEach(y=>{!y.visible||Math.hypot(y.position.x-k[0].position.x,y.position.z-k[0].position.z)>.8||(Q(y.position,y.debris),y.scale=0,y.visible=!1)})}if(!Ce){Ce=!0;let T=f.clone().addScaledVector(d,.55);Q(T,"#a8825c",16),Q(T,"#f3ead8",12),J.tree&&Q(T,"#62b56c",12),J.rock&&Q(T,"#cfc8e6",12)}},Ne=(b,E,M)=>{z.forEach(a=>{let f=1;if(b&&a!==J.tree&&a!==J.rock){let w=b.look.x-b.eye.x,x=b.look.z-b.eye.z,T=de(((a.position.x-b.eye.x)*w+(a.position.z-b.eye.z)*x)/(w*w+x*x));Math.hypot(b.eye.x+w*T-a.position.x,b.eye.z+x*T-a.position.z)<Math.max(1.1,.75*(b.width??1))*te(1,.7,T)&&te(b.eye.y,b.look.y,T)<2.4&&(f=0)}b&&!M&&(f=Math.min(f,a.shown)),a.shown=f;let d=M?f:te(a.scale,f,Math.min(1,E*9));a.scale=Math.abs(d-f)<.01?f:d,a.visible=a.scale>.01})},tt=(b,E)=>{let M=(b-re)/1e3,a=$&&M<2.6;if(W==="ready"){let v=h(s);if(!p){let y=p=sr(k[0].position,Fe(Se),v);z.forEach(A=>{A.visible=!y.blocks(A.position),A.scale=A.visible?1:0}),c(O(0,0,0),18)}return P=t?ir:p.advance(P,E),U=p.at(P),pe="ready",l.intensity=Nt,l.position.copy(he(U)).setY(he(U).y+2),l.target.copy(U.look),U}if(t||W==="play"&&!a)return pe!=="play"&&(pe="play",J={solid:!1,tree:null,rock:null},c(O(0,0,0),18),Ne(null,0,!0)),l.intensity=0,U=null,u=je,null;if(W==="play"){let v=qe(M/2.6);return v>.35&&Ne(null,E,!1),l.intensity=Nt*(1-v),U=zt($,De(),v),h(N,1-v),U}let f=h(je),d=W==="arrive"?et(M):Ee(M),w=W==="arrive"&&$&&M<2.4;Ne(d,E,pe!==d.name&&!w),pe=d.name,c(d.look.clone().setY(0),9),U=nr(d.eye,d.look,d.fov,f),w&&(U=zt($,U,qe(M/2.4)));let x=W==="crash"?M-He/1e3:-1,T=x>0?Math.exp(-x*4)*.16:0;return U.look.add(O(0,Math.sin(b/900)*.012+Math.sin(b/23)*T,Math.sin(b/1300)*.015+Math.sin(b/31)*T)),l.intensity=Nt*(w?qe(M/2.4):1),l.position.copy(d.eye).setY(d.eye.y+2),l.target.copy(d.look),U},rt=b=>{let a=1.5384615384615383;return b<.2?a*b*b/(2*.2):b<1-.5?a*(b-.2/2):1-a*(1-Math.min(1,b))**2/(2*.5)},Ue=r();return{sync:Je,frame:b=>{let E=(b-re)/1e3,M=Math.min(.05,(b-Ue)/1e3);if(Ue=b,C.length>1){W==="crash"?xt(t?99:E):(t?_=I:W==="arrive"?_=te(le.from,C.length-1,rt((b-re)/le.ms)):_=F+(I-F)*Math.min(1,(b-G)/K),k.forEach((d,w)=>Be(d,_-w*1.02)));let f=W==="crash"&&E>=He/1e3;V.forEach((d,w)=>{d.visible=!f;let x=(b/900+w/3)%1,{heading:T}=be(_);d.position.copy(k[0].position).addScaledVector(T,.29-x*.9).setY(k[0].position.y+1.25+x*1.1),d.scale=(.4+x)*(1-x**4)})}let a=tt(b,M);return W==="crash"&&E>He/1e3&&E<2.9&&(M*=.35),j=j.filter(f=>(f.velocity.y-=12*M,f.position.addScaledVector(f.velocity,M),f.turn+=M*6,f.age+=M,f.age<.7?!0:(e.unchip(f),!1))),a},train:k,puffs:V,ortho:n,sun:i,fill:l,get window(){return m()},get obstacles(){return z.values()},get debris(){return j},resize:({width:b,height:E,play:M,insets:a})=>{let f=2*Te/M.width;n.left=-Te-M.left*f,n.right=n.left+b*f,n.top=Ye+M.top*f,n.bottom=n.top-E*f,o={width:b,height:E},s=a,p=null}}}var Me=`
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
`,ge=`#version 300 es
precision highp float;
${Me}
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
}`,$e=`#version 300 es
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
  #ifdef HAZE
    float haze = smoothstep(1.0, 24.0, distance(uCameraPos, vW) - uFocus) * (1.0 - smoothstep(12.0, 48.0, uFocus));
    fragColor.rgb = mix(mix(fragColor.rgb, vec3(1.0, 0.93, 0.78), haze * 0.45), vec3(1.0), uFlash);
  #endif
}`,dt=`#version 300 es
precision highp float;
${Me}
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
}`,Gt=`#version 300 es
precision highp float;
${Me}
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
    #ifdef SLOT
      fragColor = vec4(sRGB(t.rgb * uColor), t.a * uOpacity); // SRGB8_ALPHA8 \u7684\u8CBC\u5716\uFF1A\u53D6\u51FA\u4F86\u5C31\u662F\u7DDA\u6027\u7684
    #else
    fragColor = vec4(t.rgb * sRGB(uColor), t.a * uOpacity);
    #endif
  #else
    fragColor = vec4(sRGB(uColor), uOpacity);
  #endif
}`,Wt=`#version 300 es
precision highp float;
${Me}
uniform mat4 uLightViewProj;
void main() { gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,qt=`#version 300 es
precision mediump float;
void main() {}`,dr=`#version 300 es
precision highp float;
${Me}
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
}`,pr=`#version 300 es
precision highp float;
${Me}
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
void main() { fragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.62, 0.98, f) * 0.85); }`;var ht=e=>e.flatMap(t=>[t[0],t[1],t[2]]);function yr(e,t,r){let o=[e/2,t/2,r/2],n=[];for(let i=0;i<3;i++)for(let c of[1,-1]){let l=(i+1)%3,s=(i+2)%3,u=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([h,m])=>{let p=[0,0,0];return p[i]=c*o[i],p[l]=h*c*o[l],p[s]=m*o[s],p});n.push(u[0],u[1],u[2],u[0],u[2],u[3])}return ht(n)}function vr(e,t,r,o){let n=[],i=(c,l,s)=>{let u=s/o*Math.PI*2;return[c*Math.sin(u),l,c*Math.cos(u)]};for(let c=0;c<o;c++){let l=i(e,r/2,c),s=i(t,-r/2,c),u=i(t,-r/2,c+1),h=i(e,r/2,c+1);e>0&&n.push(l,s,h,l,h,[0,r/2,0]),t>0&&n.push(s,u,h,u,s,[0,-r/2,0])}return ht(n)}var D=(1+Math.sqrt(5))/2,ne=1/D,xr=(e,t)=>ht(t.map(r=>{let o=e[r],n=Math.hypot(o[0],o[1],o[2]);return[o[0]/n,o[1]/n,o[2]/n]}));var Mr=()=>xr([[-1,D,0],[1,D,0],[-1,-D,0],[1,-D,0],[0,-1,D],[0,1,D],[0,-1,-D],[0,1,-D],[D,0,-1],[D,0,1],[-D,0,-1],[-D,0,1]],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1]),wr=()=>xr([[-1,-1,-1],[-1,-1,1],[-1,1,-1],[-1,1,1],[1,-1,-1],[1,-1,1],[1,1,-1],[1,1,1],[0,-ne,-D],[0,-ne,D],[0,ne,-D],[0,ne,D],[-ne,-D,0],[-ne,D,0],[ne,-D,0],[ne,D,0],[-D,0,-ne],[D,0,-ne],[-D,0,ne],[D,0,ne]],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9]);function Qr([e,t],[r,o],[n,i]){let c=e-r,l=t-o,s=n-e,u=i-t,h=Math.hypot(c,l),m=Math.hypot(s,u),p=c*u-l*s;if(Math.abs(p)<=Number.EPSILON)return c*s+l*u>0?[-l/h,c/h]:[c/h*Math.SQRT2,l/h*Math.SQRT2];let P=r-l/h,k=o+c/h,V=n-u/m,z=i+s/m,L=((V-P)*u-(z-k)*s)/p,C=P+c*L-e,S=k+l*L-t,_=C*C+S*S,F=_<=2?1:Math.sqrt(_/2);return[C/F,S/F]}function gr(e){let t=(n,i,c)=>(i[0]-n[0])*(c[1]-n[1])-(i[1]-n[1])*(c[0]-n[0]),r=e.map((n,i)=>i),o=[];for(;r.length>3;){let n=r.findIndex((c,l)=>{let[s,u,h]=[r.at(l-1),r[l],r[(l+1)%r.length]],[m,p,P]=[e[s],e[u],e[h]];return t(m,p,P)<0&&r.every(k=>k===s||k===u||k===h||!(t(m,p,e[k])<=0&&t(p,P,e[k])<=0&&t(P,m,e[k])<=0))}),i=Math.max(0,n);o.push([r.at(i-1),r[i],r[(i+1)%r.length]]),r.splice(i,1)}return o.push(r),o}function Sr(e,t,r,o){let i=e.reduce((h,m,p)=>{let P=e.at(p-1);return h+P[0]*m[1]-m[0]*P[1]},0)<0?e:[...e].reverse(),c=i.length,l=i.map((h,m)=>{let p=Qr(h,i[(m+c-1)%c],i[(m+1)%c]);return[h[0]+p[0]*o,h[1]+p[1]*o]}),s=[[i,-r],[l,0],[l,t],[i,t+r]].map(([h,m])=>h.map(([p,P])=>[p,m,-P])),u=[];for(let[h,m,p]of gr(i))u.push(s[0][h],s[0][m],s[0][p],s[3][p],s[3][m],s[3][h]);for(let h=0;h<3;h++)for(let m=0;m<c;m++){let p=(m+c-1)%c,P=s[h][m],k=s[h][p],V=s[h+1][m];u.push(P,k,V,k,s[h+1][p],V)}return ht(u)}function Ke(e){let t=e.length/3,r=[1/0,1/0,1/0],o=[-1/0,-1/0,-1/0];for(let i=0;i<e.length;i++)r[i%3]=Math.min(r[i%3],e[i]),o[i%3]=Math.max(o[i%3],e[i]);let n=Uint16Array.from({length:e.length},(i,c)=>Math.round((e[c]-r[c%3])/(o[c%3]-r[c%3]||1)*65535));return{v:t,i:t,min:r,max:o,big:!1,flat:!0,pos:0,nor:-1,idx:0,arrays:{pos:n,nor:null,idx:Uint16Array.from({length:t},(i,c)=>c)}}}var $r=[1/0,1,.7],Kr=.5,Ar=e=>e!==void 0&&e<=4?1:0;function Er({dpr:e,cap:t,width:r,height:o,level:n}){let i=Math.min(e||1,t);if(n<=0||r<1||o<1)return i;let c=Math.sqrt(2073600/(r*o))*$r[Math.min(n,2)];return Math.max(Math.min(i,c),Math.min(i,Kr))}var Tr={antialias:!0,alpha:!0,premultipliedAlpha:!0};function Rr(e,t,r){let o=Er({...e,cap:t,level:r});return[Math.max(1,Math.round(e.width*o)),Math.max(1,Math.round(e.height*o))]}function Cr(){let e=1,t=0,r=0,o=null,n=null,i=null,c=0,l=0,s=0,u=0,h=0,m=()=>{if(!o||!i)return;c++;let[p,P]=Rr(i,e,t);n&&r&&n.setShadowSize(t>=1?Math.min(r,1024):r),o.width!==p&&(o.width=p),o.height!==P&&(o.height=P),n?.setSize(o.width,o.height)};return{start(p){t=Ar(p.deviceMemory),e=p.cap},attach(p,P){o=p,n=P,m()},shadow(p){r=p,m()},size(p){i={width:p.width,height:p.height,dpr:p.dpr},m()},get current(){return i},get version(){return c},watch(p){if(t>=2||!i)return;let P=h?p-h:0;if(h=p,!P)return;if(l<1200){l+=P;return}if(s+=P,u++,s<1500)return;let k=s/u;s=0,u=0,!(k<=45)&&(t++,l=0,m())}}}function Pr(e,t=new Float32Array(24)){for(let r=0;r<6;r++){let o=r>>1,n=r&1?-1:1,i=e[3]+n*e[o],c=e[7]+n*e[4+o],l=e[11]+n*e[8+o],s=e[15]+n*e[12+o],u=Math.hypot(i,c,l)||1;i/=u,c/=u,l/=u,s/=u,t.set([i,c,l,s],r*4)}return t}function kr(e,t){if(!t.bounds)return!0;let r=t.model,[o,n,i]=t.bounds.c,c=r[0]*o+r[4]*n+r[8]*i+r[12],l=r[1]*o+r[5]*n+r[9]*i+r[13],s=r[2]*o+r[6]*n+r[10]*i+r[14],u=Math.sqrt(Math.max(r[0]*r[0]+r[1]*r[1]+r[2]*r[2],r[4]*r[4]+r[5]*r[5]+r[6]*r[6],r[8]*r[8]+r[9]*r[9]+r[10]*r[10])),h=t.bounds.r*u;for(let m=0;m<24;m+=4)if(e[m]*c+e[m+1]*l+e[m+2]*s+e[m+3]<-h)return!1;return!0}var Y={aPos:0,aNor:1,aInst:2,aInstColor:6,aColor:7,aUv:8};function _r(e,{lazy:t=!1,haze:r=!1}={}){let o=e.getExtension("KHR_parallel_shader_compile");function n(a,f,d){let w=v=>v.replace("#version 300 es",`#version 300 es
${d.map(y=>`#define ${y}`).join(`
`)}`),x=e.createProgram();for(let[v,y]of[[e.VERTEX_SHADER,a],[e.FRAGMENT_SHADER,f]]){let A=e.createShader(v);e.shaderSource(A,w(y)),e.compileShader(A),e.attachShader(x,A)}for(let[v,y]of Object.entries(Y))e.bindAttribLocation(x,y,v);e.linkProgram(x);let T=new Map;return{program:x,ready:()=>!o||e.getProgramParameter(x,o.COMPLETION_STATUS_KHR),check(){if(!e.getProgramParameter(x,e.LINK_STATUS))throw new Error(`shader\uFF1A${e.getProgramInfoLog(x)}`)},u(v){return T.has(v)||T.set(v,e.getUniformLocation(x,v)),T.get(v)}}}let i=r?["HAZE"]:[],c=0,l={toon:()=>n(ge,$e,i),toonInst:()=>n(ge,$e,[...i,"INSTANCED"]),toonFlat:()=>n(ge,$e,[...i,"FLAT"]),toonFlatInst:()=>n(ge,$e,[...i,"FLAT","INSTANCED"]),basic:()=>n(dt,Oe,[]),basicInst:()=>n(dt,Oe,["INSTANCED"]),basicMap:()=>n(Gt,Oe,["MAP"]),depth:()=>n(Wt,qt,[]),depthInst:()=>n(Wt,qt,["INSTANCED"])},s={};for(let a of Object.keys(l))t?Object.defineProperty(s,a,{configurable:!0,enumerable:!1,get(){let f=l[a]();return Object.defineProperty(s,a,{value:f,enumerable:!0}),f}}):s[a]=l[a]();let u=new Map,h={lambert:[dr,hr],rim:[pr,br],basicUv:[Gt,Oe],basicTint:[dt,Oe]};function m(a,f){let d=`${a}|${f.join(",")}`;return u.has(d)||u.set(d,n(...h[a],f)),u.get(d)}function p(a,f){let d=`custom|${f.join(",")}|${a.vs}|${a.fs}`;return u.has(d)||u.set(d,n(a.vs,a.fs,f)),u.get(d)}function P(a,f){let d=1;for(let[w,x]of Object.entries(f)){let T=a.u(w);typeof x=="number"?e.uniform1f(T,x):"length"in x?x.length===2?e.uniform2fv(T,x):x.length===3?e.uniform3fv(T,x):x.length===4?e.uniform4fv(T,x):e.uniformMatrix4fv(T,!1,x):(e.activeTexture(e.TEXTURE0+d),e.bindTexture(e.TEXTURE_2D,tt(x)),e.uniform1i(T,d++))}}let k=()=>Object.values(s).every(a=>a.ready()),V={sky:[1,1,1],ground:[1,1,1],intensity:0},z=0,L=null,C=0,S=null,_=null,F=!0;function I(a){a!==C&&(S&&e.deleteTexture(S),_&&e.deleteFramebuffer(_),C=a,S=e.createTexture(),e.bindTexture(e.TEXTURE_2D,S),e.texStorage2D(e.TEXTURE_2D,1,e.DEPTH_COMPONENT24,a,a),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_COMPARE_FUNC,e.LEQUAL),_=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,_),e.framebufferTexture2D(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.TEXTURE_2D,S,0),e.drawBuffers([e.NONE]),e.bindFramebuffer(e.FRAMEBUFFER,null),F=!0)}let G=new Map,K,j=0;function W(a){let f=a.arrays?a:a.pos,d=G.get(f);if(d&&d.version!==a.version&&a.arrays&&(e.bindVertexArray(null),e.bindBuffer(e.ARRAY_BUFFER,d.pos),e.bufferData(e.ARRAY_BUFFER,a.arrays.pos,e.DYNAMIC_DRAW),d.nor&&a.arrays.nor&&(e.bindBuffer(e.ARRAY_BUFFER,d.nor),e.bufferData(e.ARRAY_BUFFER,a.arrays.nor,e.DYNAMIC_DRAW)),d.version=a.version),d)return d;e.bindVertexArray(null);let w=(y,A)=>{let R=e.createBuffer();return e.bindBuffer(y,R),e.bufferData(y,A,e.STATIC_DRAW),R};if(a.arrays){let y={pos:w(e.ARRAY_BUFFER,a.arrays.pos),nor:a.arrays.nor&&!a.flat?w(e.ARRAY_BUFFER,a.arrays.nor):null,idx:w(e.ELEMENT_ARRAY_BUFFER,a.arrays.idx),col:a.arrays.col?w(e.ARRAY_BUFFER,a.arrays.col):null,uv:a.arrays.uv?w(e.ARRAY_BUFFER,a.arrays.uv):null,version:a.version};return G.set(f,y),y}let x=a.wide?new Int32Array(K,j+a.idx,a.i):new Int16Array(K,j+a.idx,a.i),T=a.big?new Uint32Array(a.i):new Uint16Array(a.i);for(let y=0,A=0;y<a.i;y++)T[y]=A+=x[y];let v={pos:w(e.ARRAY_BUFFER,new Uint16Array(K,j+a.pos,a.v*3)),nor:a.flat?null:w(e.ARRAY_BUFFER,new Int8Array(K,j+a.nor,a.v*2)),idx:w(e.ELEMENT_ARRAY_BUFFER,T),col:a.colored&&a.col!==void 0?w(e.ARRAY_BUFFER,new Uint8Array(K,j+a.col,a.v*4)):null,uv:null};return G.set(f,v),v}let re=new WeakMap;function U(a){a.geo.arrays&&a.geo.version!==void 0&&W(a.geo);let f=re.get(a);if(f&&!a.dirty)return f.vao;if(!f){let d=W(a.geo),w=e.createVertexArray();e.bindVertexArray(w),e.bindBuffer(e.ARRAY_BUFFER,d.pos),e.enableVertexAttribArray(Y.aPos),e.vertexAttribPointer(Y.aPos,3,e.UNSIGNED_SHORT,!0,6,0),d.nor&&(e.bindBuffer(e.ARRAY_BUFFER,d.nor),e.enableVertexAttribArray(Y.aNor),e.vertexAttribPointer(Y.aNor,2,e.BYTE,!0,2,0)),d.col&&(e.bindBuffer(e.ARRAY_BUFFER,d.col),e.enableVertexAttribArray(Y.aColor),e.vertexAttribPointer(Y.aColor,3,e.UNSIGNED_BYTE,!0,4,0)),d.uv&&(e.bindBuffer(e.ARRAY_BUFFER,d.uv),e.enableVertexAttribArray(Y.aUv),e.vertexAttribPointer(Y.aUv,2,e.FLOAT,!1,8,0)),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,d.idx);let x=null,T=null;if(a.instances){x=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,x);for(let v=0;v<4;v++)e.enableVertexAttribArray(Y.aInst+v),e.vertexAttribPointer(Y.aInst+v,4,e.FLOAT,!1,64,v*16),e.vertexAttribDivisor(Y.aInst+v,1);a.instances.colors&&(T=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,T),e.enableVertexAttribArray(Y.aInstColor),e.vertexAttribPointer(Y.aInstColor,3,e.FLOAT,!1,12,0),e.vertexAttribDivisor(Y.aInstColor,1))}f={vao:w,inst:x,color:T},re.set(a,f)}return a.instances&&(e.bindVertexArray(f.vao),e.bindBuffer(e.ARRAY_BUFFER,f.inst),e.bufferData(e.ARRAY_BUFFER,a.instances.matrices,e.DYNAMIC_DRAW),f.color&&a.instances.colors&&(e.bindBuffer(e.ARRAY_BUFFER,f.color),e.bufferData(e.ARRAY_BUFFER,a.instances.colors,e.DYNAMIC_DRAW)),a.cast&&!a.lazyShadow&&(F=!0)),a.dirty=!1,f.vao}let $=B(),N=B(),pe=B(),Se=B(),le=B(),J=B(),q=new Float32Array(24),Ce=new Float32Array(24),Ae=[0,0,0],Q={bias:0,normalBias:0,radius:1},Je=[1,0,0],Be=[.64,.66,.82],De=[0,1,0];function be(a){Q=a;let f=ke(B(),Ge(B(),a.position,a.target)),d=nt(B(),a.camera.left,a.camera.right,a.camera.top,a.camera.bottom,a.camera.near,a.camera.far);me(Se,d,f),Pr(Se,Ce);let w=a.position[0]-a.target[0],x=a.position[1]-a.target[1],T=a.position[2]-a.target[2],v=Math.hypot(w,x,T)||1;De=[w/v,x/v,T/v],me(le,new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),Se),I(a.size),F=!0}let et=new Map,Pe=a=>a.slot===!0,Ee=new Map,ie=e.getExtension("EXT_texture_filter_anisotropic");function xt(a,f,d=1){let w=Ee.get(a),x=!w;w||Ee.set(a,w=e.createTexture()),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,w),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.SRGB8_ALPHA8,e.RGBA,e.UNSIGNED_BYTE,f),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),x&&(e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),ie&&d>1&&e.texParameterf(e.TEXTURE_2D,ie.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(d,e.getParameter(ie.MAX_TEXTURE_MAX_ANISOTROPY_EXT))))}function Ne(a){let f=Ee.get(a);f&&(e.deleteTexture(f),Ee.delete(a))}function tt(a){if(Pe(a))return Ee.get(a)??null;let f=et.get(a);return f||(f=e.createTexture(),e.bindTexture(e.TEXTURE_2D,f),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,a),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),et.set(a,f),f)}let rt=1,Ue=1,fe={last:0,shadow:0,seen:0,live:0};function b(a,f){e.uniform3f(a.u("uQMin"),f.min[0],f.min[1],f.min[2]),e.uniform3f(a.u("uQScale"),f.max[0]-f.min[0],f.max[1]-f.min[1],f.max[2]-f.min[2])}function E(a,f){e.bindVertexArray(U(a)),e.uniformMatrix4fv(f.u("uModel"),!1,a.model),b(f,a.geo);let d=a.geo.big?e.UNSIGNED_INT:e.UNSIGNED_SHORT;a.instances?e.drawElementsInstanced(e.TRIANGLES,a.geo.i,d,0,a.instances.count):a.range?e.drawElements(e.TRIANGLES,a.range.count,d,a.range.start*(a.geo.big?4:2)):e.drawElements(e.TRIANGLES,a.geo.i,d,0),fe.last++}function M(a){fe.last=0,fe.shadow=0;let f=a.filter(v=>v.visible!==!1&&(!v.instances||v.instances.count>0));Pr(me(J,N,$),q);let d=f.filter(v=>kr(q,v));if(fe.seen=d.length,fe.live=f.length,f.forEach(U),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),F&&_){e.bindFramebuffer(e.FRAMEBUFFER,_),e.viewport(0,0,C,C),e.clear(e.DEPTH_BUFFER_BIT),e.cullFace(e.FRONT);for(let v of[!1,!0]){let y=v?s.depthInst:s.depth;e.useProgram(y.program),e.uniformMatrix4fv(y.u("uLightViewProj"),!1,Se);for(let A of f)A.cast&&!!A.instances===v&&kr(Ce,A)&&E(A,y)}e.bindFramebuffer(e.FRAMEBUFFER,null),F=!1,fe.shadow=fe.last}e.viewport(0,0,rt,Ue),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.cullFace(e.BACK),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S);for(let[v,y]of[[!1,!1],[!0,!1],[!1,!0],[!0,!0]]){let A=y?v?s.toonFlatInst:s.toonFlat:v?s.toonInst:s.toon;if(d.some(R=>R.mat.k==="toon"&&!!R.instances===v&&!!R.geo.flat===y)){e.useProgram(A.program),e.uniformMatrix4fv(A.u("uView"),!1,$),e.uniformMatrix4fv(A.u("uProj"),!1,N),e.uniformMatrix4fv(A.u("uShadowMatrix"),!1,le),e.uniform3f(A.u("uCameraPos"),...Ae),e.uniform1f(A.u("uNormalBias"),Q.normalBias),e.uniform3f(A.u("uSideRight"),...Je),e.uniform3f(A.u("uShadow"),...Be),e.uniform1i(A.u("uShadowMap"),0),e.uniform2f(A.u("uShadowMapSize"),C,C),e.uniform1f(A.u("uShadowBias"),Q.bias),e.uniform1f(A.u("uShadowRadius"),Q.radius),r&&e.uniform1f(A.u("uFocus"),c),v&&e.vertexAttrib3f(Y.aInstColor,1,1,1),e.vertexAttrib3f(Y.aColor,1,1,1);for(let R of d){if(R.mat.k!=="toon"||!!R.instances!==v||!!R.geo.flat!==y)continue;let H=R.mat;e.uniform3f(A.u("uTop"),...H.top),e.uniform3f(A.u("uLeft"),...H.left),e.uniform3f(A.u("uRight"),...H.right),e.uniform1f(A.u("uBrick"),H.brick),e.uniform1f(A.u("uAO"),H.ao),e.uniform1f(A.u("uAOBase"),H.aoBase),e.uniform1f(A.u("uCrack"),H.crack),e.uniform1f(A.u("uShade"),H.shade),e.uniform1f(A.u("uTint"),H.tint),e.uniform3f(A.u("uPane"),...H.pane),e.uniform3f(A.u("uHole"),...H.hole),e.uniform1f(A.u("uDepth"),H.depth),e.uniform4f(A.u("uChecker"),...H.checker??[0,0,0,0]),e.uniform1f(A.u("uReceive"),R.receive?1:0),r&&e.uniform1f(A.u("uFlash"),H.flash??0),E(R,A)}}}let w=v=>{let y=v.mat,A=[...v.instances?["INSTANCED"]:[]],R;y.k==="custom"?R=p(y,A):y.k==="rim"?R=m("rim",A):y.k==="lambert"?R=m("lambert",[...A,...v.geo.flat?["FLAT"]:[],...y.map?["MAP"]:[],...y.map&&Pe(y.map)?["SLOT"]:[],...L?["SCENIC"]:[],...y.checker?["CHECKER"]:[]]):y.tint?R=m("basicTint",[...A,"TINT"]):y.map&&v.geo.arrays?.uv?R=m("basicUv",Pe(y.map)?["MAP","UV","SLOT"]:["MAP","UV"]):R=y.map?s.basicMap:v.instances?s.basicInst:s.basic,e.useProgram(R.program),e.uniformMatrix4fv(R.u("uView"),!1,$),e.uniformMatrix4fv(R.u("uProj"),!1,N),y.k==="custom"?(P(R,y.uniforms),y.shadow&&(e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S),e.uniform1i(R.u("uShadowMap"),0),e.uniformMatrix4fv(R.u("uShadowMatrix"),!1,le),e.uniform1f(R.u("uNormalBias"),Q.normalBias),e.uniform2f(R.u("uShadowMapSize"),C,C),e.uniform1f(R.u("uShadowBias"),Q.bias),e.uniform1f(R.u("uShadowRadius"),Q.radius),e.uniform1f(R.u("uReceive"),v.receive?1:0))):y.k!=="rim"&&(e.uniform3f(R.u("uColor"),...y.color),e.uniform1f(R.u("uOpacity"),y.opacity??1),y.map&&(e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,tt(y.map)),e.uniform1i(R.u("uMap"),1))),y.k==="lambert"&&(e.uniform3f(R.u("uSky"),...V.sky),e.uniform3f(R.u("uGround"),...V.ground),e.uniform1f(R.u("uHemi"),V.intensity),e.uniform3f(R.u("uSunDir"),...De),e.uniform1f(R.u("uSun"),z),e.uniformMatrix4fv(R.u("uShadowMatrix"),!1,le),e.uniform1f(R.u("uNormalBias"),Q.normalBias),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S),e.uniform1i(R.u("uShadowMap"),0),e.uniform2f(R.u("uShadowMapSize"),C,C),e.uniform1f(R.u("uShadowBias"),Q.bias),e.uniform1f(R.u("uShadowRadius"),Q.radius),e.uniform1f(R.u("uReceive"),v.receive?1:0),v.instances&&e.vertexAttrib3f(Y.aInstColor,1,1,1),y.checker&&(e.uniform3f(R.u("uChecker"),...y.checker.color),e.uniform3f(R.u("uCell"),...y.checker.cell)),L&&(e.vertexAttrib3f(Y.aColor,1,1,1),e.uniform3f(R.u("uSunColor"),...L.sun),e.uniform3f(R.u("uFillDir"),...L.fill.dir),e.uniform3f(R.u("uFillColor"),...L.fill.color),e.uniform3f(R.u("uFog"),...L.fog.color),e.uniform2f(R.u("uFogRange"),L.fog.near,L.fog.far))),(y.k==="custom"||y.k==="basic"&&y.tint)&&(e.vertexAttrib3f(Y.aColor,1,1,1),e.vertexAttrib3f(Y.aInstColor,1,1,1)),y.k!=="rim"&&y.double?e.disable(e.CULL_FACE):e.enable(e.CULL_FACE),E(v,R)},x=v=>v.k!=="toon"&&!!v.transparent&&(v.k==="rim"||v.k==="custom"||(v.opacity??1)>.001);for(let v of d)v.mat.k!=="toon"&&!v.mat.transparent&&w(v);let T=d.filter(v=>x(v.mat));if(T.length){let v=y=>(y.model[12]-Ae[0])**2+(y.model[13]-Ae[1])**2+(y.model[14]-Ae[2])**2;T.sort((y,A)=>(y.order??0)-(A.order??0)||v(A)-v(y)),e.enable(e.BLEND),e.depthMask(!1);for(let y of T){"blend"in y.mat&&y.mat.blend==="add"?e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE):e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);let A=y.mat.k==="basic"&&y.mat.noDepth;A&&e.disable(e.DEPTH_TEST),w(y),A&&e.enable(e.DEPTH_TEST)}e.depthMask(!0),e.disable(e.BLEND)}e.enable(e.CULL_FACE),e.bindVertexArray(null)}return{gl:e,programs:s,shadersReady:k,checkShaders:()=>Object.values(s).forEach(a=>a.check()),drawCalls:fe,setBody(a,f){K=a,j=f},setLight:be,setLook(a){Je=a.sideRight,Be=a.shadowColor},setFocus(a){c=a},setLights(a){V={sky:a.sky,ground:a.ground,intensity:a.hemi},z=a.sun},setScenic(a){L=a},moveLight(a){be({...a,size:C})},warmCustom(a,f=!1){p(a,f?["INSTANCED"]:[])},warm(a){for(let f of a)m(f.kind,f.defines)},setCamera(a,f){pe.set(a),ke($,a),N.set(f),Ae=[a[12],a[13],a[14]]},setSize(a,f){rt=a,Ue=f},setTexture:xt,freeTexture:Ne,setShadowSize:I,invalidateShadow(){F=!0},render:M,dispose(){Object.values(s).forEach(a=>e.deleteProgram(a.program)),e.getExtension("WEBGL_lose_context")?.loseContext()}}}function Fr(e){let t=self,r={},o=null,n=!1,i=!1,c=!1,l=!1,s={ctx:t,marks:r,slow:1,mark:S=>{r[S]=performance.timeOrigin+performance.now()},spin(S){if(s.slow<=1)return;let _=performance.now()+(performance.now()-S)*(s.slow-1);for(;performance.now()<_;);},async body(S){return(await fetch(S.url,{priority:"high"})).body},complete(S){c||(c=!0,s.mark("complete"),t.postMessage({type:"complete",marks:r,...S}))},fail(S){l||(l=!0,t.postMessage({type:"fail",error:String(S?.stack??S)}))}};function u(S){let _=performance.now();s.mark("canvas");let F=S.canvas,I=F.getContext("webgl2",Tr);if(!I)return s.fail("\u62FF\u4E0D\u5230 WebGL2");if(F.addEventListener("webglcontextlost",G=>{G.preventDefault(),n=!0,t.postMessage({type:"fail",error:"webglcontextlost"})}),e.size(F,S),t.firstFrame)return h(I,F,S);I.clearColor(0,0,0,0),I.clear(I.COLOR_BUFFER_BIT),s.spin(_),requestAnimationFrame(()=>{let G=new MessageChannel;G.port1.onmessage=()=>{G.port1.close(),h(I,F,S)},G.port2.postMessage(null)})}function h(S,_,F){if(n)return;let I=performance.now();try{o=_r(S,{haze:e.haze}),e.canvas(o,_,F)}catch(G){return n=!0,s.fail(G)}s.spin(I),requestAnimationFrame(C)}let m=0,p=0,P=0,k=0,V=0,z=0;function L(S){if(z&&(p=Math.max(p,S-z)),z=S,P++,k+=o?.drawCalls.last??0,V+=o?.drawCalls.shadow??0,S-m<1e3)return;let _=o?.drawCalls;t.postMessage({type:"stats",maxGap:Math.round(p),frames:P,draws:_?.last??0,drawsAvg:Math.round(k/P),shadowAvg:Math.round(V/P),seen:_?.seen??0,live:_?.live??0}),m=S,p=0,P=0,k=0,V=0}function C(S){if(n||!o)return;requestAnimationFrame(C),L(S);let _=performance.now(),F;try{F=e.frame(S,o)}catch(I){return n=!0,s.fail(I)}s.spin(_),F!==!1&&!i&&(i=!0,s.mark("drawn"),t.postMessage({type:"drawn",marks:r,drawCalls:o.drawCalls.last}))}return t.onmessage=({data:S})=>{S.type==="init"?(s.mark("start"),s.slow=S.slow||1,Promise.resolve(e.init(S)).catch(_=>s.fail(_))):S.type==="canvas"?u(S):S.type==="dispose"?(n=!0,e.dispose?.(),o?.dispose(),t.close()):e.message?.(S)},s}var ce=e=>[1,3,5].map(t=>{let r=parseInt(e.slice(t,t+2),16)/255;return r<=.04045?r/12.92:((r+.055)/1.055)**2.4}),to=[1,1,1],Xt=new Map;function ro(e){return e.k==="box"?{key:"box",size:e.size,make:()=>yr(1,1,1)}:e.k==="ico"?{key:"ico",size:[e.r,e.r,e.r],make:Mr}:e.k==="cylinder"?{key:`cylinder${Math.round(e.top/e.bottom*1e4)/1e4}|${e.seg}`,size:[e.bottom,e.h,e.bottom],make:()=>vr(e.top/e.bottom,1,1,e.seg)}:null}function oo(e,t,r){let o=Xt.get(e);o||(o={free:[],room:0,draw:{geo:Ke(t()),mat:{k:"lambert",color:to},model:B(),cast:r,receive:!0,instances:{count:0,matrices:new Float32Array(0),colors:new Float32Array(0)}}},Xt.set(e,o));let n=o.draw.instances,i=o.free.pop()??n.count++;if(i>=o.room){o.room=Math.max(32,o.room*2);let{matrices:c,colors:l}=n;(n.matrices=new Float32Array(o.room*16)).set(c),(n.colors=new Float32Array(o.room*3)).set(l)}return{batch:o,slot:i}}var Ze=[-16,-.6,-13],pt=[32,3.4,26],bt=new Map;function no(e,t){let r=bt.get(e);if(!r){let n={v:0,i:0,min:Ze,max:[Ze[0]+pt[0],Ze[1]+pt[1],Ze[2]+pt[2]],big:!1,flat:!0,pos:0,nor:-1,idx:0,version:0,arrays:{pos:new Uint16Array(0),nor:null,idx:Uint16Array.from({length:65535},(i,c)=>c)}};r={pos:new Uint16Array(0),used:0,draw:{geo:n,mat:{k:"lambert",color:ce(e)},model:B(),cast:!0,receive:!0}},bt.set(e,r)}let o=r.used;if(r.used+=t,r.used*3>r.pos.length){let n=new Uint16Array(Math.max(r.used*3,r.pos.length*2));n.set(r.pos),r.pos=n}return r.draw.geo.v=r.draw.geo.i=r.used,{batch:r,start:o}}var ao=wr().map(Math.fround);function io(e){if(e.k==="slab")return Sr(e.points,e.height,kt.thickness,kt.size);if(e.k!=="bumpy")throw new Error("\u4E0D\u662F\u77F3\u982D");let t=[...ao];for(let r=0;r<t.length;r+=3){let o=tr(t[r],t[r+1],t[r+2],e.salt);for(let n=0;n<3;n++)t[r+n]*=o*e.size[n]}return t}var we=class{constructor(t,r=!0){this.last=new Float32Array(16).fill(NaN);this.world=B();this.items=t.map(o=>{let n=ro(o.shape);if(n){let s=oo(r?n.key:`${n.key}|no-shadow`,n.make,r),u=n.size.map((h,m)=>h*o.s[m]);return s.batch.draw.instances.colors.set(ce(o.color),s.slot*3),{...s,local:it(B(),o.p,at(o.r),u)}}let i=io(o.shape),c=it(B(),o.p,at(o.r),o.s),l=new Float32Array(i.length);for(let s=0;s<i.length;s+=3)for(let u=0;u<3;u++)l[s+u]=c[u]*i[s]+c[4+u]*i[s+1]+c[8+u]*i[s+2]+c[12+u];return{...no(o.color,i.length/3),at:l}})}place(t,r,o){let n=it(this.world,t,r,typeof o=="number"?[o,o,o]:o);if(!n.every((i,c)=>i===this.last[c])){this.last.set(n);for(let i of this.items){if("slot"in i){let h=i.slot*16;me(i.batch.draw.instances.matrices.subarray(h,h+16),n,i.local),i.batch.draw.dirty=!0;continue}let{batch:c,at:l,start:s}=i,{pos:u}=c;for(let h=0;h<l.length;h+=3)for(let m=0;m<3;m++)u[s*3+h+m]=Math.round((n[m]*l[h]+n[4+m]*l[h+1]+n[8+m]*l[h+2]+n[12+m]-Ze[m])/pt[m]*65535);c.draw.geo.version++,Yt=!0}}}remove(){this.place([0,0,0],[0,0,0,1],0);for(let t of this.items)"slot"in t&&t.batch.free.push(t.slot);this.items=[]}},Yt=!1;function Ir(){for(let e of bt.values())e.used=0}function Lr(){let e=Yt,t=[...Xt.values()].map(r=>r.draw);for(let r of bt.values())r.used&&(r.draw.geo.arrays.pos=r.pos.subarray(0,r.used*3),t.push(r.draw));return Yt=!1,{list:t,shadow:e}}var so=[0,0,0,1],co=(e,t)=>e.map(r=>r*t),Br={geo:{...Ke([-100,0,-99.5,-100,0,100.5,100,0,100.5,-100,0,-99.5,100,0,100.5,100,0,-99.5]),flat:!1},mat:{k:"lambert",color:ce(ee.ground.dark),checker:{color:ce(ee.ground.light),cell:[1,0,.5]}},model:B(),cast:!1,receive:!0};Br.geo.arrays.nor=new Int8Array(Array.from({length:6},()=>[0,127]).flat());var $t={k:"custom",vs:`#version 300 es
precision highp float;
${Me}
out float vY;
void main() { vec2 p = (uQMin + aPos.xyz * uQScale).xy; vY = p.y * 0.5 + 0.5; gl_Position = vec4(p, 0.9999999, 1.0); }`,fs:`#version 300 es
precision highp float;
uniform vec3 uA, uB, uC, uD; uniform float uShift;
in float vY; out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  float t = clamp((vY + uShift) * 4.0 - 0.5, 0.0, 3.0);
  fragColor = vec4(sRGB(mix(mix(mix(uA, uB, min(t, 1.0)), uC, clamp(t - 1.0, 0.0, 1.0)), uD, clamp(t - 2.0, 0.0, 1.0))), 1.0);
}`,uniforms:{...Object.fromEntries(ee.sky.map((e,t)=>[`u${"ABCD"[t]}`,ce(e)])),uShift:0}},uo={geo:Ke([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),mat:$t,model:B(),cast:!1,receive:!1},lo=[1,3,5].map(e=>parseInt(ee.sky[0].slice(e,e+2),16)/255),Ve=new Map,vt=new Map,yt=[],Ht=[],zr=(e,t)=>{let r=new we(e);return r.place(t?.toArray()??[0,0,0],so,1),r},fo={clear(){for(let e of[...Ve.values(),...yt,...Ht])e.remove();Ve.clear(),yt.length=0,Ht=[],Ir()},plant:(e,t)=>{Ve.set(e,new we(t))},unplant(e){Ve.get(e)?.remove(),Ve.delete(e)},fixed:(e,t)=>{Ht.push(zr(e,t))},rail:e=>{yt.push(zr(e))},trimRails:e=>yt.splice(e).forEach(t=>t.remove()),chip:e=>{vt.set(e,new we([{shape:{k:"box",size:[e.size,e.size,e.size]},color:e.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}]))},unchip(e){vt.get(e)?.remove(),vt.delete(e)}},jt=(e,t)=>e.place(t.position.toArray(),t.quaternion,t.visible?t.scale:0),oe,Dr,Nr,ue=Cr(),Qt=null,gt={top:0,right:0,bottom:0,left:0},Or="",Ur=!1;function mo(){if(Ur&&!Qt)return;let{width:e,height:t}=ue.current,r={width:e,height:t,play:Qt??{left:0,top:0,width:e},insets:gt};Or!==(Or=JSON.stringify(r))&&oe.resize(r)}var Vr="";function ho(e,t){if(!oe||!ue.current)return!1;ue.watch(e),mo();let r=oe.frame(e);for(let[m,p]of Ve)jt(p,m);Dr.forEach((m,p)=>jt(m,oe.train[p])),Nr.forEach((m,p)=>jt(m,oe.puffs[p]));for(let[m,p]of vt)p.place(m.position.toArray(),ye([1,0,0],m.turn),1);let{center:o,reach:n}=oe.sun,i=`${o.toArray()}|${n}`;if(i!==Vr){Vr=i;let m=n*Ut.tall;t.moveLight({position:o.clone().add(Ut.offset).toArray(),target:o.toArray(),camera:{left:-n,right:n,top:m,bottom:-m,near:.5,far:500},bias:0,normalBias:ee.sun.normalBias,radius:1})}let{fill:c}=oe,{near:l,far:s}=r?{near:mt(r).fogNear,far:mt(r).fogFar}:{near:1e3,far:2e3};if(t.setScenic({sun:ce(ee.sun.color),fill:{dir:c.position.clone().sub(c.target).normalize().toArray(),color:co(ce(ee.fill),c.intensity)},fog:{color:lo,near:l,far:s}}),r){let{width:m,height:p,x:P,y:k}=oe.window,{near:V,far:z}=mt(r),L=ue.current,C=he(r),S=Ge(B(),C.toArray(),r.look.toArray()),_=Zt(B(),{fov:r.fov,aspect:m/p,near:V,far:z,view:{fullWidth:m,fullHeight:p,offsetX:P,offsetY:k,width:L.width,height:L.height}});t.setCamera(S,_);let F=Math.hypot(S[8],S[10]),I=me(B(),_,ke(B(),S)),G=Jt(I,[C.x-S[8]/F*1e4,C.y,C.z-S[10]/F*1e4]);$t.uniforms.uShift=.375-(G[1]+1)/2}else{let{left:m,right:p,top:P,bottom:k}=oe.ortho;t.setCamera(Ge(B(),Qe.eye.toArray(),Qe.look.toArray()),nt(B(),m,p,P,k,Qe.near,Qe.far))}let{list:u,shadow:h}=Lr();h&&t.invalidateShadow(),t.render([...u,Br,...r?[uo]:[]]),Gr.complete({drawCalls:t.drawCalls.last})}var Gr=Fr({init(e){ue.start(e),oe=fr(fo,{reducedMotion:e.reducedMotion,now:()=>performance.now()}),Dr=or().map(t=>new we(t)),Nr=oe.puffs.map(()=>new we([{shape:{k:"ico",r:It.r},color:It.color,p:[0,0,0],r:[0,0,0],s:[1,1,1]}],!1)),oe.sync(e.game,{stepMs:1,fresh:!0,scene:"ready"}),Gr.mark("built")},size(e,t){let r=t;r.insets&&(gt=r.insets),Ur=!!r.hidden,ue.size(r),ue.attach(e,null)},canvas(e,t){e.setLights({sky:ce(ee.hemi.sky),ground:ce(ee.hemi.ground),hemi:ee.hemi.intensity,sun:ee.sun.intensity}),e.setShadowSize(ee.sun.shadow),ue.shadow(ee.sun.shadow),ue.attach(t,e),e.warm([["FLAT","SCENIC"],["INSTANCED","FLAT","SCENIC"],["SCENIC","CHECKER"]].map(r=>({kind:"lambert",defines:r}))),e.warmCustom($t)},frame:ho,message(e){if(e.type==="resize"){let t=e;t.insets&&(gt=t.insets),ue.size(t)}else if(e.type==="play"){let{left:t,top:r,width:o}=e;Qt={left:t,top:r,width:o}}else if(e.type==="sync"){let{game:t,...r}=e;oe.sync(t,r)}}});})();
