import { memo } from "react";
import { Calendar, Upload } from "lucide-react";

const PreEventService = memo(() => {
  return (
    <div className="glass-card p-12 text-center max-w-3xl mx-auto">
      <div className="w-20 h-20 mx-auto bg-gradient-to-br from-blue-600 to-cyan-600 rounded-full flex items-center justify-center mb-6">
        <Calendar className="w-10 h-10 text-white" />
      </div>
      <h2 className="text-2xl font-bold text-white mb-4">Pre Event Service</h2>
      <p className="text-slate-400 mb-6">
        Upload and process videos before events to prepare for real-time analysis
      </p>
      <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/50 rounded-lg text-sm text-slate-300">
        <Upload className="w-4 h-4" />
        <span>Coming Soon</span>
      </div>
    </div>
  );
});

PreEventService.displayName = "PreEventService";

export default PreEventService;
