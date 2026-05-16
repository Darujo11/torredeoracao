import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ensureLatestVersion } from "./lib/refresh-app";

ensureLatestVersion();

createRoot(document.getElementById("root")!).render(<App />);
