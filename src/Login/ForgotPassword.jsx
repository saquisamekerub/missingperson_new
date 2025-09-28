import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';
import './ForgotPassword.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const navigate = useNavigate();

  const handleReset = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      return Swal.fire({
        icon: 'error',
        title: 'Email Required',
        text: 'Please enter your email address.',
      });
    }

    try {
      await sendPasswordResetEmail(auth, email);
      Swal.fire({
        icon: 'success',
        title: 'Email Sent',
        text: `A password reset link has been sent to ${email}.`,
      }).then(() => navigate('/login'));
    } catch (error) {
      let message = 'Something went wrong. Please try again.';
      if (error.code === 'auth/user-not-found') {
        message = 'No account found with this email.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'Please enter a valid email address.';
      }

      Swal.fire({
        icon: 'error',
        title: 'Reset Failed',
        text: message,
      });
    }
  };

  return (
    <div className="forgot-page-container d-flex justify-content-center align-items-center">
      <div className="forgot-form-card p-4">
        <h2 className="text-center forgot-title mb-4">Forgot Password</h2>
        <form onSubmit={handleReset}>
          <div className="forgot-email-row mb-3">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              className="forgot-input form-control"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="forgot-btn btn btn-primary w-100">
            Send Reset Link
          </button>
        </form>
        <p className="text-center forgot-footer-text mt-3">
          Remembered?{' '}
          <span
            style={{ color: '#007bff', cursor: 'pointer' }}
            onClick={() => navigate('/login')}
          >
            Back to Login
          </span>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
