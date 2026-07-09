"use client";

import { useEffect, useState } from "react";
import AdminRoute from "@/components/common/AdminRoute";
import { useAuth } from "@/hooks/useAuth";
import { getAllUsers, approveDistributor, rejectDistributor } from "@/lib/firebase/user";
import { User } from "@/types/user";
import "@/styles/admin.css";
import "@/styles/distributor.css";

function formatDate(date?: Date) {
  if (!date) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Pending first (needs action), then rejected/approved by most
// recently submitted.
function statusRank(status?: string) {
  if (status === "pending") return 0;
  if (status === "rejected") return 1;
  if (status === "approved") return 2;
  return 3;
}

export default function AdminDistributorsPage() {
  const { user: adminUser } = useAuth();

  const [applicants, setApplicants] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  async function loadApplicants() {
    setLoading(true);
    try {
      const users = await getAllUsers();
      const applied = users
        .filter((u) => u.distributorStatus && u.distributorStatus !== "none")
        .sort((a, b) => {
          const rankDiff = statusRank(a.distributorStatus) - statusRank(b.distributorStatus);
          if (rankDiff !== 0) return rankDiff;

          const aTime = a.distributorApplication?.submittedAt?.getTime() ?? 0;
          const bTime = b.distributorApplication?.submittedAt?.getTime() ?? 0;
          return bTime - aTime;
        });

      setApplicants(applied);
    } catch (err) {
      console.error("Failed to load distributor applications:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApplicants();
  }, []);

  async function handleApprove(userId: string) {
    if (!adminUser) return;

    setActioningId(userId);
    try {
      await approveDistributor(userId, adminUser.uid);
      await loadApplicants();
    } catch (err) {
      console.error("Failed to approve distributor:", err);
      alert("Failed to approve. Please try again.");
    } finally {
      setActioningId(null);
    }
  }

  async function handleReject(userId: string) {
    if (!adminUser) return;

    const reason = (rejectReasons[userId] ?? "").trim();

    if (!reason) {
      alert("Please add a reason for rejection -- it's shown to the applicant.");
      return;
    }

    setActioningId(userId);
    try {
      await rejectDistributor(userId, adminUser.uid, reason);
      await loadApplicants();
    } catch (err) {
      console.error("Failed to reject distributor:", err);
      alert("Failed to reject. Please try again.");
    } finally {
      setActioningId(null);
    }
  }

  return (
    <AdminRoute>
      <>
        <div className="admin-page-header">
          <h1>Distributor Applications</h1>
        </div>

        {loading ? (
          <p>Loading applications...</p>
        ) : applicants.length === 0 ? (
          <div className="admin-card">
            <p>No distributor applications yet.</p>
          </div>
        ) : (
          <div className="distributor-review-list">
            {applicants.map((applicant) => {
              const app = applicant.distributorApplication;
              const isActioning = actioningId === applicant.id;
              const isPending = applicant.distributorStatus === "pending";

              return (
                <div key={applicant.id} className="distributor-review-card">
                  <div className="distributor-review-header">
                    <div>
                      <h3>{app?.businessName || "Unnamed business"}</h3>
                      <p>
                        {applicant.fullName} · {applicant.email}
                      </p>
                    </div>

                    <span className="status-badge">
                      {applicant.distributorStatus}
                    </span>
                  </div>

                  <dl className="distributor-review-grid">
                    <div>
                      <dt>Business Type</dt>
                      <dd>{app?.businessType || "—"}</dd>
                    </div>
                    <div>
                      <dt>TIN</dt>
                      <dd>{app?.tin || "—"}</dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd>{app?.phone || "—"}</dd>
                    </div>
                    <div>
                      <dt>Business Address</dt>
                      <dd>{app?.businessAddress || "—"}</dd>
                    </div>
                    <div>
                      <dt>Submitted</dt>
                      <dd>{formatDate(app?.submittedAt)}</dd>
                    </div>
                    {applicant.distributorStatus !== "pending" && (
                      <div>
                        <dt>Reviewed</dt>
                        <dd>{formatDate(app?.reviewedAt)}</dd>
                      </div>
                    )}
                  </dl>

                  {app?.notes && (
                    <p>
                      <strong>Notes:</strong> {app.notes}
                    </p>
                  )}

                  <div className="distributor-review-docs">
                    {app?.idDocument?.url && (
                      <a href={app.idDocument.url} target="_blank" rel="noreferrer">
                        View ID document
                      </a>
                    )}
                    {app?.businessLicenseDocument?.url && (
                      <a
                        href={app.businessLicenseDocument.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View business license
                      </a>
                    )}
                  </div>

                  {applicant.distributorStatus === "rejected" && app?.rejectionReason && (
                    <p>
                      <strong>Rejection reason:</strong> {app.rejectionReason}
                    </p>
                  )}

                  {isPending && (
                    <div className="distributor-review-actions">
                      <button
                        type="button"
                        className="admin-primary-button"
                        onClick={() => handleApprove(applicant.id)}
                        disabled={isActioning}
                      >
                        {isActioning ? "Working..." : "Approve"}
                      </button>

                      <textarea
                        placeholder="Rejection reason (required to reject)"
                        rows={2}
                        value={rejectReasons[applicant.id] ?? ""}
                        onChange={(e) =>
                          setRejectReasons((prev) => ({
                            ...prev,
                            [applicant.id]: e.target.value,
                          }))
                        }
                      />

                      <button
                        type="button"
                        onClick={() => handleReject(applicant.id)}
                        disabled={isActioning}
                      >
                        {isActioning ? "Working..." : "Reject"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </>
    </AdminRoute>
  );
}
