import React from 'react';
import { PenSquare, BarChart3, Receipt, Settings, ShoppingBag } from 'lucide-react';

export type TabKey = 'sales' | 'dashboard' | 'reports' | 'tax' | 'settings' | 'products' | 'purchases' | 'guide';

interface BottomNavProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const tabs = [
    { key: 'sales' as TabKey, label: 'Ghi đơn', icon: PenSquare },
    { key: 'dashboard' as TabKey, label: 'Tổng quan', icon: BarChart3 },
    { key: 'tax' as TabKey, label: 'Thuế', icon: Receipt },
    { key: 'settings' as TabKey, label: 'Cài đặt', icon: Settings }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 max-w-md mx-auto px-2 py-1.5 shadow-lg">
      <div className="grid grid-cols-4 gap-1">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => onChangeTab(tab.key)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-90 ${
                isActive ? 'text-zalo-blue font-bold' : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
            >
              <div className={`relative p-1 rounded-xl transition ${isActive ? 'bg-zalo-light text-zalo-blue' : ''}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-0.5">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

