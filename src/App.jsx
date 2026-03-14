import { useState, lazy, Suspense, useCallback, useMemo } from "react";
import { Menu } from "lucide-react";

// Lazy load components for code splitting
const ServiceSidebar = lazy(() => import("./components/ServiceSidebar"));
const PostEventService = lazy(() => import("./components/PostEventService"));
const PreEventService = lazy(() => import("./components/PreEventService"));
const ProcessingStatusService = lazy(() => import("./components/ProcessingStatusService"));
const VideoLibrary = lazy(() => import("./components/VideoLibrary"));

// Minimal loading component
const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
  </div>
);

function App() {
  // Service navigation
  const [currentService, setCurrentService] = useState("post-event");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Processing videos tracking (jobs)
  const [processingVideos, setProcessingVideos] = useState([]);
  const [videos, setVideos] = useState([]);

  const handleServiceSelect = useCallback((serviceId) => {
    setCurrentService(serviceId);
  }, []);

  const handleJobCreated = useCallback((jobId, status, fileName, cameraId) => {
    const timestamp = new Date().toISOString();
    const newVideo = {
      jobId,
      fileName,
      cameraId,
      status,
      timestamp,
    };
    
    // Add to processing videos for status tracking
    setProcessingVideos((prevVideos) => [newVideo, ...prevVideos]);

    // Also add to videos library
    setVideos((prevVideos) => [newVideo, ...prevVideos]);
  }, []);

  const handleJobUpdate = useCallback((jobId, newStatus) => {
    const updatedAt = new Date().toISOString();
    
    // Update in processing videos
    setProcessingVideos((prevVideos) =>
      prevVideos.map((video) =>
        video.jobId === jobId
          ? { ...video, status: newStatus, updatedAt }
          : video
      )
    );

    // Also update in videos library
    setVideos((prevVideos) =>
      prevVideos.map((video) =>
        video.jobId === jobId
          ? { ...video, status: newStatus, updatedAt }
          : video
      )
    );
  }, []);

  const handleDeleteVideo = useCallback((videoId) => {
    setVideos((prevVideos) => prevVideos.filter((video) => video.jobId !== videoId));
    setProcessingVideos((prevVideos) => prevVideos.filter((video) => video.jobId !== videoId));
  }, []);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);

  // Memoize content rendering
  const renderContent = useMemo(() => {
    switch (currentService) {
      case "post-event":
        return <PostEventService onJobCreated={handleJobCreated} />;
      case "pre-event":
        return <PreEventService />;
      case "video-library":
        return <VideoLibrary videos={videos} onDeleteVideo={handleDeleteVideo} />;
      case "processing-status":
        return <ProcessingStatusService videos={processingVideos} onJobUpdate={handleJobUpdate} />;
      default:
        return <PostEventService onJobCreated={handleJobCreated} />;
    }
  }, [currentService, processingVideos, videos, handleJobCreated, handleJobUpdate, handleDeleteVideo]);

  return (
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

      {/* Simplified background - removed expensive blur animations */}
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
            />
            <div>
              <h1 className="text-2xl font-bold text-white">CORT-ai</h1>
              <p className="text-xs text-slate-400">Web Service Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span>System Online</span>
          </div>
        </div>
      </header>

      {/* Main Content - Lazy loaded */}
      <main className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        <Suspense fallback={<LoadingFallback />}>
          {renderContent}
        </Suspense>

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-slate-500">
          <p>CORT-ai • Find what matters. Instantly!</p>
        </div>
      </main>
    </div>
  );
}

export default App;
