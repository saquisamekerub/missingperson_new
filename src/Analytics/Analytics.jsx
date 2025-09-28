import React from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import 'chart.js/auto';
import Sidebar from '../Sidebar/sidebar';
import Navbar from '../NavbarAdmin/Navbaradmin';
import './Analytics.css';

const Analytics = () => {
  // Sample data
  const data = {
    totalCases: 1200,
    resolvedCases: 850,
    pendingCases: 350,
    totalReports: 450,
  };

  // Bar Chart Data
  const barChartData = {
    labels: ['January', 'February', 'March', 'April', 'May', 'June'],
    datasets: [
      {
        label: 'New Cases',
        data: [50, 80, 120, 90, 140, 160],
        backgroundColor: '#007bff',
      },
      {
        label: 'Resolved Cases',
        data: [30, 60, 100, 80, 120, 150],
        backgroundColor: '#28a745',
      },
    ],
  };

  // Doughnut Chart Data
  const doughnutChartData = {
    labels: ['Resolved Cases', 'Pending Cases'],
    datasets: [
      {
        data: [data.resolvedCases, data.pendingCases],
        backgroundColor: ['#28a745', '#ff4d4d'],
      },
    ],
  };

  return (
    <>
     <Navbar />
      <Sidebar />
      <div className="analytics-container">

        {/* Page Title */}
        <h1 className="analytics-title">Analytics Dashboard</h1>

        {/* Stats Section */}
        <div className="analytics-stats">
          {Object.entries(data).map(([key, value], index) => (
            <div className="analytics-stat-box" key={index}>
              <h2>{key.replace(/([A-Z])/g, ' $1')}</h2>
              <p>{value}</p>
            </div>
          ))}
        </div>

        {/* Charts Section */}
        <div className="analytics-charts">
          <div className="analytics-chart-box">
            <h2>Monthly Case Statistics</h2>
            <Bar data={barChartData} />
          </div>
          <div className="analytics-chart-box">
            <h2>Case Distribution</h2>
            <Doughnut data={doughnutChartData} />
          </div>
        </div>

        {/* Recent Activity Section */}
        <div className="analytics-recent-activity">
          <h2>Recent Activities</h2>
          <ul>
            <li>✔ 5 New Cases Reported Today</li>
            <li>✔ 3 Cases Resolved This Week</li>
            <li>✔ 10 Pending Reports Assigned</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default Analytics;
