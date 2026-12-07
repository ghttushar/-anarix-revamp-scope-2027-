import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/profit-kit.css";
import { installIdleScrollbars } from "./lib/idleScrollbars";

installIdleScrollbars();

createRoot(document.getElementById("root")!).render(<App />);
