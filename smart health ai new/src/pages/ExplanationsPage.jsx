import React, { useState } from 'react';
import { Card, CardContent, CardTitle, Button } from '../components/ui/muiCompat';

export default function ExplanationsPage() {
  const [predictions, setPredictions] = useState([
    { id: '1', type: 'liver_fibrosis_risk', value: 0.25, confidence: 0.85 },
    { id: '2', type: 'mortality_6h', value: 0.15, confidence: 0.72 }
  ]);

  const addPrediction = () => {
    setPredictions([
      ...predictions,
      { id: String(Date.now()), type: 'new_prediction', value: 0, confidence: 0 }
    ]);
  };

  return (
    <div className="p-4">
      <h2>Explanations Explorer</h2>
      <Card>
        <CardTitle>Prediction Explanations</CardTitle>
        <CardContent>
          <h4>Recent Predictions</h4>
          {predictions.length === 0 ? (
            <p>No predictions found.</p>
          ) : (
            <ul>
              {predictions.map(prediction => (
                <li key={prediction.id}>
                  <strong>{prediction.type}:</strong> {prediction.value} (Confidence: {prediction.confidence})
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      
      <Button variant="contained" mt-3 onClick={addPrediction}>
        Add New Prediction
      </Button>
    </div>
  );
}
