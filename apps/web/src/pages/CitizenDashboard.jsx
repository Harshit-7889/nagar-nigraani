import { MapPin, Plus, Trophy, Download, ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import GamificationProfile from "../components/GamificationProfile";
import Navbar from "../components/Navbar";
import PuneLocationPreviewMap from "../components/PuneLocationPreviewMap";
import ReportedComplaints from "../components/ReportedComplaints";
import SpinnerModal from "../components/SpinnerModal";
import { auth } from "../utils/authSession";
import { identifyLocation } from "../utils/MiscFunctions";
import { fetchMyGamificationSummary, fetchMyPointsLedger, getUserProfile } from "../utils/userApi";

const CitizenDashboard = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [spinnerVisible, setSpinnerVisible] = useState(true); // Start with spinner
  const [userProfile, setUserProfile] = useState(null);
  const [gamificationSummary, setGamificationSummary] = useState(null);
  const [pointsLedger, setPointsLedger] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    let stopProfile;
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (!user) {
        navigate("/citizen-login");
        return;
      }

      if (user.role === "official") {
        navigate("/official-dashboard");
        return;
      }
      setSpinnerVisible(false);

      stopProfile?.();
      stopProfile = getUserProfile(user.uid, (profileData) => {
        setUserProfile(profileData);
      });

      if (params.get("newUser")) {
        toast.success("Registration Successful, Welcome!", { icon: "👋" });
      }
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      stopProfile?.();
      unsubscribeAuth();
    };
  }, [navigate, params]);

  useEffect(() => {
    const loadEngagementData = async () => {
      try {
        const [ledger, summary] = await Promise.all([
          fetchMyPointsLedger(6),
          fetchMyGamificationSummary(),
        ]);
        setPointsLedger(ledger);
        setGamificationSummary(summary);
      } catch (_error) {
        setPointsLedger([]);
        setGamificationSummary(null);
      }
    };

    loadEngagementData();
  }, []);

  const detectCurrentLocation = async () => {
    try {
      const detected = await identifyLocation();
      setCurrentLocation(detected);
      toast.success("Current Pune location detected.");
    } catch (error) {
      toast.error(error?.message || "Unable to detect location.");
    }
  };

  const handleInstall = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(() => {
        setDeferredPrompt(null);
      });
    }
  };

  return (
    <>
      <SpinnerModal visible={spinnerVisible} />
      <Navbar />
      <ToastContainer position="bottom-center" hideProgressBar />
      <main className="wrap workspace">
        <section className="welcome">
          <div>
            <span className="eyebrow">Citizen dashboard</span>
            <h1>Welcome{userProfile?.name ? ", " + userProfile.name.split(" ")[0] : ""}!</h1>
            <p>Follow your reports and see what’s changed in Pune.</p>
          </div>
          <Link className="primary" to="/report">
            <Plus size={20} /> Report an issue
          </Link>
        </section>
        <div className="resident-layout">
          <ReportedComplaints />
          <aside className="resident-aside">
            <section className="surface-card rank-overview">
              <h2>
                <Trophy />
                Your civic impact
              </h2>
              <div className="rank-row">
                <strong>{gamificationSummary?.rank || userProfile?.rank || "Civic Starter"}</strong>
                <b>{gamificationSummary?.totalPoints ?? userProfile?.points ?? 0} pts</b>
              </div>
              <progress value={gamificationSummary?.progressToNextRankPct ?? 0} max="100" />
              {gamificationSummary?.nextRank && (
                <p>
                  {gamificationSummary.pointsToNextRank} points to {gamificationSummary.nextRank.name}
                </p>
              )}
              <details>
                <summary>
                  Stats and badges <ChevronDown size={17} />
                </summary>
                <GamificationProfile userProfile={userProfile} summary={gamificationSummary} />
              </details>
            </section>
            <section className="surface-card">
              <h2>
                <MapPin />
                Check your location
              </h2>
              <p>Confirm you’re inside the Pune reporting area.</p>
              <button className="secondary" onClick={detectCurrentLocation}>
                Detect location
              </button>
              {currentLocation && (
                <>
                  <p>
                    {currentLocation.name} · {Number(currentLocation.lat).toFixed(5)},{" "}
                    {Number(currentLocation.lng).toFixed(5)}
                  </p>
                  <PuneLocationPreviewMap location={currentLocation} />
                </>
              )}
            </section>
            <section className="surface-card">
              <h2>
                <ChartNoAxesColumn />
                Recent points
              </h2>
              {pointsLedger.length === 0 ? (
                <p>Your first contribution will appear here.</p>
              ) : (
                pointsLedger.map((entry) => (
                  <article key={entry._id}>
                    <strong>+{entry.points} points</strong>
                    <p>{entry.note || entry.action}</p>
                    <small>{new Date(entry.createdAt).toLocaleDateString()}</small>
                  </article>
                ))
              )}
            </section>
            {deferredPrompt && (
              <button className="secondary" onClick={handleInstall}>
                <Download size={18} />
                Install app
              </button>
            )}
          </aside>
        </div>
      </main>
    </>
  );
};

export default CitizenDashboard;
