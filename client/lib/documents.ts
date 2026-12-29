import {Row,school,shortDate,format} from "@caderneta/shared";
export const stages:Record<string,string>={EF:"Ensino Fundamental",EM:"Ensino Médio",EI:"Educação Infantil",Outro:"Outra etapa"};
export const sortedYears=(records:Row[])=>records.slice().sort((a,b)=>a.year-b.year||a.grade.localeCompare(b.grade,"pt-BR",{numeric:true}));
export const defaultCertificate=()=>({completion:"",book:"",sheet:"",number:""});
const filled=(value:any)=>String(value??"").trim().length>0;
export function certificateCheck(part:string,rows:Row[],s:Row,file:Row,issuer:Row){
 const missing:string[]=[],record=file[part.toLowerCase()];
 const n=part==="EF"?9:3;
 const successful=rows.filter(y=>y.stage===part&&["Aprovado","Concluído","Equivalência"].includes(y.outcome));
 const grades=Array.from({length:n},(_,i)=>i+1);
 const approved=(grade:number)=>successful.filter(y=>Number(y.grade.match(/\d+/)?.[0])===grade).at(-1);
 const absent=grades.filter(i=>!approved(i));
 if(absent.length)missing.push("aprovação ou equivalência em "+absent.map(i=>i+"º").join(", "));
 if(!s.birth||!file.birthplace.trim()||!file.parents.trim())missing.push("nascimento, naturalidade e filiação");
 if(![issuer.address,issuer.city,issuer.act,issuer.principal,issuer.secretary].every(filled))missing.push("dados da escola, ato autorizativo e signatários");
 if(!record||![record.completion,record.number,record.book,record.sheet].every(filled))missing.push("conclusão, livro, folha e registro");
 if(record?.completion&&(record.completion>localDay()||successful.some(y=>Number(record.completion.slice(0,4))<y.year)))missing.push("data de conclusão válida");
 if(successful.some(y=>!filled(y.city)||!y.hours||!y.days||y.attendance==null||!y.entries.length||y.entries.some((x:any)=>!filled(x.score)||!filled(x.hours))))missing.push("local, dias, frequência, cargas horárias e resultados por componente");
 return missing
}
const localDay=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Recife"}).format(new Date());
type Info={student:Row,rows:Row[],issuer:Row,file:Row,part:string,confirmed:boolean};
export async function makeDocument({student:s,rows,issuer:i,file:f,part,confirmed}:Info){
 const {PDFDocument,StandardFonts,rgb}=await import("pdf-lib");
 const doc=await PDFDocument.create(),normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const brand=await fetch("/opcao-marca.jpg").then(async res=>{
  if(!res.ok)throw new Error("Marca indisponível");
  return doc.embedJpg(await res.arrayBuffer())
 }).catch(()=>null);
 const W=595.28,H=841.89,left=42,full=W-left*2;
 const ink=rgb(.09,.18,.32),accent=rgb(31/255,54/255,123/255),muted=rgb(.29,.37,.49),line=rgb(.82,.86,.91),tint=rgb(.93,.96,.99),red=rgb(.67,.13,.15);
 const number=part==="EF"?"18":"19",heading=part?"Ficha "+number+"  /  "+stages[part]:"Histórico escolar completo";
 rows=sortedYears(rows.filter(r=>!part||r.stage===part));
 const preview=!!part&&(!confirmed||certificateCheck(part,rows,s,f,i).length>0);
 const stamp=preview?"PRÉVIA  /  SEM VALIDADE":"PARA CONFERÊNCIA E ASSINATURA";
 const issued=shortDate(localDay());
 doc.setTitle(heading+" - "+s.name);doc.setAuthor(school);
 let page:ReturnType<typeof doc.addPage>,y=0,section="Histórico escolar";
 const plain=(text:any)=>String(text??"").normalize("NFC").replace(/[\t\u00a0]/g," ").replace(/[\r\u0000-\u0008\u000b-\u001f]/g,"").replace(/\u2011/g,"-").trim()||"—";
 const width=(s:string,size:number,b=false)=>(b?bold:normal).widthOfTextAtSize(s,size);
 function wrap(text:any,w:number,size:number,b=false){
  const out:string[]=[];
  for(const paragraph of plain(text).split("\n")){
   let row="";
   for(let word of paragraph.trim().split(/\s+/)){
    if(row&&width(row+" "+word,size,b)>w){out.push(row);row=""}
    if(width(word,size,b)>w){let piece="";for(const c of word){if(width(piece+c,size,b)>w){out.push(piece);piece=""}piece+=c}word=piece}
    row+=(row?" ":"")+word
   }out.push(row)
  }return out
 }
 function text(value:string,x:number,top:number,size=10,b=false,color=ink){page.drawText(value,{x,y:H-top-size,font:b?bold:normal,size,color})}
 function rule(top:number,x=left,w=full){page.drawLine({start:{x,y:H-top},end:{x:x+w,y:H-top},color:line,thickness:.8})}
 function box(top:number,h:number){page.drawRectangle({x:left,y:H-top-h,width:full,height:h,color:tint})}
 function start(){
  page=doc.addPage([W,H]);
  const x=brand?left+87:left;
  if(brand)page.drawImage(brand,{x:left,y:H-86,width:74,height:74*brand.height/brand.width});
  text(school,x,40,15,true,accent);
  text(heading,x,64,10,true,ink);
  text(stamp,W-left-width(stamp,8,true),45,8,true,preview?red:muted);
  page.drawRectangle({x:left,y:H-98,width:full,height:2.5,color:accent});
  page.drawRectangle({x:left,y:H-98,width:full*.24,height:2.5,color:rgb(254/255,196/255,11/255)});
  page.drawRectangle({x:left,y:H-98,width:full*.09,height:2.5,color:rgb(238/255,30/255,37/255)});
  y=111;
  const tag=s.name+"   /   Matrícula "+s.registration;
  for(const l of wrap(tag,full,9,true)){text(l,left,y,9,true);y+=12}y+=9;
 }
 function ensure(h:number){if(y+h>759){start();for(const l of wrap(section+"  /  continuação",full,11,true)){text(l,left,y,11,true,accent);y+=15}y+=8}}
 function paragraph(value:any,size=10,b=false,color=ink,gap=6){
  for(const l of wrap(value,full,size,b)){ensure(size+5);text(l,left,y,size,b,color);y+=size+5}y+=gap
 }
 function headingLine(label:string){ensure(55);paragraph(label,14,true,accent,6)}
 function details(){
  paragraph([i.address,i.city,i.inep&&"INEP "+i.inep,i.cnpj&&"CNPJ "+i.cnpj].filter(Boolean).join("   /   ")||"Dados da instituição a completar",9,false,muted);
  paragraph("Ato autorizativo · "+plain(i.act),9,false,muted);
  paragraph("Nascimento · "+shortDate(s.birth)+"     Naturalidade · "+plain(f.birthplace)+"     Nacionalidade · "+plain(f.nation),10);
  paragraph("Filiação · "+plain(f.parents)+"     Documento · "+plain(f.identity),10);
 }
 function signatures(){
  const parts=[i.secretary,i.principal].map(v=>v?wrap(v,full/2-18,9):[]);
  const height=67+Math.max(...parts.map(p=>p.length))*12;
  ensure(height);y+=31;
  for(const col of [0,1]){
   const x=left+col*(full/2+10);rule(y,x,full/2-12);
   text(col?"Direção":"Secretaria escolar",x,y+6,10,true);
   parts[col].forEach((v,j)=>text(v,x,y+22+12*j,9))
  }y+=height-31
 }
 if(part){
  section="Certificado de conclusão";start();headingLine(section);details();y+=12;
  const c=f[part.toLowerCase()]||defaultCertificate();
  if(preview)paragraph("Modelo para conferência. A conclusão não está certificada. A secretaria deve verificar os registros antes da emissão.",12,true,red,12);
  else paragraph("O "+school+" certifica que "+s.name+" concluiu o "+stages[part]+" em "+shortDate(c.completion)+", conforme os registros escolares e o histórico que acompanha este certificado.",13,false,ink,16);
  paragraph(stages[part]+"   /   Data de conclusão · "+shortDate(c.completion),11,true);
  paragraph("Registro · "+plain(c.number)+"     Livro · "+plain(c.book)+"     Folha · "+plain(c.sheet));
  paragraph("Local e data · "+plain(i.city)+", "+issued);
  if(preview)paragraph("Pendências · "+(certificateCheck(part,rows,s,f,i).join(", ")||"conferência pela secretaria"),10,false,muted);
  signatures()
 }
 section="Histórico escolar";start();headingLine(section);details();
 if(f.notes)paragraph(f.notes);
 if(!rows.length)paragraph("Nenhuma série registrada para esta etapa.",11,true,muted);
 const columns=[240,115,78,full-433];
 function tableHead(){
  box(y,21);let x=left;
  ["Componente curricular","Nota ou conceito","Horas","Faltas"].forEach((v,j)=>{text(v,x+7,y+5,9,true,accent);x+=columns[j]});y+=21;
 }
 for(const item of rows){
  section=item.year+" · "+item.grade+" · "+(stages[item.stage]||item.stage);
  ensure(132);y+=8;rule(y);y+=10;paragraph(section,12,true,accent,4);
  paragraph(item.school+"   /   "+plain(item.city),10,true,ink,3);
  paragraph("Resultado · "+item.outcome+"     Dias letivos · "+plain(item.days)+"     Carga horária · "+plain(item.hours)+" h     Frequência · "+(item.attendance==null?"—":format(item.attendance)+"%"),9,false,muted);
  if(item.entries.length){
   ensure(50);tableHead();
   for(const x of item.entries){
    const lines=[x.subject,x.score,x.hours,x.absences].map((v,j)=>wrap(v,columns[j]-14,9));
    const h=Math.max(...lines.map(a=>a.length))*12+8;
    if(y+h>759){ensure(h+22);tableHead()}
    let pos=left;
    lines.forEach((a,j)=>{a.forEach((v,k)=>text(v,pos+7,y+4+12*k,9));pos+=columns[j]});
    y+=h;rule(y)
   }y+=6
  }else paragraph("Componentes curriculares não informados.",9,false,muted);
  if(item.source)paragraph("Origem · "+item.source,9,false,muted);
  if(item.notes)paragraph(item.notes);
 }
 signatures();
 const pages=doc.getPages();pages.forEach((p,j)=>{
  page=p;rule(778);text(stamp,left,789,8,true,preview?red:muted);
  const label=issued+"      /      "+(j+1)+" de "+pages.length;text(label,W-left-width(label,9),788,9,false,muted);
 });
 return doc.save()
}
