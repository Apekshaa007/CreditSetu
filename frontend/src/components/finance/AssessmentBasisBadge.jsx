import { AlertTriangle, CheckCircle2, HelpCircle, Info } from 'lucide-react';
import Badge from '../ui/Badge.jsx';

/**
 * Consistent badge representing backend Phase 5 basis classification,
 * adjustment completeness, verification status, and non-computed statuses.
 * Never implies an explicit caller-provided value is independently verified.
 */
export default function AssessmentBasisBadge({
  basisClassification = 'unavailable',
  adjustmentCompleteness = 'not_applicable',
  isProxy = false,
  isVerified = false,
  indicativeOnly = false,
  status = 'computed',
  className = '',
}) {
  if (status === 'insufficient_data') {
    return (
      <Badge variant="neutral" className={className}>
        <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        Insufficient Data
      </Badge>
    );
  }

  if (status === 'not_applicable') {
    return (
      <Badge variant="neutral" className={className}>
        <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        Not Applicable
      </Badge>
    );
  }

  if (status === 'invalid_input') {
    return (
      <Badge variant="warning" className={className}>
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        Input Conflict
      </Badge>
    );
  }

  if (basisClassification === 'proxy' || isProxy) {
    return (
      <Badge variant="warning" className={className}>
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        Proxy — Indicative Only
      </Badge>
    );
  }

  if (basisClassification === 'adjusted') {
    if (adjustmentCompleteness === 'incomplete' || indicativeOnly) {
      return (
        <Badge variant="warning" className={className}>
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          Adjusted (Incomplete — Indicative)
        </Badge>
      );
    }
    return (
      <Badge variant="info" className={className}>
        <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
        {isVerified ? 'Adjusted (Complete, Verified)' : 'Adjusted (Complete, Unverified)'}
      </Badge>
    );
  }

  if (basisClassification === 'explicit') {
    return (
      <Badge variant={isVerified ? 'success' : 'info'} className={className}>
        {isVerified ? (
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        ) : (
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
        )}
        {isVerified ? 'Explicit (Verified)' : 'Explicit (Unverified)'}
      </Badge>
    );
  }

  return (
    <Badge variant="neutral" className={className}>
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      Unavailable
    </Badge>
  );
}
