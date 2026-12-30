'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { LogOut, Settings } from 'lucide-react';
import ProfileSettingsModal from './ProfileSettingsModal';
import { getCompanyConfig, getThemeClasses, isOrangeTheme } from '@/lib/company';

interface UserProfileDropdownProps {
  email?: string;
  name?: string;
  role?: string;
}

export default function UserProfileDropdown({ email, name, role }: UserProfileDropdownProps) {
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const sessionUser = session?.user as any;
  const company = getCompanyConfig(sessionUser?.companyId || sessionUser?.companyCode);
  const theme = getThemeClasses(isOrangeTheme(sessionUser));

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const displayName = name || email?.split('@')[0] || 'User';
  const initial = (name || email || 'U').charAt(0).toUpperCase();
  const isAdmin = role === 'CEO' || role === 'MANAGER';

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`w-10 h-10 rounded-full ${theme.avatarGradient} flex items-center justify-center text-white font-bold text-sm shadow-md hover:shadow-lg hover:scale-105 transition-all duration-200 cursor-pointer ring-2 ring-white/40`}
          title="Click to open profile menu"
        >
          {initial}
        </button>

        {isOpen && (
          <div className="absolute right-0 top-12 w-72 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
            <div className={`${theme.dropdownHeader} text-white px-6 py-8`}>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xl">
                  {initial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-lg truncate">{displayName}</p>
                  <p className={`${theme.dropdownSubtext} text-sm truncate`}>{email}</p>
                  <p className={`${theme.dropdownRoleText} text-xs mt-1 font-medium`}>
                    {role} • {company.shortName}
                  </p>
                </div>
              </div>
            </div>

            <div className="h-px bg-gray-200"></div>

            <div className="p-2">
              <button
                onClick={() => {
                  setIsOpen(false);
                  setShowSettings(true);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-gray-700 ${theme.dropdownHover} rounded-lg transition-colors text-sm font-medium`}
              >
                <Settings className={`w-4 h-4 ${theme.iconColor}`} />
                <span>Profile Settings {isAdmin && '(Admin)'}</span>
              </button>

              <button
                onClick={() => {
                  setIsOpen(false);
                  signOut({ redirect: true, callbackUrl: "/login" });
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>

            <div className="px-6 py-3 bg-gray-50 border-t border-gray-200">
              <p className="text-xs text-gray-500">LR Billing • {company.name}</p>
            </div>
          </div>
        )}
      </div>

      {showSettings && (
        <ProfileSettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          userRole={role}
          userName={displayName}
          userEmail={email}
        />
      )}
    </>
  );
}
