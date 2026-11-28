import React, { useState } from 'react';
import { Card, CardContent, CardTitle, Button } from '../components/ui/muiCompat';

export default function RiskAssessmentsPage() {
  const [assessments, setAssessments] = useState([
    { id: '1', type: 'cardiovascular', riskLevel: 'High', date: '2024-01-15' },
    { id: '3', type: 'diabetes', riskLevel: 'Moderate', date: '2024-02-20' }
  ]);

  const handleAdd = () => {
    setAssessments([
      ...assessments,
      { id: String(Date.now()), type: 'new_assessment', riskLevel: 'Unknown', date: new Date().toLocaleDateString() }
    ]);
  };

  return (
    <div className="p-4">
      <h2>Risk Assessments</h2>
      <Card>
        <CardTitle>Risk Assessments</CardTitle>
        <CardContent>
          <table className="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Risk Level</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assessments.map(assessment => (
                <tr key={assessment.id}>
                  <td>{assessment.type}</td>
                  <th>{assessment.riskLevel}</th>
                  <th>{assessment.date}</th>
                  <td>
                    <button onClick={() => console.log('View details')} className="btn btn-link btn-sm">
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      
      <Button variant="contained" onClick={handleAdd}>
        Add New Assessment
      </Button>
    </div>
  );
}
