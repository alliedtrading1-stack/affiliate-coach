'use client';
import { useState } from 'react';
export function Copy({ text, label }: { text: string; label: string }) {
  const [done, set] = useState(false);
  return <button onClick={async () => { await navigator.clipboard.writeText(text); set(true); setTimeout(() => set(false), 2000); }} style={{ font: 'inherit', padding: '8px 14px', marginRight: 8, borderRadius: 10, border: 0, background: done ? '#7a6f64' : '#1f6f54', color: '#fff' }}>{done ? 'Copied' : label}</button>;
}
