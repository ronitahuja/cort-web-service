import { useState, lazy, Suspense, useCallback } from "react";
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

  const serviceInfo = {
    "pre-event": {
      name: "Pre Event Service",
      description: "Upload and process videos before events to prepare for real-time analysis",
    },
    "post-event": {
      name: "Post Event Analysis",
      description: "Upload images or videos for AI-powered forensic analysis",
    },
    "processing-status": {
      name: "Processing Status",
      description: "Monitor video processing jobs and track analysis progress",
    },
    "video-library": {
      name: "Video Library",
      description: "View and manage your uploaded and processed videos",
    },
  };

  const handleServiceSelect = useCallback((serviceId) => {
    setCurrentService(serviceId);
  }, []);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);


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
          <div className="px-6 py-4 flex items-center">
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
                <p className="text-l text-slate-400 mt-0">Forensic Intelligence</p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content - Lazy loaded with error boundary */}
        <main className="relative z-10 max-w-7xl mx-auto px-6 py-12">
          {/* Service Title & Description */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-white">{serviceInfo[currentService]?.name}</h2>
            <p className="text-slate-400 mt-1">{serviceInfo[currentService]?.description}</p>
          </div>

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
