import { memo } from "react";
import { Calendar, Clock } from "lucide-react";

const PreEventService = memo(() => {
  return (
    <div className="animate-fade-in">
      {/* Section Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white tracking-tight">Pre Event Setup</h2>
        <p className="text-sm text-slate-500 mt-1">Prepare your surveillance infrastructure before events</p>
      </div>

      <div className="glass-card p-14 text-center max-w-3xl mx-auto">
        <div
          className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center mb-6"
          style={{
            background: 'linear-gradient(135deg, rgba(59, 108, 247, 0.15), rgba(37, 80, 237, 0.1))',
            border: '1px solid rgba(59, 108, 247, 0.15)',
          }}
        >
          <Calendar className="w-8 h-8 text-brand-400" />
        </div>
        <h3 className="text-xl font-bold text-white mb-3 tracking-tight">Pre Event Service</h3>
        <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
          Upload and process videos before events to prepare for real-time analysis and instant person-of-interest detection
        </p>
        <div
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400"
          style={{ background: 'rgba(59, 108, 247, 0.04)', border: '1px solid rgba(59, 108, 247, 0.08)' }}
        >
          <Clock className="w-4 h-4 text-brand-400" />
          <span>Coming Soon</span>
        </div>
      </div>
    </div>
  );
});

PreEventService.displayName = "PreEventService";

export default PreEventService;
