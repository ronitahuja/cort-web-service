import { useState, lazy, Suspense, useCallback } from "react";
import { Menu, Shield } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";

// Lazy load components for code splitting
const ServiceSidebar = lazy(() => import("./components/ServiceSidebar"));
const PostEventService = lazy(() => import("./components/PostEventService"));
const PreEventService = lazy(() => import("./components/PreEventService"));
const ProcessingStatusService = lazy(() => import("./components/ProcessingStatusService"));
const VideoLibrary = lazy(() => import("./components/VideoLibrary"));

// Premium loading spinner
const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="relative">
      <div className="w-12 h-12 rounded-full border-2 border-brand-500/20 border-t-brand-500 animate-spin"></div>
      <div className="absolute inset-0 w-12 h-12 rounded-full border-2 border-transparent border-b-brand-400/30 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
    </div>
  </div>
);

function App() {
  const [currentService, setCurrentService] = useState("post-event");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleServiceSelect = useCallback((serviceId) => {
    setCurrentService(serviceId);
  }, []);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);

  const serviceLabels = {
    "post-event": "Post Event Analysis",
    "pre-event": "Pre Event Setup",
    "processing-status": "Processing Status",
    "video-library": "Video Library",
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-surface-950 relative">
        {/* Ambient background gradients */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-[40%] -left-[20%] w-[70%] h-[70%] rounded-full bg-brand-600/[0.04] blur-[120px]" />
          <div className="absolute -bottom-[30%] -right-[20%] w-[60%] h-[60%] rounded-full bg-brand-500/[0.03] blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[50%] h-[50%] rounded-full bg-brand-700/[0.02] blur-[100px]" />
          {/* Subtle grid overlay */}
          <div className="absolute inset-0 bg-grid opacity-50" />
        </div>

        {/* Service Sidebar */}
        <Suspense fallback={null}>
          <ServiceSidebar
            isOpen={isSidebarOpen}
            onClose={closeSidebar}
            onServiceSelect={handleServiceSelect}
            currentService={currentService}
          />
        </Suspense>

        {/* Header */}
        <header className="relative z-10 border-b bg-surface-950/80 backdrop-blur-xl" style={{ borderColor: 'rgba(59,108,247,0.06)' }}>
          <div className="px-6 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Menu Button */}
              <button
                onClick={openSidebar}
                className="group relative p-2.5 rounded-xl transition-all duration-200 hover:bg-brand-500/10"
                title="Open Services Menu"
                aria-label="Open Services Menu"
                style={{ border: '1px solid rgba(59,108,247,0.1)' }}
              >
                <Menu className="w-5 h-5 text-slate-300 group-hover:text-brand-400 transition-colors" />
              </button>

              {/* Logo */}
              <div className="flex items-center gap-3">
                <div className="relative">
                  <img
                    src="/logo.jpeg"
                    alt="CORT-ai Logo"
                    className="w-9 h-9 rounded-lg object-cover ring-1 ring-white/10"
                    loading="lazy"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextElementSibling.style.display = 'flex';
                    }}
                  />
                  {/* Fallback icon */}
                  <div className="hidden w-9 h-9 rounded-lg items-center justify-center bg-gradient-to-br from-brand-500 to-brand-700">
                    <Shield className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="flex flex-col">
                  <h1 className="text-lg font-bold tracking-tight text-white leading-none">
                    CORT<span className="text-gradient">-ai</span>
                  </h1>
                  <span className="text-[10px] font-medium text-slate-500 tracking-wider uppercase">
                    Forensic Intelligence
                  </span>
                </div>
              </div>
            </div>

          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 max-w-7xl mx-auto px-6 py-10">
          <Suspense fallback={<LoadingFallback />}>
            <ErrorBoundary>
              <div style={{ display: currentService === 'post-event' ? 'block' : 'none' }}>
                <PostEventService />
              </div>
              <div style={{ display: currentService === 'pre-event' ? 'block' : 'none' }}>
                <PreEventService />
              </div>
              <div style={{ display: currentService === 'video-library' ? 'block' : 'none' }}>
                <VideoLibrary />
              </div>
              <div style={{ display: currentService === 'processing-status' ? 'block' : 'none' }}>
                <ProcessingStatusService />
              </div>
            </ErrorBoundary>
          </Suspense>

          {/* Footer */}
          <div className="mt-12 py-6 text-center divider">
            <p className="text-xs text-slate-600 font-medium tracking-wide">
              CORT-ai &bull; Find what matters. Instantly.
            </p>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
