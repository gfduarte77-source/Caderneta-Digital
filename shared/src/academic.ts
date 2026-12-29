export const rooms = ["6º ano EF","7º ano EF","8º ano EF","9º ano EF","1º ano EM","2º ano EM","3º ano EM"];
export const terms=[1,2,3,4];
export const slots=["AV1","AV2","AV3"];
export const school="Colégio e Curso Opção";
export const roles:Record<string,string>={owner:"Administrador",coord:"Coordenação",teacher:"Professor(a)",student:"Aluno(a)",family:"Responsável"};
export const types=["members","classes","students","lessons","evaluations","notes","events","scores","settings","plans","years","files","issuer"] as const;
export type Kind=typeof types[number];
export type Row={id:string,version?:string,[key:string]:any};
export type State=Record<Kind,Row[]>;
export const blank=():State=>Object.fromEntries(types.map(k=>[k,[]])) as unknown as State;
export const format=(v:number|null|undefined)=>v==null?"—":v.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:2});
export const shortDate=(v:string)=>v?v.slice(0,10).split("-").reverse().join("/"):"—";
export const markKey=(term:number,slot:string)=>term+"-"+slot;
export function result(values:Record<string,number|undefined>={},waived:number[]=[]){
 const periods=terms.map(term=>{
  const av=slots.map(slot=>values[markKey(term,slot)]);
  const sum=av.every(v=>v!=null)?Math.round((av as number[]).reduce((n,v)=>n+v,0)*100):null;
  const avg=sum==null?null:sum/300;
  const needs=sum!==null&&sum<1800;
  const rec=needs?values[markKey(term,"REC")]:undefined;
  const pending=needs&&rec==null&&!waived.includes(term);
  const units=sum===null||pending?null:rec==null?sum*2:sum+Math.round(rec*100)*3;
  return {av,avg,rec,needs,pending,units,final:units==null?null:units/600};
 });
 const total=periods.every(p=>p.units!=null)?periods.reduce((n,p)=>n+p.units!,0):null;
 const annual=total===null?null:total/2400;
 const needsFinal=total!==null&&total<14400;
 const exam=needsFinal?values["5-FINAL"]:undefined;
 const status=annual==null?"Em andamento":!needsFinal?"Média atingida":exam==null?"Recuperação final":"Aguardando critério final";
 return {periods,annual,needsFinal,exam,status};
}
export function frequency(studentId:string,lessons:Row[],justified=false){
 const counts:Record<string,number>={P:0,F:0,FJ:0,A:0};
 for(const l of lessons){const v=l.attendance[studentId];if(v in counts)counts[v]+=l.count}
 const total=Object.values(counts).reduce((a,b)=>a+b,0),absent=counts.F+(justified?0:counts.FJ);
 return {P:counts.P,F:counts.F,FJ:counts.FJ,A:counts.A,total,absent,percent:total?(total-absent)*100/total:null};
}
