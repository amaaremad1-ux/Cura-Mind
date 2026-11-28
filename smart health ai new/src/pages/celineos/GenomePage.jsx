import { useOutletContext } from 'react-router-dom';
import { Panel, Badge, ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import OrganZoom from '../../components/celine/OrganZoom.jsx';
import SpatialGenomeCanvas from '../../components/celine/SpatialGenomeCanvas.jsx';
import SpatialParallax from '../../components/celine/SpatialParallax.jsx';
export default function GenomePage() {
  const os = useOutletContext();
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Spatial Genomics & Cell Explorer</h2>
        <p className="page-subtitle">Organ-to-gene deep zoom + chromosome helix. Teaching visuals.</p>
      </div><ProtoTag compact /></div>
      <SpatialParallax><Panel title="Organ-to-gene deep zoom" subtitle="Body to tissue to helix" aside={<Badge tone="info">3D</Badge>}>
        <OrganZoom live={os.live} />
      </Panel></SpatialParallax>
      <div id="deck-genome"><SpatialGenomeCanvas /></div>
      <MedicalDisclaimer />
    </div>
  );
}
