export const L = (en, ur, roman) => ({ en, ur, roman });
const yes = { value: "yes", label: L("Yes", "جی ہاں", "Haan") };
const no = { value: "no", label: L("No", "نہیں", "Nahi") };
const unknown = {
  value: "unknown",
  label: L("Not sure", "معلوم نہیں", "Pata nahi"),
};
const question = (id, label, options = [yes, no, unknown], when) => ({
  id,
  label,
  options,
  ...(when ? { when } : {}),
});
const option = (value, en, ur, roman) => ({ value, label: L(en, ur, roman) });
const adult = question(
  "ageGroup",
  L(
    "Which age group is the applicant in?",
    "درخواست گزار کی عمر کس گروپ میں ہے؟",
    "Applicant ki umar kis group mein hai?",
  ),
  [
    option("adult", "18 or older", "۱۸ سال یا زیادہ", "18 saal ya zyada"),
    option("minor", "Under 18", "۱۸ سال سے کم", "18 saal se kam"),
  ],
);
const location = question(
  "location",
  L(
    "Where are you applying?",
    "آپ کہاں درخواست دے رہے ہیں؟",
    "Aap kahan apply kar rahe hain?",
  ),
  [
    option("karachi", "Karachi", "کراچی", "Karachi"),
    option("lahore", "Lahore", "لاہور", "Lahore"),
    option("islamabad", "Islamabad", "اسلام آباد", "Islamabad"),
    option("other", "Another location", "دوسری جگہ", "Koi aur jagah"),
  ],
);
const citizenship = question(
  "citizen",
  L(
    "Are you a Pakistani citizen?",
    "کیا آپ پاکستانی شہری ہیں؟",
    "Kya aap Pakistani shehri hain?",
  ),
);
const baseBlockers = [
  {
    when: { field: "citizen", eq: "no" },
    message: L(
      "This workflow needs a citizenship review by the department.",
      "محکمے سے شہریت کے متعلق رہنمائی لیں۔",
      "Department se citizenship ke bare mein rehnumai lein.",
    ),
  },
  {
    when: { field: "citizen", eq: "unknown" },
    message: L(
      "Confirm the applicable citizenship route with the department.",
      "شہریت کے متعلق طریقۂ کار کی تصدیق کریں۔",
      "Citizenship ka applicable tareeqa confirm karein.",
    ),
  },
];
const req = (id, label, sourceKey, keywords, when) => ({
  id,
  label,
  sourceKey,
  keywords,
  required: true,
  ...(when ? { when } : {}),
});
const step = (id, title, body, sourceKey) => ({ id, title, body, sourceKey });
export const services = [
  {
    id: "cnic",
    name: "CNIC",
    department: "NADRA",
    label: L(
      "National identity card",
      "قومی شناختی کارڈ",
      "Qaumi shanakhti card",
    ),
    description: L(
      "New card, renewal, lost card or a change of details.",
      "نیا کارڈ، تجدید، گم شدہ کارڈ یا معلومات کی تبدیلی۔",
      "Naya card, renewal, gumshuda card ya details ki tabdeeli.",
    ),
    scenarios: ["new", "renewal", "lost", "damaged", "modification"],
  },
  {
    id: "passport",
    name: "Passport",
    department: "DGI&P",
    label: L("Passport services", "پاسپورٹ کی خدمات", "Passport ki sahooliyat"),
    description: L(
      "Prepare for your first passport or a renewal.",
      "پہلے پاسپورٹ یا تجدید کی تیاری کریں۔",
      "Pehle passport ya renewal ki tayyari karein.",
    ),
    scenarios: ["new", "renewal", "lost", "damaged", "modification"],
  },
  {
    id: "domicile",
    name: "Domicile",
    department: "District administration",
    label: L(
      "Domicile certificate",
      "ڈومیسائل سرٹیفکیٹ",
      "Domicile certificate",
    ),
    description: L(
      "Find the right district and prepare your documents.",
      "درست ضلع معلوم کریں اور دستاویزات تیار کریں۔",
      "Sahi district maloom karein aur documents tayyar karein.",
    ),
    scenarios: ["new", "modification"],
  },
];
export const scenarioLabels = {
  new: L("First application", "پہلی درخواست", "Pehli application"),
  renewal: L("Renewal", "تجدید", "Renewal"),
  lost: L("Lost document", "گم شدہ دستاویز", "Gumshuda document"),
  damaged: L("Damaged document", "خراب دستاویز", "Kharab document"),
  modification: L(
    "Change of details",
    "معلومات میں تبدیلی",
    "Details mein tabdeeli",
  ),
};
export const sourceSeeds = [
  {
    key: "nadra-cnic",
    title: "NADRA — CNIC services",
    url: "https://www.nadra.gov.pk/identity/identity-cnic",
    serviceIds: ["cnic"],
    reviewStatus: "draft",
    lastVerified: null,
    retrievedAt: null,
    excerpt: "",
    reviewNote:
      "Source page could not be accessed during this build. CNIC seed checklists are explicitly illustrative and cannot produce a Ready decision. Import and review the current official procedure before publishing verified guidance.",
  },
  {
    key: "dgip-adult",
    title: "DGI&P — General requirements for passport",
    url: "https://dgip.gov.pk/passport/ordinary-passport.php",
    serviceIds: ["passport"],
    reviewStatus: "reviewed",
    retrievedAt: "2026-09-13T13:50:00Z",
    lastVerified: "2026-09-13T13:50:00Z",
    excerpt:
      "Adult applicants: valid CNIC/NICOP and copy; previous passport and copy if issued; departmental NOC for government, semi-government or autonomous-body employees; foreign passport and copy for dual nationals. Lost-passport cases require a police report with the previous passport number. Personal-detail changes require updating CNIC/NICOP first. Applicants attend the passport office for photograph, biometrics, data entry, verification, interview, payment and collection. The page contains inconsistent delivery-time statements; confirm timing directly.",
    reviewNote:
      "Manually reviewed official adult in-person requirements. Timing is intentionally not quantified because the same page conflicts. Minor/overseas/special cases are referred for review. No guarantee of approval.",
  },
  {
    key: "karachi-domicile",
    title: "Commissioner Karachi — District office directory",
    url: "https://commissionerkarachi.gos.pk/dc-office",
    serviceIds: ["domicile"],
    reviewStatus: "draft",
    retrievedAt: "2026-09-13T13:50:00Z",
    lastVerified: null,
    excerpt:
      "The Commissioner Karachi directory links to district offices, including Karachi South. It does not establish a complete domicile eligibility or document checklist.",
    reviewNote:
      "Directory located, but the district procedure was not verified. Domicile seed checklists are illustrative and cannot produce Ready. Review the applicable district rules before publication.",
  },
];
const genericFee = L(
  "Check the current fee on the official portal.",
  "موجودہ فیس سرکاری پورٹل پر دیکھیں۔",
  "Current fee official portal par dekhein.",
);
const genericTime = L(
  "Confirm processing time with the department.",
  "مدت کی محکمے سے تصدیق کریں۔",
  "Processing time department se confirm karein.",
);
const demoNotice = L(
  "Illustrative workflow. Official requirements still need review.",
  "مثالی طریقۂ کار۔ سرکاری شرائط کی تصدیق باقی ہے۔",
  "Misali workflow. Official requirements ki tasdeeq baqi hai.",
);
function cnic(scenario) {
  const sourceKey = "nadra-cnic";
  const questions = [citizenship, adult, location];
  if (scenario === "new")
    questions.push(
      question(
        "familyDocument",
        L(
          "Do you have a family member’s identity document available?",
          "کیا خاندان کے کسی فرد کی شناختی دستاویز موجود ہے؟",
          "Kya family member ka identity document available hai?",
        ),
      ),
    );
  if (scenario === "modification")
    questions.push(
      question(
        "addressChange",
        L(
          "Does the change involve your address?",
          "کیا تبدیلی پتے سے متعلق ہے؟",
          "Kya address change karna hai?",
        ),
      ),
    );
  const requirements = [
    req(
      "official-checklist",
      L(
        "Confirm NADRA’s applicable checklist",
        "نادرا کی متعلقہ فہرست کی تصدیق",
        "NADRA ki applicable checklist confirm karein",
      ),
      sourceKey,
      ["checklist", "nadra"],
    ),
  ];
  if (scenario !== "lost")
    requirements.push(
      req(
        "identity-record",
        L(
          "Identity record requested by NADRA — demo item",
          "نادرا کی مطلوبہ شناختی دستاویز — مثالی آئٹم",
          "NADRA ka required identity record — demo item",
        ),
        sourceKey,
        ["identity", "cnic", "شناخت"],
      ),
    );
  else
    requirements.push(
      req(
        "replacement-details",
        L(
          "Replacement details requested by NADRA — demo item",
          "نادرا کی مطلوبہ متبادل معلومات — مثالی آئٹم",
          "Replacement details — demo item",
        ),
        sourceKey,
        ["replacement", "lost", "cnic"],
      ),
    );
  if (scenario === "new")
    requirements.push(
      req(
        "family-record",
        L(
          "Family evidence, if requested — demo item",
          "خاندانی ثبوت، اگر مطلوب ہو — مثالی آئٹم",
          "Family evidence agar manga jaye — demo item",
        ),
        sourceKey,
        ["family", "parent"],
      ),
    );
  return {
    title: L(
      `CNIC · ${scenarioLabels[scenario].en}`,
      `شناختی کارڈ · ${scenarioLabels[scenario].ur}`,
      `CNIC · ${scenarioLabels[scenario].roman}`,
    ),
    description: demoNotice,
    educational: true,
    questions,
    requirements,
    blockers: [
      ...baseBlockers,
      {
        when: { field: "ageGroup", eq: "minor" },
        message: L(
          "Ask NADRA about the appropriate under-18 identity service.",
          "نادرا سے ۱۸ سال سے کم عمر کی شناختی خدمت پوچھیں۔",
          "NADRA se under-18 identity service poochein.",
        ),
      },
    ],
    steps: [
      step(
        "confirm",
        L(
          "Confirm your category",
          "اپنی قسم کی تصدیق",
          "Apni category confirm karein",
        ),
        L(
          "Use NADRA’s official service information before preparing documents.",
          "دستاویزات کی تیاری سے پہلے نادرا کی سرکاری معلومات دیکھیں۔",
          "Documents se pehle NADRA ki official information dekhein.",
        ),
        sourceKey,
      ),
      step(
        "prepare",
        L(
          "Prepare the requested evidence",
          "مطلوبہ ثبوت تیار کریں",
          "Required evidence tayyar karein",
        ),
        L(
          "Replace this demo checklist with the current official requirements.",
          "مثالی فہرست کی جگہ موجودہ سرکاری شرائط کی تصدیق کریں۔",
          "Demo checklist ki jagah current official requirements confirm karein.",
        ),
        sourceKey,
      ),
      step(
        "route",
        L("Continue with NADRA", "نادرا سے رجوع کریں", "NADRA se rabta karein"),
        L(
          "Confirm whether your case uses PakID or a registration centre.",
          "تصدیق کریں کہ آپ کا معاملہ پاک آئی ڈی یا رجسٹریشن مرکز کے ذریعے ہوگا۔",
          "Confirm karein ke PakID use hoga ya registration centre.",
        ),
        sourceKey,
      ),
    ],
    sourceKeys: [sourceKey],
    officialUrl: "https://www.nadra.gov.pk/",
    feeNote: genericFee,
    timingNote: genericTime,
  };
}
function passport(scenario) {
  const sourceKey = "dgip-adult";
  const questions = [
    citizenship,
    adult,
    location,
    question(
      "overseas",
      L(
        "Are you applying from outside Pakistan?",
        "کیا آپ پاکستان سے باہر درخواست دے رہے ہیں؟",
        "Kya Pakistan ke bahar se apply kar rahe hain?",
      ),
    ),
    question(
      "governmentEmployee",
      L(
        "Are you a government, semi-government or autonomous-body employee?",
        "کیا آپ سرکاری، نیم سرکاری یا خودمختار ادارے کے ملازم ہیں؟",
        "Kya aap government, semi-government ya autonomous idare ke employee hain?",
      ),
    ),
    question(
      "dualNational",
      L(
        "Do you hold another nationality?",
        "کیا آپ دوسری شہریت بھی رکھتے ہیں؟",
        "Kya doosri nationality bhi hai?",
      ),
    ),
  ];
  if (scenario === "new")
    questions.push(
      question(
        "previousIssued",
        L(
          "Have you ever been issued a passport?",
          "کیا پہلے کبھی پاسپورٹ جاری ہوا ہے؟",
          "Kya pehle kabhi passport issue hua hai?",
        ),
      ),
    );
  if (scenario === "modification")
    questions.push(
      question(
        "identityUpdated",
        L(
          "Have the relevant details been updated on your CNIC/NICOP?",
          "کیا متعلقہ معلومات شناختی کارڈ پر تبدیل ہو چکی ہیں؟",
          "Kya relevant details CNIC/NICOP par update ho chuki hain?",
        ),
      ),
    );
  const requirements = [
    req(
      "valid-identity",
      L(
        "Valid CNIC/NICOP + copy",
        "درست شناختی کارڈ اور نقل",
        "Valid CNIC/NICOP aur copy",
      ),
      sourceKey,
      ["cnic", "nicop", "identity", "شناخت"],
    ),
    req(
      "noc",
      L("Departmental NOC", "محکمے کا این او سی", "Department ka NOC"),
      sourceKey,
      ["noc", "no objection"],
      { field: "governmentEmployee", eq: "yes" },
    ),
    req(
      "foreign-passport",
      L(
        "Foreign passport + copy",
        "غیر ملکی پاسپورٹ اور نقل",
        "Foreign passport aur copy",
      ),
      sourceKey,
      ["passport"],
      { field: "dualNational", eq: "yes" },
    ),
  ];
  if (scenario === "new")
    requirements.push(
      req(
        "previous-passport",
        L(
          "Previous passport + copy",
          "پرانا پاسپورٹ اور نقل",
          "Purana passport aur copy",
        ),
        sourceKey,
        ["passport"],
        { field: "previousIssued", eq: "yes" },
      ),
    );
  if (
    scenario === "renewal" ||
    scenario === "modification" ||
    scenario === "damaged"
  )
    requirements.push(
      req(
        "previous-passport",
        L(
          "Previous passport + copy",
          "پرانا پاسپورٹ اور نقل",
          "Purana passport aur copy",
        ),
        sourceKey,
        ["passport"],
      ),
    );
  if (scenario === "lost")
    requirements.push(
      req(
        "police-report",
        L(
          "Police report with lost passport number",
          "گم شدہ پاسپورٹ نمبر والی پولیس رپورٹ",
          "Lost passport number wali police report",
        ),
        sourceKey,
        ["police", "report"],
      ),
    );
  const blockers = [
    ...baseBlockers,
    {
      when: { field: "ageGroup", eq: "minor" },
      message: L(
        "Minor applicants need a separate reviewed workflow. Consult DGI&P.",
        "نابالغ درخواست گزار کے الگ طریقۂ کار کے لیے محکمے سے رجوع کریں۔",
        "Minor applicant ke alag workflow ke liye DGI&P se rabta karein.",
      ),
    },
    {
      when: { field: "overseas", eq: "yes" },
      message: L(
        "This checklist covers adult in-person applications in Pakistan. Confirm your mission’s procedure.",
        "یہ فہرست پاکستان میں بالغ افراد کی درخواست کے لیے ہے۔ سفارت خانے سے تصدیق کریں۔",
        "Yeh Pakistan mein adult in-person checklist hai. Mission se confirm karein.",
      ),
    },
  ];
  for (const field of [
    "overseas",
    "governmentEmployee",
    "dualNational",
    ...(scenario === "new" ? ["previousIssued"] : []),
  ])
    blockers.push({
      when: { field, eq: "unknown" },
      message: L(
        "Resolve the uncertain answer before relying on this checklist.",
        "فہرست پر انحصار سے پہلے غیر واضح جواب کی تصدیق کریں۔",
        "Checklist par bharosa karne se pehle unclear jawab confirm karein.",
      ),
    });
  if (scenario === "modification")
    for (const eq of ["no", "unknown"])
      blockers.push({
        when: { field: "identityUpdated", eq },
        message: L(
          "Update or confirm CNIC/NICOP details first.",
          "پہلے شناختی کارڈ کی معلومات درست یا تصدیق کریں۔",
          "Pehle CNIC/NICOP details update ya confirm karein.",
        ),
      });
  return {
    title: L(
      `Passport · ${scenarioLabels[scenario].en}`,
      `پاسپورٹ · ${scenarioLabels[scenario].ur}`,
      `Passport · ${scenarioLabels[scenario].roman}`,
    ),
    description: L(
      "Adult, in-person preparation in Pakistan.",
      "پاکستان میں بالغ افراد کی بالمشافہ درخواست کی تیاری۔",
      "Pakistan mein adult in-person application ki tayyari.",
    ),
    educational: false,
    questions,
    requirements,
    blockers,
    steps: [
      step(
        "documents",
        L(
          "Prepare documents",
          "دستاویزات تیار کریں",
          "Documents tayyar karein",
        ),
        L(
          "Bring applicable originals and copies.",
          "متعلقہ اصل دستاویزات اور نقول لائیں۔",
          "Applicable originals aur copies lein.",
        ),
        sourceKey,
      ),
      step(
        "visit",
        L(
          "Attend the passport office",
          "پاسپورٹ دفتر جائیں",
          "Passport office jayein",
        ),
        L(
          "Photograph, biometrics and data entry.",
          "تصویر، بایومیٹرکس اور معلومات کا اندراج۔",
          "Photo, biometrics aur data entry.",
        ),
        sourceKey,
      ),
      step(
        "review",
        L("Review and payment", "جانچ اور ادائیگی", "Review aur payment"),
        L(
          "Verification, interview and fee payment.",
          "تصدیق، انٹرویو اور فیس کی ادائیگی۔",
          "Verification, interview aur fee payment.",
        ),
        sourceKey,
      ),
      step(
        "collect",
        L(
          "Collect your passport",
          "پاسپورٹ وصول کریں",
          "Passport receive karein",
        ),
        L(
          "Follow the department’s collection instructions.",
          "محکمے کی وصولی کی ہدایات پر عمل کریں۔",
          "Department ki collection instructions follow karein.",
        ),
        sourceKey,
      ),
    ],
    sourceKeys: [sourceKey],
    officialUrl: "https://dgip.gov.pk/passport/ordinary-passport.php",
    feeNote: genericFee,
    timingNote: L(
      "Official page has conflicting timelines. Confirm with DGI&P.",
      "سرکاری صفحے پر مدت میں تضاد ہے۔ محکمے سے تصدیق کریں۔",
      "Official page ki timelines conflicting hain. DGI&P se confirm karein.",
    ),
  };
}
function domicile(scenario) {
  const sourceKey = "karachi-domicile";
  return {
    title: L(
      `Domicile · ${scenarioLabels[scenario].en}`,
      `ڈومیسائل · ${scenarioLabels[scenario].ur}`,
      `Domicile · ${scenarioLabels[scenario].roman}`,
    ),
    description: demoNotice,
    educational: true,
    questions: [
      citizenship,
      location,
      question(
        "district",
        L(
          "Which Karachi district applies to you?",
          "آپ کا متعلقہ کراچی ضلع کون سا ہے؟",
          "Aap ka relevant Karachi district kaunsa hai?",
        ),
        [
          option("south", "Karachi South", "کراچی جنوبی", "Karachi South"),
          option("other", "Another district", "دوسرا ضلع", "Doosra district"),
          unknown,
        ],
        { field: "location", eq: "karachi" },
      ),
      question(
        "existingDomicile",
        L(
          "Do you already have a domicile from another district?",
          "کیا پہلے کسی دوسرے ضلع کا ڈومیسائل ہے؟",
          "Kya pehle kisi aur district ka domicile hai?",
        ),
      ),
      question(
        "addressDifference",
        L(
          "Are your current and permanent addresses different?",
          "کیا موجودہ اور مستقل پتے مختلف ہیں؟",
          "Kya current aur permanent addresses alag hain?",
        ),
      ),
    ],
    requirements: [
      req(
        "district-checklist",
        L(
          "Confirm the district’s document checklist",
          "ضلع کی دستاویزات کی فہرست کی تصدیق",
          "District ki document checklist confirm karein",
        ),
        sourceKey,
        ["checklist", "domicile"],
      ),
      req(
        "identity-record",
        L(
          "Identity evidence — illustrative item",
          "شناختی ثبوت — مثالی آئٹم",
          "Identity evidence — demo item",
        ),
        sourceKey,
        ["identity", "cnic"],
      ),
      req(
        "residence-record",
        L(
          "Residence evidence — illustrative item",
          "رہائش کا ثبوت — مثالی آئٹم",
          "Residence evidence — demo item",
        ),
        sourceKey,
        ["residence", "address"],
      ),
    ],
    blockers: [
      ...baseBlockers,
      {
        when: { field: "district", eq: "other" },
        message: L(
          "Use your district’s procedure; this pilot is scoped to Karachi South.",
          "اپنے ضلع کا طریقۂ کار دیکھیں؛ یہ نمونہ کراچی جنوبی تک محدود ہے۔",
          "Apne district ka procedure dekhein; pilot Karachi South tak hai.",
        ),
      },
      {
        when: { field: "existingDomicile", eq: "yes" },
        message: L(
          "Ask the district about the existing certificate before proceeding.",
          "آگے بڑھنے سے پہلے موجودہ سرٹیفکیٹ کے بارے میں ضلع سے پوچھیں۔",
          "Pehle existing certificate ke bare mein district se poochein.",
        ),
      },
      {
        when: { field: "addressDifference", eq: "yes" },
        message: L(
          "Have the district clarify which address and evidence apply.",
          "متعلقہ پتے اور ثبوت کی ضلع سے وضاحت لیں۔",
          "District se applicable address aur evidence confirm karein.",
        ),
      },
    ],
    steps: [
      step(
        "district",
        L("Confirm the district", "ضلع کی تصدیق", "District confirm karein"),
        L(
          "Use the official Karachi district-office directory.",
          "کراچی کی سرکاری ضلعی دفتر ڈائریکٹری دیکھیں۔",
          "Official Karachi district-office directory dekhein.",
        ),
        sourceKey,
      ),
      step(
        "checklist",
        L(
          "Confirm the checklist",
          "فہرست کی تصدیق",
          "Checklist confirm karein",
        ),
        L(
          "Ask the relevant office for current eligibility and document requirements.",
          "متعلقہ دفتر سے اہلیت اور دستاویزات کی موجودہ شرائط پوچھیں۔",
          "Relevant office se current eligibility aur documents poochein.",
        ),
        sourceKey,
      ),
      step(
        "apply",
        L(
          "Follow the official route",
          "سرکاری طریقہ اپنائیں",
          "Official route follow karein",
        ),
        L(
          "Proceed only after the district-specific procedure has been verified.",
          "ضلعی طریقۂ کار کی تصدیق کے بعد آگے بڑھیں۔",
          "District procedure verify hone ke baad proceed karein.",
        ),
        sourceKey,
      ),
    ],
    sourceKeys: [sourceKey],
    officialUrl: "https://commissionerkarachi.gos.pk/dc-office",
    feeNote: genericFee,
    timingNote: genericTime,
  };
}
export const procedureSeeds = services.flatMap((s) =>
  s.scenarios.map((scenario) => ({
    key: `${s.id}-${scenario}`,
    serviceId: s.id,
    scenario,
    version: 1,
    state: "published",
    spec: { cnic, passport, domicile }[s.id](scenario),
    sourceKeys: {
      cnic: ["nadra-cnic"],
      passport: ["dgip-adult"],
      domicile: ["karachi-domicile"],
    }[s.id],
  })),
);
