export const STATUS = {
  nuevo:         { label: 'Nuevo',         cls: 'bg-sky-100 text-sky-700',       dot: 'bg-sky-500' },
  en_aprobacion: { label: 'En aprobación', cls: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500' },
  en_proceso:    { label: 'En proceso',    cls: 'bg-amber-100 text-amber-800',   dot: 'bg-amber-500' },
  resuelto:      { label: 'Resuelto',      cls: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  cerrado:       { label: 'Cerrado',       cls: 'bg-slate-200 text-slate-700',   dot: 'bg-slate-500' },
}
export const STATUS_ORDER = ['nuevo', 'en_aprobacion', 'en_proceso', 'resuelto', 'cerrado']
export const OPEN_STATUSES = ['nuevo', 'en_aprobacion', 'en_proceso']

export const PRIORITY = {
  1: { label: 'P1 · Crítica', short: 'P1', cls: 'bg-red-600 text-white',     workaround: 'Reinicio cloud + notificación masiva con hora de salida confirmada (KB-004).' },
  2: { label: 'P2 · Alta',    short: 'P2', cls: 'bg-orange-500 text-white',  workaround: 'Activar GPS de respaldo en la app del conductor + aviso "Unidad en ruta" (KB-002).' },
  3: { label: 'P3 · Media',   short: 'P3', cls: 'bg-amber-300 text-amber-950', workaround: 'Ajuste manual del aforo desde el panel administrativo (KB-003).' },
  4: { label: 'P4 · Baja',    short: 'P4', cls: 'bg-slate-200 text-slate-700', workaround: 'Aplicación de la guía KB-001 (restablecimiento de token).' },
}
export const SLA_MIN = { 1: [5, 15], 2: [10, 20], 3: [15, 120], 4: [30, 1440] }

export const IMPACT = [
  { value: 'alto',  label: 'Todas las unidades o todos los usuarios' },
  { value: 'medio', label: 'Una unidad o una ruta' },
  { value: 'bajo',  label: 'Solo a mí (un usuario)' },
]
export const URGENCY = [
  { value: 'alta',  label: 'El bus sale en menos de 30 min' },
  { value: 'media', label: 'Afecta durante la jornada' },
  { value: 'baja',  label: 'Sin efecto inmediato' },
]

export const ROLE = {
  estudiante:    'Estudiante',
  conductor:     'Conductor',
  transporte:    'Unidad de Transporte',
  mesa_ayuda:    'Mesa de Ayuda TI',
  resolutor:     'Resolutor N2',
  product_owner: 'Product Owner',
}
export const STAFF_ROLES = ['mesa_ayuda', 'resolutor', 'product_owner']
export const isStaff = (role) => STAFF_ROLES.includes(role)
export const isMobileRole = (role) => role === 'estudiante' || role === 'conductor'

export const CHANNEL = { app: 'App móvil', portal: 'Portal web', correo: 'Correo institucional' }

export const EVENT_LABEL = {
  creado: 'Registrado', asignado: 'Asignado', nota: 'Nota', escalado: 'Escalado', resuelto: 'Resuelto',
  cerrado: 'Cerrado', reabierto: 'Reabierto', aprobado: 'Aprobado', rechazado: 'Rechazado',
  alerta_sla: 'Alerta SLA', cambio_aplicado: 'Cambio aplicado', cierre_automatico: 'Cierre automático', problema: 'Problema',
}
