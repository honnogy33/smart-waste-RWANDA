import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { toast } from "sonner";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: any;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error("[ErrorBoundary]", error, errorInfo);
    this.setState({ errorInfo });
    // Log to analytics or error tracking service
    this.logError(error, errorInfo);
  }

  logError(error: Error, errorInfo: any) {
    // In production, send to error tracking service
    const errorData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo?.componentStack,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
    };
    console.error("[Error Report]", errorData);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
    toast.success("Application reset successfully");
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="min-h-[300px] flex flex-col items-center justify-center gap-5 p-8 text-center bg-gradient-to-b from-background to-muted/20 rounded-xl">
          <div className="h-16 w-16 rounded-2xl bg-destructive/10 grid place-items-center animate-pulse">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-xl font-bold">Oops! Something went wrong</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              We apologize for the inconvenience. The application encountered an unexpected error.
            </p>
            {this.state.error?.message && (
              <div className="mt-3 p-3 bg-muted rounded-lg text-xs text-muted-foreground font-mono max-w-md overflow-auto">
                {this.state.error.message}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            <Button
              variant="default"
              onClick={this.handleReset}
              className="gradient-eco border-0"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
            <Button
              variant="outline"
              onClick={this.handleReload}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Reload Page
            </Button>
            <Button
              variant="ghost"
              onClick={this.handleGoHome}
            >
              <Home className="h-4 w-4 mr-2" />
              Go Home
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            If the problem persists, please contact support.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
