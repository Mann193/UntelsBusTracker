import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, AlertTriangle, Bell, X } from 'lucide-react'

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((msg, kind = 'ok', title) => {
    const id = Math.random().toString(36).slice(2)
    setItems((x) => [...x, { id, msg, kind, title }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'error' ? 6000 : 4500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed top-3 inset-x-0 z-[2000] flex flex-col items-center gap-2 px-3 pointer-events-none">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-sm card px-4 py-3 flex gap-3 items-start">
            {t.kind === 'error' ? <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              : t.kind === 'info' ? <Bell className="w-5 h-5 text-brand-600 shrink-0" />
              : <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            <div className="text-sm flex-1">
              {t.title && <div className="font-semibold">{t.title}</div>}
              <div className="text-slate-600">{t.msg}</div>
            </div>
            <button onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))}><X className="w-4 h-4 text-slate-400" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
