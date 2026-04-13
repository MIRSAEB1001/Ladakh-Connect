import React from 'react';
import { ChevronRight, User } from 'lucide-react';
import { BrandLockup } from './Brand';

interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  theme?: 'dark' | 'light';
}

export const Header: React.FC<HeaderProps> = ({ title, subtitle, showBack, onBack, rightAction, theme = 'dark' }) => (
  <div
    className={`sticky top-0 z-50 flex items-center px-4 py-3 shadow-[0_14px_30px_rgba(0,0,0,0.08)] backdrop-blur-md ${
      theme === 'dark'
        ? 'bg-gradient-to-r from-mmt-red to-mmt-darkRed text-white border-b border-white/10'
        : 'bg-white/95 text-gray-800 border-b border-gray-100'
    }`}
  >
    {showBack && (
      <button
        onClick={onBack}
        className={`mr-3 p-2 rounded-full transition ${
          theme === 'dark' ? 'hover:bg-white/10' : 'hover:bg-gray-100'
        }`}
      >
        <ChevronRight className="rotate-180" size={24} />
      </button>
    )}
    <div className="flex-1">
        {/ladakh\s*connect/i.test(title) ? (
          <BrandLockup showCaption={false} size="xs" />
        ) : (
          <h1 className="brand-emboss text-lg font-bold leading-tight tracking-tight">{title}</h1>
        )}
        {subtitle && <p className={`brand-subline-emboss text-xs mt-0.5 ${theme === 'dark' ? 'text-white/80' : 'text-gray-500'}`}>{subtitle}</p>}
    </div>
    {rightAction ? rightAction : (
      <div className={`p-2 rounded-full ${theme === 'dark' ? 'bg-white/15 border border-white/10' : 'bg-gray-100 border border-gray-200'}`}>
        <User size={20} className={theme === 'dark' ? 'text-white' : 'text-gray-600'} />
      </div>
    )}
  </div>
);
