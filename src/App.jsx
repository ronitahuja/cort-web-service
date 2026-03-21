import { useState, lazy, Suspense, useCallback, useMemo } from "react";
import { Menu } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";

// Lazy load components for code splitting
const ServiceSidebar = lazy(() => import("./components/ServiceSidebar"));
const PostEventService = lazy(() => import("./components/PostEventService"));
const PreEventService = lazy(() => import("./components/PreEventService"));
const ProcessingStatusService = lazy(() => import("./components/ProcessingStatusService"));
const VideoLibrary = lazy(() => import("./components/VideoLibrary"));

// Minimal loading component
const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="animate-spin rounded-full h-12 w-12 border-2 border-cyan-500 border-t-transparent"></div>
  </div>
);

function App() {
  // Service navigation
  const [currentService, setCurrentService] = useState("post-event");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleServiceSelect = useCallback((serviceId) => {
    setCurrentService(serviceId);
  }, []);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);

  // Memoize content rendering
  const renderContent = useMemo(() => {
    switch (currentService) {
      case "post-event":
        return <PostEventService />;
      case "pre-event":
        return <PreEventService />;
      case "video-library":
        return <VideoLibrary />;
      case "processing-status":
        return <ProcessingStatusService />;
      default:
        return <PostEventService />;
    }
  }, [currentService]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
        {/* Service Sidebar - Lazy loaded */}
        <Suspense fallback={null}>
          <ServiceSidebar
            isOpen={isSidebarOpen}
            onClose={closeSidebar}
            onServiceSelect={handleServiceSelect}
            currentService={currentService}
          />
        </Suspense>

        {/* Simplified background */}
        <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 pointer-events-none" />

        {/* Header */}
        <header className="relative z-10 border-b border-white/10 bg-slate-900/50 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Menu Toggle Button */}
              <button
                onClick={openSidebar}
                className="p-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 rounded-lg transition-colors shadow-lg"
                title="Open Services Menu"
                aria-label="Open Services Menu"
              >
                <Menu className="w-5 h-5 text-white" />
              </button>

              <img
                src="/logo.jpeg"
                alt="CORT-ai Logo"
                className="w-10 h-10 rounded-lg object-cover"
                loading="lazy"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <h1 className="text-2xl font-bold text-white">CORT-ai</h1>
                <p className="text-xs text-slate-400">Web Service Portal</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>System Online</span>
            </div>
          </div>
        </header>

        {/* Main Content - Lazy loaded with error boundary */}
        <main className="relative z-10 max-w-7xl mx-auto px-6 py-12">
          <Suspense fallback={<LoadingFallback />}>
            <ErrorBoundary>
              {renderContent}
            </ErrorBoundary>
          </Suspense>

          {/* Footer Info */}
          <div className="mt-8 text-center text-sm text-slate-500">
            <p>CORT-ai • Find what matters. Instantly!</p>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
