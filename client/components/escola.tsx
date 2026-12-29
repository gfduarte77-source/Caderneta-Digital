"use client";
import {Planning,Records} from "./schoolwork";
import {Purpose,History as NoteHistory,Alerts,Compose} from "./observations";
import StudentDialog,{StudentName} from "./student-dialog";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {LayoutDashboard,BookOpen,Users,CalendarDays,ClipboardCheck,GraduationCap,TrendingUp,NotebookPen,FileBarChart,Settings,Plus,ChevronLeft,ChevronRight,Search,Menu,X,Check,AlertTriangle,Cloud,CloudOff,School,Calendar,ArrowUpRight,MoreHorizontal,Trash2,Pencil,Download,Printer,Clock,LogOut,Upload,History,CheckCircle2,Info,PanelLeftClose} from "lucide-react";
import {LockKeyhole,RefreshCw,UserRoundCog,Phone,Mail,MessageCircle,Copy,KeyRound,ContactRound,Library,ShieldCheck} from "lucide-react";
import {blank,school,rooms,roles,terms,slots,result,frequency,format as fnum,shortDate as fmtDate,State,Kind,Row} from "@caderneta/shared";
import {createInvite,signOut} from "@/lib/session";
import Caderneta from "./caderneta";
type Status="P"|"F"|"FJ"|"A";
const uid=()=>crypto.randomUUID();
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Fortaleza"}).format(new Date());
const date2027=()=>today().startsWith("2027")?today():"2027-01-01";
const mean=(a:(number|null)[])=>{const b=a.filter((x):x is number=>x!=null);return b.length?b.reduce((n,v)=>n+v,0)/b.length:null};
const percent=(n:number|null)=>n==null?"—":fnum(n)+"%";
const clean=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const chat=(phone:string)=>{const n=phone.replace(/\D/g,"");return "https://wa.me/"+(n.length<=11?"55":"")+n};
const toggle=(a:any[],v:any)=>a.includes(v)?a.filter(x=>x!==v):[...a,v];
const menu=[["Dashboard",LayoutDashboard],["Salas e diários",BookOpen],["Alunos",Users],["Responsáveis",ContactRound],["Calendário Escolar",CalendarDays],["Frequência / Chamada",ClipboardCheck],["Notas e Avaliações",GraduationCap],["Recuperação",TrendingUp],["Observações",NotebookPen],["Relatórios",FileBarChart],["Acessos",UserRoundCog],["Configurações",Settings]] as const;
const holidays:Record<string,string>={"01-01":"Confraternização Universal","04-21":"Tiradentes","05-01":"Dia do Trabalho","09-07":"Independência do Brasil","10-12":"Nossa Senhora Aparecida","11-02":"Finados","11-15":"Proclamação da República","11-20":"Consciência Negra","12-25":"Natal"};
function download(name:string,content:string,mime:string){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const csvSafe=(v:any)=>{const s=String(v??"");return '"'+(/^[=+\-@]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"'};
function exportExcel(headers:string[],rows:any[][]){
 const esc=(v:any)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"");
 const col=(n:number)=>{let out="";for(n++;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out};
 const sheet='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+[headers,...rows].map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>typeof v==="number"&&Number.isFinite(v)?'<c r="'+col(j)+(i+1)+'"><v>'+v+'</v></c>':'<c r="'+col(j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>').join("")+'</row>').join("")+'</sheetData></worksheet>';
 const files:Record<string,string>={
 "[Content_Types].xml":'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 "_rels/.rels":'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":'<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Relatório" sheetId="1" r:id="rId1"/></sheets></workbook>',
 "xl/_rels/workbook.xml.rels":'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 "xl/worksheets/sheet1.xml":sheet};
 const enc=new TextEncoder(),parts:BlobPart[]=[],central:Uint8Array<ArrayBuffer>[]= [];let offset=0,centralSize=0;
 const crc=(bytes:Uint8Array)=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=c&1?(c>>>1)^0xedb88320:c>>>1}return(c^0xffffffff)>>>0};
 for(const [name,content] of Object.entries(files)){const n=enc.encode(name),d=enc.encode(content),sum=crc(d);const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,sum,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);h.set(n,30);parts.push(h,d);const c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,sum,true);cv.setUint32(20,d.length,true);cv.setUint32(24,d.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);central.push(c);centralSize+=c.length;offset+=h.length+d.length;}
 const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 const url=URL.createObjectURL(new Blob([...parts,...central,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));const a=document.createElement("a");a.href=url;a.download="relatorio-caderneta.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Empty({icon:Icon=BookOpen,heading,body,action,label}:{icon?:any,heading:string,body:string,action?:()=>void,label?:string}){return <div className="empty"><div className="empty-icon"><Icon size={26}/></div><h3>{heading}</h3><p>{body}</p>{action&&<button className="btn primary" onClick={action}><Plus size={17}/>{label||"Adicionar"}</button>}</div>}
function Field({label,children,wide=false}:{label:string,children:React.ReactNode,wide?:boolean}){return <label className={"field "+(wide?"wide":"")}><span>{label}</span>{children}</label>}
function Tag({children,tone="gray"}:{children:React.ReactNode,tone?:string}){return <span className={"tag "+tone}>{children}</span>}
function Panel({title,children,action,subtitle}:{title:string,children:React.ReactNode,action?:React.ReactNode,subtitle?:string}){return <section className="panel"><div className="panel-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>}
function Table({headers,children}:{headers:React.ReactNode[],children:React.ReactNode}){return <div className="table-wrap"><table><thead><tr>{headers.map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}
type SubjectGrades = ReturnType<typeof result> & {subject:string};
type StudentBulletin = {name:string;room:string;subjects:SubjectGrades[]};

const gradeHeaders = ["Bimestre", ...slots, "Média", "Rec.", "Média final"];
const bulletinHeaders = ["Aluno", "Sala", "Disciplina", ...gradeHeaders, "Média anual", "Rec. final", "Situação"];

function periodRows(grades:SubjectGrades){
 return grades.periods.map((period,index)=>[
  (index+1)+"º", ...period.av.map(fnum), fnum(period.avg), fnum(period.rec), fnum(period.final)
 ]);
}

function exportBulletinRows(student:StudentBulletin){
 return student.subjects.flatMap(course=>periodRows(course).map(row=>[
  student.name, student.room, course.subject, ...row, fnum(course.annual), fnum(course.exam), course.status
 ]));
}

function GradeDetails({student}:{student:StudentBulletin}){
 return <section className="grade-sheet">
  <h2>{student.name} <span>· {student.room}</span></h2>
  {student.subjects.map((course,j)=><article className="grade-subject" key={j}>
   <h3>{course.subject}</h3>
   <table aria-label={course.subject+" · "+student.name}>
    <thead><tr>{gradeHeaders.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{periodRows(course).map(([term,...scores])=><tr key={term}>
     <th scope="row">{term}</th>
     {scores.map((score,index)=><td key={index}>{score}</td>)}
    </tr>)}</tbody>
   </table>
   <div className="grade-summary">
    <span>Média anual <strong>{fnum(course.annual)}</strong></span>
    <span>Recuperação final <strong>{fnum(course.exam)}</strong></span>
    <span>{course.status}</span>
   </div>
  </article>)}
  <p className="grade-legend">O traço (—) indica uma nota ainda não lançada ou que não se aplica.</p>
 </section>
}

function Bulletin({list,leave,errors}:{list:StudentBulletin[],leave:()=>void,errors:React.ReactNode}){
 return <div className="bulletin">{errors}
  <div className="panel-head">
   <div className="opcao-heading">
    <img className="opcao-mark" src="/opcao-marca.jpg" alt="Colégio e Curso Opção" width="94" height="66"/>
    <div><p>{school} · 2027</p><h1>Boletim de notas</h1></div>
   </div>
   <button type="button" onClick={leave} className="btn secondary">Sair</button>
  </div>
  {!list.length&&<p>Não há matrícula ativa vinculada a esta conta.</p>}
  {list.map((student,i)=><div className="panel" key={i}>
   <GradeDetails student={student}/>
  </div>)}
 </div>
}
const courseLabel=(c:Row)=>c.room+" · "+c.subject;
const statusLabel=(v:Status)=>({P:"Presente",F:"Falta",FJ:"Justificada",A:"Atraso"})[v];
function Mark({value,onSave,label,disabled}:{value?:number,onSave:(n?:number)=>void,label:string,disabled?:boolean}){
 const [val,set]=useState(value==null?"":String(value).replace(".",",")),[invalid,mark]=useState(false);
 useEffect(()=>{set(value==null?"":String(value).replace(".",","));mark(false)},[value]);
 if(disabled)return <>—</>;
 return <input aria-label={label} className="grade-input" type="text" inputMode="decimal" placeholder="—" value={val} aria-invalid={invalid} onChange={e=>{e.target.setCustomValidity("");mark(false);set(e.target.value)}} onBlur={e=>{
 const v=val.trim().replace(",",".");const n=v===""?undefined:Number(v);
 if(v&&(!/^\d{1,2}(\.\d{1,2})?$/.test(v)||Number(v)>10)){mark(true);e.target.setCustomValidity("Use uma nota de 0 a 10, com até duas casas decimais.");e.target.reportValidity();set(value==null?"":String(value).replace(".",","));return}
 mark(false);e.target.setCustomValidity("");if(n!==value)onSave(n)
 }} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape"){set(value==null?"":String(value));mark(false);e.currentTarget.setCustomValidity("")}}}/>;
}
type Draft={type:Kind,value:Row};
export default function Escola({name,onExpire}:{name:string,onExpire:()=>void}){
 const [invites,setInvites]=useState<Record<string,string>>({}),[inviting,setInviting]=useState("");
 const [compose,writeTo]=useState<Row|null>(null),[stale,setStale]=useState(false);
 const [recordId,openRecord]=useState(""),[inbox,setInbox]=useState(false);
 const [studentId,showStudent]=useState("");
 const [restore,refreshFields]=useState(0);const [data,setData]=useState<State>(blank),[role,setRole]=useState(""),[bulletins,setBulletins]=useState<any[]|null>(null),[error,setErr]=useState(""),[notice,tell]=useState(""),[busy,setBusy]=useState(0),[legacy,oldView]=useState(false);
 const [mobile,setMobile]=useState(false),[page,setPage]=useState("Dashboard"),[selected,setSelected]=useState(""),[room,setRoom]=useState(rooms[0]),[query,setQuery]=useState(""),[term,setTerm]=useState(1),[date,setDate]=useState(date2027),[month,setMonth]=useState(date2027().slice(0,7)),[modal,setModal]=useState<Draft|null>(null),[logs,setLogs]=useState<any[]>([]);
 const [report,reportSet]=useState("Boletim de notas"),[filter,setFilter]=useState(""),[subject,setSubject]=useState(""),[pupil,setPupil]=useState(""),[start,setStart]=useState(""),[end,setEnd]=useState(""),[mine,myOnly]=useState(false);
 const ref=useRef(data),queue=useRef(Promise.resolve()),dirty=useRef(0),loadId=useRef(0),[waiting,wait]=useState(false);
 async function load(){
 if(dirty.current)return;
 const seq=++loadId.current;
 try{const r=await fetch("/api/escola",{cache:"no-store"});const j:any=await r.json();if(seq!==loadId.current||dirty.current)return;
 if(r.status===401)return onExpire();
 if(!r.ok){if(r.status===403){setRole("");setBulletins(null);setModal(null);ref.current=blank();setData(ref.current)}throw Error(j.error)}
 setRole(j.role);setStale(false);setErr("");setBulletins(j.bulletins||null);
 if(j.data){ref.current=j.data;setData(j.data);refreshFields(n=>n+1)}
 }catch(e:any){setErr(e.message||"Falha de conexão.")}}
 useEffect(()=>{load();const leave=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=""}};window.addEventListener("beforeunload",leave);return()=>window.removeEventListener("beforeunload",leave)},[]);
 useEffect(()=>{if(notice){const t=setTimeout(()=>tell(""),3500);return()=>clearTimeout(t)}},[notice]);
 const admin=role==="owner",manager=admin||role==="coord";
 async function syncNotes(){
  if(dirty.current||document.hidden)return;
  const seq=loadId.current;
  try{
   const r=await fetch("/api/escola?observations=1",{cache:"no-store"});
   if(r.status===401||r.status===403){await load();return}
   if(!r.ok)throw Error();
   const j:any=await r.json();
   if(seq!==loadId.current||dirty.current)return;
   const changed=(rows:Row[],pairs:[string,string][])=>{
    const previous=new Map(rows.map(x=>[x.id,x.version]));
    return rows.length!==pairs.length||pairs.some(([id,version])=>previous.get(id)!==version)
   };
   if(j.role!==role||!Array.isArray(j.notes)||changed(ref.current.students,j.students)||changed(ref.current.classes,j.classes)){await load();return}
   setStale(false);
   if(JSON.stringify(j.notes)!==JSON.stringify(ref.current.notes)){
    ref.current={...ref.current,notes:j.notes};setData(ref.current)
   }
  }catch{setStale(true)}
 }
 useEffect(()=>{
  if(!manager&&role!=="teacher")return;
  const tick=()=>{if(!document.hidden)syncNotes()};
  const timer=setInterval(tick,45000);
  window.addEventListener("focus",tick);
  document.addEventListener("visibilitychange",tick);
  return ()=>{clearInterval(timer);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",tick)}
 },[role]);
 const available=manager?rooms:rooms.filter(x=>data.classes.some(c=>c.room===x));
 const groups=data.classes.slice().sort((a,b)=>rooms.indexOf(a.room)-rooms.indexOf(b.room)||a.subject.localeCompare(b.subject));
 const activeClass=groups.find(c=>c.id===selected)||groups[0];
 useEffect(()=>{if(activeClass&&activeClass.id!==selected)setSelected(activeClass.id);if(!available.includes(room)&&available.length)setRoom(available[0])},[data.classes,selected,room]);
 const schoolSettings=data.settings[0]||{id:"",minAttendance:75,justified:false};
 const students=data.students.slice().sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 const chosenStudent=students.find(s=>s.id===studentId);
 const studentButton=(s:Row,avatar=false)=><StudentName student={s} avatar={avatar} open={()=>showStudent(s.id)}/>;
 const classStudents=students.filter(s=>s.room===activeClass?.room),currentStudents=classStudents.filter(s=>s.status==="Ativo");
 const roster=students.filter(s=>s.room===room&&clean(s.name+" "+s.registration+" "+(s.contacts||[]).map((p:any)=>[p.name,p.phone,p.email].join(" ")).join(" ")).includes(clean(query)));
 const clsLessons=data.lessons.filter(l=>l.classId===selected).sort((a,b)=>b.date.localeCompare(a.date));
 const clsEvals=data.evaluations.filter(e=>e.classId===selected).sort((a,b)=>a.date.localeCompare(b.date));
 const studentName=(id:string)=>students.find(s=>s.id===id)?.name||"Turma";
 const className=(id:string)=>{const c=groups.find(c=>c.id===id);return c?courseLabel(c):"Escola"};
 const nav=(p:string)=>{setPage(p);setQuery("");setMobile(false);window.scrollTo(0,0)};
 const scoreboard=useMemo(()=>new Map(data.scores.map(x=>[x.classId+x.studentId,x])),[data.scores]);
 const record=(s:Row,c=selected)=>scoreboard.get(c+s.id);
 const grade=(s:Row,c=selected)=>{const v=record(s,c);return result(v?.values,v?.waived)};
 const freq=(s:Row,ls:Row[],settings:any=schoolSettings)=>frequency(s.id,ls,schoolSettings.justified);
 function send(kind:Kind,build:(d:State)=>Row,remove=false){
 ++loadId.current;dirty.current++;setBusy(dirty.current);
 let ok=false;
 const next=queue.current.then(async()=>{
 try{
 const row=build(ref.current);
 const response=await fetch("/api/escola",{method:"PUT",headers:{"Content-Type":"application/json","x-caderneta":"1"},body:JSON.stringify({kind,row,remove})});
 const j:any=await response.json();if(!response.ok)throw Error(j.error||"Não foi possível salvar.");
 const d=ref.current,arr=d[kind],updated=remove?arr.filter(r=>r.id!==row.id):arr.some(r=>r.id===row.id)?arr.map(r=>r.id===row.id?j.row:r):[...arr,j.row];
 ref.current={...d,[kind]:updated};setData(ref.current);ok=true;
 }catch(e:any){if(kind==="scores")refreshFields(n=>n+1);setErr("Alteração não salva. "+e.message)}
 finally{dirty.current--;setBusy(dirty.current)}
 });
 queue.current=next;return next.then(()=>ok)
 }
 function saveMark(studentId:string,k:string,value?:number|boolean){
 const classId=selected;
 send("scores",d=>{
 const prior=d.scores.find(x=>x.studentId===studentId&&x.classId===classId)||{id:uid(),studentId,classId,values:{},waived:[]};
 const values={...prior.values};let waived=prior.waived;
 if(typeof value==="boolean")waived=value?[...new Set([...waived,Number(k)])]:waived.filter((t:number)=>t!==Number(k));
 else if(value==null)delete values[k];else values[k]=value;
 return {...prior,values,waived};
 });
 }
 const edit=(type:Kind,value:Row)=>setModal({type,value:{...value}});
 const remove=(type:Kind,id:string)=>{const v=data[type].find(x=>x.id===id);if(v&&confirm(type==="evaluations"?"Remover o agendamento? As notas serão preservadas.":"Excluir este registro? Essa ação não pode ser desfeita."))send(type,()=>v,true)};
 const actionButtons=(change:()=>void,del:()=>void)=><div className="row-actions"><button type="button" className="icon-btn" title="Editar" aria-label="Editar" onClick={change}><Pencil size={16}/></button><button type="button" className="icon-btn danger" title="Excluir" aria-label="Excluir" onClick={del}><Trash2 size={16}/></button></div>;
 const actions=(k:Kind,v:Row)=>actionButtons(()=>edit(k,v),()=>remove(k,v.id));
 const newClass=(r=room)=>edit("classes",{id:uid(),room:r,rooms:[r],subject:"",shift:"A definir",mine:admin});
 const newStudent=()=>newStudentFor(room);const newStudentFor=(r:string)=>edit("students",{id:uid(),room:r,name:"",registration:"",birth:"",status:"Ativo",contacts:[],notes:""});
 const newMember=(role="teacher",email="",name="",sid="")=>edit("members",{id:uid(),name,email,role,classes:[],students:sid?[sid]:[],active:true});
 const openLesson=(d=date)=>{if(!activeClass)return tell("Selecione um diário primeiro.");setDate(d);edit("lessons",clsLessons.find(x=>x.date===d)||{id:uid(),classId:selected,date:d,topic:"",notes:"",count:1,attendance:{}})};
 const newNote=()=>edit("notes",{id:uid(),classId:selected,studentId:"",date,category:"Acompanhamento",body:"",purpose:"internal"});
 const newEvent=(d=date)=>edit("events",{id:uid(),classId:selected,date:d,name:"",type:"Atividade",notes:""});
 const newEval=(slot="AV1")=>edit("evaluations",{id:uid(),classId:selected,name:slot==="REC"?"Recuperação bimestral":slot==="FINAL"?"Recuperação final":slot,date,type:"Prova",slot,term:slot==="FINAL"?5:term});
 const modalValue=modal?.value as any,patch=(k:string,v:any)=>setModal(m=>m?{...m,value:{...m.value,[k]:v}}:null);
 async function submitModal(e:React.FormEvent){e.preventDefault();if(!modal||waiting)return;wait(true);const {type,value}=modal;
 if(type==="classes"&&!value.version&&value.rooms){
 const chosen=value.rooms as string[];
 if(!chosen.length){setErr("Selecione pelo menos uma sala.");wait(false);return}
 const all=chosen.map((r,i)=>({id:i?uid():value.id,room:r,subject:value.subject,shift:value.shift,mine:value.mine}));
 const existing=all.filter(a=>groups.some(c=>a.room===c.room&&a.subject.trim().toLowerCase()===c.subject.toLowerCase()));
 if(existing.length){setErr("Diário já cadastrado em "+existing.map(x=>x.room).join(", ")+". Desmarque as salas repetidas.");wait(false);return}
 for(const [i,c] of all.entries()){
 if(!await send("classes",()=>c)){setModal({type,value:{...value,id:uid(),rooms:chosen.slice(i)}});wait(false);return}
 }
 setRoom(chosen[0]);setSelected(value.id);setModal(null);tell(chosen.length===1?"Diário cadastrado.":chosen.length+" diários cadastrados.");wait(false);return
 }
 if(type==="notes"&&value.purpose==="family"&&!value.studentId){setErr("Selecione um aluno para preparar a mensagem.");wait(false);return}
 if(await send(type,()=>value)){
 if(type==="notes"){
  setErr("");setQuery("");
  if(value.purpose==="family")writeTo(value);
 }
 if(type==="members")setInvites(v=>({...v,[value.id]:""}));
 if(type==="classes"){setSelected(value.id);setRoom(value.room)}
 if(type==="students")setRoom(value.room);
 setModal(null);tell(type==="notes"&&["coord","urgent"].includes(value.purpose)?"Observação salva e encaminhada à coordenação.":type==="members"?"Permissões salvas. Em um novo acesso, gere o link para a pessoa criar a senha.":"Registro salvo.");
 }wait(false)}
 const classSelect=()=> <select aria-label="Diário" value={selected} onChange={e=>{setSelected(e.target.value);setQuery("")}}>{!groups.length&&<option value="">Sem diários</option>}{groups.map(c=><option key={c.id} value={c.id}>{courseLabel(c)}</option>)}</select>;
 const roomSelect=<select aria-label="Sala" value={room} onChange={e=>{setRoom(e.target.value);setQuery("")}}>{available.map(r=><option key={r}>{r}</option>)}</select>;
 const search=(label:string)=><div className="search"><Search size={17}/><input placeholder={label} value={query} onChange={e=>setQuery(e.target.value)}/></div>;
 const tabs=(annual=false)=><div className="term-tabs">{[...terms,...(annual?[5]:[])].map(n=><button key={n} className={term===n?"on":""} onClick={()=>setTerm(n)}>{n===5?"Anual":n+"º bim."}</button>)}</div>;
 const classNeeded=(child:React.ReactNode)=>activeClass?child:<Panel title="Diários"><Empty heading="Nenhum diário disponível" body={manager?"Vincule uma disciplina a uma das salas.":"Peça à administração para cadastrar seus vínculos."} action={manager?()=>newClass():undefined} label="Novo diário"/></Panel>;
 const displayMonth=new Date(month+"-01T12:00:00");
 function changeMonth(n:number){const d=new Date(displayMonth.getFullYear(),displayMonth.getMonth()+n,1);setMonth(d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"))}
 const dateEvents=(d:string)=>data.events.filter(e=>e.date===d&&(!e.classId||e.classId===selected));
 const dateAssess=(d:string)=>clsEvals.filter(e=>e.date===d);
 const atRisk=useMemo(()=>students.flatMap(s=>groups.filter(c=>c.room===s.room&&s.status==="Ativo").map(c=>({s,c,f:freq(s,data.lessons.filter(l=>l.classId===c.id)).percent,g:grade(s,c.id)}))),[data]);
 const alerts=atRisk.filter(x=>x.f!=null&&x.f<schoolSettings.minAttendance+5);
 const upcoming=[...data.evaluations,...data.events].filter(x=>x.date>=today()).sort((a,b)=>a.date.localeCompare(b.date));
 const errors=error&&<div className="alert error" role="alert"><AlertTriangle size={19}/><div>{error}</div><button type="button" className="btn" onClick={()=>{setErr("");load()}}>Atualizar</button></div>;
 const leave=async()=>{try{await queue.current;await signOut()}catch(e){setErr((e as Error).message)}};
 const logout=<button type="button" className="btn secondary" disabled={!!busy} onClick={leave}><LogOut size={16}/>Sair</button>;
 if(!role)return <main className="login"><img className="opcao-welcome" src="/opcao.webp" alt="Colégio e Curso Opção" width="132" height="132"/><h2>Caderneta Escolar Digital</h2>{errors||<p>Abrindo caderneta…</p>}{error&&logout}</main>;
 if(bulletins)return <Bulletin list={bulletins} leave={leave} errors={errors}/>;
 if(legacy&&admin)return <><div className="legacy"><button className="btn primary" onClick={()=>oldView(false)}>Voltar ao colégio</button></div><Caderneta name={name}/></>;
 const reportList=["Boletim de notas","Frequência mensal","Faltas individuais","Recuperação","Desempenho da turma","Histórico de observações","Risco acadêmico"];
 const within=(x:Row)=>(!start||x.date>=start)&&(!end||x.date<=end);
 const reportGroups=groups.filter(c=>(!filter||c.room===filter)&&(!subject||c.subject===subject));
 const lines:any[][]=[];let heads:string[]=[];
 const detailByStudent=new Map<string,StudentBulletin>();
 if(page==="Relatórios"){
 const index=reportList.indexOf(report);
 heads=[bulletinHeaders,["Aluno","Sala","Disciplina","Aulas","P","F","FJ","A","Frequência","Faltas (%)"],["Aluno","Sala","Disciplina","Data","Tipo","Aulas"],["Aluno","Sala","Disciplina","Período","Antes","Rec.","Após"],["Sala","Disciplina","Alunos","Aulas","Frequência","Média anual"],["Aluno","Sala","Disciplina","Data","Categoria","Observação"],["Aluno","Sala","Disciplina","Frequência","Bimestre","Anual"]][index];
 for(const c of reportGroups){
 const roster=students.filter(s=>s.room===c.room&&(!pupil||s.id===pupil)),ls=data.lessons.filter(l=>l.classId===c.id&&within(l));
 if(index===4&&roster.length)lines.push([c.room,c.subject,roster.length,ls.reduce((n,l)=>n+l.count,0),percent(mean(roster.map(s=>freq(s,ls).percent))),fnum(mean(roster.map(s=>grade(s,c.id).annual)))]);
 if(index===5)data.notes.filter(n=>n.classId===c.id&&(!pupil||n.studentId===pupil)&&within(n)).forEach(n=>lines.push([studentName(n.studentId),c.room,c.subject,fmtDate(n.date),n.category,n.body]));
 for(const s of roster){
 const g=grade(s,c.id),f=freq(s,ls),base=[s.name,c.room,c.subject];
 if(index===0){
  let detail=detailByStudent.get(s.id);
  if(!detail){
   detail={name:s.name,room:s.room,subjects:[]};
   detailByStudent.set(s.id,detail);
  }
  detail.subjects.push({subject:c.subject,...g});
 }
 if(index===1)lines.push([...base,f.total,f.P,f.F,f.FJ,f.A,percent(f.percent),percent(f.percent===null?null:100-f.percent)]);
 if(index===2)ls.filter(l=>["F","FJ"].includes(l.attendance[s.id])).forEach(l=>lines.push([...base,fmtDate(l.date),l.attendance[s.id],l.count]));
 if(index===3){g.periods.forEach((p,i)=>{if(p.needs)lines.push([...base,(i+1)+"º bim.",fnum(p.avg),fnum(p.rec),fnum(p.final)])});if(g.needsFinal)lines.push([...base,"Anual",fnum(g.annual),fnum(g.exam),"Pendente"])}
 const low=g.periods.map((p,i)=>p.pending||(p.final!=null&&p.final<6)?(i+1)+"º":"").filter(Boolean);
 if(index===6&&s.status==="Ativo"&&(low.length||g.needsFinal||(f.percent!=null&&f.percent<schoolSettings.minAttendance+5)))lines.push([...base,percent(f.percent),low.join(", ")||"—",fnum(g.annual)]);
 }
 }}
 for(const detail of detailByStudent.values())lines.push(...exportBulletinRows(detail));
 const primary=(label:string,action:()=>void)=><button className="btn primary" onClick={action}><Plus size={17}/>{label}</button>;
 const openGroup=(c:Row,p:string)=>{setSelected(c.id);setRoom(c.room);nav(p)};
 const contactLinks=(p:any)=><div className="row-actions">{p.email&&<a href={"mailto:"+p.email} title="E-mail" className="icon-btn"><Mail size={18}/></a>}{p.phone&&<><a href={"tel:"+p.phone.replace(/[^+0-9]/g,"")} title="Ligar" className="icon-btn"><Phone size={17}/></a><a href={chat(p.phone)} target="_blank" rel="noreferrer" title="Abrir WhatsApp" className="icon-btn"><MessageCircle size={18}/></a></>}</div>;
 async function invite(m:Row){
  setInviting(m.id);setErr("");
  try{
   const {token}=await createInvite(m.id),origin=window.location.origin;
   const text="Use este link para criar sua senha da Caderneta Escolar Digital do Colégio e Curso Opção: "+origin+"/ativar#"+token+"\n\nO link vale por 7 dias e só funciona uma vez. Depois, entre em "+origin+" com o e-mail "+m.email+".";
   setInvites(v=>({...v,[m.id]:text}));tell("Link gerado. Escolha como enviar.")
  }catch(e){setErr((e as Error).message)}finally{setInviting("")}
 }
 const dayView=page==="Calendário Escolar",gradeView=page==="Notas e Avaliações",recovery=page==="Recuperação",annual=term===5;
 const countMine=groups.filter(c=>c.mine).length;
 const courseList=groups.filter(c=>(!admin||!mine||c.mine)&&clean(courseLabel(c)).includes(clean(query)));
 const selectedTerm=annual?1:term;
 const contactsFor:(id:string)=>Promise<{name:string,email:string,phone:string}[]>=async id=>{
  const response=await fetch("/api/escola?contact="+encodeURIComponent(id),{cache:"no-store"});
  const payload:any=await response.json().catch(()=>null);
  if(!response.ok||!Array.isArray(payload?.contacts))throw new Error(payload?.error||"Não foi possível consultar os contatos.");
  return payload.contacts;
 };
 const academic={data,role,busy:!!busy,error,save:async(kind:Kind,row:Row,del=false)=>{
  setErr("");
  const ok=await send(kind,()=>row,del);
  if(ok)tell(del?"Registro excluído.":"Salvo com sucesso.");
  return ok
 }};
 const selectedRecord=manager?students.find(s=>s.id===recordId):null;
 const obs={notes:data.notes,groups,student:studentName,manager,busy:!!busy,transition:async(n:Row,transition:string)=>{
   const ok=await send("notes",()=>({...n,transition}));
   if(ok)setErr("");
   return ok
 }};
 const bell=manager?<Alerts ctx={obs} refresh={syncNotes} stale={stale}/>:null;
 return <div className="app institute">
 {mobile&&<div className="overlay" onClick={()=>setMobile(false)}/>}
 <aside className={"sidebar "+(mobile?"open":"")}>
 <div className="brand"><img className="opcao-mark" src="/opcao-marca.jpg" alt="Colégio e Curso Opção" width="94" height="66"/><div><strong>Caderneta</strong><span>Escolar Digital</span></div></div>
 <div className="opcao-school"><strong>{school}</strong><span>Ano letivo 2027</span></div>
 <nav>{menu.map(([title,Icon],i)=>!admin&&i===10||!manager&&i===3?null:<React.Fragment key={title}>{[0,4,9].includes(i)&&<div className={"nav-label "+(i?"second":"")}>{i===0?"ESCOLA":i===4?"DIÁRIO DE CLASSE":"GESTÃO"}</div>}<button className={"nav-item "+(page===title?"active":"")} onClick={()=>nav(title)}><Icon size={18}/>{title}</button></React.Fragment>)}</nav>
 <div className="sidebar-bottom"><button className="profile" onClick={()=>nav("Configurações")}><div className="profile-avatar">{name[0].toUpperCase()}</div><div><strong>{name}</strong><small>{roles[role]}</small></div><Settings size={17}/></button></div></aside>
 <main className="main"><header className="topbar"><div className="crumb"><button aria-label="Menu" className="icon-btn mobile-menu" onClick={()=>setMobile(true)}><Menu/></button><img className="opcao-mobile" src="/opcao-marca.jpg" width="52" height="37" alt="Colégio e Curso Opção"/><span>Colégio e Curso Opção</span><ChevronRight size={15}/><strong>{page}</strong></div><div className="top-right">{bell}<span className="save-status"><Cloud size={17}/><span>{busy?"Salvando…":error?"Verificar dados":"Conectado"}</span></span><button className="icon-btn" disabled={!!busy} onClick={()=>load()} title="Atualizar dados da escola" aria-label="Atualizar dados"><RefreshCw size={17}/></button><span className="year-chip"><LockKeyhole size={15}/>2027</span></div></header>
 <div className="content"><div className="page-heading"><div><h1>{page==="Dashboard"?"Visão geral":page}</h1><p>{page==="Dashboard"?"Olá, "+name.split(" ")[0]+". Acompanhe o ano letivo de 2027.":page==="Salas e diários"?"Cada diário reúne uma sala e uma disciplina.":page==="Responsáveis"?"Contatos disponíveis para a administração e a coordenação.":page==="Alunos"?"Selecione o nome para consultar notas, frequência ou contatos dos responsáveis.":gradeView||recovery?"Média mínima 6,0 · Lançamentos de 0 a 10":page==="Acessos"?"Defina quem pode consultar ou registrar informações na escola.":""}</p></div>
 <div className="heading-actions">{(page==="Dashboard"||page==="Salas e diários")&&manager?primary("Novo diário",()=>newClass()):page==="Alunos"&&manager?primary("Novo aluno",newStudent):page==="Acessos"?primary("Novo acesso",()=>newMember()):dayView&&(manager||activeClass)?primary("Novo evento",()=>newEvent()):page==="Observações"&&activeClass&&!(manager&&inbox)?primary("Nova observação",newNote):page==="Frequência / Chamada"&&activeClass?primary("Registrar chamada",()=>openLesson()):(gradeView||recovery)&&activeClass?primary("Agendar avaliação",()=>newEval(annual?"FINAL":recovery?"REC":"AV1")):null}</div></div>
 {!modal&&errors}
 {page==="Dashboard"&&<>
 <div className="metrics">{[{i:School,n:"Salas",v:available.length,c:"blue"},{i:BookOpen,n:"Diários",v:groups.length,c:"indigo"},{i:Users,n:"Alunos ativos",v:students.filter(s=>s.status==="Ativo").length,c:"purple"},{i:ClipboardCheck,n:"Frequência média",v:percent(mean(atRisk.map(r=>r.f))),c:"green"}].map(m=><div key={m.n} className="metric"><div className="metric-top"><span>{m.n}</span><div className={"metric-icon "+m.c}><m.i size={20}/></div></div><strong>{m.v}</strong></div>)}</div>
 <div className="dashboard-grid"><Panel title="Salas do colégio" action={<button className="text-btn" onClick={()=>nav("Salas e diários")}>Ver diários <ChevronRight size={16}/></button>}><div className="mini-list">{available.map(r=>{const n=groups.filter(c=>c.room===r).length,num=students.filter(s=>s.room===r&&s.status==="Ativo").length;return <button className="mini-class" key={r} onClick={()=>{setRoom(r);nav("Alunos")}}><div className={"room-icon "+(r.endsWith("EM")?"medium":"")}>{r.split(" ")[0]}</div><div><strong>{r.replace(" EF"," · Fundamental II").replace(" EM"," · Ensino Médio")}</strong><p>{num} {num===1?"aluno ativo":"alunos ativos"}</p></div><span>{n} {n===1?"diário":"diários"}</span><ChevronRight size={16}/></button>})}{!available.length&&<Empty heading="Sem vínculos" body="A administração precisa vincular seus diários."/>}</div></Panel>
 <div><Panel title="Acesso rápido"><div className="quick">{[["Frequência / Chamada",ClipboardCheck],["Notas e Avaliações",GraduationCap],["Calendário Escolar",CalendarDays],["Relatórios",FileBarChart]].map(([n,I]:any)=><button key={n} onClick={()=>nav(n)}><I size={21}/>{n}</button>)}</div></Panel>
 <Panel title="Próximas atividades" action={<button className="text-btn" onClick={()=>nav("Calendário Escolar")}>Calendário</button>}>{upcoming.length?<div className="agenda">{upcoming.slice(0,5).map(e=><div key={e.id} className="agenda-row"><div className="date-tile"><strong>{e.date.slice(8)}</strong><small>{new Date(e.date+"T12:00").toLocaleString("pt-BR",{month:"short"})}</small></div><div><strong>{e.name}</strong><p>{className(e.classId)}</p></div></div>)}</div>:<Empty icon={CalendarDays} heading="Agenda livre" body="Agende provas, reuniões e atividades pelo calendário."/>}</Panel></div></div>
 <div className="dashboard-grid"><Panel title="Desempenho por disciplina" subtitle={"Média geral dos bimestres fechados · "+fnum(mean(atRisk.flatMap(x=>x.g.periods.map(p=>p.final))))}>{groups.length?<div className="chart-bars">{groups.map(c=>{const rows=atRisk.filter(r=>r.c.id===c.id);const avg=mean(rows.flatMap(r=>r.g.periods.map(p=>p.final))),f=mean(rows.map(r=>r.f));return <div className="chart-row" key={c.id}><strong>{courseLabel(c)}</strong><div title="Média"><div className="bar-track"><span className="bar blue" style={{width:(avg||0)*10+"%"}}/></div>{fnum(avg)}</div><div title="Frequência"><div className="bar-track"><span className="bar green" style={{width:(f||0)+"%"}}/></div>{percent(f)}</div></div>})}</div>:<Empty icon={GraduationCap} heading="Sem diários" body="O desempenho aparecerá após os lançamentos."/>}</Panel>
 <Panel title="Alertas de frequência" action={<Tag tone={alerts.length?"amber":"green"}>{alerts.length}</Tag>}>{alerts.length?<div className="mini-list">{alerts.map(x=><button className="mini-class" key={x.s.id+x.c.id} onClick={()=>openGroup(x.c,"Frequência / Chamada")}><AlertTriangle size={18}/><div><strong>{x.s.name}</strong><p>{courseLabel(x.c)}</p></div><Tag tone="amber">{percent(x.f)}</Tag></button>)}</div>:<Empty icon={CheckCircle2} heading="Nenhum alerta" body={"Limite mínimo de "+schoolSettings.minAttendance+"% de frequência."}/>}</Panel></div>
 </>}
 {page==="Salas e diários"&&<><div className="toolbar">{search("Buscar sala ou disciplina")}{admin&&<button className="btn secondary" onClick={()=>myOnly(!mine)}>{mine?"Ver todos":"Meus diários ("+countMine+")"}</button>}</div><div className="class-grid">{available.filter(r=>!mine&&!query||courseList.some(c=>c.room===r)).map(r=><section className="class-card" key={r}><div className="class-cardtop"><h2>{r}</h2>{manager&&<button className="icon-btn" title="Vincular disciplina" onClick={()=>newClass(r)}><Plus size={18}/></button>}</div><button className="text-btn" onClick={()=>{setRoom(r);nav("Alunos")}}>{students.filter(s=>s.room===r).length} alunos <ChevronRight size={15}/></button>{courseList.filter(c=>c.room===r).map(c=><div key={c.id} className="course-item"><button onClick={()=>openGroup(c,"Notas e Avaliações")}><strong>{c.subject}</strong><small>{c.shift}{admin&&c.mine?" · Meu diário":""}</small></button>{manager&&actions("classes",c)}</div>)}{!groups.some(c=>c.room===r)&&<p>Sem disciplinas vinculadas.</p>}</section>)}</div>{!courseList.length&&(mine||query)&&<Empty heading="Nenhum diário encontrado" body="Ajuste os filtros ou cadastre uma disciplina."/>}</>}
 {(page==="Alunos"||page==="Responsáveis"&&manager)&&<><div className="toolbar">{roomSelect}{search(manager?"Buscar nome, matrícula ou contato":"Buscar nome ou matrícula")}<span>{roster.length} alunos</span></div>{page==="Alunos"&&<Planning key={room} ctx={academic} groups={groups.filter(c=>c.room===room)} initial={selected} term={term}/>}<Panel title={room}>{!roster.length?<Empty icon={Users} heading="Nenhum aluno encontrado" body={query?"Confira a busca.":"A lista da sala é compartilhada entre os diários."} action={manager?newStudent:undefined} label="Cadastrar aluno"/>:page==="Alunos"?<Table headers={["Nome completo","Matrícula","Situação",...(manager?["Responsáveis","Histórico escolar","Ações"]:[])]}>{roster.map(s=><tr key={s.id}><td>{studentButton(s,true)}</td><td>{s.registration}</td><td><Tag tone={s.status==="Ativo"?"green":"gray"}>{s.status}</Tag></td>{manager&&<><td><button className="text-btn" onClick={()=>edit("students",s)}>{s.contacts.length||"Adicionar"}</button></td><td><button className="text-btn" onClick={()=>openRecord(s.id)}>Histórico e fichas</button></td><td>{actions("students",s)}</td></>}</tr>)}</Table>:<Table headers={["Aluno","Responsável","E-mail","Telefone","Contato","Cadastro"]}>{roster.flatMap(s=>(s.contacts.length?s.contacts:[{}]).map((p:any,i:number)=><tr key={s.id+i}><td>{studentButton(s)}</td><td>{p.name||"Não cadastrado"}</td><td>{p.email||"—"}</td><td>{p.phone||"—"}</td><td>{contactLinks(p)}</td><td><button className="text-btn" onClick={()=>edit("students",s)}>Editar</button>{admin&&p.email&&!data.members.some(m=>m.email===p.email)&&<button className="text-btn" onClick={()=>newMember("family",p.email,p.name,s.id)}>Vincular boletim</button>}</td></tr>))}</Table>}</Panel></>}
    {page==="Calendário Escolar"&&<><div className="toolbar">{classSelect()}<button className="btn secondary" onClick={()=>{setDate(today());setMonth(today().slice(0,7))}}>Hoje</button><div className="calendar-nav"><button className="icon-btn" onClick={()=>changeMonth(-1)} aria-label="Mês anterior"><ChevronLeft/></button><strong>{displayMonth.toLocaleDateString("pt-BR",{month:"long",year:"numeric"})}</strong><button className="icon-btn" onClick={()=>changeMonth(1)} aria-label="Próximo mês"><ChevronRight/></button></div></div><div className="calendar-layout"><Panel title="Calendário mensal"><div className="weekdays">{["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(d=><span key={d}>{d}</span>)}</div><div className="calendar-grid">{Array.from({length:displayMonth.getDay()},(_,i)=><div className="day blank" key={"blank"+i}/>)}{Array.from({length:new Date(displayMonth.getFullYear(),displayMonth.getMonth()+1,0).getDate()},(_,i)=>{const d=month+"-"+String(i+1).padStart(2,"0"),ls=clsLessons.find(l=>l.date===d),events=dateEvents(d),assess=dateAssess(d),holiday=holidays[d.slice(5)]||events.find(e=>e.type==="Feriado")?.name;return <button key={d} className={"day "+(d===date?"chosen ":"")+(d===today()?"today ":"")+([0,6].includes(new Date(d+"T12:00:00").getDay())?"weekend ":"")+(holiday?"holiday":"")} onClick={()=>setDate(d)} onDoubleClick={()=>openLesson(d)}><span>{i+1}</span>{holiday&&<small className="cal-tag amber">{holiday}</small>}{ls&&<small className="cal-tag green">{Object.keys(ls.attendance).length?"Chamada registrada":"Aula registrada"}</small>}{assess.length>0&&<small className="cal-tag blue">{assess.length} avaliação(ões)</small>}{events.filter(e=>e.type!=="Feriado").slice(0,2).map(e=><small className="cal-tag purple" key={e.id}>{e.name}</small>)}</button>})}</div><div className="calendar-legend"><span><i className="green-dot"/>Aula/chamada</span><span><i className="blue-dot"/>Avaliação</span><span><i className="purple-dot"/>Evento</span><span><i className="amber-dot"/>Feriado</span><span>Finais de semana em cinza</span></div></Panel><Panel title={fmtDate(date)} subtitle={new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long"})}><div className="day-details">{holidays[date.slice(5)]&&<Tag tone="amber">{holidays[date.slice(5)]}</Tag>}{clsLessons.filter(l=>l.date===date).map(l=><div className="detail-item" key={l.id}><Tag tone="green">Aula registrada</Tag><strong>{l.topic||"Aula"}</strong><p>{l.count} aula(s) · {Object.keys(l.attendance).length} frequências</p><p>{l.notes}</p></div>)}{dateAssess(date).map(e=><div className="detail-item" key={e.id}><Tag tone="blue">Avaliação</Tag><strong>{e.name}</strong><p>{e.type} · {e.term===5?"Final":e.term+"º bim."}</p>{actions("evaluations",e)}</div>)}{dateEvents(date).map(e=><div className="detail-item" key={e.id}><Tag tone="purple">{e.type}</Tag><strong>{e.name}</strong><p>{e.notes}</p>{(manager||e.classId)&&actions("events",e)}</div>)}{!clsLessons.some(l=>l.date===date)&&!dateAssess(date).length&&!dateEvents(date).length&&<p className="muted">Nenhum registro para esta data.</p>}<button disabled={!activeClass} className="btn primary" onClick={()=>openLesson(date)}><ClipboardCheck size={17}/>Abrir registro da aula</button><button disabled={!manager&&!activeClass} className="btn secondary" onClick={()=>newEvent(date)}><Plus size={17}/>Adicionar evento/observação</button></div></Panel></div></>}
    {page==="Frequência / Chamada"&&classNeeded(<><div className="toolbar">{classSelect()}<input aria-label="Data da chamada" type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="btn secondary" onClick={()=>openLesson(date)}>Abrir chamada</button></div><div className="metrics three">{[{label:"Aulas ministradas",v:clsLessons.reduce((a,l)=>a+l.count,0),icon:BookOpen},{label:"Alunos ativos",v:currentStudents.length,icon:Users},{label:"Frequência média",v:currentStudents.some(s=>freq(s,clsLessons,schoolSettings).percent!==null)?fnum(mean(currentStudents.map(s=>freq(s,clsLessons,schoolSettings).percent).filter((x):x is number=>x!==null)))+"%":"—",icon:ClipboardCheck}].map(m=><div className="metric" key={m.label}><div className="metric-top"><span>{m.label}</span><div className="metric-icon blue"><m.icon size={21}/></div></div><strong>{m.v}</strong></div>)}</div><Panel title="Resumo individual" subtitle={"Frequência mínima: "+schoolSettings.minAttendance+"% · Atraso conta como presença"}>{classStudents.length?<Table headers={["Aluno","Aulas registradas","Presenças","Faltas","FJ","Atrasos","Frequência","Situação"]}>{classStudents.map(s=>{const f=freq(s,clsLessons,schoolSettings);return <tr key={s.id}><td>{studentButton(s)}</td><td>{f.total}</td><td>{f.P}</td><td>{f.F}</td><td>{f.FJ}</td><td>{f.A}</td><td>{f.percent===null?"—":fnum(f.percent)+"%"}</td><td><Tag tone={f.percent===null?"gray":f.percent<schoolSettings.minAttendance?"red":f.percent<schoolSettings.minAttendance+5?"amber":"green"}>{f.percent===null?"Sem chamada":f.percent<schoolSettings.minAttendance?"Abaixo do limite":f.percent<schoolSettings.minAttendance+5?"Atenção":"Regular"}</Tag></td></tr>})}</Table>:<Empty icon={Users} heading="Nenhum estudante" body="Adicione alunos antes de registrar chamadas." action={manager?()=>{setRoom(activeClass.room);newStudentFor(activeClass.room)}:undefined} label="Cadastrar aluno"/>}</Panel><Panel title="Histórico de aulas">{clsLessons.length?<Table headers={["Data","Conteúdo","Aulas","Registros","Ações"]}>{clsLessons.map(l=><tr key={l.id}><td>{fmtDate(l.date)}</td><td>{l.topic||"Aula"}</td><td>{l.count}</td><td>{Object.keys(l.attendance).length} aluno(s)</td><td>{actionButtons(()=>openLesson(l.date),()=>remove("lessons",l.id))}</td></tr>)}</Table>:<Empty icon={ClipboardCheck} heading="Nenhuma chamada realizada" body="Selecione uma data e registre a primeira chamada." action={()=>openLesson(date)} label="Registrar aula"/>}</Panel></>)}
 {(gradeView||recovery)&&classNeeded(<><div className="toolbar">{classSelect()}{tabs(true)}</div>{gradeView&&activeClass&&<Planning key={activeClass.id+":"+term} ctx={academic} groups={[activeClass]} initial={activeClass.id} term={term}/>}
 <Panel title={annual?"Fechamento anual":term+"º bimestre"} subtitle={annual?"A média anual usa os quatro bimestres encerrados. A prova final fica registrada até a definição do critério.":recovery?"A recuperação é opcional abaixo de 6,0. Se o aluno não fizer a prova, marque “Não realizou” para manter a média original.":"AV1, AV2 e AV3 têm o mesmo peso. Os campos em branco indicam notas pendentes."}>
 {classStudents.length?<Table headers={annual?["Aluno",...terms.map(t=>t+"º bim."),"Anual","Rec. final","Situação"]:["Aluno",...slots,"Média","Rec.","Não realizou","Média final","Situação"]}>{classStudents.map(s=>{
 const v=record(s),g=grade(s),p=g.periods[selectedTerm-1],waived=v?.waived.includes(term);
 if(recovery&&!(annual?g.needsFinal:p.needs))return null;
 const field=(k:string,disabled=false)=><Mark value={v?.values[k]} onSave={n=>saveMark(s.id,k,n)} label={s.name+" · "+k} disabled={disabled||s.status!=="Ativo"}/>;
 return <tr key={s.id+selected+term+restore}><td>{studentButton(s)}</td>{annual?<>{g.periods.map((b,i)=><td key={i}>{fnum(b.final)}</td>)}<td><strong>{fnum(g.annual)}</strong></td><td>{field("5-FINAL",!g.needsFinal)}</td><td><Tag tone={g.needsFinal?"amber":g.annual==null?"gray":"green"}>{g.status}</Tag></td></>:<>{slots.map((k,i)=><td key={k}>{recovery?fnum(p.av[i]):field(term+"-"+k)}</td>)}<td>{fnum(p.avg)}</td><td>{field(term+"-REC",!p.needs||waived)}</td><td>{p.needs&&p.rec==null?<input aria-label={"Não realizou · "+s.name} type="checkbox" checked={!!waived} disabled={!!busy||s.status!=="Ativo"} onChange={e=>saveMark(s.id,String(term),e.target.checked)}/>:"—"}</td><td><strong>{fnum(p.final)}</strong></td><td><Tag tone={p.avg==null?"gray":p.pending||(p.final??0)<6?"amber":"green"}>{p.avg==null?"Em andamento":p.pending?"Recuperação":(p.final??0)<6?"Abaixo de 6":"Média atingida"}</Tag></td></>}</tr>})}</Table>:<Empty heading="Nenhum aluno cadastrado" body="Cadastre os alunos da sala para lançar notas."/>}
 {recovery&&!classStudents.some(s=>annual?grade(s).needsFinal:grade(s).periods[selectedTerm-1].needs)&&<p className="block">Sem indicação de recuperação neste período.</p>}
 <div className="info-box"><Info size={18}/>{annual?"Média anual = soma das quatro médias finais ÷ 4.":"Média do bimestre = (AV1 + AV2 + AV3) ÷ 3. Com recuperação, média final = (média do bimestre + recuperação) ÷ 2. Os cálculos usam os valores sem arredondamento intermediário."}</div></Panel>
 <Panel title="Agenda de avaliações" subtitle="Os agendamentos aparecem no calendário. As notas podem ser lançadas independentemente das datas.">{clsEvals.length?<Table headers={["Avaliação","Período","Data","Tipo","Ações"]}>{clsEvals.map(e=><tr key={e.id}><td>{e.name}</td><td>{e.term===5?"Anual":e.term+"º bim. · "+e.slot}</td><td>{fmtDate(e.date)}</td><td>{e.type}</td><td>{actions("evaluations",e)}</td></tr>)}</Table>:<p className="block">Nenhuma avaliação agendada.</p>}</Panel></>)}
    {page==="Observações"&&<>
 {manager&&<div className="ac-inbox"><button aria-pressed={!inbox} onClick={()=>{setInbox(false);setQuery("")}}>Por diário</button><button aria-pressed={inbox} onClick={()=>{setInbox(true);setQuery("");syncNotes()}}>Endereçadas à coordenação ({data.notes.filter(n=>n.purpose==="urgent"||n.purpose==="coord").length})</button></div>}
 <div className="toolbar">{!(manager&&inbox)&&classSelect()}{search(manager&&inbox?"Buscar aluno, sala ou disciplina":"Buscar aluno, categoria ou observação")}</div>
 <Panel title={manager&&inbox?"Todas as ocorrências da coordenação":"Histórico pedagógico"} subtitle={manager&&inbox?"Todos os diários, incluindo as urgentes e as resolvidas.":undefined}>
 <NoteHistory inbox={manager&&inbox} ctx={obs} selected={selected} query={query} actions={n=>actions("notes",n)} contact={writeTo} empty={manager&&inbox?<Empty icon={NotebookPen} heading="Nenhum encaminhamento" body="Os professores podem enviar uma observação à coordenação ao escolher a finalidade."/>:<Empty icon={NotebookPen} heading="Nenhuma observação registrada" body="Registre uma observação sobre a turma ou um aluno." action={activeClass?newNote:undefined} label="Adicionar observação"/>}/>
 </Panel></>}
 {page==="Relatórios"&&<>
 <Panel title="Filtros"><div className="filters">
 <Field label="Relatório"><select value={report} onChange={e=>reportSet(e.target.value)}>{reportList.map(n=><option key={n}>{n}</option>)}</select></Field>
 <Field label="Sala"><select value={filter} onChange={e=>{setFilter(e.target.value);setPupil("")}}><option value="">Todas as salas</option>{available.map(n=><option key={n}>{n}</option>)}</select></Field>
 <Field label="Disciplina"><select value={subject} onChange={e=>setSubject(e.target.value)}><option value="">Todas</option>{[...new Set(groups.map(c=>c.subject))].map(n=><option key={n}>{n}</option>)}</select></Field>
 <Field label="Aluno"><select value={pupil} onChange={e=>setPupil(e.target.value)}><option value="">Todos</option>{students.filter(s=>!filter||s.room===filter).map(s=><option key={s.id} value={s.id}>{s.name} · {s.room}</option>)}</select></Field>
 {![0,3].includes(reportList.indexOf(report))&&<><Field label="Início · aulas e observações"><input type="date" value={start} onChange={e=>setStart(e.target.value)}/></Field><Field label="Fim · aulas e observações"><input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></Field></>}
 </div></Panel>
 <Panel title={report} action={<div className="report-actions"><button className="btn secondary" onClick={()=>exportExcel(heads,lines)}>Excel</button><button className="btn secondary" onClick={()=>download("relatorio.csv","\uFEFF"+[heads,...lines].map(r=>r.map(csvSafe).join(";")).join("\r\n"),"text/csv;charset=utf-8")}>CSV</button><button className="btn primary" onClick={()=>window.print()}><Printer size={16}/>Imprimir / PDF</button></div>}>{lines.length?<div id="print-report"><div className="print-header opcao-heading"><img className="opcao-mark" src="/opcao-marca.jpg" alt="Colégio e Curso Opção" width="94" height="66"/><div><h1>{school}</h1><h2>{report} · 2027</h2></div></div>{detailByStudent.size
  ?Array.from(detailByStudent,([id,student])=><GradeDetails key={id} student={student}/>)
  :<Table headers={heads}>{lines.map((line,i)=><tr key={i}>{line.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</Table>}</div>:<Empty heading="Sem registros" body="Confira os filtros selecionados."/>}</Panel></>}
 {admin&&page==="Acessos"&&<>
 <Panel title="Convites e permissões"><div className="block instructions"><p><b>1. Cadastre o perfil</b> em Novo acesso com o e-mail da pessoa. Selecione as disciplinas do professor ou os alunos vinculados ao boletim.</p><p><b>2. Gere o link de acesso</b> e envie pelo canal desejado. Os botões abrem a mensagem para você revisar. A pessoa cria a própria senha pelo link, que vale por 7 dias e só funciona uma vez.</p><p><b>3. Se alguém esquecer a senha,</b> gere um novo link. O anterior deixa de valer. Para encerrar o acesso, inative o perfil.</p></div></Panel>
 <Panel title="Pessoas autorizadas na caderneta" subtitle="O cadastro de um responsável na ficha do aluno não libera o boletim automaticamente."><div className="settings-actions"><div><strong>{name}</strong><p>Conta proprietária · todos os diários</p></div><Tag tone="blue">Administrador</Tag></div>
 {data.members.map(m=><div key={m.id} className="settings-actions member"><div><strong>{m.name}</strong> <Tag tone={m.active?"green":"gray"}>{m.active?"Ativo":"Inativo"}</Tag><p>{roles[m.role]} · {m.email}</p><p>{m.role==="teacher"?m.classes.map(className).join(", ")||"Sem diário":m.role==="coord"?"Todas as salas":m.students.map(studentName).join(", ")}</p></div><div className="row-actions">{m.active&&!invites[m.id]&&<button className="btn secondary" disabled={!!busy||!!inviting} onClick={()=>invite(m)}><KeyRound size={16}/>{inviting===m.id?"Gerando…":"Gerar link"}</button>}{m.active&&invites[m.id]&&<><a className="icon-btn" title="Preparar e-mail" href={"mailto:"+m.email+"?subject=Acesso%20%C3%A0%20caderneta&body="+encodeURIComponent(invites[m.id])}><Mail size={19}/></a><a className="icon-btn" title="Compartilhar no WhatsApp" href={"https://wa.me/?text="+encodeURIComponent(invites[m.id])} target="_blank" rel="noreferrer"><MessageCircle size={19}/></a><button className="icon-btn" title="Copiar convite" onClick={async()=>{try{await navigator.clipboard.writeText(invites[m.id]);tell("Convite copiado.")}catch{setErr("Não foi possível copiar o convite.")}}}><Copy size={18}/></button></>}{actions("members",m)}</div></div>)}</Panel></>}
 {page==="Configurações"&&<>
 <Panel title="Perfil de acesso"><div className="settings-actions"><div><strong>{name}</strong><p>{roles[role]} · {school} · 2027</p></div>{logout}</div><div className="block"><p>A escola usa o e-mail da sua conta para verificar seu acesso e o nome para identificar os registros. Use somente sua própria conta.</p></div></Panel>
 <Panel title="Regras do ano letivo" action={admin&&<button className="btn secondary" onClick={()=>edit("settings",{...schoolSettings,id:schoolSettings.id||uid()})}>Editar frequência</button>}><div className="block instructions"><p>4 bimestres · AV1, AV2 e AV3 com pesos iguais · média mínima 6,0.</p><p>Recuperação bimestral abaixo de 6,0. A média anterior e a nota da recuperação têm pesos iguais. A média anual usa os quatro resultados bimestrais. Abaixo de 6,0, a recuperação final fica disponível.</p><p>Frequência mínima de {schoolSettings.minAttendance}%. Atraso conta como presença. Falta justificada conta como {schoolSettings.justified?"presença":"falta"}.</p></div></Panel>
 {manager&&<Panel title="Histórico de alterações" subtitle="Últimos 300 registros da escola." action={<button className="btn secondary" onClick={async()=>{try{const r=await fetch("/api/escola?history=1",{cache:"no-store"});const j:any=await r.json();if(!r.ok)throw Error(j.error);setLogs(j.logs);if(!j.logs.length)tell("Ainda não há alterações.")}catch(e:any){setErr(e.message)}}}>Consultar histórico</button>}><div className="history-list">{logs.map((l,i)=>{const d=JSON.parse(l.detail);const label:any={classes:"Diário",members:"Permissões",scores:"Notas",lessons:"Chamada",evaluations:"Avaliação",events:"Evento",settings:"Configurações",students:"Aluno",notes:"Observação"};return <details key={i}><summary>{label[d.kind]} · {d.action} · {className(l.course)} · {new Date(l.created).toLocaleString("pt-BR")}</summary><p>{l.actor} · {d.studentId?studentName(d.studentId):""} {d.date?fmtDate(d.date):""}</p>{[...new Set([...Object.keys(d.before||{}),...Object.keys(d.after||{})])].filter(k=>d.before?.[k]!==d.after?.[k]).map(k=><p key={k}>{d.kind==="lessons"?studentName(k):k} · {d.before?.[k]??"—"} → {d.after?.[k]??"—"}</p>)}</details>})}</div></Panel>}
 {admin&&<Panel title="Dados da escola"><div className="settings-actions"><div><strong>Backup institucional</strong><p>O arquivo contém notas, cadastros e contatos. Guarde-o com acesso restrito.</p></div><button className="btn secondary" disabled={!!busy} onClick={async()=>{try{const r=await fetch("/api/escola",{cache:"no-store"});const j:any=await r.json();if(j.role!=="owner")throw Error();download("colegio-opcao-2027.json",JSON.stringify({school,year:2027,data:j.data,exportedAt:new Date().toISOString()},null,2),"application/json")}catch{setErr("Não foi possível exportar.")}}}><Download size={16}/>Exportar JSON</button></div><div className="settings-actions"><div><strong>Caderneta pessoal anterior</strong><p>Os lançamentos antigos permanecem em sua área privada, separados dos registros institucionais.</p></div><button className="btn secondary" disabled={!!busy} onClick={()=>oldView(true)}>Abrir área pessoal</button></div></Panel>}</>}
 <footer>{school} · 2027</footer></div></main>
 {compose&&<Compose name={studentName(compose.studentId)} subject={groups.find(c=>c.id===compose.classId)?.subject||"sala de aula"} close={()=>writeTo(null)}
 load={()=>contactsFor(compose.studentId)}/>}
 {selectedRecord&&<Records ctx={academic} student={selectedRecord} close={()=>openRecord("")}/>}
 {chosenStudent&&<StudentDialog records={manager&&!modal?()=>{showStudent("");openRecord(chosenStudent.id)}:undefined} key={chosenStudent.id} student={chosenStudent} data={data}
 initialClass={selected} close={()=>showStudent("")}
 edit={manager&&!modal?()=>{showStudent("");edit("students",chosenStudent)}:undefined}
 loadContacts={contactsFor}/>}
 {modal&&<div className="modal-backdrop"><div className={"modal "+(modal.type==="lessons"?"large":"")} role="dialog" aria-modal="true" aria-label="Cadastro"><div className="modal-head"><div><h2>{({classes:"Diário de disciplina",students:"Ficha do aluno",members:"Permissões de acesso",issuer:"Dados da escola",files:"Certificados",years:"Histórico escolar",plans:"Planejamento",settings:"Frequência",lessons:"Registro de aula e chamada",events:"Evento escolar",notes:"Observação pedagógica",evaluations:"Agendar avaliação",scores:"Notas"})[modal.type]}</h2><p>{modalValue.classId?className(modalValue.classId):school}</p></div><button className="icon-btn" disabled={waiting} aria-label="Fechar" onClick={()=>setModal(null)}><X/></button></div>
 <form onSubmit={submitModal}>{errors}<div className="modal-body"><div className="form-grid">
 {modal.type==="classes"&&!modalValue.version&&<div className="widebox"><h3>Salas · {modalValue.rooms.length} selecionadas</h3><p>Crie um diário por sala para a mesma disciplina.</p><div className="batch">{rooms.map(r=><label key={r} className="checkline"><input type="checkbox" checked={modalValue.rooms.includes(r)} onChange={()=>patch("rooms",toggle(modalValue.rooms,r))}/>{r}</label>)}</div></div>}
 {(modal.type==="classes"&&modalValue.version||modal.type==="students")&&<Field label="Sala" wide><select value={modalValue.room} onChange={e=>patch("room",e.target.value)}>{rooms.map(r=><option key={r}>{r}</option>)}</select></Field>}
 {modal.type==="classes"&&<><Field label="Disciplina"><input required list="disciplinas" value={modalValue.subject} onChange={e=>patch("subject",e.target.value)} placeholder="Escolha ou digite"/><datalist id="disciplinas">{["História","Filosofia","Sociologia","Geografia","Língua Portuguesa","Matemática","Ciências","Inglês","Artes","Educação Física","Biologia","Física","Química"].map(n=><option key={n} value={n}/>)}</datalist></Field><Field label="Turno"><select value={modalValue.shift} onChange={e=>patch("shift",e.target.value)}>{["A definir","Manhã","Tarde","Noite"].map(n=><option key={n}>{n}</option>)}</select></Field>{admin&&<label className="checkline"><input type="checkbox" checked={modalValue.mine} onChange={e=>patch("mine",e.target.checked)}/>Leciono esta disciplina nesta sala</label>}</>}
 {modal.type==="students"&&<>
 <Field label="Nome completo" wide><input required value={modalValue.name} onChange={e=>patch("name",e.target.value)}/></Field>
 <Field label="Matrícula"><input required value={modalValue.registration} onChange={e=>patch("registration",e.target.value)}/></Field>
 <Field label="Data de nascimento"><input type="date" value={modalValue.birth} onChange={e=>patch("birth",e.target.value)}/></Field>
 <Field label="Situação" wide><select value={modalValue.status} onChange={e=>patch("status",e.target.value)}>{["Ativo","Transferido","Inativo"].map(n=><option key={n}>{n}</option>)}</select></Field>
 <Field label="Observações administrativas" wide><textarea value={modalValue.notes} onChange={e=>patch("notes",e.target.value)}/></Field>
 <div className="widebox"><h3>Responsáveis</h3><p>Adicionar um contato não concede acesso ao boletim.</p></div>
 {modalValue.contacts.map((p:any,i:number)=><div className="widebox contact" key={i}>{["name","email","phone"].map((k,j)=><Field key={k} label={["Nome do responsável","E-mail","Telefone com DDD"][j]}><input type={["text","email","tel"][j]} required={!j} value={p[k]} onChange={e=>patch("contacts",modalValue.contacts.map((x:any,n:number)=>i===n?{...x,[k]:e.target.value}:x))}/></Field>)}<button type="button" className="text-btn" onClick={()=>{if(confirm("Remover este contato da ficha? Confira também as permissões do boletim."))patch("contacts",modalValue.contacts.filter((_:any,n:number)=>i!==n))}}>Remover contato</button></div>)}
 <button type="button" className="btn secondary widebox" onClick={()=>patch("contacts",[...modalValue.contacts,{name:"",email:"",phone:""}])}><Plus size={17}/>Adicionar responsável</button></>}
 {modal.type==="members"&&<>
 <Field label="Nome" wide><input required value={modalValue.name} onChange={e=>patch("name",e.target.value)}/></Field><Field label="E-mail de acesso" wide><input required type="email" value={modalValue.email} onChange={e=>patch("email",e.target.value)}/></Field>
 <Field label="Perfil"><select value={modalValue.role} onChange={e=>setModal({...modal,value:{...modal.value,role:e.target.value,classes:[],students:[],canContact:false}})}>{["teacher","coord","student","family"].map(x=><option key={x} value={x}>{roles[x]}</option>)}</select></Field>
 <label className="checkline"><input type="checkbox" checked={modalValue.active} onChange={e=>patch("active",e.target.checked)}/>Acesso ativo</label>
 {modalValue.role==="coord"?<p className="widebox">Consulta e edição em todas as salas, inclusive cadastros de alunos e responsáveis.</p>:modalValue.role==="teacher"?<div className="widebox choices"><label className="checkline"><input type="checkbox" checked={modalValue.canContact??false} onChange={e=>patch("canContact",e.target.checked)}/>Consultar contatos dos responsáveis por alunos ativos das turmas autorizadas</label><h3>Diários autorizados · {modalValue.classes.length}</h3>{!groups.length&&<p>Cadastre os diários em Salas e diários para vinculá-los.</p>}{groups.map(c=><label className="checkline" key={c.id}><input type="checkbox" checked={modalValue.classes.includes(c.id)} onChange={()=>patch("classes",toggle(modalValue.classes,c.id))}/>{courseLabel(c)}</label>)}</div>:<div className="widebox choices"><h3>Somente consulta das notas</h3><p>Confirme a identidade e o vínculo antes de autorizar.</p>{students.filter(s=>s.status==="Ativo"||modalValue.students.includes(s.id)).map(s=><label key={s.id} className="checkline"><input type={modalValue.role==="student"?"radio":"checkbox"} name="student" checked={modalValue.students.includes(s.id)} onChange={()=>patch("students",modalValue.role==="student"?[s.id]:toggle(modalValue.students,s.id))}/>{s.name} · {s.room} · {s.registration}</label>)}</div>}
 </>}
 {modal.type==="settings"&&<><Field label="Frequência mínima (%)"><input required type="number" min="0" max="100" value={modalValue.minAttendance} onChange={e=>patch("minAttendance",Number(e.target.value))}/></Field><Field label="Falta justificada"><select value={String(modalValue.justified)} onChange={e=>patch("justified",e.target.value==="true")}><option value="false">Contar como falta</option><option value="true">Contar como presença</option></select></Field></>}
 {modal.type==="evaluations"&&<>
 <Field label="Bimestre"><select value={modalValue.term} onChange={e=>setModal({...modal,value:{...modal.value,term:Number(e.target.value),slot:e.target.value==="5"?"FINAL":"AV1",name:e.target.value==="5"?"Recuperação final":"AV1"}})}>{[...terms,5].map(t=><option key={t} value={t}>{t===5?"Final":t+"º bimestre"}</option>)}</select></Field>
 <Field label="Avaliação"><select value={modalValue.slot} onChange={e=>setModal({...modal,value:{...modal.value,slot:e.target.value,name:e.target.value==="REC"?"Recuperação":e.target.value}})}>{(modalValue.term===5?["FINAL"]:[...slots,"REC"]).map(s=><option key={s}>{s}</option>)}</select></Field>
 <Field label="Título" wide><input required value={modalValue.name} onChange={e=>patch("name",e.target.value)}/></Field><Field label="Data"><input required type="date" value={modalValue.date} onChange={e=>patch("date",e.target.value)}/></Field><Field label="Tipo"><select value={modalValue.type} onChange={e=>patch("type",e.target.value)}>{["Prova","Trabalho","Atividade","Participação","Outro"].map(s=><option key={s}>{s}</option>)}</select></Field></>}
   {modal.type==="lessons"&&<><Field label="Data"><input required type="date" value={modalValue.date} onChange={e=>patch("date",e.target.value)}/></Field><Field label="Quantidade de aulas"><input required type="number" min="1" max="20" value={modalValue.count} onChange={e=>patch("count",Number(e.target.value))}/></Field><Field label="Conteúdo ministrado" wide><input value={modalValue.topic} onChange={e=>patch("topic",e.target.value)} placeholder="Conteúdo e objetivos da aula"/></Field><Field label="Observações da aula" wide><textarea rows={2} value={modalValue.notes} onChange={e=>patch("notes",e.target.value)}/></Field></>}
   {modal.type==="notes"&&<><Field label="Aluno (ou turma)" wide><select required={modalValue.purpose==="family"} value={modalValue.studentId} onChange={e=>patch("studentId",e.target.value)}><option value="">Observação geral da turma</option>{classStudents.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field><Field label="Data"><input required type="date" value={modalValue.date} onChange={e=>patch("date",e.target.value)}/></Field><Field label="Categoria"><select value={modalValue.category} onChange={e=>patch("category",e.target.value)}>{["Acompanhamento","Aprendizagem","Participação","Comportamento","Evolução","Ocorrência","Encaminhamento","Outro"].map(x=><option key={x}>{x}</option>)}</select></Field><Purpose note={modalValue} change={v=>{patch("purpose",v);setErr("")}}/><Field label="Registro interno" wide><textarea required maxLength={4000} rows={4} value={modalValue.body} onChange={e=>patch("body",e.target.value)}/></Field></>}
   {modal.type==="events"&&<><Field label="Nome / título" wide><input required value={modalValue.name} onChange={e=>patch("name",e.target.value)}/></Field><Field label="Data"><input required type="date" value={modalValue.date} onChange={e=>patch("date",e.target.value)}/></Field><Field label="Tipo"><select value={modalValue.type} onChange={e=>patch("type",e.target.value)}>{["Atividade","Evento","Feriado","Dia letivo","Observação","Reunião"].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Turma" wide><select disabled={!!modalValue.version} value={modalValue.classId} onChange={e=>patch("classId",e.target.value)}>{manager&&<option value="">Todas as turmas</option>}{data.classes.map(c=><option key={c.id} value={c.id}>{courseLabel(c)}</option>)}</select></Field><Field label="Observações" wide><textarea value={modalValue.notes} onChange={e=>patch("notes",e.target.value)}/></Field></>}
   </div>{modal.type==="lessons"&&<div className="attendance-editor"><div className="attendance-head"><div><h3>Chamada diária</h3><p>{Object.keys(modalValue.attendance).length} registros · P presente · F falta · FJ justificada · A atraso</p></div><button type="button" className="btn secondary" onClick={()=>patch("attendance",Object.assign({},modalValue.attendance,Object.fromEntries(currentStudents.map(s=>[s.id,"P"]))))}><Check size={16}/>Todos presentes</button></div>{classStudents.filter(s=>s.status==="Ativo"||modalValue.attendance[s.id]).length?<Table headers={["Aluno","Frequência"]}>{classStudents.filter(s=>s.status==="Ativo"||modalValue.attendance[s.id]).map(s=><tr key={s.id}><td>{studentButton(s)}</td><td><div className="attendance-options">{(["P","F","FJ","A"] as Status[]).map(code=><button type="button" title={statusLabel(code)} aria-label={statusLabel(code)+" "+s.name} key={code} className={"att-option "+code+" "+(modalValue.attendance[s.id]===code?"chosen":"")} onClick={()=>{const a={...modalValue.attendance};if(a[s.id]===code)delete a[s.id];else a[s.id]=code;patch("attendance",a)}}>{code}</button>)}</div></td></tr>)}</Table>:<p className="muted">Nenhum estudante ativo. É possível registrar apenas o conteúdo da aula.</p>}</div>}</div><div className="modal-footer"><button type="button" className="btn secondary" disabled={waiting} onClick={()=>setModal(null)}>Cancelar</button><button disabled={waiting} className="btn primary" type="submit"><Check size={18}/>{modal.type==="notes"&&modalValue.purpose==="family"?"Salvar e preparar mensagem":"Salvar registro"}</button></div></form></div></div>}
  {notice&&<div className="toast"><Info size={19}/>{notice}<button className="icon-btn" onClick={()=>tell("")} aria-label="Dispensar"><X size={16}/></button></div>}
 </div>
}
