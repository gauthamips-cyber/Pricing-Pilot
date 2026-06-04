import React, { useState, useEffect } from "react";
import { calculateDiscountForTargetOR, calculateInsights, fmtCr } from "../data/pricing.js";

export default function TargetORModal({ row, cohorts, onClose, onApply }) {
  const [targetOR, setTargetOR] = useState("");
  const [calculatedDiscount, setCalculatedDiscount] = useState(null);
  const [insights, setInsights] = useState(null);

  useEffect(() => {
    if (!targetOR || isNaN(targetOR)) {
      setCalculatedDiscount(null);
      setInsights(null);
      return;
    }

    const orVal = parseFloat(targetOR);
    const disc = calculateDiscountForTargetOR(cohorts, row, orVal);
    
    if (disc != null) {
      setCalculatedDiscount(disc);
      const ins = calculateInsights(cohorts, row, disc);
      setInsights(ins);
    } else {
      setCalculatedDiscount(null);
      setInsights(null);
    }
  }, [targetOR, row, cohorts]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="card max-w-lg w-full bg-white p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="display text-2xl font-bold">Fix Target OR</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-900">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">Target OR (%)</label>
            <input
              type="number"
              className="w-full bg-stone-50 border border-stone-300 p-2 focus:border-red-700 outline-none mono text-sm"
              placeholder="e.g. 85.5"
              value={targetOR}
              onChange={(e) => setTargetOR(e.target.value)}
            />
          </div>

          {calculatedDiscount != null && (
            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded text-emerald-900">
              <div className="mono text-xs font-bold mb-1 uppercase tracking-wide">Required Discount</div>
              <div className="text-xl font-bold">{(calculatedDiscount * 100).toFixed(2)}%</div>
            </div>
          )}

          {insights && insights.revenueGap > 0 && (
             <div className="bg-amber-50 border border-amber-200 p-4 rounded text-amber-900 space-y-3">
               <div className="mono text-xs font-bold uppercase tracking-wide">Insights</div>
               <div className="text-sm">
                 <p>
                   By giving this discount, there is a revenue loss of <strong>{fmtCr(insights.revenueGap)}</strong>.
                 </p>
                 <p className="mt-1">
                   In order to maintain the same revenue, you should sell <strong>{Math.ceil(insights.policiesNeeded)}</strong> more policies in this cohort.
                 </p>
               </div>
               
               {insights.crossModelInsight && (
                 <div className="mt-3 pt-3 border-t border-amber-200 text-sm">
                   <p>
                     <strong>Alternative:</strong> To nullify this loss for <em>{insights.crossModelInsight.currentModel}</em>, you can reduce the discount of other <em>{insights.crossModelInsight.oem}</em> models.
                   </p>
                   <p className="mt-1">
                     Reduce their discount by <strong>{insights.crossModelInsight.requiredDiscountReduction.toFixed(2)}%</strong> (from an average of {insights.crossModelInsight.currentAvgDiscount.toFixed(2)}% down to {insights.crossModelInsight.newAvgDiscount.toFixed(2)}%).
                   </p>
                 </div>
               )}
             </div>
          )}
        </div>

        <div className="mt-8 flex justify-end gap-3">
          <button onClick={onClose} className="mono text-xs uppercase tracking-wider px-4 py-2 text-stone-500 hover:text-stone-900">
            Cancel
          </button>
          <button
            onClick={() => onApply(calculatedDiscount)}
            disabled={calculatedDiscount == null}
            className="mono text-xs uppercase tracking-wider px-4 py-2 bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
          >
            Apply Discount
          </button>
        </div>
      </div>
    </div>
  );
}
