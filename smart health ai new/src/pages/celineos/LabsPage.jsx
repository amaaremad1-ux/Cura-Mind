import { useOutletContext } from 'react-router-dom';
import { ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import HematologyModule from '../../components/celine/HematologyModule.jsx';
import BloodGasInspector from '../../components/celine/BloodGasInspector.jsx';
import ImmuneGuard from '../../components/celine/ImmuneGuard.jsx';
export default function LabsPage() {
  const os = useOutletContext();
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Advanced Hematology & Labs</h2>
        <p className="page-subtitle">Lineages, Davenport ABG/VBG, immune profiles. Teaching demo.</p>
      </div><ProtoTag compact /></div>
      <HematologyModule />
      <div style={{ height: 12 }} />
      <BloodGasInspector />
      <div style={{ height: 12 }} />
      <ImmuneGuard meds={os.meds} />
      <MedicalDisclaimer />
    </div>
  );
}
