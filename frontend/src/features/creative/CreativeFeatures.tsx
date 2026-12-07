import { CommandPalette } from "./CommandPalette";
import { FloatingActionIsland } from "./FloatingActionIsland";
import { AmbientBackground } from "./AmbientBackground";
import { KeyboardNavigationProvider } from "./KeyboardNavigation";
import { DataStoryMode } from "./DataStoryMode";
import { useVisualEffects } from "@/contexts/VisualEffectsContext";
import { useLocation } from "react-router-dom";

interface CreativeFeaturesProps {
  children: React.ReactNode;
}

export function CreativeFeatures({ children }: CreativeFeaturesProps) {
  const { effects } = useVisualEffects();
  let content = <>{children}</>;

  // Wrap with DataStoryMode
  content = <DataStoryMode>{content}</DataStoryMode>;

  // Wrap with KeyboardNavigation
  content = <KeyboardNavigationProvider>{content}</KeyboardNavigationProvider>;

  // Wrap with CommandPalette
  content = <CommandPalette>{content}</CommandPalette>;

  return (
    <>
      {effects.ambientBackground && <AmbientBackground intensity="medium" />}
      {content}
      {effects.floatingIsland && <IslandOffAan />}
    </>
  );
}


/** The action island, except on the full-page Aan screen, which has its own input and controls. */
function IslandOffAan() {
  const { pathname } = useLocation();
  if (pathname === "/aan" || pathname.startsWith("/aan/")) return null;
  return <FloatingActionIsland />;
}
