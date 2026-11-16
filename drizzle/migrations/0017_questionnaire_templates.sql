CREATE TABLE public.questionnaire_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid DEFAULT auth.uid(),
  title text NOT NULL,
  description text,
  is_default boolean DEFAULT false,
  questions jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.questionnaire_templates TO authenticated;
GRANT ALL ON public.questionnaire_templates TO service_role;

ALTER TABLE public.questionnaire_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "templates select" ON public.questionnaire_templates FOR SELECT TO authenticated USING (owner_id IS NULL OR owner_id = auth.uid());
CREATE POLICY "own templates insert" ON public.questionnaire_templates FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own templates update" ON public.questionnaire_templates FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own templates delete" ON public.questionnaire_templates FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE INDEX questionnaire_templates_owner_idx ON public.questionnaire_templates (owner_id, created_at DESC);

-- Seed Preset 1: Standard GDPR DPIA (Default)
INSERT INTO public.questionnaire_templates (owner_id, title, description, is_default, questions)
VALUES (
  NULL,
  'Standard GDPR DPIA',
  'Comprehensive 19-point assessment based on EU GDPR Article 35 and EDPB guidelines.',
  true,
  '[
    {"id":"p1","section":"Processing description","type":"text","prompt":"What personal data is processed?","help":"List categories such as name, email, location, device identifiers."},
    {"id":"p2","section":"Processing description","type":"text","prompt":"Who are the data subjects and how many are affected?"},
    {"id":"p3","section":"Processing description","type":"text","prompt":"Which systems, vendors or integrations receive the data?"},
    {"id":"p4","section":"Processing description","type":"yesno","prompt":"Is data transferred outside the EEA?","weight":2},
    {"id":"n1","section":"Necessity & proportionality","type":"text","prompt":"What is the lawful basis for the processing?"},
    {"id":"n2","section":"Necessity & proportionality","type":"yesno","prompt":"Could the purpose be achieved with less personal data?","weight":1},
    {"id":"n3","section":"Necessity & proportionality","type":"text","prompt":"What is the retention period and deletion routine?"},
    {"id":"n4","section":"Necessity & proportionality","type":"yesno","prompt":"Are individuals informed with a clear privacy notice?"},
    {"id":"r1","section":"Risks to individuals","type":"yesno","prompt":"Are special category or criminal offence data processed?","weight":3},
    {"id":"r2","section":"Risks to individuals","type":"yesno","prompt":"Does the processing involve automated decision-making or profiling?","weight":2},
    {"id":"r3","section":"Risks to individuals","type":"yesno","prompt":"Are vulnerable individuals (children, patients, employees) involved?","weight":2},
    {"id":"r4","section":"Risks to individuals","type":"yesno","prompt":"Is data matched or combined from several sources?","weight":1},
    {"id":"r5","section":"Risks to individuals","type":"yesno","prompt":"Is systematic monitoring or tracking involved?","weight":2},
    {"id":"r6","section":"Risks to individuals","type":"text","prompt":"Describe the worst realistic harm to an individual."},
    {"id":"s1","section":"Safeguards & measures","type":"yesno","prompt":"Is data encrypted in transit and at rest?"},
    {"id":"s2","section":"Safeguards & measures","type":"yesno","prompt":"Is access restricted by role and reviewed regularly?"},
    {"id":"s3","section":"Safeguards & measures","type":"yesno","prompt":"Is a data processing agreement in place with every processor?"},
    {"id":"s4","section":"Safeguards & measures","type":"text","prompt":"What measures reduce the risks identified above?"},
    {"id":"s5","section":"Safeguards & measures","type":"yesno","prompt":"Has the DPO or privacy lead reviewed this assessment?"}
  ]'::jsonb
);

-- Seed Preset 2: 15-Question Fast Track (Triage for Low-Risk Systems)
INSERT INTO public.questionnaire_templates (owner_id, title, description, is_default, questions)
VALUES (
  NULL,
  '15-Question Fast Track',
  'Expedited triage assessment for low-risk internal tools, minor website updates, and low-scale processing.',
  false,
  '[
    {"id":"ft1","section":"Overview","type":"text","prompt":"What is the primary operational objective of this system?"},
    {"id":"ft2","section":"Overview","type":"text","prompt":"What personal data attributes are captured or accessed?"},
    {"id":"ft3","section":"Overview","type":"yesno","prompt":"Does this service collect data directly from the user?","weight":1},
    {"id":"ft4","section":"Data Scope","type":"yesno","prompt":"Is the data volume under 1,000 individuals?","weight":0},
    {"id":"ft5","section":"Data Scope","type":"yesno","prompt":"Are special category or financial details excluded entirely?","weight":0},
    {"id":"ft6","section":"Data Scope","type":"yesno","prompt":"Is any public profiling or automated scoring conducted?","weight":3},
    {"id":"ft7","section":"Architecture","type":"text","prompt":"Which hosting provider and cloud region stores the records?"},
    {"id":"ft8","section":"Architecture","type":"yesno","prompt":"Are international data transfers prevented or shielded by SCCs?","weight":2},
    {"id":"ft9","section":"Architecture","type":"yesno","prompt":"Are third-party analytics or tracker pixels embedded?","weight":2},
    {"id":"ft10","section":"Controls","type":"yesno","prompt":"Is Single Sign-On (SSO) with MFA mandatory for admin access?","weight":0},
    {"id":"ft11","section":"Controls","type":"yesno","prompt":"Is database encryption enabled at rest?","weight":0},
    {"id":"ft12","section":"Controls","type":"text","prompt":"What is the exact data retention schedule?"},
    {"id":"ft13","section":"Governance","type":"yesno","prompt":"Is a signed Data Processing Addendum (DPA) on file?","weight":1},
    {"id":"ft14","section":"Governance","type":"yesno","prompt":"Can data subjects exercise deletion and export upon request?","weight":1},
    {"id":"ft15","section":"Governance","type":"text","prompt":"Who is the assigned internal system owner accountable for this tool?"}
  ]'::jsonb
);

-- Seed Preset 3: NIST Privacy Framework
INSERT INTO public.questionnaire_templates (owner_id, title, description, is_default, questions)
VALUES (
  NULL,
  'NIST Privacy Framework',
  'Aligned with the NIST Privacy Framework Core: Identify-P, Govern-P, Control-P, Communicate-P, and Protect-P.',
  false,
  '[
    {"id":"nist_id1","section":"Identify-P (Inventory & Context)","type":"text","prompt":"ID.IM-P: What systems, applications, and services process personal information?"},
    {"id":"nist_id2","section":"Identify-P (Inventory & Context)","type":"text","prompt":"ID.BE-P: What business mission or objective does this processing support?"},
    {"id":"nist_id3","section":"Identify-P (Inventory & Context)","type":"yesno","prompt":"ID.RA-P: Have privacy risk assessments been conducted for this data processing lifecycle?","weight":2},
    {"id":"nist_gov1","section":"Govern-P (Governance & Culture)","type":"text","prompt":"GV.PO-P: What organizational privacy policies govern this processing?"},
    {"id":"nist_gov2","section":"Govern-P (Governance & Culture)","type":"yesno","prompt":"GV.RM-P: Are workforce members trained on privacy requirements relevant to their duties?","weight":1},
    {"id":"nist_gov3","section":"Govern-P (Governance & Culture)","type":"yesno","prompt":"GV.PO-P3: Are third-party vendor risks reviewed and monitored periodically?","weight":2},
    {"id":"nist_ctrl1","section":"Control-P (Data Management)","type":"yesno","prompt":"CT.PO-P: Are mechanisms in place to enforce data minimization principles?","weight":2},
    {"id":"nist_ctrl2","section":"Control-P (Data Management)","type":"text","prompt":"CT.DM-P: How are data retention and disposal schedules executed and verified?"},
    {"id":"nist_ctrl3","section":"Control-P (Data Management)","type":"yesno","prompt":"CT.DP-P: Is de-identification, pseudonymization, or tokenization implemented where applicable?","weight":1},
    {"id":"nist_com1","section":"Communicate-P (Transparency)","type":"text","prompt":"CM.PO-P: How are individuals notified about data processing practices and choices?"},
    {"id":"nist_com2","section":"Communicate-P (Transparency)","type":"yesno","prompt":"CM.AW-P: Are mechanisms provided for individuals to submit privacy inquiries and complaints?","weight":1},
    {"id":"nist_com3","section":"Communicate-P (Transparency)","type":"yesno","prompt":"CM.AW-P2: Are consent preferences recorded with timestamps and audit trails?","weight":1},
    {"id":"nist_pr1","section":"Protect-P (Data Protection)","type":"yesno","prompt":"PR.AC-P: Is physical and logical access to data restricted to authorized personnel?","weight":2},
    {"id":"nist_pr2","section":"Protect-P (Data Protection)","type":"yesno","prompt":"PR.DS-P: Is personal data protected in transit using TLS 1.3 or modern ciphers?","weight":1},
    {"id":"nist_pr3","section":"Protect-P (Data Protection)","type":"yesno","prompt":"PR.DS-P2: Is personal data protected at rest with AES-256 or equivalent standards?","weight":1},
    {"id":"nist_pr4","section":"Protect-P (Data Protection)","type":"yesno","prompt":"PR.MA-P: Are system audit logs generated, tamper-protected, and reviewed for anomalies?","weight":1},
    {"id":"nist_pr5","section":"Protect-P (Data Protection)","type":"yesno","prompt":"PR.IP-P: Is an incident response and data breach notification plan established and tested?","weight":2}
  ]'::jsonb
);
