import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import AppGtmGA from "./AppGtmGA"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
      <AppGtmGA />
  </StrictMode>
)
