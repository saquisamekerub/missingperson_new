import React, { useState, useEffect } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import "boxicons/css/boxicons.min.css";
import Logo from "../assets/Logo.jpg";
import "./sidebar.css";

const Sidebar = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [incidentCount, setIncidentCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [evidenceCount, setEvidenceCount] = useState(0);
  const navigate = useNavigate();

  // Fetch counts for incidents, reports, and case evidence
  useEffect(() => {
    // Incident count
    const unsubIncidents = onSnapshot(
      collection(db, "incidents"),
      (snapshot) => {
        setIncidentCount(snapshot.size);
      }
    );
    // Report count
    const unsubReports = onSnapshot(
      collection(db, "reports"),
      (snapshot) => {
        setReportCount(snapshot.size);
      }
    );
    // CaseEvidence count
    const unsubEvidence = onSnapshot(
      collection(db, "CaseEvidence"),
      (snapshot) => {
        setEvidenceCount(snapshot.size);
      }
    );
    return () => {
      unsubIncidents();
      unsubReports();
      unsubEvidence();
    };
  }, []);

  // Close sidebar on navigation (optional, improves UX)
  useEffect(() => {
    const closeSidebarOnResize = () => {
      if (window.innerWidth > 768) setIsMobileSidebarOpen(false);
    };
    window.addEventListener("resize", closeSidebarOnResize);
    return () => window.removeEventListener("resize", closeSidebarOnResize);
  }, []);

  const totalNotifications = incidentCount + reportCount + evidenceCount;

  // Detect mobile
  const isMobile = window.innerWidth <= 768;

  return (
    <div className={`sidebar${isCollapsed ? " collapsed" : ""}`}>
      {/* Notification Bell - Top Right */}
      <div className="sidebar-notification-top">
        <Link to="/Notifications">
          <i className="bx bx-bell"></i>
          {totalNotifications > 0 && (
            <span className="notification-badge">{totalNotifications}</span>
          )}
        </Link>
      </div>

      {/* Logo (hidden when collapsed or mobile) */}
      <div className="logo">
        <img src={Logo} alt="Logo" className="sidebar-logo" />
        <br />
        <small>PNP Admin</small>
        <hr className="logo-divider" />
      </div>

      {/* Navigation Menu */}
      <ul className="nav-menu">
        <label className="side-label">
          <i className="bx bx-cog"></i> <span>Management</span>
        </label>

        <li>
          <NavLink to="/AdminHome" className="menu-link">
            <i className="bx bx-grid-alt"></i> <span>Dashboard</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/IncidentReportManagement" className="menu-link">
            <i className="bx bx-file"></i> <span>Incident Record</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/Cases" className="menu-link">
            <i className="bx bx-folder"></i> <span>MPAS Management</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/CaseEvidence" className="menu-link">
            <i className="bx bx-grid-alt"></i> <span>Case Evidence</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/Cases/ArchivedMPAS" className="menu-link">
            <i className="bx bx-archive-in"></i> <span>Archived MPAS</span>
          </NavLink>
        </li>

        <br />
        <label className="side-label">
          <i className="bx bx-wrench"></i> <span>Utilities</span>
        </label>

        <li>
          <NavLink to="/VideoConference" className="menu-link">
            <i className="bx bx-video"></i> <span>Video Conference</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/Maps" className="menu-link">
            <i className="bx bx-map"></i> <span>Map</span>
          </NavLink>
        </li>
        {/* Logout Button */}
        <li>
          <button
            className="logout-btn"
            onClick={() => {
              navigate("/login");
            }}
          >
            <i className="bx bx-log-out"></i>
            <span className="logout-text">Logout</span>
          </button>
        </li>
      </ul>
    </div>
  );
};


export default Sidebar;
