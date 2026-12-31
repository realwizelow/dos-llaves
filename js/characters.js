import * as T from '../vendor/three.module.js';

// Bake the sculpted pieces into one indexed, vertex-coloured mesh per joint.
// All enemies share the same geometry. Only bone transforms change each frame.
const cache=new Map();
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
const blackHair=new T.MeshLambertMaterial({vertexColors:true});
const light=new T.MeshBasicMaterial({vertexColors:true});
const sphere=new T.SphereGeometry(1,12,8);
const detail=new T.SphereGeometry(1,8,6);
const ring=new T.TorusGeometry(1,.095,6,24);
const box=new T.BoxGeometry();
const axis=new T.Vector3(0,1,0);
function sculpt(draw){
  const pos=[],norm=[],colors=[],indices=[];
  function add(shape,c,x,y,z,w=1,h=1,d=1,rotation=0){
    const q=typeof rotation==='number'?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),rotation):rotation;
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d));
    const nm=new T.Matrix3().getNormalMatrix(matrix);
    const v=new T.Vector3(),rgb=new T.Color(c), offset=pos.length/3;
    const a=shape.attributes;
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      norm.push(v.x,v.y,v.z);
      colors.push(rgb.r,rgb.g,rgb.b);
    }
    for(const i of shape.index.array)indices.push(i+offset);
  }
  function seam(c,a,b,r){
    const v=new T.Vector3(...a),delta=new T.Vector3(...b).sub(v);
    const mid=v.addScaledVector(delta,.5);
    add(sphere,c,mid.x,mid.y,mid.z,r,delta.length()/2+r*.45,r,new T.Quaternion().setFromUnitVectors(axis,delta.normalize()));
  }
  // Elliptical sections from bottom to top, with an optional forward offset.
  function loft(c,sections){
    const xyz=[],idx=[],n=20;
    sections.forEach(([y,w,d,z=0],j)=>{
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n;
        xyz.push(w*Math.sin(a),y,z+d*Math.cos(a));
        const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n;
        if(j)idx.push(l,r,l+n,r,r+n,l+n);
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(idx);g.computeVertexNormals();add(g,c,0,0,0);
  }
  draw((...a)=>add(a[4]<.103?detail:sphere,...a),seam,loft,(...a)=>add(box,...a),(...a)=>add(ring,...a));
  const result=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position:pos,normal:norm,color:colors}))
    result.setAttribute(name,new T.Float32BufferAttribute(data,3));
  return result.setIndex(indices);
}
function joint(parent,x,y,z){
  const node=new T.Group();
  node.position.set(x,y,z);parent.add(node);return node;
}
const brass=0xffbc53, hide=0x663425, trim=0xb46a39, boots=0x381f1d, coal=0x151420, ivory=0xffe6bf;
export function character(role){
  const girl=role==='A', ghoul=!role;
  const skin=ghoul?0x87a889:girl?0xf4af89:0x9b5938;
  const hair=ghoul?0x30322d:girl?0x080b12:0x15131d;
  const coat=ghoul?0x525846:girl?0x921838:0x086573;
  const collar=ghoul?0x31372d:girl?0x670d29:0x083b4a;
  const hem=ghoul?0x6b7060:girl?0xb52a43:0x21808b;
  const pants=ghoul?0x282e29:girl?0x2d2332:0x243249;
  const root=new T.Group(), hips=joint(root,0,.91,0), chest=joint(hips,0,.09,0);
  const yousef=role==='B';
  const head=joint(chest,0,yousef?.969:.93,.018);
  if(yousef)head.scale.set(.914,1,.97);
  function piece(parent,name,draw,mat=fabric){
    const key=(role||'Z')+name;
    if(!cache.has(key))cache.set(key,sculpt(draw));
    const mesh=new T.Mesh(cache.get(key),mat);parent.add(mesh);return mesh;
  }
  piece(chest,'coat',(oval,line,loft,block)=>{
    loft(coat,[[-.19,.01,.01],[-.18,girl?.34:.32,.225],[.04,.27,.198],[.29,girl?.31:.355,.223],[.47,girl?.33:.38,.212],[.55,.25,.17],[.57,.01,.01]]);
    oval(skin,0,.57,0,.152,.21,.15);
    oval(ghoul?0x8e8272:ivory,0,.409,.184,.135,.155,.055);
    if(!ghoul){
      loft(collar,[[-.215,.32,.217],[-.194,girl?.351:.333,.231],[-.15,girl?.342:.323,.228]]);
      line(collar,[0,-.17,.23],[0,.31,.227],.015);
      for(const y of [.135,.207,.279])oval(brass,.04,y,.226,.018,.018,.012);
    }
    loft(boots,[[-.018,.28,.21],[.01,.297,.22],[.084,.3,.22],[.09,.275,.205]]);
    block(brass,0,.046,.223,.118,.074,.028);
    block(hide,0,.046,.24,.074,.04,.016);
    for(const s of [-1,1]){
      oval(collar,.156*s,.44,.144,.103,.207,.074,-s*.55);
      line(hem,[s*.05,.29,.232],[s*.23,.553,.151],.022);
      oval(coat,s*.225,.487,-.05,.143,.092,.216);
      if(!ghoul){
        oval(hide,s*.249,.034,.134,.092,.093,.069);
        oval(trim,s*.249,.067,.16,.09,.04,.058);
        oval(brass,s*.244,.046,.219,.016,.016,.012);
        line(hide,[s*.26,.56,-.1],[s*.27,.49,.16],.05);
      }
    }
    if(ghoul){
      for(let i=0;i<3;i++)line(0x631c1d,[-.17,.23+i*.06,.198],[.09,.12+i*.064,.218],.024);
      return;
    }
    line(hide,[-.29,.56,.14],[-.1,.37,.254],.05);
    line(hide,[-.1,.37,.254],[.249,.063,.149],.049);
    oval(brass,-.09,.36,.296,.045,.045,.017);
    oval(hide,0,.306,-.228,.283,.277,.135);
    oval(trim,0,.415,-.267,.282,.137,.126);
    for(const s of [-1,1]){
      line(boots,[s*.135,.461,-.375],[s*.135,.179,-.34],.027);
      block(brass,s*.135,.282,-.374,.065,.044,.024);
    }
    oval(girl?0xe4b975:0x959684,0,.532,-.239,.287,.085,.089);
    for(const s of [-1,1])oval(hide,.17*s,.532,-.239,.033,.09,.094);
    if(girl)oval(0xe9a543,0,.492,.242,.062,.054,.03);
  });
  piece(head,'face',(oval,line,loft,block,loop)=>{
    loft(skin,yousef?[
      [-.393,.014,.024,.153],[-.373,.096,.117,.153],
      [-.304,.185,.195,.107],[-.231,.244,.232,.076],
      [-.126,.277,.26,.053],[-.052,.312,.294,.024],
      [.054,.32,.303,.011],[.17,.302,.287],[.267,.228,.217],[.318,.01,.01]
    ]:[[-.361,.01,.01,.127],[-.34,.128,.132,.122],[-.28,.222,.217,.078],[-.15,.297,.27,.043],[.005,.331,.312,.006],[.16,.313,.288],[.267,.23,.217],[.318,.01,.01]]);
    if(yousef){
      oval(skin,0,-.079,.311,.037,.091,.036);
      oval(skin,0,-.134,.326,.051,.041,.045);
    }else oval(skin,0,-.099,.309,.046,.052,.05);
    for(const s of [-1,1]){
      oval(skin,s*.313,-.052,-.013,.064,.099,.063);
      oval(ghoul?0x24302c:ivory,s*.127,-.027,.291,.072,yousef?.037:.048,.024);
      if(!ghoul){
        oval(girl?0x496b7c:0x40241c,s*.124,-.026,.312,.046,yousef?.036:.046,.014);
        oval(coal,s*.124,-.024,.329,.027,yousef?.031:.039,.009);
        oval(0xffffff,s*.124-.011,-.006,.339,.012,.014,.006);
        loop(brass,s*.351,-.149,.014,.038,.049,.044);
      }
      line(hair,[s*.054,yousef?.049:.063,.315],[s*.194,.08,.253],girl?.017:.026);
      if(girl){
        loop(0xffdfae,s*.139,-.025,.347,.122,.103,.114);
        line(brass,[s*.251,-.006,.344],[s*.343,.008,.015],.014);
        oval(0xe6836b,s*.194,-.136,.247,.049,.022,.014);

      }
    }
    if(girl){
      line(0xffdfae,[-.032,-.006,.353],[.032,-.006,.353],.014);
      oval(0xa6363f,0,-.205,.307,.077,.022,.012);
      oval(brass,0,.18,-.399,.121,.121,.074);
    }else if(!ghoul){
      // Barba corta siguiendo la mandíbula hasta el mentón.
      loft(0x211c20,[[-.414,.01,.02,.157],[-.393,.093,.119,.157],
        [-.337,.162,.178,.121],[-.291,.204,.207,.097],[-.268,.181,.144,.082]]);
      oval(hair,0,-.187,.316,.098,.018,.014);
      oval(0x71322b,0,-.228,.31,.079,.023,.015);
      oval(hair,0,-.27,.303,.043,.018,.014);
      for(const s of [-1,1]){
        line(hair,[s*.295,-.101,.051],[s*.222,-.265,.161],.029);
        line(hair,[s*.222,-.265,.161],[s*.11,-.344,.253],.032);
        loop(0xffdea6,s*.043,-.146,.355,.021,.024,.02);
      }
      line(0x362a27,[.104,-.109,.301],[.212,-.084,.243],.013);
      oval(coal,-.186,-.103,.263,.019,.018,.012);
      oval(hair,0,.153,-.042,.351,.231,.329);
      for(let i=0;i<51;i++){
        const a=i*2.39996,u=i/51,r=Math.sqrt(1-u*u),size=.072+.021*Math.sin(i*17);
        oval([0x171420,0x211c23,0x0e111a][i%3],.333*r*Math.cos(a),.183+.237*u+.029*Math.sin(5*i),.307*r*Math.sin(a),size,size*1.14,size);
      }
    }else{
      oval(hair,0,.202,-.068,.339,.182,.306);
      oval(0x501d21,0,-.213,.303,.132,.064,.022);
      for(let i=-1;i<2;i++)block(0xd0c8aa,i*.057,-.188,.326,.04,.039,.018);
      line(0x612529,[-.206,.145,.223],[-.037,-.086,.32],.022);
    }
  });
  if(girl)piece(head,'hair',oval=>{
    for(const s of [-1,1])oval(hair,s*.277,.072,.121,.06,.215,.106,-s*.18);
      oval(hair,0,.151,-.086,.364,.266,.327);
      oval(hair,-.133,.244,.157,.231,.131,.153,.46);
      oval(0x121927,.18,.224,.137,.181,.137,.157,-.56);
      for(let i=-2;i<=2;i++)oval(0x101621,i*.104,.309-Math.abs(i)*.035,-.054,.077,.115,.284,-i*.18);
  },blackHair);
  const pony=joint(head,0,.19,-.404);
  if(girl)piece(pony,'ponytail',oval=>{
    oval(hair,0,-.192,-.084,.159,.299,.142);
    oval(0x101523,0,-.441,-.069,.127,.218,.101);
  },blackHair);
  if(ghoul)piece(head,'eyes',oval=>{
    for(const s of [-1,1])oval(0xff4728,.125*s,-.029,.322,.042,.03,.022);
  },light);
  const limbs=[];
  for(const s of [-1,1]){
    const thigh=joint(hips,.153*s,0,0),shin=joint(thigh,0,-.413,0);
    const arm=joint(chest,s*(girl?.331:.369),.426,0),fore=joint(arm,0,-.351,0);
    piece(thigh,'leg',(oval,line,loft)=>{
      loft(pants,[[-.464,.071,.075],[-.405,.112,.127],[-.337,.122,.132],[-.148,.142,.154],[.048,.13,.142]]);
      oval(pants,0,-.399,.025,.113,.121,.121);
      oval(ghoul?collar:0x413038,0,-.369,.098,.091,.109,.047);
    });
    piece(shin,'boot',(oval,line,loft)=>{
      oval(pants,0,-.139,0,.116,.216,.122);
      loft(boots,[[-.399,.108,.122],[-.293,.113,.119],[-.152,.129,.135],[-.133,.104,.105]]);
      oval(hide,0,-.365,.068,.123,.114,.193);
      oval(coal,0,-.443,.063,.129,.053,.207);
      for(const y of [-.203,-.267])oval(hide,0,y,0,.134,.03,.141);
    });
    piece(arm,'sleeve',(oval,line,loft)=>{
      loft(coat,[[-.395,.079,.08],[-.33,.11,.119],[-.188,.121,.128],[-.052,.137,.144],[.03,.102,.107]]);
      oval(coat,0,-.041,0,.138,.136,.143);
      oval(hem,0,-.108,0,.137,.025,.144);
      oval(hem,0,-.15,0,.133,.012,.14);
      oval(coat,0,-.315,0,.114,.116,.12);
    });
    piece(fore,'glove',oval=>{
      oval(coat,0,-.093,0,.116,.21,.122);
      oval(collar,0,-.215,0,.108,.047,.118);
      oval(hide,0,-.247,0,.107,.079,.114);
      oval(ghoul?skin:boots,0,-.343,.02,.094,.123,.107);
      oval(ghoul?skin:trim,0,-.317,.107,.056,.076,.044);
    });
    limbs.push({s,thigh,shin,arm,fore});
  }
  const gun=joint(limbs[1].fore,0,-.35,.04);
  const flash=joint(gun,0,.124,.362);
  if(!ghoul){
    piece(gun,'pistol',(oval,line,loft,block)=>{
      block(hide,0,.052,0,.096,.211,.098);
      block(0x323441,0,.134,.128,.108,.117,.431);
      block(0x9ca5af,0,.187,.134,.103,.027,.41);
      block(brass,0,.219,.292,.039,.037,.044);
    });
    piece(flash,'flash',oval=>{
      oval(0xffedac,0,0,.113,.069,.069,.194);
      oval(0xffbb33,0,0,.084,.162,.024,.059);
    },light);
  }
  flash.visible=false;
  root.userData={hips,chest,head,pony,limbs,gun,flash,ghoul,phase:0,walk:0,fall:0,shot:0};
  return root;
}

export function animate(root,x,z,rotation,down,dt,t){
  const rig=root.userData;
  const {hips,chest,head,pony,limbs,gun,flash,ghoul}=rig;
  const distance=Math.min(Math.hypot(x-root.position.x,z-root.position.z),dt*5);
  root.position.set(x,0,z);
  const turn=rotation-root.rotation.y;
  root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*15));
  rig.walk+=(Math.min(1,distance/Math.max(.001,dt*(ghoul?2:4)))-rig.walk)*(1-Math.exp(-dt*14));
  rig.fall+=((down?1:0)-rig.fall)*(1-Math.exp(-dt*9));
  rig.phase+=distance*(ghoul?3.15:2.73);
  rig.shot=Math.max(0,rig.shot-dt);
  const {phase,fall,shot}=rig,walk=rig.walk*(1-fall),swing=Math.sin(phase)*walk;
  const aim=Math.min(1,shot*7),breath=Math.sin(t*2.7)*.013;
  hips.position.y=.91+Math.abs(swing)*.064-fall*.595;
  hips.rotation.x=-1.52*fall;
  chest.position.y=.09+breath;
  chest.rotation.set((ghoul?.31:.01)+walk*.105,-swing*.14,ghoul?Math.sin(t*4)*.085:-swing*.036);
  head.rotation.set((ghoul?-.18:head.scale.x<1?-.47:-.37)-walk*.08+breath,swing*.12,ghoul?.19:0);
  pony.rotation.set(.16+.27*walk*Math.cos(phase*2),0,swing*.36);
  for(const {s,thigh,shin,arm,fore} of limbs){
    const step=s*swing;
    thigh.rotation.x=step*.55-.114*walk-.39*fall;
    shin.rotation.x=.06+Math.max(0,-s*Math.cos(phase))*walk*.74+.45*fall;
    arm.rotation.z=s*(.097+fall*.75);
    arm.rotation.x=ghoul?-1.42-step*.27:-step*.53*(s===1?1-aim:1)+.11-(s===1?aim*1.14:0);
    fore.rotation.x=ghoul?-.28:-.44-Math.max(0,-step)*.45*(s===1?1-aim:1)-(s===1?aim*.1:0);
  }
  gun.rotation.x=1.35+.21*aim;
  flash.visible=shot>.25 && shot<.37;
}

