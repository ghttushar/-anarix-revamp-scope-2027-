import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/profit-kit.css";
import { installIdleScrollbars } from "./lib/idleScrollbars";
import { installSurfaceShadows } from "./lib/surfaceShadows";
import { installSoftPage } from "./lib/softPage";

installIdleScrollbars();
installSurfaceShadows();
installSoftPage();

createRoot(document.getElementById("root")!).render(<App />);
