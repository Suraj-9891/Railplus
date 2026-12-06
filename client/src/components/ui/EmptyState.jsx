import { Inbox } from 'lucide-react';

export function EmptyState({ icon = Inbox, title, description, action }) {
  const IconTag = icon;
  return (
    <div className="glass-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-royal-600/10 text-royal-600 dark:bg-cyanx-500/15 dark:text-cyanx-400">
        <IconTag className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
