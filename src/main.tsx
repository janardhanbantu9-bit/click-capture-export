import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { InstantCameraApp } from "@/components/instant-camera/InstantCameraApp";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <InstantCameraApp />
  </StrictMode>,
);
