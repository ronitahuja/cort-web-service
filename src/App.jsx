import { useState, lazy, Suspense, useCallback, useMemo } from "react";
import { Menu } from "lucide-react";

// Lazy load components for code splitting
const ServiceSidebar = lazy(() => import("./components/ServiceSidebar"));
const PostEventService = lazy(() => import("./components/PostEventService"));
const PreEventService = lazy(() => import("./components/PreEventService"));
const ProcessingStatusService = lazy(() => import("./components/ProcessingStatusService"));
const VideoLibrary = lazy(() => import("./components/VideoLibrary"));

// Loading component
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

      {/* Optimized animated background orbs - use will-change for GPU acceleration */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob will-change-transform" />
      <div className="fixed top-0 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000 will-change-transform" />
      <div className="fixed bottom-0 left-1/3 w-96 h-96 bg-cyan-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000 will-change-transform" />

      {/* Header */}
      <header className="relative z-10 border-b border-white/10 bg-slate-900/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Menu Toggle Button */}
            <button
              onClick={openSidebar}
              className="p-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 rounded-lg transition-all duration-300 hover:scale-105 shadow-lg"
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
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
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
