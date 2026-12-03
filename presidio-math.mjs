// Indicative allocation of a uniform monthly share over the POA service dates.
// It is not a recorded daily duration or a staffing/shift assignment.
export function dailyPresidio(annualHours,calendar,month){
 if(!Number.isFinite(annualHours)||annualHours<0||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return null;
 if(typeof calendar!=='string'||!/^\s*\d{1,2}(?:\s*,\s*\d{1,2})*\s*$/.test(calendar))return null;
 const dates=[...new Set(calendar.split(',').map(x=>Number(x.trim())))];
 const lastDay=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
 if(!dates.length||dates.some(d=>d<1||d>lastDay))return null;
 const monthly=annualHours/12;
 return {days:dates.length,monthly,daily:monthly/dates.length};
}
