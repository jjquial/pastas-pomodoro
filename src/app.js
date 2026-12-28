// Lógica de la app, portada del artefacto original. Mismas funciones; textos vía i18n
// y datos guardados por usuario en Firestore (users/{uid}/...).
import { t, plural, getLang, setLang, applyStatic } from './i18n.js';
import { userDb, logOut, importHistory } from './firebase.js';

export function startApp(user) {
  'use strict';
  const UID = user.uid;

  var LABELS = [
    { id:'pomodoro', name:'Pomodoro',     hex:'#A8443E' },
    { id:'basilico', name:'Basilico',     hex:'#647D66' },
    { id:'aglio',    name:'Aglio e olio', hex:'#B0935F' },
    { id:'panna',    name:'Panna',        hex:'#A89C8C' },
    { id:'tartufo',  name:'Tartufo',      hex:'#75655A' }
  ];
  function labelHex(id){ var l = LABELS.find(function(x){return x.id===id;}); return l ? l.hex : '#A8443E'; }

  var SECTION_COLORS = ['#3E7BC4','#2A9D8F','#E09F3E','#8E5BB5','#C8456E','#7A8F2A','#5C6B7A'];
  var NONE_COLOR = '#969090';
  // Los datos guardan el color original; aquí solo se muestra su versión apagada.
  var TONOS = { '#3E7BC4':'#5D7897', '#2A9D8F':'#5B8982', '#E09F3E':'#B18E5C', '#8E5BB5':'#81708F', '#C8456E':'#9E6575', '#7A8F2A':'#7E8660', '#5C6B7A':'#6C747D' };
  function tono(hex){ return TONOS[hex] || hex; }

  var TYPE_META = { focus:{ isBreak:false }, short:{ isBreak:true }, long:{ isBreak:true } };
  function typeKey(type){ return type === 'focus' ? 'focus' : (type === 'short' ? 'short' : 'long'); }

  var DEFAULT_SETTINGS = { focus:25, short:5, long:15, longEvery:4, autoBreak:false, autoFocus:false, notifications:false, theme:'' };

  var state = {
    tasks: [], sessions: [], sections: [],
    settings: Object.assign({}, DEFAULT_SETTINGS),
    selectedLabel: LABELS[0].id, selectedSection: '', selectedSectionColor: '', pendingDeleteSection: '',
    activeTaskId: '', currentType: 'focus', remaining: DEFAULT_SETTINGS.focus * 60,
    running: false, phaseEndAt: null, cyclesDone: 0, range: 7, tickHandle: null,
    customFrom: '', customTo: '', chartSections: null,
    cloudCount: null, pendingCount: 0, storeError: false
  };

  // Copia local por usuario: dos cuentas en el mismo teléfono no se mezclan.
  var P = 'pastas_' + UID + '_';
  function lsGet(key, fallback){
    try { var v = localStorage.getItem(P + key); return v ? JSON.parse(v) : fallback; }
    catch(e){ return fallback; }
  }
  function lsSet(key, value){ try { localStorage.setItem(P + key, JSON.stringify(value)); } catch(e){} }
  function lsDel(key){ try { localStorage.removeItem(P + key); } catch(e){} }
  function uid(){ return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,8); }

  var runtimeResumed = false;
  function saveRuntime(){
    if (!state.running || !state.phaseEndAt) { lsDel('runtime'); return; }
    lsSet('runtime', { currentType: state.currentType, phaseEndAt: state.phaseEndAt, activeTaskId: state.activeTaskId, cyclesDone: state.cyclesDone });
  }
  function loadRuntime(){ return lsGet('runtime', null); }
  function clearRuntime(){ lsDel('runtime'); }

  var db = userDb(UID);

  // ---------- pomodoros pendientes de subir ----------
  function marcarPendiente(rec){ var l = lsGet('pendientes', []); l.push(rec); lsSet('pendientes', l); }
  async function subirSesion(rec){
    var data = Object.assign({}, rec);
    delete data.id;
    // Mismo id en local y en la nube: reintentar no duplica.
    await db.doc('sessions/' + rec.id).set(data);
    lsSet('pendientes', lsGet('pendientes', []).filter(function(x){ return x.id !== rec.id; }));
  }
  async function subirPendientes(){
    var l = lsGet('pendientes', []);
    for (var i = 0; i < l.length; i++) await subirSesion(l[i]);
  }

  // Firestore entrega por tandas para no traer de golpe historiales enormes.
  async function leerSesiones(antesDe){
    var todas = [], corte = antesDe || null;
    for (var i = 0; i < 25; i++) {
      var q = db.collection('sessions');
      if (corte) q = q.where('completedAt', '<', corte);
      var snap = await q.orderBy('completedAt','desc').limit(1000).get();
      snap.docs.forEach(function(d){ todas.push(Object.assign({ id:d.id }, d.data())); });
      if (snap.docs.length < 1000) break;
      corte = snap.docs[snap.docs.length - 1].data().completedAt;
    }
    return todas;
  }

  // ---------- tema ----------
  var mqOscuro = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function temaActual(){ return state.settings.theme || (mqOscuro && mqOscuro.matches ? 'oscuro' : 'claro'); }
  function applyTheme(){
    var th = temaActual();
    document.documentElement.setAttribute('data-tema', th);
    try { localStorage.setItem('pastas_theme_hint', JSON.stringify(state.settings.theme || '')); } catch(e){}
    var b = document.getElementById('themeBtn');
    var texto = th === 'oscuro' ? t('theme.toLight') : t('theme.toDark');
    b.title = texto;
    b.setAttribute('aria-label', texto);
    b.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (th === 'oscuro'
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>'
      : '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>') + '</svg>';
  }

  // ---------- secciones ----------
  function sectionById(id){ return id ? (state.sections.find(function(x){ return x.id === id; }) || null) : null; }
  function sectionColor(id){ var x = sectionById(id); return x ? tono(x.color) : NONE_COLOR; }
  function sectionName(id){ var x = sectionById(id); return x ? x.name : t('noSection'); }
  // La sección de un pomodoro es la que tiene hoy su tarea; si la tarea ya no existe, la que se guardó con el registro.
  function sectionOfSession(sess){
    var tk = sess.taskId ? state.tasks.find(function(x){ return x.id === sess.taskId; }) : null;
    var sid = tk ? (tk.sectionId || '') : (sess.sectionId || '');
    return sectionById(sid) ? sid : '';
  }
  function nextFreeColor(){
    var used = state.sections.map(function(x){ return x.color; });
    var free = SECTION_COLORS.find(function(c){ return used.indexOf(c) === -1; });
    return free || SECTION_COLORS[state.sections.length % SECTION_COLORS.length];
  }
  function taskDoc(tk){ return { name: tk.name, color: tk.color, createdAt: tk.createdAt, sectionId: tk.sectionId || '', archived: !!tk.archived }; }
  function sectionDoc(x){ return { name: x.name, color: x.color, createdAt: x.createdAt, archived: !!x.archived }; }

  // ---------- archivo ----------
  // Lo archivado sale de las listas, pero sus pomodoros siguen en las gráficas.
  function activeSections(){ return state.sections.filter(function(x){ return !x.archived; }); }
  function isHidden(tk){ var x = sectionById(tk.sectionId); return !!(tk.archived || (x && x.archived)); }
  function visibleTasks(){ return state.tasks.filter(function(tk){ return !isHidden(tk); }); }
  // Con un pomodoro en marcha se conserva la tarea para que ese registro no se pierda.
  function dropHiddenActive(){
    if (state.running) return;
    var tk = state.tasks.find(function(x){ return x.id === state.activeTaskId; });
    if (tk && isHidden(tk)) state.activeTaskId = '';
  }

  function loadLocal(){
    state.tasks = lsGet('tasks', []);
    state.sessions = lsGet('sessions', []);
    state.sections = lsGet('sections', []);
    state.settings = Object.assign({}, DEFAULT_SETTINGS, lsGet('settings', {}));
  }

  function renderStorageStatus(){
    var el = document.getElementById('storageStatus');
    if (state.storeError) el.textContent = t('store.error');
    else if (state.cloudCount === null) el.textContent = t('store.syncing');
    else el.textContent = t('store.synced', { n: state.cloudCount }) + (state.pendingCount ? t('store.pending', { n: state.pendingCount }) : '') + '.';
  }
  function storeFail(err){
    console.warn('Pastas Pomodoro: sincronización', err);
    state.storeError = true;
    renderStorageStatus();
  }

  function renderAll(){
    applyStatic();
    applyTheme();
    renderLabelPicker(); renderSections(); renderTasks(); renderTaskPicker(); renderStats(); renderTimer();
    renderSettingsForm(); renderStorageStatus();
  }

  async function initStorage(){
    // Pinta al instante con la copia local mientras conecta la nube.
    loadLocal();
    if (state.settings.lang && state.settings.lang !== getLang()) setLang(state.settings.lang);
    renderAll();
    try { await subirPendientes(); }
    catch(e){ console.warn('Pastas Pomodoro: quedaron pomodoros por subir.', e); }
    attachDbListeners();
  }

  function attachDbListeners(){
    db.collection('sections').orderBy('createdAt','asc').onSnapshot(function(snap){
      state.sections = snap.docs.map(function(d){ return Object.assign({ id:d.id }, d.data()); });
      lsSet('sections', state.sections);
      dropHiddenActive();
      renderSections(); renderTasks(); renderTaskPicker(); renderStats(); renderTimer();
    }, storeFail);

    db.collection('tasks').orderBy('createdAt','asc').onSnapshot(function(snap){
      state.tasks = snap.docs.map(function(d){ return Object.assign({ id:d.id }, d.data()); });
      lsSet('tasks', state.tasks);
      dropHiddenActive();
      renderTasks(); renderTaskPicker(); renderStats(); renderTimer();
    }, storeFail);

    var antiguas = null;
    db.collection('sessions').orderBy('completedAt','desc').limit(1000).onSnapshot(async function(snap){
      var recientes = snap.docs.map(function(d){ return Object.assign({ id:d.id }, d.data()); });
      if (recientes.length === 1000 && antiguas === null) {
        try { antiguas = await leerSesiones(recientes[999].completedAt); }
        catch(e){ console.warn('Pastas Pomodoro: no se pudo leer el historial antiguo.', e); }
      }
      var ids = {};
      var todas = recientes.concat(antiguas || []).filter(function(x){
        if (ids[x.id]) return false;
        ids[x.id] = true;
        return true;
      });
      var pendientes = lsGet('pendientes', []).filter(function(x){ return !ids[x.id]; });
      state.sessions = pendientes.concat(todas);
      state.cloudCount = todas.length;
      state.pendingCount = pendientes.length;
      state.storeError = false;
      lsSet('sessions', state.sessions);
      renderTasks(); renderStats(); renderStorageStatus();
    }, storeFail);

    db.doc('meta/settings').onSnapshot(function(snap){
      var antes = [state.settings.focus, state.settings.short, state.settings.long].join();
      state.settings = Object.assign({}, DEFAULT_SETTINGS, snap.exists ? snap.data() : {});
      lsSet('settings', state.settings);
      if (state.settings.lang && state.settings.lang !== getLang()) { setLang(state.settings.lang); renderAll(); }
      var cambioDuracion = antes !== [state.settings.focus, state.settings.short, state.settings.long].join();
      if (!runtimeResumed) {
        runtimeResumed = true;
        resumeRuntimeIfAny();
      } else if (!state.running && cambioDuracion) {
        resetTimerToCurrentType();
      }
      renderSettingsForm();
    }, function(err){
      console.warn('Pastas Pomodoro: no se pudo sincronizar los ajustes.', err);
      if (!runtimeResumed) { runtimeResumed = true; resumeRuntimeIfAny(); }
    });
  }

  // Recupera el temporizador tras cerrar y abrir la app. La cuenta regresiva usa la hora
  // de fin (no un contador), así sigue correcta aunque iOS congele la app un rato.
  function resumeRuntimeIfAny(){
    var rt = loadRuntime();
    if (!rt || !rt.phaseEndAt) { resetTimerToCurrentType(); return; }

    state.currentType = rt.currentType;
    state.activeTaskId = rt.activeTaskId || '';
    state.cyclesDone = rt.cyclesDone || 0;
    setActiveTab(state.currentType);

    var secsLeft = Math.round((rt.phaseEndAt - Date.now()) / 1000);
    if (secsLeft > 0) {
      state.phaseEndAt = rt.phaseEndAt;
      state.remaining = secsLeft;
      state.running = true;
      startTicking();
    } else {
      // Se acabó con la app cerrada: registra esa fase y queda en pausa, sin encadenar las que faltaron.
      var finishedType = rt.currentType;
      var minutes = state.settings[typeKey(finishedType)];
      if (finishedType === 'focus') {
        logSession(minutes, 'focus', new Date(rt.phaseEndAt));
        state.cyclesDone = (rt.cyclesDone || 0) + 1;
        state.currentType = (state.cyclesDone % (state.settings.longEvery || 4) === 0) ? 'long' : 'short';
      } else {
        state.currentType = 'focus';
      }
      clearRuntime();
      setActiveTab(state.currentType);
      state.running = false;
      dropHiddenActive();
      state.phaseEndAt = null;
      state.remaining = state.settings[typeKey(state.currentType)] * 60;
    }
    renderTaskPicker(); renderTasks(); renderTimer();
  }

  // Cada cambio se guarda primero en memoria y localmente, y luego en la nube.
  async function addTask(name, colorId, sectionId){
    var localTask = { id: uid(), name: name, color: colorId, sectionId: sectionId || '', createdAt: new Date().toISOString() };
    state.tasks.push(localTask);
    lsSet('tasks', state.tasks);
    renderTasks(); renderTaskPicker();
    try { await db.doc('tasks/' + localTask.id).set(taskDoc(localTask)); }
    catch(e){ storeFail(e); }
  }

  async function addSection(name, color){
    var local = { id: uid(), name: name, color: color, createdAt: new Date().toISOString() };
    state.sections.push(local);
    lsSet('sections', state.sections);
    renderSections(); renderTasks(); renderTaskPicker(); renderStats();
    try { await db.doc('sections/' + local.id).set(sectionDoc(local)); }
    catch(e){ storeFail(e); }
  }

  async function deleteSection(id){
    var affected = state.tasks.filter(function(tk){ return tk.sectionId === id; });
    state.sections = state.sections.filter(function(x){ return x.id !== id; });
    affected.forEach(function(tk){ tk.sectionId = ''; });
    if (state.selectedSection === id) state.selectedSection = '';
    state.pendingDeleteSection = '';
    lsSet('sections', state.sections);
    lsSet('tasks', state.tasks);
    renderSections(); renderTasks(); renderTaskPicker(); renderStats();
    try {
      await db.doc('sections/' + id).delete();
      for (var i = 0; i < affected.length; i++) await db.doc('tasks/' + affected[i].id).set(taskDoc(affected[i]));
    } catch(e){ storeFail(e); }
  }

  async function setTaskSection(taskId, sectionId){
    var tk = state.tasks.find(function(x){ return x.id === taskId; });
    if (!tk) return;
    tk.sectionId = sectionId || '';
    lsSet('tasks', state.tasks);
    renderTasks(); renderTaskPicker(); renderStats();
    try { await db.doc('tasks/' + taskId).set(taskDoc(tk)); }
    catch(e){ storeFail(e); }
  }

  async function setTaskArchived(taskId, archived){
    var tk = state.tasks.find(function(x){ return x.id === taskId; });
    if (!tk) return;
    tk.archived = archived;
    lsSet('tasks', state.tasks);
    dropHiddenActive();
    renderTasks(); renderTaskPicker(); renderTimer();
    try { await db.doc('tasks/' + taskId).set(taskDoc(tk)); }
    catch(e){ storeFail(e); }
  }

  async function setSectionArchived(id, archived){
    var sec = sectionById(id);
    if (!sec) return;
    sec.archived = archived;
    if (state.pendingDeleteSection === id) state.pendingDeleteSection = '';
    lsSet('sections', state.sections);
    dropHiddenActive();
    renderSections(); renderTasks(); renderTaskPicker(); renderStats(); renderTimer();
    try { await db.doc('sections/' + id).set(sectionDoc(sec)); }
    catch(e){ storeFail(e); }
  }

  async function deleteTask(id){
    state.tasks = state.tasks.filter(function(tk){ return tk.id !== id; });
    lsSet('tasks', state.tasks);
    if (state.activeTaskId === id) state.activeTaskId = '';
    renderTasks(); renderTaskPicker();
    try { await db.doc('tasks/' + id).delete(); }
    catch(e){ storeFail(e); }
  }

  async function logSession(minutes, type, endedAt){
    var task = state.tasks.find(function(tk){ return tk.id === state.activeTaskId; });
    var end = (endedAt instanceof Date && !isNaN(endedAt)) ? endedAt : new Date();
    var record = {
      taskId: state.activeTaskId || null,
      taskName: task ? task.name : null,
      colorId: task ? task.color : null,
      sectionId: (task && task.sectionId) ? task.sectionId : null,
      minutes: minutes,
      type: type,
      startedAt: new Date(end.getTime() - minutes * 60000).toISOString(),
      completedAt: end.toISOString()
    };
    var localRecord = Object.assign({ id: uid() }, record);
    state.sessions.unshift(localRecord);
    lsSet('sessions', state.sessions);
    marcarPendiente(localRecord);
    renderTasks(); renderStats();
    try { await subirSesion(localRecord); }
    catch(e){ storeFail(e); }
  }

  async function saveSettings(patch){
    state.settings = Object.assign({}, state.settings, patch);
    lsSet('settings', state.settings);
    try { await db.doc('meta/settings').set(state.settings); }
    catch(e){ console.warn('Pastas Pomodoro: no se pudo guardar los ajustes en la nube.', e); }
  }

  // ---------- etiquetas y tareas ----------
  function renderLabelPicker(){
    var wrap = document.getElementById('labelPicker');
    wrap.innerHTML = '';
    LABELS.forEach(function(l){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'label-dot';
      b.style.background = l.hex;
      b.title = l.name;
      b.setAttribute('aria-label', l.name);
      b.setAttribute('aria-pressed', String(l.id === state.selectedLabel));
      b.addEventListener('click', function(){ state.selectedLabel = l.id; renderLabelPicker(); });
      wrap.appendChild(b);
    });
  }

  function pomodorosForTask(taskId){
    return state.sessions.filter(function(x){ return x.taskId === taskId && x.type === 'focus'; }).length;
  }
  function minutesForSection(sid){
    return state.sessions.reduce(function(acc, x){
      return (x.type === 'focus' && sectionOfSession(x) === sid) ? acc + (x.minutes || 0) : acc;
    }, 0);
  }

  function renderSectionColorPicker(){
    var wrap = document.getElementById('sectionColorPicker');
    wrap.innerHTML = '';
    if (!state.selectedSectionColor) state.selectedSectionColor = nextFreeColor();
    SECTION_COLORS.forEach(function(hex){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'label-dot';
      b.style.background = tono(hex);
      b.title = t('sections.color');
      b.setAttribute('aria-label', t('sections.color') + ' ' + hex);
      b.setAttribute('aria-pressed', String(hex === state.selectedSectionColor));
      b.addEventListener('click', function(){ state.selectedSectionColor = hex; renderSectionColorPicker(); });
      wrap.appendChild(b);
    });
  }

  function renderTaskSectionSelect(){
    var sel = document.getElementById('newTaskSection');
    var current = state.selectedSection;
    sel.innerHTML = '';
    var none = document.createElement('option'); none.value = ''; none.textContent = t('noSection'); sel.appendChild(none);
    activeSections().forEach(function(x){
      var o = document.createElement('option');
      o.value = x.id; o.textContent = x.name;
      sel.appendChild(o);
    });
    var sec = sectionById(current);
    sel.value = (sec && !sec.archived) ? current : '';
    state.selectedSection = sel.value;
    sel.hidden = activeSections().length === 0;
  }

  function renderSections(){
    var wrap = document.getElementById('sectionChips');
    var activas = activeSections();
    document.getElementById('sectionCountLabel').textContent = plural('sections.count', activas.length);
    document.getElementById('sectionEmptyNote').hidden = activas.length > 0;
    wrap.innerHTML = '';
    activas.forEach(function(sec){
      var chip = document.createElement('span');
      chip.className = 'sec-chip';
      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = tono(sec.color);
      var nm = document.createElement('span');
      nm.textContent = sec.name;
      var del = document.createElement('button');
      del.type = 'button';
      var pending = state.pendingDeleteSection === sec.id;
      del.className = pending ? 'confirm' : '';
      del.textContent = pending ? t('confirmDelete') : t('remove');
      del.title = t('sections.removeHint');
      del.addEventListener('click', function(){
        if (state.pendingDeleteSection === sec.id) { deleteSection(sec.id); return; }
        state.pendingDeleteSection = sec.id;
        renderSections();
        setTimeout(function(){
          if (state.pendingDeleteSection === sec.id) { state.pendingDeleteSection = ''; renderSections(); }
        }, 4000);
      });
      var arch = document.createElement('button');
      arch.type = 'button';
      arch.textContent = t('archive');
      arch.title = t('sections.archiveHint');
      arch.addEventListener('click', function(){ setSectionArchived(sec.id, true); });
      chip.appendChild(dot); chip.appendChild(nm); chip.appendChild(arch); chip.appendChild(del);
      wrap.appendChild(chip);
    });
    renderSectionColorPicker();
    renderTaskSectionSelect();
  }

  function buildTaskRow(tk){
    var row = document.createElement('div');
    row.className = 'task-row' + (tk.id === state.activeTaskId ? ' active' : '');
    row.tabIndex = 0;
    row.setAttribute('role','button');
    row.setAttribute('aria-pressed', String(tk.id === state.activeTaskId));

    var sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = labelHex(tk.color);

    var name = document.createElement('span');
    name.className = 'name';
    name.textContent = tk.name;

    var count = document.createElement('span');
    count.className = 'count';
    var n = pomodorosForTask(tk.id);
    count.innerHTML = '<span class="mono">' + n + '</span> ' + (n === 1 ? t('pomodoro1') : t('pomodoroN'));

    row.appendChild(sw); row.appendChild(name); row.appendChild(count);

    if (activeSections().length > 0) {
      var pick = document.createElement('select');
      pick.className = 'sec-pick';
      pick.setAttribute('aria-label', t('sections.of', { name: tk.name }));
      var none = document.createElement('option'); none.value = ''; none.textContent = t('noSection'); pick.appendChild(none);
      activeSections().forEach(function(x){
        var o = document.createElement('option');
        o.value = x.id; o.textContent = x.name;
        pick.appendChild(o);
      });
      pick.value = sectionById(tk.sectionId) ? tk.sectionId : '';
      pick.addEventListener('click', function(ev){ ev.stopPropagation(); });
      pick.addEventListener('change', function(){ setTaskSection(tk.id, pick.value); });
      row.appendChild(pick);
    }

    var arch = document.createElement('button');
    arch.className = 'del';
    arch.type = 'button';
    arch.title = t('tasks.archive');
    arch.setAttribute('aria-label', t('tasks.archive'));
    arch.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/></svg>';
    arch.addEventListener('click', function(ev){ ev.stopPropagation(); setTaskArchived(tk.id, true); });
    row.appendChild(arch);

    var del = document.createElement('button');
    del.className = 'del';
    del.type = 'button';
    del.title = t('tasks.delete');
    del.setAttribute('aria-label', t('tasks.delete'));
    del.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    del.addEventListener('click', function(ev){ ev.stopPropagation(); deleteTask(tk.id); });
    row.appendChild(del);

    function toggle(){
      state.activeTaskId = (state.activeTaskId === tk.id) ? '' : tk.id;
      if (state.running) saveRuntime();
      renderTasks(); renderTaskPicker(); renderTimer();
    }
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', function(ev){ if (ev.target === row && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); toggle(); } });
    return row;
  }

  function renderTasks(){
    var list = document.getElementById('taskList');
    var empty = document.getElementById('taskEmptyNote');
    var visibles = visibleTasks();
    document.getElementById('taskCountLabel').textContent = plural('tasks.count', visibles.length);
    list.innerHTML = '';
    renderArchive();

    var groups = activeSections().map(function(x){ return { id:x.id, name:x.name, color:x.color, tasks:[] }; });
    var byId = {};
    groups.forEach(function(g){ byId[g.id] = g; });
    var none = { id:'', name:t('noSection'), color:NONE_COLOR, tasks:[] };
    visibles.forEach(function(tk){ (byId[tk.sectionId] || none).tasks.push(tk); });
    if (none.tasks.length > 0) groups.push(none);

    empty.hidden = visibles.length > 0;
    empty.textContent = t(state.tasks.length > 0 ? 'tasks.allArchived' : 'tasks.empty');
    if (groups.length === 0) return;

    var showHead = activeSections().length > 0;
    groups.forEach(function(g){
      var box = document.createElement('div');
      box.className = 'task-group';
      if (showHead) {
        var head = document.createElement('div');
        head.className = 'group-head';
        var dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = tono(g.color);
        var gname = document.createElement('span');
        gname.className = 'gname';
        gname.textContent = g.name;
        var meta = document.createElement('span');
        meta.className = 'gmeta';
        meta.textContent = plural('tasks.count', g.tasks.length) + ' · ' + fmtHM(minutesForSection(g.id));
        head.appendChild(dot); head.appendChild(gname); head.appendChild(meta);
        box.appendChild(head);
      }
      if (g.tasks.length === 0) {
        var note = document.createElement('div');
        note.className = 'group-empty';
        note.textContent = t('tasks.groupEmpty');
        box.appendChild(note);
      }
      g.tasks.forEach(function(tk){ box.appendChild(buildTaskRow(tk)); });
      list.appendChild(box);
    });
  }

  // ---------- ventana de archivados ----------
  function archiveRow(color, title, meta, onRestore){
    var row = document.createElement('div');
    row.className = 'arch-row';
    var dot = document.createElement('span'); dot.className = 'swatch'; dot.style.background = color;
    var info = document.createElement('div'); info.className = 'arch-info';
    var nm = document.createElement('strong'); nm.textContent = title;
    var mt = document.createElement('span'); mt.textContent = meta;
    info.appendChild(nm); info.appendChild(mt);
    row.appendChild(dot); row.appendChild(info);
    if (onRestore) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn btn-ghost btn-mini';
      b.textContent = t('unarchive');
      b.addEventListener('click', onRestore);
      row.appendChild(b);
    }
    return row;
  }

  function renderArchive(){
    var secs = state.sections.filter(function(x){ return x.archived; });
    var tasks = state.tasks.filter(isHidden);
    var total = secs.length + tasks.length;
    document.getElementById('openArchive').textContent = t('archived') + (total ? ' (' + total + ')' : '');
    document.getElementById('archiveEmpty').hidden = total > 0;
    var secBox = document.getElementById('archivedSections');
    var taskBox = document.getElementById('archivedTasks');
    secBox.innerHTML = ''; taskBox.innerHTML = '';
    document.getElementById('archivedSectionsTitle').hidden = secs.length === 0;
    document.getElementById('archivedTasksTitle').hidden = tasks.length === 0;
    secs.forEach(function(x){
      var n = state.tasks.filter(function(tk){ return tk.sectionId === x.id; }).length;
      secBox.appendChild(archiveRow(tono(x.color), x.name, plural('tasks.count', n) + ' · ' + fmtHM(minutesForSection(x.id)),
        function(){ setSectionArchived(x.id, false); }));
    });
    tasks.forEach(function(tk){
      var sec = sectionById(tk.sectionId);
      var n = pomodorosForTask(tk.id);
      var meta = n + ' ' + (n === 1 ? t('pomodoro1') : t('pomodoroN')) + ' · ' + sectionName(tk.sectionId);
      var porSeccion = !!(sec && sec.archived);
      if (porSeccion) meta += ' · ' + t('archive.viaSection');
      // Si su sección está archivada, primero hay que desarchivar la sección.
      taskBox.appendChild(archiveRow(labelHex(tk.color), tk.name, meta, porSeccion ? null : function(){ setTaskArchived(tk.id, false); }));
    });
  }

  function renderTaskPicker(){
    var sel = document.getElementById('taskPicker');
    var current = state.activeTaskId;
    sel.innerHTML = '';
    var none = document.createElement('option'); none.value = ''; none.textContent = t('noTask'); sel.appendChild(none);
    function opt(tk){ var o = document.createElement('option'); o.value = tk.id; o.textContent = tk.name; return o; }
    var visibles = visibleTasks();
    var oculta = state.tasks.find(function(tk){ return tk.id === current && isHidden(tk); });
    if (activeSections().length === 0) {
      visibles.forEach(function(tk){ sel.appendChild(opt(tk)); });
    } else {
      activeSections().concat([{ id:'', name:t('noSection') }]).forEach(function(x){
        var ts = visibles.filter(function(tk){ return (sectionById(tk.sectionId) ? tk.sectionId : '') === x.id; });
        if (!ts.length) return;
        var og = document.createElement('optgroup');
        og.label = x.name;
        ts.forEach(function(tk){ og.appendChild(opt(tk)); });
        sel.appendChild(og);
      });
    }
    if (oculta) sel.appendChild(opt(oculta));
    sel.value = current;
    var task = state.tasks.find(function(tk){ return tk.id === current; });
    document.getElementById('taskSwatch').style.background = task ? labelHex(task.color) : 'var(--ink-soft)';
  }

  // ---------- temporizador ----------
  function fmt(sec){
    var m = Math.floor(sec/60), s = sec % 60;
    return (m<10?'0':'')+m+':'+(s<10?'0':'')+s;
  }

  function resetTimerToCurrentType(){
    stopTicking();
    state.running = false;
    state.phaseEndAt = null;
    state.remaining = state.settings[typeKey(state.currentType)] * 60;
    clearRuntime();
    var antes = state.activeTaskId;
    dropHiddenActive();
    if (antes !== state.activeTaskId) { renderTaskPicker(); renderTasks(); }
    renderTimer();
  }

  function renderTimer(){
    var num = document.getElementById('timeNum');
    num.textContent = fmt(state.remaining);
    num.classList.toggle('running', state.running);
    document.title = (state.running ? fmt(state.remaining)+' · ' : '') + 'Pastas Pomodoro';

    var full = state.remaining === state.settings[typeKey(state.currentType)] * 60;
    document.getElementById('startLabel').textContent = state.running ? t('pause') : (full ? t('start') : t('resume'));
    document.getElementById('startIcon').innerHTML = state.running
      ? '<rect x="2" y="1.5" width="4" height="13" rx="1"/><rect x="10" y="1.5" width="4" height="13" rx="1"/>'
      : '<path d="M3 1.8v12.4c0 .8.9 1.3 1.6.9l10-6.2c.7-.4.7-1.4 0-1.8l-10-6.2C3.9.5 3 1 3 1.8Z"/>';
    document.getElementById('startPause').classList.toggle('pause', state.running);

    var every = state.settings.longEvery || 4;
    var dots = document.getElementById('cycleDots');
    dots.innerHTML = '';
    for (var i=0;i<every;i++){
      var d = document.createElement('span');
      if (i < (state.cyclesDone % every)) d.className = 'filled';
      dots.appendChild(d);
    }

    var mins = state.settings[typeKey(state.currentType)];
    var task = state.tasks.find(function(tk){ return tk.id === state.activeTaskId; });
    var isBreak = TYPE_META[state.currentType].isBreak;
    var status = document.getElementById('statusLine');
    if (state.running) {
      status.innerHTML = (isBreak ? t('status.resting') : t('status.focusing')) +
        (task ? ' &mdash; <strong>'+escapeHtml(task.name)+'</strong>' : (isBreak ? '' : ' &mdash; <strong>' + t('status.noTaskStrong') + '</strong>'));
    } else {
      status.innerHTML = (isBreak ? t('status.readyRest') : t('status.readyStart')) + ' &mdash; <strong>' + mins + ' min</strong>.';
    }
  }

  function escapeHtml(s){ var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // Aviso visible (y notificación si está activada) cuando falta un minuto.
  function avisarUnMinuto(){
    var mins = state.settings[typeKey(state.currentType)];
    if (mins <= 1) return;
    var esDescanso = TYPE_META[state.currentType].isBreak;
    var titulo = esDescanso ? t('aviso.breakTitle') : t('aviso.focusTitle');
    var texto = esDescanso ? t('aviso.breakText') : t('aviso.focusText');
    beep();
    notifyPhaseEnd('⏳ ' + titulo, texto);
    var viejo = document.getElementById('avisoMinuto');
    if (viejo) viejo.remove();
    var box = document.createElement('div');
    box.className = 'aviso'; box.id = 'avisoMinuto'; box.setAttribute('role','alert');
    var txt = document.createElement('div');
    var s = document.createElement('strong'); s.textContent = titulo;
    var p = document.createElement('span'); p.textContent = texto;
    txt.appendChild(s); txt.appendChild(p);
    var ok = document.createElement('button');
    ok.type = 'button'; ok.textContent = t('ok');
    ok.addEventListener('click', function(){ box.remove(); });
    box.appendChild(txt); box.appendChild(ok);
    document.body.appendChild(box);
    setTimeout(function(){ if (box.parentNode) box.remove(); }, 15000);
  }

  function stopTicking(){ if (state.tickHandle) { clearInterval(state.tickHandle); state.tickHandle = null; } }

  function tick(){
    if (!state.running || !state.phaseEndAt) return;
    var secsLeft = Math.round((state.phaseEndAt - Date.now()) / 1000);
    if (secsLeft <= 0) { state.remaining = 0; completeCurrentPhase(); return; }
    if (secsLeft <= 60 && state.avisadoPara !== state.phaseEndAt) {
      state.avisadoPara = state.phaseEndAt;
      avisarUnMinuto();
    }
    state.remaining = secsLeft;
    renderTimer();
  }

  function startTicking(){ stopTicking(); state.tickHandle = setInterval(tick, 1000); }

  function toggleRunning(){
    state.running = !state.running;
    if (state.running) {
      ensureAudioContext(); // el toque real del usuario desbloquea el audio para después
      state.phaseEndAt = Date.now() + state.remaining * 1000;
      saveRuntime();
      startTicking();
    } else {
      state.phaseEndAt = null;
      clearRuntime();
      stopTicking();
    }
    renderTimer();
  }

  // Los navegadores silencian audio que no nace de un toque. Se crea UN contexto al tocar
  // Empezar y se reutiliza para cada pitido posterior.
  var audioCtx = null;
  function ensureAudioContext(){
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch(e){ audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function(){});
    return audioCtx;
  }

  function beep(){
    var ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      [0, 0.16].forEach(function(delay, i){
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = i===0 ? 880 : 1046.5;
        g.gain.value = 0.0001;
        o.connect(g); g.connect(ctx.destination);
        var tt = ctx.currentTime + delay;
        g.gain.exponentialRampToValueAtTime(0.11, tt+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tt+0.3);
        o.start(tt); o.stop(tt+0.32);
      });
    } catch(e){}
  }

  // En iPhone solo funcionan vía service worker (app instalada en inicio, iOS 16.4+).
  function notifyPhaseEnd(title, body){
    if (!state.settings.notifications) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var opts = { body: body, tag: 'pastas-pomodoro', icon: '/icon-192.png' };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function(reg){ return reg.showNotification(title, opts); })
        .catch(function(){ try { new Notification(title, opts); } catch(e){} });
    } else {
      try { new Notification(title, opts); } catch(e){}
    }
  }

  function completeCurrentPhase(){
    stopTicking();
    state.running = false;
    var finishedType = state.currentType;
    var minutes = state.settings[typeKey(finishedType)];
    var task = state.tasks.find(function(tk){ return tk.id === state.activeTaskId; });
    beep();
    if (finishedType === 'focus') {
      notifyPhaseEnd(t('done.focusTitle'), task ? t('done.focusTask', { task: task.name }) : t('done.focus'));
      logSession(minutes, 'focus');
      state.cyclesDone++;
      var nextType = (state.cyclesDone % (state.settings.longEvery||4) === 0) ? 'long' : 'short';
      switchType(nextType, state.settings.autoBreak);
    } else {
      notifyPhaseEnd(t('done.breakTitle'), t('done.break'));
      switchType('focus', state.settings.autoFocus);
    }
  }

  function switchType(type, autoStart){
    state.currentType = type;
    setActiveTab(type);
    resetTimerToCurrentType();
    if (autoStart) toggleRunning();
  }

  function setActiveTab(type){
    document.querySelectorAll('.tab').forEach(function(btn){
      var isSel = btn.getAttribute('data-type') === type;
      btn.setAttribute('aria-selected', String(isSel));
      btn.classList.toggle('is-break', isSel && TYPE_META[type].isBreak);
    });
  }

  // ---------- estadísticas ----------
  function pad2(n){ return (n<10?'0':'')+n; }
  function dayKey(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
  function monthKey(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1); }

  function fmtHM(totalMinutes){
    var h = Math.floor(totalMinutes/60), m = Math.round(totalMinutes%60);
    if (m === 60) { h++; m = 0; }
    return h + 'h ' + m + 'm';
  }

  var MIN_DATE = '2020-01-01';
  function parseDay(s){ var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

  // Periodo elegido: inicio incluido, fin excluido.
  function currentRange(){
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var start, last = today, monthly = false;
    if (state.range === 'custom') {
      start = parseDay(state.customFrom);
      last = parseDay(state.customTo);
      if (start > last) { var tmp = start; start = last; last = tmp; }
    } else if (state.range === 365) {
      start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
      monthly = true;
    } else {
      start = addDays(today, -(state.range - 1));
    }
    var days = Math.round((addDays(last, 1) - start) / 86400000);
    // Los periodos largos se agrupan por mes para que las barras se puedan leer.
    if (days > 92) monthly = true;
    return { start: start, last: last, end: addDays(last, 1), days: days, monthly: monthly };
  }

  function inChart(sess){ return !state.chartSections || !!state.chartSections[sectionOfSession(sess)]; }

  // Pomodoros que entran en las gráficas: dentro del periodo y de las secciones elegidas.
  function chartSessions(r){
    return state.sessions.filter(function(s){
      if (s.type !== 'focus') return false;
      var when = new Date(s.completedAt);
      return !isNaN(when) && when >= r.start && when < r.end && inChart(s);
    });
  }

  function buildBuckets(r, sessions){
    var DOW = t('dow'), MON = t('mon');
    var today = new Date();
    var buckets = [];
    if (r.monthly) {
      var variosAnios = (r.last.getFullYear() - r.start.getFullYear()) * 12 + r.last.getMonth() - r.start.getMonth() > 11;
      for (var d = new Date(r.start.getFullYear(), r.start.getMonth(), 1); d <= r.last; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        buckets.push({ key: monthKey(d), label: MON[d.getMonth()] + (variosAnios ? ' ' + String(d.getFullYear()).slice(2) : ''), tip: MON[d.getMonth()] + ' ' + d.getFullYear(), total:0, by:{}, isCurrent: monthKey(d) === monthKey(today) });
      }
    } else {
      for (var i = 0; i < r.days; i++) {
        var dd = addDays(r.start, i);
        buckets.push({ key: dayKey(dd), label: (r.days <= 7 ? DOW[dd.getDay()] : dd.getDate()+''), tip: DOW[dd.getDay()] + ' ' + dd.getDate() + ' ' + MON[dd.getMonth()], total:0, by:{}, isCurrent: dayKey(dd) === dayKey(today) });
      }
    }
    var map = {};
    buckets.forEach(function(b){ map[b.key] = b; });
    sessions.forEach(function(s){
      var when = new Date(s.completedAt);
      var b = map[r.monthly ? monthKey(when) : dayKey(when)];
      if (!b) return;
      var sid = sectionOfSession(s);
      b.total += s.minutes;
      b.by[sid] = (b.by[sid] || 0) + s.minutes;
    });
    return buckets;
  }

  // Reparte cada pomodoro entre las horas del reloj que toca (uno de 08:50 a 09:15 suma a las 08 y a las 09).
  function buildHourBuckets(sessions){
    var hours = [];
    for (var h=0; h<24; h++) hours.push({ label: pad2(h), tip: pad2(h) + ':00 – ' + pad2((h+1)%24) + ':00', total:0, by:{}, isCurrent:false });
    sessions.forEach(function(s){
      var end = new Date(s.completedAt);
      var begin = s.startedAt ? new Date(s.startedAt) : null;
      if (!begin || isNaN(begin)) begin = new Date(end.getTime() - (s.minutes || 0) * 60000);
      var sid = sectionOfSession(s);
      var cur = new Date(begin.getTime());
      var guard = 0;
      while (cur < end && guard++ < 48) {
        var nextHour = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), cur.getHours() + 1, 0, 0, 0);
        var segEnd = nextHour < end ? nextHour : end;
        var mins = (segEnd - cur) / 60000;
        var hb = hours[cur.getHours()];
        hb.total += mins;
        hb.by[sid] = (hb.by[sid] || 0) + mins;
        cur = segEnd;
      }
    });
    return hours;
  }

  // Días seguidos con al menos un pomodoro, contando desde hoy (o desde ayer si hoy aún no hay).
  function computeStreak(){
    var days = {};
    state.sessions.forEach(function(s){
      if (s.type !== 'focus') return;
      var d = new Date(s.completedAt);
      if (isNaN(d)) return;
      days[dayKey(d)] = true;
    });
    var cursor = new Date();
    if (!days[dayKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
    var streak = 0;
    while (days[dayKey(cursor)]) { streak++; cursor.setDate(cursor.getDate() - 1); }
    return streak;
  }

  function renderStreakBadge(){
    var streak = computeStreak();
    var pill = document.getElementById('streakPill');
    if (streak >= 1) { pill.hidden = false; document.getElementById('streakText').textContent = plural('days', streak); }
    else pill.hidden = true;
  }

  // Suma del periodo agrupada por día de la semana, de lunes a domingo.
  function buildWeekdayBuckets(sessions){
    var days = t('weekdays').map(function(w){ return { label:w[0], tip:w[1], total:0, by:{}, isCurrent:false }; });
    days[(new Date().getDay() + 6) % 7].isCurrent = true;
    sessions.forEach(function(s){
      var d = days[(new Date(s.completedAt).getDay() + 6) % 7];
      var sid = sectionOfSession(s);
      d.total += s.minutes;
      d.by[sid] = (d.by[sid] || 0) + s.minutes;
    });
    return days;
  }

  function renderWeekNote(days){
    var el = document.getElementById('weekNote');
    var best = null;
    days.forEach(function(d){ if (d.total > 0 && (!best || d.total > best.total)) best = d; });
    if (!best) { el.textContent = t('week.empty'); return; }
    el.innerHTML = t('week.best', { day: best.tip, time: fmtHM(best.total) });
  }

  function niceScale(maxMin){
    var steps = [5,10,15,30,60,120,180,240,300,600,1200,3000];
    var raw = Math.max(maxMin, 60) / 4;
    var step = steps.find(function(x){ return x >= raw; }) || Math.ceil(raw / 600) * 600;
    return { step: step, max: step * 4 };
  }

  function fmtAxis(val){
    if (val === 0) return '0';
    if (val < 60) return val + 'm';
    if (val % 60 === 0) return (val / 60) + 'h';
    return (Math.round(val / 6) / 10) + 'h';
  }

  function renderLegend(buckets){
    var el = document.getElementById('chartLegend');
    if (state.sections.length === 0) { el.hidden = true; el.innerHTML = ''; return; }
    var noneUsed = buckets.some(function(b){ return (b.by[''] || 0) > 0; });
    var items = state.sections.filter(function(x){
      var conDatos = buckets.some(function(b){ return (b.by[x.id] || 0) > 0; });
      var elegida = !state.chartSections || !!state.chartSections[x.id];
      return elegida && (conDatos || !x.archived);
    }).map(function(x){ return { name:x.name, color:tono(x.color) }; });
    if (noneUsed) items.push({ name:t('noSection'), color:NONE_COLOR });
    el.innerHTML = items.map(function(it){
      return '<span><i style="background:' + it.color + '"></i>' + escapeHtml(it.name) + '</span>';
    }).join('');
    el.hidden = false;
  }

  // Barras apiladas por sección: sirve para el gráfico por día/mes, día de la semana y hora.
  function drawStacked(svg, buckets){
    var W = 872, H = parseInt(svg.getAttribute('height'), 10) || 220;
    var padL = 44, padR = 12, padT = 14, padB = 30;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var maxMin = Math.max.apply(null, buckets.map(function(b){ return b.total; }).concat([60]));
    var sc = niceScale(maxMin);
    var gap = buckets.length > 60 ? 1 : (buckets.length > 20 ? 2 : 6);
    var barW = Math.max((plotW - gap*(buckets.length-1)) / buckets.length, 2);
    var order = state.sections.map(function(x){ return x.id; }).concat(['']);

    var parts = [];
    for (var i=0;i<=4;i++){
      var y = padT + plotH - (plotH * i/4);
      parts.push('<line class="gridline" x1="'+padL+'" x2="'+(W-padR)+'" y1="'+y+'" y2="'+y+'"/>');
      parts.push('<text x="'+(padL-8)+'" y="'+(y+4)+'" font-size="10.5" text-anchor="end">'+fmtAxis(sc.step*i)+'</text>');
    }
    buckets.forEach(function(b, idx){
      var x = padL + idx*(barW+gap);
      if (b.total <= 0) {
        parts.push('<rect class="bar-zero" x="'+x.toFixed(1)+'" y="'+(padT+plotH-1.5).toFixed(1)+'" width="'+barW.toFixed(1)+'" height="1.5"><title>'+escapeHtml(b.tip)+': 0m</title></rect>');
      } else {
        var yCur = padT + plotH;
        order.forEach(function(sid){
          var m = b.by[sid] || 0;
          if (m <= 0) return;
          var h = (m / sc.max) * plotH;
          yCur -= h;
          parts.push('<rect class="seg" x="'+x.toFixed(1)+'" y="'+yCur.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+h.toFixed(1)+'" fill="'+sectionColor(sid)+'"><title>'+escapeHtml(b.tip)+' · '+escapeHtml(sectionName(sid))+': '+fmtHM(m)+'</title></rect>');
        });
      }
      var showLabel = buckets.length <= 24 || idx % Math.ceil(buckets.length/10) === 0;
      if (showLabel) {
        parts.push('<text class="'+(b.isCurrent ? 'cur' : '')+'" x="'+(x+barW/2).toFixed(1)+'" y="'+(H-8)+'" font-size="10" text-anchor="middle">'+escapeHtml(b.label)+'</text>');
      }
    });
    svg.innerHTML = parts.join('');
  }

  function renderPeakNote(hours){
    var el = document.getElementById('peakNote');
    var best = null;
    hours.forEach(function(h){ if (h.total > 0 && (!best || h.total > best.total)) best = h; });
    if (!best) { el.textContent = t('hour.empty'); return; }
    el.innerHTML = t('hour.best', { hour: best.tip, time: fmtHM(best.total) });
  }

  // Todas encendidas = null. El primer toque deja solo esa sección; los siguientes suman o quitan.
  function toggleChartSection(id){
    if (!state.chartSections) { state.chartSections = {}; state.chartSections[id] = true; }
    else if (state.chartSections[id]) delete state.chartSections[id];
    else state.chartSections[id] = true;
    if (state.chartSections && !Object.keys(state.chartSections).length) state.chartSections = null;
    renderStats();
  }

  function renderSectionFilter(){
    var wrap = document.getElementById('sectionFilter');
    wrap.innerHTML = '';
    wrap.hidden = state.sections.length === 0;
    if (wrap.hidden) { state.chartSections = null; return; }
    // Olvida las secciones eliminadas.
    if (state.chartSections) {
      Object.keys(state.chartSections).forEach(function(id){ if (id && !sectionById(id)) delete state.chartSections[id]; });
      if (!Object.keys(state.chartSections).length) state.chartSections = null;
    }
    function chip(label, color, pressed, onClick){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'filter-chip';
      b.setAttribute('aria-pressed', String(pressed));
      if (color) { var dot = document.createElement('i'); dot.style.background = color; b.appendChild(dot); }
      b.appendChild(document.createTextNode(label));
      b.addEventListener('click', onClick);
      wrap.appendChild(b);
    }
    chip(t('filter.all'), '', !state.chartSections, function(){ state.chartSections = null; renderStats(); });
    state.sections.concat([{ id:'', name:t('noSection'), color:'' }]).forEach(function(x){
      var nombre = x.name + (x.archived ? ' (' + t('filter.archived') + ')' : '');
      chip(nombre, x.id ? tono(x.color) : NONE_COLOR, !!(state.chartSections && state.chartSections[x.id]),
        function(){ toggleChartSection(x.id); });
    });
  }

  function renderStats(){
    renderStreakBadge();
    renderSectionFilter();
    document.getElementById('customRange').hidden = state.range !== 'custom';
    var r = currentRange();
    var sessions = chartSessions(r);
    var buckets = buildBuckets(r, sessions);
    var totalMinutes = buckets.reduce(function(a,b){ return a+b.total; }, 0);

    document.getElementById('statTotal').textContent = fmtHM(totalMinutes);
    document.getElementById('statCount').textContent = sessions.length;
    document.getElementById('statAvg').textContent = fmtHM(totalMinutes / r.days);
    document.getElementById('dayChartTitle').textContent = r.monthly ? t('byMonth') : t('byDay');
    renderLegend(buckets);
    drawStacked(document.getElementById('chartSvg'), buckets);
    var week = buildWeekdayBuckets(sessions);
    drawStacked(document.getElementById('weekSvg'), week);
    renderWeekNote(week);
    var hours = buildHourBuckets(sessions);
    drawStacked(document.getElementById('hourSvg'), hours);
    renderPeakNote(hours);
  }

  function setupCustomRange(){
    var from = document.getElementById('rangeFrom'), to = document.getElementById('rangeTo');
    var today = new Date();
    state.customTo = dayKey(today);
    state.customFrom = dayKey(addDays(today, -29));
    from.value = state.customFrom; to.value = state.customTo;
    from.min = to.min = MIN_DATE;
    from.max = to.max = state.customTo;
    function onChange(){
      // Ignora fechas a medio escribir (por ejemplo, año 0002) o vacías.
      var hoy = dayKey(new Date());
      from.max = to.max = hoy;
      if (from.value >= MIN_DATE && from.value <= hoy) state.customFrom = from.value;
      if (to.value >= MIN_DATE && to.value <= hoy) state.customTo = to.value;
      renderStats();
    }
    from.addEventListener('change', onChange);
    to.addEventListener('change', onChange);
  }

  // ---------- ajustes ----------
  function renderSettingsForm(){
    applyTheme();
    document.getElementById('setFocus').value = state.settings.focus;
    document.getElementById('setShort').value = state.settings.short;
    document.getElementById('setLong').value = state.settings.long;
    document.getElementById('setEvery').value = state.settings.longEvery;
    document.getElementById('setAutoBreak').setAttribute('aria-checked', String(!!state.settings.autoBreak));
    document.getElementById('setAutoFocus').setAttribute('aria-checked', String(!!state.settings.autoFocus));
    document.getElementById('setLang').value = getLang();
    document.getElementById('accountEmail').textContent = t('account.signedAs', { email: user.email || user.displayName || '' });

    var supported = 'Notification' in window;
    var granted = supported && Notification.permission === 'granted';
    var denied = supported && Notification.permission === 'denied';
    document.getElementById('setNotifications').setAttribute('aria-checked', String(!!state.settings.notifications && granted));
    var status = document.getElementById('notifStatus');
    if (!supported) status.textContent = t('notif.unsupported');
    else if (denied || state.notifFallo) status.textContent = t('notif.blocked');
    else if (state.settings.notifications && granted) status.textContent = t('notif.on');
    else status.textContent = t('notif.off');
  }

  // ---------- importar historial (solo con ?importar en la dirección) ----------
  function setupImport(){
    var modal = document.getElementById('importModal');
    var statusEl = document.getElementById('importStatus');
    if (!new URLSearchParams(location.search).has('importar')) return;
    modal.hidden = false;
    document.getElementById('closeImport').addEventListener('click', function(){
      modal.hidden = true;
      history.replaceState(null, '', location.pathname);
    });
    document.getElementById('importFile').addEventListener('change', async function(e){
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        var data = JSON.parse(await file.text());
        var res = await importHistory(UID, data, function(done, total){ statusEl.textContent = t('import.working', { n: done + '/' + total }); });
        statusEl.textContent = t('import.done', res);
      } catch(err){
        statusEl.textContent = t('import.error', { msg: err && err.message ? err.message : String(err) });
      }
    });
  }

  // ---------- conexiones ----------
  function init(){
    document.querySelectorAll('.tab').forEach(function(btn){
      btn.addEventListener('click', function(){
        if (btn.getAttribute('data-type') === state.currentType) return;
        switchType(btn.getAttribute('data-type'), false);
      });
    });

    document.getElementById('startPause').addEventListener('click', toggleRunning);
    document.getElementById('resetBtn').addEventListener('click', resetTimerToCurrentType);
    document.getElementById('taskPicker').addEventListener('change', function(e){
      state.activeTaskId = e.target.value;
      if (state.running) saveRuntime();
      renderTaskPicker(); renderTasks(); renderTimer();
    });

    // El intervalo se congela con la app en segundo plano: al volver se pone al día.
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) tick(); });
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);

    document.getElementById('addTaskForm').addEventListener('submit', function(e){
      e.preventDefault();
      var input = document.getElementById('newTaskName');
      var name = input.value.trim();
      if (!name) return;
      addTask(name, state.selectedLabel, state.selectedSection);
      input.value = '';
    });
    document.getElementById('newTaskSection').addEventListener('change', function(e){ state.selectedSection = e.target.value; });

    document.getElementById('addSectionForm').addEventListener('submit', function(e){
      e.preventDefault();
      var input = document.getElementById('newSectionName');
      var name = input.value.trim();
      if (!name) return;
      var dup = state.sections.find(function(x){ return x.name.toLowerCase() === name.toLowerCase(); });
      // Crear una sección con el nombre de una archivada la desarchiva.
      if (dup) { if (dup.archived) setSectionArchived(dup.id, false); input.value = ''; return; }
      addSection(name, state.selectedSectionColor || nextFreeColor());
      state.selectedSectionColor = '';
      input.value = '';
      renderSectionColorPicker();
    });

    document.querySelectorAll('.range-toggle button').forEach(function(btn){
      btn.addEventListener('click', function(){
        document.querySelectorAll('.range-toggle button').forEach(function(b){ b.setAttribute('aria-selected','false'); });
        btn.setAttribute('aria-selected','true');
        var r = btn.getAttribute('data-range');
        state.range = r === 'custom' ? r : parseInt(r,10);
        renderStats();
      });
    });

    setupCustomRange();

    var archiveModal = document.getElementById('archiveModal');
    document.getElementById('openArchive').addEventListener('click', function(){ renderArchive(); archiveModal.hidden = false; });
    document.getElementById('closeArchive').addEventListener('click', function(){ archiveModal.hidden = true; });
    archiveModal.addEventListener('click', function(e){ if (e.target === archiveModal) archiveModal.hidden = true; });

    document.getElementById('themeBtn').addEventListener('click', function(){
      saveSettings({ theme: temaActual() === 'oscuro' ? 'claro' : 'oscuro' });
      applyTheme();
    });
    if (mqOscuro && mqOscuro.addEventListener) mqOscuro.addEventListener('change', applyTheme);

    var modal = document.getElementById('settingsModal');
    document.getElementById('openSettings').addEventListener('click', function(){ renderSettingsForm(); modal.hidden = false; });
    document.getElementById('closeSettings').addEventListener('click', function(){ modal.hidden = true; });
    modal.addEventListener('click', function(e){ if (e.target === modal) modal.hidden = true; });

    function bindNumber(id, key){
      document.getElementById(id).addEventListener('change', function(e){
        var v = Math.max(1, parseInt(e.target.value,10) || DEFAULT_SETTINGS[key]);
        var patch = {}; patch[key] = v;
        saveSettings(patch);
        if (!state.running) resetTimerToCurrentType();
      });
    }
    bindNumber('setFocus','focus');
    bindNumber('setShort','short');
    bindNumber('setLong','long');
    bindNumber('setEvery','longEvery');

    function bindSwitch(id, key){
      var el = document.getElementById(id);
      el.addEventListener('click', function(){
        var next = el.getAttribute('aria-checked') !== 'true';
        el.setAttribute('aria-checked', String(next));
        var patch = {}; patch[key] = next;
        saveSettings(patch);
      });
    }
    bindSwitch('setAutoBreak','autoBreak');
    bindSwitch('setAutoFocus','autoFocus');

    // Activar notificaciones es el toque que debe disparar la solicitud de permiso.
    document.getElementById('setNotifications').addEventListener('click', function(){
      var turningOn = this.getAttribute('aria-checked') !== 'true';
      if (!('Notification' in window)) { renderSettingsForm(); return; }
      if (turningOn && Notification.permission === 'default') {
        state.notifFallo = false;
        var listo = function(perm){
          if (perm !== 'granted') { state.notifFallo = true; saveSettings({ notifications: false }); }
          else saveSettings({ notifications: true });
          renderSettingsForm();
        };
        try {
          var pr = Notification.requestPermission(listo);
          if (pr && pr.then) pr.then(listo, function(){ listo('denied'); });
        } catch(e){ listo('denied'); }
      } else {
        saveSettings({ notifications: turningOn && Notification.permission === 'granted' });
        renderSettingsForm();
      }
    });

    document.getElementById('setLang').addEventListener('change', function(e){
      setLang(e.target.value);
      saveSettings({ lang: e.target.value });
      renderAll();
    });

    document.getElementById('signOutBtn').addEventListener('click', function(){
      if (state.running) clearRuntime();
      logOut();
    });

    setupImport();
    initStorage();
  }

  init();
}
