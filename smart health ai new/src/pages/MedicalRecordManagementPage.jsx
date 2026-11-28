import React, { useState } from 'react';
import { Card, CardContent, CardTitle, Button } from '../components/ui/muiCompat';

export default function MedicalRecordManagementPage() {
  const [records, setRecords] = useState([
    { id: '1', title: 'Blood Test Report', date: '2024-01-15', status: 'Completed' },
    { id: '2', title: 'X-Ray Report', date: '2024-02-20', status: 'Completed' },
    { id: '3', title: 'MRI Report', date: '2024-03-10', status: 'Pending' }
  ]);

  const handleDelete = (id) => {
    setRecords(records.filter(record => record.id !== id));
  };

  return (
    <div className="p-4">
      <h2>Medical Record Management</h2>
      <Card>
        <CardTitle>Medical Records</CardTitle>
        <CardContent>
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map(record => (
                <tr key={record.id}>
                  <td>{record.title}</td>
                  <td>{record.date}</td>
                  <td>{record.status}</td>
                  <td>
                    <button onClick={() => handleDelete(record.id)} className="btn btn-danger btn-sm">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      
      <Button variant="contained" mt-3>
        Add New Record
      </Button>
    </div>
  );
}
