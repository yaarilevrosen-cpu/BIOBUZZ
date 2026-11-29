// v82: רובוט דמיוני לבדיקות — ג׳ייסון במבנה של 02 (apollo9662-robot/1) ו-glb קטן שנבנה כאן. בלי שום נתון של רובוט אמיתי.
export function fakeRobot(over={}){
  const T={
    plate:{system:"שלדה והנעה",what:"פלטת שלדה",shape:{type:"box",size:[450,6,260]},color:"#b9bdc4",material:"אלומיניום"},
    dwheel:{system:"שלדה והנעה",what:"גלגל הנעה",shape:{type:"cylinder",diameter:128,length:30,axis_local:"z"},color:"#3a3d42",material:"קנוי",motion:{type:"rotation",range_deg:"רציף"}},
    roller:{system:"איסוף",what:"גלגל מכאנום קטן על ציר האיסוף",shape:{type:"cylinder",diameter:40,length:330,axis_local:"z"},color:"#3a3d42",material:"קנוי",motion:{type:"rotation",range_deg:"רציף"}},
    belt:{system:"טרנספר והזנה",what:"רצועה",shape:{type:"box",size:[180,4,30]},color:"#3a3d42",material:"גומי"},
    swheel:{system:"ירי",what:"גלגל",shape:{type:"cylinder",diameter:150,length:40,axis_local:"z"},color:"#3a3d42",material:"קנוי",motion:{type:"rotation",range_deg:"רציף"}},
    spul:{system:"ירי",what:"גלגלת 24 שיניים",shape:{type:"cylinder",diameter:170,length:20,axis_local:"z"},color:"#f2b705",material:"מודפס",motion:{type:"rotation",range_deg:"רציף"}},
    sramp:{system:"ירי",what:"רמפה – שני חצאים",shape:{type:"box",size:[50,60,160]},color:"#f2b705",material:"מודפס"},
    roof:{system:"מבנה הראש",what:"גג",shape:{type:"box",size:[200,3,200]},color:"#cfe8ff",material:"פוליקרבונט 3 ממ"},
    camfix:{system:"מצלמה",what:"עריסה מודפסת למצלמה",shape:{type:"box",size:[25,40,70]},color:"#f2b705",material:"מודפס"},
    cam:{system:"מצלמה",what:"מצלמה",shape:{type:"box",size:[100,24,30]},color:"#3a3d42",material:"קנוי"},
    flr:{system:"סוף משחק – רמפה",what:"רמפה קדמית",shape:{type:"box",size:[70,6,300]},color:"#cfe8ff",material:"פוליקרבונט",motion:{type:"rotation",range_deg:"לא נקבע"}},
    tpul:{system:"טרנספר והזנה",what:"גלגלת רחבה 40 שיניים HTD5 לרצועות",shape:{type:"cylinder",diameter:80,length:40,axis_local:"z"},color:"#f2b705",material:"מודפס",motion:{type:"rotation",range_deg:"רציף"}}
  };
  /* המצלמה: הציר הדק (y) מסובב 50° קדימה־מעלה סביב z — כלומר מבט 40° מעל האופק */
  const a=-50*Math.PI/180, qc=[Math.cos(a/2),0,0,Math.sin(a/2)];
  const parts=[
    {type:"plate",pos:[-25,30,0],quat_wxyz:[1,0,0,0]},
    {type:"dwheel",pos:[-105,64,-105],quat_wxyz:[1,0,0,0]},{type:"dwheel",pos:[-105,64,105],quat_wxyz:[1,0,0,0]},
    {type:"dwheel",pos:[50,64,-105],quat_wxyz:[1,0,0,0]},{type:"dwheel",pos:[50,64,105],quat_wxyz:[1,0,0,0]},
    {type:"roller",pos:[163,75,0],quat_wxyz:[1,0,0,0]},
    {type:"belt",pos:[-20,110,0],quat_wxyz:[1,0,0,0]},
    {type:"swheel",pos:[-80,190,0],quat_wxyz:[1,0,0,0]},{type:"spul",pos:[-80,190,40],quat_wxyz:[1,0,0,0]},
    {type:"sramp",pos:[-170,250,0],quat_wxyz:[1,0,0,0]},
    {type:"roof",pos:[-60,292,0],quat_wxyz:[1,0,0,0]},
    {type:"camfix",pos:[35,165,0],quat_wxyz:[1,0,0,0]},{type:"cam",pos:[40,180,30],quat_wxyz:qc},
    {type:"flr",pos:[365,10,0],quat_wxyz:[1,0,0,0]},
    {type:"tpul",pos:[-110,110,0],quat_wxyz:[1,0,0,0]}
  ];
  return Object.assign({format:"apollo9662-robot/1",version:3,date:"2026-01-01 00:00",source:{project:"בדיקה"},
    frame:{origin:"מרכז",x:"קדימה",y:"למעלה",z:"לצד",units:"mm"},
    summary:{bbox_min:[-250,0,-165],bbox_max:[400,295,165],size_mm:[650,295,330],mass_kg_est:8,center_of_mass_est:[0,100,0],parts:parts.length},
    notes:[],part_types:T,parts,
    drive:{type:"mecanum",wheels:"מקנום",wheel_d_mm:128,motor_rpm:223,ratio:"1:1"},
    sim:{exit_mm:[-200,230,0],exit_deg:52,capacity:3,balls:"pollen",intake_side:"front",shooter_ratio:"1:1"}},over);
}
/* glb קטן: קובייה אחת (8 קודקודים, 12 משולשים), וצומת לכל חלק בשם type#i — כמו שהיצוא של 02 קורא להם */
export function fakeGlb(d){
  const pos=new Float32Array([-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1].map(v=>v*10));
  const idx=new Uint16Array([0,1,2,0,2,3, 4,6,5,4,7,6, 0,4,5,0,5,1, 3,2,6,3,6,7, 0,3,7,0,7,4, 1,5,6,1,6,2]);
  const bin=Buffer.concat([Buffer.from(pos.buffer),Buffer.from(idx.buffer)]);
  const cnt={}, nodes=d.parts.map(p=>{ const i=cnt[p.type]=(cnt[p.type]||0)+1;
    return {name:p.type+"#"+(i-1),mesh:0,translation:p.pos,rotation:[p.quat_wxyz[1],p.quat_wxyz[2],p.quat_wxyz[3],p.quat_wxyz[0]]}; });
  const gltf={asset:{version:"2.0"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1,material:0}]}],
    materials:[{pbrMetallicRoughness:{baseColorFactor:[0.73,0.74,0.77,1]}}],
    buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteOffset:0,byteLength:pos.byteLength},{buffer:0,byteOffset:pos.byteLength,byteLength:idx.byteLength}],
    accessors:[{bufferView:0,componentType:5126,count:8,type:"VEC3",min:[-10,-10,-10],max:[10,10,10]},{bufferView:1,componentType:5123,count:36,type:"SCALAR"}]};
  let js=Buffer.from(JSON.stringify(gltf)); while(js.length%4) js=Buffer.concat([js,Buffer.from(" ")]);
  let bn=bin; while(bn.length%4) bn=Buffer.concat([bn,Buffer.alloc(1)]);
  const h=Buffer.alloc(12); h.writeUInt32LE(0x46546c67,0); h.writeUInt32LE(2,4); h.writeUInt32LE(12+8+js.length+8+bn.length,8);
  const c1=Buffer.alloc(8); c1.writeUInt32LE(js.length,0); c1.writeUInt32LE(0x4E4F534A,4);
  const c2=Buffer.alloc(8); c2.writeUInt32LE(bn.length,0); c2.writeUInt32LE(0x004E4942,4);
  return Buffer.concat([h,c1,js,c2,bn]);
}
