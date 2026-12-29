import { Info, Landmark, FileText } from 'lucide-react';
import { ILLUSTRATIVE_SCHEMES } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

export default function SchemesPage() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Government Credit Schemes
          </h1>
          <Badge variant="demo">Illustrative Guide Only</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Reference overview of public MSME credit schemes relevant to Indian micro-enterprises.
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
        <p>
          <strong>Illustrative Demonstration Only:</strong> These cards summarize publicly known
          scheme frameworks and are <strong>not an actual eligibility decision</strong>. Verified
          rule-based eligibility checks will run in the backend policy engine in Phase 2.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {ILLUSTRATIVE_SCHEMES.map((scheme) => (
          <Card
            key={scheme.id}
            title={scheme.shortName}
            subtitle={scheme.authority}
            action={<Badge variant="demo">Illustrative</Badge>}
            className="flex flex-col"
          >
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-slate-600">{scheme.summary}</p>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-800">Coverage & Support</p>
                <p className="mt-1 text-slate-600">{scheme.coverage}</p>
                <p className="mt-2 font-semibold text-slate-800">Collateral / Guarantee</p>
                <p className="mt-1 text-slate-600">{scheme.collateral}</p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <FileText className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Typical Documents Required
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                  {scheme.typicalDocuments.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                {scheme.sourceNote}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
