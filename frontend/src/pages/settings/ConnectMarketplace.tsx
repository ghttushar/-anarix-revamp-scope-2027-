import { Navigate, useParams } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";

/** /settings/accounts/connect/:marketplace — the onboarding connect steps, for adding an account later. */
export default function ConnectMarketplace() {
  const { marketplace } = useParams();
  if (marketplace !== "amazon" && marketplace !== "walmart") return <Navigate to="/settings/accounts" replace />;
  return <OnboardingFlow key={marketplace} mode="add" preset={marketplace} />;
}
