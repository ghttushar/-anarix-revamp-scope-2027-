import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/profit-kit.css";
import { installIdleScrollbars } from "./lib/idleScrollbars";
import { installDragSelectRows } from "./lib/dragSelectRows";
import { installEditedFields } from "./lib/editedFields";
import { installSurfaceShadows } from "./lib/surfaceShadows";
import { installTableLines } from "./lib/tableLines";
import { installSoftPage } from "./lib/softPage";
import "./styles/colour-modes.css";
import { installColourVision } from "./lib/cvd/install";
import { installColourMode } from "./lib/colourMode";
import { installSecondaryColour } from "./lib/secondaryColour";
import { installUiScale } from "./lib/uiScale";
import { onDesignSystemPage } from "./components/design-system/theme";

// The design system page shows the app as it ships, whatever this person set for themselves in Preferences.
if (!onDesignSystemPage()) {
  installUiScale();
  installColourMode();
  installSecondaryColour();
  installColourVision();
  installTableLines();
}
installIdleScrollbars();
installDragSelectRows();
installEditedFields();
installSurfaceShadows();
installSoftPage();

createRoot(document.getElementById("root")!).render(<App />);
