import { X, Calendar, Upload, Activity, Video, Search } from "lucide-react";
import { useEffect, useState, useCallback, memo } from "react";

const ServiceSidebar = memo(({ isOpen, onClose, onServiceSelect, currentService }) => {
  const [searchTerm, setSearchTerm] = useState("");

  // Close on escape key and prevent body scroll when open
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    // Prevent body scroll when sidebar is open
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  const services = [
    {
      id: "pre-event",
      name: "Pre Event",
      icon: Calendar,
      description: "Pre-event video upload and processing",
    },
    {
      id: "post-event",
      name: "Post Event",
      icon: Upload,
      description: "Post-event image matching and search",
    },
    {
      id: "processing-status",
      name: "Processing Status",
      icon: Activity,
      description: "Monitor video processing jobs status",
    },
    {
      id: "video-library",
      name: "Video Library",
      icon: Video,
      description: "View and manage uploaded videos",
    },
  ];

  // Filter services based on search term
  const filteredServices = searchTerm
    ? services.filter(
        (service) =>
          service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          service.description.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : services;

  const handleServiceClick = useCallback((serviceId) => {
    onServiceSelect(serviceId);
    onClose();
  }, [onServiceSelect, onClose]);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed top-0 left-0 h-full w-80 bg-slate-900/95 backdrop-blur-xl border-r border-white/10 z-50 transform transition-transform duration-300 ease-in-out">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-white">Services</h2>
                <p className="text-xs text-slate-400 mt-1">Select a service</p>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                placeholder="Search services..."
                className="w-full pl-9 pr-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
              />
            </div>
          </div>

          {/* Services List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {filteredServices.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-slate-400 text-sm">No services found</p>
                <p className="text-slate-500 text-xs mt-1">Try a different search term</p>
              </div>
            ) : (
              filteredServices.map((service) => {
                const Icon = service.icon;
                const isActive = currentService === service.id;

                return (
                  <button
                    key={service.id}
                    onClick={() => handleServiceClick(service.id)}
                    className={`w-full p-4 rounded-xl text-left transition-all duration-200 ${
                      isActive
                        ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg scale-[1.02]"
                        : "bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          isActive ? "bg-white/20" : "bg-slate-700"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold mb-1">{service.name}</h3>
                        <p
                          className={`text-xs ${
                            isActive ? "text-white/80" : "text-slate-400"
                          }`}
                        >
                          {service.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-white/10">
            <div className="text-xs text-slate-500 text-center">
              <p>CORT-ai Web Service</p>
              <p className="mt-1">Version 1.0.0</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

ServiceSidebar.displayName = "ServiceSidebar";

export default ServiceSidebar;
