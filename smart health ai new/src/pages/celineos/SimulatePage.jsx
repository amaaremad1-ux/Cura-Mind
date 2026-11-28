import { useOutletContext } from 'react-router-dom';
import { ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import QuantumSandbox from '../../components/celine/QuantumSandbox.jsx';
import TemporalReplay from '../../components/celine/TemporalReplay.jsx';
import DicomViewer from '../../components/celine/DicomViewer.jsx';
export default function SimulatePage() {
  const os = useOutletContext();
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Simulation & Medical Imaging</h2>
        <p className="page-subtitle">What-if sandbox, 4D replay, DICOM phantom viewer. Teaching only.</p>
      </div><ProtoTag compact /></div>
      <div id="deck-sandbox"><QuantumSandbox live={os.live} fab={os.fab} /></div>
      <div id="deck-replay"><TemporalReplay profile={os.activeProfile} fabScore={os.fab?.score ?? null} /></div>
      <div id="deck-dicom"><DicomViewer seed={7} /></div>
      <MedicalDisclaimer />
    </div>
  );
}
