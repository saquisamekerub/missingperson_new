import React, { useState, useEffect } from "react";
import { db } from "../firebase"; // Import Firestore instance
import { collection, onSnapshot, doc, updateDoc, addDoc, setDoc, getDoc, arrayUnion, serverTimestamp } from "firebase/firestore"; // Add arrayUnion, serverTimestamp
import Sidebar from "../Sidebar/sidebar";
import "./IncidentReportManagement.css";
import Swal from "sweetalert2"; // Add this import for SweetAlert2
import { useNavigate } from "react-router-dom"; // Import useNavigate from react-router-dom

const IncidentReportManagement = () => {
  const navigate = useNavigate(); // Initialize navigate function
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [reports, setReports] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false); // State to track if the user is an admin
  const [currentPage, setCurrentPage] = useState(1);
  const [modalStep, setModalStep] = useState(1); // Add this state for modal step
  const [windowWidth, setWindowWidth] = useState(window.innerWidth); // Track window width
  const reportsPerPage = 10;

  // Define status-to-step mapping
  const statusToStep = {
    "Reported": 1,
    "Under Review": 2,
    "Case Verified": 3,
    "In Progress": 4,
    "Evidence Submitted": 5, // changed from "Person Found"
    "Unresolved Case": 6,
  };

  // Define steps for the progress bar
  const steps = [
    { number: 1, label: "Reported" },
    { number: 2, label: "Under Review" },
    { number: 3, label: "Case Verified" },
    { number: 4, label: "In Progress" },
    { number: 5, label: "Evidence Submitted" }, // changed from "Person Found"
    { number: 6, label: "Unresolved Case" },
  ];

  // Fetch user role (example implementation)
  useEffect(() => {
    const fetchUserRole = async () => {
      // Replace this with your logic to determine if the user is an admin
      const userRole = "admin"; // Example: Fetch from authentication or database
      setIsAdmin(userRole === "admin");
    };

    fetchUserRole();
  }, []);

  // Add this function after imports
  const formatDateTime12hr = (isoStringOrDateOrTimestamp) => {
    if (!isoStringOrDateOrTimestamp) return "";
    let dt;
    if (typeof isoStringOrDateOrTimestamp === "object" && isoStringOrDateOrTimestamp.seconds) {
      // Firestore Timestamp
      dt = new Date(isoStringOrDateOrTimestamp.seconds * 1000);
    } else if (typeof isoStringOrDateOrTimestamp === "string" || isoStringOrDateOrTimestamp instanceof Date) {
      dt = new Date(isoStringOrDateOrTimestamp);
    } else {
      return "";
    }
    if (isNaN(dt.getTime())) return "";
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    const year = dt.getFullYear();
    let hours = dt.getHours();
    const minutes = dt.getMinutes().toString().padStart(2, "0");
    const seconds = dt.getSeconds().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${month}/${day}/${year}, ${hours}:${minutes}:${seconds} ${ampm}`;
  };

  // Add this helper function near the top (after imports)
  function formatStatusHistoryDate(dateObj) {
    if (!dateObj) return "";
    const dt = typeof dateObj === "string" ? new Date(dateObj) : dateObj;
    if (isNaN(dt.getTime())) return "";
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const month = months[dt.getMonth()];
    const day = dt.getDate();
    const year = dt.getFullYear();
    let hours = dt.getHours();
    const minutes = dt.getMinutes().toString().padStart(2, "0");
    const seconds = dt.getSeconds().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${month} ${day}, ${year} at ${hours}:${minutes}:${seconds} ${ampm}`;
  }

  // Fetch data from Firestore
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "incidents"), (snapshot) => {
      const reportsData = snapshot.docs.map((doc) => {
        const data = doc.data();
        // Use formatDateTime12hr for date
        let dateVal = "";
        if (data.incidentDetails?.createdAt) {
          if (data.incidentDetails.createdAt.toDate) {
            dateVal = formatDateTime12hr(data.incidentDetails.createdAt.toDate());
          } else if (data.incidentDetails.createdAt.seconds) {
            dateVal = formatDateTime12hr(data.incidentDetails.createdAt);
          } else {
            dateVal = formatDateTime12hr(data.incidentDetails.createdAt);
          }
        } else {
          dateVal = "Unknown Date";
        }
        // Access otherAddress fields from itemA
        const otherAddress = data.itemA?.otherAddress || "";
        const otherBarangay = data.itemA?.otherBarangay || "";
        const otherTownCity = data.itemA?.otherTownCity || "";
        const otherVillage = data.itemA?.otherVillage || "";
        return {
          id: doc.id,
          name: `${data.itemA?.firstName || ""} ${data.itemA?.middleName || ""} ${data.itemA?.familyName || ""}`.trim() || "Unknown Reporter",
          missingPersonName: `${data.itemC?.firstName || ""} ${data.itemC?.middleName || ""} ${data.itemC?.familyName || ""}`.trim() || "No missing person specified",
          status: data.status || "Reported",
          date: dateVal,
          otherAddress,
          otherBarangay,
          otherTownCity,
          otherVillage,
          workAddressC: data.itemC?.workAddressC || "", // Add this line
          // Add this line to include statusHistory from Firestore
          statusHistory: data.statusHistory || [],
          ...data,
        };
      });

      // Only include statuses up to "Case Verified"
      const filteredReports = reportsData.filter(
        (report) =>
          report.status === "Reported" ||
          report.status === "Under Review" ||
          report.status === "Case Verified"
      );

      // Helper to extract a comparable timestamp from a report
      const getReportTimestamp = (report) => {
        if (report.incidentDetails?.createdAt) {
          if (report.incidentDetails.createdAt.toDate) {
            return report.incidentDetails.createdAt.toDate().getTime();
          }
          if (report.incidentDetails.createdAt.seconds) {
            return report.incidentDetails.createdAt.seconds * 1000;
          }
          const dt = new Date(report.incidentDetails.createdAt);
          if (!isNaN(dt.getTime())) return dt.getTime();
        }
        // fallback: try parsing report.date
        const dt = new Date(report.date);
        if (!isNaN(dt.getTime())) return dt.getTime();
        return 0;
      };

      // Sort: newest date first, then by newest Incident ID first
      filteredReports.sort((a, b) => {
        const timeA = getReportTimestamp(a);
        const timeB = getReportTimestamp(b);
        if (timeA !== timeB) return timeB - timeA;
        if (b.id > a.id) return 1;
        if (b.id < a.id) return -1;
        return 0;
      });

      setReports(filteredReports);
    });

    return () => unsubscribe();
  }, []);

  // Function to handle status change
  const handleStatusChange = async (reportId, currentStatus) => {
    if (!isAdmin) {
      Swal.fire({
        icon: "error",
        title: "Access Denied",
        text: "Only admins can update the status.",
        timer: 2000,
        showConfirmButton: false,
        confirmButtonColor: "#00264d",
      });
      return;
    }

    let newStatus;
    let confirmationMessage;

    if (currentStatus === "Reported") {
      newStatus = "Under Review";
      confirmationMessage = "Are you sure you want to change the status to Under Review?";
    } else if (currentStatus === "Under Review") {
      newStatus = "Case Verified";
      confirmationMessage = "Are you sure you want to change the status to Case Verified?";
    } else {
      newStatus = "Reported";
      confirmationMessage = "Are you sure you want to reset the status to Reported?";
    }

    const confirmChange = await Swal.fire({
      icon: "question",
      title: "Confirm Status Change",
      text: confirmationMessage,
      showCancelButton: true,
      confirmButtonText: "Yes",
      cancelButtonText: "No",
      confirmButtonColor: "#00264d",
      cancelButtonColor: "#d33",
    });

    if (!confirmChange.isConfirmed) return;

    try {
      const reportRef = doc(db, "incidents", reportId);
      const now = new Date();
      const statusHistoryEntry = {
        status: newStatus,
        changedAt: formatStatusHistoryDate(now),
        changedBy: "admin"
      };

      await updateDoc(reportRef, { 
        status: newStatus,
        statusHistory: arrayUnion(statusHistoryEntry)
      });

      // Synchronize the status with the `missingPersons` collection
      const missingPersonsRef = doc(db, "missingPersons", reportId);
      const missingPersonsSnapshot = await getDoc(missingPersonsRef);
      if (missingPersonsSnapshot.exists()) {
        await updateDoc(missingPersonsRef, { 
          status: newStatus,
          statusHistory: arrayUnion(statusHistoryEntry) // <-- Add this line
        });
      }

      setReports((prevReports) =>
        prevReports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: newStatus,
                statusHistory: [...(r.statusHistory || []), statusHistoryEntry]
              }
            : r
        )
      );

      Swal.fire({
        icon: "success",
        title: "Status Updated",
        text: `Case status updated to ${newStatus}.`,
        timer: 2000,
        showConfirmButton: false,
        confirmButtonColor: "#00264d",
      });
    } catch (error) {
      console.error("Error updating status:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to update the status. Please try again.",
        timer: 2000,
        showConfirmButton: false,
        confirmButtonColor: "#00264d",
      });
    }
  };

  // Function to handle report submission
  const handleSubmitReport = async (reportData) => {
    try {
      await addDoc(collection(db, "incidents"), {
        ...reportData,
        status: "Reported", // Default status
        createdAt: Date.now(), // Add a timestamp
      });
      Swal.fire({
        icon: "success",
        title: "Report Submitted",
        text: "Report submitted successfully!",
        timer: 2000,
        showConfirmButton: false,
        confirmButtonColor: "#00264d",
      });
    } catch (error) {
      console.error("Error submitting report:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to submit the report. Please try again.",
        timer: 2000,
        showConfirmButton: false,
        confirmButtonColor: "#00264d",
      });
    }
  };

  const handleDelete = (reportId) => {
    setReports((prevReports) => prevReports.filter((r) => r.id !== reportId));
  };

  const filteredReports = reports.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (
        (r.name?.toLowerCase() || "").includes(search.toLowerCase()) ||
        (r.missingPersonName?.toLowerCase() || "").includes(search.toLowerCase())
      )
  );

  const indexOfLastReport = currentPage * reportsPerPage;
  const indexOfFirstReport = indexOfLastReport - reportsPerPage;
  const currentReports = filteredReports.slice(indexOfFirstReport, indexOfLastReport);

  const totalPages = Math.ceil(filteredReports.length / reportsPerPage);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const handleView = (reportData) => {
    setSelectedReport(reportData);
    setModalStep(1); // Reset to first step when opening modal
  };

  const handleCloseModal = () => {
    setSelectedReport(null);
    setModalStep(1); // Reset step on close
  };

  const handleCreateMPAS = (report) => {
    const alarmId = report.id.replace("IRF-", "ALARM-"); // Replace IRF- with ALARM-
    const reportedAt = report.incidentDetails?.reportedAt || ""; // Get reportedAt from incidentDetails
    const dateTimeOfIncident = report.incidentDetails?.dateTimeOfIncident?.toDate().toISOString() || ""; // Convert Firestore Timestamp to ISO string

    navigate("/MissingPersonForm", {
      state:
        {
          incidentId: alarmId, // Pass the transformed ID
          firstNameC: report.itemC?.firstName || "",
          middleNameC: report.itemC?.middleName || "",
          familyNameC: report.itemC?.familyName || "",
          placeOfIncident: report.incidentDetails?.placeOfIncident || "",
          dateTimeOfIncident, // Pass the dateTimeOfIncident value
          firstNameA: report.itemA?.firstName || "",
          middleNameA: report.itemA?.middleName || "",
          familyNameA: report.itemA?.familyName || "",
          currentAddressA: report.itemA?.currentAddress || "",
          occupationA: report.itemA?.occupation || "",
          currentAddressC: report.itemC?.currentAddress || "",
          homePhoneA: report.itemA?.homePhone || "",
          reportedAt: reportedAt, // Pass the reportedAt value
        },
    });
  };

  // Update: Track window width and determine if mobile
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobile = windowWidth <= 768; // Determine if mobile view

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} /> {/* Always visible */}

        <div className="admin-page">
          <div className="incident-report-management-page">
            <h1 className="incident-report-management-h1">INCIDENT RECORD MANAGEMENT</h1>

            <div className="incident-report-management-filter-search">
              <select
                className="incident-report-management-select"
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="All">All Records</option>
                <option value="Reported">Reported</option>
                <option value="Under Review">Under Review</option>
                <option value="Case Verified">Case Verified</option> {/* Ensure this option is present */}
              </select>
              <input
                type="text"
                className="incident-report-management-search"
                placeholder="Search by name..."
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Table view for desktop */}
            {!isMobile && (
              <div className="incident-report-management-table-container">
                <table className="incident-report-management-table">
                  <thead>
                    <tr>
                      <th>INCIDENT ID</th>
                      <th>Reporter</th>
                      <th>Missing Person</th>
                      <th>Status</th> {/* Removed "Work Address" column */}
                      <th>Date & Time Reported</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentReports.length > 0 ? (
                      currentReports.map((r) => (
                        <tr key={r.id}>
                          <td>{r.id}</td>
                          <td>{r.name}</td>
                          <td>{r.missingPersonName}</td>
                          {/* Removed "Work Address" field */}
                          <td
                            className={
                              r.status === "Case Verified"
                                ? "incident-report-management-case-verified"
                                : r.status === "Under Review"
                                ? "incident-report-management-under-review"
                                : "incident-report-management-reported"
                            }
                          >
                            {r.status}
                          </td>
                          <td>{r.date}</td>
                          <td>
                            <div className="incident-report-management-actions">
                              <button
                                className="incident-report-management-btn incident-report-management-view"
                                onClick={() => handleView(r)}
                              >
                                View
                              </button>
                              <button
                                className="incident-report-management-btn incident-report-management-status"
                                onClick={() => handleStatusChange(r.id, r.status)}
                                disabled={!isAdmin} // Disable button if not admin
                              >
                                {r.status === "Reported"
                                  ? "Mark Under Review"
                                  : r.status === "Under Review"
                                  ? "Mark Case Verified"
                                  : "Mark Reported"}
                              </button>
                              <button
                                className="incident-report-management-btn incident-report-management-create-mpas"
                                onClick={() => handleCreateMPAS(r)}
                                disabled={r.status !== "Case Verified"} // Disable if status is not "Case Verified"
                                title={
                                  r.status !== "Case Verified"
                                    ? "You can only create MPAS when the status is 'Case Verified'."
                                    : ""
                                }
                              >
                                Create MPAS
                              </button>
                              {r.pdfUrl ? (
                                <a
                                  href={r.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="incident-report-management-btn"
                                  style={{ backgroundColor: "#28a745", color: "#fff" }}
                                  title="View PDF"
                                >
                                  View PDF
                                </a>
                              ) : (
                                <button
                                  className="incident-report-management-btn"
                                  style={{ backgroundColor: "#ccc", color: "#666" }}
                                  disabled
                                  title="PDF not available"
                                >
                                  View PDF
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                     ) : (
                      <tr>
                        <td colSpan="6" className="incident-report-management-no-data">
                          No reports found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Card view for mobile */}
            {isMobile && (
              <>
                {/* Custom header for card view */}
                <div className="incident-report-management-card-header">
                  <span className="card-header-item">INCIDENT ID</span>
                  <span className="card-header-item">Reporter</span>
                  <span className="card-header-item">Missing Person</span>
                  <span className="card-header-item">Status</span>
                  <span className="card-header-item">Date & Time</span>
                  <span className="card-header-item">Actions</span>
                </div>
                <div className="incident-report-management-card-list">
                  {currentReports.length > 0 ? (
                    currentReports.map((r) => (
                      <div className="incident-report-management-card" key={r.id}>
                        <div className="incident-report-management-card-row">
                          <span className="incident-report-management-card-label">INCIDENT ID:</span>
                          <span className="incident-report-management-card-value">{r.id}</span>
                        </div>
                        <div className="incident-report-management-card-row">
                          <span className="incident-report-management-card-label">Reporter:</span>
                          <span className="incident-report-management-card-value">{r.name}</span>
                        </div>
                        <div className="incident-report-management-card-row">
                          <span className="incident-report-management-card-label">Missing Person:</span>
                          <span className="incident-report-management-card-value">{r.missingPersonName}</span>
                        </div>
                        <div className="incident-report-management-card-row">
                          <span className="incident-report-management-card-label">Status:</span>
                          <span className={`incident-report-management-card-value ${
                            r.status === "Case Verified"
                              ? "incident-report-management-case-verified"
                              : r.status === "Under Review"
                              ? "incident-report-management-under-review"
                              : "incident-report-management-reported"
                          }`}>{r.status}</span>
                        </div>
                        <div className="incident-report-management-card-row">
                          <span className="incident-report-management-card-label">Date & Time Reported:</span>
                          <span className="incident-report-management-card-value">{r.date}</span>
                        </div>
                        <div className="incident-report-management-card-actions">
                          <button
                            className="incident-report-management-btn incident-report-management-view"
                            onClick={() => handleView(r)}
                          >
                            View
                          </button>
                          <button
                            className="incident-report-management-btn incident-report-management-status"
                            onClick={() => handleStatusChange(r.id, r.status)}
                            disabled={!isAdmin}
                          >
                            {r.status === "Reported"
                              ? "Mark Under Review"
                              : r.status === "Under Review"
                              ? "Mark Case Verified"
                              : "Mark Reported"}
                          </button>
                          <button
                            className="incident-report-management-btn incident-report-management-create-mpas"
                            onClick={() => handleCreateMPAS(r)}
                            disabled={r.status !== "Case Verified"}
                            title={
                              r.status !== "Case Verified"
                                ? "You can only create MPAS when the status is 'Case Verified'."
                                : ""
                            }
                          >
                            Create MPAS
                          </button>
                          {r.pdfUrl ? (
                            <a
                              href={r.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="incident-report-management-btn"
                              style={{ backgroundColor: "#28a745", color: "#fff" }}
                              title="View PDF"
                            >
                              View PDF
                            </a>
                          ) : (
                            <button
                              className="incident-report-management-btn"
                              style={{ backgroundColor: "#ccc", color: "#666" }}
                              disabled
                              title="PDF not available"
                            >
                              View PDF
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="incident-report-management-card" style={{ textAlign: "center" }}>
                      No reports found
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Pagination controls updated to match Profile style with a new class name */}
            <div className="irm-pagination">
              <button
                className="irm-pagination-btn"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >
                Prev
              </button>
              <span style={{ fontWeight: 'bold' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                className="irm-pagination-btn"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {selectedReport && (
        <div
          className="incident-report-management-modal-overlay"
          style={{ display: 'flex' }}
        >
          <div className="incident-report-management-modal-content">
            {/* Progress Bar for Modal Steps */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "100%",
                maxWidth: 500,
                margin: "0 auto 18px auto",
                gap: 0,
                userSelect: "none"
              }}
            >
              {[1, 2, 3].map((step, idx) => (
                <React.Fragment key={step}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 70 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background:
                          modalStep > step
                            ? "#8bc34a"
                            : modalStep === step
                            ? "#1565c0"
                            : "#bdbdbd",
                        color: "#fff",
                        fontWeight: "bold",
                        fontSize: 16,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: 4,
                        border: modalStep > step ? "2px solid #8bc34a" : "none",
                        transition: "background 0.2s"
                      }}
                    >
                      {modalStep > step ? (
                        <span>&#10003;</span>
                      ) : (
                        step
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color:
                          modalStep > step
                            ? "#8bc34a"
                            : modalStep === step
                            ? "#1565c0"
                            : "#888",
                        fontWeight:
                          modalStep === step || modalStep > step ? "bold" : "normal",
                        textAlign: "center",
                        minWidth: 70
                      }}
                    >
                      {step === 1
                        ? "Incident"
                        : step === 2
                        ? "Reporter"
                        : "Missing Person"}
                    </div>
                  </div>
                  {idx < 2 && (
                    <div
                      style={{
                        flex: 1,
                        height: 3,
                        background: modalStep > step ? "#8bc34a" : "#e0e0e0",
                        margin: "0 6px",
                        borderRadius: 2,
                        minWidth: 30,
                        maxWidth: 60,
                        alignSelf: "center"
                      }}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
            {/* Step 1: Incident Summary */}
            {modalStep === 1 && (
              <>
                <table className="incident-report-management-modal-table">
                  <tbody>
                    <tr>
                      <td><strong>INCIDENT ID</strong></td>
                      <td>{selectedReport.id}</td>
                      <td><strong>Reporter</strong></td>
                      <td>{selectedReport.name || "Unknown Reporter"}</td>
                    </tr>
                    <tr>
                      <td><strong>Missing Person’s Name</strong></td>
                      <td>{selectedReport.missingPersonName}</td>
                      <td><strong>Status</strong></td>
                      <td>{selectedReport.status || "No status available"}</td>
                    </tr>
                    <tr>
                      <td><strong>Date Reported</strong></td>
                      <td colSpan={3}>
                        {selectedReport.incidentDetails?.createdAt
                          ? formatDateTime12hr(
                              selectedReport.incidentDetails.createdAt.toDate
                                ? selectedReport.incidentDetails.createdAt.toDate()
                                : selectedReport.incidentDetails.createdAt
                            )
                          : selectedReport.date}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {/* Action buttons OUTSIDE the table */}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 0 }}>
                  <button
                    className="incident-report-management-modal-close"
                    onClick={handleCloseModal}
                    style={{ minWidth: 80, marginTop: 0, marginLeft: 0 }}
                  >
                    Close
                  </button>
                  {/* No Back button on first step */}
                  {modalStep < 3 && (
                    <button
                      className="irm-pagination-btn"
                      onClick={() => setModalStep(modalStep + 1)}
                    >
                      Next
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Step 2: Reporter Details (ItemA) */}
            {modalStep === 2 && (
              <>
                <table className="incident-report-management-modal-table">
                  <tbody>
                    <tr>
                      <td><strong>Full Name</strong></td>
                      <td>{`${selectedReport.itemA?.firstName || ""} ${selectedReport.itemA?.middleName || ""} ${selectedReport.itemA?.familyName || ""}`.trim()}</td>
                      <td><strong>Qualifier</strong></td>
                      <td>{selectedReport.itemA?.qualifier || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Nickname</strong></td>
                      <td>{selectedReport.itemA?.nickname || "N/A"}</td>
                      <td><strong>Age</strong></td>
                      <td>{selectedReport.itemA?.age || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Date of Birth</strong></td>
                      <td>{selectedReport.itemA?.dateOfBirth || "N/A"}</td>
                      <td><strong>Place of Birth</strong></td>
                      <td>{selectedReport.itemA?.placeOfBirth || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Home Phone</strong></td>
                      <td>{selectedReport.itemA?.homePhone || "N/A"}</td>
                      <td><strong>Mobile Phone</strong></td>
                      <td>{selectedReport.itemA?.mobilePhone || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>ID Card Presented</strong></td>
                      <td>{selectedReport.itemA?.idCard || "N/A"}</td>
                      <td><strong>Citizenship</strong></td>
                      <td>{selectedReport.itemA?.citizenship || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Sex/Gender</strong></td>
                      <td>{selectedReport.itemA?.sexGender || "N/A"}</td>
                      <td><strong>Civil Status</strong></td>
                      <td>{selectedReport.itemA?.civilStatus || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Current Address</strong></td>
                      <td>{selectedReport.itemA?.currentAddress || "N/A"}</td>
                      <td><strong>Barangay</strong></td>
                      <td>{selectedReport.itemA?.barangay || selectedReport.itemA?.selectedBarangayA || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Village/Sitio</strong></td>
                      <td>{selectedReport.itemA?.villageSitio || selectedReport.itemA?.selectedVillageA || "N/A"}</td>
                      <td><strong>Town/City</strong></td>
                      <td>{selectedReport.itemA?.town || selectedReport.itemA?.selectedTownA || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Province</strong></td>
                      <td>{selectedReport.itemA?.province || selectedReport.itemA?.selectedProvinceA || "N/A"}</td>
                      <td><strong>Other Address</strong></td>
                      <td>{selectedReport.itemA?.otherAddress || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Other Barangay</strong></td>
                      <td>{selectedReport.itemA?.otherBarangay ? selectedReport.itemA.otherBarangay : "-"}</td>
                      <td><strong>Other Town/City</strong></td>
                      <td>{selectedReport.itemA?.otherTownCity ? selectedReport.itemA.otherTownCity : "-"}</td>
                    </tr>
                    <tr>
                      <td><strong>Other Village/Sitio</strong></td>
                      <td>{selectedReport.itemA?.otherVillage ? selectedReport.itemA.otherVillage : "-"}</td>
                      <td><strong>Email</strong></td>
                      <td>{selectedReport.itemA?.email || selectedReport.itemA?.emailA || ""}</td>
                    </tr>
                    <tr>
                      <td><strong>Occupation</strong></td>
                      <td>{selectedReport.itemA?.occupation || "N/A"}</td>
                      <td><strong>Highest Educational Attainment</strong></td>
                      <td>{selectedReport.itemA?.education || "N/A"}</td>
                    </tr>
                  </tbody>
                </table>
                {/* Action buttons OUTSIDE the table */}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 0 }}>
                  <button
                    className="incident-report-management-modal-close"
                    onClick={handleCloseModal}
                    style={{ minWidth: 80, marginTop: 0, marginLeft: 0 }}
                  >
                    Close
                  </button>
                  {modalStep > 1 && (
                    <button
                      className="irm-pagination-btn"
                      style={{ marginRight: 0 }}
                      onClick={() => setModalStep(modalStep - 1)}
                    >
                      Back
                    </button>
                  )}
                  {modalStep < 3 && (
                    <button
                      className="irm-pagination-btn"
                      onClick={() => setModalStep(modalStep + 1)}
                    >
                      Next
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Step 3: Missing Person Details (ItemC) */}
            {modalStep === 3 && (
              <>
                <table className="incident-report-management-modal-table">
                  <tbody>
                    <tr>
                      <td><strong>Full Name</strong></td>
                      <td>{`${selectedReport.itemC?.firstName || ""} ${selectedReport.itemC?.middleName || ""} ${selectedReport.itemC?.familyName || ""}`.trim()}</td>
                      <td><strong>Qualifier</strong></td>
                      <td>{selectedReport.itemC?.qualifier || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Nickname</strong></td>
                      <td>{selectedReport.itemC?.nickname || "N/A"}</td>
                      <td><strong>Age</strong></td>
                      <td>{selectedReport.itemC?.age || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Date of Birth</strong></td>
                      <td>{selectedReport.itemC?.dateOfBirth || "N/A"}</td>
                      <td><strong>Place of Birth</strong></td>
                      <td>{selectedReport.itemC?.placeOfBirth || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Home Phone</strong></td>
                      <td>{selectedReport.itemC?.homePhone || "N/A"}</td>
                      <td><strong>Mobile Phone</strong></td>
                      <td>{selectedReport.itemC?.mobilePhone || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Citizenship</strong></td>
                      <td>{selectedReport.itemC?.citizenship || "N/A"}</td>
                      <td><strong>Sex/Gender</strong></td>
                      <td>{selectedReport.itemC?.sexGender || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Civil Status</strong></td>
                      <td>{selectedReport.itemC?.civilStatus || "N/A"}</td>
                      <td><strong>Current Address</strong></td>
                      <td>{selectedReport.itemC?.currentAddress || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Barangay</strong></td>
                      <td>{selectedReport.itemC?.barangay || selectedReport.itemC?.selectedBarangayC || "N/A"}</td>
                      <td><strong>Village/Sitio</strong></td>
                      <td>{selectedReport.itemC?.villageSitio || selectedReport.itemC?.selectedVillageC || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Town/City</strong></td>
                      <td>{selectedReport.itemC?.town || selectedReport.itemC?.selectedTownC || "N/A"}</td>
                      <td><strong>Province</strong></td>
                      <td>{selectedReport.itemC?.province || selectedReport.itemC?.selectedProvinceC || "N/A"}</td>
                    </tr>
                    <tr>
                      <td><strong>Other Address</strong></td>
                      <td>{selectedReport.itemC?.otherAddress || "N/A"}</td>
                      <td><strong>Other Barangay</strong></td>
                      <td>{selectedReport.itemC?.otherBarangay ? selectedReport.itemC.otherBarangay : "-"}</td>
                    </tr>
                    <tr>
                      <td><strong>Other Town/City</strong></td>
                      <td>{selectedReport.itemC?.otherTownCity ? selectedReport.itemC.otherTownCity : "-"}</td>
                      <td><strong>Other Village/Sitio</strong></td>
                      <td>{selectedReport.itemC?.otherVillage ? selectedReport.itemC.otherVillage : "-"}</td>
                    </tr>
                    <tr>
                      <td><strong>WORK ADDRESS</strong></td>
                      <td>{selectedReport.itemC?.workAddressC || "N/A"}</td> {/* Fix field access */}
                      <td><strong>Highest Educational Attainment</strong></td>
                      <td>{selectedReport.itemC?.education || "N/A"}</td>
                    </tr>
                  </tbody>
                </table>
                {/* Action buttons OUTSIDE the table */}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 0 }}>
                  <button
                    className="incident-report-management-modal-close"
                    onClick={handleCloseModal}
                    style={{ minWidth: 80, marginTop: 0, marginLeft: 0 }}
                  >
                    Close
                  </button>
                  {modalStep > 1 && (
                    <button
                      className="irm-pagination-btn"
                      style={{ marginRight: 0 }}
                      onClick={() => setModalStep(modalStep - 1)}
                    >
                      Back
                    </button>
                  )}
                  {/* No Next button on last step */}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default IncidentReportManagement;