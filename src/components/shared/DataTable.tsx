import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  pageSize?: number;
}

export function DataTable<T extends Record<string, any>>({ columns, data, searchPlaceholder, searchValue, onSearchChange, pageSize = 10 }: DataTableProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const showToggle = data.length > pageSize;
  const visible = expanded ? data : data.slice(0, pageSize);

  return (
    <div className="lumina-card overflow-hidden">
      {onSearchChange && (
        <div className="px-3 py-2 border-b border-border/40">
          <input
            type="text"
            placeholder={searchPlaceholder || 'Search...'}
            value={searchValue}
            onChange={e => onSearchChange(e.target.value)}
            className="lumina-input max-w-xs text-[13px] py-1.5"
          />
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-border/60">
              {columns.map(col => (
                <th key={col.key} className="text-left px-3 py-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((item, i) => (
              <tr key={i} className="border-b border-border/20 last:border-0 hover:bg-muted/30 transition-colors">
                {columns.map(col => (
                  <td key={col.key} className="px-3 py-2 text-foreground">
                    {col.render ? col.render(item) : String(item[col.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
            {data.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {showToggle && (
        <button
          type="button"
          onClick={() => setExpanded(e => !e)}
          className="w-full flex items-center justify-center gap-1 py-2 text-[11px] font-medium text-primary hover:bg-primary/5 transition-colors border-t border-border/40"
        >
          {expanded ? <><ChevronUp size={13} /> Show Less</> : <><ChevronDown size={13} /> Show More ({data.length - pageSize})</>}
        </button>
      )}
    </div>
  );
}
