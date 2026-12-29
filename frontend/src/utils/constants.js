export const PERSONAS = [
  {
    id: 'tailor',
    label: 'Tailor / Garment Unit',
    sector: 'Textiles & Apparel',
    description: 'Bespoke tailoring, boutique stitching, or small garment job-work unit.',
  },
  {
    id: 'fabricator',
    label: 'Metal / Grill Fabricator',
    sector: 'Manufacturing & Metalwork',
    description: 'Welding, steel gates, shutters, trusses, and custom fabrication workshop.',
  },
  {
    id: 'dairy',
    label: 'Dairy Business Owner',
    sector: 'Dairy & Allied Agriculture',
    description: 'Milk collection, cattle rearing, chilling, or local dairy product supply.',
  },
];

export const BUSINESS_TYPES = [
  { value: 'sole_proprietorship', label: 'Sole Proprietorship' },
  { value: 'partnership', label: 'Partnership Firm' },
  { value: 'llp', label: 'Limited Liability Partnership (LLP)' },
  { value: 'private_limited', label: 'Private Limited Company' },
  { value: 'shg_cooperative', label: 'SHG / Cooperative Society' },
  { value: 'unregistered_micro', label: 'Informal / Micro Enterprise' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Gujarat',
  'Haryana',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const PERIOD_TYPES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annual', label: 'Annual' },
  { value: 'custom', label: 'Custom Period' },
];

export const SOURCE_TYPES = [
  { value: 'self_declared', label: 'Self-Declared Entry' },
  { value: 'bank_statement', label: 'Bank Passbook / Statement' },
  { value: 'upi_ledger', label: 'UPI / Digital Payment Ledger' },
  { value: 'gst_return', label: 'GST Return Summary' },
  { value: 'bhashini_voice', label: 'BHASHINI Voice Transcript' },
];

export const CONSENT_TYPES = [
  {
    id: 'data_processing',
    title: 'Core Business & Financial Data Processing',
    purpose:
      'Allows CreditSetu to store and process your business profile and financial records for credit-readiness preparation.',
    scope: 'Business profile, financial records, and debt obligations',
    policy_version: 'v1.0',
  },
  {
    id: 'credit_dossier_sharing',
    title: 'Credit Dossier Preparation & Sharing',
    purpose:
      'Permits structuring your verified business and cash-flow summary into an appraisal dossier when sharing features are enabled.',
    scope: 'Structured business summary, financial ratios, and registration IDs',
    policy_version: 'v1.0',
  },
  {
    id: 'bank_appraisal_sharing',
    title: 'Bank & NBFC Appraisal Sharing',
    purpose:
      'Authorizes sharing your credit appraisal summary with participating lending institutions upon your explicit request.',
    scope: 'Appraisal dossier and supporting financial summaries',
    policy_version: 'v1.0',
  },
  {
    id: 'voice_transcription',
    title: 'Voice Transcript Structuring (BHASHINI)',
    purpose:
      'Allows speech-to-text transcription and structured extraction of spoken business and financial entries.',
    scope: 'Voice audio transcripts and extracted form fields',
    policy_version: 'v1.0',
  },
];

export const ILLUSTRATIVE_SCHEMES = [
  {
    id: 'pmmy-mudra',
    name: 'Pradhan Mantri MUDRA Yojana (PMMY)',
    shortName: 'PMMY / MUDRA',
    authority: 'Ministry of Finance, Govt. of India',
    coverage: 'Loans up to ₹10 Lakh (Shishu: up to ₹50,000; Kishore: ₹50,001–₹5 Lakh; Tarun: ₹5–₹10 Lakh)',
    collateral: 'Collateral-free for micro & small non-farm income-generating enterprises',
    summary:
      'Supports micro-enterprises in manufacturing, trading, services, and allied agriculture activities with working capital or equipment term loans.',
    typicalDocuments: [
      'Identity & Address Proof (Aadhaar / Voter ID / PAN)',
      'Udyam Registration Certificate (if available)',
      '6-month Bank Statement or Cash-Flow Ledger',
      'Equipment / Machinery Quotation (for term loan)',
    ],
    sourceNote: 'Illustrative summary based on public PMMY guidelines (mudra.org.in).',
  },
  {
    id: 'cgtmse',
    name: 'Credit Guarantee Fund Trust for Micro and Small Enterprises',
    shortName: 'CGTMSE',
    authority: 'Ministry of MSME & SIDBI',
    coverage: 'Guarantee cover for collateral-free credit facilities up to ₹5 Crore',
    collateral: 'No third-party guarantee or collateral security required from eligible MSEs',
    summary:
      'Enables Member Lending Institutions (banks/NBFCs) to extend working capital and term loans to micro and small enterprises without collateral.',
    typicalDocuments: [
      'Udyam Registration Number',
      'Business Vintage & Financial Statements',
      'KYC of Proprietor / Partners',
      'Project Report / Working Capital Requirement Note',
    ],
    sourceNote: 'Illustrative summary based on public CGTMSE scheme framework (cgtmse.in).',
  },
  {
    id: 'mp-udyam-kranti',
    name: 'Madhya Pradesh Mukhyamantri Udyam Kranti Yojana',
    shortName: 'MP Mukhyamantri Udyam Kranti',
    authority: 'Department of MSME, Govt. of Madhya Pradesh',
    coverage: 'Loans from ₹1 Lakh to ₹50 Lakh (Manufacturing) / ₹1 Lakh to ₹25 Lakh (Service)',
    collateral: '3% interest subsidy for up to 7 years plus CGTMSE guarantee fee support',
    summary:
      'State-backed self-employment scheme for Madhya Pradesh residents establishing or expanding manufacturing or service MSMEs.',
    typicalDocuments: [
      'Madhya Pradesh Domicile & Identity Proof',
      'Samagra ID & Educational Qualification Proof (minimum Class 8th)',
      'Project Proposal & Machinery/Shop Quotation',
      'Bank Account & Udyam Registration Details',
    ],
    sourceNote: 'Illustrative summary based on MP MSME Department guidelines (msme.mponline.gov.in).',
  },
];
