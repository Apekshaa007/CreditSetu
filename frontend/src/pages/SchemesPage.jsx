import { FileText, Info, Landmark } from 'lucide-react';
import { ILLUSTRATIVE_SCHEMES } from '../utils/constants.js';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

export default function SchemesPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7DF] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B5439]">
          Reference Library
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl font-medium tracking-tight text-[#173F35]">
            Government Credit Schemes
          </h1>
          <Badge variant="demo">Illustrative Guide Only</Badge>
        </div>
        <p className="mt-1.5 text-sm text-[#68736B]">
          Reference overview of public MSME credit schemes relevant to Indian micro-enterprises.
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[#E0D6C5] bg-[#F3EFE8] px-4 py-3.5 text-xs text-[#5B4730]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8A6D49]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Illustrative Demonstration Only:</strong> These cards summarize publicly known
          scheme frameworks and are <strong>not an actual eligibility decision</strong>. Verified
          rule-based eligibility checks will run in the backend policy engine in a future phase.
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
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#173F35]" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-[#4E5951]">{scheme.summary}</p>
              </div>

              <div className="rounded-lg border border-[#E5E7DF] bg-[#F8F7F1] p-3.5 text-xs">
                <p className="font-semibold text-[#173F35]">Coverage &amp; Support</p>
                <p className="mt-1 leading-relaxed text-[#4E5951]">{scheme.coverage}</p>
                <p className="mt-3 font-semibold text-[#173F35]">Collateral / Guarantee</p>
                <p className="mt-1 leading-relaxed text-[#4E5951]">{scheme.collateral}</p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#242923]">
                  <FileText className="h-3.5 w-3.5 text-[#28785B]" aria-hidden="true" />
                  Typical Documents Required
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#68736B]">
                  {scheme.typicalDocuments.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <p className="border-t border-[#E5E7DF] pt-3 text-[11px] text-[#68736B]">
                {scheme.sourceNote}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
