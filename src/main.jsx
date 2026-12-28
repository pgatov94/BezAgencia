import React, { Suspense, lazy } from "react";
import ReactDOM from "react-dom/client";
import NewHome from "./NewHome.jsx";

// Таблото остава в стария App и се зарежда само на /admin.
const AdminApp = lazy(() => import("./App.jsx"));
const isAdmin = /^\/admin\/?$/.test(window.location.pathname);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isAdmin ? <Suspense fallback={null}><AdminApp /></Suspense> : <NewHome />}
  </React.StrictMode>
);
