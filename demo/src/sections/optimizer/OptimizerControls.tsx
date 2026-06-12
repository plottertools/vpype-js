import type { OptimizerSettings } from "../../lib/pipeline";

interface OptimizerControlsProps {
  settings: OptimizerSettings;
  onChange: (next: OptimizerSettings) => void;
  segmentCount: number;
}

/** Log-scale slider helpers for tolerance values (0.01mm – 2mm). */
const TOL_MIN = Math.log10(0.01);
const TOL_MAX = Math.log10(2);
const toSlider = (mm: number) =>
  ((Math.log10(mm) - TOL_MIN) / (TOL_MAX - TOL_MIN)) * 100;
const fromSlider = (v: number) =>
  Number(Math.pow(10, TOL_MIN + (v / 100) * (TOL_MAX - TOL_MIN)).toPrecision(2));

export default function OptimizerControls({
  settings,
  onChange,
  segmentCount,
}: OptimizerControlsProps) {
  const set = (patch: Partial<OptimizerSettings>) => onChange({ ...settings, ...patch });

  return (
    <div>
      <div className="control-row">
        <label className="row">
          <input
            type="checkbox"
            checked={settings.merge}
            onChange={(e) => set({ merge: e.target.checked })}
          />
          <b>linemerge</b>
        </label>
        <span>join paths whose ends touch, within</span>
        <input
          type="range"
          min={0}
          max={100}
          value={toSlider(settings.mergeToleranceMm)}
          disabled={!settings.merge}
          onChange={(e) => set({ mergeToleranceMm: fromSlider(Number(e.target.value)) })}
        />
        <span className="value-readout">{settings.mergeToleranceMm}mm</span>
      </div>

      <div className="control-row">
        <label className="row">
          <input
            type="checkbox"
            checked={settings.sort}
            onChange={(e) => set({ sort: e.target.checked })}
          />
          <b>linesort</b>
        </label>
        <span>reorder paths to minimize pen-up travel</span>
        <label className="row">
          <input
            type="checkbox"
            checked={settings.twoOpt}
            disabled={!settings.sort}
            onChange={(e) => set({ twoOpt: e.target.checked })}
          />
          two-opt
        </label>
        {settings.twoOpt && segmentCount > 5000 && (
          <span className="hint warn">may take several seconds on this file</span>
        )}
      </div>

      <div className="control-row">
        <label className="row">
          <input
            type="checkbox"
            checked={settings.simplify}
            onChange={(e) => set({ simplify: e.target.checked })}
          />
          <b>linesimplify</b>
        </label>
        <span>drop redundant points, within</span>
        <input
          type="range"
          min={0}
          max={100}
          value={toSlider(settings.simplifyToleranceMm)}
          disabled={!settings.simplify}
          onChange={(e) => set({ simplifyToleranceMm: fromSlider(Number(e.target.value)) })}
        />
        <span className="value-readout">{settings.simplifyToleranceMm}mm</span>
      </div>

      <div className="control-row">
        <label className="row">
          <input
            type="checkbox"
            checked={settings.reloop}
            onChange={(e) => set({ reloop: e.target.checked })}
          />
          <b>reloop</b>
        </label>
        <span>randomize seams of closed paths (hides pen start marks)</span>

        <label className="row" style={{ marginLeft: 24 }}>
          <input
            type="checkbox"
            checked={settings.multipass}
            onChange={(e) => set({ multipass: e.target.checked })}
          />
          <b>multipass</b>
        </label>
        <span>draw each path</span>
        <input
          type="number"
          min={2}
          max={6}
          value={settings.passCount}
          disabled={!settings.multipass}
          style={{ width: 56 }}
          onChange={(e) => set({ passCount: Math.max(2, Number(e.target.value) || 2) })}
        />
        <span>times</span>
      </div>
    </div>
  );
}
