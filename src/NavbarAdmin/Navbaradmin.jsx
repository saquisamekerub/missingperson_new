import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "./Navbaradmin.css";
import { getAuth, signOut } from "firebase/auth";
import { FaClipboardList, FaUser } from "react-icons/fa";

const NavbarAdmin = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const navigate = useNavigate();
  const auth = getAuth();
  const menuRef = useRef(null);
  const dropdownRef = useRef(null);

  const toggleMenu = () => setMenuOpen(prev => !prev);
  const toggleDropdown = () => setDropdownOpen(prev => !prev);
  const toggleDashboard = () => setDashboardOpen(prev => !prev);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem("token");
      localStorage.removeItem("user_id");
      sessionStorage.clear();
      navigate("/Home");
    } catch (error) {
      console.error("Error logging out:", error.message);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setDashboardOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="navbar-admin-header">
      <div className="navbar-admin-logo">FINDLINK</div>

      <button className="navbar-admin-hamburger" onClick={toggleMenu}>
        ☰
      </button>

      <nav className={`navbar-admin-nav ${menuOpen ? "open" : ""}`} ref={menuRef}>
        <div className="navbar-admin-dropdown" ref={dropdownRef}>
          <button className="navbar-admin-dropdown-toggle" onClick={toggleDashboard}>
            Dashboard
          </button>
          <div className={`navbar-admin-dropdown-menu ${dashboardOpen ? "show" : ""}`}>
            <Link to="/AdminHome" onClick={toggleMenu}>
              <FaClipboardList /> Dashboard
            </Link>
            <Link to="/Cases" onClick={toggleMenu}>
              <FaClipboardList /> MPAS Management
            </Link>
            <Link to="/Reports" onClick={toggleMenu}>
              <FaUser /> Reports
            </Link>
            <Link to="/IncidentReportManagement" onClick={toggleMenu}>
              <FaClipboardList /> Incident Reports
            </Link>
          </div>
        </div>

        <Link to="/maps" onClick={toggleMenu}>Map</Link>
        <Link to="/MissingPersonForm" onClick={toggleMenu}>MPAS</Link>
        <Link to="/VideoConference" onClick={toggleMenu}>Video Conference</Link>

        <div className="navbar-admin-dropdown" ref={dropdownRef}>
          <button className="navbar-admin-dropdown-toggle" onClick={toggleDropdown}>
            Profile
          </button>
          <div className={`navbar-admin-dropdown-menu ${dropdownOpen ? "show" : ""}`}>
            <Link to="/Profile" onClick={toggleMenu}>Profile</Link>
            <button onClick={handleLogout} className="navbar-admin-logout-button">Logout</button>
          </div>
        </div>
      </nav>
    </header>
  );
};

export default NavbarAdmin;
