import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { inject } from "@vercel/analytics";
import "./assets/fonts/allo.css";
import App from "./App";
import { PlasmaBackdrop } from "./components/PlasmaBackdrop";
import "./index.css";

inject();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PlasmaBackdrop />
    <App />
  </StrictMode>,
);
