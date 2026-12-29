"use client";
import React,{useState,useEffect,useRef} from "react";
import {Bell,MessageCircle,Mail,X,AlertTriangle,Users,NotebookPen,Send,Inbox} from "lucide-react";
import {Row,shortDate,school} from "@caderneta/shared";

const routes=[
 ["internal","Observação interna","Visível à gestão e aos professores deste diário. Não gera alerta.",NotebookPen],
 ["team","Compartilhar com professores","Visível também aos professores de outras disciplinas desta sala. Não aparece no boletim.",Users],
 ["coord","Comunicar à coordenação","Cria uma pendência no sino da gestão. O registro continua neste diário.",Bell],
 ["urgent","Ocorrência urgente","Aparece no topo das pendências da gestão. Para atendimento imediato, contate a equipe diretamente.",AlertTriangle],
 ["family","Comunicar aos responsáveis","Após salvar, escolha o responsável e revise uma mensagem separada. O registro interno não é enviado.",Send]
] as const;
const route=(n:Row)=>routes.find(r=>r[0]===n.purpose)||routes[0];
const stages:Record<string,string>={new:"Nova",read:"Lida",following:"Em acompanhamento",resolved:"Resolvida"};
const routed=(n:Row)=>["urgent","coord"].includes(n.purpose);
type Transition=(n:Row,stage:string)=>Promise<boolean>;
export function Purpose({note,change}:{note:Row,change:(value:string)=>void}){
 const [key,,description,Icon]=route(note);
 return <div className={"widebox ob-purpose ob-"+key}>
 <label>Finalidade<select value={key} onChange={e=>change(e.target.value)}>{routes.map(([v,title])=><option value={v} key={v}>{title}</option>)}</select></label>
 <p><Icon size={17}/>{description}</p>
 {key==="family"&&!note.studentId&&<b>Selecione um aluno para continuar.</b>}
 {note.version&&note.stage&&note.stage!=="new"&&routed(note)&&<small>Editar o registro reabre a pendência.</small>}
 </div>;
}
function Status({n,transition,busy}:{n:Row,transition?:Transition,busy:boolean}){
 const stage=n.stage||"new";
 return <div className="ob-status">
 {transition?<label>Situação<select disabled={busy} aria-label="Situação da ocorrência" value={stage} onChange={e=>transition(n,e.target.value)}>
 {Object.entries(stages).map(([v,label])=><option key={v} value={v}>{v==="new"&&stage!=="new"?"Reabrir":label}</option>)}
 </select></label>:<b>{stages[stage]}</b>}
 {n.handledBy&&<small>{n.handledBy} · {new Date(n.handledAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</small>}
 </div>
}
function Sheet({title,children,close}:{title:string,children:React.ReactNode,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();const original=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{el.close();document.body.style.overflow=original}},[]);
 return <dialog ref={ref} className="ob-dialog" aria-label={title} onClick={e=>{if(e.target===e.currentTarget)close()}} onCancel={e=>{e.preventDefault();close()}}>
 <div className="ob-frame"><div className="ob-title"><h2>{title}</h2><button type="button" aria-label="Fechar" onClick={close} className="icon-btn"><X size={19}/></button></div>{children}</div></dialog>
}
type Context={notes:Row[],groups:Row[],student:(id:string)=>string,manager:boolean,transition:Transition,busy:boolean};
const byDate=(a:Row,b:Row)=>(b.updated||b.date).localeCompare(a.updated||a.date);
export function Alerts({ctx,refresh,stale}:{ctx:Context,refresh:()=>void,stale:boolean}){
 const [open,show]=useState(false),[done,filter]=useState(false),[error,fail]=useState(false);
 const all=ctx.notes.filter(routed),pending=all.filter(n=>n.stage!=="resolved");
 const urgent=pending.filter(n=>n.purpose==="urgent").length;
 const list=all.filter(n=>(n.stage==="resolved")===done).sort((a,b)=>Number(b.purpose==="urgent")-Number(a.purpose==="urgent")||byDate(a,b));
 const count=pending.length;
 const transition:Transition=async(n,stage)=>{fail(false);const ok=await ctx.transition(n,stage);if(!ok){fail(true);refresh()}return ok};
 return <><button className={"ob-bell"+(urgent?" ob-hot":"")} type="button" aria-label={"Notificações · "+count+(count===1?" pendente":" pendentes")} title={"Notificações · "+count+(count===1?" pendente":" pendentes")} onClick={()=>{filter(false);show(true);fail(false);refresh()}}>
 <Bell size={20}/>{count>0&&<span>{count>99?"99+":count}</span>}</button>
 {open&&<Sheet title="Notificações da coordenação" close={()=>show(false)}>
 <div className="ob-filter"><button aria-pressed={!done} onClick={()=>filter(false)}>Pendentes ({count})</button><button aria-pressed={done} onClick={()=>filter(true)}>Resolvidas ({all.length-count})</button></div>
 <div className="ob-scroll" key={String(done)}>
 {error&&<p role="alert">Não foi possível atualizar a situação. Confira o registro e tente novamente.</p>}
 {stale&&<p role="alert">Sem atualização recente. <button className="text-btn" onClick={refresh}>Tentar novamente</button></p>}
 {!done&&<p className="ob-help">Ocorrências lidas ou em acompanhamento ficam pendentes até a resolução.</p>}
 {!list.length&&<div className="ob-zero"><Inbox size={26}/>{done?"Nenhuma ocorrência resolvida.":"Nenhuma pendência no momento."}</div>}
 {list.map(n=>{const c=ctx.groups.find(x=>x.id===n.classId);return <article className={"ob-item ob-"+n.purpose} key={n.id}>
 <div className="ob-meta"><b>{n.purpose==="urgent"?"Urgente":"Coordenação"}</b><span>{n.category} · {shortDate(n.date)}</span></div>
 <h3>{n.studentId?ctx.student(n.studentId):"Toda a turma"}</h3>
 <small>{c&&c.room+" · "+c.subject}{n.author&&" · "+n.author}</small>
 <p>{n.body}</p><Status n={n} transition={transition} busy={ctx.busy}/>
 </article>})}</div></Sheet>}
 </>
}

export function History({ctx,selected,query,actions,contact,empty,inbox}:{inbox:boolean,ctx:Context,selected:string,query:string,actions:(n:Row)=>React.ReactNode,contact:(n:Row)=>void,empty:React.ReactNode}){
 const group=ctx.groups.find(g=>g.id===selected);
 const visible=inbox&&ctx.manager?ctx.notes.filter(routed):ctx.notes.filter(n=>n.classId===selected||(n.purpose==="team"&&group&&ctx.groups.some(g=>g.id===n.classId&&g.room===group.room))||(n.sharedRoom&&n.sharedRoom===group?.room));
 const list=visible.filter(n=>[ctx.student(n.studentId),n.category,n.body,n.author,route(n)[1],stages[n.stage],ctx.groups.find(g=>g.id===n.classId)?.room,ctx.groups.find(g=>g.id===n.classId)?.subject].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)||byDate(a,b));
 if(!visible.length)return <>{empty}</>;
 return <div className="notes-list">
 {!list.length&&<p>Nenhuma observação corresponde à busca.</p>}
 {list.map(n=>{
 const elsewhere=inbox||n.classId!==selected;
 const subject=n.sourceSubject||ctx.groups.find(g=>g.id===n.classId)?.subject;
 return <article className={"ob-item ob-"+(n.purpose||"internal")} key={n.id}>
 <div className="ob-meta"><b>{route(n)[1]}</b><span>{n.category} · {shortDate(n.date)}</span>{!elsewhere&&actions(n)}</div>
 <h3>{n.studentId?ctx.student(n.studentId):"Toda a turma"}</h3>
 <small>{inbox&&ctx.groups.find(g=>g.id===n.classId)?.room+" · "}{subject}{n.author&&" · "+n.author}{!inbox&&elsewhere&&" · Compartilhada nesta sala"}</small>
 <p>{n.body}</p>
 {routed(n)&&<Status n={n} transition={ctx.manager?ctx.transition:undefined} busy={ctx.busy}/>}
 {n.purpose==="family"&&<button className="btn secondary" onClick={()=>contact(n)}><Send size={16}/>Preparar mensagem</button>}
 </article>})}</div>
}

type Parent={name:string,phone:string,email:string};
export function Compose({name,subject,load,close}:{name:string,subject:string,load:()=>Promise<Parent[]>,close:()=>void}){
 const [list,set]=useState<Parent[]>([]),[index,choose]=useState(0),[error,fail]=useState(""),[ready,finish]=useState(false),[preview,show]=useState(false);
 const [body,change]=useState("Olá! Gostaria de conversar sobre o acompanhamento de "+name+" em "+subject+". Podemos combinar um horário?\n\n"+school);
 useEffect(()=>{let active=true;load().then(v=>{if(active)set(v)}).catch(e=>{if(active)fail(e.message)}).finally(()=>{if(active)finish(true)});return()=>{active=false}},[]);
 const p=list[index],digits=(p?.phone||"").replace(/\D/g,"");
 const number=(digits.length===10||digits.length===11)&&!p?.phone?.trim().startsWith("+")?"55"+digits:digits;
 const valid=number.length>=10&&number.length<=15;
 const link=(label:string,url:string,icon:React.ReactNode)=>
 <a className="btn primary" href={url} target="_blank" rel="noopener noreferrer">{icon}{label}</a>;
 return <Sheet title="Comunicar aos responsáveis" close={close}><div className="ob-scroll ob-compose">
 <p className="ob-help">O texto da observação fica na escola. O envio é manual, pelo aplicativo escolhido.</p>
 <h3>{name} · {subject}</h3>
 {!ready?<p>Consultando responsáveis…</p>:error?<p role="alert">{error}</p>:!p?<p>Nenhum responsável cadastrado. Atualize a ficha do aluno ou procure a coordenação.</p>:<>
 <label>Responsável<select value={index} disabled={preview} onChange={e=>choose(Number(e.target.value))}>{list.map((item,i)=><option key={i} value={i}>{item.name}</option>)}</select></label>
 <p>{[p.phone,p.email].filter(Boolean).join(" · ")}</p>
 {!valid&&!p.email?<p>Faltam dados para contato. Confira o telefone com DDD ou o e-mail no cadastro.</p>:!preview?<>
 <label>Mensagem à família<textarea rows={5} value={body} maxLength={1200} onChange={e=>change(e.target.value)}/></label>
 <button className="btn primary" disabled={!body.trim()} onClick={()=>show(true)}>Revisar mensagem</button></>:<>
 <div className="ob-preview">{body}</div>
 <div className="ob-send"><button className="btn secondary" onClick={()=>show(false)}>Editar</button>
 {valid&&link("WhatsApp","https://wa.me/"+number+"?text="+encodeURIComponent(body),<MessageCircle size={16}/>)}
 {p.email&&link("E-mail","mailto:"+encodeURIComponent(p.email).replace("%40","@")+"?subject="+encodeURIComponent("Acompanhamento escolar · "+school)+"&body="+encodeURIComponent(body),<Mail size={16}/>)}</div>
 </>}</>}
 </div></Sheet>
}
