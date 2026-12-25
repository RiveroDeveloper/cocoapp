import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/hanken-grotesk/wght.css";
import "leaflet/dist/leaflet.css";
import "./styles/index.css";
import "./styles/modern-ui.css";
import "./styles/App.css";
import "./styles/leaflet-dark.css";
import "./styles/sonner-toast.css";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import App from "./App";
import { AuthProvider } from "./hooks/useAuth";

gsap.registerPlugin(useGSAP);
// En equipos lentos es mejor saltar cuadros que alargar la animación.
gsap.ticker.lagSmoothing(0);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);
