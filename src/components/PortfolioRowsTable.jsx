import React, { useState } from "react";
import { calculateMaxDiscountForPortfolioOR, calculateInsights } from "../data/pricing.js";
import RowInsightsModal from "./RowInsightsModal.jsx";

const FIELDS = [
  ["vertical", "Vertical"],
  ["structure", "Structure"],
  ["location", "Location"],
  ["ageBucket", "Age"],
  ["oem", "OEM"],
  ["model", "Model"],
  ["fuel", "Fuel"],
  ["type", "Type"],
  ["ncbBucket", "NCB"],
];

const ADD_ONS = ["zd", "cn", "rti", "kp", "ep"];

export default function PortfolioRowsTable({ rows, dims, baselines, cohorts, currentAgg, revisedAgg, onChangeRow, onAddRow, onDeleteRow, onDuplicateRow, readOnly }) {
  const [targetPortfolioOR, setTargetPortfolioOR] = useState("");
  const [selectedInsights, setSelectedInsights] = useState(null);
  if (!dims) return <div className="mono text-xs text-stone-500">Loading dimensions...</div>;

  return (
    <div className="card p-4 overflow-x-auto">
      <div className="flex justify-between items-end mb-4">
        <div className="flex items-center gap-6">
          <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Portfolio Rules</div>
          <div className="flex items-center gap-3">
            <label className="mono text-[10px] uppercase text-stone-500 font-bold">Target Portfolio OR (%):</label>
            <input
              type="number"
              className="w-20 bg-stone-50 border border-stone-300 focus:border-red-700 outline-none mono text-[10px] py-1 px-1"
              value={targetPortfolioOR}
              onChange={(e) => setTargetPortfolioOR(e.target.value)}
              placeholder="e.g. 85.5"
            />
            {revisedAgg?.or != null && (
              <span className="mono text-[10px] text-stone-500 flex items-center gap-2">
                <span>Current OR: <span className="font-bold">{revisedAgg.or.toFixed(2)}%</span></span>
              </span>
            )}
          </div>
        </div>
        {!readOnly && (
          <button onClick={onAddRow} className="mono text-xs uppercase tracking-[0.1em] py-1 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            + Add Row
          </button>
        )}
      </div>



      <table className="w-full min-w-max text-left border-collapse">
        <thead>
          <tr className="border-b border-stone-300">
            {FIELDS.map(([k, label]) => (
              <th key={k} className="p-2 mono text-[10px] uppercase tracking-wide text-stone-500">{label}</th>
            ))}
            <th className="p-2 mono text-[10px] uppercase tracking-wide text-stone-500 border-l border-stone-300">Disc %</th>
            {ADD_ONS.map((k) => (
              <th key={k} className="p-2 mono text-[10px] uppercase tracking-wide text-stone-500">{k.toUpperCase()}</th>
            ))}
            {!readOnly && <th className="p-2"></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const base = baselines?.[i];
            
            let maxDiscountForTarget = null;
            if (targetPortfolioOR && !isNaN(targetPortfolioOR) && cohorts) {
               maxDiscountForTarget = calculateMaxDiscountForPortfolioOR(cohorts, rows, i, parseFloat(targetPortfolioOR));
            }

            return (
              <tr key={row.id} className="border-b border-stone-200 hover:bg-stone-50">
                {FIELDS.map(([k]) => (
                  <td key={k} className="p-1">
                    {readOnly ? (
                      <div className="mono text-[10px] px-1 py-1">{row.filters?.[k] || "ALL"}</div>
                    ) : (
                      (() => {
                        let options = dims[k] || [];
                        if (k === "model" && row.filters?.oem) {
                          options = dims.oemModels?.[row.filters.oem] || [];
                        }
                        return (
                          <select
                            className="w-full bg-transparent border border-stone-300 focus:border-red-700 outline-none mono text-[10px] py-1 px-1"
                            value={row.filters?.[k] || "ALL"}
                            onChange={(e) => {
                              const v = e.target.value;
                              const newFilters = { ...row.filters };
                              if (v === "ALL") delete newFilters[k];
                              else newFilters[k] = v;

                              // Auto-clear model selection if the selected OEM is changed and the model is no longer valid
                              if (k === "oem") {
                                const currentModel = newFilters.model;
                                if (currentModel && v !== "ALL") {
                                  const validModels = dims.oemModels?.[v] || [];
                                  if (!validModels.includes(currentModel)) {
                                    delete newFilters.model;
                                  }
                                }
                              }

                              onChangeRow(i, { ...row, filters: newFilters });
                            }}
                          >
                            <option value="ALL">ALL</option>
                            {options.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        );
                      })()
                    )}
                  </td>
                ))}
                <td className="p-1 border-l border-stone-300">
                  <div className="flex flex-col">
                    {readOnly ? (
                      <div className="mono text-[10px] px-1 py-1 font-bold">
                        {row.discount != null ? (row.discount * 100).toFixed(2) : (base?.discount != null ? base.discount.toFixed(2) : "—")}%
                      </div>
                    ) : (
                      <>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="95"
                          className="w-20 bg-transparent border border-stone-300 focus:border-red-700 outline-none mono text-[10px] py-1 px-1 font-bold"
                          value={row.discount != null ? +(row.discount * 100).toFixed(2) : ""}
                          placeholder={base ? base.discount.toFixed(2) : "Base"}
                          onChange={(e) => {
                            const v = e.target.value;
                            onChangeRow(i, { ...row, discount: v === "" ? null : parseFloat(v) / 100 });
                          }}
                        />
                        {base && <div className="mono text-[9px] text-stone-400 px-1 mt-0.5">Base: {base.discount.toFixed(2)}%</div>}
                        <button
                          onClick={() => {
                            const discToEval = row.discount != null ? row.discount : (base ? base.discount / 100 : 0);
                            const ins = calculateInsights(cohorts, row, discToEval);
                            setSelectedInsights(ins);
                          }}
                          className="mt-1 w-full mono text-[9px] uppercase tracking-wider text-amber-700 hover:text-amber-900 border border-amber-200 hover:bg-amber-50 px-1 py-0.5 text-center"
                          title="View insights for the currently entered discount"
                        >
                          Insights
                        </button>
                        {maxDiscountForTarget != null && (
                          <div className="mt-1 flex flex-col gap-0.5">
                            <button
                              onClick={() => onChangeRow(i, { ...row, discount: maxDiscountForTarget })}
                              className="w-full mono text-[9px] uppercase tracking-wider text-emerald-700 hover:text-emerald-900 border border-emerald-200 hover:bg-emerald-50 px-1 py-0.5 text-center font-bold"
                              title="Click to apply the maximum discount for this row to achieve the portfolio target OR"
                            >
                              Max: {(maxDiscountForTarget * 100).toFixed(2)}%
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </td>
                {ADD_ONS.map((k) => (
                  <td key={k} className="p-1">
                    <div className="flex flex-col">
                      {readOnly ? (
                        <div className="mono text-[10px] px-1 py-1">
                          {row.addOns?.[k] != null ? row.addOns[k] : (base?.addOns?.[k] != null ? base.addOns[k].toFixed(3) : "—")}
                        </div>
                      ) : (
                        <>
                          <input
                            type="number"
                            step="0.1"
                            className="w-16 bg-transparent border border-stone-300 focus:border-red-700 outline-none mono text-[10px] py-1 px-1"
                            value={row.addOns?.[k] != null ? row.addOns[k] : ""}
                            placeholder={base?.addOns?.[k] != null ? base.addOns[k].toFixed(3) : "Base"}
                            onChange={(e) => {
                              const v = e.target.value;
                              const newAddOns = { ...row.addOns };
                              if (v === "") delete newAddOns[k];
                              else newAddOns[k] = parseFloat(v);
                              onChangeRow(i, { ...row, addOns: newAddOns });
                            }}
                          />
                          {base?.addOns?.[k] != null && (
                            <div className="mono text-[9px] text-stone-400 px-1">Base: {base.addOns[k].toFixed(3)}</div>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                ))}
                {!readOnly && (
                  <td className="p-1 text-center whitespace-nowrap">
                    <button onClick={() => onDuplicateRow && onDuplicateRow(i)} className="text-blue-700 hover:text-blue-900 px-2 py-1" title="Duplicate Row">⎘</button>
                    <button onClick={() => onDeleteRow(i)} className="text-red-700 hover:text-red-900 px-2 py-1" title="Delete Row">✕</button>
                  </td>
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={100} className="p-4 text-center mono text-xs text-stone-500 italic">No rows defined.</td>
            </tr>
          )}
        </tbody>
      </table>
      
      {selectedInsights && (
        <RowInsightsModal
          insights={selectedInsights}
          onClose={() => setSelectedInsights(null)}
        />
      )}
    </div>
  );
}
