import React, { useEffect } from "react";
import { useState } from "react";
import { Modal, Button } from "react-bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import policecover from "../assets/pnpcover.jpg";
import aboutus from "../assets/aboutus.jpg";
import "./Home.css";
import Navbar from "../Navbar/Navbar";
import Chatbot from "../Chatbot/Chatbot"; // Import the Chatbot component
import headquarter from "../assets/headquarter.jpg";
import { Link } from "react-router-dom";
 
const Home = () => {
 
  const [showModal, setShowModal] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem("userToken")); // Track login status

  useEffect(() => {
    const handleStorageChange = () => {
      setIsLoggedIn(!!localStorage.getItem("userToken")); // Update login status on storage change
    };

    window.addEventListener("storage", handleStorageChange); // Listen for storage changes

    return () => {
      window.removeEventListener("storage", handleStorageChange); // Cleanup listener
    };
  }, []);
 
  const handleRestrictedClick = (event) => {
    if (!isLoggedIn) {
      event.preventDefault(); // Prevent navigation
      setShowModal(true);
    }
  };
 
  useEffect(() => {
    const elements = document.querySelectorAll(".fade-in");
 
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.2 }
    );
 
    elements.forEach((el) => observer.observe(el));
 
    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, []);
 
  return (
    <>
      <div className="homepage"> {/* Removed inline marginTop */}
        <section className="hero-section fade-in">
          <img className="hero-image" src={headquarter} alt="Background" fetchpriority="high" />
          <div className="hero-rectangle">
            <h1 style={{ color: "white" }}>FINDLINK</h1>
            <p style={{ color: "white" }}>
              Report any missing person and suspicious activities around the
              community by contacting the Philippine National Police.
            </p>
          </div>
        </section>
 
        <section className="explore-section fade-in">
          <h2 className="exploretitle">EXPLORE</h2>
          <div className="explore-options">
            <div className="option">
              <Link to="/ViewMissingPerson">
                <i className="bi bi-person-lines-fill"></i>
                <p>View Missing Person</p>
              </Link>
            </div>
            <div className="option">
              <Link to="/SubmitReport">
                <i className="bi bi-envelope"></i>
                <p>Report a Sighting</p>
              </Link>
            </div>
            <div className="option">
              <Link to="/IncidentReportForm">
                <i className="bi bi-file-earmark-text"></i>
                <p>Fill Up File</p>
              </Link>
            </div>
            <div className="option">
              <Link to="/CaseTracker">
                <i className="bi bi-geo-alt"></i>
                <p>Track The Case</p>
              </Link>
            </div>
          </div>
        </section>
 
        <section className="about-section fade-in">
          <div className="about-content">
            <img src={aboutus} alt="About Us" className="about-image" />
            <div className="about-text">
              <h2 style={{ color: "white" }}>About Us</h2>
              <p style={{ color: "white" }}>
                FINDLINK is a platform designed to assist the community in
                reporting missing persons and other suspicious activities. Our
                mission is to provide a seamless, user-friendly tool that
                connects citizens with the Philippine National Police to ensure
                safety and prompt action.
              </p>
            </div>
          </div>
        </section>
 
        <section className="FAQS fade-in">
          <div className="FAQScontainer">
            <box-icon name="info-circle" color="rgb(15, 43, 103)" size="md"></box-icon>
            <Link to="/Faqs" style={{ textDecoration: "none" }}>
          <div className="FAQStitle">Frequently Asked Questions</div>
        </Link>
 
            <div className="FAQSsubtitle">Find answers to common questions</div>
          </div>
        </section>
 
        <Modal show={showModal} onHide={() => setShowModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Login Required</Modal.Title>
          </Modal.Header>
          <Modal.Body>You need to log in to access this feature.</Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Close
            </Button>
            <Button variant="primary" href="/Login">
              Login
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    </>
  );
};
 
export default Home;