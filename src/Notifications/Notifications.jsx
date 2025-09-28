import React, { useEffect, useState } from "react";
import { db, collection, onSnapshot, orderBy, query } from "../firebase";
import Sidebar from "../Sidebar/sidebar"; // Import Sidebar
import "./Notifications.css";

const Tabs = ({ activeTab, setActiveTab, counts }) => (
  <div className="notifications-tabs">
    <button
      className={activeTab === "incidents" ? "active" : ""}
      onClick={() => setActiveTab("incidents")}
    >
      <i className="bx bx-error-circle"></i>
      Incident Reports
      {counts.incidents > 0 && <span className="tab-badge">{counts.incidents}</span>}
    </button>
    <button
      className={activeTab === "reports" ? "active" : ""}
      onClick={() => setActiveTab("reports")}
    >
      <i className="bx bx-street-view"></i>
      Sightings Reports
      {counts.reports > 0 && <span className="tab-badge">{counts.reports}</span>}
    </button>
    <button
      className={activeTab === "evidence" ? "active" : ""}
      onClick={() => setActiveTab("evidence")}
    >
      <i className="bx bx-folder"></i>
      Case Evidence
      {counts.evidence > 0 && <span className="tab-badge">{counts.evidence}</span>}
    </button>
  </div>
);

const PAGE_SIZE = 5;

const Notifications = () => {
  const [activeTab, setActiveTab] = useState("incidents");
  const [incidents, setIncidents] = useState([]);
  const [reports, setReports] = useState([]);
  const [evidence, setEvidence] = useState([]); // State for evidence
  const [loading, setLoading] = useState(true);

  // Pagination state
  const [incidentPage, setIncidentPage] = useState(1);
  const [reportPage, setReportPage] = useState(1);
  const [evidencePage, setEvidencePage] = useState(1); // Pagination for evidence

  // Fetch incidents
  useEffect(() => {
    const q = query(
      collection(db, "incidents"),
      orderBy("incidentDetails.createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setIncidents(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Fetch reports
  useEffect(() => {
    const q = query(
      collection(db, "reports"),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReports(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    });
    return () => unsubscribe();
  }, []);

  // Fetch evidence
  useEffect(() => {
    const q = query(
      collection(db, "CaseEvidence"),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEvidence(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    });
    return () => unsubscribe();
  }, []);

  // Remove status filtering, show all incidents
  const unreadIncidents = incidents;

  const counts = {
    incidents: unreadIncidents.length,
    reports: reports.length,
    evidence: evidence.length, // Add evidence count
  };

  // Pagination logic
  const incidentTotalPages = Math.ceil(unreadIncidents.length / PAGE_SIZE);
  const reportTotalPages = Math.ceil(reports.length / PAGE_SIZE);
  const evidenceTotalPages = Math.ceil(evidence.length / PAGE_SIZE); // Evidence pagination

  const paginatedIncidents = unreadIncidents.slice(
    (incidentPage - 1) * PAGE_SIZE,
    incidentPage * PAGE_SIZE
  );
  const paginatedReports = reports.slice(
    (reportPage - 1) * PAGE_SIZE,
    reportPage * PAGE_SIZE
  );
  const paginatedEvidence = evidence.slice(
    (evidencePage - 1) * PAGE_SIZE,
    evidencePage * PAGE_SIZE
  );

  // Reset page to 1 when switching tabs or data changes
  useEffect(() => {
    setIncidentPage(1);
  }, [unreadIncidents.length]);
  useEffect(() => {
    setReportPage(1);
  }, [reports.length]);
  useEffect(() => {
    setEvidencePage(1);
  }, [evidence.length]);
  useEffect(() => {
    // Reset page when switching tabs
    if (activeTab === "incidents") setIncidentPage(1);
    if (activeTab === "reports") setReportPage(1);
    if (activeTab === "evidence") setEvidencePage(1);
  }, [activeTab]);

  return (
    <div style={{ display: "flex", flexDirection: "row" }}>
      <div
        style={{
          display: "block",
          minWidth: "60px",
          // Hide sidebar on mobile
          '@media (max-width: 600px)': { display: "none" }
        }}
      >
        <Sidebar isVisible={true} />
      </div>
      <div style={{ flex: 1 }}>
        <div className="notifications-container">
          <h2 className="notifications-header">Notifications</h2>
          <Tabs activeTab={activeTab} setActiveTab={setActiveTab} counts={counts} />
          {loading ? (
            <div>Loading notifications...</div>
          ) : (
            <>
              {activeTab === "incidents" && (
                <>
                  <ul className="notifications-list">
                    {paginatedIncidents.length === 0 ? (
                      <div>No new incident notifications found.</div>
                    ) : (
                      paginatedIncidents.map((incident) => (
                        <li className="notification-card" key={incident.incidentDetails?.incidentId || incident.id}>
                          <div className="notification-header">
                            <span className="notification-id">
                              <i className="bx bx-error-circle" style={{ color: "#007bff" }}></i>
                              {incident.incidentDetails?.incidentId || incident.id}
                            </span>
                            {/* Removed status display */}
                          </div>
                          <div className="notification-body">
                            <div>
                              <strong>Type:</strong> {incident.incidentDetails?.typeOfIncident || "N/A"}
                            </div>
                            <div>
                              <strong>Date/Time:</strong>{" "}
                              {incident.incidentDetails?.dateTimeOfIncident?.toDate
                                ? incident.incidentDetails.dateTimeOfIncident.toDate().toLocaleString()
                                : "N/A"}
                            </div>
                            <div>
                              <strong>Reported At:</strong>{" "}
                              {incident.incidentDetails?.reportedAt?.toDate
                                ? incident.incidentDetails.reportedAt.toDate().toLocaleString()
                                : "N/A"}
                            </div>
                            <div>
                              <strong>Location:</strong>{" "}
                              {incident.incidentDetails?.placeOfIncident || "N/A"}
                            </div>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                  {incidentTotalPages > 1 && (
                    <div className="notifications-pagination">
                      <button
                        onClick={() => setIncidentPage((p) => Math.max(1, p - 1))}
                        disabled={incidentPage === 1}
                      >
                        Prev
                      </button>
                      <span>
                        Page {incidentPage} of {incidentTotalPages}
                      </span>
                      <button
                        onClick={() => setIncidentPage((p) => Math.min(incidentTotalPages, p + 1))}
                        disabled={incidentPage === incidentTotalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
              {activeTab === "reports" && (
                <>
                  <ul className="notifications-list">
                    {paginatedReports.length === 0 ? (
                      <div>No sightings notifications found.</div>
                    ) : (
                      paginatedReports.map((report) => (
                        <li className="notification-card" key={report.reportId || report.id}>
                          <div className="notification-header">
                            <span className="notification-id">
                              <i className="bx bx-street-view" style={{ color: "#28a745" }}></i>
                              {report.reportId || report.id}
                            </span>
                            {/* Removed status display */}
                          </div>
                          <div className="notification-body">
                            <div>
                              <strong>Location:</strong>{" "}
                              {report.coordinates &&
                               typeof report.coordinates.latitude === "number" &&
                               typeof report.coordinates.longitude === "number"
                                ? `(${report.coordinates.latitude.toFixed(4)}, ${report.coordinates.longitude.toFixed(4)})`
                                : "N/A"}
                            </div>
                            <div>
                              <strong>Date/Time Last Seen:</strong>{" "}
                              {report.dateTimeLastSeen
                                ? (report.dateTimeLastSeen.toDate
                                    ? report.dateTimeLastSeen.toDate().toLocaleString()
                                    : new Date(report.dateTimeLastSeen).toLocaleString())
                                : "N/A"}
                            </div>
                            <div>
                              <strong>Reported At:</strong>{" "}
                              {report.createdAt?.toDate
                                ? report.createdAt.toDate().toLocaleString()
                                : "N/A"}
                            </div>
                            <div>
                              <strong>Description:</strong>{" "}
                              {report.description || "N/A"}
                            </div>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                  {reportTotalPages > 1 && (
                    <div className="notifications-pagination">
                      <button
                        onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                        disabled={reportPage === 1}
                      >
                        Prev
                      </button>
                      <span>
                        Page {reportPage} of {reportTotalPages}
                      </span>
                      <button
                        onClick={() => setReportPage((p) => Math.min(reportTotalPages, p + 1))}
                        disabled={reportPage === reportTotalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
              {activeTab === "evidence" && (
                <>
                  <ul className="notifications-list">
                    {paginatedEvidence.length === 0 ? (
                      <div>No case evidence notifications found.</div>
                    ) : (
                      paginatedEvidence.map((item) => (
                        <li className="notification-card" key={item.evidenceId || item.id}>
                          <div className="notification-header">
                            <span className="notification-id">
                              <i className="bx bx-folder" style={{ color: "#ffc107" }}></i>
                              {item.evidenceId || item.id}
                            </span>
                          </div>
                          <div className="notification-body">
                            <div>
                              <strong>Missing Person Name:</strong> {item.MissingPersonName || "N/A"}
                            </div>
                            <div>
                              <strong>Created At:</strong>{" "}
                              {item.createdAt?.toDate
                                ? item.createdAt.toDate().toLocaleString()
                                : "N/A"}
                            </div>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                  {evidenceTotalPages > 1 && (
                    <div className="notifications-pagination">
                      <button
                        onClick={() => setEvidencePage((p) => Math.max(1, p - 1))}
                        disabled={evidencePage === 1}
                      >
                        Prev
                      </button>
                      <span>
                        Page {evidencePage} of {evidenceTotalPages}
                      </span>
                      <button
                        onClick={() => setEvidencePage((p) => Math.min(evidenceTotalPages, p + 1))}
                        disabled={evidencePage === evidenceTotalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};



export default Notifications;
