import React, { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  Construction,
  Droplets,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Wrench,
  Lightbulb,
  CarFront,
} from "lucide-react";
import Navbar, { Brand } from "../components/Navbar";
import PuneScene from "../components/PuneScene";
import { auth } from "../utils/authSession";

const categories = [
  [
    "Road",
    "Roads",
    Construction,
    "#e0780f",
    "#fff2df",
    "Potholes, damaged pavement and uneven road surfaces",
  ],
  ["Water", "Water", Droplets, "#007cdb", "#e3f3ff", "Waterlogging, leaks and blocked drains"],
  [
    "Waste",
    "Sanitation",
    Trash2,
    "#008766",
    "#ddf6eb",
    "Missed collections, litter and overflowing bins",
  ],
  [
    "Streetlight",
    "Streetlights",
    Lightbulb,
    "#9060d9",
    "#f1eaff",
    "Broken lamps, flickering lights and dark streets",
  ],
  [
    "Traffic",
    "Traffic",
    CarFront,
    "#dc4f54",
    "#ffeaed",
    "Congestion, unsafe driving and road obstructions",
  ],
  [
    "Safety",
    "Public safety",
    ShieldCheck,
    "#345cd7",
    "#e8edff",
    "Unsafe crossings and other local safety concerns",
  ],
];
const steps = [
  [
    Camera,
    "Report the issue",
    "Confirm your location, describe the problem and add a photo if it helps.",
  ],
  [Wrench, "Follow the work", "See when an official takes your report and starts working on it."],
  [CheckCheck, "Review the result", "Check the resolution and rate the work to close your report."],
];
const faqs = [
  [
    "Where can I report an issue?",
    "Nagar Nigraani currently accepts reports within the Pune service area. Use location detection at the site so the report reaches the right team.",
  ],
  [
    "Do I need a photo?",
    "No. You can submit a text description with your location. A clear photo can help the assigned official understand the issue.",
  ],
  [
    "How can I check a report?",
    "Sign in to your citizen account and open My reports. Select Active, Resolved or Rejected to see the timeline and any resolution notes.",
  ],
  [
    "Is this an official municipal service?",
    "Nagar Nigraani is an independent civic reporting project. Reports stay within this platform and are not automatically submitted to Pune Municipal Corporation.",
  ],
];

export default function HomePage() {
  const [user, setUser] = useState(auth.currentUser);
  const [category, select] = useState(null);
  React.useEffect(() => auth.onAuthStateChanged(setUser), []);
  if (user)
    return (
      <Navigate replace to={user.role === "citizen" ? "/citizen-dashboard" : "/official-dashboard"} />
    );
  return (
    <div className="landing">
      <Navbar />
      <main>
        <section className="sky">
          <div className="wrap hero">
            <div className="hero-copy">
              <span className="city-label">
                <MapPin size={16} /> Pune, Maharashtra
              </span>
              <h1>
                A better Pune
                <br />
                <span>starts with you.</span>
              </h1>
              <p>Report local issues, follow progress and see what changes in your neighbourhood.</p>
              <div className="actions">
                <Link className="primary" to="/register?next=report">
                  <Plus size={20} />
                  Report an issue
                </Link>
                <Link className="secondary" to="/citizen-login?next=track">
                  <ClipboardList size={19} />
                  Track my reports
                </Link>
              </div>
              <p className="small-note">
                Already have an account?{" "}
                <Link to="/citizen-login">
                  Sign in <ArrowRight size={14} />
                </Link>
              </p>
            </div>
            <div className="scene" role="group" aria-label="Explore issues in Pune">
              <PuneScene />
              {[0, 3, 2].map((i, index) => {
                const [, name, Icon] = categories[i];
                return (
                  <a
                    key={name}
                    href="#categories"
                    aria-label={name}
                    title={name}
                    className={"pin pin-" + index}
                    onClick={() => select(i)}
                  >
                    <Icon size={23} />
                  </a>
                );
              })}
            </div>
          </div>
        </section>
        <section className="wrap categories block-pad" id="categories">
          <span className="eyebrow">Issue categories</span>
          <h2>What needs attention?</h2>
          <div className="category-grid">
            {categories.map(([value, label, Icon, color, bg], index) => (
              <button
                key={value}
                aria-expanded={index === category}
                aria-controls="category-info"
                style={{ "--tone": color, "--tint": bg }}
                onClick={() => select(category === index ? null : index)}
              >
                <span>
                  <Icon size={25} />
                </span>
                {label}
                <ArrowUpRight className="tile-arrow" size={16} />
              </button>
            ))}
          </div>
          <div id="category-info">
            {category !== null && (
              <div className="category-detail">
                <p>{categories[category][5]}</p>
                <Link
                  className="text-action"
                  to={"/register?next=report&category=" + categories[category][0]}
                >
                  Report an issue <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
        </section>
        <section className="process block-pad" id="how">
          <div className="wrap">
            <span className="eyebrow">How it works</span>
            <h2>From report to resolution</h2>
            <div className="step-grid">
              {steps.map(([Icon, title, description], i) => (
                <article key={title}>
                  <div>
                    <Icon size={26} />
                    Step 0{i + 1}
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap block-pad faq" id="faq">
          <div>
            <span className="eyebrow">Help centre</span>
            <h2>Common questions</h2>
          </div>
          <div>
            {faqs.map(([question, answer]) => (
              <details key={question} name="faq">
                <summary>
                  {question}
                  <ChevronDown size={20} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <span>Independent civic reporting project for Pune</span>
          <Link to="/official-login">Official login</Link>
        </div>
      </footer>
    </div>
  );
}
