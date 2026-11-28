import { useState } from 'react';
import { Card, CardContent, CardTitle, Button } from '../components/ui/muiCompat';

export default function ConsentRecordsPage() {
  const [consents, setConsents] = useState([
    { id: '1', type: 'general', date: '2024-01-15', status: 'Active' },
    { id: '2', type: 'research', date: '2024-02-20', status: 'Expired' }
  ]);

  const handleDelete = (id) => {
    setConsents(consents.filter(consent => consent.id !== id));
  };

  return (
    <div className="p-4">
      <h2>Consent Records</h2>
      <Card>
        <CardTitle>Consent Records</CardTitle>
        <CardContent>
          <table className="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {consents.map(consent => (
                <tr key={consent.id}>
                  <td>{consent.type}</td>
                  <td>{consent.date}</td>
                  <td>{consent.status}</td>
                  <td>
                    <button onClick={() => handleDelete(consent.id)} className="btn btn-danger btn-sm">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      
      <Button variant="contained" className="mt-3">
        Add New Consent
      </Button>
    </div>
  );
}
