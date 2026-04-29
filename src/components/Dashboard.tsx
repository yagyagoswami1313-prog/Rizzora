import React, { useEffect, useState } from 'react';
import { getAnalysisLogs } from '../lib/firebase';
import { motion } from 'framer-motion';
import { Users, Activity, Clock, ChevronLeft } from 'lucide-react';

export const Dashboard: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const data = await getAnalysisLogs();
        setLogs(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  return (
    <div className="flex flex-col h-full bg-nebula-deep text-white overflow-hidden p-4 md:p-8">
      <div className="max-w-5xl mx-auto w-full flex flex-col h-full">
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="w-10 h-10 flex items-center justify-center bg-white/[0.03] hover:bg-white/[0.08] rounded-xl border border-white/5 transition-all text-white/40 hover:text-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold font-display tracking-tight text-white/90">
              Insight Console
            </h1>
          </div>
          <div className="px-3 py-1 bg-nebula-teal/10 rounded-full border border-nebula-teal/20 text-nebula-teal text-[10px] font-black uppercase tracking-widest">
            Admin Access
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Analyses', val: logs.length, icon: Users, color: 'nebula-violet' },
            { label: 'System', val: 'Optimal', icon: Activity, color: 'nebula-teal' },
            { label: 'Uptime', val: '99.9%', icon: Clock, color: 'nebula-rose' }
          ].map((stat, i) => (
            <div key={i} className="p-6 rounded-[2rem] bg-white/[0.02] border border-white/[0.04]">
              <div className={`w-10 h-10 bg-${stat.color}/10 rounded-xl flex items-center justify-center mb-3`}>
                <stat.icon className={`w-5 h-5 text-${stat.color}`} />
              </div>
              <p className="text-white/20 text-[10px] font-black uppercase tracking-widest mb-0.5">{stat.label}</p>
              <h3 className="text-xl font-bold text-white/80">{stat.val}</h3>
            </div>
          ))}
        </div>

        <div className="flex-1 bg-white/[0.01] rounded-[2.5rem] border border-white/[0.04] overflow-hidden flex flex-col">
          <div className="px-8 py-6 border-b border-white/[0.04] flex items-center justify-between bg-white/[0.01]">
            <h2 className="text-sm font-bold text-white/40 uppercase tracking-widest">Activity Stream</h2>
            <div className="flex items-center gap-2 opacity-30">
               <div className="w-1.5 h-1.5 bg-nebula-teal rounded-full animate-pulse"></div>
               <span className="text-[9px] font-black uppercase tracking-widest">Live</span>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-[1.5px] border-nebula-violet border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full opacity-10">
                <p className="text-[10px] font-black uppercase tracking-widest">No activity</p>
              </div>
            ) : (
              logs.map((log) => (
                <motion.div 
                  key={log.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col md:flex-row md:items-center justify-between p-4 bg-white/[0.01] hover:bg-white/[0.03] rounded-2xl border border-white/[0.03] transition-all"
                >
                  <div className="flex items-center gap-4 mb-3 md:mb-0">
                    <div className="w-9 h-9 bg-white/5 rounded-lg flex items-center justify-center text-[10px] text-white/20 font-black">
                      {log.userEmail?.[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-white/60 font-bold text-[13px] tracking-tight">{log.userEmail}</p>
                      <p className="text-[9px] text-white/20 font-black uppercase tracking-widest">
                        {new Date(log.timestamp?.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="px-2 py-0.5 bg-white/5 rounded-md text-[8px] font-black uppercase tracking-widest text-white/30 border border-white/5">
                      {log.inputType}
                    </div>
                    <div className="px-2 py-0.5 bg-nebula-violet/10 rounded-md text-[8px] font-black uppercase tracking-widest text-nebula-violet border border-nebula-violet/20">
                      {log.tone}
                    </div>
                    <div className="max-w-[150px] truncate text-[11px] text-white/20 italic font-medium">
                      {log.bestReplyExcerpt}
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
