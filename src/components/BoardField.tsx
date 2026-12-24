import { useState } from 'react'

/** Saves when you leave the field, so nothing has to be confirmed. */
export default function BoardField({ label, value = '', rows, placeholder, max = 200, onSave }: { label: string; value?: string; rows?: number; placeholder?: string; max?: number; onSave: (value: string) => void }) {
  const [text, setText] = useState(value)
  const commit = () => { if (text !== value) onSave(text) }
  return <label className="pb-field">{label}{rows
    ? <textarea rows={rows} value={text} placeholder={placeholder} maxLength={20000} onChange={event => setText(event.target.value)} onBlur={commit} />
    : <input value={text} placeholder={placeholder} maxLength={max} onChange={event => setText(event.target.value)} onBlur={commit} />}</label>
}
