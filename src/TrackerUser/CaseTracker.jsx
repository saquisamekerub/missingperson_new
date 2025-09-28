import React, { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs, // Add getDocs for archivedCases
} from "firebase/firestore";
import { auth, db } from "../firebase";
import Navbar from "../Navbar/Navbar";
import "./CaseTracker.css";
import { useNavigate } from "react-router-dom";
import logo from "../assets/Logo.jpg"; // Add this import at the top if not present

const CaseTracker = () => {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const navigate = useNavigate();

  const steps = [
    { number: 1, label: "Reported" },
    { number: 2, label: "Under Review" },
    { number: 3, label: "Case Verified" },
    { number: 4, label: "In Progress" },
    { number: 5, label: "Evidence Submitted" }, // changed from "Person Found"
    { number: 6, label: "Unresolved Case" },
    { number: 7, label: "Resolved Case" },
  ];

  const statusToStep = {
    "Reported": 1,
    "Under Review": 2,
    "Case Verified": 3,
    "In Progress": 4,
    "Evidence Submitted": 5, // changed from "Person Found"
    "Unresolved Case": 6,
    "Resolved Case": 7,
    "Resolved": 7,
  };

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setError("You must be logged in to view your cases.");
      setLoading(false);
      return;
    }

    const unsubscribe = [];
    let isMounted = true; // To prevent state updates after unmount

    const fetchCollection = (colName) => {
      const q = query(collection(db, colName), where("userId", "==", user.uid));
      return onSnapshot(
        q,
        (querySnapshot) => {
          const data = querySnapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
            source: colName,
          }));

          if (isMounted) {
            setIncidents((prev) => {
              const filtered = prev.filter((i) => i.source !== colName);
              return [...filtered, ...data];
            });
          }
        },
        (err) => {
          console.error(`Error fetching ${colName}:`, err);
          if (isMounted) setError(`Failed to fetch ${colName}. Please try again later.`);
        }
      );
    };

    unsubscribe.push(fetchCollection("missingPersons"));
    unsubscribe.push(fetchCollection("incidents"));

    // Fetch archivedCases ONCE (not real-time, since these rarely change)
    const fetchArchivedCases = async () => {
      try {
        const q = query(collection(db, "archivedCases"), where("userId", "==", user.uid));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          source: "archivedCases",
        }));
        if (isMounted) {
          setIncidents((prev) => {
            const filtered = prev.filter((i) => i.source !== "archivedCases");
            return [...filtered, ...data];
          });
        }
      } catch (err) {
        console.error("Error fetching archivedCases:", err);
        if (isMounted) setError("Failed to fetch archived cases. Please try again later.");
      }
    };

    fetchArchivedCases().finally(() => {
      if (isMounted) setLoading(false); // Ensure loading is set to false after all operations
    });

    return () => {
      isMounted = false;
      unsubscribe.forEach((unsub) => unsub());
    };
  }, []);

  const selectedIncident = incidents.find((incident) => incident.id === selectedIncidentId);

  // Helper to extract a comparable timestamp from an incident
  const getIncidentTimestamp = (incident) => {
    if (incident.incidentDetails?.createdAt) {
      // Firestore Timestamp object
      return incident.incidentDetails.createdAt.toDate().getTime();
    }
    if (incident.datetime_reported) {
      if (incident.datetime_reported.seconds) {
        // Firestore Timestamp
        return incident.datetime_reported.seconds * 1000;
      }
      // Already a JS timestamp or string
      const dt = new Date(incident.datetime_reported);
      if (!isNaN(dt.getTime())) return dt.getTime();
    }
    return 0; // fallback
  };

  // Sort incidents: newest date first, then by newest Incident ID first
  const sortedIncidents = [...incidents].sort((a, b) => {
    const timeA = getIncidentTimestamp(a);
    const timeB = getIncidentTimestamp(b);
    if (timeA !== timeB) return timeB - timeA; // Newest date first
    // If same date, sort by newest Incident ID first (compare as strings, descending)
    if (b.id > a.id) return 1;
    if (b.id < a.id) return -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedIncidents.length / itemsPerPage);
  const paginatedIncidents = sortedIncidents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handleViewClick = (incidentId) => {
    setSelectedIncidentId(incidentId);
    setShowModal(true);
  };

  // Helper to normalize status for progress bar
  const normalizeStatus = (status) => {
    if (!status) return "";
    const s = status.trim().toLowerCase();
    if (s === "evidence submitted" || s === "person found" || s === "personfound" || s === "submitted") return "Evidence Submitted";
    if (s === "resolved") return "Resolved Case";
    if (s === "unresolved" || s === "unresolved case") return "Unresolved Case";
    return status;
  };

  if (loading) {
    return (
      <div className="case-tracker-loading-container">
        <img src={logo} alt="FindLink Logo" className="case-tracker-loading-logo" />
        <div className="case-tracker-spinner"></div>
        <style>
          {`
            @keyframes caseTrackerSpin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}
        </style>
      </div>
    );
  }

  return (
    <>
      <div className="case-tracker-container">
        <h1 className="tracker-title">CASE TRACKER</h1>
        {error && <p>{error}</p>}
        {!loading && !error && incidents.length === 0 && <p>No incidents found for the logged-in user.</p>}
        {!loading && !error && incidents.length > 0 && (
          <>
            <table className="case-table">
              <thead>
                <tr>
                  <th>INCIDENT ID</th>
                  <th>DATE & TIME REPORTED</th>
                  <th>CASE NAME</th>
                  <th>ACTION</th>
                  <th>PDF COPY</th>
                  <th>UPLOAD EVIDENCE</th>
                </tr>
              </thead>
              <tbody>
                {paginatedIncidents.map((incident) => (
                  <tr key={incident.id}>
                    <td>{incident.id}</td>
                    <td>
                      {incident.incidentDetails?.createdAt
                        ? new Date(incident.incidentDetails.createdAt.toDate()).toLocaleString()
                        : incident.datetime_reported
                        ? new Date(
                            incident.datetime_reported.seconds
                              ? incident.datetime_reported.seconds * 1000
                              : incident.datetime_reported
                          ).toLocaleString()
                        : "N/A"}
                    </td>
                    <td>
                      {incident.itemC?.firstName ||
                        incident.name ||
                        "N/A"}{" "}
                      {incident.itemC?.middleName || ""}{" "}
                      {incident.itemC?.familyName || ""}
                    </td>
                    <td>
                      <button className="view-button" onClick={() => handleViewClick(incident.id)}>
                        VIEW
                      </button>
                    </td>
                    <td>
                      {incident.pdfUrl ? (
                        <a
                          href={incident.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="view-button"
                          style={{ backgroundColor: "#28a745" }}
                        >
                          View PDF
                        </a>
                      ) : (
                        <span style={{ color: "#888" }}>Not Available</span>
                      )}
                    </td>
                    <td>
                      {/* UPLOAD EVIDENCE BUTTON */}
                      {incident.status === "In Progress" ? (
                        <button
                          className="view-button"
                          onClick={() => {
                            // Build query string with caseId and name fields
                            const params = new URLSearchParams({
                              caseId: incident.id,
                              firstName: incident.itemC?.firstName || "",
                              middleName: incident.itemC?.middleName || "",
                              familyName: incident.itemC?.familyName || "",
                              name: incident.name || ""
                            });
                            navigate(`/EvidenceUpload?${params.toString()}`);
                          }}
                          style={{ backgroundColor: "#007bff" }}
                        >
                          Upload Evidence
                        </button>
                      ) : (
                        <button
                          className="view-button"
                          disabled
                          style={{ backgroundColor: "#ccc", cursor: "not-allowed" }}
                          title="Upload Evidence is only available when status is 'In Progress'"
                        >
                          Upload Evidence
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Pagination Controls - updated to match Profile style */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: 20, gap: 10 }}>
              <button
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                style={{
                  padding: '8px 16px',
                  borderRadius: '100px',
                  border: 'none',
                  background: '#2c2c78',
                  color: 'white',
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                }}
              >
                Prev
              </button>
              <span style={{ fontWeight: 'bold' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                style={{
                  padding: '8px 16px',
                  borderRadius: '100px',
                  border: 'none',
                  background: '#2c2c78',
                  color: 'white',
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                Next
              </button>
            </div>
            {/* End Pagination Controls */}
          </>
        )}

        {showModal && selectedIncident && (
          <div className="incident-modal-overlay">
            <div className="incident-modal-content modal-large">
              <h2>Case Details</h2>
              <div className="progress-container">
                {steps.map((step, index) => {
                  // Normalize status for progress bar
                  let status = normalizeStatus(selectedIncident.status);
                  if (
                    selectedIncident.source === "archivedCases" &&
                    status === "Resolved"
                  ) {
                    status = "Resolved Case";
                  }
                  const currentStep = statusToStep[status] || 0;
                  return (
                    <React.Fragment key={index}>
                      {index > 0 && (
                        <div
                          className={`line ${
                            currentStep >= step.number
                              ? "completed"
                              : currentStep + 1 === step.number
                              ? "active-line"
                              : ""
                          }`}
                        ></div>
                      )}
                      <div className="step-container">
                        <div
                          className={`circle ${
                            currentStep >= step.number ? "completed" : ""
                          } ${currentStep === step.number ? "active" : ""}`}
                        >
                          {step.number}
                        </div>
                        <p
                          className={`label ${
                            currentStep === step.number ? "active-text" : ""
                          } ${currentStep >= step.number ? "completed-text" : ""}`}
                        >
                          {step.label}
                        </p>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
              <table className="info-table">
                <tbody>
                  <tr>
                    <td><strong>INCIDENT ID</strong></td>
                    <td>{selectedIncident.id}</td>
                  </tr>
                  <tr>
                    <td><strong>MISSING PERSON'S NAME</strong></td>
                    <td>
                      {selectedIncident.itemC?.firstName ||
                        selectedIncident.name ||
                        "N/A"}{" "}
                      {selectedIncident.itemC?.middleName || ""}{" "}
                      {selectedIncident.itemC?.familyName || ""}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>DATE & TIME REPORTED</strong></td>
                    <td>
                      {selectedIncident.incidentDetails?.createdAt
                        ? new Date(selectedIncident.incidentDetails.createdAt.toDate()).toLocaleString()
                        : selectedIncident.datetime_reported
                        ? new Date(
                            selectedIncident.datetime_reported.seconds
                              ? selectedIncident.datetime_reported.seconds * 1000
                              : selectedIncident.datetime_reported
                          ).toLocaleString()
                        : "N/A"}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>REPORTED BY</strong></td>
                    <td>
                      {selectedIncident.itemA?.firstName ||
                        selectedIncident.complainant ||
                        "N/A"}{" "}
                      {selectedIncident.itemA?.middleName || ""}{" "}
                      {selectedIncident.itemA?.familyName || ""}
                    </td>
                  </tr>
                </tbody>
              </table>
              <button className="modal-button" onClick={() => setShowModal(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default CaseTracker;
