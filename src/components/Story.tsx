import { useState, useLayoutEffect, useRef } from 'react';
import type { CompanyAnalysis, DisplayUnit } from '../types/filings';
import { formatDateShort, formatInrSmart } from '../lib/formatters';

type Props = {
  data: CompanyAnalysis;
  unit: DisplayUnit;
  changeUnit: (unit: DisplayUnit) => void;
  preview: boolean;
  toggle: (value: boolean) => void;
  inspect: (id: string) => void;
};

export function Story({data, unit, changeUnit, preview, toggle, inspect}: Props) {
  const [metric, setMetric] = useState<'Revenue'|'Profit'>('Revenue');
  const [year, setYear] = useState('');
  const rows = data.financialSeries.map(p => ({
    ...p,
    Revenue: preview ? p.correctedRevenueLakhs : p.revenueLakhs,
    Profit: preview ? p.correctedProfitLakhs : p.profitLakhs
  }));
  const valid = rows.filter(r=>!r.isMissing);
  const first = valid[0], last = valid[valid.length-1];
  const selected = rows.find(p=>p.fy===year) ?? last;
  const chart = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (chart.current) chart.current.scrollLeft = chart.current.scrollWidth;
  }, [data]);
  const flagged = valid.find(p=>p.hasSuspectedUnitError);
  const previous = valid[valid.length-2];
  const values = rows.map(p=>p[metric] ?? 0);
  const floor = Math.min(0,...values);
  const range = Math.max(0,...values) - floor || 1;
  const position = (n:number) => 100*(n-floor)/range+'%';
  const amount = (n:number|null) => n == null ? '—' :
    (n<0?'−':'')+'₹'+(Math.abs(n)/(unit==='lakhs'?1:100)).toLocaleString('en-IN',{
      maximumFractionDigits:unit==='lakhs'?2:4
    })+(unit==='lakhs'?' lakh':' crore');
  const source = (id?:string) => id && <button className="source" onClick={()=>inspect(id)}>View {id} ↗</button>;
  const directors = data.directors.filter(d=>d.status==='active').map(d=>d.name);
  const returns = data.filings.filter(f=>typeof f.raw.shareholders==='number')
    .sort((a,b)=>(a.financialYear??'').localeCompare(b.financialYear??''));
  const ownership = returns[returns.length-1];
  const growth = last && (preview?last.correctedYoyRevenuePct:last.yoyRevenuePct);
  const loss = valid.filter(p=>p.Profit!=null && p.Profit<0).pop();

  return <>
    <article className="story">
      <div className="intro"><div className="dateline">{first && last ? 'FY '+first.fy+' — '+last.fy : 'Company history'}</div>
      <h1>{data.companyName}</h1>
      {last && <p className="lead">
        {first!==last && first.Revenue!=null && last.Revenue!=null &&
          <>Revenue {last.Revenue>=first.Revenue?'rose':'fell'} from {amount(first.Revenue)} to <strong>{amount(last.Revenue)}</strong>. </>}
        {last.Profit!=null && <>
          {loss && last.Profit>0 ? 'After a loss in FY '+loss.fy+', the company' : 'The company'} reported a {last.Profit<0?'loss':'profit'} of <strong>{amount(Math.abs(last.Profit))}</strong> in FY <span className="whitespace-nowrap">{last.fy}</span>.
        </>}
      </p>}
      </div>
      {selected && <figure>
        <div className="controls">
          <div>{(['Revenue','Profit'] as const).map(m=>
            <button key={m} aria-pressed={m===metric} onClick={()=>setMetric(m)}>{m}</button>)}</div>
          <select aria-label="Display unit" value={unit} onChange={e=>changeUnit(e.target.value as DisplayUnit)}>
            <option value="lakhs">₹ Lakhs</option><option value="crores">₹ Crores</option>
          </select>
        </div>
        <div className="plotScroll" ref={chart}>
          <div className="plot" style={{minWidth:rows.length*29}}>
            {[25,50,75,100].map(v=><div key={v} className="guide" style={{bottom:v+'%'}}/>)}
            <div className="axis" style={{bottom:position(0)}} />
            {rows.map(row=>{
              const value=row[metric];
              return <button key={row.fy} aria-pressed={row===selected}
                aria-label={'FY '+row.fy+', '+metric+' '+(value==null?'unavailable':amount(value))}
                onClick={()=>setYear(row.fy)} onFocus={()=>setYear(row.fy)}
                onMouseEnter={()=>setYear(row.fy)}>
                {value==null ? <span className="gapMark">Gap</span> :
                  <span className={'column '+(value<0?'loss ':'')+(row.hasSuspectedUnitError?'uncertain':'')}
                    style={{bottom:position(Math.min(0,value)),height:100*Math.abs(value)/range+'%',minHeight:value?3:0}}/>}
                <span className="tick"><span>{row.fy.slice(0,2)}</span>{row.fy.slice(2,4)}{row.hasSuspectedUnitError?'*':''}</span>
              </button>;
            })}
          </div>
        </div>
        <figcaption aria-live="polite">
          <span>FY {selected.fy} · {metric}</span>
          {selected.isMissing ? 'Accounts missing from this file' : <>
            <strong>{amount(selected[metric])}</strong>
            {selected.isRevised && 'Revised'}
            {selected.hasSuspectedUnitError && (preview?'Hypothesis':'Unit in question')}
            {source(selected.filingId)}
          </>}
        </figcaption>
        {data.missingFinancialYears.length>0 && <p className="mt-3 text-sm text-stone-600">No accounts in this file for FY {data.missingFinancialYears.join(', ')}.</p>}
      </figure>}
      {flagged && <section className="annotation">
        <h2>Why FY {flagged.fy} stands out</h2>
        <p>The accounts report {amount(flagged.revenueLakhs)} in revenue. If the figures were in crores, revenue would be {amount(flagged.correctedRevenueLakhs)}. The original accounts are needed to verify the unit. {source(flagged.filingId)}</p>
        <label><input type="checkbox" checked={preview} onChange={e=>{toggle(e.target.checked);setYear(flagged.fy)}}/> Preview the crores assumption</label>
        {previous===flagged && growth!=null && <div aria-live="polite">FY {last.fy} revenue growth is <b>{growth.toLocaleString('en-IN',{maximumFractionDigits:1})}%</b> {preview?'under this assumption':'using the filed figures'}.</div>}
      </section>}
      <section className="narrative">
        <h2>Ownership and borrowing</h2>
        {data.incorporationDate && <p>The company incorporated on {formatDateShort(data.incorporationDate)}{data.initialCapitalInr!=null && <> with {formatInrSmart(data.initialCapitalInr)} in capital</>}.
          {data.equityRoundsCount>0 && <> It raised another {formatInrSmart(data.totalEquityRaisedInr)} through share allotments.</>} {source(data.filings.find(f=>f.raw.raised_inr!=null)?.id)}</p>}
        {data.directors.filter(d=>d.status==='former').map(d=><p key={d.name}>{d.name} left the board on {formatDateShort(d.leftDate)}. {source(d.leftFilingId)}</p>)}
        {directors.length>0 && <p>The latest records list {directors.join(' and ')} as directors.
          {ownership && <> The last available return {ownership.financialYear && 'for FY '+ownership.financialYear} lists {ownership.raw.shareholders} shareholders. {source(ownership.id)}</>}</p>}
        {data.loans.map((loan,i)=><p key={i}>The company registered a {formatInrSmart(loan.amountInr)} loan from {loan.lender} on {formatDateShort(loan.registeredDate)}. {source(loan.registeredFilingId)}{' '}
          {loan.hasDateAnomaly?'The repayment date precedes registration, so the outstanding balance is unclear.':loan.repaidDate?'The recorded repayment date is '+formatDateShort(loan.repaidDate)+'.':'No repayment appears in the file.'} {source(loan.repaidFilingId)}</p>)}
      </section>
    </article>
    <div className="recordLabel">Source records</div>
  </>;
}
