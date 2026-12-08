import { Navigate } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { useSession } from "@/contexts/SessionContext";

/** /onboarding: workspace → where you sell → connect Amazon / Walmart → review & import. Needs a signed-in user. */
export default function Onboarding() {
  const { signedIn, pending } = useSession();
  if (!signedIn) return <Navigate to={pending ? "/verify-email" : "/login"} replace />;
  return <OnboardingFlow mode="onboard" />;
}
