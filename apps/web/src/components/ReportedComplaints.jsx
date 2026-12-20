import { Link, useNavigate } from "react-router-dom";
import { ClipboardList, MapPin, Check, ArrowRight } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import Evidence from "./Evidence";
import { addComment, fetchComplaintsByUser, submitRating } from "../utils/complaintApi";
import { auth } from "../utils/authSession";
import { Statuses } from "../utils/enums";
import StarRating from "./StarRating";

const ReportedComplaints = () => {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState("active");

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [stale, setStale] = useState(false);
  const [revision, refresh] = React.useReducer((n) => n + 1, 0);

  useEffect(() => {
    let stop;
    const unsubscribe = auth.onAuthStateChanged((user) => {
      stop?.();
      if (!user) {
        if (window.location.pathname === "/track-complaints")
          navigate("/citizen-login?next=track", { replace: true });
        setComplaints([]);
        setLoading(false);
        return;
      }
      stop = fetchComplaintsByUser(
        page,
        ({ items, hasMore }) => {
          setComplaints(items);
          setHasMore(hasMore);
          setLoading(false);
          setStale(false);
        },
        () => {
          setLoading(false);
          setStale(true);
        },
      );
    });
    return () => {
      stop?.();
      unsubscribe();
    };
  }, [page, revision, navigate]);

  const handleRatingSubmit = async (complaintId, rating) => {
    try {
      await submitRating(complaintId, rating);
      refresh();
      toast.success("Thank you for your feedback!");
    } catch (error) {
      toast.error("Failed to submit rating. Please try again.");
      console.error("Error submitting rating:", error);
    }
  };

  const tabData = useMemo(() => {
    const active = complaints.filter((complaint) =>
      ["Pending Review", "Assigned"].includes(complaint.workflowStatus),
    );
    const resolved = complaints.filter((complaint) =>
      ["Resolved"].includes(complaint.workflowStatus),
    );
    const rejected = complaints.filter((complaint) => complaint.workflowStatus === "Rejected");

    return {
      active,
      resolved,
      rejected,
    };
  }, [complaints]);

  const visibleComplaints =
    selectedTab === "resolved"
      ? tabData.resolved
      : selectedTab === "rejected"
        ? tabData.rejected
        : tabData.active;

  const tabTitle =
    selectedTab === "resolved"
      ? "Resolved Complaints"
      : selectedTab === "rejected"
        ? "Rejected Complaints"
        : "Active Complaints";

  const formatDateTime = (value) => {
    if (!value) return "N/A";
    return new Date(value).toLocaleString();
  };

  const getTimelineItems = (complaint) => {
    const status = complaint.workflowStatus || "Pending Review";
    const reportedAt = complaint.timestamp ? new Date(complaint.timestamp).toISOString() : null;
    const isAssigned = ["Assigned", "Resolved"].includes(status) && !!complaint.department;
    const isResolved = ["Resolved"].includes(status);
    const isRejected = status === "Rejected";

    return [
      {
        key: "reported",
        label: "Reported",
        completed: true,
        detail: formatDateTime(reportedAt),
      },
      {
        key: "assigned",
        label: "Assigned",
        completed: isAssigned,
        detail: isAssigned ? complaint.department : "Awaiting assignment",
      },
      {
        key: "outcome",
        label: isRejected ? "Rejected" : "Resolved",
        completed: isResolved || isRejected,
        detail: isRejected
          ? formatDateTime(complaint.rejectedAt)
          : isResolved
            ? formatDateTime(complaint.resolvedAt)
            : "Pending",
      },
    ];
  };

  if (loading) {
    return <p className="text-center p-4 text-slate-600">Loading your complaints...</p>;
  }

  return (
    <div className="surface-card reports">
      <h2>
        <ClipboardList /> My reports
      </h2>
      {stale && (
        <p role="alert">
          Reports may be outdated. <button onClick={refresh}>Retry</button>
        </p>
      )}
      {(page > 1 || hasMore) && (
        <nav className="flex gap-3 text-sm mb-2">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Counts on page {page}</span>
          <button disabled={!hasMore} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
      <div className="report-nav">
        <div className="tabs">
          <button
            type="button"
            aria-pressed={selectedTab === "active"}
            onClick={() => setSelectedTab("active")}
            className={`brand-button border ${
              selectedTab === "active"
                ? "bg-cyan-700 text-white border-cyan-700"
                : "bg-white text-slate-800 border-slate-300"
            }`}
          >
            Active ({tabData.active.length})
          </button>
          <button
            type="button"
            aria-pressed={selectedTab === "resolved"}
            onClick={() => setSelectedTab("resolved")}
            className={`brand-button border ${
              selectedTab === "resolved"
                ? "bg-emerald-700 text-white border-emerald-700"
                : "bg-white text-slate-800 border-slate-300"
            }`}
          >
            Resolved ({tabData.resolved.length})
          </button>
          <button
            type="button"
            aria-pressed={selectedTab === "rejected"}
            onClick={() => setSelectedTab("rejected")}
            className={`brand-button border ${
              selectedTab === "rejected"
                ? "bg-rose-700 text-white border-rose-700"
                : "bg-white text-slate-800 border-slate-300"
            }`}
          >
            Rejected ({tabData.rejected.length})
          </button>
        </div>
      </div>
      <div className="report-list">
        {visibleComplaints.length === 0 ? (
          <div className="empty">
            <ClipboardList size={36} />
            <h3>{stale ? "Unable to load reports" : "No " + tabTitle.toLowerCase() + " yet"}</h3>
            {!stale && (
              <Link to="/report" className="text-action">
                Report an issue <ArrowRight size={16} />
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {visibleComplaints.map((complaint) => (
              <div key={complaint.id} className="report-entry">
                <div className="report-title">
                  <h3>{complaint.reason}</h3>
                  <span data-status={complaint.workflowStatus}>
                    {complaint.workflowStatus}
                  </span>
                </div>
                <p className="report-location">
                  <MapPin size={15} />
                  {complaint.location.name} ·{" "}
                  {{
                    queued: "Pending review · AI analyzing photo",
                    review: "Pending review",
                    clarify: "More information requested",
                    rejected: "Rejected",
                  }[complaint.triageState] || complaint.department}
                </p>
                {complaint.reviewNote && <p>Official response · {complaint.reviewNote}</p>}
                {complaint.hasEvidence && <Evidence id={complaint.id} />}
                {complaint.triageState === "clarify" && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const input = e.currentTarget.elements.reply;
                      try {
                        await addComment(complaint.id, input.value);
                        input.value = "";
                        toast.success("Reply submitted for review");
                      } catch {
                        toast.error("Could not send reply");
                      }
                    }}
                  >
                    <textarea
                      name="reply"
                      required
                      maxLength={1000}
                      placeholder="Add the requested information"
                      className="reply-input"
                    />
                    <button className="primary">Send clarification</button>
                  </form>
                )}
                <ol className="timeline">
                  {getTimelineItems(complaint).map((item, index) => (
                    <li key={item.key} className={item.completed ? "complete" : ""}>
                      <span>{item.completed ? <Check size={14} /> : index + 1}</span>
                      <b>{item.label}</b>
                      <small>{item.detail}</small>
                    </li>
                  ))}
                </ol>
                <details className="description">
                  <summary>Report details</summary>
                  <p>{complaint.additionalInfo}</p>
                  {complaint.mediaPath && (
                    <img alt="Submitted evidence" className="max-h-48" src={complaint.mediaPath} />
                  )}
                </details>
                {(complaint.workflowStatus === "Rejected" ||
                  complaint.workflowStatus === "Resolved") && (
                  <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                    <p className="font-semibold text-sm mb-2">Official Outcome</p>

                    {complaint.workflowStatus === "Rejected" ? (
                      <div className="text-sm space-y-1">
                        <p>
                          <strong>Decision:</strong> Rejected
                        </p>
                        <p>
                          <strong>Handled By:</strong> {complaint.rejectedByName || "N/A"}
                        </p>
                        <p>
                          <strong>Handled At:</strong> {formatDateTime(complaint.rejectedAt)}
                        </p>
                        <p>
                          <strong>Reason:</strong> {complaint.rejectionNote || "No reason added."}
                        </p>
                      </div>
                    ) : (
                      <div className="text-sm space-y-1">
                        <p>
                          <strong>Decision:</strong> Resolved
                        </p>
                        <p>
                          <strong>Handled By:</strong> {complaint.resolvedByName || "N/A"}
                        </p>
                        <p>
                          <strong>Handled At:</strong> {formatDateTime(complaint.resolvedAt)}
                        </p>
                        <p>
                          <strong>Resolution Note:</strong>{" "}
                          {complaint.resolutionNote || "No resolution note added."}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* --- RESOLUTION & RATING SECTION --- */}
                {(complaint.status === Statuses.solved ||
                  complaint.status === Statuses.pending_rating) && (
                  <div className="mt-4 pt-4 border-t">
                    {complaint.resolutionImageUrl && (
                      <div className="grid sm:grid-cols-2 gap-4">
                        {complaint.mediaPath && (
                          <img src={complaint.mediaPath} alt="Original complaint" className="max-h-48" />
                        )}
                        <img
                          src={complaint.resolutionImageUrl}
                          alt="Resolution proof"
                          className="max-h-48"
                        />
                      </div>
                    )}
                    <div className="mt-4 text-center">
                      {!complaint.userRating && complaint.status === Statuses.pending_rating ? (
                        <>
                          <p className="font-semibold mb-2">How would you rate this resolution?</p>
                          <StarRating
                            rating={0}
                            onRatingChange={(rating) => handleRatingSubmit(complaint.id, rating)}
                          />
                        </>
                      ) : (
                        complaint.userRating && (
                          <>
                            <p className="font-semibold mb-2">Your Rating:</p>
                            <StarRating rating={complaint.userRating} readOnly={true} />
                          </>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportedComplaints;
