"use strict";
/* ================= konstanta & state ================= */
var LEVELS = [
  {level:1, name:"Ringan",       dasar:46},
  {level:2, name:"Standar",      dasar:54},
  {level:3, name:"Kuat",         dasar:62},
  {level:4, name:"Sangat Kuat",  dasar:70},
  {level:5, name:"Maksimal",     dasar:78}
];
var BINS = [
  {label:"<60",   test:function(v){return v<60;}},
  {label:"60–69", test:function(v){return v>=60&&v<70;}},
  {label:"70–75", test:function(v){return v>=70&&v<76;}},
  {label:"76–80", test:function(v){return v>=76&&v<81;}},
  {label:"81–85", test:function(v){return v>=81&&v<86;}},
  {label:"86–90", test:function(v){return v>=86&&v<91;}},
  {label:"91–95", test:function(v){return v>=91&&v<96;}},
  {label:"96–100",test:function(v){return v>=96&&v<=100;}}
];
var STORE_KEY = "mahe-konversi-nilai-v1";
var THEME_STYLE = "emerald-brass-3d-v1";
var SAMPLE = [
  ["Andi Pratama (contoh)",32],["Budi Santoso (contoh)",45],["Citra Lestari (contoh)",52],
  ["Dewi Anggraini (contoh)",58],["Eko Prasetyo (contoh)",64],["Fitri Rahmawati (contoh)",70],
  ["Gilang Ramadhan (contoh)",76],["Hana Kusuma (contoh)",83],["Ilham Saputra (contoh)",90],
  ["Jihan Aulia (contoh)",97]
];
function uid(){return "id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);}
function defaultParams(){return {level:2,min:76,max:100,kkm:75,decimal:"auto"};}
function newSession(name){
  return {id:uid(), name:name||"Sesi 1", autoName:!name,
    identity:{mapel:"",kelas:"",semester:""}, params:defaultParams(), rows:[], sample:false};
}
var state = {sessions:[newSession()], activeId:null,
  theme:document.documentElement.dataset.theme==="light" ? "light" : "dark"};
var themeChosen = false;
state.activeId = state.sessions[0].id;
var simValue = 50, warningDismissed = false, chartOpen = true;
var undoStack = [], redoStack = [], lastHistoryAt = 0, lastHistoryLabel = "";

function active(){
  for (var i=0;i<state.sessions.length;i++) if (state.sessions[i].id===state.activeId) return state.sessions[i];
  return state.sessions[0];
}
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){
  return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}

/* ================= penyimpanan lokal ================= */
function save(){
  try{
    localStorage.setItem(STORE_KEY, JSON.stringify({
      sessions:state.sessions, activeId:state.activeId, theme:state.theme,
      themeChosen:themeChosen,
      themeStyle:THEME_STYLE, savedAt:Date.now()
    }));
    var t = new Date();
    $("savedText").textContent = "Tersimpan otomatis di browser ini • " +
      t.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}).replace(/:/g,".");
  }catch(e){
    $("savedText").textContent = "Penyimpanan lokal tidak tersedia di browser ini";
  }
}
function sanitizeSession(raw, idx){
  if (!raw || typeof raw!=="object" || !Array.isArray(raw.rows)) return null;
  var s = newSession(typeof raw.name==="string"&&raw.name.trim()?raw.name.trim():"Sesi "+(idx+1));
  s.id = typeof raw.id==="string"&&raw.id ? raw.id : uid();
  s.autoName = raw.autoName!==false && !(typeof raw.name==="string"&&raw.name.trim()&&raw.autoName===false);
  var idn = raw.identity||{};
  s.identity = {mapel:String(idn.mapel||""), kelas:String(idn.kelas||""), semester:String(idn.semester||"")};
  var p = raw.params||{};
  s.params = {
    level: LEVELS.some(function(l){return l.level===p.level;}) ? p.level : 2,
    min: isNumIn(p.min,0,100)?p.min:76,
    max: isNumIn(p.max,0,100)?p.max:100,
    kkm: isNumIn(p.kkm,0,100)?p.kkm:75,
    decimal: ["auto","0","2"].indexOf(p.decimal)>=0 ? p.decimal : "auto"
  };
  if (s.params.min>s.params.max){s.params.min=76;s.params.max=100;}
  s.rows = raw.rows.filter(function(r){return r&&typeof r==="object";}).map(function(r){
    return {id:typeof r.id==="string"&&r.id?r.id:uid(),
            name:String(r.name==null?"":r.name),
            score:String(r.score==null?"":r.score)};
  });
  s.sample = raw.sample===true;
  return s;
}
function isNumIn(v,a,b){return typeof v==="number"&&isFinite(v)&&v>=a&&v<=b;}
function load(){
  try{
    var raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    var data = JSON.parse(raw);
    if (!data || !Array.isArray(data.sessions) || !data.sessions.length) return;
    var sessions = data.sessions.map(sanitizeSession).filter(Boolean);
    if (!sessions.length) return;
    state.sessions = sessions;
    state.activeId = sessions.some(function(s){return s.id===data.activeId;}) ? data.activeId : sessions[0].id;
    /* Hanya pilihan tema eksplisit yang dipertahankan; tanpa itu tema
       mengikuti pengaturan sistem (termasuk simpanan lama yang belum
       pernah memilih tema secara eksplisit). */
    if (data.themeStyle===THEME_STYLE && data.themeChosen===true &&
        (data.theme==="light"||data.theme==="dark")){
      state.theme = data.theme; themeChosen = true;
    }
  }catch(e){/* data rusak: mulai bersih, jangan menimpa diam-diam */}
}

/* ================= undo / redo ================= */
function snapshot(){return JSON.stringify({sessions:state.sessions,activeId:state.activeId});}
function pushHistory(label, force){
  var now = Date.now();
  if (!force && label===lastHistoryLabel && now-lastHistoryAt<1000) return;
  undoStack.push(snapshot());
  if (undoStack.length>60) undoStack.shift();
  redoStack = [];
  lastHistoryAt = now; lastHistoryLabel = label;
  renderUndoButtons();
}
function restoreSnapshot(json){
  var data = JSON.parse(json);
  state.sessions = data.sessions; state.activeId = data.activeId;
  warningDismissed = false;
  save(); renderAll();
}
function doUndo(){
  if (!undoStack.length) return;
  redoStack.push(snapshot());
  restoreSnapshot(undoStack.pop());
  renderUndoButtons(); toast("Aksi terakhir diurungkan.");
}
function doRedo(){
  if (!redoStack.length) return;
  undoStack.push(snapshot());
  restoreSnapshot(redoStack.pop());
  renderUndoButtons(); toast("Aksi diulangi.");
}
function renderUndoButtons(){
  $("btnUndo").disabled = !undoStack.length;
  $("btnRedo").disabled = !redoStack.length;
}

/* ================= hitungan ================= */
function parseScore(str){
  if (typeof str==="number") return isFinite(str)?str:NaN;
  var s = String(str==null?"":str).trim().replace(/\s+/g,"");
  if (!s) return NaN;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g,"").replace(",",".");
  else s = s.replace(",",".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}
function scoreValid(v){return isFinite(v)&&v>=0&&v<=100;}
function levelInfo(level){
  for (var i=0;i<LEVELS.length;i++) if (LEVELS[i].level===level) return LEVELS[i];
  return LEVELS[1];
}
function compute(score, params){
  var dasar = levelInfo(params.level).dasar;
  var raw = dasar + score*(100-dasar)/100;
  var final = Math.min(params.max, Math.max(params.min, raw));
  var status = raw < params.min-1e-9 ? "min" : (raw > params.max+1e-9 ? "max" : "normal");
  return {raw:raw, final:final, gain:final-score, status:status};
}
function roundForMode(v, mode){
  if (mode==="0") return Math.round(v);
  return Math.round(v*100)/100;
}
function fmt(v, mode){
  if (!isFinite(v)) return "—";
  mode = mode || active().params.decimal;
  var r = roundForMode(v, mode);
  var s = mode==="2" ? r.toFixed(2) : (mode==="0" ? String(r) : String(r));
  return s.replace(".",",");
}
function fmtAuto(v){return fmt(v,"auto");}
function statusLabel(st){return st==="min"?"Min • Terdongkrak":st==="max"?"Max • Dibatasi":"Normal";}
function rowInfo(row, params){
  var score = parseScore(row.score);
  var nameOk = row.name.trim().length>0;
  var scoreOk = scoreValid(score);
  var c = scoreOk ? compute(score, params) : null;
  return {row:row, score:score, nameOk:nameOk, scoreOk:scoreOk,
          valid:nameOk&&scoreOk, calc:c};
}
function validInfos(session){
  return session.rows.map(function(r){return rowInfo(r,session.params);})
                     .filter(function(i){return i.valid;});
}
function duplicateNames(session){
  var counts = {}, dups = {};
  session.rows.forEach(function(r){
    var k = r.name.trim().toLowerCase().replace(/\s+/g," ");
    if (k) counts[k] = (counts[k]||0)+1;
  });
  Object.keys(counts).forEach(function(k){if (counts[k]>1) dups[k]=true;});
  return dups;
}

/* ================= toast & modal ================= */
var toastTimer = null;
function toast(msg, isError){
  var t = $("toast");
  t.textContent = msg;
  t.className = "toast show"+(isError?" err":"");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){t.className="toast";}, isError?5200:3400);
}
var modalResolve = null;
function showModal(title, msg, okText, hideCancel){
  return new Promise(function(resolve){
    modalResolve = resolve;
    $("modalTitle").textContent = title;
    $("modalMsg").textContent = msg;
    $("modalOk").textContent = okText||"Ya, lanjutkan";
    $("modalCancel").style.display = hideCancel?"none":"";
    $("overlay").classList.add("show");
    (hideCancel?$("modalOk"):$("modalCancel")).focus();
  });
}
function closeModal(val){
  $("overlay").classList.remove("show");
  if (modalResolve){var r=modalResolve;modalResolve=null;r(val);}
}
$("modalOk").addEventListener("click",function(){closeModal(true);});
$("modalCancel").addEventListener("click",function(){closeModal(false);});
$("overlay").addEventListener("click",function(e){if(e.target===this)closeModal(false);});
/* ================= panduan langkah ================= */
function openGuide(){
  var p = active().params, info = levelInfo(p.level);
  $("guideParams").innerHTML =
    "<b>Parameter aktif sesi ini:</b> Level "+p.level+" ("+info.name+") • Nilai Dasar "+info.dasar+
    " • Batas "+fmtAuto(p.min)+"–"+fmtAuto(p.max)+" • KKM "+fmtAuto(p.kkm)+
    ". Langkah di bawah mengikuti parameter tersebut.";
  $("guideOverlay").classList.add("show");
  $("btnGuide").setAttribute("aria-expanded","true");
  $("btnGuideClose").focus();
}
function closeGuide(){
  $("guideOverlay").classList.remove("show");
  $("btnGuide").setAttribute("aria-expanded","false");
  $("btnGuide").focus();
}
$("btnGuide").addEventListener("click", openGuide);
$("btnGuideClose").addEventListener("click", closeGuide);
$("btnGuideDone").addEventListener("click", closeGuide);
$("guideOverlay").addEventListener("click",function(e){if(e.target===this)closeGuide();});
document.addEventListener("keydown",function(e){
  if (e.key==="Escape" && $("guideOverlay").classList.contains("show")){ closeGuide(); return; }
  if (e.key==="Escape" && $("overlay").classList.contains("show")) closeModal(false);
  var tag = (document.activeElement&&document.activeElement.tagName)||"";
  var editing = ["INPUT","TEXTAREA","SELECT"].indexOf(tag)>=0;
  if ((e.ctrlKey||e.metaKey) && !editing){
    if (e.key.toLowerCase()==="z" && !e.shiftKey){e.preventDefault();doUndo();}
    else if ((e.key.toLowerCase()==="z"&&e.shiftKey)||e.key.toLowerCase()==="y"){e.preventDefault();doRedo();}
  }
});

/* ================= render ================= */
function setVal(el, val){ if (document.activeElement!==el && el.value!==String(val)) el.value = val; }

function renderSessionBar(){
  var sel = $("sessionSelect");
  sel.innerHTML = state.sessions.map(function(s){
    return '<option value="'+esc(s.id)+'"'+(s.id===state.activeId?" selected":"")+'>'+esc(s.name)+"</option>";
  }).join("");
  var s = active();
  setVal($("sessionName"), s.name);
  setVal($("mapelInput"), s.identity.mapel);
  setVal($("kelasInput"), s.identity.kelas);
  setVal($("semesterInput"), s.identity.semester);
}
function renderParams(){
  var p = active().params, info = levelInfo(p.level);
  var sel = $("levelSelect");
  if (!sel.options.length){
    sel.innerHTML = LEVELS.map(function(l){
      return '<option value="'+l.level+'">Level '+l.level+" — "+l.name+"</option>";
    }).join("");
  }
  sel.value = String(p.level);
  $("levelMinus").disabled = p.level<=1;
  $("levelPlus").disabled = p.level>=5;
  $("dasarBadge").textContent = "Nilai Dasar: "+info.dasar;
  setVal($("minInput"), fmtAuto(p.min));
  setVal($("maxInput"), fmtAuto(p.max));
  setVal($("kkmInput"), fmtAuto(p.kkm));
  document.querySelectorAll("[data-decimal]").forEach(function(b){
    b.setAttribute("aria-pressed", b.dataset.decimal===p.decimal?"true":"false");
  });
  $("formulaText").textContent =
    "Hasil mentah = "+info.dasar+" + Nilai Asli × (100 − "+info.dasar+") ÷ 100";
  $("formulaClamp").textContent =
    "Hasil akhir dibatasi antara "+fmtAuto(p.min)+" dan "+fmtAuto(p.max)+".";
  $("ruleSummary").innerHTML =
    "<li>Ringkasan Aturan Level "+p.level+" ("+info.name+"): nilai akhir otomatis dijaga antara "+
      fmtAuto(p.min)+" hingga "+fmtAuto(p.max)+".</li>"+
    "<li>Hasil mentah di bawah "+fmtAuto(p.min)+" dinaikkan ke "+fmtAuto(p.min)+" (status Min).</li>"+
    "<li>Hasil mentah di atas "+fmtAuto(p.max)+" dibatasi di "+fmtAuto(p.max)+" (status Max).</li>"+
    "<li>Ketuntasan dihitung dari hasil akhir terhadap KKM "+fmtAuto(p.kkm)+".</li>";
  $("kkmLabel").textContent = "KKM "+fmtAuto(p.kkm);
}
function renderSim(){
  var p = active().params;
  var v = Math.min(100, Math.max(0, isFinite(simValue)?simValue:0));
  setVal($("simInput"), fmtAuto(v));
  if (document.activeElement!==$("simRange")) $("simRange").value = Math.round(v);
  var c = compute(v, p);
  $("simRaw").textContent = fmtAuto(c.raw);
  $("simGain").textContent = (c.gain>=0?"+":"")+fmt(c.gain);
  $("simFinal").textContent = fmt(c.final);
  var badge = $("simStatus");
  badge.className = "badge "+c.status;
  badge.textContent = statusLabel(c.status);
}
function pct(part, total){return total?Math.round(part/total*1000)/10:0;}
function renderStats(){
  var s = active(), p = s.params, infos = validInfos(s), n = infos.length;
  /* Keadaan kosong: statistik/KKM/grafik diringkas agar tabel naik, dan
     satu-satunya CTA utama adalah Impor; setelah ada data valid, CTA
     utama berpindah ke Unduh Excel. */
  document.body.classList.toggle("no-data", !n);
  $("btnImport").className = "btn small" + (n ? "" : " primary");
  $("btnExport").className = "btn small" + (n ? " primary" : " ghost");
  $("btnExport").disabled = !n;
  $("btnCopy").disabled = !n;
  $("btnPrint").disabled = !n;
  $("statCount").textContent = n+" siswa";
  $("statCountD").textContent = n? "Data valid siap dikonversi" : "Siap diisi data nilai";
  if (!n){
    $("statAvg").textContent = "—";
    $("statAvgD").innerHTML = "dari nilai asli —<br>Kenaikan rata-rata <b>—</b>";
    $("statRange").textContent = "— – —";
    $("statRangeD").textContent = "Nilai asli —";
    $("chipMin").textContent = "0 Min"; $("chipMax").textContent = "0 Max";
    $("chipNormal").textContent = "0 Normal";
    $("statAdjD").textContent = "Belum ada data";
    $("tuntasBefore").textContent = "—"; $("tuntasAfter").textContent = "—";
    $("minWarning").classList.remove("show");
    return;
  }
  var sumA=0,sumF=0,minA=1e9,maxA=-1e9,minF=1e9,maxF=-1e9;
  var cMin=0,cMax=0,cNormal=0,tBefore=0,tAfter=0;
  infos.forEach(function(i){
    sumA+=i.score; sumF+=i.calc.final;
    minA=Math.min(minA,i.score); maxA=Math.max(maxA,i.score);
    minF=Math.min(minF,i.calc.final); maxF=Math.max(maxF,i.calc.final);
    if (i.calc.status==="min")cMin++; else if (i.calc.status==="max")cMax++; else cNormal++;
    if (i.score>=p.kkm)tBefore++;
    if (i.calc.final>=p.kkm)tAfter++;
  });
  $("statAvg").textContent = fmt(sumF/n);
  $("statAvgD").innerHTML = "dari nilai asli "+fmtAuto(sumA/n)+
    "<br>Kenaikan rata-rata <b>+"+fmtAuto((sumF-sumA)/n)+"</b>";
  $("statRange").textContent = fmt(minF)+" – "+fmt(maxF);
  $("statRangeD").textContent = "Nilai asli "+fmtAuto(minA)+" – "+fmtAuto(maxA);
  $("chipMin").textContent = cMin+" Min";
  $("chipMax").textContent = cMax+" Max";
  $("chipNormal").textContent = cNormal+" Normal";
  $("statAdjD").textContent = cMin+cMax===0
    ? "Semua hasil berada dalam rentang"
    : (cMin+cMax)+" dari "+n+" siswa kena batas";
  $("tuntasBefore").textContent = tBefore+" dari "+n+" ("+fmtAuto(pct(tBefore,n))+"%)";
  $("tuntasAfter").textContent = tAfter+" dari "+n+" ("+fmtAuto(pct(tAfter,n))+"%)";
  var showWarn = cMin/n>0.4 && !warningDismissed;
  $("minWarning").classList.toggle("show", showWarn);
}
function renderChart(){
  var infos = validInfos(active());
  var area = $("chartArea");
  if (!infos.length){
    $("chartSummary").textContent = "Belum ada data nilai valid untuk digambarkan.";
    area.innerHTML = '<div class="empty-note">Grafik akan muncul setelah ada data nilai yang valid.</div>';
    return;
  }
  var countsA = BINS.map(function(b){return infos.filter(function(i){return b.test(i.score);}).length;});
  var countsF = BINS.map(function(b){return infos.filter(function(i){return b.test(i.calc.final);}).length;});
  var max = Math.max.apply(null, countsA.concat(countsF).concat([1]));
  $("chartSummary").textContent = "Distribusi " + infos.length + " siswa. " +
    BINS.map(function(b,i){
      return "Rentang " + b.label + ": nilai asli " + countsA[i] +
             ", hasil konversi " + countsF[i];
    }).join("; ") + ".";
  var html = '<div class="bars" aria-hidden="true">';
  BINS.forEach(function(b,i){
    html += '<div class="bin"><div class="pair">'+
      '<div class="barwrap"><span class="n">'+(countsA[i]||"")+'</span>'+
      '<div class="bar asli" style="height:'+(countsA[i]/max*100)+'%"></div></div>'+
      '<div class="barwrap"><span class="n">'+(countsF[i]||"")+'</span>'+
      '<div class="bar hasil" style="height:'+(countsF[i]/max*100)+'%"></div></div>'+
      "</div></div>";
  });
  html += '</div><div class="binlabels" aria-hidden="true">'+BINS.map(function(b){return "<span>"+b.label+"</span>";}).join("")+"</div>";
  area.innerHTML = html;
}
function displayInfos(){
  var s = active();
  var q = $("searchInput").value.trim().toLowerCase();
  var list = s.rows.map(function(r,idx){
    var info = rowInfo(r, s.params); info.index = idx; return info;
  });
  if (q) list = list.filter(function(i){return i.row.name.toLowerCase().indexOf(q)>=0;});
  var mode = $("sortSelect").value;
  var scoreOf = function(i){return i.scoreOk?i.score:-1;};
  var finalOf = function(i){return i.calc?i.calc.final:-1;};
  if (mode==="name") list.sort(function(a,b){return a.row.name.localeCompare(b.row.name,"id");});
  else if (mode==="score-asc") list.sort(function(a,b){return scoreOf(a)-scoreOf(b);});
  else if (mode==="score-desc") list.sort(function(a,b){return scoreOf(b)-scoreOf(a);});
  else if (mode==="result-asc") list.sort(function(a,b){return finalOf(a)-finalOf(b);});
  else if (mode==="result-desc") list.sort(function(a,b){return finalOf(b)-finalOf(a);});
  return list;
}
function renderTable(){
  var s = active(), p = s.params;
  var activeEl = document.activeElement;
  var focusId = activeEl && activeEl.dataset ? activeEl.dataset.rowId : null;
  var focusField = activeEl && activeEl.dataset ? activeEl.dataset.field : null;
  var selStart = null;
  try{ selStart = activeEl ? activeEl.selectionStart : null; }catch(e){}
  var dups = duplicateNames(s);
  var list = displayInfos();
  var tbody = $("tbody");
  tbody.innerHTML = list.map(function(i){
    var r = i.row;
    var key = r.name.trim().toLowerCase().replace(/\s+/g," ");
    var isDup = key && dups[key];
    var result, gain, status, tuntas;
    if (i.calc){
      result = fmt(i.calc.final);
      gain = (i.calc.gain>=0?"+":"")+fmt(i.calc.gain);
      status = '<span class="badge '+i.calc.status+'">'+statusLabel(i.calc.status)+"</span>";
      var tAfter = i.calc.final>=p.kkm, tBefore = i.score>=p.kkm;
      tuntas = '<span class="badge '+(tAfter?"tuntas":"belum")+'">'+(tAfter?"Tuntas":"Belum Tuntas")+"</span>"+
        '<span class="subnote">Asli: '+(tBefore?"Tuntas":"Belum")+"</span>";
    } else {
      result = "—"; gain = "—";
      status = '<span class="badge bad">Periksa</span>';
      tuntas = '<span class="subnote">—</span>';
    }
    var notes = "";
    if (!i.nameOk) notes += '<span class="subnote" style="color:var(--red)">Nama masih kosong</span>';
    if (isDup) notes += '<span class="subnote dup">Nama duplikat</span>';
    var scoreNote = "";
    if (String(r.score).trim()==="") scoreNote = '<span class="subnote" style="color:var(--red)">Nilai kosong</span>';
    else if (!i.scoreOk) scoreNote = '<span class="subnote" style="color:var(--red)">Harus 0–100</span>';
    return '<tr class="'+(i.valid?"":"invalid")+'" data-row="'+esc(r.id)+'">'+
      "<td>"+(i.index+1)+"</td>"+
      '<td><input class="name-in" type="text" data-row-id="'+esc(r.id)+'" data-field="name" '+
        'value="'+esc(r.name)+'" placeholder="Nama siswa" aria-label="Nama siswa baris '+(i.index+1)+'">'+notes+"</td>"+
      '<td class="num"><input class="score-in" type="text" inputmode="decimal" data-row-id="'+esc(r.id)+'" data-field="score" '+
        'value="'+esc(r.score)+'" placeholder="0–100" aria-label="Nilai asli baris '+(i.index+1)+'">'+scoreNote+"</td>"+
      '<td class="num result">'+result+"</td>"+
      '<td class="num gain">'+gain+"</td>"+
      "<td>"+status+"</td><td>"+tuntas+"</td>"+
      '<td class="no-print"><button class="del" type="button" data-delete="'+esc(r.id)+'" '+
        'aria-label="Hapus baris '+(i.index+1)+'"><svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg></button></td></tr>';
  }).join("");
  $("emptyState").style.display = s.rows.length? "none":"block";
  if (s.rows.length && !list.length){
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:26px">'+
      "Tidak ada nama yang cocok dengan pencarian.</td></tr>";
  }
  $("sampleChip").hidden = !s.sample;
  /* ringkasan masalah */
  var badScore=0, emptyName=0, dupRows=0, problemRows=0;
  s.rows.forEach(function(r){
    var i = rowInfo(r,p);
    var key = r.name.trim().toLowerCase().replace(/\s+/g," ");
    var isDup = key && dups[key];
    if (!i.scoreOk) badScore++;
    if (!i.nameOk) emptyName++;
    if (isDup) dupRows++;
    if (!i.valid || isDup) problemRows++;
  });
  var parts = [];
  if (badScore) parts.push(badScore+" nilai kosong/tidak valid");
  if (emptyName) parts.push(emptyName+" nama kosong");
  if (dupRows) parts.push(dupRows+" nama duplikat");
  $("problemSummary").textContent = parts.length
    ? problemRows+" baris bermasalah: "+parts.join(", ")+". Baris tidak valid tidak masuk statistik & ekspor."
    : "";
  if (focusId && focusField){
    var el = tbody.querySelector('[data-row-id="'+focusId+'"][data-field="'+focusField+'"]');
    if (el){
      el.focus();
      try{ if (selStart!=null) el.setSelectionRange(selStart,selStart); }catch(e){}
    }
  }
}
function renderPrintHead(){
  var s = active(), p = s.params, info = levelInfo(p.level);
  var idn = [];
  if (s.identity.mapel) idn.push("Mata Pelajaran: "+s.identity.mapel);
  if (s.identity.kelas) idn.push("Kelas: "+s.identity.kelas);
  if (s.identity.semester) idn.push("Semester/Tahun Ajaran: "+s.identity.semester);
  $("printMeta").innerHTML =
    (idn.length? esc(idn.join(" • "))+"<br>":"")+
    "Level "+p.level+" ("+info.name+"), Nilai Dasar "+info.dasar+
    " • Batas "+fmtAuto(p.min)+"–"+fmtAuto(p.max)+" • KKM "+fmtAuto(p.kkm)+"<br>"+
    "Rumus: Hasil mentah = "+info.dasar+" + Nilai Asli × (100 − "+info.dasar+") ÷ 100, "+
    "lalu dibatasi antara "+fmtAuto(p.min)+" dan "+fmtAuto(p.max)+".<br>"+
    "Dicetak "+new Date().toLocaleString("id-ID",{dateStyle:"full",timeStyle:"short"});
}
function renderAll(){
  renderSessionBar(); renderParams(); renderSim();
  renderStats(); renderChart(); renderTable(); renderPrintHead(); renderUndoButtons();
}
function mutate(label, fn, force){
  pushHistory(label, force);
  fn(active());
  save(); renderAll();
}

/* ================= parameter ================= */
function setLevel(level){
  level = Math.min(5, Math.max(1, level));
  if (level===active().params.level) return;
  mutate("level", function(s){s.params.level=level;}, true);
}
$("levelSelect").addEventListener("change",function(){setLevel(Number(this.value));});
$("levelMinus").addEventListener("click",function(){setLevel(active().params.level-1);});
$("levelPlus").addEventListener("click",function(){setLevel(active().params.level+1);});
document.querySelectorAll("[data-decimal]").forEach(function(b){
  b.addEventListener("click",function(){
    var mode = b.dataset.decimal;
    if (mode===active().params.decimal) return;
    mutate("decimal", function(s){s.params.decimal=mode;}, true);
  });
});
function readBounds(){
  var min = parseScore($("minInput").value), max = parseScore($("maxInput").value);
  var kkm = parseScore($("kkmInput").value);
  var err = "";
  if (!scoreValid(min)) err = "Batas nilai terendah harus berupa angka 0–100.";
  else if (!scoreValid(max)) err = "Batas nilai tertinggi harus berupa angka 0–100.";
  else if (min>max) err = "Batas terendah ("+fmtAuto(min)+") tidak boleh melebihi batas tertinggi ("+fmtAuto(max)+"). Perbaiki salah satunya — perhitungan sementara memakai batas sebelumnya.";
  else if (!scoreValid(kkm)) err = "KKM harus berupa angka 0–100.";
  var box = $("paramError");
  box.textContent = err;
  box.classList.toggle("show", !!err);
  if (err) return;
  var p = active().params;
  if (p.min===min && p.max===max && p.kkm===kkm) return;
  mutate("bounds", function(s){s.params.min=min;s.params.max=max;s.params.kkm=kkm;});
}
["minInput","maxInput","kkmInput"].forEach(function(id){
  $(id).addEventListener("input", readBounds);
  $(id).addEventListener("blur", function(){ renderParams(); });
});

/* ================= simulasi ================= */
$("simInput").addEventListener("input",function(){
  var v = parseScore(this.value);
  if (isFinite(v)){ simValue = Math.min(100,Math.max(0,v)); renderSim(); }
});
$("simInput").addEventListener("blur", renderSim);
$("simRange").addEventListener("input",function(){
  simValue = Number(this.value); renderSim();
});

/* ================= identitas & sesi ================= */
function autoSessionName(s){
  var parts = [];
  if (s.identity.kelas) parts.push("Kelas "+s.identity.kelas);
  if (s.identity.mapel) parts.push(s.identity.mapel);
  return parts.length? parts.join(" — ") : null;
}
[["mapelInput","mapel"],["kelasInput","kelas"],["semesterInput","semester"]].forEach(function(pair){
  $(pair[0]).addEventListener("input",function(){
    var val = this.value;
    mutate("identity", function(s){
      s.identity[pair[1]] = val;
      if (s.autoName){ var n = autoSessionName(s); if (n) s.name = n; }
    });
  });
});
$("sessionName").addEventListener("input",function(){
  var val = this.value;
  mutate("session-name", function(s){ s.name = val; s.autoName = false; });
});
$("sessionName").addEventListener("blur",function(){
  var s = active();
  if (!s.name.trim()){
    mutate("session-name-fix", function(x){
      x.autoName = true; x.name = autoSessionName(x)||"Sesi tanpa nama";
    }, true);
  }
});
$("sessionSelect").addEventListener("change",function(){
  state.activeId = this.value;
  warningDismissed = false;
  $("searchInput").value = "";
  save(); renderAll();
  toast("Sesi “"+active().name+"” dibuka.");
});
$("btnNewSession").addEventListener("click",function(){
  pushHistory("new-session", true);
  var s = newSession("Sesi "+(state.sessions.length+1));
  state.sessions.push(s); state.activeId = s.id;
  $("searchInput").value = "";
  save(); renderAll();
  $("mapelInput").focus();
  toast("Sesi baru dibuat. Isi identitas dan data nilainya.");
});
$("btnDupSession").addEventListener("click",function(){
  pushHistory("dup-session", true);
  var copy = JSON.parse(JSON.stringify(active()));
  copy.id = uid(); copy.name = copy.name+" (salinan)"; copy.autoName = false;
  copy.rows.forEach(function(r){r.id=uid();});
  state.sessions.push(copy); state.activeId = copy.id;
  save(); renderAll();
  toast("Sesi diduplikat sebagai “"+copy.name+"”.");
});
$("btnDelSession").addEventListener("click",function(){
  var s = active();
  showModal("Hapus sesi ini?",
    "Sesi “"+s.name+"” beserta "+s.rows.length+" baris datanya akan dihapus dari browser ini.\n\nAnda masih bisa mengurungkannya dengan tombol Urungkan.",
    "Ya, hapus sesi").then(function(ok){
    if (!ok) return;
    pushHistory("del-session", true);
    state.sessions = state.sessions.filter(function(x){return x.id!==s.id;});
    if (!state.sessions.length) state.sessions = [newSession()];
    state.activeId = state.sessions[0].id;
    save(); renderAll();
    toast("Sesi dihapus.");
  });
});

/* ================= tabel ================= */
function addRow(focus){
  $("searchInput").value = "";
  var id = uid();
  mutate("add-row", function(s){
    s.rows.push({id:id,name:"",score:""}); s.sample = false;
  }, true);
  if (focus!==false){
    var el = document.querySelector('[data-row-id="'+id+'"][data-field="name"]');
    if (el){ el.focus(); el.scrollIntoView({block:"nearest"}); }
  }
}
$("btnAddRow").addEventListener("click",function(){addRow();});
$("tbody").addEventListener("input",function(e){
  var el = e.target;
  if (!el.dataset || !el.dataset.rowId) return;
  var id = el.dataset.rowId, field = el.dataset.field, val = el.value;
  mutate("edit-"+id+"-"+field, function(s){
    s.rows.forEach(function(r){ if (r.id===id) r[field]=val; });
    s.sample = false;
  });
});
$("tbody").addEventListener("click",function(e){
  var btn = e.target.closest("[data-delete]");
  if (!btn) return;
  var id = btn.dataset.delete;
  mutate("delete-row", function(s){
    s.rows = s.rows.filter(function(r){return r.id!==id;});
    s.sample = false;
  }, true);
  toast("Baris dihapus. Gunakan Urungkan bila tidak sengaja.");
});
$("searchInput").addEventListener("input", renderTable);
$("sortSelect").addEventListener("change", renderTable);

/* ================= contoh & reset ================= */
function loadSample(){
  var apply = function(){
    mutate("sample", function(s){
      s.rows = SAMPLE.map(function(x){return {id:uid(),name:x[0],score:String(x[1])};});
      s.sample = true;
    }, true);
    warningDismissed = false; renderStats();
    toast("Data contoh dimuat (10 siswa fiktif). Ganti dengan data sebenarnya sebelum dipakai.");
  };
  var has = active().rows.some(function(r){return r.name.trim()||String(r.score).trim();});
  if (!has){ apply(); return; }
  showModal("Muat data contoh?",
    "Data pada sesi ini akan diganti dengan 10 baris data contoh fiktif.\n\nAnda masih bisa mengurungkannya dengan tombol Urungkan.",
    "Ya, muat contoh").then(function(ok){ if (ok) apply(); });
}
$("btnSample").addEventListener("click", loadSample);
$("btnReset").addEventListener("click",function(){
  showModal("Reset sesi ini?",
    "Seluruh data siswa dan identitas pada sesi “"+active().name+"” akan dikosongkan, dan parameter kembali ke bawaan: Level 2 — Standar, batas 76–100, KKM 75, desimal Otomatis.\n\nSesi lain tidak terpengaruh, dan reset ini bisa diurungkan.",
    "Ya, reset").then(function(ok){
    if (!ok) return;
    mutate("reset", function(s){
      s.rows = []; s.sample = false;
      s.identity = {mapel:"",kelas:"",semester:""};
      s.params = defaultParams();
      if (s.autoName) s.name = "Sesi "+(state.sessions.indexOf(s)+1);
    }, true);
    $("searchInput").value = ""; warningDismissed = false; renderStats();
    toast("Sesi direset ke parameter bawaan.");
  });
});
$("btnDismissWarning").addEventListener("click",function(){
  warningDismissed = true; renderStats();
});
$("btnToggleChart").addEventListener("click",function(){
  chartOpen = !chartOpen;
  $("chartBody").style.display = chartOpen?"":"none";
  this.textContent = chartOpen?"Sembunyikan":"Tampilkan";
  this.setAttribute("aria-expanded", chartOpen?"true":"false");
});

/* ================= tema & jam ================= */
function applyTheme(){
  document.documentElement.dataset.theme = state.theme;
  $("btnTheme").innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-' +
    (state.theme==="dark" ? "sun" : "moon") + '"></use></svg>';
  $("btnTheme").setAttribute("aria-label",
    state.theme==="dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap");
}
$("btnTheme").addEventListener("click",function(){
  state.theme = state.theme==="dark" ? "light" : "dark";
  themeChosen = true;
  applyTheme(); save();
});
if (window.matchMedia){
  var schemeQuery = window.matchMedia("(prefers-color-scheme: light)");
  var onSchemeChange = function(e){
    if (themeChosen) return;
    state.theme = e.matches ? "light" : "dark";
    applyTheme();
  };
  if (schemeQuery.addEventListener) schemeQuery.addEventListener("change", onSchemeChange);
  else if (schemeQuery.addListener) schemeQuery.addListener(onSchemeChange);
}
function tickClock(){
  var now = new Date();
  var date = now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  var time = now.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}).replace(/:/g,".");
  $("clock").innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-calendar"></use></svg> ' +
    esc(date)+" &nbsp;•&nbsp; <b>"+esc(time)+"</b>";
}
setInterval(tickClock, 30000);

/* ================= unduh berkas ================= */
function downloadBlob(blob, filename){
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();}, 400);
}
function safeFilename(s){
  return String(s||"").replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim().slice(0,60);
}
var xlsxPromise = null;
function ensureXlsx(){
  if (typeof XLSX!=="undefined") return Promise.resolve(true);
  if (xlsxPromise) return xlsxPromise;
  xlsxPromise = new Promise(function(resolve){
    var sc = document.createElement("script");
    sc.src = "./js/vendor/xlsx.full.min.js?v=1.1.0";
    sc.async = true;
    sc.onload = function(){ resolve(typeof XLSX!=="undefined"); };
    sc.onerror = function(){ xlsxPromise = null; sc.remove(); resolve(false); };
    document.head.appendChild(sc);
  }).then(function(ok){
    if (!ok) toast("Pustaka Excel gagal dimuat. Periksa koneksi lalu coba lagi — data Anda tidak hilang.", true);
    return ok;
  });
  return xlsxPromise;
}
["btnTemplate","btnImport","btnExport"].forEach(function(id){
  var el = $(id);
  el.addEventListener("pointerenter", function(){ ensureXlsx(); });
  el.addEventListener("focus", function(){ ensureXlsx(); });
});
function sheetFromAoa(aoa, widths){
  var ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = widths.map(function(w){return {wch:w};});
  return ws;
}
$("btnTemplate").addEventListener("click",async function(){
  if (!(await ensureXlsx())) return;
  var aoa = [
    ["Konversi Nilai"],
    ["Petunjuk: isi nama siswa dan nilai asli (0–100) mulai baris di bawah judul kolom."],
    ["Baris contoh boleh dihapus. Koma desimal seperti 75,5 diterima."],
    ["Jangan mengubah judul kolom Nama Siswa dan Nilai Asli."],
    [],
    ["No","Nama Siswa","Nilai Asli"],
    [1,"Contoh: Andi Pratama",58],
    [2,"Contoh: Budi Santoso",72.5],
    [3,"Contoh: Citra Lestari",90]
  ];
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheetFromAoa(aoa,[8,34,16]), "Template Nilai");
  XLSX.writeFile(wb, "Template-Konversi-Nilai.xlsx");
  toast("Template Excel diunduh. Isi lalu impor kembali ke sini.");
});
function exportRows(){
  var s = active();
  return s.rows.map(function(r){return rowInfo(r,s.params);}).filter(function(i){return i.valid;});
}
$("btnExport").addEventListener("click",async function(){
  if (!(await ensureXlsx())) return;
  var s = active(), p = s.params, info = levelInfo(p.level);
  var infos = exportRows();
  if (!infos.length){
    toast("Belum ada baris valid untuk diunduh. Isi nama dan nilai 0–100 terlebih dahulu.", true);
    return;
  }
  var aoa = [["Konversi Nilai"],["Hasil konversi nilai siswa"]];
  if (s.identity.mapel) aoa.push(["Mata Pelajaran", s.identity.mapel]);
  if (s.identity.kelas) aoa.push(["Kelas", s.identity.kelas]);
  if (s.identity.semester) aoa.push(["Semester / Tahun Ajaran", s.identity.semester]);
  aoa.push(["Sesi", s.name]);
  aoa.push(["Parameter","Level "+p.level+" ("+info.name+"), Nilai Dasar "+info.dasar+
            ", batas "+fmtAuto(p.min)+"–"+fmtAuto(p.max)+", KKM "+fmtAuto(p.kkm)]);
  aoa.push(["Rumus","Hasil mentah = "+info.dasar+" + Nilai Asli x (100 - "+info.dasar+") / 100, "+
            "lalu dibatasi antara "+fmtAuto(p.min)+" dan "+fmtAuto(p.max)]);
  aoa.push(["Diekspor", new Date().toLocaleString("id-ID")]);
  aoa.push([]);
  var headerRow = aoa.length;
  aoa.push(["No","Nama Siswa","Nilai Asli","Hasil Konversi","Kenaikan","Status","Ketuntasan (KKM "+fmtAuto(p.kkm)+")"]);
  infos.forEach(function(i,idx){
    aoa.push([idx+1, i.row.name.trim(), i.score,
              roundForMode(i.calc.final,p.decimal), roundForMode(i.calc.gain,p.decimal),
              statusLabel(i.calc.status),
              i.calc.final>=p.kkm?"Tuntas":"Belum Tuntas"]);
  });
  var ws = sheetFromAoa(aoa,[8,34,14,17,12,20,20]);
  var numFmt = p.decimal==="0" ? "0" : (p.decimal==="2" ? "0.00" : "General");
  for (var r=headerRow+1;r<aoa.length;r++){
    ["C","D","E"].forEach(function(col){
      var cell = ws[col+(r+1)];
      if (cell && typeof cell.v==="number") cell.z = col==="C" ? "General" : numFmt;
    });
  }
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Hasil Konversi");
  var nameParts = ["Hasil-Konversi-Nilai"];
  if (s.identity.kelas) nameParts.push("Kelas "+s.identity.kelas);
  if (s.identity.mapel) nameParts.push(s.identity.mapel);
  XLSX.writeFile(wb, safeFilename(nameParts.join(" "))+".xlsx");
  var skipped = s.rows.length - infos.length;
  toast("Excel diunduh: "+infos.length+" siswa valid"+
        (skipped?(", "+skipped+" baris tidak valid dilewati"):"")+".");
});
$("btnCopy").addEventListener("click",function(){
  var s = active(), p = s.params, infos = exportRows();
  if (!infos.length){
    toast("Belum ada baris valid untuk disalin.", true); return;
  }
  var lines = [["No","Nama Siswa","Nilai Asli","Hasil Konversi","Kenaikan","Status",
                "Ketuntasan (KKM "+fmtAuto(p.kkm)+")"].join("\t")];
  infos.forEach(function(i,idx){
    lines.push([idx+1, i.row.name.trim(), fmtAuto(i.score), fmt(i.calc.final),
                fmt(i.calc.gain), statusLabel(i.calc.status),
                i.calc.final>=p.kkm?"Tuntas":"Belum Tuntas"].join("\t"));
  });
  var text = lines.join("\n");
  var done = function(){toast("Hasil tersalin ("+infos.length+" siswa). Tempel langsung ke Excel, Google Sheets, atau e-rapor.");};
  var fail = function(){
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position="fixed"; ta.style.opacity="0";
    document.body.appendChild(ta); ta.select();
    try{
      if (document.execCommand("copy")) done();
      else toast("Penyalinan gagal. Gunakan tombol Unduh Excel sebagai gantinya.", true);
    }catch(e){ toast("Penyalinan gagal. Gunakan tombol Unduh Excel sebagai gantinya.", true); }
    ta.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, fail);
  } else fail();
});

/* ================= impor & tempel ================= */
function parseMatrix(matrix){
  /* cari baris judul */
  var headerIdx = -1, nameCol = -1, scoreCol = -1;
  for (var r=0;r<Math.min(matrix.length,25);r++){
    var row = matrix[r]||[];
    var nc=-1, sc=-1;
    for (var c=0;c<row.length;c++){
      var cell = String(row[c]==null?"":row[c]).trim().toLowerCase();
      if (nc<0 && cell.indexOf("nama")>=0) nc=c;
      if (sc<0 && (cell.indexOf("nilai")>=0) && cell.indexOf("hasil")<0) sc=c;
    }
    if (nc>=0 && sc>=0 && nc!==sc){headerIdx=r;nameCol=nc;scoreCol=sc;break;}
  }
  var rows=[], skipped=0;
  var start = headerIdx>=0 ? headerIdx+1 : 0;
  for (var i=start;i<matrix.length;i++){
    var cells = matrix[i]||[];
    var joined = cells.map(function(x){return String(x==null?"":x).trim();}).join("");
    if (!joined) continue;
    var name, scoreRaw;
    if (headerIdx>=0){
      name = String(cells[nameCol]==null?"":cells[nameCol]).trim();
      scoreRaw = cells[scoreCol];
    } else {
      /* tanpa judul: tebak kolom nama & nilai */
      var texts = cells.map(function(x){return String(x==null?"":x).trim();});
      if (/^(no|nomor)$/i.test(texts[0]||"") && texts.length>=3){
        name = texts[1]; scoreRaw = cells[2];
      } else if (texts.length>=2 && scoreValid(parseScore(cells[1]))){
        name = texts[0]; scoreRaw = cells[1];
      } else if (texts.length>=3 && scoreValid(parseScore(cells[2]))){
        name = texts[1]; scoreRaw = cells[2];
      } else { skipped++; continue; }
    }
    var score = parseScore(scoreRaw);
    if (!name || /^(nama|nama siswa)$/i.test(name) || !scoreValid(score)){ skipped++; continue; }
    rows.push({id:uid(), name:name, score:fmtAuto(score)});
  }
  return {rows:rows, skipped:skipped};
}
function applyImported(parsed, sourceLabel, mode){
  if (!parsed.rows.length){
    showModal("Tidak ada data yang bisa diimpor",
      "Dari "+sourceLabel+" tidak ditemukan baris berisi nama siswa dan nilai 0–100.\n\n"+
      "Pastikan ada kolom Nama Siswa dan Nilai Asli (unduh Template Excel bila ragu). Data Anda saat ini tidak diubah.",
      "Mengerti", true);
    return;
  }
  var doApply = function(){
    mutate("import", function(s){
      s.rows = mode==="append" ? s.rows.concat(parsed.rows) : parsed.rows;
      s.sample = false;
    }, true);
    warningDismissed = false; renderStats();
    showModal("Impor selesai",
      parsed.rows.length+" baris berhasil dimuat dari "+sourceLabel+
      (mode==="append"?" dan ditambahkan ke tabel.":" menggantikan data sesi ini.")+
      (parsed.skipped? "\n"+parsed.skipped+" baris dilewati (kosong, judul, petunjuk, atau nilai tidak valid).":"")+
      "\n\nGunakan tombol Urungkan bila ingin membatalkannya.",
      "Selesai", true);
  };
  var has = active().rows.some(function(r){return r.name.trim()||String(r.score).trim();});
  if (has && mode!=="append"){
    showModal("Ganti data saat ini?",
      "Impor dari "+sourceLabel+" berisi "+parsed.rows.length+" baris valid"+
      (parsed.skipped?" ("+parsed.skipped+" baris akan dilewati)":"")+
      " dan akan menggantikan data pada sesi “"+active().name+"”.\n\nAnda masih bisa mengurungkannya setelah impor.",
      "Ya, ganti & impor").then(function(ok){ if (ok) doApply(); });
  } else doApply();
}
function openImport(){
  $("importFile").value = "";
  $("importFile").click();
}
$("btnImport").addEventListener("click", openImport);
function parseCsvText(text){
  /* Parser CSV sederhana yang menghormati tanda kutip dan menjaga koma desimal
     Indonesia (mis. "75,5" pada CSV bertanda titik-koma) tetap utuh. */
  var firstLine = (text.split(/\r?\n/)[0]||"");
  var counts = {";":0,"\t":0,",":0};
  firstLine.split("").forEach(function(ch){ if (ch in counts) counts[ch]++; });
  var delim = counts[";"]>=counts["\t"] && counts[";"]>=counts[","] && counts[";"]>0 ? ";"
            : counts["\t"]>=counts[","] && counts["\t"]>0 ? "\t" : ",";
  var rows=[], row=[], cell="", inQuotes=false;
  for (var i=0;i<text.length;i++){
    var ch = text[i];
    if (inQuotes){
      if (ch==='"'){
        if (text[i+1]==='"'){ cell+='"'; i++; }
        else inQuotes=false;
      } else cell+=ch;
    } else if (ch==='"' && cell===""){ inQuotes=true; }
    else if (ch===delim){ row.push(cell); cell=""; }
    else if (ch==="\n" || ch==="\r"){
      if (ch==="\r" && text[i+1]==="\n") i++;
      row.push(cell); cell=""; rows.push(row); row=[];
    } else cell+=ch;
  }
  if (cell!=="" || row.length){ row.push(cell); rows.push(row); }
  return rows;
}
$("importFile").addEventListener("change",async function(){
  var file = this.files && this.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onerror = function(){
    toast("File gagal dibaca dari perangkat. Coba lagi — data Anda tidak diubah.", true);
  };
  if (/\.csv$/i.test(file.name)){
    reader.onload = function(){
      try{
        applyImported(parseMatrix(parseCsvText(String(reader.result))),
                      "file “"+file.name+"”", "replace");
      }catch(e){
        toast("File CSV tidak bisa dibaca. Periksa isinya — data Anda tidak diubah.", true);
      }
    };
    reader.readAsText(file);
    return;
  }
  if (!(await ensureXlsx())) return;
  reader.onload = function(){
    try{
      var wb = XLSX.read(new Uint8Array(reader.result), {type:"array"});
      var ws = wb.Sheets[wb.SheetNames[0]];
      var matrix = XLSX.utils.sheet_to_json(ws, {header:1, raw:true, defval:""});
      applyImported(parseMatrix(matrix), "file “"+file.name+"”", "replace");
    }catch(e){
      toast("File tidak bisa dibaca. Pastikan formatnya .xlsx atau .csv yang tidak rusak — data Anda tidak diubah.", true);
    }
  };
  reader.readAsArrayBuffer(file);
});
function parsePasted(text){
  var matrix = text.split(/\r?\n/).map(function(line){
    if (line.indexOf("\t")>=0) return line.split("\t");
    if (line.indexOf(";")>=0) return line.split(";");
    var m = line.match(/^(.*?)[,]\s*(\d+(?:[.,]\d+)?)\s*$/);
    if (m) return [m[1], m[2]];
    return [line];
  });
  return parseMatrix(matrix);
}
function updatePastePreview(){
  var text = $("pasteText").value;
  if (!text.trim()){
    $("pastePreview").textContent = "Belum ada data ditempel.";
    return;
  }
  var parsed = parsePasted(text);
  $("pastePreview").textContent =
    parsed.rows.length+" baris valid siap diterapkan"+
    (parsed.skipped?(", "+parsed.skipped+" baris akan dilewati"):"")+".";
}
$("btnPasteToggle").addEventListener("click",function(){
  var panel = $("pastePanel");
  var open = panel.classList.toggle("show");
  this.setAttribute("aria-expanded", open?"true":"false");
  if (open){ $("pasteText").focus(); updatePastePreview(); }
});
$("pasteText").addEventListener("input", updatePastePreview);
$("btnPasteCancel").addEventListener("click",function(){
  $("pastePanel").classList.remove("show");
  $("btnPasteToggle").setAttribute("aria-expanded","false");
});
$("btnPasteApply").addEventListener("click",function(){
  var parsed = parsePasted($("pasteText").value);
  applyImported(parsed, "data tempelan", $("pasteMode").value);
  if (parsed.rows.length){
    $("pastePanel").classList.remove("show");
    $("btnPasteToggle").setAttribute("aria-expanded","false");
    $("pasteText").value = ""; updatePastePreview();
  }
});

/* ================= cadangkan & pulihkan ================= */
$("btnBackup").addEventListener("click",function(){
  var payload = {
    aplikasi:"Konversi Nilai", versi:1,
    dicadangkan:new Date().toISOString(),
    sessions:state.sessions, activeId:state.activeId
  };
  downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),
    "Cadangan-Konversi-Nilai.json");
  toast("Cadangan "+state.sessions.length+" sesi diunduh sebagai JSON.");
});
$("btnRestore").addEventListener("click",function(){
  $("restoreFile").value = "";
  $("restoreFile").click();
});
$("restoreFile").addEventListener("change",function(){
  var file = this.files && this.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    var data;
    try{ data = JSON.parse(String(reader.result)); }
    catch(e){
      toast("File pulihkan rusak (bukan JSON yang valid). Data lokal Anda tidak diubah.", true);
      return;
    }
    if (!data || !Array.isArray(data.sessions) || !data.sessions.length){
      toast("File itu bukan cadangan Konversi Nilai yang valid. Data lokal Anda tidak diubah.", true);
      return;
    }
    var sessions = data.sessions.map(sanitizeSession).filter(Boolean);
    if (!sessions.length){
      toast("Isi cadangan tidak bisa dikenali. Data lokal Anda tidak diubah.", true);
      return;
    }
    var totalRows = sessions.reduce(function(a,s){return a+s.rows.length;},0);
    showModal("Pulihkan cadangan?",
      "Cadangan berisi "+sessions.length+" sesi dengan total "+totalRows+" baris siswa, dan akan menggantikan seluruh data lokal di browser ini ("+
      state.sessions.length+" sesi saat ini).\n\nAnda masih bisa mengurungkannya setelah pemulihan.",
      "Ya, pulihkan").then(function(ok){
      if (!ok) return;
      pushHistory("restore", true);
      state.sessions = sessions;
      state.activeId = sessions.some(function(s){return s.id===data.activeId;}) ? data.activeId : sessions[0].id;
      warningDismissed = false;
      save(); renderAll();
      toast("Cadangan dipulihkan: "+sessions.length+" sesi, "+totalRows+" baris siswa.");
    });
  };
  reader.onerror = function(){ toast("File cadangan gagal dibaca. Data lokal tidak diubah.", true); };
  reader.readAsText(file);
});

/* ================= undo/redo & cetak ================= */
$("btnUndo").addEventListener("click", doUndo);
$("btnRedo").addEventListener("click", doRedo);
$("btnPrint").addEventListener("click",function(){
  renderPrintHead();
  document.body.classList.add("print-preview");
  window.scrollTo({top:0,behavior:"smooth"});
  toast("Pratinjau laporan dibuka. Tekan Ctrl+P / Cmd+P atau menu browser Cetak untuk menyimpan PDF.");
});
$("btnExitPrint").addEventListener("click",function(){
  document.body.classList.remove("print-preview");
});

/* ================= mulai ================= */
load();
applyTheme();
tickClock();
renderAll();
save();
