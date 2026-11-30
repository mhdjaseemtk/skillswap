'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';

const OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

// Three-way switch: Light, Dark, or follow the device.
export default function ThemeSwitch({ compact = false, className = '' }) {
  const [theme, setTheme] = useTheme();

  if (compact) {
    const i = OPTIONS.findIndex(o => o.id === theme);
    const cur = OPTIONS[i] ?? OPTIONS[2];
    const next = OPTIONS[(i + 1) % OPTIONS.length];
    return (
      <button onClick={() => setTheme(next.id)} className={`grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900 ${className}`}
        aria-label={`Theme: ${cur.label}. Switch to ${next.label}`} title={`Theme: ${cur.label}`}>
        <cur.icon size={18} />
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Theme" className={`grid grid-cols-3 gap-0.5 rounded-lg border border-slate-200 p-0.5 dark:border-slate-800 ${className}`}>
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <button key={id} role="radio" aria-checked={theme === id} onClick={() => setTheme(id)} title={label}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
            theme === id ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
          <Icon size={13} /> {label}
        </button>
      ))}
    </div>
  );
}
