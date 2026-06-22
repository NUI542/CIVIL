import { useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { API_ENDPOINTS } from "@/config/api";

const AuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchUserDetails = useCallback(async (token: string) => {
    try {
      const response = await fetch(API_ENDPOINTS.auth.getCurrentUser, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.ok && data.success) {
        toast({
          title: "Login successful",
          description: `Welcome back, ${data.data.user.name}!`,
        });

        navigate('/dashboard');
      } else {
        toast({
          title: "Error",
          description: "Failed to fetch user details.",
          variant: "destructive",
        });
        navigate('/login');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to connect to server.",
        variant: "destructive",
      });
      navigate('/login');
    }
  }, [navigate, toast]);

  useEffect(() => {
    const token = searchParams.get('token');
    const tempUser = searchParams.get('tempUser');
    const error = searchParams.get('error');

    if (error) {
      toast({
        title: "Authentication failed",
        description: "There was an error with Google authentication. Please try again.",
        variant: "destructive",
      });
      navigate('/login');
      return;
    }

    if (token) {
      // Store the token temporarily
      localStorage.setItem('token', token);

      // Check if this is a temporary user (needs to complete profile)
      if (tempUser === 'true') {
        navigate(`/complete-profile?token=${token}`);
      } else {
        // Fetch user details with the token
        fetchUserDetails(token);
      }
    } else {
      toast({
        title: "Error",
        description: "No authentication token received.",
        variant: "destructive",
      });
      navigate('/login');
    }
  }, [searchParams, navigate, toast, fetchUserDetails]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>Authenticating...</CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center py-8">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </CardContent>
      </Card>
    </div>
  );
};

export default AuthCallback;
