import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';

interface GuideScreenProps {
  onBack: () => void;
}

export const GuideScreen: React.FC<GuideScreenProps> = ({ onBack }) => {
  const [articles, setArticles] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadGuides();
  }, []);

  const loadGuides = async () => {
    setIsLoading(true);
    try {
      const res = await api.getGuideArticles();
      setArticles(res);
      if (res.length > 0) setExpandedId(res[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-60px)] pb-14 bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs shrink-0">
        <button onClick={onBack} className="p-1 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center space-x-1 font-bold text-xs">
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <h2 className="font-extrabold text-sm text-slate-800">Cẩm nang thuế HKD 2026</h2>
        <div className="w-8" />
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 flex items-start space-x-2 text-xs text-blue-900">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Nội dung tải từ máy chủ:</span>
            <p className="text-[11px] text-blue-800 mt-0.5">
              Cập nhật liên tục các văn bản pháp lý mới nhất mà không cần tải lại ứng dụng.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-slate-400 text-xs">Đang tải bài viết...</div>
        ) : (
          articles.map(art => {
            const isExpanded = expandedId === art.id;
            return (
              <div key={art.id} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : art.id)}
                  className="w-full p-4 text-left flex items-center justify-between hover:bg-slate-50 transition"
                >
                  <div>
                    <span className="text-[10px] font-bold text-zalo-blue uppercase tracking-wider block mb-1">
                      {art.category}
                    </span>
                    <h3 className="font-bold text-xs text-slate-800">{art.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-1">{art.summary}</p>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 ml-2" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-2" />}
                </button>

                {isExpanded && (
                  <div className="p-4 pt-0 border-t border-slate-100 text-xs text-slate-700 leading-relaxed space-y-2 bg-slate-50/50">
                    <div className="whitespace-pre-line font-medium text-[11px] text-slate-600">
                      {art.content}
                    </div>
                    {art.disclaimer && (
                      <div className="text-[10px] text-amber-700 italic pt-2 border-t border-slate-200">
                        * {art.disclaimer}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

