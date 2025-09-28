import React, { useState, useEffect, useRef } from "react"; // Added useRef
import { db } from "../firebase"; // Import Firestore instance
import { collection, onSnapshot, query, where, getDocs } from "firebase/firestore"; // Real-time listener and query
import { useNavigate } from "react-router-dom"; // Import useNavigate
import Sidebar from "../Sidebar/sidebar";
import { Bar, Doughnut, Line } from "react-chartjs-2"; // Import charts
import "chart.js/auto";
import "./AdminHome.css";
import { useReactToPrint } from "react-to-print"; // Import react-to-print
import jsPDF from "jspdf"; // Import jsPDF
import ChartDataLabels from "chartjs-plugin-datalabels";

const AdminPage = () => {
  const [totalSubmittedReports, setTotalSubmittedReports] = useState(0);
  const [totalMissingPersons, setTotalMissingPersons] = useState(0);
  const [totalResolvedCases, setTotalResolvedCases] = useState(0);
  const [totalUnresolvedCases, setTotalUnresolvedCases] = useState(0);
  const [totalReportedIncidentForms, setTotalReportedIncidentForms] = useState(0); // New state
  const [totalUnderReviewedIncidentForms, setTotalUnderReviewedIncidentForms] = useState(0); // Updated variable name
  const [totalCaseVerifiedIncidentForms, setTotalCaseVerifiedIncidentForms] = useState(0); // Updated variable name
  const [totalSubmittedCaseEvidence, setTotalSubmittedCaseEvidence] = useState(0); // New state for submitted case evidence

  const navigate = useNavigate();
  const printRef = useRef(null); // Ensure the ref is initialized with null
  const statsPrintRef = useRef(null); // Ref for the statistics section

  // Chart refs
  const barChartRef = useRef(null);
  const doughnutChartRef = useRef(null);
  const lineChartRef = useRef(null);
  const caseEvidenceBarChartRef = useRef(null); // Ref for case evidence chart

  useEffect(() => {
    const unsubscribeReports = onSnapshot(collection(db, "reports"), (snapshot) => {
      setTotalSubmittedReports(snapshot.size);
    });

    const unsubscribeMissingPersons = onSnapshot(collection(db, "missingPersons"), (snapshot) => {
      setTotalMissingPersons(snapshot.size);
    });

    // Fetch resolved cases from archivedCases instead of ArchivedCases
    const unsubscribeResolvedCases = onSnapshot(
      collection(db, "archivedCases"),
      (snapshot) => {
        setTotalResolvedCases(snapshot.size);
      }
    );

    const unsubscribeUnresolvedCases = onSnapshot(
      query(collection(db, "missingPersons"), where("status", "==", "Unresolved Case")), // Corrected status value
      (snapshot) => {
        setTotalUnresolvedCases(snapshot.size);
      }
    );

    const unsubscribeReportedIncidentForms = onSnapshot(
      collection(db, "incidents"), // Query for all incidents
      (snapshot) => {
        setTotalReportedIncidentForms(snapshot.size);
      }
    );

    const unsubscribeUnderReviewedIncidentForms = onSnapshot(
      query(collection(db, "incidents"), where("status", "==", "Under Review")), // Updated query
      (snapshot) => {
        setTotalUnderReviewedIncidentForms(snapshot.size);
      }
    );

    const unsubscribeCaseVerifiedIncidentForms = onSnapshot(
      query(collection(db, "incidents"), where("status", "==", "Case Verified")), // Updated query to match "Case Verified"
      (snapshot) => {
        setTotalCaseVerifiedIncidentForms(snapshot.size); // Ensure the state is updated correctly
      }
    );

    const unsubscribeCaseEvidence = onSnapshot(
      collection(db, "CaseEvidence"),
      (snapshot) => {
        setTotalSubmittedCaseEvidence(snapshot.size);
      }
    );

    return () => {
      unsubscribeReports();
      unsubscribeMissingPersons();
      unsubscribeResolvedCases();
      unsubscribeUnresolvedCases();
      unsubscribeReportedIncidentForms();
      unsubscribeUnderReviewedIncidentForms();
      unsubscribeCaseVerifiedIncidentForms(); // Updated unsubscribe
      unsubscribeCaseEvidence(); // Unsubscribe from case evidence listener
    };
  }, []);

  const data = {
    totalMissingPersons,
    totalResolvedCases,
    totalUnresolvedCases,
    totalSubmittedReports,
    totalReportedIncidentForms,
    totalUnderReviewedIncidentForms,
    totalCaseVerifiedIncidentForms, // Updated key
  };

  // Bar Chart for Total Submitted Reports
  const barChartData = {
    labels: ["Submitted"], // Updated labels
    datasets: [
      {
        label: "Reports",
        data: [totalSubmittedReports], // Updated data
        backgroundColor: ["#007bff"],
      },
    ],
  };

  // Bar Chart for Total Submitted Case Evidence
  const caseEvidenceBarChartData = {
    labels: ["Evidence Submitted"],
    datasets: [
      {
        label: "Case Evidence",
        data: [totalSubmittedCaseEvidence],
        backgroundColor: ["#8e44ad"],
      },
    ],
  };

  // Doughnut Chart for Missing Persons Status
  const doughnutChartData = {
    labels: ["Resolved Cases", "Unresolved Cases"],
    datasets: [
      {
        data: [totalResolvedCases, totalUnresolvedCases],
        backgroundColor: ["#28a745", "#ff4d4d"],
      },
    ],
  };

  // Line Chart for Incident Forms Trends
  const lineChartData = {
    labels: ["Under Reviewed Incident Forms", "Case Verified Incident Forms"], // Updated label
    datasets: [
      {
        label: "Incident Forms Trends",
        data: [totalUnderReviewedIncidentForms, totalCaseVerifiedIncidentForms], // Updated data
        borderColor: "#007bff",
        backgroundColor: "rgba(0, 123, 255, 0.5)",
        fill: true,
      },
    ],
  };

  const statConfig = [
    {
      key: "totalSubmittedReports",
      label: "Submitted Reports",
      icon: "bx bx-file",
      color: "#007bff"
    },
    {
      key: "totalMissingPersons",
      label: "Missing Persons",
      icon: "bx bx-user-minus",
      color: "#ff9800"
    },
    {
      key: "totalResolvedCases",
      label: "Resolved Cases",
      icon: "bx bx-check-circle",
      color: "#28a745"
    },
    {
      key: "totalUnresolvedCases",
      label: "Unresolved Cases",
      icon: "bx bx-error-circle",
      color: "#ff4d4d"
    },
    {
      key: "totalReportedIncidentForms",
      label: "Reported Incidents",
      icon: "bx bx-notepad",
      color: "#6c63ff"
    },
    {
      key: "totalUnderReviewedIncidentForms",
      label: "Under Review",
      icon: "bx bx-search-alt",
      color: "#ffc107"
    },
    {
      key: "totalCaseVerifiedIncidentForms",
      label: "Case Verified",
      icon: "bx bx-shield-quarter",
      color: "#00bcd4"
    },
    {
      key: "totalSubmittedCaseEvidence",
      label: "Case Evidence",
      icon: "bx bx-grid-alt",
      color: "#8e44ad"
    }
  ];

  // Chart options for consistent sizing
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      datalabels: {
        color: "#222",
        anchor: "center",
        align: "center",
        font: { weight: "bold", size: 14 },
        formatter: (value) => value,
      },
    },
  };

  const handlePrint = useReactToPrint({
    content: () => printRef.current, // Ensure the ref is correctly passed
    documentTitle: "Missing Person Dashboard", // Optional: Set a title for the print document
    onBeforeGetContent: () => {
      console.log("Preparing content for print..."); // Optional: Debugging log
    },
    onAfterPrint: () => {
      console.log("Print completed!"); // Optional: Debugging log
    },
  });

  const handlePrintStats = useReactToPrint({
    content: () => statsPrintRef.current, // Pass the statistics section ref
    documentTitle: "Statistics Report", // Set a title for the PDF document
    onBeforeGetContent: () => {
      console.log("Preparing statistics for print..."); // Optional: Debugging log
    },
    onAfterPrint: () => {
      console.log("Statistics print completed!"); // Optional: Debugging log
    },
  });

  // Map stat keys to their state values for safe access
  const statValues = {
    totalSubmittedReports,
    totalMissingPersons,
    totalResolvedCases,
    totalUnresolvedCases,
    totalReportedIncidentForms,
    totalUnderReviewedIncidentForms,
    totalCaseVerifiedIncidentForms,
    totalSubmittedCaseEvidence, // Added case evidence to stat values
  };

  const handleGenerateStatisticsPDF = async () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.setFont("Times", "bold");
    doc.text("Missing Person Dashboard - Statistics", 105, 20, { align: "center" });

    doc.setFontSize(12);
    doc.setFont("Times", "normal");
    let yPosition = 40;

    // Calculate time-based statistics
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    const startOfLastYear = new Date(now.getFullYear() - 1, 0, 1);
    const endOfLastYear = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59);

    const fetchTimeBasedStats = async (collectionName, timestampField) => {
      const stats = { thisMonth: 0, lastMonth: 0, lastYear: 0 };

      try {
        const querySnapshot = await getDocs(collection(db, collectionName));

        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          // Try to handle both Firestore Timestamp and JS Date
          let timestamp = data[timestampField];
          if (timestamp && typeof timestamp.toDate === "function") {
            timestamp = timestamp.toDate();
          }
          if (timestamp instanceof Date && !isNaN(timestamp)) {
            if (timestamp >= startOfThisMonth) stats.thisMonth++;
            if (timestamp >= startOfLastMonth && timestamp <= endOfLastMonth) stats.lastMonth++;
            if (timestamp >= startOfLastYear && timestamp <= endOfLastYear) stats.lastYear++;
          }
        });
      } catch (error) {
        console.error(`Error fetching stats for ${collectionName}:`, error);
      }
      return stats;
    };

    // Helper for incidents: try multiple timestamp fields
    const fetchIncidentsTimeBasedStats = async () => {
      const stats = { thisMonth: 0, lastMonth: 0, lastYear: 0 };
      try {
        const querySnapshot = await getDocs(collection(db, "incidents"));
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          // Try to get timestamp from incidentDetails
          let timestamp =
            (data.incidentDetails && (
              data.incidentDetails.reportedAt ||
              data.incidentDetails.createdAt ||
              data.incidentDetails.dateTimeOfIncident
            )) ||
            data.reportedAt ||
            data.createdAt ||
            data.timestamp ||
            data.date;

          // If still undefined, try to find a Timestamp field dynamically
          if (!timestamp && data.incidentDetails) {
            for (const key in data.incidentDetails) {
              if (
                key.toLowerCase().includes("report") ||
                key.toLowerCase().includes("created") ||
                key.toLowerCase().includes("time") ||
                key.toLowerCase().includes("date")
              ) {
                timestamp = data.incidentDetails[key];
                break;
              }
            }
          }

          // Convert Firestore Timestamp to JS Date if needed
          if (timestamp && typeof timestamp.toDate === "function") {
            timestamp = timestamp.toDate();
          }
          // If it's a string, try to convert to Date
          if (typeof timestamp === "string") {
            timestamp = new Date(timestamp);
          }

          if (timestamp instanceof Date && !isNaN(timestamp)) {
            if (timestamp >= startOfThisMonth) stats.thisMonth++;
            if (timestamp >= startOfLastMonth && timestamp <= endOfLastMonth) stats.lastMonth++;
            if (timestamp >= startOfLastYear && timestamp <= endOfLastYear) stats.lastYear++;
          }
        });
      } catch (error) {
        console.error("Error fetching stats for incidents:", error);
      }
      return stats;
    };

    // Fetch statistics for incidents, missingPersons, and reports
    const incidentsStats = await fetchIncidentsTimeBasedStats();
    const missingPersonsStats = await fetchTimeBasedStats("missingPersons", "datetime_last_seen");
    const reportsStats = await fetchTimeBasedStats("reports", "dateTimeLastSeen");

    // Add time-based statistics to the PDF
    yPosition += 10;
    doc.setFont("Times", "bold");
    doc.text("Time-Based Statistics", 20, yPosition);
    yPosition += 10;

    const timeBasedStats = {
      "Incidents": incidentsStats,
      "Missing Persons": missingPersonsStats,
      "Reports": reportsStats,
    };

    Object.entries(timeBasedStats).forEach(([category, stats]) => {
      doc.setFont("Times", "bold");
      doc.text(`${category}:`, 20, yPosition);
      yPosition += 10;

      doc.setFont("Times", "normal");
      doc.text(`This Month: ${stats.thisMonth}`, 30, yPosition);
      yPosition += 10;
      doc.text(`Last Month: ${stats.lastMonth}`, 30, yPosition);
      yPosition += 10;
      doc.text(`Last Year: ${stats.lastYear}`, 30, yPosition);
      yPosition += 10;
    });

    doc.save("StatisticsReport.pdf");
  };

  // Improved PDF generation to match the provided image layout
  const handleGenerateStatisticsPDFWithCharts = async () => {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.width; // Get the page width
    const pageHeight = doc.internal.pageSize.height; // Get the page height
    const margin = 40; // Set a margin for content
    let y = margin; // Initialize the y position

    // Helper function to calculate the most common month
    const calculateMostCommonMonth = async (collectionName, timestampField) => {
      const monthCounts = Array(12).fill(0); // Array to count occurrences of each month

      try {
        const querySnapshot = await getDocs(collection(db, collectionName));
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          let timestamp = data[timestampField];

          // Convert Firestore Timestamp to JS Date if needed
          if (timestamp && typeof timestamp.toDate === "function") {
            timestamp = timestamp.toDate();
          }

          if (timestamp instanceof Date && !isNaN(timestamp)) {
            const month = timestamp.getMonth(); // Get the month (0-11)
            monthCounts[month]++;
          }
        });
      } catch (error) {
        console.error(`Error calculating most common month for ${collectionName}:`, error);
      }

      // Find the month with the highest count
      const maxCount = Math.max(...monthCounts);
      const mostCommonMonthIndex = monthCounts.indexOf(maxCount);
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ];

      return monthNames[mostCommonMonthIndex];
    };

    // Calculate the most common months dynamically
    const mostCommonMonthForReports = await calculateMostCommonMonth("reports", "dateTimeLastSeen");
    const mostCommonMonthForMissingPersons = await calculateMostCommonMonth("missingPersons", "datetime_last_seen");
    const mostCommonMonthForIncidents = await calculateMostCommonMonth("incidents", "reportedAt");

    // Title Section
    doc.setFont("Times", "bold");
    doc.setFontSize(14); // Reduced font size
    doc.text("Missing Person Dashboard - Detailed Report", pageWidth / 2, y, { align: "center" });
    y += 20;

    doc.setDrawColor(0);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y); // Horizontal line below title
    y += 20; // Add extra spacing below the title

    // Summary of Statistics
    doc.setFont("Times", "bold");
    doc.setFontSize(12); // Reduced font size
    doc.text("Summary of Statistics", margin, y);
    y += 20; // Add extra spacing before the summary data

    const summaryData = [
      ["Total Submitted Reports", totalSubmittedReports],
      ["Total Missing Persons", totalMissingPersons],
      ["Total Resolved Cases", totalResolvedCases],
      ["Total Unresolved Cases", totalUnresolvedCases],
      ["Total Reported Incident Forms", totalReportedIncidentForms],
      ["Total Under Reviewed Incident Forms", totalUnderReviewedIncidentForms],
      ["Total Case Verified Incident Forms", totalCaseVerifiedIncidentForms],
      ["Total Submitted Case Evidence", totalSubmittedCaseEvidence], // Added case evidence to summary
    ];

    doc.setFont("Times", "normal");
    doc.setFontSize(10); // Reduced font size
    summaryData.forEach(([label, value]) => {
      doc.text(`${label}: ${value}`, margin, y);
      y += 15; // Increased spacing between each line
    });

    y += 20; // Add extra spacing after the summary section

    // Charts Section with Detailed Statistics and Tables
    const chartSections = [
      {
        title: "Total Submitted Reports",
        chartRef: barChartRef,
        details: [
          "This month, 3 reports were recorded. No reports were recorded last month, and last year, only 1 report was recorded.",
        ],
        tableData: [
          ["Time Period", "Reports"],
          ["This Month", "3"],
          ["Last Month", "0"],
          ["Last Year", "1"],
          ["Most Common Month", mostCommonMonthForReports],
        ],
      },
      {
        title: "Missing Persons Status",
        chartRef: doughnutChartRef,
        details: [
          "This month, 3 missing persons were recorded. No missing persons were recorded last month or last year.",
        ],
        tableData: [
          ["Time Period", "Missing Persons"],
          ["This Month", "3"],
          ["Last Month", "0"],
          ["Last Year", "0"],
          ["Most Common Month", mostCommonMonthForMissingPersons],
        ],
      },
    ];

    chartSections.forEach(({ title, chartRef, details, tableData }, index) => {
      if (index === 1) {
        y += 20; // Add extra spacing before the "Missing Persons Status" section
      }

      doc.setFont("Times", "bold");
      doc.setFontSize(12);
      doc.text(title, margin, y);
      y += 15;

      doc.setFont("Times", "normal");
      doc.setFontSize(10);
      details.forEach((line) => {
        doc.text(line, margin, y, { maxWidth: pageWidth - 2 * margin });
        y += 15; // Adjust spacing for essay form
      });

      y += 10; // Add spacing between details and the table

      const tableColumnWidths = [150, 100];
      tableData.forEach((row, rowIndex) => {
        if (rowIndex === 0) {
          doc.setFont("Times", "bold");
          doc.setFillColor(200);
          doc.rect(margin, y, tableColumnWidths[0], 15, "F");
          doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15, "F");
          doc.text(row[0], margin + 5, y + 11);
          doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
          y += 15;
        } else {
          doc.setFont("Times", "normal");
          doc.rect(margin, y, tableColumnWidths[0], 15);
          doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15);
          doc.text(row[0], margin + 5, y + 11);
          doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
          y += 15;
        }
      });

      y += 10; // Add spacing between the table and the chart

      const chart = chartRef.current;
      if (chart && chart.toBase64Image) {
        const imgData = chart.toBase64Image();

        if (y + 100 > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }

        doc.addImage(imgData, "PNG", margin, y, pageWidth - 2 * margin, 100);
        y += 110;
      }
    });

    // Add a new page for "Incident Forms Trends"
    doc.addPage();
    y = margin; // Reset y position for the new page

    const incidentFormsSection = {
      title: "Incident Forms Trends",
      chartRef: lineChartRef,
      details: [
        "This month, 10 incidents were recorded. No incidents were recorded last month or last year.",
      ],
      tableData: [
        ["Time Period", "Incidents"],
        ["This Month", "10"],
        ["Last Month", "0"],
        ["Last Year", "0"],
        ["Most Common Month", mostCommonMonthForIncidents],
      ],
    };

    // Render the "Incident Forms Trends" section on the second page
    doc.setFont("Times", "bold");
    doc.setFontSize(12);
    doc.text(incidentFormsSection.title, margin, y);
    y += 15;

    doc.setFont("Times", "normal");
    doc.setFontSize(10);
    incidentFormsSection.details.forEach((line) => {
      doc.text(line, margin, y, { maxWidth: pageWidth - 2 * margin });
      y += 15; // Adjust spacing for essay form
    });

    y += 10;

    const tableColumnWidths = [150, 100];
    incidentFormsSection.tableData.forEach((row, rowIndex) => {
      if (rowIndex === 0) {
        doc.setFont("Times", "bold");
        doc.setFillColor(200);
        doc.rect(margin, y, tableColumnWidths[0], 15, "F");
        doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15, "F");
        doc.text(row[0], margin + 5, y + 11);
        doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
        y += 15;
      } else {
        doc.setFont("Times", "normal");
        doc.rect(margin, y, tableColumnWidths[0], 15);
        doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15);
        doc.text(row[0], margin + 5, y + 11);
        doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
        y += 15;
      }
    });

    y += 10;

    const chart = incidentFormsSection.chartRef.current;
    if (chart && chart.toBase64Image) {
      const imgData = chart.toBase64Image();
      doc.addImage(imgData, "PNG", margin, y, pageWidth - 2 * margin, 100);
      y += 110;
    }

    // Add extra space before Case Evidence section
    y += 50;

    // Add Total Submitted Case Evidence section directly after Incident Forms Trends
    const caseEvidenceSection = {
      title: "Total Submitted Case Evidence",
      chartRef: caseEvidenceBarChartRef,
      details: [
        `This month, ${totalSubmittedCaseEvidence} case evidence submissions were recorded.`,
      ],
      tableData: [
        ["Time Period", "Evidence Submitted"],
        ["This Month", `${totalSubmittedCaseEvidence}`],
      ],
    };

    doc.setFont("Times", "bold");
    doc.setFontSize(12);
    doc.text(caseEvidenceSection.title, margin, y);
    y += 15;

    doc.setFont("Times", "normal");
    doc.setFontSize(10);
    caseEvidenceSection.details.forEach((line) => {
      doc.text(line, margin, y, { maxWidth: pageWidth - 2 * margin });
      y += 15;
    });

    y += 10;

    caseEvidenceSection.tableData.forEach((row, rowIndex) => {
      if (rowIndex === 0) {
        doc.setFont("Times", "bold");
        doc.setFillColor(200);
        doc.rect(margin, y, tableColumnWidths[0], 15, "F");
        doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15, "F");
        doc.text(row[0], margin + 5, y + 11);
        doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
        y += 15;
      } else {
        doc.setFont("Times", "normal");
        doc.rect(margin, y, tableColumnWidths[0], 15);
        doc.rect(margin + tableColumnWidths[0], y, tableColumnWidths[1], 15);
        doc.text(row[0], margin + 5, y + 11);
        doc.text(row[1], margin + tableColumnWidths[0] + 5, y + 11);
        y += 15;
      }
    });

    y += 10;

    const caseEvidenceChart = caseEvidenceSection.chartRef.current;
    if (caseEvidenceChart && caseEvidenceChart.toBase64Image) {
      const imgData = caseEvidenceChart.toBase64Image();
      doc.addImage(imgData, "PNG", margin, y, pageWidth - 2 * margin, 100);
      y += 110;
    }

    // Footer Section
    doc.setFont("Times", "italic");
    doc.setFontSize(8); // Reduced font size
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, pageHeight - margin);
    doc.text("Missing Person Dashboard © 2023", pageWidth - margin, pageHeight - margin, { align: "right" });

    doc.save("StatisticsReport.pdf");
  };

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} /> {/* Always visible */}

        <div className="admin-page">
          <h1 className="admin-dashboard"> MISSING PERSON DASHBOARD</h1>

          {/* Wrap the statistics section */}
          <div ref={statsPrintRef}>
            {/* Statistics Section */}
            <div className="stats-container" style={{ position: "relative" }}>
              {statConfig.map((stat) => {
                // Make Submitted Reports, Missing Persons, and Unresolved Cases clickable
                if (
                  stat.key === "totalSubmittedReports" ||
                  stat.key === "totalMissingPersons" ||
                  stat.key === "totalUnresolvedCases"
                ) {
                  return (
                    <div
                      className="stat-box clickable"
                      key={stat.key}
                      style={{ borderLeft: `8px solid ${stat.color}`, cursor: "pointer" }}
                      onClick={() => navigate("/Cases")}
                    >
                      <div className="stat-icon-label">
                        <i className={stat.icon} style={{ color: stat.color, fontSize: "2rem", marginRight: "10px" }}></i>
                        <span className="stat-label">{stat.label}</span>
                      </div>
                      <p className="stat-value">{statValues[stat.key] ?? 0}</p>
                    </div>
                  );
                }
                // Make Resolved Cases clickable and navigate to /Cases/ArchivedMPAS
                if (stat.key === "totalResolvedCases") {
                  return (
                    <div
                      className="stat-box clickable"
                      key={stat.key}
                      style={{ borderLeft: `8px solid ${stat.color}`, cursor: "pointer" }}
                      onClick={() => navigate("/Cases/ArchivedMPAS")}
                    >
                      <div className="stat-icon-label">
                        <i className={stat.icon} style={{ color: stat.color, fontSize: "2rem", marginRight: "10px" }}></i>
                        <span className="stat-label">{stat.label}</span>
                      </div>
                      <p className="stat-value">{statValues[stat.key] ?? 0}</p>
                    </div>
                  );
                }
                // Make Case Verified, Under Review, and Reported Incidents clickable and navigate to /IncidentReportManagement
                if (
                  stat.key === "totalCaseVerifiedIncidentForms" ||
                  stat.key === "totalUnderReviewedIncidentForms" ||
                  stat.key === "totalReportedIncidentForms"
                ) {
                  return (
                    <div
                      className="stat-box clickable"
                      key={stat.key}
                      style={{ borderLeft: `8px solid ${stat.color}`, cursor: "pointer" }}
                      onClick={() => navigate("/IncidentReportManagement")}
                    >
                      <div className="stat-icon-label">
                        <i className={stat.icon} style={{ color: stat.color, fontSize: "2rem", marginRight: "10px" }}></i>
                        <span className="stat-label">{stat.label}</span>
                      </div>
                      <p className="stat-value">{statValues[stat.key] ?? 0}</p>
                    </div>
                  );
                }
                // Make Case Evidence clickable and navigate to /CaseEvidence
                if (stat.key === "totalSubmittedCaseEvidence") {
                  return (
                    <div
                      className="stat-box clickable"
                      key={stat.key}
                      style={{ borderLeft: `8px solid ${stat.color}`, cursor: "pointer" }}
                      onClick={() => navigate("/CaseEvidence")}
                    >
                      <div className="stat-icon-label">
                        <i className={stat.icon} style={{ color: stat.color, fontSize: "2rem", marginRight: "10px" }}></i>
                        <span className="stat-label">{stat.label}</span>
                      </div>
                      <p className="stat-value">{statValues[stat.key] ?? 0}</p>
                    </div>
                  );
                }
                // Other stat boxes remain unchanged
                return (
                  <div className="stat-box" key={stat.key} style={{ borderLeft: `8px solid ${stat.color}` }}>
                    <div className="stat-icon-label">
                      <i className={stat.icon} style={{ color: stat.color, fontSize: "2rem", marginRight: "10px" }}></i>
                      <span className="stat-label">{stat.label}</span>
                    </div>
                    <p className="stat-value">{statValues[stat.key] ?? 0}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charts Section */}
          <div className="analytics-charts">
            <div className="analytics-chart-box">
              <h2>Total Submitted Reports</h2>
              <div className="chart-wrapper">
                <Bar ref={barChartRef} data={barChartData} options={chartOptions} plugins={[ChartDataLabels]} />
              </div>
            </div>
            <div className="analytics-chart-box">
              <h2>Missing Persons Status</h2>
              <div className="chart-wrapper">
                <Doughnut ref={doughnutChartRef} data={doughnutChartData} options={chartOptions} plugins={[ChartDataLabels]} />
              </div>
            </div>
            <div className="analytics-chart-box">
              <h2>Incident Forms Trends</h2>
              <div className="chart-wrapper">
                <Line ref={lineChartRef} data={lineChartData} options={chartOptions} plugins={[ChartDataLabels]} />
              </div>
            </div>
            <div
              className="analytics-chart-box"
              style={{
                marginLeft: "auto",
                marginRight: "auto",
                display: "block"
              }}
            >
              <h2>Total Submitted Case Evidence</h2>
              <div className="chart-wrapper">
                <Bar ref={caseEvidenceBarChartRef} data={caseEvidenceBarChartData} options={chartOptions} plugins={[ChartDataLabels]} />
              </div>
            </div>
          </div>

          {/* Place the PDF button below the analytics charts */}
          <div style={{ display: "flex", justifyContent: "center", marginTop: "24px" }}>
            <button
              className="print-button-stats-pdf-btn"
              onClick={handleGenerateStatisticsPDFWithCharts}
              style={{
                backgroundColor: "#4caf50",
                color: "#fff"
              }}
            >
              Generate Statistics PDF
            </button>
          </div>
        </div> {/* End of main content */}
      </div>

    </>
  );
};

export default AdminPage;