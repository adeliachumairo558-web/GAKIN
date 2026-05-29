import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import "./styles/index.css";
import { seedDummyUser } from "./services/StorageService";

// Seed GAKIN data on every app start (no-op if version unchanged)
seedDummyUser();

createRoot(document.getElementById("root")!).render(
  <App />
);