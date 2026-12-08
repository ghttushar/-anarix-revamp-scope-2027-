import { useNavigate } from "react-router-dom";
import { BackButton } from "@/components/kit/BackButton";
import { MaintenanceStage } from "@/components/states/MaintenanceStage";

/**
 * /maintenance: a full-screen preview of the maintenance takeover (the same one StateGate shows on every page while
 * maintenance mode is on).
 */
export default function UnderMaintenance() {
  const navigate = useNavigate();
  return (
    <div className="relative flex min-h-screen w-full bg-background p-6">
      <MaintenanceStage />
      <div className="absolute left-10 top-10">
        <BackButton size="default" onClick={() => navigate(-1)}>Back to Anarix</BackButton>
      </div>
    </div>
  );
}
