import React, { useState } from 'react';

export default function ValidationReportsPage() {
  const [reports, setReports] = useState([
    { id: '1', title: 'Lab Report Validation', date: '2024-01-15', status: 'Validated' },
    { id: '2', title: 'Genetic Report Validation', date: '2024-02-20', status: 'Pending' }
  ]);

  const handleDelete = (id) => {
    setReports(reports.filter(report => report.id !== id));
  };

  return (
    <main className="dashboard">
      <header className="section-header">
        <h1>Validation Reports</h1>
      </header>
      <section className="card">
        <h2 className="section-header">Validation Reports</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(report => (
                <tr key={report.id}>
                  <td>{report.title}</td>
                  <td>{report.date}</td>
                  <td>{report.status}</td>
                  <td>
                    <button type="button" onClick={() => handleDelete(report.id)} className="btn">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      
      <button type="button" className="btn primary">
        Add New Report
      </button>
    </main>
  );
}
