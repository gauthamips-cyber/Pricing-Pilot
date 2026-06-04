import React from "react";
import { fmtCr } from "../data/pricing.js";

export default function RowInsightsModal({ insights, onClose }) {
  if (!insights) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="card max-w-lg w-full bg-white p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="display text-2xl font-bold">Discount Insights</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-900">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          {insights.revenueGap > 0 ? (
            <div className="bg-amber-50 border border-amber-200 p-4 rounded text-amber-900 space-y-3">
              <div className="mono text-xs font-bold uppercase tracking-wide">Insights</div>
              <div className="text-sm">
                <p>
                  By giving this discount, there is a revenue loss of <strong>{fmtCr(insights.revenueGap)}</strong>.
                </p>
                <p className="mt-1">
                  In order to maintain the same revenue, you should do <strong>{fmtCr(insights.revenueGap)}</strong> more sales which is on average <strong>{Math.ceil(insights.policiesNeeded)}</strong> more policies in this cohort.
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
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded text-emerald-900">
              <div className="mono text-xs font-bold uppercase tracking-wide">Insights</div>
              <div className="text-sm mt-2">
                {insights.revenueGap < 0 ? (
                  <p>
                    By giving this discount, which is lower than the baseline, there is a revenue <strong>gain</strong> of <strong>{fmtCr(Math.abs(insights.revenueGap))}</strong>.
                  </p>
                ) : (
                  <p>This discount matches the baseline exactly, resulting in no change in revenue.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 flex justify-end">
          <button onClick={onClose} className="mono text-xs uppercase tracking-wider px-4 py-2 bg-stone-900 text-white hover:bg-stone-800">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
