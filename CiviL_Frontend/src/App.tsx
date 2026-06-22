import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import CompleteProfile from "./pages/auth/CompleteProfile";
import AuthCallback from "./pages/auth/AuthCallback";
import UserDashboard from "./pages/UserDashboard";
import LearningPlatform from "./pages/LearningPlatform";
import Forums from "./pages/Forums";
import DiscussionForum from "./pages/DiscussionForum";
import NotFound from "./pages/NotFound";
import { authUtils } from "./utils/auth";

const queryClient = new QueryClient();

const AppContent = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(authUtils.isAuthenticated());

  // Check authentication on mount and when route changes
  useEffect(() => {
    setIsAuthenticated(authUtils.isAuthenticated());
  }, [location.pathname]);

  const handleLogout = () => {
    authUtils.clearAuth();
    setIsAuthenticated(false);
    navigate("/");
  };

  // Pages that should not show the navbar
  const noNavbarRoutes = ["/login", "/signup", "/complete-profile", "/auth/callback"];
  const showNavbar = !noNavbarRoutes.includes(location.pathname);

  return (
    <>
      {showNavbar && (
        <Navbar 
          isAuthenticated={isAuthenticated} 
          onLogout={handleLogout} 
        />
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/complete-profile" element={<CompleteProfile />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/learning/:docId" element={<LearningPlatform />} />
        <Route path="/forums" element={<Forums />} />
        <Route path="/forum/:forumId" element={<DiscussionForum />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
