import React, { useMemo } from "react";
import { Chip } from "@mui/material";
export function useComplaintColumns(selectedLane) {
  const baseColumns = [
    {
      field: "reason",
      headerName: "Complaint Reason",
      width: 260,
    },
    {
      field: "workflowStatus",
      headerName: "Status",
      width: 136,
      renderCell: ({ value }) => (
        <span className="queue-status" data-status={value}>
          {value}
        </span>
      ),
    },
    {
      field: "author",
      headerName: "Reported By",
      width: 150,
    },
    {
      field: "location",
      headerName: "Reported Location",
      width: 200,
      valueGetter: (params) => `${params.row.location.name}`,
    },
    {
      field: "department",
      headerName: "Department",
      width: 140,
    },
    {
      field: "zone",
      headerName: "Zone",
      width: 130,
    },
    {
      field: "dueAt",
      headerName: "SLA Due",
      width: 190,
      cellClassName: (params) => {
        if (!params.row?.dueAt) return "";
        const dueAt = new Date(params.row.dueAt).getTime();
        const now = Date.now();
        const hoursLeft = (dueAt - now) / (1000 * 60 * 60);

        if (hoursLeft < 0 || params.row.escalated) return "slaOverdue";
        if (hoursLeft <= 6) return "slaUrgent";
        if (hoursLeft <= 24) return "slaSoon";
        return "";
      },
      renderCell: (params) => {
        if (!params.row.dueAt) return "N/A";

        const dueAt = new Date(params.row.dueAt).getTime();
        const now = Date.now();
        const diffMs = dueAt - now;
        const diffMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));
        const hours = Math.floor(diffMinutes / 60);
        const minutes = diffMinutes % 60;

        let label = "";
        let color = "default";
        if (diffMs < 0) {
          label = `Overdue ${hours}h ${minutes}m`;
          color = "error";
        } else if (diffMs <= 6 * 60 * 60 * 1000) {
          label = `${hours}h ${minutes}m left`;
          color = "warning";
        } else {
          label = `${hours}h ${minutes}m left`;
          color = "info";
        }

        return <Chip size="small" label={label} color={color} />;
      },
    },
    {
      field: "escalated",
      headerName: "Escalated",
      width: 120,
      valueGetter: (params) => (params.row.escalated ? "Yes" : "No"),
    },
    {
      field: "timestamp",
      headerName: "Reported Date & Time",
      width: 200,
      valueGetter: (params) => {
        let d = new Date(params.row.timestamp);
        return `${d.toLocaleDateString()} , ${d.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "numeric",
          hour12: true,
        })}`;
      },
    },
  ];

  const laneSpecificColumns = useMemo(() => {
    if (selectedLane === "resolved") {
      return [
        {
          field: "resolvedAt",
          headerName: "Resolved At",
          width: 190,
          valueGetter: (params) => {
            if (!params.row.resolvedAt) return "N/A";
            return new Date(params.row.resolvedAt).toLocaleString();
          },
        },
        {
          field: "resolvedByName",
          headerName: "Resolved By",
          width: 160,
          valueGetter: (params) => params.row.resolvedByName || "N/A",
        },
        {
          field: "resolutionNote",
          headerName: "Resolution Note",
          width: 260,
          valueGetter: (params) => params.row.resolutionNote || "N/A",
        },
      ];
    }

    if (selectedLane === "rejected") {
      return [
        {
          field: "rejectedAt",
          headerName: "Rejected At",
          width: 190,
          valueGetter: (params) => {
            if (!params.row.rejectedAt) return "N/A";
            return new Date(params.row.rejectedAt).toLocaleString();
          },
        },
        {
          field: "rejectedByName",
          headerName: "Rejected By",
          width: 160,
          valueGetter: (params) => params.row.rejectedByName || "N/A",
        },
        {
          field: "rejectionNote",
          headerName: "Rejection Note",
          width: 280,
          valueGetter: (params) => params.row.rejectionNote || "N/A",
        },
      ];
    }

    return [];
  }, [selectedLane]);

  const columns = useMemo(() => {
    if (selectedLane === "resolved" || selectedLane === "rejected") {
      return baseColumns
        .filter((column) => column.field !== "dueAt" && column.field !== "escalated")
        .concat(laneSpecificColumns);
    }

    return baseColumns.concat(laneSpecificColumns);
  }, [selectedLane, laneSpecificColumns]);

  return columns;
}
