import React, { useState } from "react";
import "boxicons/css/boxicons.min.css";
import "./Faqs.css";
import Navbar from "../Navbar/Navbar";

const Faqs = ({ totalNumber }) => {
  const [openIndex, setOpenIndex] = useState(null); // Tracks which question is open

  const toggleDropdown = (index) => {
    setOpenIndex(openIndex === index ? null : index); // Toggle the open/close state
  };

  const faqData = [
    {
      question: "How do I report a missing person?",
      answer: "To report a missing person, use the 'FILL OUT FILE' option on the home screen. Complete the Incident Record Form (IRF) with all the relevant details about the missing person, including when and where they were last seen, physical description, and any other information that might help in locating them.",
    },
    {
      question: "How do I track a case?",
      answer: "You can track your case through the TRACK THE CASE option on the home screen. Enter your case number and other required details to check the status and updates on the ongoing investigation.",
    },

    {
      question: "What is FindLink?",
      answer: "FindLink is a platform designed to connect citizens with law enforcement agencies to report missing persons and suspicious activities. Our goal is to streamline the reporting process and help reunite missing individuals with their families.",
    },

    {
      question: "What information should I provide when reporting a missing person?",
      answer:"You should provide as much detail as possible, including: full name, age, physical description (height, weight, hair color, eye color), distinctive features (tattoos, scars), clothing last worn, time and location last seen, recent photo, and any known medical conditions."
    },

    {
      question: "How soon can I report someone as missing?",
      answer:"You can report someone as missing as soon as you have reason to believe they are missing. There is no need to wait 24 hours or any specific period before filing a report."
    },

    {
    question: "Is there a fee for using FindLink services?",
     answer:"No, all FindLink services are provided free of charge. Our platform is designed to help the community and there are no fees associated with reporting missing persons or using any of our features."
   }

  ];

  return (
    <>
      <Navbar totalNumber={totalNumber} />
      <div className="faqcontainer">
        <h2>Frequently Asked Questions</h2>
        <p>Find answers to commonly asked questions about FindLink and missing person reports</p>

        {faqData.map((item, index) => (
          <div key={index} className={`faqitem ${openIndex === index ? "open" : ""}`}>
            <button className="faqquestion" onClick={() => toggleDropdown(index)}>
              <i className="bx bx-question-mark"></i>
              <span>{item.question}</span>
              <i className={`bx ${openIndex === index ? "bx-chevron-up" : "bx-chevron-down"}`}></i>
            </button>
            {openIndex === index && (
              <div className="faqanswer">
                <p>{item.answer}</p>
              </div>
            )}
          </div>
        ))}

        <div className="hotlinecontainer">
          <div className="faqcontact">Can't find what you're looking for?</div>
          <div className="faqcontact">Contact the PNP hotline for immediate assistance</div>
          <button className="callbutton">
            <i className="bx bx-phone-call"></i> Call Hotline (117)
          </button>
        </div>
      </div>
    </>
  );
};

export default Faqs;