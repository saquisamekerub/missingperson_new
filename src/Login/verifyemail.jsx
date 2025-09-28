import React from 'react';
import { useNavigate } from 'react-router-dom';
import './verifyemail.css';


const verifyemail = () => {
  const navigate = useNavigate();

  return (
    <div className="verify-email-container d-flex justify-content-center align-items-center">
      <div className="verify-email-card p-4">
        <h2 className="text-center">Verify Your Email</h2>
        <p className="text-center">
          Please check your inbox for the verification email and click on the link to verify your account.
        </p>
        <div className="text-center">
          <button
            className="btn btn-primary"
            onClick={() => navigate('/login')} // Redirect to login page
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
};

export default verifyemail;
