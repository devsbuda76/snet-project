import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  subtitle?: string;
}

export const StatCard = ({ title, value, icon: Icon, change, changeType = 'neutral', subtitle }: StatCardProps) => (
  <div className="bg-card border border-border/40 rounded-md px-4 py-3">
    <div className="flex items-center gap-2 text-muted-foreground mb-1">
      <Icon size={14} strokeWidth={1.8} />
      <span className="text-xs truncate">{title}</span>
    </div>
    <p className="text-2xl font-semibold text-foreground tabular-nums leading-tight">{value}</p>
    {change && (
      <p className={`text-xs mt-1 ${changeType === 'positive' ? 'text-emerald-600' : changeType === 'negative' ? 'text-red-500' : 'text-muted-foreground'}`}>
        {change}
      </p>
    )}
    {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
  </div>
);
