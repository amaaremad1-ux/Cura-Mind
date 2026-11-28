import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '../components/ui/muiCompat';

export default function DashboardSummary() {
  const [riskFactors, setRiskFactors] = useState([]);
  const [warnings, setWarnings] = useState([]);

  useEffect(() => {
    // Placeholder for fetching personal risk factors
    setRiskFactors([
      { factor: 'Biomarker data available', value: 5, description: 'Biomarker levels tracked over time' },
      { factor: 'Clinical scores recorded', value: 3, description: 'Risk assessments completed' }
    ]);
    setWarnings([
      { type: 'missing_profile', message: 'No patient profile found. Complete profile for personalized risk assessment.' }
    ]);
  }, []);

  return (
    <div className="p-4">
      <h2>Personal Health Dashboard</h2>
      <Card>
        <CardHeader title="Personal Risk Factors" />
        <CardContent>
          {riskFactors.length > 0 ? (
            <ul>
              {riskFactors.map((factor, index) => {
                return (
                  <li key={factor.factor || index}>
                    <strong>{factor.factor}:</strong> {factor.description}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>No risk factors available.</p>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader title="Warnings" />
        <CardContent>
          {warnings.length > 0 ? (
            <ul>
              {warnings.map((warning, index) => {
                return (
                  <li key={warning.type || index} className="text-sm text-danger">
                    {warning.message}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>No warnings.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
