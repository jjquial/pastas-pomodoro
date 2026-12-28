// Todos los textos de la interfaz, en español e inglés.
const STR = {
  es: {
    tagline: 'Un plato de enfoque a la vez.',
    'tab.focus': 'Pomodoro', 'tab.short': 'Descanso corto', 'tab.long': 'Descanso largo',
    start: 'Empezar', pause: 'Pausar', resume: 'Continuar', reset: 'Reiniciar',
    noTask: 'Sin tarea', currentTask: 'Tarea actual', cycleProgress: 'Progreso del ciclo',
    'status.focusing': 'Enfocado en', 'status.resting': 'Descansando', 'status.noTaskStrong': 'sin tarea',
    'status.readyStart': 'Listo para empezar', 'status.readyRest': 'Listo para descansar',
    sections: 'Secciones', 'sections.count1': '{n} sección', 'sections.countN': '{n} secciones',
    'sections.placeholder': 'Nueva sección, ej. Estudio o Lectura', create: 'Crear',
    'sections.empty': 'Crea tu primera sección para agrupar tareas y ver en qué se va tu tiempo.',
    'sections.color': 'Color de la sección', remove: 'Quitar', confirmDelete: '¿Eliminar?',
    'sections.removeHint': 'Sus tareas pasan a «Sin sección».', noSection: 'Sin sección',
    'sections.ofNew': 'Sección de la nueva tarea', 'sections.of': 'Sección de {name}',
    tasks: 'Tareas', 'tasks.count1': '{n} tarea', 'tasks.countN': '{n} tareas',
    'tasks.placeholder': 'Nueva tarea, ej. Repasar cálculo', add: 'Agregar',
    'tasks.empty': 'Aún no tienes tareas. Agrega una para empezar a etiquetar tus pomodoros.',
    'tasks.groupEmpty': 'Sin tareas todavía.', 'tasks.delete': 'Eliminar tarea',
    pomodoro1: 'pomodoro', pomodoroN: 'pomodoros',
    focusHours: 'Horas de enfoque', 'range.7': '7 días', 'range.30': '30 días', 'range.365': '1 año',
    'range.custom': 'Personalizado', 'range.from': 'Desde', 'range.to': 'Hasta',
    'filter.label': 'Secciones en las gráficas', 'filter.all': 'Todas', 'filter.archived': 'archivada',
    archive: 'Archivar', unarchive: 'Desarchivar', archived: 'Archivados',
    'tasks.archive': 'Archivar tarea', 'tasks.allArchived': 'No hay tareas activas. Revisa Archivados o agrega una.',
    'sections.archiveHint': 'La sección y sus tareas salen de las listas.',
    'archive.hint': 'No aparecen en las listas, pero sus pomodoros siguen en las gráficas.',
    'archive.empty': 'No has archivado nada.', 'archive.viaSection': 'vuelve al desarchivar su sección',
    periodTotal: 'Total del periodo', pomodoros: 'Pomodoros', dailyAvg: 'Promedio diario',
    byDay: 'Por día', byMonth: 'Por mes', byWeekday: 'Por día de la semana (suma del periodo)',
    byHour: 'Por hora del día (formato 24 h)',
    'chart.day': 'Gráfico de horas de enfoque por día y sección',
    'chart.week': 'Gráfico de horas de enfoque por día de la semana, de lunes a domingo',
    'chart.hour': 'Gráfico de horas de enfoque según la hora del día',
    'week.empty': 'Cuando completes pomodoros verás aquí qué días de la semana rindes más.',
    'week.best': 'Tu día más fuerte en este periodo: <strong>{day}</strong>, con <strong>{time}</strong>.',
    'hour.empty': 'Cuando completes pomodoros verás aquí a qué horas rindes más.',
    'hour.best': 'Tu hora más fuerte en este periodo: <strong>{hour}</strong>, con <strong>{time}</strong>.',
    days1: '{n} día', daysN: '{n} días',
    'theme.toLight': 'Cambiar a tema claro', 'theme.toDark': 'Cambiar a tema oscuro',
    settings: 'Ajustes', settingsTitle: 'Ajustes del temporizador', settingsHint: 'Duraciones en minutos, como en la cocina.',
    'set.focus': 'Pomodoro', 'set.short': 'Descanso corto', 'set.long': 'Descanso largo', 'set.every': 'Descanso largo cada',
    'set.autoBreak': 'Iniciar descansos automáticamente', 'set.autoFocus': 'Iniciar pomodoros automáticamente',
    'set.notifications': 'Notificaciones', 'set.language': 'Idioma', close: 'Cerrar',
    'notif.unsupported': 'Este dispositivo no soporta notificaciones. En iPhone, instala la app con "Agregar a inicio" primero.',
    'notif.blocked': 'No se pudieron activar: el sistema las bloqueó. El cuadro de aviso y el pitido siguen funcionando sin ellas.',
    'notif.on': 'Recibirás un aviso al terminar cada pomodoro o descanso, aunque estés en otra pestaña.',
    'notif.off': 'Actívalas para recibir un aviso al terminar un periodo, aunque cambies de pestaña o app.',
    'aviso.focusTitle': 'Falta 1 minuto de tu pomodoro', 'aviso.focusText': 'Ve cerrando lo que estás haciendo.',
    'aviso.breakTitle': 'Falta 1 minuto de descanso', 'aviso.breakText': 'Prepárate para volver al enfoque.',
    ok: 'Entendido',
    'done.focusTitle': '🍅 Pomodoro completo', 'done.focusTask': 'Terminaste "{task}". Hora de un descanso.',
    'done.focus': 'Hora de un descanso.', 'done.breakTitle': '⏱️ Descanso terminado', 'done.break': 'Listo para el próximo pomodoro.',
    'store.local': 'Guardando en este dispositivo.',
    'store.syncing': 'Sincronizando con la nube…',
    'store.synced': 'Sincronizado en la nube · {n} pomodoros',
    'store.pending': ' · {n} por subir',
    'store.error': 'No se pudo sincronizar con la nube; usando la copia de este dispositivo.',
    'login.lead': 'Inicia sesión para guardar tus pomodoros y verlos en todos tus dispositivos.',
    'login.google': 'Continuar con Google', 'login.error': 'No se pudo iniciar sesión. Intenta de nuevo.',
    'login.loading': 'Cargando…',
    'account.signedAs': 'Sesión iniciada como {email}', 'account.signOut': 'Cerrar sesión',
    'import.title': 'Importar historial', 'import.hint': 'Elige el archivo JSON exportado de la versión anterior. Se puede repetir sin duplicar.',
    'import.done': 'Listo: {s} pomodoros, {t} tareas y {c} secciones importados.', 'import.error': 'No se pudo importar: {msg}',
    'import.working': 'Importando… {n}',
    dow: ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'],
    mon: ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'],
    weekdays: [['Lun','Lunes'],['Mar','Martes'],['Mié','Miércoles'],['Jue','Jueves'],['Vie','Viernes'],['Sáb','Sábado'],['Dom','Domingo']]
  },
  en: {
    tagline: 'One plate of focus at a time.',
    'tab.focus': 'Pomodoro', 'tab.short': 'Short break', 'tab.long': 'Long break',
    start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset',
    noTask: 'No task', currentTask: 'Current task', cycleProgress: 'Cycle progress',
    'status.focusing': 'Focusing on', 'status.resting': 'On a break', 'status.noTaskStrong': 'no task',
    'status.readyStart': 'Ready to start', 'status.readyRest': 'Ready for a break',
    sections: 'Sections', 'sections.count1': '{n} section', 'sections.countN': '{n} sections',
    'sections.placeholder': 'New section, e.g. Study or Reading', create: 'Create',
    'sections.empty': 'Create your first section to group tasks and see where your time goes.',
    'sections.color': 'Section color', remove: 'Remove', confirmDelete: 'Delete?',
    'sections.removeHint': 'Its tasks move to "No section".', noSection: 'No section',
    'sections.ofNew': 'Section for the new task', 'sections.of': 'Section of {name}',
    tasks: 'Tasks', 'tasks.count1': '{n} task', 'tasks.countN': '{n} tasks',
    'tasks.placeholder': 'New task, e.g. Review calculus', add: 'Add',
    'tasks.empty': 'No tasks yet. Add one to start labeling your pomodoros.',
    'tasks.groupEmpty': 'No tasks yet.', 'tasks.delete': 'Delete task',
    pomodoro1: 'pomodoro', pomodoroN: 'pomodoros',
    focusHours: 'Focus hours', 'range.7': '7 days', 'range.30': '30 days', 'range.365': '1 year',
    'range.custom': 'Custom', 'range.from': 'From', 'range.to': 'To',
    'filter.label': 'Sections shown in charts', 'filter.all': 'All', 'filter.archived': 'archived',
    archive: 'Archive', unarchive: 'Unarchive', archived: 'Archived',
    'tasks.archive': 'Archive task', 'tasks.allArchived': 'No active tasks. Check Archived or add one.',
    'sections.archiveHint': 'The section and its tasks leave the lists.',
    'archive.hint': 'Hidden from the lists, but their pomodoros stay in the charts.',
    'archive.empty': 'Nothing archived yet.', 'archive.viaSection': 'returns when its section is unarchived',
    periodTotal: 'Period total', pomodoros: 'Pomodoros', dailyAvg: 'Daily average',
    byDay: 'By day', byMonth: 'By month', byWeekday: 'By weekday (period total)',
    byHour: 'By hour of day (24 h)',
    'chart.day': 'Chart of focus hours by day and section',
    'chart.week': 'Chart of focus hours by weekday, Monday to Sunday',
    'chart.hour': 'Chart of focus hours by hour of day',
    'week.empty': 'Once you complete pomodoros, you will see which weekdays you focus best.',
    'week.best': 'Your strongest day this period: <strong>{day}</strong>, with <strong>{time}</strong>.',
    'hour.empty': 'Once you complete pomodoros, you will see which hours you focus best.',
    'hour.best': 'Your strongest hour this period: <strong>{hour}</strong>, with <strong>{time}</strong>.',
    days1: '{n} day', daysN: '{n} days',
    'theme.toLight': 'Switch to light theme', 'theme.toDark': 'Switch to dark theme',
    settings: 'Settings', settingsTitle: 'Timer settings', settingsHint: 'Durations in minutes, like in the kitchen.',
    'set.focus': 'Pomodoro', 'set.short': 'Short break', 'set.long': 'Long break', 'set.every': 'Long break every',
    'set.autoBreak': 'Start breaks automatically', 'set.autoFocus': 'Start pomodoros automatically',
    'set.notifications': 'Notifications', 'set.language': 'Language', close: 'Close',
    'notif.unsupported': 'This device does not support notifications. On iPhone, install the app with "Add to Home Screen" first.',
    'notif.blocked': 'Could not turn them on: the system blocked them. The on-screen alert and the beep still work.',
    'notif.on': 'You will get an alert when each pomodoro or break ends, even in another tab.',
    'notif.off': 'Turn them on to get an alert when a period ends, even if you switch tabs or apps.',
    'aviso.focusTitle': '1 minute left in your pomodoro', 'aviso.focusText': 'Start wrapping up what you are doing.',
    'aviso.breakTitle': '1 minute left in your break', 'aviso.breakText': 'Get ready to focus again.',
    ok: 'Got it',
    'done.focusTitle': '🍅 Pomodoro done', 'done.focusTask': 'You finished "{task}". Time for a break.',
    'done.focus': 'Time for a break.', 'done.breakTitle': '⏱️ Break over', 'done.break': 'Ready for the next pomodoro.',
    'store.local': 'Saving on this device.',
    'store.syncing': 'Syncing with the cloud…',
    'store.synced': 'Synced to the cloud · {n} pomodoros',
    'store.pending': ' · {n} waiting to upload',
    'store.error': 'Could not sync with the cloud; using this device\'s copy.',
    'login.lead': 'Sign in to save your pomodoros and see them on all your devices.',
    'login.google': 'Continue with Google', 'login.error': 'Could not sign in. Please try again.',
    'login.loading': 'Loading…',
    'account.signedAs': 'Signed in as {email}', 'account.signOut': 'Sign out',
    'import.title': 'Import history', 'import.hint': 'Choose the JSON file exported from the previous version. Safe to repeat, it will not duplicate.',
    'import.done': 'Done: {s} pomodoros, {t} tasks and {c} sections imported.', 'import.error': 'Import failed: {msg}',
    'import.working': 'Importing… {n}',
    dow: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
    mon: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    weekdays: [['Mon','Monday'],['Tue','Tuesday'],['Wed','Wednesday'],['Thu','Thursday'],['Fri','Friday'],['Sat','Saturday'],['Sun','Sunday']]
  }
};

const LANG_KEY = 'pastas_lang';

export function detectLang() {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'es' || saved === 'en') return saved;
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  return nav.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let lang = detectLang();

export function getLang() { return lang; }

export function setLang(l) {
  if (l !== 'es' && l !== 'en') return;
  lang = l;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  document.documentElement.lang = l;
  applyStatic();
}

export function t(key, vars) {
  let s = STR[lang][key];
  if (s === undefined) s = STR.es[key];
  if (s === undefined) return key;
  if (typeof s === 'string' && vars) {
    s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  }
  return s;
}

// Cuenta con singular/plural: plural('days', 3) -> "3 días"
export function plural(base, n) {
  return t(base + (n === 1 ? '1' : 'N'), { n });
}

// Rellena los textos fijos del HTML marcados con data-i18n, data-i18n-placeholder, etc.
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
}

document.documentElement.lang = lang;
