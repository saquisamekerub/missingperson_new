import React, { useState } from "react";
import './Chatbot.css';

const Chatbot = () => {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [messages, setMessages] = useState([
    { text: "Hello! How can we assist you today?", sender: "bot" },
  ]);
  const [currentMessage, setCurrentMessage] = useState("");

  const toggleChat = () => {
    setIsChatOpen((prev) => !prev);
  };

  // Predefined FAQs
  const faqs = [
    {
      question: "How do I report a missing person?",
      keywords: ["report", "missing", "file"],
      answer: `To report a missing person, follow these steps:\n\n
    1. **Go to the 'Fill Up Form' section**:\n
       - Access the Incident Report Form (IRF) on our platform.\n
       - Provide the necessary details about the missing person.\n\n
    2. **Complete the Incident Report Form (IRF)**:\n
       - Enter key information such as the person's full name, age, last known location, physical description, and date/time they were last seen.\n
       - Attach a recent photo if available.\n\n
    3. **Submit the form**:\n
       - Ensure all details are accurate before submitting the report.\n
       - After submission, authorities will review the information and take necessary action.\n\n
    **Important reminders**:\n
    - **Report as soon as possible**: Do not delay in filing a report, especially for children or vulnerable individuals.\n
    - **Provide accurate details**: The more precise the information, the better the chances of locating the missing person.\n
    - **Keep a record**: Save any reference numbers or confirmation emails after submitting the report.`
    },
    {
      question: "How do I track a case?",
      keywords: ["track", "case", "status"],
      answer: "To track a case, click on the 'Track The Case' option in the Explore section.",
    },
    {
      question: "Can I submit a tip anonymously?",
      keywords: ["anonymous", "tip"],
      answer: "Yes, you can submit anonymous tips using the 'Submit Anonymous Tip' option.",
    },
    {
      question: "What is FindLink?",
      keywords: ["findlink", "platform"],
      answer: "FINDLINK is a platform that connects citizens with the Philippine National Police to report missing persons and suspicious activities.",
    },
  ];

  // Function to handle user input and provide relevant response
  const handleSendMessage = () => {
    if (currentMessage.trim() === "") return;

    // Add user's message to the chat
    const userMessage = currentMessage.toLowerCase();
    setMessages((prev) => [...prev, { text: currentMessage, sender: "user" }]);

    // Determine bot response based on user input
    const matchedFaq = faqs.find((faq) =>
      faq.keywords.some((keyword) => userMessage.includes(keyword))
    );

    const botResponse = matchedFaq
      ? matchedFaq.answer
      : "I'm sorry, I didn't understand that. Can you rephrase or ask something specific?";

    // Simulate bot response
    setTimeout(() => {
      const answerParts = botResponse.split("\n\n"); // Split long responses for better readability
      answerParts.forEach((part, index) => {
        setTimeout(() => {
          setMessages((prev) => [...prev, { text: part.trim(), sender: "bot" }]);
        }, index * 500); // Add delay for natural flow
      });
    }, 1000);

    // Clear the input field
    setCurrentMessage("");
  };

  const handleFaqClick = (answer) => {
    const answerParts = answer.split("\n\n");
    answerParts.forEach((part, index) => {
      setTimeout(() => {
        setMessages((prev) => [...prev, { text: part.trim(), sender: "bot" }]);
      }, index * 500);
    });
  };

  return (
    <div className="messenger-container">
      <div className="messenger-bubble" onClick={toggleChat}>
        <i className="bi bi-chat-dots"></i>
      </div>
      {isChatOpen && (
        <div className="messenger-chatbox">
          <div className="chat-header">
            <h5>Chat with us</h5>
            <i className="bi bi-x" onClick={toggleChat}></i>
          </div>
          <div className="chat-body">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`message ${msg.sender === "bot" ? "received" : "sent"}`}
              >
                {msg.text}
              </div>
            ))}
          </div>
          <div className="faq-section">
            <h6>Frequently Asked Questions</h6>
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="faq-item"
                onClick={() => handleFaqClick(faq.answer)}
              >
                <strong>{faq.question}</strong>
              </div>
            ))}
          </div>
          <div className="chat-footer">
            <input
              type="text"
              className="chat-input"
              placeholder="Type a message..."
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
            />
            <button className="send-button" onClick={handleSendMessage}>
              <i className="bi bi-send"></i>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chatbot;
