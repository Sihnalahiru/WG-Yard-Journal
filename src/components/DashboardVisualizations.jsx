import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Building2, ShieldCheck } from 'lucide-react';
import { getOrderExpiryInfo, getPendingSubOptionsCount } from '../data/initialData.js';

export default function DashboardVisualizations({
  records,
  filterTab,
  onSelectFilter
}) {
  const safeRecords = Array.isArray(records) ? records.filter(Boolean) : [];
  const total = safeRecords.length || 1;

  // Order Status Counts
  let activeCount = 0;
  let expiredCount = 0;
  let canceledCount = 0;
  let expiringSoonCount = 0;

  // Action Type Counts
  let seizedCount = 0;
  let handoverCount = 0;
  let orderIssuedCount = 0;

  // Yard Counts
  let kurunegalaCount = 0;
  let homagamaCount = 0;
  let offsiteCount = 0;
  let notInYardCount = 0;

  // Payment & Audit Sums
  let completeAuditCount = 0;
  let pendingAuditCount = 0;
  let seizingFeeTotal = 0;
  let transportFeeTotal = 0;

  const branchMap = {};

  safeRecords.forEach((r) => {
    const expiry = getOrderExpiryInfo(r.orderPrintDate, r.status, r.orderCancelDate);
    if (expiry.status === 'ACTIVE') {
      activeCount++;
      if (expiry.isExpiringSoon) expiringSoonCount++;
    } else if (expiry.status === 'CANCELED') {
      canceledCount++;
    } else {
      expiredCount++;
    }

    if (r.actionType === 'Seized') seizedCount++;
    else if (r.actionType === 'Handover') handoverCount++;
    else orderIssuedCount++;

    if (r.yardLocation === 'Kurunegala Yard') kurunegalaCount++;
    else if (r.yardLocation === 'Homagama Yard') homagamaCount++;
    else if (r.yardLocation === 'Offsite') offsiteCount++;
    else notInYardCount++;

    if (getPendingSubOptionsCount(r) === 0) completeAuditCount++;
    else pendingAuditCount++;

    const amt = parseFloat(String(r.chargeAmount || '0').replace(/,/g, '')) || 0;
    if (r.chargeType === 'Transport Charge') transportFeeTotal += amt;
    else seizingFeeTotal += amt;

    if (r.handOverBranch && String(r.handOverBranch).trim()) {
      const bName = String(r.handOverBranch).trim();
      branchMap[bName] = (branchMap[bName] || 0) + 1;
    }
  });

  const topBranches = Object.entries(branchMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  // Donut Geometry (r = 46, circumference = 289.03)
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const activeLen = (activeCount / total) * circumference;
  const expiredLen = (expiredCount / total) * circumference;
  const canceledLen = (canceledCount / total) * circumference;

  const auditPct = safeRecords.length > 0 ? Math.round((completeAuditCount / safeRecords.length) * 100) : 0;
  const auditRingLen = (auditPct / 100) * circumference;

  const totalFees = seizingFeeTotal + transportFeeTotal || 1;
  const seizingFeePct = Math.round((seizingFeeTotal / totalFees) * 100);
  const transportFeePct = 100 - seizingFeePct;

  const yardBars = [
    { key: 'kurunegala', label: 'Kurunegala Yard', count: kurunegalaCount, color: 'bg-[#8B151B]' },
    { key: 'homagama', label: 'Homagama Yard', count: homagamaCount, color: 'bg-slate-800' },
    { key: 'offsite', label: 'Offsite Branches', count: offsiteCount, color: 'bg-sky-600' },
    { key: 'all', label: 'Not In Yard', count: notInYardCount, color: 'bg-slate-400' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 1. Order Status Donut & Action Breakdown */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Order Lifecycle Breakdown</h3>
            <p className="text-xs text-slate-500">14-day validity &amp; entry method split</p>
          </div>
        </div>

        <div className="flex items-center gap-5">
          {/* SVG Donut Chart */}
          <div className="relative w-28 h-28 shrink-0">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="14"
              />
              {activeCount > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="14"
                  strokeDasharray={`${activeLen} ${circumference}`}
                  strokeDashoffset={0}
                />
              )}
              {expiredCount > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="14"
                  strokeDasharray={`${expiredLen} ${circumference}`}
                  strokeDashoffset={-activeLen}
                />
              )}
              {canceledCount > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="14"
                  strokeDasharray={`${canceledLen} ${circumference}`}
                  strokeDashoffset={-(activeLen + expiredLen)}
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                {safeRecords.length}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">Records</span>
            </div>
          </div>

          {/* Interactive Legend */}
          <div className="flex-1 space-y-2 text-xs">
            <button
              type="button"
              onClick={() => onSelectFilter(filterTab === 'active' ? 'all' : 'active')}
              className="w-full flex items-center justify-between py-1 px-2 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Active
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {activeCount} <span className="text-slate-400 font-normal">({Math.round((activeCount / total) * 100)}%)</span>
              </span>
            </button>

            <div className="w-full flex items-center justify-between py-1 px-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                <AlertTriangle className="w-3.5 h-3.5" /> Expired
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {expiredCount} <span className="text-slate-400 font-normal">({Math.round((expiredCount / total) * 100)}%)</span>
              </span>
            </div>

            <div className="w-full flex items-center justify-between py-1 px-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                <XCircle className="w-3.5 h-3.5" /> Canceled
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {canceledCount}
              </span>
            </div>
          </div>
        </div>

        {/* Action Split Footer */}
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <div className="font-mono font-bold text-slate-900 tabular-nums">{orderIssuedCount}</div>
            <div className="text-slate-500 truncate">Order Issued</div>
          </div>
          <div className="bg-slate-50 rounded-lg py-1.5 px-2">
            <div className="font-mono font-bold text-[#8B151B] tabular-nums">{seizedCount}</div>
            <div className="text-slate-500 truncate">Seized</div>
          </div>
          <button
            type="button"
            onClick={() => onSelectFilter(filterTab === 'handover' ? 'all' : 'handover')}
            className="bg-slate-50 hover:bg-sky-50 rounded-lg py-1.5 px-2 transition-colors"
          >
            <div className="font-mono font-bold text-sky-700 tabular-nums">{handoverCount}</div>
            <div className="text-slate-500 truncate">Handover</div>
          </button>
        </div>
      </div>

      {/* 2. Yard Occupancy & Top Branch Bar Chart */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Yard &amp; Branch Distribution</h3>
            <p className="text-xs text-slate-500">Click any yard bar to filter ledger</p>
          </div>
          <Building2 className="w-4 h-4 text-slate-400" />
        </div>

        <div className="space-y-2.5">
          {yardBars.map((bar) => {
            const pct = Math.round((bar.count / total) * 100);
            return (
              <button
                key={bar.label}
                type="button"
                onClick={() => onSelectFilter(filterTab === bar.key ? 'all' : bar.key)}
                className="w-full text-left group"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700 group-hover:text-[#8B151B] transition-colors">
                    {bar.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-800 font-semibold">
                    {bar.count} <span className="text-slate-400 font-normal">({pct}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`${bar.color} h-full rounded-full transition-all`} style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>

        {topBranches.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Top Handover Branches</div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700 tabular-nums">
              {topBranches.map(([branch, count]) => (
                <span key={branch}>
                  {branch}: <strong className="font-mono text-slate-900">{count}</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. Audit Readiness Ring & Fee Split */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Audit &amp; Fee Allocation</h3>
            <p className="text-xs text-slate-500">Sub-option completion &amp; charge totals</p>
          </div>
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
        </div>

        <div className="flex items-center gap-4">
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              <circle cx="60" cy="60" r={radius} fill="none" stroke="#fef3c7" strokeWidth="14" />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#059669"
                strokeWidth="14"
                strokeDasharray={`${auditRingLen} ${circumference}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">{auditPct}%</span>
              <span className="text-[10px] text-slate-400 font-semibold">Audited</span>
            </div>
          </div>

          <div className="flex-1 space-y-2 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Complete Records</span>
              <strong className="font-mono text-emerald-700">{completeAuditCount}</strong>
            </div>
            <button
              type="button"
              onClick={() => onSelectFilter(filterTab === 'pending' ? 'all' : 'pending')}
              className="w-full flex justify-between hover:underline"
            >
              <span className="text-slate-600 font-medium">Pending Audit</span>
              <strong className="font-mono text-amber-700">{pendingAuditCount}</strong>
            </button>
            {expiringSoonCount > 0 && (
              <button
                type="button"
                onClick={() => onSelectFilter(filterTab === 'expiring' ? 'all' : 'expiring')}
                className="w-full flex justify-between hover:underline"
              >
                <span className="text-slate-600 font-medium">Expiring &lt;=3d</span>
                <strong className="font-mono text-rose-700">{expiringSoonCount}</strong>
              </button>
            )}
          </div>
        </div>

        {/* Fee Value Stacked Bar */}
        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
          <div className="flex justify-between text-[11px] font-semibold">
            <span className="text-[#8B151B] font-mono tabular-nums">
              Seizing: Rs. {seizingFeeTotal.toLocaleString()}
            </span>
            <span className="text-sky-700 font-mono tabular-nums">
              Transport: Rs. {transportFeeTotal.toLocaleString()}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
            <div className="bg-[#8B151B] h-full" style={{ width: `${seizingFeePct}%` }} />
            <div className="bg-sky-600 h-full" style={{ width: `${transportFeePct}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
