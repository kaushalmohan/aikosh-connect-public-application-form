// Capability taxonomy, taken from the AIKosh Connect demo (the sector-specific category lists).
// Each sector has its own list of capability categories. Sector Agnostic has a general list with no layers.
// If the taxonomy changes, change it here and nowhere else.

export type Layer = "L1" | "L2" | "L3" | "L4";
export type Capability = { name: string; layer: Layer | null; desc: string };

export const LAYERS: Record<Layer, string> = {
  "L1": "Governance and Policy",
  "L2": "Service Delivery",
  "L3": "Administration and Capacity",
  "L4": "Research and Innovation"
};

export const SECTOR_AGNOSTIC = "Sector Agnostic";

export const CAPABILITIES: Record<string, Capability[]> = {
  "Sector Agnostic": [
    {"name": "Document and language intelligence", "layer": null, "desc": "Recognition of printed and handwritten text in Indian scripts; extraction from forms and records; summarisation of files; machine translation; drafting with human approval; search over Acts, rules and circulars. Also: form filling; speech translation; feedback analysis"},
    {"name": "Conversational and voice interfaces", "layer": null, "desc": "Multilingual chat and voice assistants for citizen services; speech recognition and synthesis in Indian languages; analytics for helplines. Also: phone and IVR helplines, voicebots, call centre support"},
    {"name": "Computer vision and geospatial intelligence", "layer": null, "desc": "Analysis of images, video, satellite and drone imagery for monitoring of works, assets, encroachment and traffic. Also: inspection and detection; mapping"},
    {"name": "Predictive analytics and decision support", "layer": null, "desc": "Forecasting and optimisation on administrative data; risk-based selection for inspections; dashboards with model-based insights. Also: demand, price and weather forecasting; routing, resource allocation and rostering"},
    {"name": "Fraud, anomaly and cyber threat detection", "layer": null, "desc": "Detection of duplicate and ineligible beneficiaries; red flags in procurement; triage of cybercrime complaints; detection of phishing and online fraud. Also: record matching (entity resolution, record linkage); network and link analysis across datasets; security operations"},
    {"name": "Identity verification and media authenticity", "layer": null, "desc": "Face matching with liveness detection; verification of documents; detection of deepfakes and manipulated media. Also: fingerprint and iris checks"},
    {"name": "AI agents and workflow automation", "layer": null, "desc": "Processing of applications and claims through approved systems, with human approval before irreversible actions and a complete audit trail. Also: routing, tracking and resolving grievances"},
    {"name": "AI models, platforms and infrastructure", "layer": null, "desc": "Language, speech and vision models for deployment on premises or on MeitY-empanelled cloud; platforms for model serving, retrieval and MLOps. Also: GPU cloud and compute"},
    {"name": "AI assurance and data enablement", "layer": null, "desc": "Evaluation, red-teaming, bias audit and monitoring of AI systems; anonymisation, annotation, synthetic data and data quality tools"},
    {"name": "Image, video and audio generation", "layer": null, "desc": "Images, videos, voice-overs and music"},
    {"name": "Recommendation and matching", "layer": null, "desc": "Matching people to schemes, jobs and content; filtering"},
  ],
  "AgriKosh": [
    {"name": "Agricultural statistics and policy intelligence", "layer": "L1", "desc": "Estimation of crop area and yield; monitoring of crop condition and drought; forecasting of production and prices; targeting and monitoring of schemes. Also: crop damage assessment, stubble burning detection; soil carbon and emissions reporting"},
    {"name": "Farm advisory", "layer": "L2", "desc": "Crop planning; soil health and nutrient advisory; weather-based agro-advisories; multilingual voice and text advisory to farmers. Also: seed quality and fertiliser advice"},
    {"name": "Crop health monitoring and protection", "layer": "L2", "desc": "Detection of pests and diseases from images and sensors; early warning of pest incidence; recommendation of inputs"},
    {"name": "Precision agriculture and farm automation", "layer": "L2", "desc": "Irrigation scheduling; analytics for drone-based operations; farm robotics; sensor-based farm management. Also: drone spraying of pesticide and fertiliser"},
    {"name": "Agricultural credit and insurance", "layer": "L2", "desc": "Credit assessment of farmers; assessment of crop insurance claims; detection of fraud in claims and subsidies. Also: Kisan Credit Card assessment"},
    {"name": "Livestock, dairy and fisheries", "layer": "L2", "desc": "Animal health monitoring and disease detection; breeding and productivity analytics; fish stock assessment and catch analytics. Also: cattle identification, milk quality, fish health"},
    {"name": "Extension services and agricultural records", "layer": "L3", "desc": "Support to extension workers and Krishi Vigyan Kendras; integration of farmer registries and land records; operations of scheme delivery. Also: beneficiary checks and registry cleaning"},
    {"name": "Agricultural research acceleration", "layer": "L4", "desc": "Crop breeding and genomics; phenotyping; development of climate-resilient varieties"},
  ],
  "Commerce, Finance, Banking and Insurance": [
    {"name": "Financial sector and MSME intelligence", "layer": "L1", "desc": "Analytics of MSME clusters; targeting of schemes; monitoring of credit flow and delayed payments; supervisory analytics on data from banks, insurers and other regulated entities"},
    {"name": "Enterprise facilitation, onboarding and KYC", "layer": "L2", "desc": "Support for registration and formalisation of enterprises; multilingual business advisory; discovery of schemes; digital and video KYC and document checks for customer onboarding"},
    {"name": "Access to credit", "layer": "L2", "desc": "Credit assessment of individuals, farmers and MSMEs based on cash flow and transaction data; invoice financing; early warning and monitoring of loans; collections, including reminders and prioritisation of overdue accounts"},
    {"name": "Insurance underwriting and claims", "layer": "L2", "desc": "Risk assessment and pricing, including crop and climate risk; processing of insurance claims; detection of fraud in claims"},
    {"name": "Fraud and financial crime", "layer": "L2", "desc": "Detection of UPI and card fraud and mule accounts; anti-money laundering transaction monitoring and screening; assessment of risk and fraud in MSME lending"},
    {"name": "Customer service and financial literacy", "layer": "L2", "desc": "Multilingual customer service and complaint handling for banks, insurers and MSME support offices; financial literacy for citizens and enterprises"},
    {"name": "Manufacturing productivity and quality", "layer": "L2", "desc": "Detection of defects; predictive maintenance; energy efficiency; support for quality certification"},
    {"name": "Market access and exports", "layer": "L2", "desc": "Cataloguing for digital commerce; forecasting of demand; export documentation and compliance; participation in public procurement"},
    {"name": "Regulatory compliance and documentation", "layer": "L2", "desc": "Assistance with tax and statutory compliance; processing of contracts, loan and trade documents; regulatory returns to the RBI and other regulators; internal audit"},
    {"name": "Operations of financial and MSME support institutions", "layer": "L3", "desc": "Operations of technology centres and facilitation offices; resolution of delayed payment cases; training of entrepreneurs; back-office operations of public sector banks and insurers"},
    {"name": "Product and process innovation", "layer": "L4", "desc": "Product design; materials and process innovation for MSME clusters"},
  ],
  "Education and Skill Development": [
    {"name": "Education and skilling intelligence", "layer": "L1", "desc": "Prediction of dropout; analytics of learning outcomes from national and state assessments; analysis of skill gaps and labour market demand"},
    {"name": "Personalised learning and tutoring", "layer": "L2", "desc": "Adaptive learning; multilingual tutoring; support for learners with disabilities"},
    {"name": "Assessment and evaluation", "layer": "L2", "desc": "Assessment of oral reading fluency and numeracy; evaluation of answer scripts; competency-based assessment; integrity of examinations. Also: online and centre-based exam proctoring"},
    {"name": "Teacher and trainer support", "layer": "L2", "desc": "Lesson planning and teaching assistants; classroom observation and feedback; continuous professional development. Also: worksheets"},
    {"name": "Career guidance, skilling and employment linkage", "layer": "L2", "desc": "Career guidance; matching of jobseekers and apprentices with opportunities; verification of credentials. Also: APAAR and DigiLocker credential checks; recognition of prior learning"},
    {"name": "Educational content and accessibility", "layer": "L2", "desc": "Creation and translation of content in Indian languages; sign language, text-to-speech and captioning. Also: textbook translation, question banks, read-aloud, learning difficulty screening"},
    {"name": "Administration of education and skilling institutions", "layer": "L3", "desc": "Admissions; verification of scholarships; management of schools and institutions; academic records and grievances. Also: attendance, teacher deployment, school data quality; scholarship processing and fraud checks"},
    {"name": "Education research acceleration", "layer": "L4", "desc": "Research in learning sciences; support to research in higher education institutions"},
  ],
  "Energy, Power and Renewable Resources": [
    {"name": "Energy planning and policy intelligence", "layer": "L1", "desc": "Long-term demand forecasting and resource adequacy planning; tracking of renewable energy targets and capacity additions; analytics of the financial and operational performance of distribution companies, including AT&C losses; selection of sites for renewable energy and storage"},
    {"name": "Generation optimisation and renewable forecasting", "layer": "L2", "desc": "Forecasting of solar and wind generation and hydro inflows; combustion and boiler efficiency in thermal plants; predictive maintenance of generating units; monitoring of stack emissions"},
    {"name": "Grid operations and reliability", "layer": "L2", "desc": "Day-ahead and intra-day load forecasting for load despatch centres; scheduling and despatch; forecasting of power prices; demand response; fault prediction and outage management; integration of variable renewable energy"},
    {"name": "Distribution network management", "layer": "L2", "desc": "Smart meter analytics and load profiling; detection of theft, meter tampering and technical losses; inspection of lines, transformers and substations from drone and image data; management of vegetation near lines"},
    {"name": "Consumer services and demand-side management", "layer": "L2", "desc": "Billing and collections; multilingual consumer helplines and complaint handling; energy efficiency advisory for buildings and industry; support for consumers adopting rooftop solar"},
    {"name": "Battery storage, electric mobility and distributed energy", "layer": "L2", "desc": "Battery health and performance analytics; siting of EV charging infrastructure; integration of rooftop solar and other distributed generation; operation of microgrids"},
    {"name": "Utility operations and workforce", "layer": "L3", "desc": "Asset registers and maintenance planning; procurement of fuel and equipment; preparation of regulatory filings and tariff petitions; training, job aids and safety analytics for field staff and linemen"},
    {"name": "Carbon accounting and emissions reporting", "layer": "L3", "desc": "Measurement and reporting of emissions from power plants and utilities; carbon accounting for buildings and industry; tracking of renewable energy certificates"},
    {"name": "Energy research acceleration", "layer": "L4", "desc": "Discovery of materials for batteries and solar cells; grid simulation and digital twins; research on green hydrogen and new storage technologies"},
  ],
  "Environmental Conservation and Sustainability": [
    {"name": "Hazard, risk and vulnerability assessment", "layer": "L1", "desc": "Mapping of hazards, exposure and vulnerability; projection of climate risks; planning of mitigation"},
    {"name": "Forecasting and early warning", "layer": "L2", "desc": "Weather forecasting and nowcasting; forecasting of floods, cyclones, heatwaves, landslides, lightning and forest fires; impact-based warnings and their dissemination"},
    {"name": "Emergency response support", "layer": "L2", "desc": "Assessment of damage from satellite and drone imagery; situational awareness; allocation of resources; multilingual emergency communication. Also: ambulance, police and fire dispatch"},
    {"name": "Recovery and reconstruction", "layer": "L2", "desc": "Estimation of losses; verification of compensation claims; assessment of the resilience of infrastructure"},
    {"name": "Environmental and emissions monitoring", "layer": "L2", "desc": "Monitoring of air and water quality, forest cover and biodiversity; measurement, reporting and verification of emissions. Also: air quality sensor networks and pollution forecasts"},
    {"name": "Climate adaptation and resource management", "layer": "L2", "desc": "Management of water resources; heat action planning; management of urban flooding; forecasting of renewable energy generation"},
    {"name": "Operations and capacity of disaster management authorities", "layer": "L3", "desc": "Emergency operations centres; training and simulation; records of incidents and relief"},
    {"name": "Climate and earth system research", "layer": "L4", "desc": "AI-based weather and climate models; downscaling of climate projections"},
  ],
  "Food Production and Distribution": [
    {"name": "Food security and supply intelligence", "layer": "L1", "desc": "Forecasting of food grain production, procurement and stocks; monitoring of prices of essential commodities; targeting of food security schemes"},
    {"name": "Post-harvest quality and market linkage", "layer": "L2", "desc": "Grading and assaying of produce; monitoring of storage; price discovery; linkage with electronic markets. Also: mandi price forecasting, procurement, warehousing"},
    {"name": "Food processing, quality and safety", "layer": "L2", "desc": "Detection of adulteration and contamination; inspection of food businesses; quality control in food processing units"},
    {"name": "Public distribution and food supply chain", "layer": "L2", "desc": "Allocation and movement of food grains; detection of diversion and leakage at fair price shops; authentication of beneficiaries and portability under One Nation One Ration Card"},
    {"name": "Consumer services and nutrition programmes", "layer": "L2", "desc": "Multilingual grievance handling for ration card holders; monitoring of nutrition programmes such as PM POSHAN and take-home rations"},
    {"name": "Operations of food and civil supplies departments", "layer": "L3", "desc": "Management and de-duplication of ration cards; operations of warehouses and depots; audit of food subsidy claims"},
    {"name": "Food research", "layer": "L4", "desc": "Post-harvest technology and shelf life; research on food fortification and nutrition"},
  ],
  "Governance and Administration": [
    {"name": "Policy, budget and scheme intelligence", "layer": "L1", "desc": "Monitoring of schemes through dashboards, data quality checks and public feedback; budget forecasting and analysis of spending patterns; targeting of welfare schemes; analysis of crime hotspots"},
    {"name": "Scheme discovery and citizen services", "layer": "L2", "desc": "Eligibility checks and scheme recommendations; multilingual helpdesks for citizens and taxpayers, including filing help; legal aid assistants and information on rights"},
    {"name": "Application processing and verification", "layer": "L2", "desc": "Form checks, approvals and document verification; verification of caste, income and domicile certificates; verification of beneficiaries and detection of duplicates; life certificates for pensioners"},
    {"name": "Revenue, tax and welfare payments", "layer": "L2", "desc": "Detection of fake GST invoices and scrutiny of returns; land survey mapping, property tax and stamp duty valuation; reconciliation of DBT payments and detection of leakage in PDS and welfare schemes"},
    {"name": "Policing and investigation", "layer": "L2", "desc": "Search of CCTV footage and tracing of missing persons; linking of FIRs, call records, people and vehicles; tracing of online fraud and deepfakes; digital and document forensics"},
    {"name": "Courts and legal services", "layer": "L2", "desc": "Transcription of hearings and depositions; case summaries, listing, scheduling and case status; drafting of petitions; review of contracts; search of judgments"},
    {"name": "Records and file work", "layer": "L3", "desc": "Digitisation of land records, old registers and files; drafting of file notes, letters and meeting summaries"},
    {"name": "Procurement, audit and payroll", "layer": "L3", "desc": "Tender drafting, bid evaluation and vendor risk; analysis of risky vouchers and local body audits; detection of payroll anomalies"},
    {"name": "Human resources", "layer": "L3", "desc": "Attendance, transfers, payroll analytics, employee feedback and people analytics; training of officials"},
    {"name": "Governance research", "layer": "L4", "desc": "Evaluation of policies and schemes; research on public administration using administrative data"},
  ],
  "Healthcare, Wellness and Family Welfare": [
    {"name": "Population health intelligence", "layer": "L1", "desc": "Disease surveillance and outbreak prediction; risk stratification of populations; targeting of interventions; monitoring of national health programmes. Also: vector-borne disease forecasting"},
    {"name": "Citizen health information, self-assessment and service navigation", "layer": "L2", "desc": "Multilingual health helplines; symptom assessment and self-triage; discovery of health services; health promotion and behaviour change communication. Also: telemedicine support, emergency (EMT) triage"},
    {"name": "Screening and diagnostic support", "layer": "L2", "desc": "Image-based screening and diagnosis (radiology, pathology, ophthalmology, dermatology, ultrasound); signal-based screening (ECG, cough sounds, foetal monitoring); risk scores from clinical and laboratory data. Also: TB, lung, eye, cancer, anaemia and diabetes screening; high-risk pregnancy and child growth monitoring"},
    {"name": "Clinical decision support and continuity of care", "layer": "L2", "desc": "Treatment guidance and prescribing support; adherence monitoring; remote monitoring of patients; referral support. Also: ward early warning and ICU monitoring"},
    {"name": "Clinical documentation and health records", "layer": "L3", "desc": "Ambient clinical documentation; summarisation of records and discharge summaries; coding to national and international standards; structuring of records for ABDM. Also: records digitisation; duplicate health ID detection and ABHA linking"},
    {"name": "Health systems operations and financing", "layer": "L3", "desc": "Forecasting and management of drugs and supplies; hospital operations; processing of insurance claims and detection of fraud; planning of capacity and human resources. Also: PM-JAY claims processing and fraud checks"},
    {"name": "Capacity building of the health workforce", "layer": "L3", "desc": "Training, job aids and competency assessment for doctors, nurses, ANMs and ASHAs"},
    {"name": "Health research acceleration", "layer": "L4", "desc": "Drug and vaccine discovery; design of clinical trials and recruitment of participants; pharmacovigilance; generation of real-world evidence"},
  ],
  "Housing, Urban Planning and Infrastructure": [
    {"name": "Urban and infrastructure planning intelligence", "layer": "L1", "desc": "Land use and master planning; property mapping; monitoring of urban growth and encroachment from satellite imagery; planning of housing; monitoring of infrastructure projects"},
    {"name": "Water supply", "layer": "L2", "desc": "Leak detection and reduction of non-revenue water; forecasting of water demand; monitoring of water quality"},
    {"name": "Sanitation and solid waste management", "layer": "L2", "desc": "Monitoring of sewers and septage; optimisation of waste collection routes; monitoring of garbage vulnerable points"},
    {"name": "Inspection and maintenance of roads, bridges and buildings", "layer": "L2", "desc": "Detection of potholes and road defects; structural health of bridges and buildings; monitoring of construction progress and quality"},
    {"name": "Public spaces and crowd management", "layer": "L2", "desc": "Detection of crowd density at melas, stations and temples; monitoring of street lighting and public facilities"},
    {"name": "Municipal citizen services", "layer": "L2", "desc": "Checks on building plans and approvals; property tax assessment; multilingual complaint handling for civic issues"},
    {"name": "Operations of urban local bodies", "layer": "L3", "desc": "Integrated command and control centres; revenue and asset registers; deployment of staff"},
    {"name": "Urban research", "layer": "L4", "desc": "Digital twins of cities; research on urban heat, building materials and housing"},
  ],
  "Transportation, Logistics and Mobility": [
    {"name": "Transport and logistics planning intelligence", "layer": "L1", "desc": "Analysis of travel demand and freight flows; planning of routes and networks; analytics of logistics cost and performance"},
    {"name": "Traffic management and road safety", "layer": "L2", "desc": "Signal timing and adaptive traffic control; detection of traffic violations; identification of accident black spots; parking management"},
    {"name": "Public transport operations", "layer": "L2", "desc": "Bus route and schedule optimisation; ridership forecasting; bus and metro arrival information in Indian languages; fleet maintenance"},
    {"name": "Freight and logistics", "layer": "L2", "desc": "Route planning, fleet management, warehousing and last-mile delivery; tracking of consignments; operations of ports and terminals"},
    {"name": "Vehicle and driver services", "layer": "L2", "desc": "Driving licence tests; vehicle registration and fitness checks; enforcement of permits and tolls"},
    {"name": "Operations of transport departments and undertakings", "layer": "L3", "desc": "Revenue and ticketing analytics; management of depots and workshops; rostering of crew"},
    {"name": "Mobility research", "layer": "L4", "desc": "Research on electric mobility and charging; connected and autonomous vehicles; simulation of traffic"},
  ],
};

// Sector Agnostic first, the rest alphabetical.
export const SECTOR_LIST: string[] = Object.keys(CAPABILITIES);

// Capability names are unique across sectors, so a name is enough to say where it belongs.
export const CAPABILITY_SECTOR: Record<string, string> = Object.fromEntries(
  Object.entries(CAPABILITIES).flatMap(([s, cs]) => cs.map((c) => [c.name, s]))
);

// Every capability name allowed for the sectors chosen.
export const allowedCapabilities = (sectors: unknown): string[] =>
  (Array.isArray(sectors) ? sectors : []).flatMap((s) => (CAPABILITIES[s] || []).map((c) => c.name));
