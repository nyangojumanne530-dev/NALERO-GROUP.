/** Picks a bilingual field, falling back to the other language when one is empty. */
export const pick = (row, field, lang) => row[`${field}_${lang}`] || row[`${field}_${lang === "sw" ? "en" : "sw"}`] || "";

const sw = {
  nav: { home: "Mwanzo", about: "Kuhusu NALERO", services: "Huduma Zetu", projects: "Miradi Iliyokamilika", assistant: "Msaidizi wa AI", contact: "Wasiliana Nasi", community: "Jiunge Nasi" },
  learnMore: "Soma Zaidi", viewProject: "Tazama Mradi", back: "Rudi", askAssistant: "Uliza Msaidizi", ourServices: "Tazama Huduma",
  noServices: "Huduma zitaonekana hapa zikishachapishwa.", noProjects: "Miradi itaonekana hapa ikishachapishwa.",
  completed: "Ulikamilika", office: "Ofisi yetu", callNow: "Piga Simu", whatsapp: "WhatsApp", email: "Barua Pepe",
  community: "JIUNGE NA JUMUIYA YA NALERO", communityText: "Pata taarifa za NALERO kupitia kundi letu la WhatsApp.", joinGroup: "JIUNGE NA KUNDI LETU LA WHATSAPP", noGroup: "Kiungo cha kundi kitawekwa hivi karibuni.",
  requestTitle: "Omba Huduma", name: "Jina kamili", phone: "Namba ya simu", emailOpt: "Barua pepe (si lazima)", service: "Huduma", other: "Nyingine", message: "Eleza unachohitaji", send: "Tuma Ombi", sent: "Asante. Ombi lako limepokelewa.",
  assistantName: "NALERO AI ASSISTANT", greeting: "Habari! Mimi ni NALERO AI ASSISTANT. Nikusaidie nini?", typing: "Naandika…", type: "Andika swali lako", chatSend: "Tuma",
  suggestions: ["Mnatoa huduma gani?", "Ofisi yenu iko wapi?", "Naombaje huduma?"],
  rights: "© 2026 ALL RIGHTS RESERVED", team: "NALERO ICT TEAM.", loading: "Inapakia…", notFound: "Ukurasa huu haupatikani.",
};

const en = {
  nav: { home: "Home", about: "About NALERO", services: "Our Services", projects: "Completed Projects", assistant: "AI Assistant", contact: "Contact Us", community: "Join Our Community" },
  learnMore: "Learn More", viewProject: "View Project", back: "Back", askAssistant: "Ask the Assistant", ourServices: "See Services",
  noServices: "Services will appear here once published.", noProjects: "Projects will appear here once published.",
  completed: "Completed", office: "Our office", callNow: "Call Now", whatsapp: "WhatsApp", email: "Email",
  community: "JOIN NALERO COMMUNITY", communityText: "Get NALERO updates in our WhatsApp group.", joinGroup: "JOIN OUR WHATSAPP GROUP", noGroup: "The group link will be added soon.",
  requestTitle: "Request a Service", name: "Full name", phone: "Phone number", emailOpt: "Email (optional)", service: "Service", other: "Other", message: "Tell us what you need", send: "Send Request", sent: "Thank you. We have received your request.",
  assistantName: "NALERO AI ASSISTANT", greeting: "Hello! I am the NALERO AI ASSISTANT. How can I help you?", typing: "Typing…", type: "Type your question", chatSend: "Send",
  suggestions: ["What services do you offer?", "Where is your office?", "How do I request a service?"],
  rights: "© 2026 ALL RIGHTS RESERVED", team: "NALERO ICT TEAM.", loading: "Loading…", notFound: "This page could not be found.",
};

export const DICT = { sw, en };
