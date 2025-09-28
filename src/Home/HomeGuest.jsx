import React, { useState, useEffect } from "react";
import { Modal, Button } from "react-bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import policecover from "../assets/pnpcover.jpg";
import aboutus from "../assets/aboutus.jpg";
import "./HomeGuest.css";
import Navbar from "../Navbar/Navbar";
import Chatbot from "../Chatbot/Chatbot";
import headquarter from "../assets/headquarter.jpg";
import { useNavigate, Link } from "react-router-dom"; // Removed useLocation

const HomeGuest = () => {
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  const handleRestrictedClick = () => {
    setShowModal(true);
  };

  useEffect(() => {
    const elements = document.querySelectorAll(".home-guest-fade-in");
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
      {/* Always render Navbar */}
      <div className="home-guest">
        <section className="home-guest-hero-section home-guest-fade-in">
          <img className="home-guest-hero-image" src={headquarter} alt="Background" />
          <div className="home-guest-hero-rectangle">
            <h1 style={{ color: "white" }}>FINDLINK</h1>
            <p style={{ color: "white" }}>
              Report any missing person and suspicious activities around the community by contacting the Philippine National Police.
            </p>
          </div>
        </section>
 
        <section className="home-guest-explore-section home-guest-fade-in">
          <h2 className="home-guest-exploretitle">EXPLORE</h2>
          <div className="home-guest-explore-options">
            <div className="home-guest-option">
              <Link to="/ViewMissingPerson">
                <i className="bi bi-person-lines-fill"></i>
                <p>View Missing Person</p>
              </Link>
            </div>
            <div className="home-guest-option">
              <Link to="/SubmitTip">
                <i className="bi bi-envelope"></i>
                <p>Submit Anonymous Tip</p>
              </Link>
            </div>
 
            {/* Restricted Options */}
            <div className="home-guest-option home-guest-restricted" onClick={handleRestrictedClick} title="Login required">
              <i className="bi bi-file-earmark-text"></i>
              <p>Fill Up File</p>
            </div>
            <div className="home-guest-option home-guest-restricted" onClick={handleRestrictedClick} title="Login required">
              <i className="bi bi-geo-alt"></i>
              <p>Track The Case</p>
            </div>
          </div>
        </section>
 
        <section className="home-guest-about-section home-guest-fade-in">
          <div className="home-guest-about-content">
            <img src={aboutus} alt="About Us" className="home-guest-about-image" />
            <div className="home-guest-about-text">
              <h2 style={{ color: "white" }}>About Us</h2>
              <p style={{ color: "white" }}>
                FINDLINK is a platform designed to assist the community in reporting missing persons and other suspicious activities. Our mission is to provide a seamless, user-friendly tool that connects citizens with the Philippine National Police to ensure safety and prompt action.
              </p>
            </div>
          </div>
        </section>
 
        {/* Chatbot Section */}
        <Chatbot />
 
        {/* Modal for Login Prompt */}
        <Modal show={showModal} onHide={() => setShowModal(false)} centered>
          <Modal.Body>
            <p style={{ textAlign: "center", fontSize: "18px" }}>
              <strong>You must be logged in to access this feature.</strong>
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Close
            </Button>
            <Button variant="primary" onClick={() => navigate("/Login")}>
              Login Now
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    </>
  );
};
 
export default HomeGuest;