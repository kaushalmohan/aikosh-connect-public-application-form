// Single source of truth for the application form.
// Question wording comes from "AIKosh Connect Startup Application Form" (the version reviewed by the team),
// with the changes agreed afterwards (see README, "What changed from the Word doc").
// The form screens, the server-side validation and the PDF export all read from this file.
// If the IndiaAI team changes a question, change it here and nowhere else.

import { SECTOR_LIST, allowedCapabilities } from "./taxonomy";

export type FileKind = "doc" | "image";

export type Answers = Record<string, any>;
// Every startup lists exactly one product, so all single answers live in `answers`.
// A deployment or pilot is an "entry", and there can be several of them.
export type Deployment = Answers & { id: string };
export type AppData = {
  answers: Answers;
  deployments: Deployment[];
};

export type Field = {
  key: string;
  label: string;
  type:
    | "text" // single line, 300 chars
    | "short" // small box, 1,000 chars
    | "long" // large box, 5,000 chars
    | "number"
    | "radio"
    | "checks" // pick several; list of options (ui "dropdown" = searchable dropdown, ui "boxes" = visible tick boxes, ui "pills" = visible pill buttons)
    | "caps" // capability pills grouped under each sector chosen in `sectors`; options come from lib/taxonomy.ts
    | "file"
    | "filelist" // repeatable rows: a description + one file each
    | "period" // start date, end date (or Ongoing); duration is calculated
    | "link" // single line, must be a URL
    | "email"
    | "phone"
    | "ack"; // one tick box that must be ticked
  options?: string[];
  ui?: "dropdown" | "boxes" | "pills";
  // For "checks": choosing this option clears every other option, and choosing any other option clears it.
  exclusive?: string;
  fileKind?: FileKind;
  maxMB?: number; // default 30
  optional?: boolean; // for a filelist: zero rows are fine
  hint?: string; // small grey text under the question
  linkText?: string; // renders after the label, e.g. the capabilities list link
  linkUrl?: string;
  // number fields
  unit?: string; // shown next to the box, e.g. "₹ crore" or "%"
  int?: boolean; // whole numbers only
  max?: number;
  // filelist: wording of the row inputs and the add button
  descLabel?: string;
  fileLabel?: string;
  addLabel?: string;
  // Shown only when this returns true. Receives the answers at the same level.
  showIf?: (a: Answers) => boolean;
  // Required only when this returns true (in addition to being visible).
  requiredIf?: (a: Answers) => boolean;
  // Answers that are accepted but flagged in the PDF.
  flagIf?: (value: any) => boolean;
  flagNote?: string;
  // A sub-heading band shown above this field (and the fields after it, until the next one).
  sub?: string;
  subNote?: string;
  // Short fields can sit two to a row on a wide screen.
  half?: boolean;
};

export type GroupId = "eligibility" | "jurisdictional" | "technical" | "financial";

// The four sections shown in the left panel.
export type Group = { id: GroupId; title: string };

export type Statement = { text: string; items?: string[] };

export type Section = {
  id: string;
  group: GroupId;
  // "main" = a page of the form. "entry" = the questions repeated inside each deployment / pilot entry.
  level: "main" | "entry";
  title: string;
  intro?: string;
  // Read-only statements shown above the fields (the eligibility criteria).
  statementsIntro?: string;
  statements?: Statement[];
  fields: Field[];
};

export const GROUPS: Group[] = [
  { id: "eligibility", title: "Eligibility Questions" },
  { id: "jurisdictional", title: "Jurisdictional & Institutional Questions" },
  { id: "technical", title: "Technical Questions" },
  { id: "financial", title: "Financial Questions" },
];

export const MAX_MB_DEFAULT = 30;
export const LIMITS = { text: 300, short: 1000, long: 5000 } as const;

export const STATES = [
  "National",
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

export const OTHER_LANGUAGE = "Other (please specify)";

// English, the 22 languages in the Eighth Schedule of the Constitution, and a free-text "Other".
export const LANGUAGES = [
  "English",
  "Assamese",
  "Bengali",
  "Bodo",
  "Dogri",
  "Gujarati",
  "Hindi",
  "Kannada",
  "Kashmiri",
  "Konkani",
  "Maithili",
  "Malayalam",
  "Manipuri (Meitei)",
  "Marathi",
  "Nepali",
  "Odia",
  "Punjabi",
  "Sanskrit",
  "Santali",
  "Sindhi",
  "Tamil",
  "Telugu",
  "Urdu",
  OTHER_LANGUAGE,
];

const YN = ["Yes", "No"];

const hasModel = (a: Answers, m: string) => Array.isArray(a.pricingModels) && a.pricingModels.includes(m);

export const PRICING_MODELS = [
  "License based",
  "Subscription based",
  "Usage based",
  "Token based",
  "Outcome based",
  "Any other model",
];

export const REVENUE_BUCKETS = [
  "Foundational: Revenue less than 2 crores but has raised capital of minimum 2 crores",
  "Level one: 2 to 9 crores",
  "Level two: 9 - 25 crores",
  "Level three: 25 - 100 crores",
  "Level four: over 100 crores",
];

export const OWNERSHIP = {
  dpiit: "DPIIT registered startup",
  msme: "MSME (Udyam registration)",
  mca: "Company (MCA registration)",
};

export const ELIGIBILITY_STATEMENTS: Statement[] = [
  {
    text: "The entity is an Indian-owned entity under one of the following categories:",
    items: [OWNERSHIP.dpiit, OWNERSHIP.msme, OWNERSHIP.mca],
  },
  { text: "The entity is NOT a subsidiary of a global technology company." },
  {
    text: "The entity has atleast 1 live deployment at scale with a minimum 10,000 total active users (pilot users or discontinued products will not be applicable) on date of submission",
  },
  {
    text: "The entity’s AI / ML models are hosted in India on Indian servers OR with Indian cloud providers (with jurisdiction immunity from the US-Cloud Act and similar legislation).",
  },
  { text: "The entity’s AI / ML models are trained on representative Indian datasets with anti-bias safeguards." },
  {
    text: "The entity’s annual company revenue is under one of the following categories:",
    items: REVENUE_BUCKETS,
  },
];

// Keys must stay unique across the whole file: the upload route finds a field by its key alone.
export const SECTIONS: Section[] = [
  // ---------------- 1. Eligibility ----------------
  {
    id: "eligibility",
    group: "eligibility",
    level: "main",
    title: "Eligibility",
    intro: "Please read the criteria below, then confirm that your entity meets them.",
    statementsIntro: "To be eligible for listing on AI Kosh Connect, a startup must satisfy the following criteria:",
    statements: ELIGIBILITY_STATEMENTS,
    fields: [
      {
        key: "eligibilityAck",
        type: "ack",
        label:
          "By clicking “Proceed”, I acknowledge that the entity I am applying on behalf of satisfies the eligibility criteria listed above.",
      },
    ],
  },

  // ---------------- 2. Jurisdictional & Institutional ----------------
  {
    id: "jurTeam",
    group: "jurisdictional",
    level: "main",
    title: "Ownership and team",
    intro: "Who owns the entity, who works in it and how you support departments.",
    fields: [
      {
        key: "ownership",
        type: "checks",
        ui: "boxes",
        sub: "Ownership and registration",
        options: [OWNERSHIP.dpiit, OWNERSHIP.msme, OWNERSHIP.mca],
        label: "Indian-owned entity classification. Tick every category that applies, then upload the certificate for each.",
      },
      {
        key: "certDpiit",
        type: "file",
        fileKind: "doc",
        label: "Please upload your DPIIT recognition certificate.",
        showIf: (a) => Array.isArray(a.ownership) && a.ownership.includes(OWNERSHIP.dpiit),
      },
      {
        key: "certMsme",
        type: "file",
        fileKind: "doc",
        label: "Please upload your MSME (Udyam) registration certificate.",
        showIf: (a) => Array.isArray(a.ownership) && a.ownership.includes(OWNERSHIP.msme),
      },
      {
        key: "certMca",
        type: "file",
        fileKind: "doc",
        label: "Please upload your certificate of incorporation (MCA registration).",
        showIf: (a) => Array.isArray(a.ownership) && a.ownership.includes(OWNERSHIP.mca),
      },
      {
        key: "fte",
        type: "number",
        int: true,
        sub: "Team and experience",
        label: "How many full-time employees do you have?",
      },
      {
        key: "epfo",
        type: "file",
        fileKind: "doc",
        label:
          "Please upload a certificate from your head of HR with your EPFO records confirming the number of employees.",
      },
      { key: "engineers", type: "number", int: true, half: true, label: "How many AI/ML or software engineers do you have?" },
      { key: "leadYears", type: "number", half: true, unit: "years", label: "How many years of experience does your AI/ML lead have?" },
      {
        key: "supportTeam",
        type: "number",
        int: true,
        sub: "Delivery and support",
        label: "How large is your delivery and support team?",
      },
      {
        key: "support",
        type: "long",
        label:
          "What programmatic support can you provide government departments who would want to deploy your product? This may include training, Integration with institutional legacy systems, and on boarding of users.",
      },
      {
        key: "subcontract",
        type: "radio",
        options: YN,
        label: "Do you subcontract any part of the delivery or engagement?",
      },
      {
        key: "subcontractDetails",
        type: "long",
        label: "Who do you subcontract to? Please provide details.",
        showIf: (a) => a.subcontract === "Yes",
      },
    ],
  },
  {
    id: "jurBackground",
    group: "jurisdictional",
    level: "main",
    title: "Company background",
    intro: "How long you have operated, any disputes, and your public profile.",
    fields: [
      { key: "yearsOp", type: "number", unit: "years", label: "How many years has your organization been in operation?" },
      {
        key: "litigation",
        type: "long",
        label:
          "Have you faced or do you have any ongoing litigation or disputes with a customer? Please elaborate on the details of the litigation. Note: Litigation is not a disqualifying factor, however, lack of transparency regarding litigation procedures will be.",
      },
      {
        key: "media1",
        type: "link",
        optional: true,
        sub: "Media articles",
        subNote: "Optional. Share links to up to 4 media articles about your company or product.",
        label: "Media article 1 (optional)",
      },
      { key: "media2", type: "link", optional: true, label: "Media article 2 (optional)" },
      { key: "media3", type: "link", optional: true, label: "Media article 3 (optional)" },
      { key: "media4", type: "link", optional: true, label: "Media article 4 (optional)" },
      {
        key: "logo",
        type: "file",
        fileKind: "image",
        maxMB: 3,
        sub: "Logo",
        label: "Upload your Logo in JPG or PNG format. Please note the image size should be between 1MB to 3MB.",
      },
    ],
  },
  {
    id: "jurDeclarations",
    group: "jurisdictional",
    level: "main",
    title: "Declarations",
    intro: "Documents and declarations that apply to your company as a whole. You only need to give them once.",
    fields: [
      {
        key: "board",
        type: "file",
        fileKind: "doc",
        sub: "Authority",
        label: "Board resolution or power of attorney for the person signing the application.",
      },
      {
        key: "gfr",
        type: "file",
        fileKind: "doc",
        sub: "Compliance declarations",
        label:
          "Please submit an Undertaking on Compliance with Rule 144(xi) of GFR 2017 pertaining to Restriction on entities from countries sharing land borders with India.",
      },
      {
        key: "consortium",
        type: "radio",
        options: ["I confirm", "I don't confirm"],
        label: "Please provide confirmation that the application is not from a consortium or joint venture",
        flagIf: (v) => v === "I don't confirm",
        flagNote: "Applicant did not confirm that the application is not from a consortium or joint venture.",
      },
      {
        key: "blacklist",
        type: "file",
        fileKind: "doc",
        label:
          "Please provide self-declaration that the startup is not blacklisted, debarred or suspended by any Central or State Government body, PSU or statutory authority.",
      },
    ],
  },

  // ---------------- 3. Technical ----------------
  {
    id: "product",
    group: "technical",
    level: "main",
    title: "Product details",
    intro: "Every startup lists one product. Tell us about it.",
    fields: [
      { key: "name", type: "text", sub: "Product overview", label: "What is the product name?" },
      {
        key: "oneLine",
        type: "long",
        label:
          'What does the product solve in one line? You can use the comparison of my product is X for Y or similar to Z (for example, "<Product name> is like e-Sanjeevni" or "<Product name> is like Chat GPT for confidential government conversations")',
      },
      {
        key: "sectors",
        type: "checks",
        ui: "pills",
        options: SECTOR_LIST,
        label: "Which specific sectors does it serve?",
      },
      {
        key: "capabilities",
        type: "caps",
        showIf: (a) => Array.isArray(a.sectors) && a.sectors.length > 0,
        label: "What capabilities does the product have? Select from the below options",
      },
      {
        key: "languages",
        type: "checks",
        ui: "dropdown",
        options: LANGUAGES,
        label: "Which languages does it support? Please only add languages that have been deployed on production environments.",
      },
      {
        key: "languagesOther",
        type: "text",
        label: "Other languages (please specify)",
        showIf: (a) => Array.isArray(a.languages) && a.languages.includes(OTHER_LANGUAGE),
      },
      {
        key: "licence",
        type: "radio",
        options: ["Open source", "Proprietary"],
        label: "Is your product open source or proprietary?",
      },
      {
        key: "poc",
        type: "radio",
        options: YN,
        sub: "Pilots and credentials",
        label: "Do you offer a free proof of concept (PoC) or pilot to government departments?",
      },
      {
        key: "pocDetails",
        type: "long",
        label:
          "If yes, what does it include? Please specify its duration, scope, number of users, and whether you use the department's own data.",
        showIf: (a) => a.poc === "Yes",
      },
      {
        key: "certs",
        type: "filelist",
        fileKind: "doc",
        optional: true,
        descLabel: "Name of the certification",
        fileLabel: "Copy of the certificate",
        addLabel: "Add a certification",
        label:
          "If your product has been certified by any international or Indian accredited institution, please list the relevant certifications below along with a copy of the certifications.",
      },
      {
        key: "ipDeclaration",
        type: "file",
        fileKind: "doc",
        label:
          "Please provide self-declaration that the startup owns the AI Solution or has the rights to offer, modify and deploy it, with records of intellectual property or licence agreements for every third-party model used.",
      },
      {
        key: "demoVideo",
        type: "link",
        sub: "Demo and videos",
        label:
          "Please attach the link to a product demonstration video. The video should be below 5 minutes in length. Kindly note that the demo must show the actual product in use and not be a hypothetical demonstration.",
      },
      {
        key: "pitchVideo",
        type: "link",
        optional: true,
        label: "(Optional) Please provide the link of Company pitch video. The video should be less than 2 minutes in length.",
      },
    ],
  },
  {
    id: "safety",
    group: "technical",
    level: "main",
    title: "Data Sovereignty & Safety",
    intro: "How data is handled and secured, and how the product is tested.",
    fields: [
      {
        key: "dataLocation",
        type: "long",
        sub: "Data handling and privacy",
        label:
          "Where is data stored, processed and does any data leave India? Which third parties can access customer data and where are the third parties based? Most government contracts will require this to be stated in a legally binding format.",
      },
      {
        key: "noTraining",
        type: "long",
        label:
          "How can the government department ensure that data generated through their collaboration is not used to train any further models. Please elaborate on the specific technical or legal details that will ensure this.",
      },
      {
        key: "otherUse",
        type: "long",
        label:
          "Is any department data used for purposes other than delivering the service, such as analytics, product improvement or model training? If yes, please state what data is used, for what purpose, and how you take the department's prior written consent before using it.",
      },
      {
        key: "auditDocs",
        type: "filelist",
        fileKind: "doc",
        sub: "Security and compliance",
        descLabel: "Description of the document",
        fileLabel: "File",
        addLabel: "Add another document",
        label: "Please upload the latest audit summary and security certifications you hold (e.g. ISO 27001).",
      },
      {
        key: "certIn",
        type: "radio",
        options: YN,
        label: "Undertaking that before go-live, the product will be audited under the CERT-In Guidelines of 4 November 2026.",
        flagIf: (v) => v === "No",
        flagNote: "Applicant did not give the CERT-In audit undertaking.",
      },
      { key: "accuracy", type: "text", sub: "Accuracy, fairness and misuse", label: "What is the accuracy rate with which the product works?" },
      {
        key: "accuracyProof",
        type: "file",
        fileKind: "doc",
        optional: true,
        label:
          "(optional) Please upload proof of an external agency that tested your accuracy, metric, score and date of testing.",
      },
      { key: "trainData", type: "short", label: "What test data was the product trained on?" },
      {
        key: "bias",
        type: "short",
        label: "Has the product been independently tested for bias across languages, regions or groups?",
      },
      {
        key: "misuse",
        type: "short",
        label:
          "How does your product control against misuse and adversarial inputs, including prompt injection and jailbreaks for generative models?",
      },
    ],
  },
  {
    id: "deps",
    group: "technical",
    level: "main",
    title: "Product Dependencies",
    intro: "What your product is built on, where it runs, and what happens to the department's data and access.",
    fields: [
      {
        key: "models",
        type: "long",
        sub: "AI models",
        label:
          "What is the underlying AI model used? Please also specify whether the models used are open source, open weight, third party proprietary, or your own. In case you use a combination of models, please list all of them here.",
      },
      {
        key: "hosting",
        type: "radio",
        options: ["Cloud", "On prem", "Both options available"],
        sub: "Hosting and hardware",
        label: "Does your product run on cloud or on prem?",
      },
      {
        key: "meity",
        type: "radio",
        options: YN,
        label:
          "If the answer to the above question was cloud / both, then is your cloud provider a sovereign MeitY empanelled cloud provider?",
        showIf: (a) => a.hosting === "Cloud" || a.hosting === "Both options available",
      },
      {
        key: "portability",
        type: "long",
        label:
          "Please include technical information and a description of how portability works between two cloud providers or between a cloud and the department servers.",
      },
      {
        key: "hardware",
        type: "radio",
        options: YN,
        label: "Does your product depend on any proprietary hardware for deployment?",
      },
      {
        key: "hardwareDetails",
        type: "long",
        label: "Can you provide details about the proprietary hardware needed?",
        showIf: (a) => a.hardware === "Yes",
      },
      {
        key: "dataOwnership",
        type: "long",
        sub: "Data ownership and exit",
        label:
          "Who owns the department's data, the outputs and any model fine-tuned on that data? Please include information on data portability, including the technical standards used and whether data can be exported by the government on demand in a non-proprietary format (like CSV, JSON etc.)",
      },
      {
        key: "discontinuation",
        type: "long",
        label:
          "If you discontinue the product, how much notice will you give the department and what transition support do you provide? Please include details about how the transition to another vendor would work, including information about code handover, training of the government officials, and minimum duration of support provided post closure.",
      },
    ],
  },
  // The page itself has no questions of its own. It holds the entries, and the fields below repeat for each one.
  {
    id: "deployments",
    group: "technical",
    level: "main",
    title: "Deployments and evidence",
    intro:
      "Please note each deployment or pilot will need its own submission details. Add one entry for each. At least one entry must be a live deployment. A deployment refers to actual users interacting with the product in an uncontrolled environment through a contract with a public or private agency. A pilot refers to a controlled group of users interacting with the product in limited settings.",
    fields: [],
  },
  {
    id: "entry",
    group: "technical",
    level: "entry",
    title: "Entry",
    fields: [
      {
        key: "entryType",
        type: "radio",
        options: ["Deployment", "Pilot"],
        sub: "Deployment details",
        label: "Is this a deployment or a pilot?",
      },
      {
        key: "counterpartType",
        type: "radio",
        options: ["Government department", "Public institution", "Private organisation"],
        label:
          "Was the counterpart agency contracted with a government department, public institution or a private organisation?",
      },
      {
        key: "period",
        type: "period",
        label: "Mention the start date, duration and end date (if applicable) of the engagement.",
      },
      {
        key: "states",
        type: "checks",
        ui: "dropdown",
        exclusive: "National",
        options: STATES,
        label: "Which state(s) was it deployed/piloted in?",
      },
      {
        key: "scope",
        type: "long",
        label:
          "What is the scope of the product and the capabilities of the product that were used? If only one capability out of the aforementioned ones were deployed, please note that here.",
      },
      {
        key: "seniorName",
        type: "text",
        half: true,
        sub: "Deployment Verification Contact Details",
        subNote:
          "Please mention the contact details of the senior most counterpart (mandatory) and project lead (optional). Please note we will contact the counterpart for verification.",
        label: "Senior most counterpart: Name",
      },
      { key: "seniorDesignation", type: "text", half: true, label: "Senior most counterpart: Designation" },
      { key: "seniorEmail", type: "email", half: true, label: "Senior most counterpart: Email" },
      { key: "seniorPhone", type: "phone", half: true, label: "Senior most counterpart: Phone number" },
      { key: "leadName", type: "text", half: true, optional: true, label: "Project lead: Name" },
      { key: "leadDesignation", type: "text", half: true, optional: true, label: "Project lead: Designation" },
      { key: "leadEmail", type: "email", half: true, optional: true, label: "Project lead: Email" },
      { key: "leadPhone", type: "phone", half: true, optional: true, label: "Project lead: Phone number" },
      {
        key: "volume",
        type: "text",
        sub: "Outcomes and evidence",
        label: "How many users, transactions or cases did the product handle?",
      },
      {
        key: "results",
        type: "long",
        label: "What were the results achieved and how was the outcome measured?",
      },
      {
        key: "testimonial",
        type: "link",
        label: "Please share the link of a testimonial video of the counterpart.",
      },
      {
        key: "attestation",
        type: "file",
        fileKind: "doc",
        sub: "Supporting documents",
        label:
          "If your product has been deployed, please also provide an attestation from the department / client or from IndiaAI IBD.",
        // Required for a deployment; optional for a pilot.
        requiredIf: (a) => a.entryType === "Deployment",
      },
      {
        key: "rfp",
        type: "file",
        fileKind: "doc",
        optional: true,
        label: "(Optional) Upload public RFP document, if applicable.",
      },
      {
        key: "contract",
        type: "file",
        fileKind: "doc",
        optional: true,
        label: "(Optional) Upload private contract, signed by both parties if applicable.",
      },
    ],
  },

  // ---------------- 4. Financial ----------------
  {
    id: "financial",
    group: "financial",
    level: "main",
    title: "Revenue and pricing",
    intro: "Your revenue, how the product is priced and what delivery costs.",
    fields: [
      {
        key: "revenueBucket",
        type: "radio",
        options: REVENUE_BUCKETS,
        sub: "Revenue",
        label: "Which annual revenue bucket does your entity fall under?",
      },
      {
        key: "productRevenue",
        type: "number",
        unit: "₹ crore",
        hint: "Total revenue of this product in the last financial year, in ₹ crore.",
        label: "Please mention the total revenue of the specific AI product being listed",
      },
      {
        key: "productRevenuePct",
        type: "number",
        unit: "%",
        max: 100,
        hint: "A number between 0 and 100.",
        label: "What percentage of the overall company revenue is from the AI product being listed?",
      },
      {
        key: "pricingModels",
        type: "checks",
        ui: "pills",
        sub: "Pricing and delivery cost",
        options: PRICING_MODELS,
        label: "Choose all pricing models you support",
      },
      {
        key: "priceLicense",
        type: "short",
        showIf: (a) => hasModel(a, "License based"),
        label: "Please put in indicative pricing per license",
      },
      {
        key: "priceSubscription",
        type: "short",
        showIf: (a) => hasModel(a, "Subscription based"),
        label:
          "Please put in indicative price per user for the subscription, and mention the billing period (for example, per month or per year)",
      },
      {
        key: "priceUsage",
        type: "short",
        showIf: (a) => hasModel(a, "Usage based"),
        label:
          "Please put in indicative price per unit of usage, and mention the unit (for example, per API call, per transaction or per query)",
      },
      {
        key: "priceToken",
        type: "short",
        showIf: (a) => hasModel(a, "Token based"),
        label:
          "Please put in indicative price per token unit, and mention the unit (for example, per 1,000 tokens or per million tokens)",
      },
      {
        key: "priceOther",
        type: "short",
        showIf: (a) => hasModel(a, "Any other model"),
        label: "Please describe the other pricing model and put in indicative pricing",
      },
      {
        key: "pricingNotes",
        type: "long",
        optional: true,
        label:
          "Please provide any additional comments / details. If you have slab based pricing, feel free to add indicative slab pricing here (for example, less than 10,000 users, 10,000- 1 lakh users, above 1 lakh users. You can choose slabs based on your product scale)",
      },
      {
        key: "fde",
        type: "radio",
        options: YN,
        label: "Do you deploy FDEs (Forward Deployed Engineers) for integration with government systems?",
      },
      {
        key: "fdeDetails",
        type: "long",
        label:
          "If yes, please provide FDE cost per month along with estimation of how many months a typical deployment takes (this can be conditional, please include the conditions and the pricing).",
        showIf: (a) => a.fde === "Yes",
      },
    ],
  },
];

// ---------- helpers shared by the form, the server and the export ----------

export const FILE_KINDS: Record<FileKind, { ext: string[]; label: string }> = {
  doc: { ext: ["pdf", "jpg", "jpeg", "png"], label: "PDF, JPG or PNG" },
  image: { ext: ["jpg", "jpeg", "png"], label: "JPG or PNG" },
};

// The pages of the form, in order.
export const PAGES = SECTIONS.filter((s) => s.level === "main");
export const ENTRY_SECTION = SECTIONS.find((s) => s.level === "entry")!;
export const pageById = (id: string) => PAGES.find((s) => s.id === id);
export const pagesOf = (g: GroupId) => PAGES.filter((s) => s.group === g);
export const groupOf = (id: GroupId) => GROUPS.find((g) => g.id === id)!;

export function findField(key: string): Field | undefined {
  for (const s of SECTIONS) {
    const f = s.fields.find((x) => x.key === key);
    if (f) return f;
  }
  return undefined;
}

export const isVisible = (f: Field, a: Answers) => (f.showIf ? f.showIf(a) : true);

export const isRequired = (f: Field, a: Answers) => {
  if (!isVisible(f, a)) return false;
  if (f.requiredIf) return f.requiredIf(a);
  return !f.optional;
};

export type FileRef = { path: string; name: string; size: number };
export type FileRow = { id: string; name: string; file?: FileRef };
export type Period = { start?: string; end?: string; ongoing?: boolean };

export const isFileRef = (v: any): v is FileRef => !!v && typeof v === "object" && typeof v.path === "string";

export const entryTitle = (i: number) => `Entry ${i + 1}`;

export function isEmpty(f: Field, v: any): boolean {
  if (v == null) return true;
  if (f.type === "ack") return v !== true;
  if (f.type === "checks" || f.type === "caps" || f.type === "filelist") return !Array.isArray(v) || v.length === 0;
  if (f.type === "file") return !isFileRef(v);
  if (f.type === "period") return !v || typeof v !== "object" || !v.start;
  if (typeof v === "string") return v.trim() === "";
  return false;
}

export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

export const emptyApp = (): AppData => ({ answers: {}, deployments: [] });

// The other three sections stay locked until the eligibility box is ticked.
export const isEligible = (a: Answers | undefined) => a?.eligibilityAck === true;

// ---------- dates ----------

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIso(s: any): { y: number; m: number; d: number } | null {
  if (typeof s !== "string") return null;
  const m = ISO_RE.exec(s);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1990 || y > 2100) return null;
  return { y, m: mo, d };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(s: string | undefined): string {
  const p = parseIso(s);
  return p ? `${p.d} ${MONTHS[p.m - 1]} ${p.y}` : "";
}

// Calendar difference between two ISO dates as years, months and days. Returns null if either is invalid or end < start.
export function dateDiff(start: string | undefined, end: string | undefined) {
  const a = parseIso(start), b = parseIso(end);
  if (!a || !b) return null;
  if (Date.UTC(b.y, b.m - 1, b.d) < Date.UTC(a.y, a.m - 1, a.d)) return null;
  // Whole months first (stepping back one if the end day-of-month hasn't been reached yet),
  // then the remaining days counted from that anchor date. A start on the 31st is clamped to the month's last day.
  let m = (b.y - a.y) * 12 + (b.m - a.m);
  if (b.d < a.d) m -= 1;
  const ay = a.y + Math.floor((a.m - 1 + m) / 12);
  const am = ((a.m - 1 + m) % 12) + 1;
  const lastDay = new Date(Date.UTC(ay, am, 0)).getUTCDate();
  const anchor = Date.UTC(ay, am - 1, Math.min(a.d, lastDay));
  const days = Math.round((Date.UTC(b.y, b.m - 1, b.d) - anchor) / 86400000);
  const years = Math.floor(m / 12);
  const months = m % 12;
  return { years, months, days };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

// "1 year, 2 months, 5 days". `today` is passed in for ongoing engagements so the result stays testable.
export function durationText(p: Period | undefined, today?: string): string {
  if (!p?.start) return "";
  const end = p.ongoing ? today : p.end;
  const d = dateDiff(p.start, end);
  if (!d) return "";
  const parts: string[] = [];
  if (d.years) parts.push(plural(d.years, "year"));
  if (d.months) parts.push(plural(d.months, "month"));
  if (d.days) parts.push(plural(d.days, "day"));
  const text = parts.length ? parts.join(", ") : "Same day";
  return p.ongoing ? `${text} so far` : text;
}

export function periodText(p: Period | undefined, today?: string): string {
  if (!p?.start) return "";
  const dur = durationText(p, today);
  const range = p.ongoing ? `${fmtDate(p.start)} to present (ongoing)` : `${fmtDate(p.start)} to ${fmtDate(p.end)}`;
  return dur ? `${range}. Duration: ${dur}` : range;
}

export const todayIso = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// ---------- validation ----------

export type Problem = {
  where: string; // human location, e.g. "Deployments and evidence: Entry 2"
  group: GroupId;
  sectionId: string; // the page this belongs to
  scope: string; // "main", or the id of the entry
  entryId?: string;
  key: string;
  label: string;
  message: string;
};

const URL_RE = /^https?:\/\/\S+\.\S+/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkFile(f: Field, v: any): string | null {
  if (!isFileRef(v)) return "Upload a file.";
  const ext = String(v.name || v.path).split(".").pop()!.toLowerCase();
  const kind = FILE_KINDS[f.fileKind || "doc"];
  if (!kind.ext.includes(ext)) return `This file must be ${kind.label}.`;
  const max = (f.maxMB ?? MAX_MB_DEFAULT) * 1024 * 1024;
  if (v.size > max) return `This file is larger than ${f.maxMB ?? MAX_MB_DEFAULT} MB.`;
  return null;
}

function checkValue(f: Field, v: any, a: Answers = {}): string | null {
  if (isEmpty(f, v)) return null;
  switch (f.type) {
    case "text":
      if (String(v).length > LIMITS.text) return `Keep this under ${LIMITS.text} characters.`;
      return null;
    case "short":
      if (String(v).length > LIMITS.short) return `Keep this under ${LIMITS.short} characters.`;
      return null;
    case "long":
      if (String(v).length > LIMITS.long) return `Keep this under ${LIMITS.long} characters.`;
      return null;
    case "number": {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) return "Enter a number, zero or more.";
      if (f.int && !Number.isInteger(n)) return "Enter a whole number.";
      if (f.max != null && n > f.max) return `Enter a number from 0 to ${f.max}.`;
      return null;
    }
    case "link":
      return URL_RE.test(String(v).trim()) ? null : "Enter a full link starting with http:// or https://";
    case "email":
      return EMAIL_RE.test(String(v).trim()) ? null : "Enter a valid email address.";
    case "phone":
      return String(v).replace(/\D/g, "").length >= 8 ? null : "Enter a valid phone number.";
    case "radio":
      return f.options!.includes(v) ? null : "Choose one of the options.";
    case "checks": {
      if (!Array.isArray(v) || v.some((x) => !f.options!.includes(x))) return "Choose from the options in the list.";
      if (f.exclusive && v.includes(f.exclusive) && v.length > 1)
        return `"${f.exclusive}" can't be combined with other choices.`;
      return null;
    }
    case "caps": {
      const ok = allowedCapabilities(a.sectors);
      if (!Array.isArray(v) || v.some((x) => !ok.includes(x)))
        return "Choose capabilities from the sectors you selected.";
      return null;
    }
    case "file":
      return checkFile(f, v);
    case "period": {
      const p = v as Period;
      if (!parseIso(p.start)) return "Pick a valid start date.";
      if (p.ongoing) return null;
      if (!p.end) return "Pick an end date, or tick Ongoing.";
      if (!parseIso(p.end)) return "Pick a valid end date.";
      if (!dateDiff(p.start, p.end)) return "The end date can't be before the start date.";
      return null;
    }
    case "ack":
      return v === true ? null : "Tick the box to confirm.";
    default:
      return null;
  }
}

function validateFileList(f: Field, v: any, required: boolean): string | null {
  const rows: any[] = Array.isArray(v) ? v : [];
  if (rows.length === 0) return required ? "Add at least one file." : null;
  for (const r of rows) {
    if (!String(r?.name || "").trim() || !isFileRef(r?.file))
      return "Each row needs a description and a file. Fill it in or remove the row.";
    if (String(r.name).length > LIMITS.text) return `Keep each description under ${LIMITS.text} characters.`;
    const m = checkFile(f, r.file);
    if (m) return m;
  }
  return null;
}

function validateSection(
  s: Section,
  a: Answers,
  ctx: { scope: string; entryId?: string; where: string },
  out: Problem[]
) {
  for (const f of s.fields) {
    if (!isVisible(f, a)) continue;
    const v = a[f.key];
    const required = isRequired(f, a);
    const base = {
      where: ctx.where,
      group: s.group,
      sectionId: ctx.entryId ? "deployments" : s.id,
      scope: ctx.scope,
      entryId: ctx.entryId,
      key: f.key,
      label: f.label,
    } as const;
    if (f.type === "filelist") {
      const msg = validateFileList(f, v, required);
      if (msg) out.push({ ...base, message: msg });
      continue;
    }
    if (isEmpty(f, v)) {
      if (required) out.push({ ...base, message: "This answer is required." });
      continue;
    }
    const msg = checkValue(f, v, a);
    if (msg) out.push({ ...base, message: msg });
  }
}

export function validateApp(data: AppData): Problem[] {
  const out: Problem[] = [];
  const answers = data.answers || {};
  for (const s of PAGES) validateSection(s, answers, { scope: "main", where: s.title }, out);

  const deployments = data.deployments || [];
  const page = pageById("deployments")!;
  const base = {
    where: page.title,
    group: page.group,
    sectionId: page.id,
    scope: "main",
    key: "deployments",
    label: "Deployments",
  } as const;
  if (deployments.length === 0) {
    out.push({ ...base, message: "Add at least one entry. At least one entry must be a live deployment." });
  } else if (!deployments.some((d) => d.entryType === "Deployment")) {
    out.push({
      ...base,
      message: "At least one entry must be a live deployment. A pilot alone is not enough to be listed.",
    });
  }
  deployments.forEach((d, j) =>
    validateSection(ENTRY_SECTION, d, { scope: d.id, entryId: d.id, where: `${page.title}: ${entryTitle(j)}` }, out)
  );
  return out;
}

// Every file reference in the application, with where it came from. Used by submit checks and export.
export type FileEntry = { ref: FileRef; order: string; label: string; section: string };

export function collectFiles(data: AppData): FileEntry[] {
  const out: FileEntry[] = [];
  const push = (ref: any, order: string, label: string, section: string) => {
    if (isFileRef(ref)) out.push({ ref, order, label, section });
  };
  const fromSection = (s: Section, a: Answers, key: string, section: string) => {
    for (const f of s.fields) {
      if (!isVisible(f, a)) continue;
      const short = f.label.length > 90 ? f.label.slice(0, 87) + "..." : f.label;
      if (f.type === "file") push(a[f.key], `${key}-${f.key}`, f.label, section);
      if (f.type === "filelist")
        ((a[f.key] as FileRow[]) || []).forEach((r, k) =>
          push(r.file, `${key}-${f.key}-${String(k).padStart(3, "0")}`, `${r.name || `File ${k + 1}`}`, `${section}: ${short}`)
        );
    }
  };
  const answers = data.answers || {};
  PAGES.forEach((s, i) => fromSection(s, answers, `0-${String(i).padStart(2, "0")}`, s.title));
  (data.deployments || []).forEach((d: Deployment, j: number) =>
    fromSection(ENTRY_SECTION, d, `1-${String(j).padStart(2, "0")}`, `Deployments and evidence: ${entryTitle(j)}`)
  );
  return out;
}
