import React from 'react';

export default function SpecialtiesPage() {
  return (
    <main className="dashboard">
      <header className="section-header">
        <h1>Specialties</h1>
      </header>
      <section className="card">
        <h2 className="section-header">Medical Specialties</h2>
        <div>
          <p>The following medical specialties are available:</p>
          <ul>
            <li>Cardiology</li>
            <li>Genetics</li>
            <li>Infectious Disease</li>
            <li>Hepatology (Liver)</li>
            <li>Nephrology</li>
            <li>Oncology</li>
            <li>Pediatrics</li>
            <li>Radiology</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
