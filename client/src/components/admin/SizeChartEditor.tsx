import { Plus, Ruler, Trash2 } from 'lucide-react';
import {
  convertSizeChartUnit,
  GARMENT_CONFIG,
  GarmentType,
  getDefaultSizeChartForGarment,
} from '../../lib/garments';
import { SizeChartData, SizeChartRow } from '../../types/store';

interface SizeChartEditorProps {
  garmentType: GarmentType;
  value: SizeChartData | null;
  onChange: (next: SizeChartData | null) => void;
}

export function SizeChartEditor({
  garmentType,
  value,
  onChange,
}: SizeChartEditorProps) {
  const garmentMeta = GARMENT_CONFIG[garmentType];
  const garmentLabel = garmentMeta.singularNoun;
  const cols = garmentMeta.sizeColumns;
  const enabled = Boolean(value);

  const handleToggleEnabled = (checked: boolean) => {
    if (!checked) {
      onChange(null);
      return;
    }
    onChange(getDefaultSizeChartForGarment(garmentType));
  };

  const handleLoadPreset = () => {
    onChange(getDefaultSizeChartForGarment(garmentType));
  };

  const updateRow = (
    idx: number,
    field: keyof SizeChartRow,
    nextVal: string,
  ) => {
    if (!value) return;
    const rows = value.rows.map((row, i) =>
      i === idx ? { ...row, [field]: nextVal } : row,
    );
    onChange({ ...value, rows });
  };

  const addRow = () => {
    if (!value || value.rows.length >= 12) return;
    onChange({
      ...value,
      rows: [
        ...value.rows,
        { size: '', bust: '', waist: '', hip: '', length: '' },
      ],
    });
  };

  const removeRow = (idx: number) => {
    if (!value) return;
    onChange({
      ...value,
      rows: value.rows.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="border border-gold/50 bg-ivory/75 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-maroon uppercase">
            <Ruler size={13} />
            SIZE CHART &amp; MEASUREMENTS
          </p>
          <p className="mt-1 text-[12px] text-muted">
            Provide exact measurements so shoppers can choose the right fit for
            this {garmentLabel.toLowerCase()}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-ink">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => handleToggleEnabled(e.target.checked)}
              className="accent-maroon"
            />
            <span>Include Size Chart</span>
          </label>
          {enabled && (
            <button
              type="button"
              onClick={handleLoadPreset}
              className="cursor-pointer border border-maroon px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase hover:bg-maroon hover:text-ivory"
            >
              Load {garmentLabel} Preset
            </button>
          )}
        </div>
      </div>

      {value && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-[11px]">
              <span className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                UNIT:
              </span>
              {(['IN', 'CM'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => onChange(convertSizeChartUnit(value, unit))}
                  className={`cursor-pointer border px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase ${
                    value.unit === unit
                      ? 'border-maroon bg-maroon text-ivory'
                      : 'border-hairline bg-white text-ink hover:border-maroon'
                  }`}
                >
                  {unit === 'IN' ? 'Inches (in)' : 'Centimetres (cm)'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={addRow}
              disabled={value.rows.length >= 12}
              className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-white px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-ink uppercase hover:border-maroon disabled:opacity-40"
            >
              <Plus size={12} />
              Add Size Row
            </button>
          </div>

          <div className="overflow-x-auto border border-hairline bg-white">
            <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-hairline bg-beige-surface/75 text-[10px] font-semibold tracking-[0.14em] text-ink uppercase">
                  <th className="px-3 py-2.5">{cols.sizeLabel} *</th>
                  <th className="px-3 py-2.5">
                    {cols.bust} ({value.unit})
                  </th>
                  <th className="px-3 py-2.5">
                    {cols.waist} ({value.unit})
                  </th>
                  <th className="px-3 py-2.5">
                    {cols.hip} ({value.unit})
                  </th>
                  <th className="px-3 py-2.5">
                    {cols.length} ({value.unit})
                  </th>
                  <th className="w-12 px-2 py-2.5 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline/70">
                {value.rows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="p-2">
                      <input
                        type="text"
                        required
                        value={row.size}
                        onChange={(e) => updateRow(idx, 'size', e.target.value)}
                        placeholder="M (38)"
                        className="h-8 w-full border border-hairline px-2 text-[12px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.bust}
                        onChange={(e) => updateRow(idx, 'bust', e.target.value)}
                        placeholder="38"
                        className="h-8 w-full border border-hairline px-2 text-[12px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.waist}
                        onChange={(e) => updateRow(idx, 'waist', e.target.value)}
                        placeholder="32"
                        className="h-8 w-full border border-hairline px-2 text-[12px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.hip}
                        onChange={(e) => updateRow(idx, 'hip', e.target.value)}
                        placeholder="41"
                        className="h-8 w-full border border-hairline px-2 text-[12px]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.length}
                        onChange={(e) => updateRow(idx, 'length', e.target.value)}
                        placeholder="44"
                        className="h-8 w-full border border-hairline px-2 text-[12px]"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        aria-label={`Remove size row ${idx + 1}`}
                        className="inline-flex cursor-pointer items-center justify-center p-1 text-muted hover:text-maroon"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              SIZING &amp; FIT NOTE (OPTIONAL)
            </label>
            <input
              type="text"
              value={value.note ?? ''}
              onChange={(e) => onChange({ ...value, note: e.target.value })}
              placeholder="e.g. Garment measurements in inches. Includes 1-inch inner seam allowance."
              className="mt-1.5 h-10 w-full border border-hairline bg-white px-3 text-[12px]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
