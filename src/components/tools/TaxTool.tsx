import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { TerminalTheme } from "../../types/terminal";

interface TaxToolProps {
  theme: TerminalTheme;
}

interface TaxBracket {
  limit: number;
  rate: number;
  quick: number;
}

// 中国现行综合所得年度 7 级超额累进税率表
const ANNUAL_BRACKETS: TaxBracket[] = [
  { limit: 36000, rate: 0.03, quick: 0 },
  { limit: 144000, rate: 0.1, quick: 2520 },
  { limit: 300000, rate: 0.2, quick: 16920 },
  { limit: 420000, rate: 0.25, quick: 31920 },
  { limit: 660000, rate: 0.3, quick: 52920 },
  { limit: 960000, rate: 0.35, quick: 85920 },
  { limit: Infinity, rate: 0.45, quick: 181920 },
];

// 全年一次性奖金单独计税月度换算表
const BONUS_MONTHLY_BRACKETS: TaxBracket[] = [
  { limit: 3000, rate: 0.03, quick: 0 },
  { limit: 12000, rate: 0.1, quick: 210 },
  { limit: 25000, rate: 0.2, quick: 1410 },
  { limit: 35000, rate: 0.25, quick: 2660 },
  { limit: 55000, rate: 0.3, quick: 4410 },
  { limit: 80000, rate: 0.35, quick: 7160 },
  { limit: Infinity, rate: 0.45, quick: 15160 },
];

function calcAnnualTax(taxable: number): { tax: number; rate: number } {
  if (taxable <= 0) return { tax: 0, rate: 0 };
  const b = ANNUAL_BRACKETS.find((x) => taxable <= x.limit) ?? ANNUAL_BRACKETS[ANNUAL_BRACKETS.length - 1];
  return {
    tax: Math.max(0, taxable * b.rate - b.quick),
    rate: b.rate,
  };
}

function calcBonusSeparateTax(bonus: number): { tax: number; rate: number } {
  if (bonus <= 0) return { tax: 0, rate: 0 };
  const monthlyAvg = bonus / 12;
  const b =
    BONUS_MONTHLY_BRACKETS.find((x) => monthlyAvg <= x.limit) ??
    BONUS_MONTHLY_BRACKETS[BONUS_MONTHLY_BRACKETS.length - 1];
  return {
    tax: Math.max(0, bonus * b.rate - b.quick),
    rate: b.rate,
  };
}

function fmtMoney(val: number): string {
  return val.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type HousingMode = "none" | "loan" | "rent1500" | "rent1100";
type ElderlyMode = "none" | "only" | "shared";

export function TaxTool({ theme }: TaxToolProps) {
  const [monthlySalaryInput, setMonthlySalaryInput] = useState("25000");
  const [bonusInput, setBonusInput] = useState("50000");

  // 五险一金模式：按比例 / 自定义月扣除额
  const [insuranceMode, setInsuranceMode] = useState<"rate" | "custom">("rate");
  const [housingFundRate, setHousingFundRate] = useState<number>(12);
  const [socialCapInput, setSocialCapInput] = useState("36549");
  const [customInsuranceInput, setCustomInsuranceInput] = useState("5000");

  // 专项附加扣除快捷项
  const [childCount, setChildCount] = useState(0);
  const [infantCount, setInfantCount] = useState(0);
  const [elderlyMode, setElderlyMode] = useState<ElderlyMode>("none");
  const [housingMode, setHousingMode] = useState<HousingMode>("rent1500");
  const [continuingEdu, setContinuingEdu] = useState(false);
  const [extraDeductionInput, setExtraDeductionInput] = useState("0");

  const [showMonthlyTable, setShowMonthlyTable] = useState(true);
  const [copied, setCopied] = useState(false);

  const monthlySalary = Math.max(0, Number(monthlySalaryInput) || 0);
  const bonus = Math.max(0, Number(bonusInput) || 0);
  const socialCap = Math.max(0, Number(socialCapInput) || 0);
  const extraDeduction = Math.max(0, Number(extraDeductionInput) || 0);

  // 计算每月五险一金个人缴纳（养老 8% + 医疗 2% + 失业 0.5% = 10.5% + 公积金）
  const monthlyInsurance = useMemo(() => {
    if (insuranceMode === "custom") {
      return Math.max(0, Number(customInsuranceInput) || 0);
    }
    const base = socialCap > 0 ? Math.min(monthlySalary, socialCap) : monthlySalary;
    const socialPersonal = base * 0.105;
    const housingPersonal = base * (housingFundRate / 100);
    return socialPersonal + housingPersonal;
  }, [insuranceMode, customInsuranceInput, monthlySalary, socialCap, housingFundRate]);

  // 专项附加扣除月度合计
  const specialDeduction = useMemo(() => {
    let total = childCount * 2000 + infantCount * 2000 + extraDeduction;
    if (elderlyMode === "only") total += 3000;
    else if (elderlyMode === "shared") total += 1500;
    if (housingMode === "loan") total += 1000;
    else if (housingMode === "rent1500") total += 1500;
    else if (housingMode === "rent1100") total += 1100;
    if (continuingEdu) total += 400;
    return total;
  }, [childCount, infantCount, elderlyMode, housingMode, continuingEdu, extraDeduction]);

  // 1~12 月累计预扣法逐月明细 + 年度汇总 + 年终奖方案对比
  const calc = useMemo(() => {
    const months: {
      month: number;
      gross: number;
      insurance: number;
      cumTaxable: number;
      rate: number;
      jumped: boolean;
      tax: number;
      net: number;
    }[] = [];

    let cumTaxPaid = 0;
    let prevRate = 0;

    for (let m = 1; m <= 12; m++) {
      const cumGross = monthlySalary * m;
      const cumThreshold = 5000 * m;
      const cumInsurance = monthlyInsurance * m;
      const cumSpecial = specialDeduction * m;
      const cumTaxable = Math.max(0, cumGross - cumThreshold - cumInsurance - cumSpecial);
      const { tax: cumTaxDue, rate } = calcAnnualTax(cumTaxable);
      const monthTax = Math.max(0, cumTaxDue - cumTaxPaid);
      cumTaxPaid += monthTax;
      const net = Math.max(0, monthlySalary - monthlyInsurance - monthTax);
      const jumped = m > 1 && rate > prevRate && monthTax > 0;
      prevRate = rate;

      months.push({
        month: m,
        gross: monthlySalary,
        insurance: monthlyInsurance,
        cumTaxable,
        rate,
        jumped,
        tax: monthTax,
        net,
      });
    }

    const annualSalaryGross = monthlySalary * 12;
    const annualInsurance = monthlyInsurance * 12;
    const annualSalaryTax = cumTaxPaid;
    const annualSalaryTaxable = Math.max(
      0,
      annualSalaryGross - 60000 - annualInsurance - specialDeduction * 12,
    );

    // 方案 1：年终奖单独计税
    const bonusSeparate = calcBonusSeparateTax(bonus);
    const totalTaxSeparate = annualSalaryTax + bonusSeparate.tax;

    // 方案 2：年终奖并入综合所得
    const combinedTaxable = Math.max(
      0,
      annualSalaryGross + bonus - 60000 - annualInsurance - specialDeduction * 12,
    );
    const combinedResult = calcAnnualTax(combinedTaxable);
    const totalTaxCombined = combinedResult.tax;

    const recommendSeparate = totalTaxSeparate <= totalTaxCombined;
    const bestTotalTax = Math.min(totalTaxSeparate, totalTaxCombined);
    const taxDiff = Math.abs(totalTaxSeparate - totalTaxCombined);

    const totalGross = annualSalaryGross + bonus;
    const totalNet = Math.max(0, totalGross - annualInsurance - bestTotalTax);
    const effectiveTaxRate = totalGross > 0 ? (bestTotalTax / totalGross) * 100 : 0;

    return {
      months,
      annualSalaryGross,
      annualInsurance,
      annualSalaryTax,
      annualSalaryTaxable,
      bonusSeparateTax: bonusSeparate.tax,
      bonusSeparateRate: bonusSeparate.rate,
      totalTaxSeparate,
      totalTaxCombined,
      recommendSeparate,
      bestTotalTax,
      taxDiff,
      totalGross,
      totalNet,
      effectiveTaxRate,
      avgMonthlyNet: (annualSalaryGross - annualInsurance - annualSalaryTax) / 12,
    };
  }, [monthlySalary, monthlyInsurance, specialDeduction, bonus]);

  const copySummary = () => {
    const lines = [
      `税前月薪：¥${fmtMoney(monthlySalary)} | 年终奖：¥${fmtMoney(bonus)}`,
      `月五险一金个人：¥${fmtMoney(monthlyInsurance)} | 专项附加扣除：¥${fmtMoney(specialDeduction)}/月`,
      `年度税前总计：¥${fmtMoney(calc.totalGross)}`,
      `最优年度总个税：¥${fmtMoney(calc.bestTotalTax)}（综合税负 ${calc.effectiveTaxRate.toFixed(2)}%）`,
      `年度预计总到手：¥${fmtMoney(calc.totalNet)}（工资月均到手 ¥${fmtMoney(calc.avgMonthlyNet)}）`,
      bonus > 0
        ? `年终奖建议：${calc.recommendSeparate ? "单独计税" : "并入综合所得"}（可省 ¥${fmtMoney(calc.taxDiff)}）`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    void navigator.clipboard.writeText(lines);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* 薪资与年终奖输入卡 */}
      <div
        className="space-y-3 rounded-xl p-3"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium opacity-75">税前月薪 (¥)</span>
              <div className="flex gap-1">
                {[15000, 25000, 40000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMonthlySalaryInput(String(v))}
                    className="rounded px-1 py-0.5 text-[10px] opacity-65 transition hover:opacity-100"
                    style={{ backgroundColor: theme.ui.surfaceBg }}
                  >
                    {v / 1000}k
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="0"
              value={monthlySalaryInput}
              onChange={(e) => setMonthlySalaryInput(e.target.value)}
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
              <span className="font-medium opacity-75">年终奖 (¥)</span>
              <div className="flex gap-1">
                {[0, 1, 2, 3].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBonusInput(String(monthlySalary * m))}
                    className="rounded px-1 py-0.5 text-[10px] opacity-65 transition hover:opacity-100"
                    style={{ backgroundColor: theme.ui.surfaceBg }}
                  >
                    {m === 0 ? "无" : `${m}薪`}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="0"
              value={bonusInput}
              onChange={(e) => setBonusInput(e.target.value)}
              className="w-full rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums outline-none"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${theme.ui.border}`,
                color: theme.ui.textPrimary,
              }}
            />
          </div>
        </div>

        {/* 五险一金个人缴纳 */}
        <div
          className="space-y-2 rounded-lg p-2.5"
          style={{
            backgroundColor: theme.ui.surfaceBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium opacity-80">
              五险一金个人月扣：
              <span className="ml-1 font-mono font-semibold tabular-nums" style={{ color: theme.ui.accent }}>
                ¥{fmtMoney(monthlyInsurance)}
              </span>
            </span>
            <div className="flex gap-1">
              {(["rate", "custom"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setInsuranceMode(m)}
                  className="rounded px-2 py-0.5 text-[10px] font-medium transition"
                  style={{
                    backgroundColor:
                      insuranceMode === m ? theme.ui.accentSoft : theme.ui.elevatedBg,
                    color:
                      insuranceMode === m ? theme.ui.accent : theme.ui.textMuted,
                  }}
                >
                  {m === "rate" ? "按比例" : "自定义金额"}
                </button>
              ))}
            </div>
          </div>

          {insuranceMode === "rate" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                <span className="opacity-60">社保10.5% + 公积金:</span>
                {[5, 7, 8, 10, 12].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setHousingFundRate(r)}
                    className="rounded px-1.5 py-0.5 font-mono text-[10px] transition"
                    style={{
                      backgroundColor:
                        housingFundRate === r ? theme.ui.accentSoft : theme.ui.elevatedBg,
                      color:
                        housingFundRate === r ? theme.ui.accent : theme.ui.textMuted,
                    }}
                  >
                    {r}%
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] opacity-55">基数上限</span>
                <input
                  type="number"
                  min="0"
                  value={socialCapInput}
                  onChange={(e) => setSocialCapInput(e.target.value)}
                  className="w-20 rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums outline-none"
                  style={{
                    backgroundColor: theme.ui.elevatedBg,
                    border: `1px solid ${theme.ui.border}`,
                    color: theme.ui.textPrimary,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[11px] opacity-65">每月个人实缴五险一金 (¥)</span>
              <input
                type="number"
                min="0"
                value={customInsuranceInput}
                onChange={(e) => setCustomInsuranceInput(e.target.value)}
                className="w-28 rounded px-2 py-1 font-mono text-xs tabular-nums outline-none"
                style={{
                  backgroundColor: theme.ui.elevatedBg,
                  border: `1px solid ${theme.ui.border}`,
                  color: theme.ui.textPrimary,
                }}
              />
            </div>
          )}
        </div>

        {/* 专项附加扣除快捷勾选 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium opacity-75">
              专项附加扣除（合计{" "}
              <span className="font-mono font-semibold tabular-nums" style={{ color: theme.ui.accent }}>
                ¥{specialDeduction.toLocaleString("zh-CN")}/月
              </span>
              ）
            </span>
            <span className="text-[10px] opacity-50">起征点 ¥5,000/月</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setHousingMode((v) => (v === "rent1500" ? "none" : "rent1500"))}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  housingMode === "rent1500" ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color:
                  housingMode === "rent1500" ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${housingMode === "rent1500" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              租房·一线 ¥1500
            </button>
            <button
              type="button"
              onClick={() => setHousingMode((v) => (v === "rent1100" ? "none" : "rent1100"))}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  housingMode === "rent1100" ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color:
                  housingMode === "rent1100" ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${housingMode === "rent1100" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              租房·省会 ¥1100
            </button>
            <button
              type="button"
              onClick={() => setHousingMode((v) => (v === "loan" ? "none" : "loan"))}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  housingMode === "loan" ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color:
                  housingMode === "loan" ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${housingMode === "loan" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              首套房贷 ¥1000
            </button>
            <button
              type="button"
              onClick={() =>
                setElderlyMode((v) =>
                  v === "none" ? "only" : v === "only" ? "shared" : "none",
                )
              }
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  elderlyMode !== "none" ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color:
                  elderlyMode !== "none" ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${elderlyMode !== "none" ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              {elderlyMode === "only"
                ? "赡养·独生 ¥3000"
                : elderlyMode === "shared"
                  ? "赡养·非独生 ¥1500"
                  : "赡养老人"}
            </button>
            <button
              type="button"
              onClick={() => setChildCount((c) => (c + 1) % 4)}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  childCount > 0 ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color: childCount > 0 ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${childCount > 0 ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              子女教育{childCount > 0 ? ` ×${childCount} (¥${childCount * 2000})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setInfantCount((c) => (c + 1) % 3)}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor:
                  infantCount > 0 ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color: infantCount > 0 ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${infantCount > 0 ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              婴幼儿照护{infantCount > 0 ? ` ×${infantCount}` : ""}
            </button>
            <button
              type="button"
              onClick={() => setContinuingEdu((v) => !v)}
              className="rounded-md px-2 py-1 text-[11px] transition"
              style={{
                backgroundColor: continuingEdu ? theme.ui.accentSoft : theme.ui.surfaceBg,
                color: continuingEdu ? theme.ui.accent : theme.ui.textMuted,
                border: `1px solid ${continuingEdu ? theme.ui.accent : theme.ui.border}`,
              }}
            >
              继续教育 ¥400
            </button>
            <div className="inline-flex items-center gap-1 rounded-md px-2 py-0.5" style={{ backgroundColor: theme.ui.surfaceBg, border: `1px solid ${theme.ui.border}` }}>
              <span className="text-[10px] opacity-60">其他</span>
              <input
                type="number"
                min="0"
                value={extraDeductionInput}
                onChange={(e) => setExtraDeductionInput(e.target.value)}
                className="w-14 bg-transparent font-mono text-[11px] tabular-nums outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 年度汇总 4 宫格 */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className="rounded-xl p-3"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center justify-between text-[11px] opacity-65">
            <span>年度预计总到手</span>
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition hover:bg-white/10"
              style={{ color: theme.ui.accent }}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "已复制" : "复制"}
            </button>
          </div>
          <div
            className="mt-1 font-mono text-base font-bold tabular-nums"
            style={{ color: "#34d399" }}
          >
            ¥{fmtMoney(calc.totalNet)}
          </div>
          <div className="mt-0.5 text-[10px] opacity-55">
            税前总计 ¥{fmtMoney(calc.totalGross)}
          </div>
        </div>

        <div
          className="rounded-xl p-3"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="text-[11px] opacity-65">最优年度总个税</div>
          <div
            className="mt-1 font-mono text-base font-bold tabular-nums"
            style={{ color: "#fbbf24" }}
          >
            ¥{fmtMoney(calc.bestTotalTax)}
          </div>
          <div className="mt-0.5 text-[10px] opacity-55">
            综合实际税负 {calc.effectiveTaxRate.toFixed(2)}%
          </div>
        </div>

        <div
          className="rounded-xl px-3 py-2.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="text-[11px] opacity-65">工资月均实发</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
            ¥{fmtMoney(calc.avgMonthlyNet)}
          </div>
        </div>

        <div
          className="rounded-xl px-3 py-2.5"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="text-[11px] opacity-65">全年五险一金个人</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
            ¥{fmtMoney(calc.annualInsurance)}
          </div>
        </div>
      </div>

      {/* 年终奖单独计税 vs 并入综合所得对比 */}
      {bonus > 0 && (
        <div
          className="space-y-2 rounded-xl p-3"
          style={{
            backgroundColor: theme.ui.elevatedBg,
            border: `1px solid ${theme.ui.border}`,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
              <span>年终奖计税方式对比</span>
            </div>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: "rgba(52, 211, 153, 0.14)",
                color: "#34d399",
              }}
            >
              {calc.taxDiff < 0.01
                ? "两种方案税额一致"
                : `推荐${calc.recommendSeparate ? "单独计税" : "并入综合所得"} · 省 ¥${fmtMoney(calc.taxDiff)}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div
              className="rounded-lg p-2.5"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${calc.recommendSeparate ? "#34d399" : theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium">单独计税</span>
                <span className="font-mono text-[10px] opacity-60">
                  档位 {(calc.bonusSeparateRate * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1 font-mono text-xs font-semibold tabular-nums">
                全年总税 ¥{fmtMoney(calc.totalTaxSeparate)}
              </div>
              <div className="mt-0.5 text-[10px] opacity-60">
                年终奖到手 ¥{fmtMoney(bonus - calc.bonusSeparateTax)}
              </div>
            </div>

            <div
              className="rounded-lg p-2.5"
              style={{
                backgroundColor: theme.ui.surfaceBg,
                border: `1px solid ${!calc.recommendSeparate ? "#34d399" : theme.ui.border}`,
              }}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium">并入综合所得</span>
                <span className="font-mono text-[10px] opacity-60">年度汇算</span>
              </div>
              <div className="mt-1 font-mono text-xs font-semibold tabular-nums">
                全年总税 ¥{fmtMoney(calc.totalTaxCombined)}
              </div>
              <div className="mt-0.5 text-[10px] opacity-60">
                年终奖多缴 ¥{fmtMoney(Math.max(0, calc.totalTaxCombined - calc.annualSalaryTax))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1~12 月累计预扣逐月明细表 */}
      <div
        className="overflow-hidden rounded-xl"
        style={{
          backgroundColor: theme.ui.elevatedBg,
          border: `1px solid ${theme.ui.border}`,
        }}
      >
        <button
          type="button"
          onClick={() => setShowMonthlyTable((v) => !v)}
          className="flex w-full items-center justify-between px-3 py-2.5 text-left transition hover:bg-white/5"
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <TrendingUp className="h-3.5 w-3.5" style={{ color: theme.ui.accent }} />
            <span>1~12 月累计预扣明细（不含年终奖）</span>
          </span>
          {showMonthlyTable ? (
            <ChevronUp className="h-3.5 w-3.5 opacity-60" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          )}
        </button>

        {showMonthlyTable && (
          <div className="overflow-x-auto border-t" style={{ borderColor: theme.ui.border }}>
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr
                  className="text-left opacity-60"
                  style={{ backgroundColor: theme.ui.surfaceBg }}
                >
                  <th className="px-2.5 py-1.5 font-medium">月份</th>
                  <th className="px-2 py-1.5 text-right font-medium">税率</th>
                  <th className="px-2 py-1.5 text-right font-medium">当月个税</th>
                  <th className="px-2.5 py-1.5 text-right font-medium">实发到手</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono tabular-nums" style={{ borderColor: theme.ui.border }}>
                {calc.months.map((row) => (
                  <tr
                    key={row.month}
                    className="transition hover:bg-white/5"
                    style={{
                      backgroundColor: row.jumped
                        ? "rgba(251, 191, 36, 0.07)"
                        : "transparent",
                    }}
                  >
                    <td className="px-2.5 py-1.5 font-sans">
                      <span>{row.month} 月</span>
                      {row.jumped && (
                        <span
                          className="ml-1.5 rounded px-1 py-0.5 text-[9px] font-medium"
                          style={{
                            backgroundColor: "rgba(251, 191, 36, 0.18)",
                            color: "#fbbf24",
                          }}
                        >
                          跳档
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right opacity-75">
                      {(row.rate * 100).toFixed(0)}%
                    </td>
                    <td className="px-2 py-1.5 text-right" style={{ color: "#fbbf24" }}>
                      {fmtMoney(row.tax)}
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-semibold" style={{ color: "#34d399" }}>
                      {fmtMoney(row.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="text-[10px] leading-relaxed opacity-50">
        说明：按中国大陆现行个人所得税法（综合所得累计预扣法、起征点 5,000 元/月）估算；各城市社保医保基数上下限与补充公积金存在细微差异，实际金额以工资单及个税 App 汇算为准。
      </div>
    </div>
  );
}
