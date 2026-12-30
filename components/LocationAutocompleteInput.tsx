'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface LocationAutocompleteInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  onDeleteSuggestion?: (value: string) => void;
  placeholder?: string;
  orange?: boolean;
  helperText?: string;
  allowMultipleSlash?: boolean;
}

export default function LocationAutocompleteInput({
  id,
  value,
  onChange,
  suggestions,
  onDeleteSuggestion,
  placeholder,
  orange = true,
  helperText,
  allowMultipleSlash = false,
}: LocationAutocompleteInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', onOutside);
      return () => document.removeEventListener('mousedown', onOutside);
    }
  }, [isOpen]);

  // For slash-separated multi-entry (Consignor/Consignee), filter using the active segment after the last '/'
  const activeQuery = useMemo(() => {
    if (!allowMultipleSlash) return value.trim();
    const parts = value.split('/');
    return (parts[parts.length - 1] || '').trim();
  }, [value, allowMultipleSlash]);

  const filtered = useMemo(() => {
    const q = activeQuery.toLowerCase();
    if (!q) return suggestions;
    return suggestions.filter((s) => s.toLowerCase().includes(q));
  }, [suggestions, activeQuery]);

  const exactExists = useMemo(() => {
    const q = activeQuery.toLowerCase();
    if (!q) return true;
    return suggestions.some((s) => s.toLowerCase() === q);
  }, [suggestions, activeQuery]);

  const handleSelect = (selected: string) => {
    if (!allowMultipleSlash) {
      onChange(selected);
      setIsOpen(false);
      return;
    }
    const parts = value.split('/').map((p) => p.trim());
    parts[parts.length - 1] = selected;
    onChange(parts.filter(Boolean).join(' / '));
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <Input
        id={id}
        type="text"
        value={value}
        autoComplete="off"
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setIsOpen(false);
        }}
        placeholder={placeholder}
        className={
          orange
            ? 'focus-visible:ring-orange-500 focus:border-orange-500'
            : ''
        }
      />

      {helperText && (
        <p className="text-[11px] text-gray-500 mt-1">{helperText}</p>
      )}

      {isOpen && (filtered.length > 0 || !exactExists) && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-gray-200 bg-white shadow-lg max-h-52 overflow-y-auto">
          {!exactExists && activeQuery && (
            <div
              className={`px-3 py-2 text-xs flex items-center gap-1.5 border-b border-gray-100 ${
                orange ? 'bg-orange-50 text-orange-800' : 'bg-blue-50 text-blue-800'
              }`}
            >
              <Plus className="h-3.5 w-3.5 flex-shrink-0" />
              <span>
                Will save <strong>&ldquo;{activeQuery}&rdquo;</strong> to suggestions on submit
              </span>
            </div>
          )}

          {filtered.map((item) => (
            <div
              key={item}
              className={`flex items-center justify-between px-3 py-2 text-sm cursor-pointer group ${
                orange ? 'hover:bg-orange-50' : 'hover:bg-blue-50'
              }`}
              onMouseDown={(e) => {
                // Prevent input blur before selection
                if ((e.target as HTMLElement).closest('button')) return;
                e.preventDefault();
                handleSelect(item);
              }}
            >
              <span className="truncate flex-1 text-gray-800">{item}</span>
              {onDeleteSuggestion && (
                <button
                  type="button"
                  title="Remove saved suggestion"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onDeleteSuggestion(item);
                  }}
                  className="ml-2 p-1 rounded opacity-0 group-hover:opacity-100 text-red-500 hover:bg-red-50 transition-opacity"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
