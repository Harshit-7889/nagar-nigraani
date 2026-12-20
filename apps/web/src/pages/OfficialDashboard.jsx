import { DEPARTMENTS } from "@nagar/contracts/rules";
import { ArrowDown, Building2, Map, ScanSearch, ChevronDown, Search } from "lucide-react";
import { useComplaintColumns } from "../components/useComplaintColumns";
import ReviewCard from "../components/ReviewCard";
import { Dialog, useMediaQuery } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import ComplaintDetailModal from "../components/ComplaintDetailModal";
import Navbar from "../components/Navbar";
import ResolveComplaintModal from "../components/ResolveComplaintModal.jsx";
import SpinnerModal from "../components/SpinnerModal";
import { fetchAIReviewQueue, reviewAIAssessment } from "../utils/aiReviewApi";
import { fetchComplaintAnalyticsSummary, fetchComplaints } from "../utils/complaintApi";
import { auth } from "../utils/authSession";

const ComplaintsHeatmap = React.lazy(() => import("../components/ComplaintsHeatmap"));

const OfficialDashboard = () => {
  const ACTIVE_WORKFLOW_STATUSES = ["Assigned"];
  const RESOLVED_WORKFLOW_STATUSES = ["Resolved"];

  const [complaints, setComplaints] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [departmentPerformance, setDepartmentPerformance] = useState([]);
  const reviewPanel = React.useRef(null);
  const [refresh, refreshQueue] = React.useReducer(n => n + 1, 0);
  const [official, setOfficial] = useState(false);
  const [reviewPage, setReviewPage] = useState(0);
  const [queueError, setQueueError] = useState(false);
  const [aiQueue, setAiQueue] = useState([]);
  const [aiPendingCount, setAiPendingCount] = useState(0);
  const [reviewingId, setReviewingId] = useState(null);
  const [selectedLane, setSelectedLane] = useState("active");
  const [search, setSearch] = useState("");
  const compact = useMediaQuery("(max-width:730px)");
  const [filters, setFilters] = useState({
    department: "",
    zone: "",
    escalated: "",
  });
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [spinnerVisible, setSpinnerVisible] = useState(false);
  const navigate = useNavigate();

  const [showMap, setShowMap] = useState(false);
  const [stale, setStale] = useState(false);
  const [revision, retry] = React.useReducer((n) => n + 1, 0);
  useEffect(() => {
    setSpinnerVisible(true);
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (!user) {
        navigate("/official-login");
      } else {
        setOfficial(user.role === "official");
        if (user.role !== "official") navigate("/citizen-dashboard");
        else setSpinnerVisible(false);
      }
    });

    const unsubscribeComplaints = fetchComplaints(handleComplaintsUpdate, filters, () => setStale(true));

    return () => {
      unsubscribeAuth();
      unsubscribeComplaints();
    };
  }, [navigate, filters, revision]);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const data = await fetchComplaintAnalyticsSummary();
        setAnalytics(data.summary);
        setDepartmentPerformance(data.departmentPerformance || []);
      } catch (_error) {
        setAnalytics(null);
        setDepartmentPerformance([]);
      }
    };

    loadAnalytics();
    const intervalId = setInterval(loadAnalytics, 30000);
    return () => clearInterval(intervalId);
  }, [revision]);

  useEffect(() => {
    if (!official) return;
    let active = true;
    const loadAiQueue = async () => {
      try {
        const data = await fetchAIReviewQueue({ page: reviewPage });
        if (!active) return;
        setQueueError(false);
        setAiQueue(data.entries || []);
        setAiPendingCount(data.pendingCount || 0);
      } catch (_error) {
        if (active) setQueueError(true);
      }
    };

    loadAiQueue();
    const intervalId = setInterval(loadAiQueue, 10000);
    window.addEventListener("focus", loadAiQueue);

    return () => {
      active = false;
      window.removeEventListener("focus", loadAiQueue);
      clearInterval(intervalId);
    };
  }, [official, reviewPage, refresh]);

  const handleAIReview = async (entry, decision) => {
    setReviewingId(entry._id);
    try {
      await reviewAIAssessment({
        id: entry._id,
        ...decision,
      });
      setAiQueue((prev) => prev.filter((item) => item._id !== entry._id));
      if (reviewPage && aiQueue.length === 1) setReviewPage(reviewPage - 1);
      refreshQueue();
      retry();
      toast.success("Review saved.");
    } catch (_error) {
      toast.error(_error.response?.data?.message || "Unable to submit AI review.");
    } finally {
      setReviewingId(null);
    }
  };

  const handleComplaintsUpdate = (updatedComplaints) => {
    setStale(false);
    setComplaints(updatedComplaints);
  };

  const laneData = useMemo(() => {
    const active = complaints.filter((item) => ACTIVE_WORKFLOW_STATUSES.includes(item.workflowStatus));
    const sla = active.filter((item) => item.escalated);
    const resolved = complaints.filter((item) =>
      RESOLVED_WORKFLOW_STATUSES.includes(item.workflowStatus),
    );
    const rejected = complaints.filter((item) => item.workflowStatus === "Rejected");

    return {
      active,
      sla,
      resolved,
      rejected,
    };
  }, [complaints]);

  const [stage, setStage] = useState("");
  const query = search.trim().toLowerCase();
  const laneRows = laneData[selectedLane].filter(
    (row) =>
      (!stage || row.workflowStatus === stage) &&
      [row.reason, row.author, row.location.name, row.department].some((value) =>
        value?.toLowerCase().includes(query),
      ),
  );
  const stages = {
    active: ACTIVE_WORKFLOW_STATUSES,
    sla: ACTIVE_WORKFLOW_STATUSES,
    resolved: RESOLVED_WORKFLOW_STATUSES,
    rejected: ["Rejected"],
  };
  function chooseLane(lane) {
    setStage("");
    setSelectedLane(lane);
  }

  const handleOpenResolveModal = () => {
    setDetailModalOpen(false);
    setResolveModalOpen(true);
  };

  const handleCloseResolveModal = () => {
    setResolveModalOpen(false);
    retry();
    setDetailModalOpen(false);
    setSelectedComplaint(null);
  };

  const handleRowClick = (params) => {
    setSelectedComplaint(params.row);
    setDetailModalOpen(true);
  };

  const columns = useComplaintColumns(selectedLane);
  const recentReports = useMemo(
    () => complaints.filter((c) => c.timestamp >= Date.now() - 90 * 86400000).slice(0, 1000),
    [complaints],
  );

  return (
    <>
      <SpinnerModal visible={spinnerVisible} />
      <Navbar />
      <ToastContainer
        position="bottom-center"
        autoClose={4000}
        hideProgressBar
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <div className="wrap workspace official">
        <section className="welcome">
          <div>
            <span className="eyebrow">Official dashboard</span>
            <h1>Pune operations</h1>
            <p>Review reports, assign work and track resolution times.</p>
          </div>
          <a href="#queue" className="primary">
            Work queue <ArrowDown size={18} />
          </a>
        </section>
        {stale && (
          <div role="alert">
            Reports may be outdated. <button onClick={retry}>Retry</button>
          </div>
        )}

        <div className="operations-metrics">
          <div className="metric-tile">
            <p className="metric-label">Total</p>
            <p className="metric-value">{analytics?.totalComplaints ?? 0}</p>
          </div>
          <button
            type="button"
            className={`metric-tile text-left transition ${selectedLane === "active" ? "ring-2 ring-cyan-500" : "hover:ring-1 hover:ring-cyan-300"}`}
            onClick={() => chooseLane("active")}
          >
            <p className="metric-label">Active</p>
            <p className="metric-value">{analytics?.openComplaints ?? 0}</p>
          </button>
          <button
            type="button"
            className={`metric-tile text-left transition ${selectedLane === "resolved" ? "ring-2 ring-emerald-500" : "hover:ring-1 hover:ring-emerald-300"}`}
            onClick={() => chooseLane("resolved")}
          >
            <p className="metric-label">Resolved</p>
            <p className="metric-value">{analytics?.resolvedComplaints ?? 0}</p>
          </button>
          <button
            type="button"
            className={`metric-tile text-left transition ${selectedLane === "rejected" ? "ring-2 ring-rose-500" : "hover:ring-1 hover:ring-rose-300"}`}
            onClick={() => chooseLane("rejected")}
          >
            <p className="metric-label">Rejected</p>
            <p className="metric-value">{analytics?.rejectedComplaints ?? 0}</p>
          </button>
          <div className="metric-tile">
            <p className="metric-label">Avg Resolution</p>
            <p className="metric-value">{analytics?.avgResolutionHours ?? 0}h</p>
          </div>
          <button
            type="button"
            className={`metric-tile text-left transition ${selectedLane === "sla" ? "ring-2 ring-red-500" : "hover:ring-1 hover:ring-red-300"}`}
            onClick={() => chooseLane("sla")}
          >
            <p className="metric-label">SLA Breach</p>
            <p className="metric-value">{analytics?.slaBreachRate ?? 0}%</p>
          </button>
          <button type="button" className="metric-tile text-left" onClick={()=>{
            reviewPanel.current.open = true;
            reviewPanel.current.scrollIntoView({block:"start"});
            refreshQueue();
          }}>
            <p className="metric-label">Manual review</p>
            <p className="metric-value">{official ? (queueError ? "Retry" : aiPendingCount) : "Official only"}</p>
          </button>
        </div>

        <div className="tools-grid">
          <details ref={reviewPanel} className="surface-card ops-details" onToggle={e=>{if(e.currentTarget.open) refreshQueue();}}>
            <summary>
              <ScanSearch />
              Pending review ({official ? aiPendingCount : "official only"})<ChevronDown />
            </summary>
            <div className="review-list">
              {!official ? (
                <p>The official reviews reports before assignment.</p>
              ) : (
                <>
                  <button className="secondary" onClick={refreshQueue}>Refresh queue</button>
                  {queueError ? (
                    <p>Queue unavailable. Retrying shortly.</p>
                  ) : (
                    !aiQueue.length && <p>No pending reports on this page.</p>
                  )}
                  {aiQueue.map((entry) => (
                    <ReviewCard
                      key={entry._id + "-" + entry.reviewVersion}
                      entry={entry}
                      busy={reviewingId === entry._id}
                      submit={handleAIReview}
                    />
                  ))}
                  {reviewPage > 0 && (
                    <button className="secondary" onClick={() => setReviewPage(reviewPage - 1)}>
                      Previous
                    </button>
                  )}
                  {(reviewPage + 1) * 8 < aiPendingCount && (
                    <button className="secondary" onClick={() => setReviewPage(reviewPage + 1)}>
                      Next
                    </button>
                  )}
                </>
              )}
            </div>
          </details>
          <details className="surface-card ops-details">
            <summary>
              <Building2 />
              Department performance
              <ChevronDown />
            </summary>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Department</th>
                    <th className="py-2">Total</th>
                    <th className="py-2">Resolved</th>
                    <th className="py-2">Pending</th>
                    <th className="py-2">Escalated</th>
                  </tr>
                </thead>
                <tbody>
                  {departmentPerformance.length === 0 ? (
                    <tr>
                      <td className="py-2" colSpan={5}>
                        No analytics data available yet.
                      </td>
                    </tr>
                  ) : (
                    departmentPerformance.map((row) => (
                      <tr key={row.department} className="border-b">
                        <td className="py-2">{row.department}</td>
                        <td className="py-2">{row.total}</td>
                        <td className="py-2">{row.resolved}</td>
                        <td className="py-2">{row.pending}</td>
                        <td className="py-2">{row.escalated}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </details>
          <details
            className="surface-card ops-details"
            onToggle={(event) => setShowMap(event.currentTarget.open)}
          >
            <summary>
              <Map />
              Report map
              <ChevronDown />
            </summary>
            {showMap && (
              <div style={{ marginBottom: "40px" }}>
                <p className="text-sm">Up to 1,000 matching reports from the past 90 days</p>
                <React.Suspense fallback={<p>Loading map...</p>}>
                  <ComplaintsHeatmap complaints={recentReports} />
                </React.Suspense>
              </div>
            )}
          </details>
        </div>
        <div id="queue" className="surface-card mb-4">
          <div className="queue-heading">
            <h2>Work queue</h2>
            <label>
              <Search size={17} />
              <input
                type="search"
                aria-label="Search reports"
                placeholder="Search reports or locations"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="queue-tabs">
            {Object.entries({
              active: "Active",
              sla: "SLA breached",
              resolved: "Resolved",
              rejected: "Rejected",
            }).map(([lane, label]) => (
              <button key={lane} aria-pressed={selectedLane === lane} onClick={() => chooseLane(lane)}>
                {label} ({laneData[lane].length})
              </button>
            ))}
          </div>
          <div className="queue-filters">
            <select
              aria-label="Filter by status"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="">All statuses</option>
              {stages[selectedLane].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by department"
              className="frost-panel border rounded px-3 py-2"
              value={filters.department}
              onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}
            >
              <option value="">All Departments</option>
              {DEPARTMENTS.map(name => <option key={name} value={name}>{name}</option>)}
            </select>

            <select
              aria-label="Filter by zone"
              className="frost-panel border rounded px-3 py-2"
              value={filters.zone}
              onChange={(e) => setFilters((prev) => ({ ...prev, zone: e.target.value }))}
            >
              <option value="">All Zones</option>
              <option value="North-East">North-East</option>
              <option value="North-West">North-West</option>
              <option value="South-East">South-East</option>
              <option value="South-West">South-West</option>
              <option value="Central">Central</option>
            </select>

            <select
              aria-label="Filter by escalated"
              className="frost-panel border rounded px-3 py-2"
              value={filters.escalated}
              onChange={(e) => setFilters((prev) => ({ ...prev, escalated: e.target.value }))}
            >
              <option value="">All Escalation</option>
              <option value="true">Escalated</option>
              <option value="false">Not Escalated</option>
            </select>

            <button
              onClick={() => {
                setFilters({ department: "", zone: "", escalated: "" });
                setSearch("");
                setStage("");
              }}
            >
              Clear filters
            </button>
          </div>
        </div>
        {/* Detail Modal */}
        {selectedComplaint && (
          <Dialog open={detailModalOpen} onClose={() => setDetailModalOpen(false)}>
            <ComplaintDetailModal
              setDialogOpen={(open) => {
                setDetailModalOpen(open);
                if (!open) retry();
              }}
              complaint={selectedComplaint}
              onResolveClick={handleOpenResolveModal}
            />
          </Dialog>
        )}

        {/* Resolve Modal */}
        {selectedComplaint && (
          <ResolveComplaintModal
            complaint={selectedComplaint}
            open={resolveModalOpen}
            onClose={handleCloseResolveModal}
          />
        )}

        {laneRows.length === 0 ? (
          <div className="surface-card text-center text-slate-600 py-8 mb-10">
            No reports match this view. Try another status or clear filters.
          </div>
        ) : compact ? (
          <div className="mobile-queue">
            {laneRows.map((row) => (
              <button key={row.id} onClick={() => handleRowClick({ row })}>
                <strong>{row.reason}</strong>
                <span>
                  {row.workflowStatus} ·{" "}
                  {row.department}
                </span>
                <small>
                  {row.location.name}
                  {row.escalated ? " · Overdue" : ""}
                </small>
              </button>
            ))}
          </div>
        ) : (
          <DataGrid
            autoHeight
            rows={laneRows}
            columns={columns}
            onRowClick={handleRowClick}
            initialState={{
              pagination: {
                paginationModel: { page: 0, pageSize: 10 },
              },
            }}
            pageSizeOptions={[10, 20, 30]}
            sx={{
              ".MuiDataGrid-columnHeaderTitle": {
                fontWeight: "bold !important",
                overflow: "visible !important",
              },
              "& .slaOverdue": {
                backgroundColor: "#FEE2E2",
                color: "#B91C1C",
                fontWeight: 700,
              },
              "& .slaUrgent": {
                backgroundColor: "#FEF3C7",
                color: "#B45309",
                fontWeight: 700,
              },
              "& .slaSoon": {
                backgroundColor: "#DBEAFE",
                color: "#1D4ED8",
                fontWeight: 700,
              },
            }}
          />
        )}
      </div>
    </>
  );
};

export default OfficialDashboard;
