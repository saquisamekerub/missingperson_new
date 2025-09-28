import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "./Navbar.css";
import {
  getAuth,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { db } from "../firebase"; // Import Firestore
import { collection, query, where, onSnapshot, doc, getDoc, getDocs } from "firebase/firestore"; // Import Firestore functions

const Navbar = ({ totalNumber }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [liftingFormCount, setLiftingFormCount] = useState(0); // Initialize without localStorage
  const menuRef = useRef(null);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const auth = getAuth();

  // Set session persistence
  useEffect(() => {
    const configurePersistence = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        console.log("Session persistence set to browserLocalPersistence");
      } catch (error) {
        console.error("Error setting session persistence:", error.message);
      }
    };
    configurePersistence();
  }, [auth]);

  // Track authentication state
  useEffect(() => {
    const storedCount = localStorage.getItem("liftingFormCount");
    if (storedCount) {
      setLiftingFormCount(parseInt(storedCount, 10));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setIsLoggedIn(!!user);
      setLoading(false);

      if (user) {
        try {
          const userRef = doc(db, "users", user.uid);
          const userDoc = await getDoc(userRef);

          if (userDoc.exists()) {
            const userData = userDoc.data();
            const fullName = `${userData.firstName || ""} ${userData.middleName || ""} ${userData.lastName || ""}`.trim();

            const liftingFormsQuery = query(
              collection(db, "liftingform"),
              where("reporterName", "==", fullName)
            );

            // Real-time listener for liftingFormCount
            const unsubLiftingForms = onSnapshot(liftingFormsQuery, (querySnapshot) => {
              const count = querySnapshot.size;
              setLiftingFormCount(count);
              localStorage.setItem("liftingFormCount", count); // Store in localStorage
            });

            return () => unsubLiftingForms();
          }
        } catch (error) {
          console.error("Error fetching lifting form count on login:", error);
        }
      } else {
        setLiftingFormCount(0);
        localStorage.removeItem("liftingFormCount"); // Clear from localStorage
      }
    });

    return () => unsubscribe();
  }, [auth]);

  const toggleMenu = () => {
    setMenuOpen((prev) => !prev);
  };

  const toggleDropdown = () => {
    setDropdownOpen((prev) => !prev);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setLiftingFormCount(0); // Reset state
      toast.success("Logged out successfully!");
      navigate("/");
      setMenuOpen(false);
      setDropdownOpen(false);
    } catch (error) {
      console.error(error.message);
      toast.error("Failed to log out. Please try again.");
    }
  };

  const handleLinkClick = (event) => {
    const links = document.querySelectorAll(".nav a, .dropdown-toggle"); // Include "Profile" button
    links.forEach((link) => link.classList.remove("active")); // Remove active class from all
    event.target.classList.add("active"); // Add active class to clicked element
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    console.log("Received totalNumber prop in Navbar:", totalNumber); // Debugging log
  }, [totalNumber]);

  if (loading) return null;

  const isGuestHome = location.pathname === "/home-guest";

  return (
    <>
      <header className="header">
        <Link to="/" className="logo" onClick={() => setMenuOpen(false)}>FINDLINK</Link>
        <button className="hamburger" onClick={toggleMenu}>☰</button>
        <div className={`menu-overlay ${menuOpen ? "show" : ""}`} onClick={toggleMenu}></div>
        <div className={`nav ${menuOpen ? "open" : ""}`} ref={menuRef}>
          <Link to="/" onClick={(e) => { toggleMenu(); handleLinkClick(e); }}>Home</Link>
          <Link to="/ViewMissingPerson" onClick={(e) => { toggleMenu(); handleLinkClick(e); }}>View Missing Person</Link>
          {isLoggedIn ? (
            <>
              <Link to="/IncidentReportForm" onClick={(e) => { toggleMenu(); handleLinkClick(e); }}>Fill out IRF Form</Link>
              <Link to="/CaseTracker" onClick={(e) => { toggleMenu(); handleLinkClick(e); }}>Track The Case</Link>
              <div className="nav-dropdown" ref={dropdownRef}>
                <button className="dropdown-toggle" onClick={(e) => { toggleDropdown(); handleLinkClick(e); }}>
                  Profile
                  {totalNumber > 0 && <span className="notification-badge">{totalNumber}</span>} {/* Add badge if totalNumber > 0 */}
                </button>
                <div className={`dropdown-menu ${dropdownOpen ? "show" : ""}`}>
                  <Link to="/Profile" onClick={(e) => { toggleMenu(); toggleDropdown(); handleLinkClick(e); }} className="dropdown-item">Profile</Link>
                  <button onClick={() => { handleLogout(); setDropdownOpen(false); }} className="logout-button dropdown-item">Logout</button>
                </div>
              </div>
            </>
          ) : (
            <Link to="/login" onClick={(e) => { toggleMenu(); handleLinkClick(e); }}>Login</Link>
          )}
        </div>
      </header>
      <ToastContainer />
    </>
  );
};

export default Navbar;