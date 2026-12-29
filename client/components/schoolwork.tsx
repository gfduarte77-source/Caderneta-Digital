"use client";
import React,{useState,useRef,useEffect} from "react";
import {CalendarDays,FileText,X,ChevronDown,Check,Plus,Pencil,Trash2,Download,School,BookOpen,AlertCircle} from "lucide-react";
import {State,Row,Kind,school,terms,format,result,frequency,shortDate} from "@caderneta/shared";
import {certificateCheck,stages,sortedYears,defaultCertificate} from "@/lib/documents";

type Context={data:State,role:string,save:(kind:Kind,row:Row,remove?:boolean)=>Promise<boolean>,error:string,busy:boolean};
type DialogProps={title:string,subtitle:string,close:()=>void,children:React.ReactNode,wide?:boolean};
function Dialog({title,subtitle,children,close,wide}:DialogProps){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();const over=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{el.close();document.body.style.overflow=over}},[]);
 return <dialog className={"ac-dialog"+(wide?" ac-wide":"")} aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close()}}>
 <div className="ac-shell"><header><div><h2>{title}</h2><p>{subtitle}</p></div><button type="button" aria-label="Fechar" onClick={close} className="icon-btn"><X size={20}/></button></header>
 {children}</div></dialog>
}
const uuid=()=>crypto.randomUUID();
const fields=[["contents","Conteúdo"],["goals","Objetivos específicos"],["assessment","Avaliação"]];
function Field({label,span=false,children}:{label:string,span?:boolean,children:React.ReactNode}){
 return <label className={span?"ac-span":""}><span>{label}</span>{children}</label>
}
function Warn({text}:{text:string}){return text?<div className="ac-warn" role="alert"><AlertCircle size={16}/>{text}</div>:null}
function closeCheck(){return confirm("Descartar as alterações ainda não salvas?")}
export function Planning({ctx,groups,initial,term}:{ctx:Context,groups:Row[],initial:string,term:number}){
 const [choice,pick]=useState(initial),[period,select]=useState(term>4?1:term),[draft,set]=useState<Row|null>(null),[expanded,expand]=useState(false);
 const [dirty,touch]=useState(false),[failed,fail]=useState(false);
 const course=groups.find(c=>c.id===choice)||groups[0];
 if(!course)return null;
 const canWrite=ctx.role==="teacher"||ctx.role==="owner"&&course.mine;
 const plans=ctx.data.plans.filter(p=>p.classId===course.id);
 const saved=plans.find(p=>p.term===period);
 // Older plans sometimes have a topic but no content.
 const current=saved&&{...saved,contents:saved.revised||saved.contents?.trim()?saved.contents:saved.title||""} as Row;
 const title=period?period+"º bimestre":"Planejamento anual";
 const subtitle=course.room+" · "+course.subject+" · 2027";
 const open=()=>{touch(false);fail(false);set(current||{id:uuid(),classId:course.id,term:period,...Object.fromEntries(fields.map(([k])=>[k,""]))})};
 const patch=(k:string,v:string)=>{touch(true);set(draft&&{...draft,[k]:v})};
 const close=()=>{if(!ctx.busy&&(!dirty||closeCheck()))set(null)};
 return <section className="ac-planner">
 <div className="ac-plan-top"><h2><CalendarDays size={19}/>Planejamento</h2>
 {groups.length>1?<select value={course.id} aria-label="Disciplina do planejamento" onChange={e=>pick(e.target.value)}>{groups.map(c=><option value={c.id} key={c.id}>{c.subject}</option>)}</select>:<small>{course.subject}</small>}</div>
 <div className="ac-period">{[0,...terms].map(t=><button type="button" key={t} aria-pressed={period===t} onClick={()=>{select(t);expand(true)}}>{t?t+"º bim.":"Anual"}{plans.some(p=>p.term===t)&&<i title="Preenchido"/>}</button>)}</div>
 <div className="ac-plan-bottom"><div><b>{current?title:title+" · A preencher"}</b><small>{current?current.author+(current.updated?" · "+new Date(current.updated).toLocaleDateString("pt-BR"):""):canWrite?"Registre o conteúdo, os objetivos específicos e a avaliação.":"Aguardando o planejamento do professor."}</small></div>
 <div className="ac-tools">{current&&<button className="text-btn" onClick={()=>expand(!expanded)}>{expanded?"Recolher":"Ler plano"}<ChevronDown size={15}/></button>}{canWrite&&<button className="btn secondary" onClick={open}>{current?<Pencil size={15}/>:<Plus size={16}/>}{current?"Editar plano":"Preencher plano"}</button>}</div></div>
 {expanded&&current&&<div className="ac-copy">{fields.map(([k,label])=><div key={k}><b>{label}</b><p>{current[k]||"—"}</p></div>)}</div>}
 {draft&&<Dialog title={title} subtitle={subtitle} close={close}>
 <form onSubmit={async e=>{e.preventDefault();if(ctx.busy)return;if(await ctx.save("plans",draft)){set(null);expand(true)}else fail(true)}}>
 <div className="ac-scroll"><div className="ac-grid">
 {fields.map(([k,label])=><Field key={k} label={label} span><textarea rows={4} maxLength={4000} value={draft[k]} onChange={e=>patch(k,e.target.value)}/></Field>)}
 </div></div>
 <footer>{failed&&<Warn text={ctx.error||"Não foi possível salvar o plano."}/>}<button className="btn secondary" type="button" onClick={close}>Cancelar</button><button className="btn primary" disabled={ctx.busy||!fields.some(([k])=>draft[k]?.trim())}><Check size={16}/>Salvar plano</button></footer>
 </form></Dialog>}
 </section>
}

const num=(s:string)=>s===""?null:Number(s);
const emptyEntry=()=>({subject:"",score:"",hours:"",absences:""});
const blankYear=(s:Row,year=2027):Row=>({id:uuid(),studentId:s.id,year,stage:s.room.endsWith("EM")?"EM":"EF",grade:year===2027?s.room.slice(0,-3):"",city:"",school:year===2027?school:"",days:null,hours:null,attendance:null,outcome:"Em curso",entries:[],source:"",notes:""});
function importCourse(d:State,s:Row){
 const groups=d.classes.filter(c=>c.room===s.room);
 const f=frequency(s.id,d.lessons.filter(l=>groups.some(g=>g.id===l.classId)),d.settings[0]?.justified);
 return {...blankYear(s),city:d.issuer[0]?.city||"",attendance:f.percent==null?null:+f.percent.toFixed(2),source:"Diários de 2027 · cópia para conferência",entries:groups.map(c=>{
  const v=d.scores.find(x=>x.studentId===s.id&&x.classId===c.id),g=result(v?.values,v?.waived);
  const attendance=frequency(s.id,d.lessons.filter(l=>l.classId===c.id),d.settings[0]?.justified);
  return {subject:c.subject,hours:"",score:g.needsFinal||g.annual==null?"":format(g.annual),absences:attendance.total?String(attendance.absent):""}
 })}
}
const labels:Record<string,string>={years:"Série cursada",files:"Dados do estudante e certificados",issuer:"Escola e assinaturas"};
const blankFile=(id:string)=>({id:uuid(),studentId:id,parents:"",identity:"",nation:"",birthplace:"",notes:"",ef:defaultCertificate(),em:defaultCertificate()});
const blankIssuer=()=>({id:uuid(),city:"",address:"",inep:"",cnpj:"",act:"",principal:"",secretary:""});
const choices=["Em curso","Aprovado","Reprovado","Transferido","Concluído","Dispensado","Equivalência","Progressão parcial","Abandono"];
export function Records({ctx,student:s,close}:{ctx:Context,student:Row,close:()=>void}){
 const d=ctx.data;
 const [edit,set]=useState<{kind:Kind,row:Row}|null>(null),[dirty,touch]=useState(false),[error,fail]=useState(""),[pending,wait]=useState(false),[doc,choose]=useState("all"),[verified,verify]=useState(false);
 const years=sortedYears(d.years.filter(y=>y.studentId===s.id)),file=d.files.find(r=>r.studentId===s.id)||blankFile(s.id),issuer=d.issuer[0]||blankIssuer();
 const begin=(kind:Kind,row:Row)=>{touch(false);set({kind,row});fail("");verify(false)};
 const stop=()=>{if(pending||ctx.busy||dirty&&!closeCheck())return;if(edit){set(null);touch(false);fail("")}else close()};
 const r=edit?.row as Row;
 const patch=(key:string,value:any)=>{touch(true);set(edit&&{...edit,row:{...r,[key]:value}})};
 const input=(key:string,label:string,span=false,required=false,max=300)=><Field label={label} span={span}><input required={required} maxLength={max} value={r[key]} onChange={e=>patch(key,e.target.value)}/></Field>;
 const numeric=(key:string,label:string,max:number,step=1)=><Field label={label}><input type="number" min={0} max={max} step={step} value={r[key]??""} onChange={e=>patch(key,num(e.target.value))}/></Field>;
 const part=doc==="18"?"EF":doc==="19"?"EM":"";
 const rows=part?years.filter(y=>y.stage===part):years;
 const issues=part?certificateCheck(part,rows,s,file,issuer):[];
 const pdf=async()=>{
  fail("");wait(true);
  try{
   const {makeDocument}=await import("@/lib/documents");
   const bytes=await makeDocument({student:s,rows,issuer,file,part,confirmed:verified&&!issues.length});
   const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/pdf"})),a=document.createElement("a");
   a.download=(part?"Ficha-"+doc:"Historico")+"-"+s.registration.replace(/[^a-z0-9_-]/ig,"_")+".pdf";a.href=url;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){fail(e instanceof Error&&e.message.includes("WinAnsi")?"O PDF não aceita este caractere especial. Confira os campos do histórico. "+e.message.split("encode ").at(-1):"Não foi possível gerar o PDF. Confira os dados e tente novamente.")}finally{wait(false)}
 };
 const save=async(e:React.FormEvent)=>{
  e.preventDefault();if(!edit||pending||ctx.busy)return;
  wait(true);fail("");
  if(await ctx.save(edit.kind,r)){set(null);touch(false)}else fail("save");
  wait(false)
 };
 const remove=async(y:Row)=>{
  if(!confirm("Excluir o registro de "+y.grade+" de "+y.year+"? Essa ação não pode ser desfeita."))return;
  verify(false);fail("");if(!await ctx.save("years",y,true))fail("save")
 };
 const entries=edit?.kind==="years"?r.entries:[];
 const stamp="Conferir com a secretaria";
 const warning=<Warn text={error==="save"?ctx.error||"Não foi possível salvar. Confira os campos.":error}/>;
 return <Dialog wide title={edit?labels[edit.kind]:"Histórico escolar"} subtitle={s.name+" · Matrícula "+s.registration+" · "+s.room} close={stop}>
 {!edit?<div className="ac-scroll ac-record">
 <div className="ac-tools"><button className="btn secondary" onClick={()=>begin("files",file)}><FileText size={16}/>Identificação e certificados</button>
 <button className="btn secondary" onClick={()=>begin("issuer",issuer)}><School size={16}/>Dados da escola</button></div>
 <section className="ac-doc">
 <div className="ac-export"><Field label="Documento em PDF"><select value={doc} onChange={e=>{choose(e.target.value);verify(false);fail("")}}>
 <option value="all">Histórico escolar completo</option><option value="18">Ficha 18 · Ensino Fundamental</option><option value="19">Ficha 19 · Ensino Médio</option></select></Field>
 <button className="btn primary" disabled={pending||ctx.busy||(!part&&!rows.length)} onClick={pdf}><Download size={16}/>{part&&(!verified||issues.length)?"Baixar prévia":"Baixar PDF"}</button></div>
 {part?<><p>Certificado de conclusão e histórico do {stages[part]}. {stamp}. A emissão exige validação e assinatura da escola.</p>
 {issues.length?<Warn text={"Prévia sem validade. Confira os seguintes dados — "+issues.join(", ")+"."}/>:<label className="ac-check"><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/>Conferi os documentos, as séries, os resultados e a conclusão desta etapa.</label>}</>:<p>O PDF reúne as séries salvas abaixo. Inclua o ano atual após conferir os diários.</p>}
 </section>
 {warning}
 <div className="ac-line"><h3>Trajetória escolar</h3><div className="ac-tools">
 {d.classes.some(c=>c.room===s.room)&&!years.some(y=>y.year===2027&&y.school===school&&y.stage===s.room.slice(-2)&&y.grade===s.room.slice(0,-3))&&<button className="btn secondary" onClick={()=>begin("years",importCourse(d,s))}>Importar diários de 2027</button>}
 <button className="btn primary" onClick={()=>begin("years",blankYear(s,2026))}><Plus size={16}/>Adicionar série</button></div></div>
 {!years.length&&<p className="ac-empty">Adicione as séries anteriores, inclusive as cursadas em outras escolas.</p>}
 {years.map(y=><div className="ac-year" key={y.id}><details><summary><b>{y.year} · {y.grade} · {y.stage}</b><small>{y.school} · {y.outcome}</small></summary>
 <p>{y.city} · {y.days??"—"} dias · {y.hours??"—"} h · Frequência {y.attendance==null?"—":format(y.attendance)+"%"}</p>
 {y.entries.map((x:any,i:number)=><p key={i}>{x.subject} · {x.score||"—"} · {x.hours||"—"} h · Faltas {x.absences||"—"}</p>)}<p>{y.notes}</p><small>{y.source}</small></details>
 <button className="icon-btn" aria-label={"Editar "+y.grade+" de "+y.year} onClick={()=>begin("years",y)}><Pencil size={16}/></button>
 <button disabled={ctx.busy} className="icon-btn danger" aria-label={"Excluir "+y.grade+" de "+y.year} onClick={()=>remove(y)}><Trash2 size={16}/></button></div>)}</div>:
 <form onSubmit={save}>
 <div className="ac-scroll"><div className="ac-grid">
 {edit.kind==="years"?<>
 <Field label="Ano letivo"><input type="number" value={r.year??""} min={1900} max={2027} required onChange={e=>patch("year",num(e.target.value))}/></Field>
 <Field label="Etapa"><select value={r.stage} onChange={e=>patch("stage",e.target.value)}>{Object.entries(stages).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
 <Field label="Série ou ano cursado"><input required type="text" list="ac-grade" placeholder="Ex. 5º ano" value={r.grade} maxLength={150} onChange={e=>patch("grade",e.target.value)}/><datalist id="ac-grade">{Array.from({length:r.stage==="EM"?3:9},(_,i)=><option key={i} value={i+1+"º ano"}/>)}</datalist></Field>
 <Field label="Resultado final"><select value={r.outcome} onChange={e=>patch("outcome",e.target.value)}>{choices.map(c=><option key={c}>{c}</option>)}</select></Field>
 {input("school","Estabelecimento de ensino",false,true,150)}{input("city","Município / UF")}
 <div className="ac-trio ac-span">{numeric("days","Dias letivos",366)}{numeric("hours","Carga horária (h)",9000,0.01)}{numeric("attendance","Frequência (%)",100,0.01)}</div>
 {input("source","Documento de origem ou referência",true)}
 {r.source.startsWith("Diários de 2027")&&<p className="ac-span">Cópia das médias anuais disponíveis e das faltas registradas. Notas incompletas ou sujeitas à recuperação final ficam em branco. Confira os resultados e a carga horária. Alterações posteriores nos diários não modificam esta cópia.</p>}
 <h3 className="ac-span">Componentes curriculares</h3>
 {entries.map((x:any,i:number)=><div className="ac-entry ac-span" key={i}>{[["subject","Disciplina"],["score","Nota ou conceito"],["hours","Horas"],["absences","Faltas"]].map(([k,l])=><Field label={l} key={k}><input required={k==="subject"} value={x[k]} maxLength={k==="subject"?150:k==="score"?40:20} onChange={e=>patch("entries",entries.map((v:any,j:number)=>j===i?{...v,[k]:e.target.value}:v))}/></Field>)}<button type="button" aria-label={"Remover componente "+(i+1)} className="icon-btn danger" onClick={()=>{if(!x.subject||confirm("Remover "+x.subject+" desta série?"))patch("entries",entries.filter((_:any,j:number)=>i!==j))}}><Trash2 size={16}/></button></div>)}
 <button className="btn secondary" type="button" onClick={()=>patch("entries",[...entries,emptyEntry()])}><Plus size={16}/>Adicionar disciplina</button>
 </>:edit.kind==="issuer"?<>
 <p className="ac-span">{school} · Estes dados serão usados nos documentos de todos os estudantes.</p>
 {input("address","Endereço completo",true)}{input("city","Município / UF")}{input("inep","Código INEP")}{input("cnpj","CNPJ")}{input("act","Ato autorizativo")}{input("principal","Direção · nome e registro")}{input("secretary","Secretaria · nome e registro")}
 </>:<>
 <p className="ac-span">Nome, matrícula e nascimento vêm do cadastro do aluno. Registre os dados conforme a documentação apresentada.</p>
 {input("identity","Documento e órgão expedidor")}{input("birthplace","Naturalidade / UF")}{input("nation","Nacionalidade")}{input("parents","Filiação")}
 {["ef","em"].map((key,i)=><React.Fragment key={key}><h3 className="ac-span">Ficha {18+i} · {stages[key.toUpperCase()]}</h3>
 {[["completion","Data da conclusão"],["book","Livro"],["sheet","Folha"],["number","Registro"]].map(([k,l])=><Field key={k} label={l}><input type={k==="completion"?"date":"text"} maxLength={300} value={r[key][k]} onChange={e=>patch(key,{...r[key],[k]:e.target.value})}/></Field>)}</React.Fragment>)}
 </>}
 {edit.kind!=="issuer"&&<Field label="Observações que constarão no documento" span><textarea rows={3} maxLength={4000} value={r.notes} onChange={e=>patch("notes",e.target.value)}/></Field>}
 </div></div>
 <footer>{warning}<button className="btn secondary" type="button" onClick={stop}>Voltar</button><button type="submit" className="btn primary" disabled={pending||ctx.busy}><Check size={16}/>Salvar {edit.kind==="years"?"série":"dados"}</button></footer>
 </form>}
 </Dialog>
}
