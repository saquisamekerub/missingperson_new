import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, onSnapshot, doc, updateDoc, Timestamp, query, where, getDocs, setDoc, getDoc, deleteDoc, arrayUnion } from "firebase/firestore";
import Sidebar from "../Sidebar/sidebar";
import "./Cases.css";
import Swal from "sweetalert2"; // Add this import for SweetAlert2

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

const Cases = () => {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedCase, setSelectedCase] = useState(null);
  const [cases, setCases] = useState([]);
  const [viewReports, setViewReports] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [reporterCache, setReporterCache] = useState({}); // Cache for reporter details
  const [pdfCase, setPdfCase] = useState(null); // Add this state

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Helper to detect mobile (screen width <= 768px)
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "missingPersons"), async (snapshot) => {
      const casesData = [];
      const resolvedCases = [];

      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        const caseData = {
          id: doc.id,
          ...data,
          contact_no: data.contact_no || "No contact provided",
          datetime_reported: data.datetime_reported
            ? (data.datetime_reported instanceof Timestamp
              ? new Date(data.datetime_reported.seconds * 1000).toLocaleString("en-US", { timeZone: "Asia/Manila" })
              : new Date(data.datetime_reported).toLocaleString("en-US", { timeZone: "Asia/Manila" }))
            : "No date available",
          _datetime_raw: data.datetime_reported instanceof Timestamp
            ? data.datetime_reported.seconds * 1000
            : (data.datetime_reported ? new Date(data.datetime_reported).getTime() : 0),
        };

        // Only archive if status is exactly "Resolved"
        if (caseData.status === "Resolved") {
          resolvedCases.push({ id: doc.id, ...data });
        } else {
          casesData.push(caseData);
        }
      });

      // Transfer resolved cases to archivedCases collection
      for (const resolvedCase of resolvedCases) {
        try {
          const archivedRef = doc(db, "archivedCases", resolvedCase.id);
          await setDoc(archivedRef, resolvedCase);

          const caseRef = doc(db, "missingPersons", resolvedCase.id);
          await deleteDoc(caseRef); // Delete the record from missingPersons
          console.log(`Case ${resolvedCase.id} successfully deleted from missingPersons.`);
        } catch (error) {
          console.error(`Error archiving case ${resolvedCase.id}:`, error);
        }
      }

      casesData.sort((a, b) => b._datetime_raw - a._datetime_raw);

      setCases(casesData);
    });

    return () => unsubscribe();
  }, []);

  // Listen for changes in CaseEvidence collection
  useEffect(() => {
    const unsubscribeEvidence = onSnapshot(collection(db, "CaseEvidence"), (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === "added" || change.type === "modified") {
          const evidenceData = change.doc.data();
          // Ensure the status is explicitly "Evidence Submitted" and evidence is valid
          if (
            evidenceData.status === "Evidence Submitted" &&
            evidenceData.alarm_id &&
            evidenceData.EvidenceimageUrl && // Ensure evidence has an image
            evidenceData.Statement && // Ensure evidence has a statement
            evidenceData.eSignature // Ensure evidence has a signature
          ) {
            try {
              // Map IRF- to ALARM- for the missingPersons collection
              const mappedAlarmId = evidenceData.alarm_id.replace("IRF-", "ALARM-");

              // Use the mappedAlarmId to find the corresponding document in missingPersons
              const caseRef = doc(db, "missingPersons", mappedAlarmId);
              const caseSnapshot = await getDoc(caseRef);

              if (caseSnapshot.exists()) {
                // Update the status in the missingPersons collection
                await updateDoc(caseRef, { status: "Evidence Submitted" });
                console.log(`Status updated to "Evidence Submitted" for case: ${mappedAlarmId}`);
              } else {
                console.error(`Case not found for alarm_id: ${mappedAlarmId}`);
              }
            } catch (error) {
              console.error("Error updating case status:", error);
            }
          }
        }
      });
    });

    return () => unsubscribeEvidence();
  }, []);

  const handleMarkResolved = async (caseId) => {
    const confirmResult = await Swal.fire({
      icon: "question",
      title: "Confirm Action",
      text: "Are you sure you want to mark this case as Resolved?",
      showCancelButton: true,
      confirmButtonText: "Yes",
      cancelButtonText: "No",
      confirmButtonColor: "#00264d",
      cancelButtonColor: "#d33", // Red color for "No"
    });

    if (confirmResult.isConfirmed) {
      try {
        const caseRef = doc(db, "missingPersons", caseId);
        const caseSnapshot = await getDoc(caseRef);

        if (caseSnapshot.exists()) {
          const caseData = caseSnapshot.data();

          // Prepare statusHistory entry
          const statusHistoryEntry = {
            status: "Resolved",
            changedAt: formatStatusHistoryDate(new Date()),
            changedBy: "admin"
          };

          // Move the case to the "archivedCases" collection
          await setDoc(doc(db, "archivedCases", caseId), {
            ...caseData,
            status: "Resolved",
            statusHistory: arrayUnion(statusHistoryEntry)
          });

          // Update the case status and statusHistory in the "missingPersons" collection
          await updateDoc(caseRef, {
            status: "Resolved",
            statusHistory: arrayUnion(statusHistoryEntry)
          });

          // --- Update the corresponding incident status to "Resolved" ---
          const incidentId = caseId.replace("ALARM-", "IRF-");
          const incidentRef = doc(db, "incidents", incidentId);
          const incidentSnapshot = await getDoc(incidentRef);
          if (incidentSnapshot.exists()) {
            await updateDoc(incidentRef, { status: "Resolved" });
          }
          // -------------------------------------------------------------

          // Update local state for immediate UI update (statusHistory)
          setCases((prevCases) =>
            prevCases.map((c) =>
              c.id === caseId
                ? {
                    ...c,
                    status: "Resolved",
                    statusHistory: [
                      ...(c.statusHistory || []),
                      {
                        status: "Resolved",
                        changedAt: formatStatusHistoryDate(new Date()),
                        changedBy: "admin"
                      }
                    ]
                  }
                : c
            )
          );

          // No need to manually remove from local state; onSnapshot will update the UI

          Swal.fire({
            icon: "success",
            title: "Case Archived",
            text: "The case has been moved to Archived Cases.",
            timer: 2000,
            showConfirmButton: false,
            confirmButtonColor: "#00264d",
          });
          setSelectedCase(null);
          setViewReports(null);
          setSelectedReport(null);
        }
      } catch (error) {
        console.error("Error archiving case:", error);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "Failed to archive the case. Please try again.",
          timer: 2000,
          showConfirmButton: false,
          confirmButtonColor: "#00264d",
        });
        setSelectedCase(null);
        setViewReports(null);
        setSelectedReport(null);
      }
    }
  };

  const handleMarkUnresolved = async (caseId) => {
    const confirmResult = await Swal.fire({
      icon: "question",
      title: "Confirm Action",
      text: "Are you sure you want to mark this case as Unresolved?",
      showCancelButton: true,
      confirmButtonText: "Yes",
      cancelButtonText: "No",
      confirmButtonColor: "#00264d",
      cancelButtonColor: "#d33", // Red color for "No"
    });

    if (confirmResult.isConfirmed) {
      try {
        const caseRef = doc(db, "missingPersons", caseId);

        // Prepare statusHistory entry
        const statusHistoryEntry = {
          status: "Unresolved Case",
          changedAt: formatStatusHistoryDate(new Date()),
          changedBy: "admin"
        };

        // Update the case status and statusHistory in the "missingPersons" collection
        await updateDoc(caseRef, {
          status: "Unresolved Case",
          statusHistory: arrayUnion(statusHistoryEntry)
        });

        const incidentRef = doc(db, "incidents", caseId.replace("ALARM-", "IRF-"));
        const incidentSnapshot = await getDoc(incidentRef);
        if (incidentSnapshot.exists()) {
          await updateDoc(incidentRef, { status: "Unresolved Case" });
        }

        // Update local state for immediate UI update (statusHistory)
        setCases((prevCases) =>
          prevCases.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  status: "Unresolved Case",
                  statusHistory: [
                    ...(c.statusHistory || []),
                    {
                      status: "Unresolved Case",
                      changedAt: formatStatusHistoryDate(new Date()),
                      changedBy: "admin"
                    }
                  ]
                }
              : c
          )
        );

        // No need to update local state; onSnapshot will update the UI

        Swal.fire({
          icon: "success",
          title: "Status Updated",
          text: "Case status updated to Unresolved Case.",
          timer: 2000,
          showConfirmButton: false,
          confirmButtonColor: "#00264d",
        });
        setSelectedCase(null);
        setViewReports(null);
        setSelectedReport(null);
      } catch (error) {
        console.error("Error updating case status:", error);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "Failed to update the case status. Please try again.",
          timer: 2000,
          showConfirmButton: false,
          confirmButtonColor: "#00264d",
        });
        setSelectedCase(null);
        setViewReports(null);
        setSelectedReport(null);
      }
    }
  };

  const handleDelete = (caseId) => {
    setCases((prevCases) => prevCases.filter((c) => c.id !== caseId));
  };

  const filteredCases = (cases || []).filter((c) => {
    if (filter === "All") return c.status !== "Resolved"; // Show all except archived
    if (filter === "Unresolved") {
      return c.status === "Unresolved" || c.status === "Unresolved Case";
    }
    if (filter === "InProgress") {
      return c.status === "In Progress";
    }
    if (filter === "EvidenceSubmitted") {
      return c.status === "Evidence Submitted";
    }
    return true;
  }).filter(
    (c) => (c.name?.toLowerCase() || "").includes(search.toLowerCase())
  );

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCases = filteredCases.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredCases.length / itemsPerPage);

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleView = (caseData) => {
    setSelectedCase(caseData);
  };

  const handleViewReports = async (caseData) => {
    try {
      const currentDate = new Date();
      const formattedDate = currentDate.toISOString().slice(0, 10).replace(/-/g, ""); // YYYYMMDD
      const tableName = "reports";
      const sequenceDocId = `${tableName}_${formattedDate}`;

      // Fetch the last sequence number from the database
      const sequenceDocRef = doc(db, "sequences", sequenceDocId);
      const sequenceDoc = await getDoc(sequenceDocRef);

      let sequenceNumber = 1;
      if (sequenceDoc.exists()) {
        sequenceNumber = sequenceDoc.data().lastSequence + 1;
      }
      await setDoc(sequenceDocRef, { lastSequence: sequenceNumber });

      const paddedSequence = sequenceNumber.toString().padStart(4, "0");
      const reportId = `RPT-${formattedDate}-${paddedSequence}`;

      // Fetch reports for the case
      const reportsQuery = query(
        collection(db, "reports"),
        where("name", "==", caseData.name)
      );
      const querySnapshot = await getDocs(reportsQuery);
      const reportsData = querySnapshot.docs.map((doc) => {
        const data = doc.data();
        // Convert GeoPoint to { lat, lng } if present
        let coordinates = undefined;
        if (data.coordinates && typeof data.coordinates.latitude === "number" && typeof data.coordinates.longitude === "number") {
          coordinates = {
            lat: data.coordinates.latitude,
            lng: data.coordinates.longitude,
          };
        } else if (data.coordinates && typeof data.coordinates.lat === "number" && typeof data.coordinates.lng === "number") {
          coordinates = {
            lat: data.coordinates.lat,
            lng: data.coordinates.lng,
          };
        }
        return {
          id: doc.id,
          ...data,
          status: data.status,
          createdAt: data.createdAt
            ? new Date(data.createdAt.seconds * 1000).toLocaleString()
            : "Unknown",
          reporterName: undefined,
          coordinates, // <-- always normalized to {lat, lng} or undefined
        };
      });

      // --- FIX: Fetch all missing reporter details before opening modal ---
      // Prefetch reporter details for all reports with uid
      const uidsToFetch = [
        ...new Set(
          reportsData
            .map((r) => r.uid)
            .filter((uid) => uid && !reporterCache[uid])
        ),
      ];
      let newCache = { ...reporterCache };
      if (uidsToFetch.length > 0) {
        // Fetch user docs by doc ID and by userId field if not found
        const userDocs = await Promise.all(
          uidsToFetch.map(async (uid) => {
            let userDoc = await getDoc(doc(db, "users", uid));
            if (userDoc.exists()) {
              return { uid, data: userDoc.data() };
            } else {
              // Try to find by userId field
              const usersQuery = query(collection(db, "users"), where("userId", "==", uid));
              const usersSnapshot = await getDocs(usersQuery);
              if (!usersSnapshot.empty) {
                return { uid, data: usersSnapshot.docs[0].data() };
              }
            }
            return { uid, data: null };
          })
        );
        userDocs.forEach((result) => {
          if (result.data) {
            newCache[result.uid] = result.data;
          }
        });
        setReporterCache(newCache);
      }

      // Attach reporterName to each report (now that cache is up-to-date)
      const reportsWithNames = reportsData.map((report) => {
        let reporterName = "";
        if (report.uid && newCache[report.uid]) {
          const user = newCache[report.uid];
          reporterName = `${user.firstName || ""} ${user.middleName || ""} ${user.lastName || ""}`.replace(/\s+/g, " ").trim();
        }
        return {
          ...report,
          reporterName: reporterName || undefined,
        };
      });

      setViewReports({ ...caseData, reports: reportsWithNames, reportId });
    } catch (error) {
      console.error("Error fetching reports:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to fetch reports. Please try again.",
        timer: 2000,
        showConfirmButton: false,
      });
      setSelectedCase(null);
      setViewReports(null);
      setSelectedReport(null);
    }
  };

  const fetchReporterDetails = async (reporterUid) => {
    if (!reporterUid) {
      console.error("Invalid reporter UID:", reporterUid);
      return null;
    }

    if (reporterCache[reporterUid]) {
      return reporterCache[reporterUid];
    }

    try {
      // Try to get user by document ID (most common for Firebase Auth)
      let userDoc = await getDoc(doc(db, "users", reporterUid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const fullName = `${userData.firstName || ''} ${userData.middleName || ''} ${userData.lastName || ''}`.trim(); // Construct full name
        const userWithFullName = { ...userData, fullName }; // Add fullName to user data
        setReporterCache((prevCache) => ({ ...prevCache, [reporterUid]: userWithFullName }));
        return userWithFullName;
      }
      // Fallback: try to get user by userId field
      const usersQuery = query(collection(db, "users"), where("userId", "==", reporterUid));
      const usersSnapshot = await getDocs(usersQuery);
      if (!usersSnapshot.empty) {
        const userData = usersSnapshot.docs[0].data();
        const fullName = `${userData.firstName || ''} ${userData.middleName || ''} ${userData.lastName || ''}`.trim(); // Construct full name
        const userWithFullName = { ...userData, fullName }; // Add fullName to user data
        setReporterCache((prevCache) => ({ ...prevCache, [reporterUid]: userWithFullName }));
        return userWithFullName;
      } else {
        console.warn("No user found for reporter UID:", reporterUid);
      }
    } catch (error) {
      console.error("Error fetching reporter details:", error);
    }
    return null;
  };

  const handleSelectReport = async (report) => {
    let reporterName = report.reporterName;
    // Always fetch reporter details if uid exists and not in cache
    if (report.uid && !reporterCache[report.uid]) {
      const reporterData = await fetchReporterDetails(report.uid);
      if (reporterData) {
        setReporterCache((prevCache) => ({ ...prevCache, [report.uid]: reporterData }));
        reporterName = `${reporterData.firstName || ""} ${reporterData.middleName || ""} ${reporterData.lastName || ""}`.replace(/\s+/g, " ").trim();
      }
    } else if (report.uid && reporterCache[report.uid]) {
      const reporterData = reporterCache[report.uid];
      reporterName = `${reporterData.firstName || ""} ${reporterData.middleName || ""} ${reporterData.lastName || ""}`.replace(/\s+/g, " ").trim();
    }
    setSelectedReport({ ...report, reporterName }); // Attach reporterName to selectedReport
  };

  const handleCloseModal = () => {
    setSelectedCase(null);
    setViewReports(null);
    setSelectedReport(null);
  };

  // Dynamically update reporter names in reports when reporterCache changes
  useEffect(() => {
    if (viewReports && viewReports.reports) {
      // Map over reports and add reporterName if available
      const updatedReports = viewReports.reports.map((report) => {
        if (report.uid && reporterCache[report.uid]) {
          return {
            ...report,
            reporterName: `${reporterCache[report.uid].firstName || ""} ${reporterCache[report.uid].middleName || ""} ${reporterCache[report.uid].lastName || ""}`.replace(/\s+/g, " ").trim()
          };
        }
        // If reporterName is already set, keep it (shouldn't be "Unknown Reporter" anymore)
        return report;
      });
      setViewReports((prev) => ({
        ...prev,
        reports: updatedReports,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reporterCache]);

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} />
        <div className="admin-page">
          <div className="cases-page">
            <h1 className="cases-h1">MISSING PERSON ALARM SHEET MANAGEMENT</h1>
            <div className="cases-filter-search">
              <select className="cases-select" onChange={(e) => setFilter(e.target.value)}>
                <option value="All">All Cases</option>
                <option value="InProgress">In Progress Cases</option>
                <option value="Unresolved">Unresolved Cases</option>
                <option value="EvidenceSubmitted">Evidence Submitted Cases</option> {/* Add this line */}
              </select>
              <input
                type="text"
                className="cases-search search-by-name"
                placeholder="Search by name..."
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="cases-table-container">
              {/* --- Remove shared card header for mobile --- */}
              {/* {isMobile && (
                <div className="cases-card-header">
                  <div className="cases-card-header-item">ALARM ID</div>
                  <div className="cases-card-header-item">MISSING PERSON</div>
                  <div className="cases-card-header-item">STATUS</div>
                  <div className="cases-card-header-item">DATE & TIME</div>
                  <div className="cases-card-header-item">ACTIONS</div>
                  <div className="cases-card-header-item">PDF</div>
                </div>
              )} */}

              {/* --- Card List for mobile --- */}
              {isMobile ? (
                <div className="cases-card-list">
                  {currentCases.length > 0 ? (
                    currentCases.map((c) => (
                      <div className="cases-card" key={c.id}>
                        {/* Card header inside each card */}
                        <div className="cases-card-header">
                          <div className="cases-card-header-item">ALARM ID</div>
                          <div className="cases-card-header-item">MISSING PERSON</div>
                          <div className="cases-card-header-item">STATUS</div>
                          <div className="cases-card-header-item">DATE & TIME</div>
                          <div className="cases-card-header-item">ACTIONS</div>
                          <div className="cases-card-header-item">PDF</div>
                        </div>
                        <div className="cases-card-row">
                          <span className="cases-card-label">ALARM ID:</span>
                          <span className="cases-card-value">{c.id}</span>
                        </div>
                        <div className="cases-card-row">
                          <span className="cases-card-label">Missing Person:</span>
                          <span className="cases-card-value">{c.name || "Unknown"}</span>
                        </div>
                        <div className="cases-card-row">
                          <span className="cases-card-label">Status:</span>
                          <span className={`cases-card-value ${
                            c.status === "Resolved Case"
                              ? "cases-resolved"
                              : c.status === "Evidence Submitted"
                              ? "cases-evidence-submitted"
                              : "cases-unresolved"
                          }`}>{c.status}</span>
                        </div>
                        <div className="cases-card-row">
                          <span className="cases-card-label">Date & Time:</span>
                          <span className="cases-card-value">{c.datetime_reported}</span>
                        </div>
                        <div className="cases-card-actions">
                          <button className="cases-btn cases-view" onClick={() => handleView(c)}>View</button>
                          <button
                            className="cases-btn cases-reports"
                            onClick={(e) => {
                              e.preventDefault();
                              handleViewReports(c);
                            }}
                          >
                            View Reports
                          </button>
                          <button
                            className="cases-btn cases-status"
                            onClick={() => handleMarkResolved(c.id)}
                          >
                            Mark Resolved
                          </button>
                          <button
                            className="cases-btn cases-status mark-unresolved"
                            onClick={() => handleMarkUnresolved(c.id)}
                          >
                            Mark Unresolved
                          </button>
                        </div>
                        <div className="cases-card-row">
                          <span className="cases-card-label">PDF:</span>
                          <span className="cases-card-value">
                            {c.pdfUrl ? (
                              <a
                                href={c.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="cases-pdf cases-view"
                              >
                                View PDF
                              </a>
                            ) : (
                              <button
                                className="cases-btn cases-view"
                                onClick={() => setPdfCase(c)}
                              >
                                View PDF
                              </button>
                            )}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="cases-no-data">No cases found</div>
                  )}
                </div>
              ) : (
                // ...existing table view...
                <table className="cases-table">
                  <thead>
                    <tr>
                      <th>ALARM ID</th>
                      <th>MISSING PERSON</th>
                      <th>STATUS</th>
                      <th>DATE & TIME REPORTED</th>
                      <th>ACTIONS</th>
                      <th>PDF COPY</th> {/* Add PDF column */}
                    


                    </tr>
                  </thead>
                  <tbody>
                    {currentCases.length > 0 ? (
                      currentCases.map((c) => (
                        <tr key={c.id}>
                          <td>{c.id}</td>
                          <td>{c.name || "Unknown"}</td>
                          <td className={
                            c.status === "Resolved Case"
                              ? "cases-resolved"
                              : c.status === "Evidence Submitted"
                              ? "cases-evidence-submitted"
                              : "cases-unresolved"
                          }>
                            {c.status}
                          </td>
                          <td>{c.datetime_reported}</td>
                          <td>
                            <div className="cases-actions-grid">
                              <button className="cases-btn cases-view" onClick={() => handleView(c)}>View</button>
                              <button
                                className="cases-btn cases-reports"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleViewReports(c);
                                }}
                              >
                                View Reports
                              </button>
                              <button
                                className="cases-btn cases-status"
                                onClick={() => handleMarkResolved(c.id)}
                              >
                                Mark Resolved
                              </button>
                              <button
                                className="cases-btn cases-status mark-unresolved"
                                onClick={() => handleMarkUnresolved(c.id)}
                              >
                                Mark Unresolved
                              </button>
                            </div>
                          </td>
                          <td>
                            {/* If you have a pdfUrl property, show the link, else show the button to open modal */}
                            {c.pdfUrl ? (
                              <a
                                href={c.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="cases-pdf cases-view"
                              >
                                View PDF
                              </a>
                            ) : (
                              <button
                                className="cases-btn cases-view"
                                onClick={() => setPdfCase(c)}
                              >
                                View PDF
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    ): (
                      <tr>
                        <td colSpan="6" className="cases-no-data">No cases found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
              {/* Pagination controls - use new class name for Cases */}
              <div className="cases-pagination">
                <button
                  onClick={handlePrevPage}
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
            </div>
          </div>
        </div>
      </div>

      {selectedCase && (
        <div className="cases-modal-overlay">
          <div className="cases-modal-content">
            <h2 className="case-details-title" style={{ textAlign: "center", fontSize: "2.2rem", fontWeight: 700, marginBottom: "1.5rem" }}>
              Case Details
            </h2>
            <table className="report-details-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", width: "30%", border: "1px solid #ccc", padding: "12px" }}>ALARM ID</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.id}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Missing Person</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.name || "Unknown"}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Status</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.status}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Date Reported</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.datetime_reported}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Description</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.descriptions || "No description available"}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Additional Info</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.additional_info || "No additional info"}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Complainant</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.complainant || "No complainant provided"}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Relationship</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.relationship || "No relationship provided"}</td>
                </tr>
                <tr>
                  <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Contact</td>
                  <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedCase.contact_no}</td>
                </tr>
                {selectedCase.imageUrl && (
                  <tr>
                    <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px", verticalAlign: "top" }}>Image</td>
                    <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>
                      <img src={selectedCase.imageUrl} alt="Missing Person" className="case-image" style={{ maxWidth: "180px", borderRadius: "10px" }} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button className="cases-modal-close" onClick={handleCloseModal} style={{ marginTop: "1.5rem" }}>Close</button>
          </div>
        </div>
      )}

      {viewReports && (
        <div className="cases-modal-overlay">
          <div className="cases-modal-content">
            <div className="modal-person-name">{viewReports.name || "Unknown"}</div>
            <div className="modal-alarm-info">
              <span className="alarm-id">ALARM ID: {viewReports.id}</span>
              <br />
              <span className="datetime-reported">DATE & TIME REPORTED: {viewReports.datetime_reported}</span>
            </div>
            <div
              className={
                "modal-status " +
                (viewReports.status === "In Progress"
                  ? "in-progress"
                  : viewReports.status === "Resolved"
                  ? "resolved"
                  : "unresolved")
              }
            >
              {viewReports.status}
            </div>
            <div className="divider-line"></div>
            <div className="reported-sighting-label">Reported Sighting</div>
            <div>
              {viewReports.reports && viewReports.reports.length > 0 ? (
                viewReports.reports.map((report, idx) => (
                  <div key={idx} className="report-sighting-card">
                    <div className="report-sighting-info">
                      <div>
                        <span className="reporter-label">Reporter:</span>
                        <span className="reporter-name">
                          {report.reporterName
                            ? report.reporterName
                            : (report.uid && reporterCache[report.uid])
                              ? `${reporterCache[report.uid].firstName || ""} ${reporterCache[report.uid].middleName || ""} ${reporterCache[report.uid].lastName || ""}`.replace(/\s+/g, " ").trim()
                              : "Unknown Reporter"}
                        </span>
                      </div>
                      <div>
                        <span className="report-date-label">Reported:</span>
                        <span className="report-date-value">
                          {report.createdAt
                            ? new Date(report.createdAt).toLocaleString("en-US", { timeZone: "Asia/Manila" })
                            : "Unknown"}
                        </span>
                      </div>
                    </div>
                    <button
                      className="view-details-btn"
                      onClick={() => handleSelectReport(report)}
                    >
                      view details
                    </button>
                  </div>
                ))
              ) : (
                <p>No reports found for this case.</p>
              )}
            </div>
            {/* Remove old pagination-controls from viewReports modal and use cases-pagination if needed */}
            <button className="cases-modal-close" onClick={handleCloseModal}>Close</button>
          </div>
        </div>
      )}

      {selectedReport && (
        <div className="viewreport-modal">
          <div className="viewreport-modal-content">
            <h3>Report Details</h3>
            <table className="report-details-table">
              <tbody>
                <tr>
                  <td>Reporter</td>
                  <td>
                    {selectedReport.reporterName}
                  </td>
                </tr>
                <tr>
                  <td>Status</td>
                  <td>
                    {
                      selectedReport.status ||
                      selectedReport.caseStatus ||
                      viewReports?.status ||
                      "N/A"
                    }
                  </td>
                </tr>
                <tr>
                  <td>Report ID</td>
                  <td>{selectedReport.reportId || "N/A"}</td>
                </tr>
                <tr>
                  <td>Name</td>
                  <td>{selectedReport.name || "N/A"}</td>
                </tr>
                <tr>
                  <td>Gender</td>
                  <td>{selectedReport.gender || "N/A"}</td>
                </tr>
                <tr>
                  <td>Age Range</td>
                  <td>{selectedReport.age || "N/A"}</td>
                </tr>
                <tr>
                  <td>Clothing Description</td>
                  <td>{selectedReport.clothing || "N/A"}</td>
                </tr>
                <tr>
                  <td>Hair Color</td>
                  <td>{selectedReport.hairColor || "N/A"}</td>
                </tr>
                <tr>
                  <td>Height Range</td>
                  <td>{selectedReport.height || "N/A"}</td>
                </tr>
                <tr>
                  <td>Distinguishing Features</td>
                  <td>{selectedReport.features || "N/A"}</td>
                </tr>
                <tr>
                  <td>Date & Time Last Seen</td>
                  <td>
                    {selectedReport.dateTimeLastSeen
                      ? new Date(selectedReport.dateTimeLastSeen.seconds * 1000).toLocaleString()
                      : "Unknown"}
                  </td>
                </tr>
                <tr>
                  <td>Coordinates</td>
                  <td>
                    Lat: {selectedReport.coordinates?.lat || "N/A"}, Lng: {selectedReport.coordinates?.lng || "N/A"}
                  </td>
                </tr>
                <tr>
                  <td>Additional Description</td>
                  <td>{selectedReport.description || "N/A"}</td>
                </tr>
                <tr>
                  <td>Created At</td>
                  <td>
                    {selectedReport.timestamp
                      ? new Date(selectedReport.timestamp.seconds * 1000).toLocaleString()
                      : "N/A"}
                  </td>
                </tr>
                {selectedReport.imageUrl && (
                  <tr>
                    <td>Image</td>
                    <td>
                      <img src={selectedReport.imageUrl} alt="Report" className="report-image" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button className="cases-modal-close" onClick={handleCloseModal}>Close</button>
          </div>
        </div>
      )}

      {/* PDF Modal */}
      {pdfCase && (
        <div className="cases-modal-overlay">
          <div className="cases-modal-content">
            <h2>Case Details (PDF View)</h2>
            <table className="report-details-table">
              <tbody>
                <tr>
                  <td>ALARM ID</td>
                  <td>{pdfCase.id}</td>
                </tr>
                <tr>
                  <td>Missing Person</td>
                  <td>{pdfCase.name || "Unknown"}</td>
                </tr>
                <tr>
                  <td>Status</td>
                  <td>{pdfCase.status}</td>
                </tr>
                <tr>
                  <td>Date Reported</td>
                  <td>{pdfCase.datetime_reported}</td>
                </tr>
                <tr>
                  <td>Description</td>
                  <td>{pdfCase.descriptions || "No description available"}</td>
                </tr>
                <tr>
                  <td>Additional Info</td>
                  <td>{pdfCase.additional_info || "No additional info"}</td>
                </tr>
                <tr>
                  <td>Complainant</td>
                  <td>{pdfCase.complainant || "No complainant provided"}</td>
                </tr>
                <tr>
                  <td>Relationship</td>
                  <td>{pdfCase.relationship || "No relationship provided"}</td>
                </tr>
                <tr>
                  <td>Contact</td>
                  <td>{pdfCase.contact_no}</td>
                </tr>
                {pdfCase.imageUrl && (
                  <tr>
                    <td>Image</td>
                    <td>
                      <img src={pdfCase.imageUrl} alt="Missing Person" className="case-image" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button className="cases-modal-close" onClick={() => setPdfCase(null)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
};


export default Cases;
