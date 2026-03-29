import { X, Calendar, Upload, Activity, Video, Search } from "lucide-react";
import { useEffect, useState, useCallback, memo } from "react";
import { apiService } from "../services/api";

const ServiceSidebar = memo(({ isOpen, onClose, onServiceSelect, currentService }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [allowedServices, setAllowedServices] = useState([]);
  const [isLoadingServices, setIsLoadingServices] = useState(false);

  // Fetch allowed services when sidebar is opened
  useEffect(() => {
    const fetchAllowedServices = async () => {
      if (isOpen) {
        setIsLoadingServices(true);
        
        try {
          const result = await apiService.getAllowedServices();
          
          if (result.success) {
            const serviceIds = result.data?.services || result.data?.allowed_services || result.data || [];
            setAllowedServices(serviceIds);
          } else {
            setAllowedServices(["pre-event", "post-event", "processing-status", "video-library"]);
          }
        } catch {
          setAllowedServices(["pre-event", "post-event", "processing-status", "video-library"]);
        } finally {
          setIsLoadingServices(false);
        }
      }
    };

    fetchAllowedServices();
  }, [isOpen]);

  // Close on escape key and prevent body scroll when open
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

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
      color: "from-blue-500 to-indigo-600",
    },
    {
      id: "post-event",
      name: "Post Event",
      icon: Upload,
      description: "Post-event image matching and search",
      color: "from-brand-500 to-brand-700",
    },
    {
      id: "processing-status",
      name: "Processing Status",
      icon: Activity,
      description: "Monitor video processing jobs status",
      color: "from-sky-500 to-blue-600",
    },
    {
      id: "video-library",
      name: "Video Library",
      icon: Video,
      description: "View and manage uploaded videos",
      color: "from-indigo-500 to-blue-700",
    },
  ];

  // Filter services based on allowed services and search term
  const filteredServices = services
    .filter((service) => {
      if (allowedServices.length > 0) {
        return allowedServices.includes(service.id);
      }
      return true;
    })
    .filter((service) => {
      if (searchTerm) {
        return (
          service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          service.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }
      return true;
    });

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
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed top-0 left-0 h-full w-80 z-50 animate-slideInLeft"
        style={{
          background: 'linear-gradient(180deg, rgba(12, 16, 31, 0.97) 0%, rgba(15, 23, 42, 0.97) 100%)',
          backdropFilter: 'blur(24px) saturate(150%)',
          borderRight: '1px solid rgba(59, 108, 247, 0.08)',
          boxShadow: '4px 0 40px rgba(0, 0, 0, 0.3)',
        }}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-6 pb-4" style={{ borderBottom: '1px solid rgba(59, 108, 247, 0.06)' }}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">Services</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-white/5 transition-colors"
                aria-label="Close sidebar"
                style={{ border: '1px solid rgba(59, 108, 247, 0.06)' }}
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                placeholder="Search services..."
                className="input-field py-2.5 text-sm"
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          {/* Services List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
            {isLoadingServices ? (
              <div className="text-center py-10">
                <div className="relative inline-block">
                  <div className="w-8 h-8 rounded-full border-2 border-brand-500/20 border-t-brand-500 animate-spin" />
                </div>
                <p className="text-slate-500 text-xs mt-3 font-medium">Loading services...</p>
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="text-center py-10">
                <p className="text-slate-400 text-sm font-medium">No services found</p>
                <p className="text-slate-600 text-xs mt-1">
                  {allowedServices.length > 0 
                    ? "Try a different search term" 
                    : "No services available for your account"}
                </p>
              </div>
            ) : (
              filteredServices.map((service) => {
                const Icon = service.icon;
                const isActive = currentService === service.id;

                return (
                  <button
                    key={service.id}
                    onClick={() => handleServiceClick(service.id)}
                    className={`w-full p-3.5 rounded-xl text-left transition-all duration-200 group ${
                      isActive
                        ? "text-white"
                        : "text-slate-300 hover:text-white hover:bg-white/[0.03]"
                    }`}
                    style={isActive ? {
                      background: 'linear-gradient(135deg, rgba(59, 108, 247, 0.15) 0%, rgba(37, 80, 237, 0.1) 100%)',
                      border: '1px solid rgba(59, 108, 247, 0.2)',
                      boxShadow: '0 0 20px rgba(59, 108, 247, 0.06)',
                    } : {
                      border: '1px solid transparent',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg transition-colors ${
                          isActive
                            ? "bg-brand-500/20"
                            : "bg-white/[0.04] group-hover:bg-white/[0.06]"
                        }`}
                      >
                        <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-brand-400' : 'text-slate-400 group-hover:text-slate-300'} transition-colors`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold leading-tight">{service.name}</h3>
                        <p className={`text-[11px] mt-0.5 leading-tight ${
                          isActive ? "text-slate-400" : "text-slate-500"
                        }`}>
                          {service.description}
                        </p>
                      </div>
                      {isActive && (
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-500 flex-shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4" style={{ borderTop: '1px solid rgba(59, 108, 247, 0.06)' }}>
            <div className="text-[11px] text-slate-600 text-center font-medium tracking-wide">
              CORT-ai
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

ServiceSidebar.displayName = "ServiceSidebar";

export default ServiceSidebar;
