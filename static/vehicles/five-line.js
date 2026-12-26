// Scene and geometry adapted from 五线十轴-挂车精细版.html. See studio.js for Three.js license.

// The flatbeds reuse the tractor, wheel assemblies, deck fittings and hydraulic ramps.
export function trailerParts(kit, lines = [-7.4,-5.4,-3.4,-1.4,.6]) {
  const { $e, Ee, Eo, Kn, L, Pt, Qi, Qn, _i, _u, alloy, cabShell, chrome, ci, embossTire, gridSkin, gu, iron, lacquer, led, linkBar, nickel, nn, ns, packParts, panel, perforatedWheel, qt, rn, rod, rt, seal, shadowSteel, signal, steelBlue, surface, tar, turning, tyre, yn } = kit;
var xu={neckDetail:{position:[1.4,2.62,5.65],target:[4.353,-.23,0],zoom:2.98},deckDetail:{position:[-10.54,3.71,5.24],target:[-5.99,-.566,.25],zoom:2.526},rampDetail:{position:[-14.76,2.18,5.486],target:[-9.365,-.169,0],zoom:1.89},frontDetail:{position:[17.8,2.1,6.6],target:[9.64,.19,0],zoom:1.98},treadDetail:{position:[11.98,-.75,4.77],target:[9.29,-1.14,1.14],zoom:5.1},bottomDetail:{position:[8.95,-8.85,3.57],target:[7.57,-1.04,0],zoom:2.16},bogieDetail:{position:[-2.171,-2.457,5.87],target:[-3.401,-1.242,.50],zoom:5.74},hero:{position:[13.7,6.46,19.9],target:[.13,-.12,0],zoom:.99},side:{position:[-1,2.8,16.4],target:[-1.8,-.4,0],zoom:.84},axles:{position:[-9.4,7.4,5.2],target:[-3.7,-1.25,0],zoom:1.06},gooseneck:{position:[9.4,3.2,6.6],target:[6.4,.1,0],zoom:1.32},deck:{position:[-3.4,5.2,6.4],target:[-2.6,-.5,0],zoom:1.1},ramps:{position:[-11.6,2.6,5.6],target:[-9.4,-.38,0],zoom:1.4},compare:{position:[13,6.8,14.6],target:[.4,-.3,0],zoom:.68}},tl=lines,To=.45,yu=1.175,wo=.334,ps=.424,wi=-.55,Lg=-1.95;// Physical surfaces and reusable geometry for the heavy-haul exhibit

function mr(i,e,outer=Math.abs(e)>(i>5?1:1.1),face=e){
 let truck=i>5,drive=truck&&i<9,key=outer+'-'+drive;
 if(!tireCache.has(key)){
 let g=new rt,core=new rt;
 let path=[[.974,-.29],[.996,-.27]];
 for(let z of [-.177,-.06,.06,.177])path.push([1,z-.015],[.962,z-.009],[.962,z+.009],[1,z+.015]);
 path.push([.996,.27],[.974,.29]);
 let tread=turning(g,tyre,path,0,Math.PI*2,64);embossTire(tread,false,drive);
 let wall=[[.974,.29],[.949,.314],[.912,.333],[.862,.346],[.836,.349],[.826,.344],[.818,.35],[.735,.359],[.656,.35],[.624,.341],[.605,.348],[.584,.348],[.555,.327],[.545,.287]];
 let side=turning(g,tyre,wall,0,Math.PI*2,64);embossTire(side,true,false);
 turning(core,tyre,wall.slice().reverse().map(([x,y])=>[x,-y]));
 turning(core,nickel,[[.29,-.316],[.553,-.316],[.574,-.34],[.59,-.336],[.591,.331],[.576,.368],[.555,.373],[.535,.354],[.53,.32],[.5,.26],[.482,.254]]);
 rod(core,shadowSteel,0,0,.102,.495,.151);
 if(outer){
 perforatedWheel(core);
 turning(core,chrome,[[.531,.323],[.539,.359],[.555,.373],[.571,.362],[.579,.346]]);
 turning(core,alloy,[[.305,.336],[.3,.354],[.277,.361],[.18,.361],[.172,.351]]);
 rod(core,iron,0,0,.241,.299,.21);
 rod(core,alloy,0,0,.357,.212,.072);
 rod(core,iron,0,0,.408,.19,.057);
 rod(core,nickel,0,0,.444,.155,.04);
 rod(core,shadowSteel,0,0,.468,.106,.014);
 rod(core,chrome,0,0,.48,.073,.017);
 for(let j=0;j<10;j++){
 let a=(j+.5)*Math.PI/5,x=Math.cos(a),y=Math.sin(a);
 rod(core,iron,x*.254,y*.254,.368,.042,.021,'z',12);
 rod(core,chrome,x*.254,y*.254,.396,.034,.046,'z',6);
 rod(core,shadowSteel,x*.254,y*.254,.423,.017,.013,'z',10);
 rod(core,chrome,x*.174,y*.174,.446,.012,.022,'z',6)}
 rod(core,tar,0,.509,.352,.013,.093,'z',8)
 }else rod(core,iron,0,0,.29,.36,.095);
 g.add(packParts(core));tireCache.set(key,g)
 }
 let t=new rt,w=tireCache.get(key).clone();t.name='wheelAssembly';w.rotation.y=face<0?Math.PI:0;
 let R=truck?.55:.424;w.scale.set(R,R,truck?.495:R);t.add(w);t.position.set(i,-1.95+R,e);return t
}

const tireCache=new Map();
function showCab(style=0){
 const g=new rt,col=[lacquer,0x1a5382,0x85301a,0xe5e7e8][style],top=[2.26,1.66,2,2.44][style];
 const b=(...a)=>panel(g,...a);
 cabShell(g,col,top);
 for(let z of [-1,1]){
 for(let x of [6.4,7.7,9.4]){
 let ar=turning(g,x===9.4?col:iron,[[.59,-.16],[.665,-.16],[.665,.16],[.59,.16],[.59,-.16]],.13,Math.PI-.26,30);
 ar.position.set(x,-1.4,z*1.18);
 b(tar,x-.619,-1.525,z*1.106,.034,.54,.492);
 b(tar,x,-.766,z*1.339,.184,.081,.04,.016);b(signal,x,-.766,z*1.368,.143,.046,.021,.01)}
 rod(g,alloy,8.556,-1.197,z*.97,.263,.57,'x');
 for(let x of [8.379,8.738])rod(g,iron,x,-1.197,z*.97,.277,.05,'x');
 rod(g,iron,8.276,.48,z*.864,.093,2.631,'y');
 rod(g,alloy,8.276,1.762,z*.864,.101,.312,'y');
 rod(g,tar,8.276,1.922,z*.864,.074,.012,'y');
 }
 if(style===2){b(col,11.71,-.1,0,1.77,1,1.59,.17);b(iron,12.6,-.12,0,.14,.96,1.51,.06);for(let i=-6;i<=6;i++)b(chrome,12.68,-.12,i*.105,.023,.85,.043);b(alloy,12.5,-.84,0,.34,.34,2.44,.068)}
 return packParts(g)
}
function finishMetal(group,color){
 group.traverse(m=>{if(m.isMesh)m.material=surface(color);if(m.isLineSegments)m.visible=false})
}
// Folded channel, face plate and fastener fabrication
const marine=0x23486c,gun=0x394859,brass=0xc99747,ochre=0xf69c17;
function cutPlate(g,c,z,thick,profile){
 const pts=[],idx=[],n=profile.length;
 for(let side of [-1,1])for(let [x,y] of profile)pts.push(new L(x,y,z+side*thick/2));
 for(let j=1;j<n-1;j++)idx.push(0,j,j+1,n,n+j+1,n+j);
 for(let j=0;j<n;j++){
 let k=(j+1)%n,r=pts.length;
 for(let i of [j,k,k+n,j+n])pts.push(pts[i].clone());
 idx.push(r,r+1,r+2,r,r+2,r+3)}
 return gridSkin(g,c,pts,idx)
}
function flange(g,c,z,w,p,q,h=.046){
 let [x,y]=p,[u,v]=q;
 panel(g,c,(x+u)/2,(y+v)/2,z,Math.hypot(x-u,y-v)+.008,h,w).rotation.z=Math.atan2(v-y,u-x)
}
function hexBolt(g,x,y,z,r=.023,dir=Math.sign(z)||1){
 rod(g,iron,x,y,z,.99*r,.017,'z',10);
 rod(g,nickel,x,y,z+.014*dir,.79*r,.026,'z',6)
}
function hose(g,c,r,...points){
 let a=new L(...points[0]),b=new L(...points[1]),d=new L(...points[2]),e=new L(...points[3]),prev=a;
 for(let i=1;i<=12;i++){
 let p=i/12,q=1-p,now=a.clone().multiplyScalar(q*q*q).addScaledVector(b,3*q*q*p).addScaledVector(d,3*p*p*q).addScaledVector(e,p*p*p);
 linkBar(g,c,prev.toArray(),now.toArray(),r);prev=now}
}
function plankMap(){
 let c=document.createElement('canvas');c.width=1024;c.height=128;let p=c.getContext('2d'),seed=722;
 let rng=()=>((seed=(seed*16807)%2147483647)/2147483647);
 p.fillStyle='#997551';p.fillRect(0,0,1024,128);
 for(let i=0;i<720;i++){
 let x=rng()*1140-210,y=rng()*128;
 p.strokeStyle=rng()>.44?'rgba(63,35,14,.18)':'rgba(246,209,151,.21)';p.lineWidth=rng()*1.75;
 p.beginPath();p.moveTo(x,y);p.bezierCurveTo(x+55,y+rng()*6-3,x+132,y-rng()*4,x+240*rng()+150,y+rng()*4-2);p.stroke()}
 let map=new ns(c);map.colorSpace=Pt;map.anisotropy=8;return map
}
function rigDeck(deck){
 const g=new rt,wood=plankMap();
 panel(g,steelBlue,-2.5,-.576,0,11.8,.116,3.28);
 for(let s of [-1,1]){
 let z=s*1.61;
 // Side rail, recessed web, folding lashing rings and stake pockets
 panel(g,marine,-2.5,-.649,z,11.81,.341,.16);
 for(let y of [-.81,-.49])panel(g,steelBlue,-2.5,y,z,11.83,.048,.261);
 panel(g,nickel,-2.5,-.463,z+s*.117,11.8,.015,.035);
 for(let j=0;j<20;j++){
 let x=-8.105+j*.59;
 panel(g,j%2?chrome:lacquer,x,-.564,s*1.698,.544,.071,.016);
 panel(g,steelBlue,x-.29,-.674,s*1.714,.04,.238,.062);
 if(j%2===1){
 panel(g,iron,x,-.694,s*1.699,.275,.143,.03);
 panel(g,tar,x,-.692,s*1.716,.219,.095,.011);
 for(let u of [-1,1]){linkBar(g,alloy,[x+u*.09,-.661,s*1.739],[x+u*.062,-.746,s*1.762],.017);
 hexBolt(g,x+u*.119,-.687,s*1.723,.016)}
 rod(g,alloy,x,-.747,s*1.762,.017,.144,'x',12);
 rod(g,iron,x,-.655,s*1.731,.023,.212,'x',12)
 }else{
 panel(g,steelBlue,x,-.706,s*1.717,.204,.142,.092);
 panel(g,tar,x,-.632,s*1.728,.145,.009,.055);
 for(let u of [-1,1])hexBolt(g,x+u*.071,-.71,s*1.767,.021);
 }
 if(j%4===0){
 panel(g,seal,x+.183,-.719,s*1.722,.146,.071,.056,.022);
 panel(g,signal,x+.183,-.719,s*1.756,.115,.045,.016,.007)}
 }
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){
 let x=-6.91+i*2.94,w=s*(.55+j*.272);
 let p=panel(deck,0xffffff,x,-.479,w,2.926,.076,.265,.009);
 p.material.map=wood;p.material.roughness=.89;p.material.metalness=0;
 p.material.color.setScalar(.69+((i*3+j*7)%5)*.077);
 for(let a of [-1,1])rod(g,iron,x+a*1.374,-.439,w,.018,.006,'y',8)}
 for(let j=0;j<6;j++){
 let x=-7.407+j*1.945;
 panel(g,marine,x,-.782,s*1.361,.103,.243,.491);
 for(let u of [-1,1])hexBolt(g,x+u*.132,-.773,s*1.698,.017)}
 }
 for(let j=0;j<12;j++){
 const x=-7.895+j*.98;
 panel(g,gun,x,-.479,0,.964,.075,.82);
 for(let l=0;l<6;l++)for(let k=-2;k<=2;k++)
 panel(g,iron,x-.389+l*.155,-.437,k*.151,.114,.011,.032).rotation.y=((l+k)%2===0?1:-1)*.674;
 for(let u of [-1,1])rod(g,alloy,x+.431,-.438,u*.34,.016,.012,'y',8)}
 for(let x of [-8.38,3.378])panel(g,marine,x,-.636,0,.11,.344,3.465);
 deck.add(packParts(g))
}
function rigNeck(h){
 const g=new rt;
 // Twin cranked webs with cap plates, gussets and service fittings
 for(let s of [-1,1]){
 let z=s*.873;
 const upper=[[2.57,-.411],[3.09,-.357],[4.104,.147],[4.36,.197],[5.874,.197],[6.025,.081]],
 lower=[[2.57,-.765],[3.347,-.774],[4.391,-.304],[4.58,-.26],[5.874,-.26],[6.025,-.15]];
 for(let i=1;i<upper.length;i++){
 cutPlate(g,marine,z,.112,[upper[i-1],upper[i],lower[i],lower[i-1]]);
 for(let edge of [upper,lower])flange(g,steelBlue,z,.342,edge[i-1],edge[i],.068)}
 for(let x of [2.805,3.055,3.384,3.74,4.04,4.36,4.677,5.192,5.66]){
 const y=(line)=>{let i=line.findIndex(p=>p[0]>=x),[a,b]=line[i-1],[c,d]=line[i];return b+(d-b)*(x-a)/(c-a)};
 panel(g,steelBlue,x,(y(upper)+y(lower))/2,z,.047,y(upper)-y(lower),.305)}
 cutPlate(g,iron,s*.956,.052,[[3.292,-.318],[4.108,.071],[4.207,-.196],[3.349,-.634]]);
 for(let i=0;i<5;i++)for(let j=0;j<2;j++)hexBolt(g,3.412+i*.164,-.524+i*.081+j*.171,s*.987,.027);
 for(let x of [3.016,4.41,5.532]){
 const y=x<3.1?-.555:-.037;
 rod(g,steelBlue,x,y,s*1.006,.146,.165);
 rod(g,alloy,x,y,s*1.098,.11,.037);
 rod(g,iron,x,y,s*1.124,.068,.024,'z',12);
 rod(g,nickel,x,y,s*1.146,.043,.026,'z',6);
 for(let j=0;j<6;j++)hexBolt(g,x+.088*Math.cos(j*Math.PI/3),y+.088*Math.sin(j*Math.PI/3),s*1.122,.012)}
 panel(g,tar,5.048,-.024,s*1.056,.648,.253,.027);
 for(let j=0;j<4;j++)panel(g,signal,4.796+j*.146,-.023,s*1.075,.069,.224,.015).rotation.z=.397;
 for(let j=0;j<2;j++){
 let w=s*(.653-j*.068);
 hose(g,j?tar:0x984332,.024,[2.48,-.376,w],[3.096,-.43,w],[3.79,.272,w],[4.451,.272,w]);
 rod(g,brass,2.461,-.379,w,.037,.101,'x',8);rod(g,iron,2.415,-.419,w,.038,.091,'y',10);rod(g,nickel,4.478,.272,w,.041,.116,'x',8);
 rod(g,brass,4.581,.272,w,.05,.089,'x',6)}
 panel(g,iron,4.686,.236,s*.602,.129,.238,.258,.027);
 panel(g,steelBlue,5.856,.274,s*.462,.141,.293,.425);
 for(let j=0;j<3;j++){
 rod(g,alloy,5.953,.298,s*(.329+.132*j),.045,.091,'x',8);
 rod(g,[lacquer,signal,tar][j],6.011,.298,s*(.329+.132*j),.032,.041,'x',10)}
 }
 for(let x of [4.483,5.17,5.852])panel(g,steelBlue,x,-.051,0,.156,.41,1.769);
 panel(g,iron,5.15,-.294,0,1.627,.112,1.711,.049);
 rod(g,shadowSteel,5.15,-.353,0,.682,.034,'y',48);
 panel(g,steelBlue,5.131,.151,0,1.574,.058,1.487);
 for(let j=0;j<14;j++)panel(g,nickel,4.46+j*.103,.191,0,.047,.029,.841);
 for(let x of [2.79,3.285,3.785,4.16])panel(g,iron,x,Math.max(-.561,Math.min(-.094,-.558+(x-3)*.408)),0,.118,.207,1.709);
 h.add(packParts(g))
}
function rigRamps(rig){
 const parts=[],base=new rt,px=-8.542,py=-.599;
 panel(base,steelBlue,-8.415,-.798,0,.224,.451,3.476);
 for(let s of [-1,1]){
 const leaf=new rt,bed=new rt,z=s*.853;
 leaf.position.set(px,py,z);rig.add(leaf);
 for(let d of [-1,1]){
 const w=d*.499;
 cutPlate(bed,marine,w,.078,[[.012,.056],[-2.903,.056],[-3.278,-.011],[-2.883,-.139],[.012,-.139]]);
 panel(bed,steelBlue,-1.435,.062,w,2.901,.042,.123);
 panel(bed,steelBlue,-1.427,-.143,w,2.882,.037,.126);
 for(let j=0;j<9;j++){
 let x=-.195-.316*j;
 panel(bed,iron,x,-.021,w,.037,.176,.119);
 hexBolt(bed,x,-.047,d*.571,.023,d)}
 rod(bed,iron,0,0,w,.116,.196);
 rod(base,alloy,px,py,z+w,.064,.373);
 for(let k of [-1,1]){
 let v=z+w+k*.133;
 panel(base,marine,px+.067,py,v,.259,.219,.06,.029);
 rod(base,steelBlue,px,py,v,.119,.071);
 rod(base,alloy,px,py,v+.049*k,.062,.057,'z',12)}
 }
 for(let j=0;j<14;j++){
 let x=-.185-.2035*j;
 panel(bed,iron,x,.013,0,.105,.128,.973);
 panel(bed,nickel,x,.082,0,.1,.019,.96);
 for(let k=-3;k<=3;k++)panel(bed,gun,x,.097,k*.131,.072,.015,.047).rotation.y=(k%2?1:-1)*.506;
 }
 for(let d of [-1,1])panel(bed,steelBlue,-1.459,-.1,d*.244,2.86,.123,.066);
 cutPlate(bed,gun,0,1.114,[[-2.861,.093],[-3.274,.008],[-3.274,-.012],[-2.867,-.135]]);
 for(let j=0;j<8;j++)panel(bed,j%2?signal:tar,-3.043,.064,-.49+j*.14,.349,.017,.138).rotation.z=.2;
 for(let j=0;j<6;j++)panel(bed,j%2?chrome:lacquer,-.272-j*.459,.011,s*.547,.404,.056,.023);
 // Body-side clevis and rod-end trunnion
 const w=s*.652,worldZ=z+w;
 panel(base,steelBlue,px+.073,py-.393,worldZ,.202,.37,.15,.021);
 cutPlate(bed,marine,w*.84,.244,[[-.914,-.066],[-1.348,-.066],[-1.201,-.235],[-1.063,-.235]]);
 rod(bed,iron,-1.14,-.145,w,.093,.224);
 rod(bed,alloy,-1.14,-.145,w+s*.118,.056,.035,'z',8);
 rod(base,iron,px+.019,py-.489,worldZ,.101,.235);
 rod(base,alloy,px+.019,py-.489,worldZ+s*.122,.062,.048,'z',8);
 leaf.add(packParts(bed));
 const actuator=new rt,jacket=new rt,ram=new rt;
 actuator.position.set(px+.019,py-.489,worldZ);rig.add(actuator);
 rod(jacket,0xbe5420,0,.443,0,.077,.705,'y',32);
 for(let u of [.116,.749,.806]){
 rod(jacket,iron,0,u,0,.087,.051,'y');
 rod(jacket,nickel,0,u+.026,0,.085,.012,'y')}
 for(let u of [.184,.711]){
 rod(jacket,brass,0,u,s*.096,.029,.067,'z',6);
 rod(jacket,iron,0,u,s*.135,.024,.03)}
 rod(jacket,iron,0,.052,0,.05,.106,'y');
 rod(jacket,nickel,0,.443,s*.121,.013,.55,'y',10);
 rod(ram,chrome,0,-.46,0,.042,.889,'y',28);
 rod(ram,iron,0,-.098,0,.051,.069,'y',12);
 actuator.add(packParts(jacket),ram);
 parts.push({leaf,actuator,ram});
 // Tail light clusters and hydraulic supply connections
 panel(base,tar,-8.552,-.916,s*1.097,.098,.131,.608,.031);
 for(let i=0;i<3;i++){
 let Z=s*(.901+i*.194);
 panel(base,[chrome,0xb51219,signal][i],-8.609,-.918,Z,.031,.092,.167,.015);
 for(let j=-2;j<=2;j++)rod(base,[led,0xff4543,0xffbc33][i],-8.631,-.92,Z+j*.029,.011,.013,'x',8)}
 hose(base,tar,.018,[-8.085,-.735,s*1.63],[-8.316,-.828,s*1.824],[-8.45,-1.106,s*1.77],[-8.527,-1.088,s*1.61]);
 }
 rig.add(packParts(base));
 let amount=0;
 return dt=>{
 let goal=Number(document.getElementById('rampTravel')?.value||0)/100;
 amount+=Math.sign(goal-amount)*Math.min(Math.abs(goal-amount),dt*.74);
 let theta=.42165-1.838*amount;rig.userData.fold=amount;
 for(let {leaf,actuator,ram} of parts){
 leaf.rotation.z=theta;
 let x=-1.14*Math.cos(theta)+.145*Math.sin(theta)-.019,y=-1.14*Math.sin(theta)-.145*Math.cos(theta)+.489;
 actuator.rotation.z=Math.atan2(-x,y);ram.position.y=Math.hypot(x,y)
 }
 return [px-1.785*Math.cos(theta),py-1.785*Math.sin(theta),.863]
 }
}
function springSet(S){
 const g=new rt;
 for(let x of tl)for(let s of [-1,1]){
 const z=s*.585;
 for(let d of [-1,1]){
 let w=z+d*.096;
 cutPlate(g,marine,w,.045,[[x-.211,-.89],[x+.211,-.89],[x+.12,-1.25],[x-.12,-1.25]]);
 panel(g,steelBlue,x,-.931,w,.532,.049,.095);
 for(let k of [-1,1])hexBolt(g,x+k*.142,-.983,w+d*.031,.027,d)}
 rod(g,iron,x,-1.203,z,.158,.312);
 rod(g,ochre,x,-1.203,s*.759,.125,.067);
 rod(g,nickel,x,-1.203,s*.797,.088,.034);
 rod(g,iron,x,-1.203,s*.822,.054,.029,'z',6);
 for(let j=0;j<6;j++)hexBolt(g,x+.108*Math.cos(j*Math.PI/3),-1.203+.108*Math.sin(j*Math.PI/3),s*.797,.012);
 for(let d of [-1,1]){
 let u=x+d*To;
 cutPlate(g,marine,z,.149,[[x,-1.116],[u,-1.209],[u,-1.386],[x,-1.278]]);
 flange(g,steelBlue,z,.175,[x,-1.284],[u,-1.392],.035);
 rod(g,iron,u,-1.29,z,.114,.272);
 rod(g,alloy,u,-1.29,s*.731,.059,.067,'z',12);
 rod(g,iron,u,-1.29,s*.774,.033,.022,'z',6);
 for(let j=0;j<4;j++){
 let length=.289-.039*j;
 panel(g,gun,u,-1.399+j*.019,z,length,.016,.169)}
 for(let k of [-1,1]){
 rod(g,nickel,u+.117*k,-1.507,z,.013,.312,'y',8);
 rod(g,brass,u+.117*k,-1.678,z,.026,.037,'y',6)}
 panel(g,shadowSteel,u,-1.655,z,.309,.032,.178);
 panel(g,steelBlue,u-.182*d,-.968,s*.441,.133,.14,.156);
 hose(g,seal,.014,[x,-.99,s*.311],[u,-1.02,s*.21],[u+.155,-1.327,s*.201],[u,-1.326,s*.318]);
 }
 }
 S.add(packParts(g))
}
function detailTransformer(g){
 finishMetal(g,0x81969b);
 for(let z of [-1,1]){
 for(let i=0;i<21;i++)panel(g,0x48626e,-1.153+i*.115,.93,z*1.123,.037,1.166,.305);
 for(let y of [.322,1.527])rod(g,0x394f5b,0,y,z*1.215,.047,2.48,'x');
 for(let i of [-1,1]){
 panel(g,signal,i*1.252,.89,z*1.05,.063,1.655,.08);
 linkBar(g,0x922815,[i*1.242,1.709,z*.866],[i*1.772,.005,z*1.33],.029)}
 }
 for(let x of [-.85,0,.85]){
 let a=x===0?.86:.66;
 for(let n=0;n<4;n++)rod(g,0x54352c,x,1.92+n*(a-.18)/3,0,.173,.06,'y');
 rod(g,alloy,x,1.85+a,0,.069,.13,'y')}
 rod(g,alloy,0,2.16,-.95,.246,2.21,'x');
 for(let x of [-.782,.782]){
 panel(g,iron,x,1.838,-.92,.102,.102,.58);
 panel(g,iron,x,1.932,-.953,.12,.193,.22);
 rod(g,iron,x,2.16,-.95,.254,.055,'x')}
 for(let x of [-1,1]){
 panel(g,0x4e6068,x*1.311,.91,0,.029,1.31,1.548);
 for(let j=-6;j<=6;j++)panel(g,0x81969b,x*1.357,.923,j*.115,.08,1.221,.048);
 panel(g,iron,x*1.41,.912,0,.043,.363,.539);
 for(let j=0;j<4;j++)panel(g,alloy,x*1.437,.995-j*.054,.038,.016,.016,.32)}

}
function boltedRing(g,x,y,z,r,n,axis='x'){
 for(let j=0;j<n;j++){
 let a=j*Math.PI*2/n;
 rod(g,nickel,x+(axis==='x'?0:r*Math.sin(a)),y+Math.cos(a)*r,z+(axis==='z'?0:r*Math.sin(a)),.017,.033,axis,6)}
}
function driveTrain(parent){
 const g=new rt;
 // Differential carriers with service flanges, wheel brakes & air lines
 for(let x of [6.4,7.7]){
 let drum=turning(g,shadowSteel,[[.113,-.498],[.168,-.364],[.202,-.284],[.254,-.19],[.277,-.127],[.28,.119],[.261,.164],[.206,.261],[.167,.341],[.122,.5]],0,Math.PI*2,36);
 drum.position.set(x,-1.398,0);
 rod(g,iron,x-.163,-1.398,0,.249,.145,'x');
 rod(g,shadowSteel,x-.24,-1.398,0,.218,.037,'x');
 boltedRing(g,x-.267,-1.398,0,.199,12);
 rod(g,iron,x+.251,-1.398,0,.158,.219,'x');
 for(let s of [-1,1]){
 rod(g,tar,x,-1.4,s*.527,.172,.112);
 rod(g,iron,x,-1.4,s*.593,.244,.07);
 rod(g,alloy,x,-1.4,s*.636,.207,.028);
 boltedRing(g,x,-1.4,s*.655,.151,8,'z');
 panel(g,0x704134,x+.159,-1.43,s*.64,.123,.245,.113,.039);
 for(let k=0;k<4;k++){
 let len=.53-k*.069;
 for(let d of [-1,1])panel(g,shadowSteel,x+len*d/2,-1.309+k*.031,s*.492,len,.028,.117).rotation.z=d*.147}
 for(let d of [-1,1]){
 rod(g,alloy,x+d*.115,-1.338,s*.492,.016,.38,'y',10);
 rod(g,nickel,x+d*.115,-1.534,s*.492,.026,.039,'y',6)}
 panel(g,iron,x,-1.501,s*.49,.319,.032,.171);
 linkBar(g,0xa95420,[x-.063,-1.484,s*.397],[x+.276,-1.038,s*.434],.047);
 linkBar(g,nickel,[x+.277,-1.038,s*.434],[x+.432,-.827,s*.443],.024);
 rod(g,tar,x-.276,-1.281,s*.347,.099,.19,'z');
 linkBar(g,iron,[x-.273,-1.29,s*.421],[x-.234,-1.416,s*.57],.02)
 }}
 for(let [a,b] of [[6.75,7.438],[8.04,9.104]]){
 rod(g,iron,(a+b)/2,-1.396,0,.074,b-a,'x');
 for(let u of [a,b]){
 rod(g,alloy,u,-1.396,0,.117,.046,'x');
 rod(g,iron,u,-1.396,0,.052,.269,'z');
 rod(g,nickel,u,-1.396,0,.047,.258,'y')}}
 panel(g,iron,9.892,-1.035,0,1.375,.645,.932,.089);
 panel(g,shadowSteel,9.983,-1.449,0,.879,.241,.624,.066);
 for(let j=-4;j<=4;j++)panel(g,iron,9.979+j*.082,-1.577,0,.028,.028,.512);
 rod(g,shadowSteel,9.138,-1.27,0,.262,.353,'x');
 for(let s of [-1,1]){
 for(let y of [-.859,-.595])panel(g,shadowSteel,7.436,y,s*.669,5.507,.038,.283);
 for(let j=0;j<29;j++)rod(g,nickel,4.991+j*.173,-.7,s*.867,.023,.03,'z',6);
 for(let j=0;j<3;j++)rod(g,[tar,0x883635,0x235872][j],7.38,-.878,s*(.526+j*.061),.017,4.869,'x',10);
 for(let x of [5.128,5.536]){
 rod(g,iron,x,-1.149,s*.446,.179,.731);
 for(let z of [.206,.703])rod(g,nickel,x,-1.149,z*s,.185,.047);
 rod(g,tar,x,-1.149,s*.81,.06,.051);
 panel(g,shadowSteel,x,-.947,s*.446,.072,.242,.124)}
 linkBar(g,iron,[9.397,-1.408,s*.723],[9.781,-1.501,s*.677],.041);
 linkBar(g,tar,[8.615,-1.206,s*.373],[9.147,-1.101,s*.376],.061);
 }
 rod(g,nickel,9.781,-1.501,0,.031,1.381);
 for(let s of [-1,1]){
 rod(g,shadowSteel,9.401,-1.394,s*.771,.16,.202);
 rod(g,iron,9.401,-1.394,s*.809,.249,.104);
 rod(g,nickel,9.401,-1.394,s*.753,.229,.032);
 rod(g,shadowSteel,9.401,-1.394,s*.729,.124,.025);
 boltedRing(g,9.401,-1.394,s*.702,.103,8,'z');
 panel(g,0x813429,9.604,-1.397,s*.781,.112,.238,.164,.028);
 rod(g,iron,9.401,-1.384,s*.641,.081,.388,'y');
 rod(g,alloy,9.401,-1.582,s*.641,.074,.044,'y',8);
 for(let i=0;i<4;i++)for(let d of [-1,1]){
 let len=.631-.068*i;
 panel(g,shadowSteel,9.4+d*len*.5,-1.255+.03*i,s*.534,len,.027,.127).rotation.z=d*.133}
 for(let d of [-1,1]){
 panel(g,iron,9.4+d*.588,-1.03,s*.544,.145,.368,.153,.027);
 rod(g,alloy,9.4+d*.588,-1.189,s*.544,.046,.191);
 rod(g,iron,9.4+d*.592,-1.189,s*.426,.034,.07,'z',6);
 rod(g,alloy,9.4+d*.129,-1.371,s*.527,.015,.377,'y',10);
 rod(g,nickel,9.4+d*.129,-1.574,s*.527,.027,.047,'y',6)}
 panel(g,shadowSteel,9.4,-1.525,s*.527,.335,.06,.176,.014);
 linkBar(g,0xb56732,[9.406,-1.448,s*.373],[9.114,-1.108,s*.446],.055);
 linkBar(g,nickel,[9.114,-1.108,s*.446],[8.988,-.951,s*.469],.031);
 for(let x of [6.4,7.7,9.4]){
 panel(g,tar,x,-.739,s*1.127,.574,.097,.295,.037);
 for(let d of [-1,1])linkBar(g,iron,[x+d*.309,-.873,s*.689],[x+d*.313,-.89,s*1.15],.044)}
 }
 parent.add(packParts(g))
}
function bogieParts(axles,beams){
 const g=new rt,h=new rt;
 for(let x of tl)for(let s of [-1,1]){
 panel(h,shadowSteel,x,-1.109,s*.57,.264,.449,.158,.031);
 rod(h,nickel,x,-1.205,s*.752,.084,.21);
 rod(h,iron,x,-1.205,s*.87,.061,.048,'z',6);
 for(let d of [-1,1]){
 let u=x+d*To;
 rod(g,iron,u,-1.526,s*.784,.193,.096);
 rod(g,gun,u,-1.526,s*1.183,.151,.115);
 rod(g,nickel,u,-1.526,s*1.264,.123,.051);
 rod(g,iron,u,-1.526,s*1.305,.085,.046,'z',12);
 rod(g,alloy,u,-1.526,s*1.34,.057,.042,'z',6);
 for(let f=0;f<8;f++)hexBolt(g,u+.104*Math.cos(f*Math.PI/4),-1.526+.104*Math.sin(f*Math.PI/4),s*1.294,.012);
 rod(g,nickel,u,-1.526,s*.835,.172,.021);
 rod(g,shadowSteel,u,-1.526,s*.647,.132,.17);
 panel(g,iron,u,-1.487,s*.548,.259,.188,.163,.027);
 for(let a of [-1,1]){
 rod(g,nickel,u+a*.087,-1.441,s*.539,.015,.406,'y',8);
 rod(g,iron,u+a*.087,-1.634,s*.539,.027,.043,'y',6)}
 rod(g,tar,u,-1.326,s*.389,.101,.178);
 rod(g,alloy,u,-1.326,s*.389,.106,.026);
 linkBar(g,iron,[u,-1.326,s*.451],[u+.092,-1.53,s*.552],.026);
 linkBar(h,0xae6723,[u,-1.486,s*.425],[u-.139*d,-1.105,s*.436],.039);
 linkBar(h,chrome,[u-.139*d,-1.105,s*.436],[u-.189*d,-.906,s*.436],.024);
 panel(h,steelBlue,x+d*.281,-1.235,s*.705,.548,.103,.094,.026).rotation.z=-.244*d;
 rod(h,alloy,u,-1.289,s*.753,.049,.051,'z',12)
 }}
 for(let s of [-1,1]){
 for(let j=0;j<3;j++)rod(g,[tar,0x923325,iron][j],-2.46,-.976,s*(.37+j*.061),.017,11.275,'x',10);
 for(let x of tl)panel(g,iron,x,-1.004,s*.421,.05,.041,.209)}
 axles.add(packParts(g));beams.add(packParts(h))
}

function tractorTrim(g){
 for(let part of g.children)if(part.name!=="wheelAssembly")finishMetal(part,iron);
 const q=new rt;
 for(let s of [-1,1]){
 panel(q,steelBlue,6.554,-.659,s*.93,3.34,.244,.15,.048);
 panel(q,iron,7.05,-.511,s*.78,2.43,.091,.33,.039);
 panel(q,alloy,7.05,-.47,s*.79,2.35,.034,.219);
 for(let j=0;j<13;j++) panel(q,tar,6.01+j*.171,-.45,s*.8,.054,.017,.185);
 for(let x of [6.4,7.7,9.4]){
 panel(q,iron,x,-.967,s*.64,.841,.318,.33,.063);
 rod(q,tar,x,-1.17,s*.65,.17,.47,'y')}
 panel(q,tar,5.824,-1.009,s*.94,.22,.7,.56,.071);
 panel(q,lacquer,5.694,-.97,s*1.08,.061,.142,.26);
 rod(q,iron,8.26,-.287,s*.575,.152,.773,'y');
 let a=[6.014,.298,s*.461];
 for(let j=1;j<=32;j++){
 let u=j/32,k=[6.014+2.438*u,.298+.627*u-.176*Math.sin(Math.PI*u)+.054*Math.cos(j*1.92),s*(.47+.055*Math.sin(j*1.92))];
 linkBar(q,s>0?tar:0xa92a1d,a,k,.038);a=k}
 }
 rod(q,tar,5.15,-.434,0,.646,.118,'y');
 rod(q,alloy,5.15,-.371,0,.6,.022,'y');
 panel(q,iron,7.95,-.48,0,.78,.165,1.4,.051);
 g.add(packParts(q))
}
function groundPads(root,paired=true,track=yu){
 let plane=new Qn(1,1);plane.rotateX(-Math.PI/2);
 let mat=new nn({transparent:true,depthWrite:false,vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 tex;void main(){vec2 p=tex*2.-1.;gl_FragColor=vec4(.055,.062,.076,.68*exp(-4.*dot(p,p)));}'});
 for(let x of [...(paired?tl.flatMap(v=>[v-To,v+To]):tl),6.4,7.7,9.4])for(let s of [-1,1]){
 let pad=new $e(plane,mat);pad.position.set(x,-1.947,s*(x>5?1.04:track));pad.scale.set(1.54,1,x===9.4?.93:1.61);root.add(pad)}
}
function Nt(i,e,t,{rotX:n=0,rotZ:s=0,segments:r=24,metal:a=.25}={}){let o=new qt(i,i,e,r);n&&o.rotateX(n),s&&o.rotateZ(s);let l=new $e(o,yn(t,{roughness:.55,metalness:a}));return ci(l,24),l}function Ng(){let i=new rt;for(let s of[-2,2]){let r=Ee({w:.55,h:.62,d:2.3,tone:"clayDark"});r.position.set(s,.31,0),i.add(r);let a=Ee({w:.6,h:.14,d:2,tone:"clayMid"});a.position.set(s,.68,0),i.add(a)}let e=new qt(1,1.32,6.6,40);e.rotateZ(Math.PI/2);let t=new $e(e,yn("clayLight",{roughness:.4,metalness:.15}));ci(t,40),t.position.set(0,2.02,0),i.add(t);for(let[s,r]of[[-3.36,1],[3.36,1.36]]){let a=new qt(r+.12,r+.12,.14,40);a.rotateZ(Math.PI/2);let o=new $e(a,yn("clayMid",{roughness:.35,metalness:.5}));ci(o,40),o.position.set(s,2.02,0),i.add(o);for(let l=0;l<12;l++){let c=l/12*Math.PI*2,h=Nt(.05,.2,"graphite",{rotZ:Math.PI/2,segments:10});h.position.set(s,2.02+Math.sin(c)*(r+.06),Math.cos(c)*(r+.06)),i.add(h)}}let n=Ee({w:.9,h:1.4,d:.06,tone:"graphite"});return n.position.set(.8,1.3,-1),n.rotation.x=.12,i.add(n),i}function Ug(){let i=new rt,e=Ee({w:3,h:.2,d:2,tone:"clayDark"});e.position.set(0,.1,0),i.add(e);let t=Ee({w:2.6,h:1.5,d:1.7,tone:"clayMid"});t.position.set(0,.95,0),i.add(t);let n=Ee({w:2.72,h:.12,d:1.82,tone:"clayLight"});n.position.set(0,1.76,0),i.add(n);for(let r of[-.85,0,.85]){let a=r===0?.86:.66,o=Nt(.085,a,"graphite",{segments:20});o.position.set(r,1.82+a/2,0),i.add(o);for(let l=0;l<4;l++){let c=Nt(.17,.045,"clayLight",{segments:20});c.position.set(r,1.92+l*(a-.18)/3,0),i.add(c)}}let s=Nt(.24,2.2,"clayLight",{rotZ:Math.PI/2});s.position.set(0,2.16,-.95),i.add(s);for(let r of[-1.05,1.05])for(let a=0;a<7;a++){let o=Ee({w:.06,h:1.15,d:.42,tone:"clayDark"});o.position.set(-1.05+a*.35,.95,r),i.add(o)}return i}function Og(){let i=new rt,e=Ee({w:10.2,h:1.35,d:2.35,tone:"clayMid"});e.position.set(0,.85,0),i.add(e);let t=Ee({w:10.4,h:.14,d:2.9,tone:"clayLight"});t.position.set(0,1.6,0),i.add(t);for(let n of[-.9,-.45,0,.45,.9]){let s=Ee({w:10,h:.12,d:.22,tone:"clayDark"});s.position.set(0,.12,n),i.add(s)}for(let n of[-4.6,-2.3,0,2.3,4.6]){let s=Ee({w:.1,h:1.2,d:2.2,tone:"clayDark"});s.position.set(n,.85,0),i.add(s)}for(let n of[1,-1])for(let s of[-4.9,4.9]){let r=Ee({w:.28,h:.55,d:.14,tone:"graphite"});r.position.set(s,1.85,n*1.1),i.add(r);let a=Nt(.1,.18,"clayDark",{rotZ:Math.PI/2,segments:14});a.position.set(s,2,n*1.1),i.add(a)}return i}function kg(){let i=new rt,e=new rt;for(let a of[-.72,.72]){let o=Ee({w:5.2,h:.28,d:.26,tone:"clayDark"});o.position.set(7.2,-.72,a),e.add(o)}for(let a of[5.3,6.4,7.7,9]){let o=Ee({w:.18,h:.2,d:1.5,tone:"clayMid"});o.position.set(a,-.78,0),e.add(o)}let t=Nt(.5,.14,"graphite",{segments:28});t.position.set(5.15,-.5,0),e.add(t);let n=Ee({w:.7,h:.3,d:1,tone:"clayDark"});n.position.set(5.15,-.64,0),e.add(n);let s=Eo({length:2.04,r:.1,tone:"graphite",collars:2});s.rotation.y=Math.PI/2,s.position.set(9.4,-1.4,0),e.add(s);for(let a of[1,-1])e.add(mr(9.4,a*1.04));for(let a of[6.4,7.7]){let o=Eo({length:2.33,r:.11,tone:"graphite",collars:2});o.rotation.y=Math.PI/2,o.position.set(a,-1.4,0),e.add(o);for(let l of[1,-1]){let c=l*1.02;e.add(mr(a,c-.19)),e.add(mr(a,c+.19))}}tractorTrim(e),driveTrain(e),i.add(e);let r=[showCab(0),showCab(1),showCab(2),showCab(3)];return r.forEach((a,o)=>{a.visible=o===0,a.userData.cabStyle=o,i.add(a)}),i.userData.bodies=r,i}
  return {
    mr, finishMetal, hexBolt, rigDeck, rigNeck, rigRamps, springSet, detailTransformer, bogieParts,
    groundPads, Ng, Ug, Og, kg, tl, To, wo, yu, ps, wi, Lg, xu, marine, gun,
  };
}

export function mount(canvas, options) {
  const { $e, Eo, Kn, L, Pt, Qi, _i, _u, alloy, gu, iron, ns, packParts, panel, qt, rn, rod, rt, steelBlue } = options.engine;
  const {
    mr, finishMetal, hexBolt, rigDeck, rigNeck, rigRamps, springSet, detailTransformer, bogieParts,
    groundPads, Ng, Ug, Og, kg, tl, To, wo, yu, ps, wi, Lg, xu, marine, gun,
  } = trailerParts(options.engine);
function Gg(i,e={}){let t=_u(i,{theme:e.theme==="dark"?"dark":"light",frustumSize:12.4,cameraPresets:xu,initialCamera:"hero",software:e.software,still:e.still,pixelRatioCap:e.software?1:1.75});const contactSet=new rt;groundPads(contactSet),t.root.add(contactSet),t.root.add(gu({y:Lg,radius:9.6}));let n=new rt;
for(let s of [-1,1]){
 panel(n,steelBlue,-2.48,-.82,s*.638,11.85,.326,.115);
 for(let y of [-.656,-.989])panel(n,marine,-2.48,y,s*.638,11.85,.048,.318);
 for(let j=0;j<19;j++){let x=-8.21+j*.627;panel(n,marine,x,-.816,s*.626,.044,.301,.281);hexBolt(n,x,-.774,s*.781,.023)}
}
for(let j=0;j<13;j++){let x=-8.226+.951*j;panel(n,gun,x,-.725,0,.128,.182,3.16)}
packParts(n);t.root.add(n),t.registerPart("frame",n,{anchor:[-2,-.75,.72],accent:"orange"});let a=new rt;rigDeck(a),t.root.add(a),t.registerPart("deck",a,{anchor:[-6.18,wi+.12,1.5],accent:"cobalt"});let h=new rt,_=new rt;rigNeck(h);
rod(_,iron,0,.104,0,.167,.086,'y');rod(_,alloy,0,-.032,0,.093,.203,'y');rod(_,iron,0,-.142,0,.137,.056,'y');_.position.set(5.15,-.438,0);h.add(_);t.root.add(h),t.registerPart("gooseneck",h,{anchor:[4.41,.071,1.02],accent:"gold"}),t.registerPart("kingpin",_,{anchor:[.1,-.1,0],accent:"gold"});let v=new rt,advanceRamps=rigRamps(v),rampAnchor=advanceRamps(0);t.root.add(v),t.registerPart("ramps",v,{anchor:rampAnchor,accent:"teal"});let M=new rt,A=new rt,S=new rt;tl.forEach(K=>{for(let ee of[-To,To]){let we=K+ee,We=Eo({length:2.62,r:.11,tone:"graphite",collars:2});We.rotation.y=Math.PI/2,We.position.set(we,-1.526,0),M.add(We);for(let ge of[1,-1]){let oe=ge*yu;A.add(mr(we,oe-wo/2)),A.add(mr(we,oe+wo/2))}}}),finishMetal(M,iron),springSet(S),bogieParts(M,S),t.root.add(M,A,S),t.registerPart("axles",M,{anchor:[-5.85,-1.526,1.4],accent:"orange"}),t.registerPart("wheels",A,{anchor:[-7.85,-1.67,1.5],accent:"orange"}),t.registerPart("suspension",S,{anchor:[-3.4,-1.19,.76],accent:"gold"});let w=new rt;w.visible=!1,t.root.add(w);function E(K){let ne=document.createElement("canvas");ne.width=ne.height=128;let se=ne.getContext("2d");se.beginPath(),se.arc(64,64,60,0,Math.PI*2),se.fillStyle="rgba(15,20,30,0.92)",se.fill(),se.lineWidth=7,se.strokeStyle="#ffd15a",se.stroke(),se.font="bold 76px system-ui, -apple-system, sans-serif",se.fillStyle="#ffffff",se.textAlign="center",se.textBaseline="middle",se.fillText(String(K),64,70);let ee=new ns(ne);"colorSpace"in ee&&(ee.colorSpace=Pt);let we=new _i({map:ee,transparent:!0,opacity:0,depthTest:!1}),We=new Qi(we);return We.scale.set(.5,.5,.5),We.renderOrder=30,We}function g(K,{border:ne="#ffd15a",w:se=128,h:ee=64,fontPx:we=46}={}){let We=document.createElement("canvas");We.width=se,We.height=ee;let ge=We.getContext("2d"),oe=14;ge.beginPath(),ge.moveTo(oe,0),ge.lineTo(se-oe,0),ge.quadraticCurveTo(se,0,se,oe),ge.lineTo(se,ee-oe),ge.quadraticCurveTo(se,ee,se-oe,ee),ge.lineTo(oe,ee),ge.quadraticCurveTo(0,ee,0,ee-oe),ge.lineTo(0,oe),ge.quadraticCurveTo(0,0,oe,0),ge.closePath(),ge.fillStyle="rgba(12,16,26,0.92)",ge.fill(),ge.lineWidth=6,ge.strokeStyle=ne,ge.stroke(),ge.font=`bold ${we}px system-ui, -apple-system, "Microsoft YaHei", "SimHei", sans-serif`,ge.fillStyle="#ffffff",ge.textAlign="center",ge.textBaseline="middle",ge.fillText(K,se/2,ee/2+1);let ce=new ns(We);"colorSpace"in ce&&(ce.colorSpace=Pt);let he=new _i({map:ce,transparent:!0,opacity:0,depthTest:!1}),De=new Qi(he);return De.scale.set(.66,.33,.66),De.renderOrder=32,De}function b(K,ne,se){let ee=new L().subVectors(ne,K),we=ee.length(),We=new qt(.013,.013,we,6),ge=new Kn({color:se,transparent:!0,opacity:0,depthTest:!1,depthWrite:!1}),oe=new $e(We,ge);return oe.position.copy(K).addScaledVector(ee,.5),oe.quaternion.setFromUnitVectors(new L(0,1,0),ee.clone().normalize()),oe.renderOrder=19,oe}let U=16765274,I=5949690,N=[];tl.forEach((K,ne)=>{let se=g(`\u7EBF ${ne+1}`,{border:"#ffd15a"});se.position.set(K,-.8,2.35);let ee=b(new L(K,-.82,2.28),new L(K,-1.15,1.35),U),we=g(`\u8F74 ${2*ne+1}\xB7${2*ne+2}`,{border:"#5ac8fa",w:168});we.position.set(K,-.72,-2);let We=b(new L(K,-.78,-1.95),new L(K,-1.35,-.15),I);w.add(se,ee,we,We),N.push({lineLabel:se,lineLeader:ee,axisLabel:we,axisLeader:We})});let O=[],V=1;tl.forEach(K=>{for(let ne of[-To,To]){let se=K+ne;for(let ee of[1,-1]){let we=ee*yu;for(let We of[-wo/2,wo/2]){let ge=we+We,oe=new qt(ps*1.09,ps*1.09,.34,32);oe.rotateX(Math.PI/2);let ce=new Kn({color:16765274,transparent:!0,opacity:0,side:rn,depthWrite:!1}),he=new $e(oe,ce);he.position.set(se,-1.526,ge),he.renderOrder=20;let De=E(V++);De.scale.setScalar(.42),De.position.set(se,-.62,ge),w.add(he,De),O.push({ring:he,badge:De})}}}});let previousLift=0;let C=0,z=3,X=.16,k=kg();t.root.add(k),t.registerPart("tractor",k,{anchor:[9.8,1,1],accent:"cobalt"});let ie=K=>{let ne=Math.max(0,Math.min(3,Math.round(Number(K.cabStyle??0))));k.userData.bodies.forEach((se,ee)=>{se.visible=ee===ne})},W=Ng(),j=Ug();detailTransformer(j),j.scale.setScalar(1.18);let te=Og(),Te=new rt;Te.add(W,j,te),Te.position.set(-2.5,wi,0),t.root.add(Te),t.registerPart("cargo",Te,{anchor:[-2.5,1.05,.95],accent:"ember"});let He=K=>{let ne=(K.loadTons??240)>0;Te.visible=ne;let se=K.variant??"girder";W.visible=se==="tower",j.visible=se==="transformer",te.visible=se==="girder";let ee=(K.suspensionSag??0)*.12;Te.position.y=wi-ee},Z=["tractor","frame","deck","gooseneck","kingpin","ramps","axles","wheels","suspension","cargo"];return{
 view(name){
   previousLift=0;
   i.dataset.detail=name==='axles'?'':name;
   t.setReveal(name==='axles'?['frame','axles','wheels','suspension']:null);
   C=0;
   t.instantView(name);
 },
 zoomBy(scale){
   t.camera.zoom=Math.max(t.controls.minZoom,Math.min(t.controls.maxZoom,t.camera.zoom*scale));
   t.camera.updateProjectionMatrix();
 },
 rotate(horizontal,vertical){
   const center=t.controls.target, delta=t.camera.position.clone().sub(center);
   const tilt=Math.min(t.controls.maxPolarAngle,Math.max(t.controls.minPolarAngle,t.controls.getPolarAngle()+vertical));
   delta.setFromSphericalCoords(delta.length(),tilt,t.controls.getAzimuthalAngle()+horizontal);
   t.camera.position.copy(center).add(delta);
 },
 onChange(fn){t.controls.addEventListener("change", fn)},
 dispose:t.dispose,
 engineKind:"A",getRegisteredIds(){return typeof t.getRegisteredIds=="function"?t.getRegisteredIds():[...Z]},getCameraPresets(){return typeof t.getCameraPresets=="function"?t.getCameraPresets():Object.keys(xu)},setFocus(K,ne){t.setFocus(K??null,ne||void 0)},setReveal(K){t.setReveal(K??null)},setCamera(K,ne){delete i.dataset.detail;t.goToCamera(K||"hero",ne)},resetCamera(){t.resetCamera()},setTheme(K){t.setTheme(K==="dark"?"dark":"light")},resize(){t.resize()},getCalloutPos(K){return t.projectAnchor(K)},update(K,ne={},se={},ee=null){contactSet.visible=(ee?.step??0)===0&&i.dataset.detail!=="bogieDetail"&&t.camera.position.y>-1.94;let we=Number.isFinite(K)?Math.max(0,Math.min(K,.1)):.016,We=(ne.spin??.3)*.6*we;
v.userData.leafTip=advanceRamps(e.still||i.dataset.detail!=="rampDetail"?Infinity:we);
if(i.dataset.detail==="rampDetail"){
 let lift=1.78*v.userData.fold-.48,dy=lift-previousLift;
 t.camera.position.y+=dy;t.controls.target.y+=dy;previousLift=lift
}

for(let wh of A.children)wh.visible=!(i.dataset.detail==="bogieDetail"&&wh.position.z>0&&document.getElementById("showSpring")?.checked);
A.children.forEach(ce=>{ce.rotation.z+=We});let ge=(ne.suspensionSag??0)*.1;if(M.position.y=-ge*.4,S.scale.y=1-ge*.35,He(ne),ie(ne),(typeof ee=="number"?ee:ee&&typeof ee.step=="number"?ee.step:-1)===z&&!i.dataset.detail){w.visible=!0,C+=e.still?8:we*3;let ce=Math.min(O.length,Math.floor(C/X)+1);O.forEach((De,it)=>{let ue=it<ce,nt=ue?.42:0,xt=ue?1:0;De.ring.material.opacity=nt,De.badge.material.opacity=xt;let ft=ue&&it===ce-1?1+.22*Math.max(0,1-C%X/X):1;De.badge.scale.setScalar(.42*ft)});let he=C>1.6?1:0;N.forEach(De=>{De.lineLabel.material.opacity=he,De.axisLabel.material.opacity=he,De.lineLeader.material.opacity=he*.72,De.axisLeader.material.opacity=he*.72})}else w.visible&&(w.visible=!1,C=0,O.forEach(ce=>{ce.ring.material.opacity=0,ce.badge.material.opacity=0,ce.badge.scale.setScalar(.42)}),N.forEach(ce=>{ce.lineLabel.material.opacity=0,ce.axisLabel.material.opacity=0,ce.lineLeader.material.opacity=0,ce.axisLeader.material.opacity=0}));t.render(we)}}}
  const scene = Gg(canvas, options);
  const studio = canvas.closest('.vr-studio');
  const cargo = studio.querySelector('#vr-cargo');
  const cab = studio.querySelector('#vr-cab');
  const ramp = studio.querySelector('#rampTravel');
  let fit = 1;
  let active = '';
  return {
    ...scene,
    view(name) {
      if (active !== name) {
        ramp.value = '0';
        if (name !== 'hero') cargo.value = 'empty';
      }
      active = name;
      scene.view(name);
      fit = 1;
    },
    resize() {
      scene.resize();
      const ratio = canvas.clientWidth / canvas.clientHeight;
      const scale = Math.max(1.34, Math.min(ratio, 2.25)) / 1.926;
      scene.zoomBy(scale / fit);
      fit = scale;
    },
    render(dt) {
      scene.update(dt, {
        variant: cargo.value, loadTons: cargo.value === 'empty' ? 0 : 1,
        cabStyle: Number(cab.value), spin: 0
      }, {}, {step: active === 'axles' ? 3 : 0});
    }
  };
}
