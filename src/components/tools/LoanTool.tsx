import { useMemo, useState } from "react";
import { Landmark, TrendingUp } from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface LoanToolProps {
  theme: TerminalTheme;
}

function fmtMoney(v: number): string {
  return v.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtWan(v: number): string {
  return `${(v / 10000).toFixed(2)} 万`;
}

export function LoanTool({ theme }: LoanToolProps) {
  const [tab, setTab] = useState<"mortgage" | "compound">("mortgage");

  // 房贷状态
  const [loanWanInput, setLoanWanInput] = useState("200");
  const [years, setYears] = useState(30);
  const [rateInput, setRateInput] = useState("3.15");
  const [prepayMonthInput, setPrepayMonthInput] = useState("36");
  const [prepayWanInput, setPrepayWanInput] = useState("30");

  // 复利定投状态
  const [initPrincipalInput, setInitPrincipalInput] = useState("100000");
  const [monthlyInvestInput, setMonthlyInvestInput] = useState("5000");
  const [annualReturnInput, setAnnualReturnInput] = useState("8");
  const [investYears, setInvestYears] = useState(15);

  const mortgage = useMemo(() => {
    const P = Math.max(0, (Number(loanWanInput) || 0) * 10000);
    const n = Math.max(1, years * 12);
    const annualRate = Math.max(0, Number(rateInput) || 0) / 100;
    const r = annualRate / 12;

    // 等额本息
    const equalPaymentMonthly =
      r === 0
        ? P / n
        : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const equalPaymentTotal = equalPaymentMonthly * n;
    const equalPaymentInterest = Math.max(0, equalPaymentTotal - P);

    // 等额本金
    const monthlyPrincipal = P / n;
    const equalPrincipalFirst = monthlyPrincipal + P * r;
    const equalPrincipalLast = monthlyPrincipal + monthlyPrincipal * r;
    const equalPrincipalDecrease = monthlyPrincipal * r;
    const equalPrincipalInterest = ((n + 1) * P * r) / 2;
    const equalPrincipalTotal = P + equalPrincipalInterest;

    // 提前还贷模拟（基于等额本息）
    const paidMonths = Math.min(
      n - 1,
      Math.max(1, Math.floor(Number(prepayMonthInput) || 0)),
    );
    const prepayAmount = Math.max(0, (Number(prepayWanInput) || 0) * 10000);

    let remainPrincipal = P;
    for (let m = 0; m < paidMonths; m++) {
      const interest = remainPrincipal * r;
      const principalPaid = equalPaymentMonthly - interest;
      remainPrincipal = Math.max(0, remainPrincipal - principalPaid);
    }

    const remainMonthsOld = n - paidMonths;
    const oldRemainInterest = Math.max(
      0,
      equalPaymentMonthly * remainMonthsOld - remainPrincipal,
    );

    const newPrincipal = Math.max(0, remainPrincipal - prepayAmount);

    // 方式 1：月供不变，缩短年限
    let savedShortenTerm = 0;
    let newMonths = 0;
    if (newPrincipal > 0 && prepayAmount > 0) {
      if (r === 0) {
        newMonths = Math.ceil(newPrincipal / equalPaymentMonthly);
      } else if (equalPaymentMonthly > newPrincipal * r) {
        newMonths = Math.ceil(
          Math.log(equalPaymentMonthly / (equalPaymentMonthly - newPrincipal * r)) /
            Math.log(1 + r),
        );
      } else {
        newMonths = remainMonthsOld;
      }
      const newRemainInterest = Math.max(
        0,
        equalPaymentMonthly * newMonths - newPrincipal,
      );
      savedShortenTerm = Math.max(0, oldRemainInterest - newRemainInterest);
    } else if (newPrincipal === 0 && prepayAmount > 0) {
      savedShortenTerm = oldRemainInterest;
    }

    // 方式 2：年限不变，减少月供
    let newMonthlyPayment = 0;
    let savedLowerPayment = 0;
    if (newPrincipal > 0 && prepayAmount > 0) {
      newMonthlyPayment =
        r === 0
          ? newPrincipal / remainMonthsOld
          : (newPrincipal * r * Math.pow(1 + r, remainMonthsOld)) /
            (Math.pow(1 + r, remainMonthsOld) - 1);
      const newRemainInterest = Math.max(
        0,
        newMonthlyPayment * remainMonthsOld - newPrincipal,
      );
      savedLowerPayment = Math.max(0, oldRemainInterest - newRemainInterest);
    } else if (newPrincipal === 0 && prepayAmount > 0) {
      savedLowerPayment = oldRemainInterest;
    }

    return {
      P,
      equalPaymentMonthly,
      equalPaymentInterest,
      equalPaymentTotal,
      equalPrincipalFirst,
      equalPrincipalLast,
      equalPrincipalDecrease,
      equalPrincipalInterest,
      equalPrincipalTotal,
      interestDiff: Math.max(0, equalPaymentInterest - equalPrincipalInterest),
      prepay: {
        active: prepayAmount > 0 && P > 0,
        remainPrincipal,
        savedShortenTerm,
        monthsReduced: Math.max(0, remainMonthsOld - newMonths),
        savedLowerPayment,
        newMonthlyPayment,
      },
    };
  }, [loanWanInput, years, rateInput, prepayMonthInput, prepayWanInput]);

  const compound = useMemo(() => {
    const initP = Math.max(0, Number(initPrincipalInput) || 0);
    const monthly = Math.max(0, Number(monthlyInvestInput) || 0);
    const annualR = Math.max(0, Number(annualReturnInput) || 0) / 100;
    const monthlyR = annualR / 12;

    const milestones: { year: number; invested: number; total: number }[] = [];
    let balance = initP;
    let invested = initP;

    for (let y = 1; y <= investYears; y++) {
      for (let m = 0; m < 12; m++) {
        balance = balance * (1 + monthlyR) + monthly;
        invested += monthly;
      }
      milestones.push({ year: y, invested, total: balance });
    }

    const profit = Math.max(0, balance - invested);
    const roi = invested > 0 ? (profit / invested) * 100 : 0;
    return {
      total: balance,
      invested,
      profit,
      roi,
      milestones,
    };
  }, [initPrincipalInput, monthlyInvestInput, annualReturnInput, investYears]);

  return (
    <div className="space-y-3.5 text-xs">
      {/* 顶部模式切换 */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <button
          type="button"
          onClick={() => setTab("mortgage")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-semibold transition"
          style={{
            backgroundColor:
              tab === "mortgage" ? theme.ui.accentSoft : "transparent",
            color: tab === "mortgage" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <Landmark className="h-3.5 w-3.5" />
          <span>房贷 & 提前还款</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("compound")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-semibold transition"
          style={{
            backgroundColor:
              tab === "compound" ? theme.ui.accentSoft : "transparent",
            color: tab === "compound" ? theme.ui.accent : theme.ui.textMuted,
          }}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span>定投复利测算</span>
        </button>
      </div>

      {tab === "mortgage" ? (
        <>
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="opacity-70">贷款总额 (万元)</span>
                  <div className="flex gap-1">
                    {[100, 200, 300].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setLoanWanInput(String(v))}
                        className="rounded px-1 py-0.5 text-[10px] opacity-65 hover:opacity-100"
                        style={{ backgroundColor: theme.ui.surfaceBg }}
                      >
                        {v}w
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  value={loanWanInput}
                  onChange={(e) => setLoanWanInput(e.target.value)}
                  className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="opacity-70">年利率 (%)</span>
                  <div className="flex gap-1">
                    {["2.85", "3.15", "3.45"].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRateInput(r)}
                        className="rounded px-1 py-0.5 font-mono text-[10px] opacity-65 hover:opacity-100"
                        style={{ backgroundColor: theme.ui.surfaceBg }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="opacity-70">贷款年限</span>
              <div className="flex gap-1.5">
                {[10, 15, 20, 25, 30].map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYears(y)}
                    className="rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition"
                    style={{
                      backgroundColor:
                        years === y ? theme.ui.accentSoft : theme.ui.surfaceBg,
                      color: years === y ? theme.ui.accent : theme.ui.textMuted,
                      border: `1px solid ${years === y ? theme.ui.accent : theme.ui.border}`,
                    }}
                  >
                    {y} 年
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 等额本息 vs 等额本金对比 */}
          <div className="grid grid-cols-2 gap-2">
            <div
              className="space-y-1.5 rounded-xl p-3"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="font-semibold">等额本息</div>
              <div
                className="font-mono text-base font-bold tabular-nums"
                style={{ color: theme.ui.accent }}
              >
                ¥{fmtMoney(mortgage.equalPaymentMonthly)}
                <span className="ml-0.5 text-[10px] font-normal opacity-60">
                  /月
                </span>
              </div>
              <div className="space-y-0.5 pt-1 text-[10px] opacity-70">
                <div>每月还款固定不变</div>
                <div className="font-mono">
                  总利息：{fmtWan(mortgage.equalPaymentInterest)}
                </div>
                <div className="font-mono">
                  本息合计：{fmtWan(mortgage.equalPaymentTotal)}
                </div>
              </div>
            </div>

            <div
              className="space-y-1.5 rounded-xl p-3"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">等额本金</span>
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                  style={{
                    backgroundColor: "rgba(52, 211, 153, 0.14)",
                    color: "#34d399",
                  }}
                >
                  省 {fmtWan(mortgage.interestDiff)}
                </span>
              </div>
              <div
                className="font-mono text-base font-bold tabular-nums"
                style={{ color: "#34d399" }}
              >
                ¥{fmtMoney(mortgage.equalPrincipalFirst)}
                <span className="ml-0.5 text-[10px] font-normal opacity-60">
                  首月
                </span>
              </div>
              <div className="space-y-0.5 pt-1 text-[10px] opacity-70">
                <div className="font-mono">
                  每月递减 ¥{mortgage.equalPrincipalDecrease.toFixed(1)}
                </div>
                <div className="font-mono">
                  总利息：{fmtWan(mortgage.equalPrincipalInterest)}
                </div>
                <div className="font-mono">
                  末月月供：¥{fmtMoney(mortgage.equalPrincipalLast)}
                </div>
              </div>
            </div>
          </div>

          {/* 提前还贷省息模拟 */}
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="font-semibold">提前还贷省息模拟（等额本息）</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5" style={{ backgroundColor: theme.ui.surfaceBg }}>
                <span className="text-[10px] opacity-65">第几期提前还</span>
                <input
                  type="number"
                  min="1"
                  max={years * 12 - 1}
                  value={prepayMonthInput}
                  onChange={(e) => setPrepayMonthInput(e.target.value)}
                  className="w-16 bg-transparent text-right font-mono text-xs tabular-nums outline-none"
                />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5" style={{ backgroundColor: theme.ui.surfaceBg }}>
                <span className="text-[10px] opacity-65">提前还 (万元)</span>
                <input
                  type="number"
                  min="0"
                  value={prepayWanInput}
                  onChange={(e) => setPrepayWanInput(e.target.value)}
                  className="w-16 bg-transparent text-right font-mono text-xs tabular-nums outline-none"
                />
              </div>
            </div>

            {mortgage.prepay.active && (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div
                  className="rounded-lg p-2.5"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: "1px solid rgba(52, 211, 153, 0.4)",
                  }}
                >
                  <div className="text-[10px] opacity-65">方式 A · 缩短年限</div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-400">
                    省息 {fmtWan(mortgage.prepay.savedShortenTerm)}
                  </div>
                  <div className="mt-0.5 text-[10px] opacity-60">
                    少还约 {mortgage.prepay.monthsReduced} 期（{(mortgage.prepay.monthsReduced / 12).toFixed(1)} 年）
                  </div>
                </div>

                <div
                  className="rounded-lg p-2.5"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                  }}
                >
                  <div className="text-[10px] opacity-65">方式 B · 减少月供</div>
                  <div className="mt-1 font-mono text-sm font-bold" style={{ color: theme.ui.accent }}>
                    省息 {fmtWan(mortgage.prepay.savedLowerPayment)}
                  </div>
                  <div className="mt-0.5 text-[10px] opacity-60">
                    新月供 ¥{fmtMoney(mortgage.prepay.newMonthlyPayment)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        /* 定投复利测算 */
        <>
          <div
            className="space-y-2.5 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1 text-[11px] opacity-70">初始本金 (¥)</div>
                <input
                  type="number"
                  min="0"
                  value={initPrincipalInput}
                  onChange={(e) => setInitPrincipalInput(e.target.value)}
                  className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>
              <div>
                <div className="mb-1 text-[11px] opacity-70">每月定投 (¥)</div>
                <input
                  type="number"
                  min="0"
                  value={monthlyInvestInput}
                  onChange={(e) => setMonthlyInvestInput(e.target.value)}
                  className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1 text-[11px] opacity-70">预期年化收益率 (%)</div>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={annualReturnInput}
                  onChange={(e) => setAnnualReturnInput(e.target.value)}
                  className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.surfaceBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] opacity-70">
                  <span>投资年限</span>
                  <span className="font-mono font-semibold" style={{ color: theme.ui.accent }}>
                    {investYears} 年
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={40}
                  value={investYears}
                  onChange={(e) => setInvestYears(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-emerald-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div
              className="rounded-xl p-3"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="text-[11px] opacity-65">期末总资产</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                ¥{fmtMoney(compound.total)}
              </div>
              <div className="mt-0.5 font-mono text-[10px] opacity-55">
                约 {fmtWan(compound.total)}
              </div>
            </div>
            <div
              className="rounded-xl p-3"
              style={{
                backgroundColor: theme.ui.elevatedBg,
                border: `1px solid ${theme.ui.border}`,
              }}
            >
              <div className="text-[11px] opacity-65">累计复利收益</div>
              <div
                className="mt-1 font-mono text-base font-bold tabular-nums"
                style={{ color: theme.ui.accent }}
              >
                +¥{fmtMoney(compound.profit)}
              </div>
              <div className="mt-0.5 font-mono text-[10px] opacity-55">
                总投入 {fmtWan(compound.invested)} · 收益率 +{compound.roi.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* 复利增长里程碑可视化 */}
          <div
            className="space-y-2 rounded-xl p-3"
            style={{
              backgroundColor: theme.ui.elevatedBg,
              border: `1px solid ${theme.ui.border}`,
            }}
          >
            <div className="font-semibold">复利增长轨迹（本金 vs 收益）</div>
            <div className="space-y-1.5">
              {compound.milestones
                .filter(
                  (m, idx, arr) =>
                    idx === arr.length - 1 ||
                    m.year === 1 ||
                    m.year % Math.max(1, Math.ceil(investYears / 6)) === 0,
                )
                .map((m) => {
                  const maxTotal = Math.max(1, compound.total);
                  const totalPct = (m.total / maxTotal) * 100;
                  const principalPct = (m.invested / maxTotal) * 100;
                  return (
                    <div key={m.year} className="space-y-0.5 text-[10px]">
                      <div className="flex justify-between font-mono">
                        <span className="opacity-70">第 {m.year} 年</span>
                        <span>
                          {fmtWan(m.total)}{" "}
                          <span className="opacity-55">
                            (本金 {fmtWan(m.invested)})
                          </span>
                        </span>
                      </div>
                      <div
                        className="relative h-2 overflow-hidden rounded-full"
                        style={{ backgroundColor: theme.ui.surfaceBg }}
                      >
                        <div
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{
                            width: `${totalPct}%`,
                            backgroundColor: "#34d399",
                          }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{
                            width: `${principalPct}%`,
                            backgroundColor: theme.ui.accent,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
