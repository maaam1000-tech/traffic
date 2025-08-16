
function getApiBase(){ return localStorage.getItem('API_BASE')||'' }
function setApiBase(v){ localStorage.setItem('API_BASE', v.trim()); updateApiBadge(); }
function updateApiBadge(){
  const b = document.getElementById('api-badge');
  const v = getApiBase();
  b.textContent = v? v : 'غير متصل';
  b.className = 'small ' + (v? 'ok' : 'err');
}
async function loadJSON(path){const r=await fetch(path);return await r.json()}
function toCSV(rows){const header=['الهوية','الاسم','الفرع','التاريخ','الدخول','الخروج','الحالة'];const lines=[header.join(',')].concat(rows.map(r=>[r.national_id,r.name,r.branch,r.date,r.check_in||'',r.check_out||'',r.status||''].join(',')));return lines.join('\n')}
function downloadCSV(rows){const blob=new Blob([toCSV(rows)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='attendance.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1000)}
function renderRows(rows){const tb=document.getElementById('att-body');tb.innerHTML='';for(const r of rows){const tr=document.createElement('tr');tr.innerHTML=`<td>${r.national_id}</td><td>${r.name}</td><td>${r.branch}</td><td>${r.date}</td><td>${r.check_in||''}</td><td>${r.check_out||''}</td><td>${(r.status||'').includes('خارج')?'<span class="badge warn">خارج</span>':'<span class="badge ok">داخل</span>'}</td>`;tb.appendChild(tr)}}
async function api(path, method='GET', body) {
  const base=getApiBase(); if(!base) throw new Error('لم يتم تعيين رابط الـ API بعد');
  const r = await fetch(base+path, {
    method,
    headers:{'Content-Type':'application/json','Authorization': localStorage.getItem('TOKEN')? 'Bearer '+localStorage.getItem('TOKEN'):''},
    body: body? JSON.stringify(body): undefined
  });
  const j = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error||('HTTP '+r.status));
  return j;
}
async function getGPS(){return new Promise((res,rej)=>navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude}), e=>rej(e), {enableHighAccuracy:true,timeout:8000}))}
function faceVectorFromCanvas(c){
  const w=16,h=16; const t=document.createElement('canvas'); t.width=w; t.height=h; const k=t.getContext('2d'); k.drawImage(c,0,0,w,h);
  const d=k.getImageData(0,0,w,h).data; const v=[]; for(let i=0;i<d.length;i+=4){ v.push(((d[i]+d[i+1]+d[i+2])/3)/255) } return v;
}
async function capture(){const v=document.getElementById('vid'); const c=document.getElementById('snap'); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext('2d').drawImage(v,0,0); return c;}
document.addEventListener('DOMContentLoaded', async ()=>{
  updateApiBadge();
  document.getElementById('api-save').onclick = ()=> setApiBase(document.getElementById('api').value);
  document.getElementById('api-ping').onclick = async ()=>{ try{ const j=await api('/api/health'); alert('نجح الاتصال: '+JSON.stringify(j)); }catch(e){ alert('فشل الاتصال: '+e.message); }};
  try{ const s=await navigator.mediaDevices.getUserMedia({video:true,audio:false}); document.getElementById('vid').srcObject=s; }catch(e){ console.warn('camera error',e) }
  document.getElementById('btn-enroll').onclick = async ()=>{
    const ni=document.getElementById('en-national').value.trim(); const nm=document.getElementById('en-name').value.trim(); const out=document.getElementById('en-status');
    try{ const c=await capture(); const vec=faceVectorFromCanvas(c); await api('/api/enroll','POST',{national_id:ni,name:nm,embedding:vec}); out.textContent='تم التسجيل ✓'; }
    catch(e){ out.textContent='خطأ: '+e.message; }
  };
  document.getElementById('btn-login').onclick = async ()=>{
    const ni=document.getElementById('lo-national').value.trim(); const out=document.getElementById('login-status');
    try{ const c=await capture(); const vec=faceVectorFromCanvas(c); const v=await api('/api/verify','POST',{national_id:ni,embedding:vec}); localStorage.setItem('TOKEN', v.token);
      const gps=await getGPS(); await api('/api/attendance/check-in','POST',{lat:gps.lat,lng:gps.lng}); out.textContent='تم تسجيل الدخول ✓ (داخل النطاق)';
    }catch(e){ out.textContent='خطأ: '+e.message; }
  };
  document.getElementById('btn-logout').onclick = async ()=>{
    const out=document.getElementById('login-status');
    try{ const gps=await getGPS(); await api('/api/attendance/check-out','POST',{lat:gps.lat,lng:gps.lng}); out.textContent='تم تسجيل الخروج ✓'; }
    catch(e){ out.textContent='خطأ: '+e.message; }
  };
  try{ const demo = await loadJSON('data/attendance.json'); renderRows(demo); }catch(e){}
});
