import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookOpen, LayoutDashboard, MessageCircle, LogOut, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authUtils, type User } from "@/utils/auth";
import { useState, useEffect } from "react";

interface NavbarProps {
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  onLogout?: () => void;
}

const Navbar = ({ isAuthenticated = false, isAdmin = false, onLogout }: NavbarProps) => {
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const loadUser = async () => {
      if (isAuthenticated) {
        const userData = await authUtils.fetchUser();
        setUser(userData);
      }
    };
    
    loadUser();
  }, [isAuthenticated]);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };
  
  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-white shadow-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-6">
        {/* Logo Section */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
            <BookOpen className="h-5 w-5 text-primary" />
          </div>
          <span className="text-xl font-semibold text-gray-900">Civic Voice</span>
        </Link>

        {/* Navigation Links & Actions */}
        <div className="flex items-center gap-2">
          {/* Dashboard Link */}
          <Link to={isAdmin ? "/admin" : "/dashboard"}>
            <Button 
              variant={location.pathname.includes(isAdmin ? "admin" : "dashboard") ? "default" : "ghost"}
              className="h-9 px-4 font-medium"
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              {isAdmin ? "Admin" : "Dashboard"}
            </Button>
          </Link>

          {/* Forums Link */}
          {!isAdmin && (
            <Link to="/forums">
              <Button 
                variant={location.pathname.includes("forums") ? "default" : "ghost"}
                className="h-9 px-4 font-medium"
              >
                <MessageCircle className="mr-2 h-4 w-4" />
                Forums
              </Button>
            </Link>
          )}

          {/* Divider */}
          <div className="mx-2 h-6 w-px bg-gray-200" />
          
          {/* User Menu or Auth Buttons */}
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  className="h-9 gap-2 px-3 font-medium hover:bg-gray-100"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                    {user ? getInitials(user.name) : 'U'}
                  </div>
                  <span className="max-w-[120px] truncate text-sm">
                    {user?.name || "User"}
                  </span>
                  <ChevronDown className="h-4 w-4 text-gray-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={onLogout} 
                  className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button 
                  variant="ghost" 
                  className="h-9 px-4 font-medium hover:bg-gray-100"
                >
                  Log In
                </Button>
              </Link>
              <Link to="/signup">
                <Button 
                  className="h-9 px-5 font-medium shadow-sm"
                >
                  Sign Up
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
