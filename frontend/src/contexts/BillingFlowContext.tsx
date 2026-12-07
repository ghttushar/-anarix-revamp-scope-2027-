import { createContext, useContext, ReactNode } from "react";

/**
 * The billing flow (trial overlay, upgrade banner, Billing settings, rewired Pricing CTAs) is always on now.
 * The context stays so existing `billingFlowEnabled` checks keep working; the setters are no-ops.
 */
interface BillingFlowContextType {
  billingFlowEnabled: boolean;
  toggleBillingFlow: () => void;
  setBillingFlow: (v: boolean) => void;
}

const ALWAYS_ON: BillingFlowContextType = {
  billingFlowEnabled: true,
  toggleBillingFlow: () => {},
  setBillingFlow: () => {},
};

const BillingFlowContext = createContext<BillingFlowContextType>(ALWAYS_ON);

export function BillingFlowProvider({ children }: { children: ReactNode }) {
  return <BillingFlowContext.Provider value={ALWAYS_ON}>{children}</BillingFlowContext.Provider>;
}

export function useBillingFlow() {
  return useContext(BillingFlowContext);
}
