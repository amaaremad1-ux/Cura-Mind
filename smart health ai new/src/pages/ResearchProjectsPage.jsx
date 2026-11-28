import React, { useState } from 'react';
import { Card, CardContent, CardTitle, Button } from '../components/ui/muiCompat';

export default function ResearchProjectsPage() {
  const [projects, setProjects] = useState([
    { id: '1', title: 'OncoImmunology Study', principalInvestigator: 'Dr. Smith', status: 'Active' },
    { id: '2', title: 'Microbiome Research', principalInvestigator: 'Dr. Johnson', status: 'Completed' }
  ]);

  const handleAdd = () => {
    setProjects([
      ...projects,
      { id: String(Date.now()), title: 'New Research Project', principalInvestigator: 'Dr. Unknown', status: 'Pending' }
    ]);
  };

  return (
    <div className="p-4">
      <h2>Research Projects</h2>
      <Card>
        <CardTitle>Research Projects</CardTitle>
        <CardContent>
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Principal Investigator</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {projects.map(project => (
                <tr key={project.id}>
                  <td>{project.title}</td>
                  <th>{project.principalInvestigator}</th>
                  <th>{project.status}</th>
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
        Add New Project
      </Button>
    </div>
  );
}
