import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";
import Navbar from "./components/Navbar";
import { ToastContainer } from "react-toastify";
import "@fontsource-variable/manrope";
import "./index.css";
import "./civic.css";
import "./appearance.css";
import { AppearanceProvider } from "./components/Appearance";
import HomePage from "./pages/HomePage";

const ReportedComplaints = React.lazy(() => import("./components/ReportedComplaints"));
const CitizenDashboard = React.lazy(() => import("./pages/CitizenDashboard"));
const CitizenLogin = React.lazy(() => import("./pages/CitizenLogin"));
const OfficialLogin = React.lazy(() => import("./pages/OfficialLogin"));
const OfficialDashboard = React.lazy(() => import("./pages/OfficialDashboard"));
const ReportComplaint = React.lazy(() => import("./pages/ReportComplaint"));

const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />,
  },
  { path: "/register", element: <CitizenLogin register /> },
  {
    path: "/citizen-login",
    element: <CitizenLogin />,
  },
  {
    path: "/official-login",
    element: <OfficialLogin />,
  },
  {
    path: "/citizen-dashboard",
    element: <CitizenDashboard />,
  },
  {
    path: "/official-dashboard",
    element: <OfficialDashboard />,
  },
  {
    path: "/report",
    element: <ReportComplaint />,
  },
  {
    path: "/track-complaints",
    element: (
      <>
        <Navbar />
        <ToastContainer position="bottom-center" hideProgressBar />
        <main className="wrap tracking">
          <ReportedComplaints />
        </main>
      </>
    ),
  },
]);
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppearanceProvider>
      <React.Suspense
        fallback={
          <p role="status" className="p-6">
            Loading page...
          </p>
        }
      >
        <RouterProvider router={router} />
      </React.Suspense>
    </AppearanceProvider>
  </React.StrictMode>,
);
