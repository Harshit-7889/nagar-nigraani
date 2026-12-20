import React, { useState } from "react";

import { DEPARTMENTS, DEPARTMENT_BY_CATEGORY } from "@nagar/contracts/rules";

export default function ReviewCard({ entry, busy, submit }) {
  const [department, setDepartment] = useState(() => DEPARTMENT_BY_CATEGORY[entry.category] || "");
  const [severity, setSeverity] = useState(entry.severity);
  const [note, setNote] = useState("");
  const a = entry.analysis;
  const act = (decision) =>
    submit(entry, {
      decision,
      department,
      severity,
      reviewNote: note.trim(),
      version: entry.reviewVersion,
    });
  return (
    <article className="review-case">
      <strong>
        {entry.urgent && "Urgent review · "}
        {entry.title}
      </strong>
      <small>
        {entry.zone} · {new Date(entry.createdAt).toLocaleString()}
      </small>
      {entry.evidence ? (
        <img alt="Submitted evidence" src={"data:image/jpeg;base64," + entry.evidence} />
      ) : entry.mediaUrls?.length ? (
        <a href={entry.mediaUrls[0]} target="_blank" rel="noreferrer">
          View attachment
        </a>
      ) : (
        <small>No photo submitted</small>
      )}
      <p>{entry.description}</p>
      {entry.triageState === "clarify" && <strong>Awaiting citizen reply</strong>}
      {entry.triageState === "queued" && <small>AI analysis pending</small>}
      <p>
        Resident selected {entry.category} · {entry.severity}
      </p>
      {a?.aiSource === "vision-unavailable" && <strong>Gemini could not assess this photo. Review the evidence manually.</strong>}
      {a?.aiSource === "gemini-vision" && (
        <div>
          <b>
            AI suggestion · {DEPARTMENT_BY_CATEGORY[a.category] || a.category} · {a.finalSeverityScore}/100
          </b>
          <p>
            Match {a.textImageConsistency} · Quality {a.evidenceQuality} · Manipulation risk{" "}
            {a.manipulationRisk}
          </p>
          <p>{a.rationale}</p>
        </div>
      )}
      <small>
        {a?.reasons?.length
          ? a.reasons.map((s) => s.replaceAll("_", " ")).join(" · ")
          : "Assignment requires official review"}
      </small>
      {entry.reviewLog?.map((r, i) => (
        <p key={i}>Previous review · {r.note}</p>
      ))}
      {entry.comments.map((c) => (
        <p key={c._id}>
          {c.authorName} · {c.comment}
        </p>
      ))}
      <select
        aria-label="Route to department"
        value={department}
        onChange={(e) => setDepartment(e.target.value)}
      >
        <option value="">Select a department</option>
        {DEPARTMENTS.map(name => <option key={name} value={name}>{name}</option>)}
      </select>
      <select
        aria-label="Reviewed severity"
        value={severity}
        onChange={(e) => setSeverity(e.target.value)}
      >
        {["Low", "Medium", "High", "Critical"].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <textarea
        aria-label="Review reason"
        placeholder="Reason required for rejection or clarification"
        maxLength={600}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button className="primary" disabled={busy || !department} onClick={() => act("approve")}>
        Assign to department
      </button>
      <button className="secondary" disabled={busy || !note.trim()} onClick={() => act("clarify")}>
        Request clarification
      </button>
      <button className="secondary" disabled={busy || !note.trim()} onClick={() => act("reject")}>
        Reject report
      </button>
    </article>
  );
}
