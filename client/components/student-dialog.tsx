"use client";
import React,{useEffect,useRef,useState} from "react";
import {X,Phone,Mail,MessageCircle,GraduationCap,ClipboardCheck,ChevronRight,UsersRound} from "lucide-react";
import {Row,State,result,frequency,format,shortDate} from "@caderneta/shared";

type Contact={name:string,email:string,phone:string};
type Page="grades"|"attendance"|"contacts";
type Props={records?:()=>void,student:Row,data:State,initialClass:string,close:()=>void,edit?:()=>void,loadContacts:(id:string)=>Promise<Contact[]>};
const options=[
 ["contacts","Contatar os pais",UsersRound],
 ["grades","Verificar notas",GraduationCap],
 ["attendance","Verificar frequência",ClipboardCheck]
] as const;

export function StudentName({student:s,open,avatar=false}:{student:Row,open:()=>void,avatar?:boolean}){
 return <button type="button" className="student-link" aria-haspopup="dialog" onClick={open}>
 {avatar&&<span className="initial" aria-hidden="true">{s.name[0]}</span>}
 <strong>{s.name}</strong><ChevronRight aria-hidden="true" size={15}/></button>
}

function Parents({student,loadContacts,edit}:Pick<Props,"student"|"loadContacts"|"edit">){
 const [contacts,setContacts]=useState<Contact[]|null>(student.contacts??null);
 const [error,fail]=useState(""),[retry,refresh]=useState(0);
 useEffect(()=>{
  let active=true;
  if(!student.contacts)loadContacts(student.id).then(list=>{if(active)setContacts(list)}).catch(e=>{if(active)fail(e.message)});
  return ()=>{active=false};
 },[student.id,retry]);
 if(error)return <div role="alert" className="sp-empty">{error} <button type="button" className="text-btn" onClick={()=>{fail("");refresh(x=>x+1)}}>Consultar novamente</button></div>;
 if(!contacts)return <p role="status">Consultando responsáveis…</p>;
 const action=(name:string,url:string,icon:React.ReactNode)=>
 <a href={url} target={name==="WhatsApp"?"_blank":undefined} rel="noreferrer">{icon}{name}</a>;
 return <div className="sp-parents">
 {contacts.length===0&&<p>Nenhum responsável cadastrado. {!edit&&"Peça à coordenação para atualizar o cadastro."}</p>}
 {contacts.map((p,i)=>{
 const digits=p.phone.replace(/\D/g,"");
 const number=(digits.length===10||digits.length===11)&&!p.phone.trim().startsWith("+")?"55"+digits:digits;
 return <section key={i}><h3>{p.name}</h3>
 {p.phone&&<p>{p.phone}</p>}{p.email&&<p>{p.email}</p>}
 {!digits&&!p.email&&<p>Telefone e e-mail não informados.</p>}
 <div>{digits&&action("WhatsApp","https://wa.me/"+number,<MessageCircle size={16}/>)}
 {digits&&action("Ligar","tel:"+(p.phone.trim().startsWith("+")?"+":"")+digits,<Phone size={16}/>)}
 {p.email&&action("E-mail","mailto:"+p.email,<Mail size={16}/>)}</div></section>})}
 {edit&&<button type="button" className="text-btn" onClick={edit}>{contacts.length?"Editar responsáveis":"Cadastrar responsável"}</button>}
 </div>;
}

function Scores({score}:{score?:Row}){
 const g=result(score?.values,score?.waived);
 return <>
 <div className="sp-summary"><span>Média anual <strong>{format(g.annual)}</strong></span><span>{g.status}</span></div>
 <table className="sp-scores"><thead><tr>{["Bim.","AV1","AV2","AV3","Média","Rec.","Final"].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
 <tbody>{g.periods.map((p,i)=><tr key={i}><th scope="row">{i+1}º</th>
 {p.av.map((n,j)=><td key={j}>{format(n)}</td>)}<td>{format(p.avg)}</td><td>{format(p.rec)}</td>
 <td><b className={p.final==null?"":p.final<6?"sp-low":"sp-high"}>{format(p.final)}</b></td></tr>)}</tbody></table>
 <p className="sp-note">Média mínima de 6,0. O traço indica uma nota pendente ou que não se aplica.</p>
 {g.periods.map((p,i)=>p.pending&&<p className="sp-low" key={i}>{i+1}º bimestre com recuperação pendente.</p>)}
 {g.needsFinal&&<p>Recuperação final · {format(g.exam)}</p>}
 </>;
}
const labels:Record<string,string>={P:"Presença",A:"Atraso",F:"Falta",FJ:"Falta justificada"};
function Attendance({student,lessons,settings}:{student:Row,lessons:Row[],settings?:Row}){
 const [filter,select]=useState(false);
 const limit=settings?.minAttendance??75;
 const f=frequency(student.id,lessons,settings?.justified);
 if(f.percent===null)return <p className="sp-empty">Nenhuma chamada registrada para este aluno na disciplina.</p>;
 const list=lessons.filter(l=>{const mark=l.attendance[student.id];return mark&&(!filter||mark==="F"||mark==="FJ")}).sort((a,b)=>b.date.localeCompare(a.date));
 return <>
 <div className="sp-summary"><span>Frequência <strong className={f.percent<limit?"sp-low":"sp-high"}>{format(f.percent)}%</strong></span>
 <span>{f.percent<limit?"Abaixo do mínimo":f.percent<limit+5?"Atenção":"Regular"} · Mínimo de {limit}%</span></div>
 <div className="sp-stats">{[["Aulas",f.total],["Presenças",f.P],["Faltas",f.F],["Justificadas",f.FJ],["Atrasos",f.A]].map(([label,v])=><div key={label}><b>{v}</b>{label}</div>)}</div>
 <p className="sp-note">Atrasos contam como presença. Faltas justificadas {settings?.justified?"não reduzem":"reduzem"} a frequência.</p>
 <div className="sp-history"><h3>Chamadas</h3><label><input type="checkbox" checked={filter} onChange={e=>select(e.target.checked)}/>Só faltas</label></div>
 {!list.length&&<p>Nenhuma falta registrada.</p>}
 {list.map(l=>{const mark=l.attendance[student.id];return <div className="sp-lesson" key={l.id}><div>{shortDate(l.date)} · {l.count} {l.count===1?"aula":"aulas"}<small>{l.topic}</small></div><b className={mark==="F"?"sp-low":mark==="P"?"sp-high":""}>{labels[mark]}</b></div>})}
 </>;
}

export default function StudentDialog(props:Props){
 const {student:s,data,initialClass,close}=props;
 const ref=useRef<HTMLDialogElement>(null),body=useRef<HTMLDivElement>(null);
 const [page,set]=useState<Page>("grades"),[course,choose]=useState(initialClass);
 const courses=data.classes.filter(c=>c.room===s.room).sort((a,b)=>a.subject.localeCompare(b.subject,"pt-BR"));
 const selected=courses.find(c=>c.id===course)||courses[0];
 useEffect(()=>{
  const d=ref.current!;d.showModal();
  const overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  return ()=>{d.close();document.body.style.overflow=overflow}
 },[]);
 useEffect(()=>{if(body.current)body.current.scrollTop=0},[page,course]);
 return <dialog ref={ref} className="student-dialog" aria-labelledby="sp-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="sp-shell">
 <div className="sp-header"><span className="initial">{s.name[0]}</span><div><h2 id="sp-title">{s.name}</h2><p>{s.room} · Matrícula {s.registration}</p></div><button type="button" className="icon-btn" aria-label="Fechar ficha" onClick={close}><X size={20}/></button></div>
 {props.records&&<button type="button" className="text-btn ac-open" onClick={props.records}>Histórico escolar e fichas 18 e 19 <ChevronRight size={16}/></button>}
 <div className="sp-tabs">{options.map(([key,title,Icon])=><button type="button" key={key} aria-pressed={key===page} onClick={()=>set(key)}><Icon size={18}/>{title}</button>)}</div>
 <div className="sp-body" ref={body}>
 {page==="contacts"?<Parents {...props}/>:!selected?<p className="sp-empty">Nenhuma disciplina disponível nesta sala.</p>:<>
 <label className="sp-course">Disciplina<select value={selected.id} onChange={e=>choose(e.target.value)}>{courses.map(c=><option key={c.id} value={c.id}>{c.subject} · {c.shift}</option>)}</select></label>
 {page==="grades"?<Scores score={data.scores.find(x=>x.studentId===s.id&&x.classId===selected.id)}/>:<Attendance key={selected.id} student={s} lessons={data.lessons.filter(l=>l.classId===selected.id)} settings={data.settings[0]}/>}
 </>}
 </div></div></dialog>;
}
