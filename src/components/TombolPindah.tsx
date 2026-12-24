'use client';
import { useFormStatus } from 'react-dom';

export default function TombolPindah({ active, children, className }: { active: boolean; children: React.ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return <button disabled={active || pending} aria-current={active ? 'true' : undefined} className={className}>{children}{pending && <span role="status" className="text-xs">Memindahkan…</span>}</button>;
}
