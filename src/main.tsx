import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AfterglowExperience } from "@/components/afterglow/AfterglowExperience";
import "./styles.css";
import "./styles/afterglow-experience.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Afterglow could not find the application root element.");
}

createRoot(rootElement).render(
  <StrictMode>
    <AfterglowExperience />
  </StrictMode>,
);
