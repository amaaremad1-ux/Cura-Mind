import { useMemo, useRef, useState } from 'react';
import { Panel, Badge } from '../ui/index.js';
import { GENOME_VARIANTS, genomeSummary } from '../../lib/celine/spatialGenome.js';
/** SpatialGenomeCanvas: navigable 3D-feel chromosome + variant map. */
export default function SpatialGenomeCanvas() {
  const [focus, setFocus] = useState(null);
  const [yaw, setYaw] = useState(0);
  const ref = useRef(null);
  const sum = useMemo(() => genomeSummary(), []);
  const drag = useRef(null);
  const onDown = (e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (drag.current == null) return; setYaw((y) => y + (e.clientX - drag.current) * 0.4); drag.current = e.clientX; };
  const onUp = () => { drag.current = null; };
  return (
    <Panel title="Spatial Human Genome Canvas" subtitle="Chromosome pairs + SNP highlights linked to sepsis / renal" aside={<Badge tone="info">{sum.total} teaching variants</Badge>}>
      <div ref={ref} className="genome-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} role="img" aria-label={'Genome map with ' + sum.total + ' teaching variants'}>
        <div className="genome-helix" style={{ transform: 'rotateY(' + yaw + 'deg)' }}>
          {GENOME_VARIANTS.map((v) => (
            <button key={v.rs} type="button" className={'genome-node link-' + v.link.toLowerCase() + (focus?.rs === v.rs ? ' hot' : '')} style={{ left: v.x + '%', top: v.y + '%' }} onClick={() => setFocus(v)} title={v.gene + ' ' + v.rs} aria-label={v.gene + ' ' + v.rs}>{v.gene}</button>
          ))}
          <span className="genome-axis" aria-hidden="true" />
        </div>
        <span className="twin-hint">Drag to rotate</span>
      </div>
      <div className="chip-row" style={{ marginTop: 8 }}>
        <span className="chip chip-on">Sepsis-linked × {sum.sepsis}</span>
        <span className="chip chip-on">Renal-linked × {sum.renal}</span>
        {focus && <button type="button" className="chip" onClick={() => setFocus(null)}>Clear {focus.rs}</button>}
      </div>
      {focus && (<div className="twin-detail" role="status"><strong>{focus.gene} {focus.rs}</strong> · chr {focus.chr} · {focus.link}-linked<ul><li>{focus.note}</li><li>Illustrative position - not a sequenced call.</li></ul></div>)}
      <p className="celine-note">{sum.method} Drag the canvas to orbit the helix wall.</p>
    </Panel>
  );
}
