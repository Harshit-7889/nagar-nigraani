import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Landmark, MapPin } from "lucide-react";
import Navbar from "../components/Navbar";
import PuneScene from "../components/PuneScene";
import RegisterAccount, { TextField } from "../components/RegisterAccount";
import { auth } from "../utils/authSession";
import { loginUser } from "../utils/apiAuth";

export default function CitizenLogin({ register = false, official = false }) {
  const [params] = useSearchParams();
  const next = params.get("next");
  const category = params.get("category");
  const destination =
    next === "report"
      ? "/report" + (category ? "?category=" + encodeURIComponent(category) : "")
      : next === "track"
        ? "/track-complaints"
        : "/citizen-dashboard";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, toggle] = useState(false);
  const navigate = useNavigate();
  useEffect(
    () =>
      auth.onAuthStateChanged((user) => {
        if (user)
          navigate(user.role === "citizen" ? destination : "/official-dashboard", { replace: true });
      }),
    [destination, navigate],
  );

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await loginUser(Object.fromEntries(new FormData(event.currentTarget)), official);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Navbar />
      <main className="wrap auth-layout">
        <section className="auth-art">
          <span className="city-label">
            <MapPin size={16} /> Pune, Maharashtra
          </span>
          <h2>{official ? "Keep Pune moving." : "A better Pune starts with you."}</h2>
          <PuneScene />
        </section>
        <section className="auth-box">
          <span className="eyebrow">
            {official ? (
              <>
                <Landmark size={17} /> Official portal
              </>
            ) : (
              "Citizen portal"
            )}
          </span>
          <h1>{register ? "Create your account" : official ? "Official login" : "Welcome back"}</h1>
          <p>
            {official
              ? "Sign in with your assigned staff account."
              : next === "report"
                ? "Continue to report an issue in Pune."
                : "Report a local issue and follow its progress."}
          </p>
          {register ? (
            <RegisterAccount destination={destination} />
          ) : (
            <form onSubmit={submit}>
              <TextField required type="email" autoComplete="email" name="email" label="Email address" />
              <TextField
                required
                type={show ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                label="Password"
                InputProps={{
                  endAdornment: (
                    <button
                      type="button"
                      aria-label={show ? "Hide password" : "Show password"}
                      onClick={() => toggle(!show)}
                    >
                      {show ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  ),
                }}
              />
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="primary" type="submit">
                {busy ? "Signing in..." : "Sign in"} <ArrowRight size={17} />
              </button>
            </form>
          )}
          <div className="auth-switch">
            {official ? (
              <Link to="/citizen-login">Go to citizen login</Link>
            ) : (
              <>
                {register ? "Already registered? " : "New to Nagar Nigraani? "}
                <Link to={(register ? "/citizen-login" : "/register") + "?" + params.toString()}>
                  {register ? "Sign in" : "Create account"}
                </Link>
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
