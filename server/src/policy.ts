import {z} from "zod";
import {State,Row,Kind,rooms,types,blank,result} from "@caderneta/shared";
const id=z.string().uuid(), ids=z.array(id).max(500), name=z.string().trim().min(1).max(150), str=z.string().max(4000), date=z.string().date(), room=z.string().refine(v=>rooms.includes(v)),email=z.string().trim().email().max(254).toLowerCase();
const contact=z.object({name,email:z.union([email,z.literal("")]),phone:z.string().max(30).regex(/^[0-9 ()+.\-]*$/)});
const mark=z.number().finite().min(0).max(10).refine(v=>Math.abs(Math.round(v*100)-v*100)<1e-7);
const short=z.string().max(300), optionalDate=z.union([date,z.literal("")]);
const entry=z.object({subject:name,score:z.string().max(40),hours:z.string().max(20),absences:z.string().max(20)});
const certificate=z.object({completion:optionalDate,book:short,sheet:short,number:short});
const schemas={
 plans:z.object({id,classId:id,term:z.number().int().min(0).max(4),contents:str,goals:str,assessment:str}),
 years:z.object({id,studentId:id,year:z.number().int().min(1900).max(2027),stage:z.enum(["EF","EM","EI","Outro"]),grade:name,school:name,city:short,days:z.number().int().min(0).max(366).nullable(),hours:z.number().min(0).max(9000).nullable(),attendance:z.number().min(0).max(100).nullable(),outcome:name,entries:z.array(entry).max(100),notes:str,source:short}),
 files:z.object({id,studentId:id,birthplace:short,nation:short,parents:short,identity:short,ef:certificate,em:certificate,notes:str}),
 issuer:z.object({id,address:short,city:short,inep:short,cnpj:short,act:short,principal:short,secretary:short}),
 members:z.object({id,name,email,role:z.enum(["teacher","coord","family","student"]),classes:ids,students:ids,active:z.boolean(),canContact:z.boolean().optional()}),
 classes:z.object({id,room,subject:name,shift:z.enum(["A definir","Manhã","Tarde","Noite"]),mine:z.boolean()}),
 students:z.object({id,room,name,registration:name,birth:z.union([date,z.literal("")]),status:z.enum(["Ativo","Transferido","Inativo"]),notes:str,contacts:z.array(contact).max(10)}),
 lessons:z.object({id,classId:id,date,topic:str,notes:str,count:z.number().int().min(1).max(20),attendance:z.record(id,z.enum(["P","F","FJ","A"]))}),
 notes:z.object({id,classId:id,studentId:z.union([id,z.literal("")]),date,category:name,body:z.string().trim().min(1).max(4000),purpose:z.enum(["internal","team","coord","urgent","family"]).default("internal")}),
 events:z.object({id,classId:z.union([id,z.literal("")]),date,name,type:name,notes:str}),
 evaluations:z.object({id,classId:id,date,name,type:name,term:z.number().int().min(1).max(5),slot:z.enum(["AV1","AV2","AV3","REC","FINAL"])}),
 scores:z.object({id,classId:id,studentId:id,values:z.record(z.string().regex(/^(?:[1-4]-(?:AV[123]|REC)|5-FINAL)$/),mark),waived:z.array(z.number().int().min(1).max(4)).max(4)}),
 settings:z.object({id,minAttendance:z.number().min(0).max(100),justified:z.boolean()})
};
export class Denied extends Error{constructor(msg:string,public status=400){super(msg)}}
function check(ok:unknown,msg="Operação não autorizada.",status=403): asserts ok {if(!ok)throw new Denied(msg,status)}
export function identity(state:State,owner:boolean,email:string,name:string):Row{
 if(owner)return {id:"owner",role:"owner",name,email,active:true};
 const member=state.members.find(m=>m.email===email.trim().toLowerCase()&&m.active);
 check(member,"Esta conta ainda não está habilitada. Peça à administração que confira o e-mail e o perfil.");
 return member;
}
const manages=(u:Row)=>u.role==="owner"||u.role==="coord";
export function scope(d:State,u:Row){
 const all=manages(u),teacher=u.role==="teacher";
 if(!all&&!teacher){
  return {role:u.role,bulletins:d.students.filter(s=>u.students.includes(s.id)&&s.status==="Ativo").map(s=>({
   name:s.name,room:s.room,subjects:d.classes.filter(c=>c.room===s.room).map(c=>{
    const score=d.scores.find(x=>x.classId===c.id&&x.studentId===s.id);
    return {subject:c.subject,...result(score?.values,score?.waived)};
   })
  }))};
 }
 const out=blank();
 out.classes=d.classes.filter(c=>all||u.classes.includes(c.id));
 const courseIds=new Set(out.classes.map(c=>c.id)),groups=new Set(out.classes.map(c=>c.room));
 out.students=all?d.students:d.students.filter(s=>groups.has(s.room)).map(({id,name,registration,room,status})=>({id,name,registration,room,status}));
 for(const k of ["evaluations","lessons","notes","events","scores","plans"] as const)out[k]=d[k].filter(x=>courseIds.has(x.classId)||(k==="events"&&!x.classId));
 if(teacher){
  // Only explicitly shared observations cross subject boundaries, never the rest of the diary.
  const roomsById=new Map(d.classes.map(c=>[c.id,c]));
  for(const n of d.notes){
   if(n.purpose!=="team"||courseIds.has(n.classId))continue;
   const source=roomsById.get(n.classId);
   if(source&&groups.has(source.room))out.notes.push({...n,sharedRoom:source.room,sourceSubject:source.subject});
  }
 }
 out.members=u.role==="owner"?d.members:[];
 if(all){out.years=d.years;out.files=d.files;out.issuer=d.issuer}
 out.settings=d.settings;
 return {role:u.role,data:out};
}
export function validate(d:State,u:Row,kind:Kind,raw:Row,remove=false):Row{
 check(types.includes(kind)&&!!raw&&!!raw.id,"Registro inválido.",400);
 check(manages(u)||u.role==="teacher");
 const old=d[kind].find(x=>x.id===raw.id);
 const manager=manages(u);
 if(kind==="members"||kind==="settings")check(u.role==="owner");
 if(["classes","students","years","files","issuer"].includes(kind))check(manager);
 const parsed=schemas[kind].safeParse(raw);
 check(parsed.success,"Confira os campos obrigatórios, o formato e os valores.",400);
 const row:Row=parsed.data;
 if(!manager)check(!!row.classId&&u.classes.includes(row.classId)&&(!old||u.classes.includes(old.classId)));
 check((old?.version||"")===(raw.version||"")&&(!remove||old),"Outra pessoa alterou este registro. Atualize a página antes de editar.",409);
 const course=d.classes.find(c=>c.id===row.classId);
 if("classId" in row){
  check(course||(kind==="events"&&!row.classId&&manager));
  if(old)check(old.classId===row.classId,"Não é possível trocar o diário de um registro.",400);
  for(const sid of [...Object.keys(row.attendance||{}),...(row.studentId?[row.studentId]:[])])check(d.students.some(s=>s.id===sid&&s.room===course?.room),"Estudante fora da sala.",400);
 }
 if(kind==="notes"){
  const routed=row.purpose==="coord"||row.purpose==="urgent";
  const changed=!old||["purpose","studentId","category","body","date"].some(k=>row[k]!==old[k]);
  if(row.purpose==="family"&&!remove)check(row.studentId,"Escolha um aluno para comunicar os responsáveis.",400);
  row.author=old?.author??(old?"":u.name);
  row.updated=changed?new Date().toISOString():old?.updated;
  if(routed){
   row.stage=changed?"new":old?.stage||"new";
   if(!changed){row.handledBy=old?.handledBy;row.handledAt=old?.handledAt}
  }
  if(raw.transition!==undefined){
   check(manager && old && !remove && !changed && routed,"Apenas a gestão pode atualizar a situação desta ocorrência.",403);
   check(["read","following","resolved","new"].includes(raw.transition),"Situação inválida.",400);
   row.stage=raw.transition;
   row.handledBy=u.name;
   row.handledAt=new Date().toISOString();
  }
 }
 const unique=(test:(x:Row)=>boolean)=>check(!d[kind].some(x=>x.id!==row.id&&test(x)),"Já existe um registro equivalente.",409);
 const linked=(ok:boolean)=>check(!ok,"Existem vínculos ou registros associados. Remova os vínculos ou inative o cadastro para preservar o histórico.",409);
 if(kind==="plans"){
  check(u.role==="teacher"||(u.role==="owner"&&course?.mine===true),"Somente o professor deste diário pode preencher o planejamento.",403);
  check(!old||old.term===row.term);
  check(remove||[row.contents,row.goals,row.assessment].some(v=>v.trim()),"Preencha pelo menos um campo do planejamento.",400);
  // Preserve legacy entries on edits without requiring them on new plans.
  for(const key of ["title","methods","resources","schedule"])if(old?.[key]!=null)row[key]=old[key];
  if(old?.title)row.revised=true;
  unique(r=>r.classId===row.classId&&r.term===row.term);
  row.author=u.name;row.updated=new Date().toISOString()
 }
 if(kind==="years"||kind==="files"){
  check(d.students.some(s=>s.id===row.studentId)&&(!old||old.studentId===row.studentId));
  if(kind==="files")unique(x=>x.studentId===row.studentId);
  if(kind==="years"){
   unique(x=>x.studentId===row.studentId&&x.year===row.year&&x.stage===row.stage&&x.grade===row.grade&&x.school===row.school);
   check(new Set(row.entries.map((item:any)=>item.subject.toLowerCase())).size===row.entries.length,"Uma disciplina aparece duas vezes na mesma série.",400)
  }
 }
 if(kind==="issuer"){check(!remove);unique(()=>true)}
 if(kind==="members"){
  check(row.email!==u.email.trim().toLowerCase(),"A conta administradora já está habilitada.",400);
  unique(x=>x.email===row.email);
  if(row.role!=="teacher"){row.classes=[];delete row.canContact}
  if(!["student","family"].includes(row.role))row.students=[];
  else check(row.students.length>0&&(row.role!=="student"||row.students.length===1),"Selecione o estudante vinculado.",400);
  check(row.classes.every((k:string)=>d.classes.some(c=>c.id===k))&&row.students.every((k:string)=>d.students.some(s=>s.id===k)));
 }
 if(kind==="classes"){
  unique(c=>c.room===row.room&&c.subject.toLowerCase()===row.subject.toLowerCase());
  if(old&&(remove||old.room!==row.room||old.subject!==row.subject))linked(d.members.some(m=>m.classes.includes(row.id))||[...d.plans,...d.notes,...d.lessons,...d.events,...d.scores,...d.evaluations].some(x=>x.classId===row.id));
 }
 if(kind==="students"){
  if(old&&remove)linked([...d.years,...d.files].some(y=>y.studentId===old.id));
  unique(s=>s.registration.toLowerCase()===row.registration.toLowerCase());
  if(old&&(remove||old.room!==row.room))linked(d.members.some(m=>m.students.includes(row.id))||d.scores.some(x=>x.studentId===row.id)||d.notes.some(x=>x.studentId===row.id)||d.lessons.some(x=>row.id in x.attendance));
 }
 if(kind==="lessons")unique(x=>x.classId===row.classId&&x.date===row.date);
 if(kind==="settings"){check(!remove);unique(()=>true)}
 if(kind==="evaluations"){
  check((row.term===5)===(row.slot==="FINAL"),"Avaliação incompatível com o período.",400);
  unique(x=>x.classId===row.classId&&x.term===row.term&&x.slot===row.slot);
 }
 if(kind==="scores"){
  check(!remove&&(!old||old.studentId===row.studentId));
  unique(x=>x.classId===row.classId&&x.studentId===row.studentId);
  const r=result(row.values,row.waived);
  r.periods.forEach((p,i)=>check((p.needs||(!row.waived.includes(i+1)&&row.values[(i+1)+"-REC"]==null))&&!(p.rec!=null&&row.waived.includes(i+1)),"Revise a recuperação do "+(i+1)+"º bimestre antes de alterar a média.",400));
  check(r.needsFinal||row.values["5-FINAL"]==null,"Revise a recuperação final antes de alterar as médias.",400);
 }
 return row;
}


export function studentContacts(d:State,u:Row,id:string){
 const s=d.students.find(x=>x.id===id);
 check(u.active && s && (manages(u) || (u.role==="teacher" && u.canContact===true && s.status==="Ativo" &&
  d.classes.some(c=>c.room===s.room && u.classes.includes(c.id)))),
  "Acesso restrito. Consulte a coordenação para contatar os responsáveis deste aluno.",403);
 return (s.contacts||[]).map(({name,phone,email}:{name:string,phone:string,email:string})=>({name,phone,email}));
}
