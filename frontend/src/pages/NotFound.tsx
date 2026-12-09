import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { NotFoundStage } from "@/components/states/NotFoundStage";

/** The catch-all route: the same 404 screen as the "Error 404" mock state. */
const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-background p-6">
      <NotFoundStage path={location.pathname} />
    </div>
  );
};

export default NotFound;
