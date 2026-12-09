import type { ServiceRecord } from "../types";
export function formatDate(value?: string | null) {
  if (!value) return "—";
  const date =
    value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR").format(date);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
}

export function currencyFromCents(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function getPlatformLabel() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("android")) return "Android";
  if (ua.includes("iphone") || ua.includes("ipad")) return "iOS/iPadOS";
  if (ua.includes("windows")) return "Windows";
  if (ua.includes("mac")) return "macOS";
  return "Navegador web";
}

export function technicalNumber(value: string) {
  const s=value.trim();
  if(s==='')return null;
  if(!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s))return NaN;
  const n=Number(s.replace(',','.'));
  return Number.isFinite(n)?n:NaN;
}
export function phaseStatistics(values: string[]) {
  if(values.length!==3)return null;
  const numbers=values.map(technicalNumber);
  if(!numbers.every((n): n is number => n!==null&&Number.isFinite(n)&&n>=0))return null;
  const mean=numbers[0]/3+numbers[1]/3+numbers[2]/3;
  const maximumDeviation=mean>0?Math.max(...numbers.map(n=>Math.abs(n-mean)/mean*100)):null;
  return {mean,maximumDeviation};
}
export function technicalIssues(record: ServiceRecord): {step: number; message: string}[] {
  const issues: {step: number; message: string}[]=[];
  const check=(raw: string,label: string,step: number,positive=false,allowNegative=false)=>{
    const n=technicalNumber(raw);
    if(n!==null&&(!Number.isFinite(n)||(!allowNegative&&(positive?n<=0:n<0))))issues.push({step,message:label+': informe um número '+(positive?'positivo':allowNegative?'válido':'não negativo')+'.'});
  };
  check(record.equipment.powerKva,'Potência nominal',1,true);
  check(record.equipment.hourmeter,'Horímetro',1);
  const m=record.measurements;
  const fields=[['voltageL1L2','Tensão L1–L2'],['voltageL2L3','Tensão L2–L3'],['voltageL3L1','Tensão L3–L1'],['currentL1','Corrente L1'],['currentL2','Corrente L2'],['currentL3','Corrente L3'],['frequency','Frequência'],['batteryVoltage','Tensão da bateria'],['rpm','Rotação'],['loadPercent','Carga']] as const;
  for(const [key,label] of fields)check(m[key],label,3);
  check(m.coolantTemperature,'Temperatura',3,false,true);
  if(m.oilPressure.trim()&&!/^\+?(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*(?:bar|kpa|mpa|psi|kgf\/cm[²2])$/i.test(m.oilPressure.trim()))issues.push({step:3,message:'Pressão do óleo: informe valor não negativo e unidade (bar, kPa, MPa, psi ou kgf/cm²).'});
  const q=record.qta;
  const times=[['startDelaySeconds','Atraso de partida'],['transferSeconds','Tempo de transferência'],['returnSeconds','Tempo de retorno']] as const;
  for(const [key,label] of times)check(q[key],label,4);
  if(q.result==='approved'&&(!q.automaticMode||!q.automaticStart||!q.transferToGenerator||!q.returnToUtility||!q.cooldownPerformed||times.some(([key])=>technicalNumber(q[key])===null)))issues.push({step:4,message:'QTA: aprovação exige registro do ciclo automático completo e tempos medidos. Caso não seja aplicável, registre Requer atenção ou Não testado e justifique.'});
  if(q.result==='attention'&&!q.notes.trim())issues.push({step:4,message:'QTA: descreva a condição que requer atenção.'});
  return issues;
}
