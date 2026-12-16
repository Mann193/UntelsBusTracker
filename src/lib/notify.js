// Notificaciones del sistema vía service worker (funcionan con la app abierta o en segundo plano).
export const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
export const notifPermission = () => (notifSupported() ? Notification.permission : 'unsupported')

export async function enableNotifications() {
  if (!notifSupported()) return 'unsupported'
  const p = await Notification.requestPermission()
  if (p === 'granted') systemNotify('Notificaciones activadas', 'Te avisaremos cuando tu bus inicie ruta y cuando cambien tus tickets.')
  return p
}

export async function systemNotify(title, body, url) {
  if (!notifSupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.ready
    await reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url } })
  } catch {
    try { new Notification(title, { body, icon: '/icons/icon-192.png' }) } catch { /* ignorar */ }
  }
}
