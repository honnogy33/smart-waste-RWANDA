const SUPPORTED_LANGUAGES = new Set(["en", "rw", "fr", "sw"]);

const copy = {
  en: {
    privacy: "I can only access the signed-in account's own reports. I cannot provide another citizen's private information.",
    signIn: "Please sign in first. I can only look up reports belonging to the current account.",
    noReports: "I could not find any reports for this account yet. You can start one from Report Waste.",
    reportSummary: (reports) => `Your latest reports: ${reports.map((report) => `${report.id.slice(0, 8)} · ${report.wasteTypes.join(", ")} · ${report.status}${report.scheduledDate ? ` · pickup ${new Date(report.scheduledDate).toLocaleString("en-GB")}` : ""}${report.responseNotes ? ` · response: ${report.responseNotes}` : ""}`).join("; ")}`,
    reportGuide: "To report waste, sign in, open Report Waste, select your province, district and sector, add the cell, village or house address, choose waste types, describe the issue, then submit. Track the result in your dashboard.",
    register: "Use Register on the shared sign-in page. Enter your name, National ID, phone, password and Rwanda address. After registration, you are taken to your citizen dashboard.",
    track: "Sign in and open your Citizen Dashboard to see your own reports, status, pickup time and any administrator response.",
    waste: "The report form supports Plastic, Organic, Mixed, E-Waste, Paper and Glass. Keep recyclable materials clean and dry; separate organic waste for compost where local collection supports it. Never place batteries, chemicals or medical waste in ordinary recycling; contact local authorities for safe handling.",
    ussd: "The website includes a *123# USSD simulator at /ussd. It can share reports with this account when signed in. A live telecom gateway needs operator credentials and is not configured in this installation.",
    profile: "Your profile and saved address are visible on the Citizen Dashboard. Profile editing is not currently available; use support if your account details need correction.",
    contact: "Support contact shown in this app: info@swm.gov.rw or +250 788 000 000.",
    adminStats: (stats) => `There are ${stats.citizens} registered citizens, ${stats.total} reports: ${stats.pending} pending, ${stats.accepted} accepted, ${stats.completed} completed, ${stats.rejected} rejected. Sources: ${stats.webReports} website and ${stats.ussdReports} USSD.`,
    fallback: "I can help with account registration, reporting waste, report status, pickup appointments, this site's USSD simulator, recycling and support. Tell me what you need.",
  },
  rw: {
    privacy: "Nshobora kubona raporo za konti winjiyemo gusa. Sinshobora gutanga amakuru bwite y'undi muturage.",
    signIn: "Banza winjire muri konti yawe. Nshobora kureba raporo zayo gusa.",
    noReports: "Nta raporo nabonye kuri iyi konti. Ushobora gutangiza indi muri Report Waste.",
    reportSummary: (reports) => `Raporo zawe ziheruka: ${reports.map((report) => `${report.id.slice(0, 8)} · ${report.wasteTypes.join(", ")} · ${report.status}${report.scheduledDate ? ` · igihe ${new Date(report.scheduledDate).toLocaleString("en-GB")}` : ""}${report.responseNotes ? ` · igisubizo: ${report.responseNotes}` : ""}`).join("; ")}`,
    reportGuide: "Kugira ngo utange raporo, injira muri konti, fungura Report Waste, uhitemo intara, akarere n'umurenge, wandike akagari, umudugudu n'andi makuru y'aho uri, uhitemo ubwoko bw'imyanda, usobanure ikibazo hanyuma wohereze. Uzakurikirana raporo muri dashboard yawe.",
    register: "Koresha Register ku rupapuro rwo kwinjira. Andika amazina, indangamuntu, telefoni, ijambo ry'ibanga n'aderesi yo mu Rwanda. Numara kwiyandikisha, uzajya kuri dashboard y'umuturage.",
    track: "Injira muri konti ufungure Citizen Dashboard urebe raporo zawe, uko zihagaze, igihe cyo kuyitwara n'igisubizo cy'ubuyobozi.",
    waste: "Ifishi yemera Plastique, Organique, Imvange, Imyanda y'ikoranabuhanga, Impapuro n'Ibirahure. Sukura kandi wumishe ibishobora kongera gukoreshwa. Tandukanya ibora kugira ngo rikore ifumbire aho bishoboka. Batteri, imiti n'imyanda yo kwa muganga ntibishyirwa mu myanda isanzwe; baza ubuyobozi uko bicungwa neza.",
    ussd: "Urubuga rurimo simulator ya *123# kuri /ussd. Ushobora gukoresha konti winjiyemo. Guhuza na sosiyete y'itumanaho bisaba ibyangombwa byayo kandi ntibirashyirwaho.",
    profile: "Umwirondoro n'aderesi wabikije bigaragara kuri Citizen Dashboard. Guhindura umwirondoro ntibirashoboka ubu; hamagara ubufasha niba hari ibikwiye gukosorwa.",
    contact: "Ubufasha: info@swm.gov.rw cyangwa +250 788 000 000.",
    adminStats: (stats) => `Hari abaturage ${stats.citizens} biyandikishije na raporo ${stats.total}: izitegereje ${stats.pending}, izemewe ${stats.accepted}, izarangiye ${stats.completed}, izanzwe ${stats.rejected}. Inkomoko: urubuga ${stats.webReports}, USSD ${stats.ussdReports}.`,
    fallback: "Nshobora kugufasha kwiyandikisha, gutanga raporo, kureba uko ihagaze, igihe cyo kuyitwara, simulator ya USSD, gutunganya imyanda no kubona ubufasha. Mbwira icyo ukeneye.",
  },
  fr: {
    privacy: "Je peux uniquement consulter les rapports du compte connecté. Je ne peux pas divulguer les données privées d'un autre citoyen.",
    signIn: "Veuillez vous connecter. Je ne peux consulter que les rapports du compte actuel.",
    noReports: "Aucun rapport n'a encore été trouvé pour ce compte. Vous pouvez en créer un dans Report Waste.",
    reportSummary: (reports) => `Vos derniers rapports : ${reports.map((report) => `${report.id.slice(0, 8)} · ${report.wasteTypes.join(", ")} · ${report.status}${report.scheduledDate ? ` · collecte ${new Date(report.scheduledDate).toLocaleString("fr-FR")}` : ""}${report.responseNotes ? ` · réponse : ${report.responseNotes}` : ""}`).join(" ; ")}`,
    reportGuide: "Pour signaler un déchet, connectez-vous, ouvrez Report Waste, choisissez province, district et secteur, indiquez cellule, village et adresse, sélectionnez les types de déchets, décrivez le problème et envoyez. Suivez le statut dans votre tableau de bord.",
    register: "Choisissez Register sur la page de connexion commune. Indiquez nom, numéro national, téléphone, mot de passe et adresse au Rwanda. Après inscription, vous accéderez à votre tableau de bord citoyen.",
    track: "Connectez-vous et ouvrez le Citizen Dashboard pour consulter vos rapports, leur statut, le rendez-vous de collecte et les réponses de l'administration.",
    waste: "Le formulaire accepte Plastique, Organique, Mélangé, Déchets électroniques, Papier et Verre. Gardez les matières recyclables propres et sèches; séparez les déchets organiques pour le compost lorsque possible. Les piles, produits chimiques et déchets médicaux nécessitent une collecte spécialisée; contactez les autorités locales.",
    ussd: "Le site comprend un simulateur USSD *123# à /ussd. Il peut partager les rapports du compte connecté. Une passerelle télécom réelle nécessite les identifiants de l'opérateur et n'est pas configurée ici.",
    profile: "Votre profil et votre adresse apparaissent dans le Citizen Dashboard. La modification du profil n'est pas encore disponible; contactez l'assistance pour corriger vos informations.",
    contact: "Assistance : info@swm.gov.rw ou +250 788 000 000.",
    adminStats: (stats) => `Il y a ${stats.citizens} citoyens inscrits et ${stats.total} rapports : ${stats.pending} en attente, ${stats.accepted} acceptés, ${stats.completed} terminés, ${stats.rejected} rejetés. Sources : ${stats.webReports} site web et ${stats.ussdReports} USSD.`,
    fallback: "Je peux vous aider pour l'inscription, les signalements, leur statut, les rendez-vous, le simulateur USSD, le recyclage et l'assistance. Que souhaitez-vous savoir ?",
  },
  sw: {
    privacy: "Naweza kuona ripoti za akaunti iliyoingia tu. Siwezi kutoa taarifa binafsi za raia mwingine.",
    signIn: "Tafadhali ingia kwanza. Naweza kuangalia ripoti za akaunti yako pekee.",
    noReports: "Sijaona ripoti za akaunti hii bado. Unaweza kuunda ripoti kupitia Report Waste.",
    reportSummary: (reports) => `Ripoti zako za hivi karibuni: ${reports.map((report) => `${report.id.slice(0, 8)} · ${report.wasteTypes.join(", ")} · ${report.status}${report.scheduledDate ? ` · ukusanyaji ${new Date(report.scheduledDate).toLocaleString("sw-TZ")}` : ""}${report.responseNotes ? ` · jibu: ${report.responseNotes}` : ""}`).join("; ")}`,
    reportGuide: "Kuripoti taka, ingia kwenye akaunti yako, fungua Report Waste, chagua mkoa, wilaya na sekta, ongeza seli, kijiji na anwani, chagua aina ya taka, eleza tatizo na utume. Fuatilia hali kwenye dashboard yako.",
    register: "Chagua Register kwenye ukurasa wa kuingia. Weka jina, kitambulisho cha taifa, simu, nenosiri na anwani ya Rwanda. Baada ya usajili utaingia kwenye dashboard ya mwananchi.",
    track: "Ingia na ufungue Citizen Dashboard kuona ripoti zako, hali, muda wa ukusanyaji na majibu ya msimamizi.",
    waste: "Fomu inakubali Plastiki, Kikaboni, Mchanganyiko, Taka za kielektroniki, Karatasi na Kioo. Weka vitu vya kuchakata vikiwa safi na vikavu; tenga taka za kikaboni kwa mboji pale inapowezekana. Betri, kemikali na taka za hospitali zihitaji ukusanyaji maalum; wasiliana na mamlaka za eneo lako.",
    ussd: "Tovuti ina simulator ya USSD *123# kwenye /ussd. Inaweza kutumia ripoti za akaunti iliyoingia. Muunganisho halisi wa mtandao wa simu unahitaji taarifa za mtoa huduma na bado haujawekwa.",
    profile: "Wasifu na anwani yako vinaonekana kwenye Citizen Dashboard. Kuhariri wasifu bado hakupatikani; wasiliana na msaada ili kurekebisha taarifa.",
    contact: "Msaada: info@swm.gov.rw au +250 788 000 000.",
    adminStats: (stats) => `Kuna raia ${stats.citizens} waliosajiliwa na ripoti ${stats.total}: ${stats.pending} zinasubiri, ${stats.accepted} zimekubaliwa, ${stats.completed} zimekamilika, ${stats.rejected} zimekataliwa. Chanzo: tovuti ${stats.webReports}, USSD ${stats.ussdReports}.`,
    fallback: "Naweza kusaidia usajili, kuripoti taka, hali ya ripoti, miadi, simulator ya USSD, urejelezaji na msaada. Ungependa kujua nini?",
  },
};

const detectLanguage = (message) => {
  const text = message.toLowerCase();
  if (/\b(amakuru|ndashaka|nshaka|imyanda|raporo|ubufasha|ninjira|gute)\b/.test(text)) return "rw";
  if (/\b(bonjour|comment|déchet|dechet|mon rapport|aide|recyclage|inscription)\b/.test(text)) return "fr";
  if (/\b(habari|taka|ripoti|msaada|je,|vipi|usajili|uchafu)\b/.test(text)) return "sw";
  return "en";
};

const fallbackReply = ({ message, language, user, reports, adminStats }) => {
  const t = copy[language];
  const text = message.toLowerCase();
  if (/another citizen|other citizen|someone else|other user's|another user's|undi muturage|autre citoyen|raia mwingine/.test(text)) return t.privacy;
  if (user?.role === "admin" && adminStats && /how many|statistics|stats|combien|imibare|zingahe|idadi|takwimu|ngapi/.test(text)) return t.adminStats(adminStats);
  if (/my report|my request|status|appointment|pickup|raporo yanjye|état|statut|mon rapport|ripoti yangu|hali ya ripoti/.test(text)) {
    if (!user) return t.signIn;
    if (!reports.length) return t.noReports;
    return t.reportSummary(reports);
  }
  if (/register|create an account|account|kwiyandikisha|konti|inscription|compte|usajili|akaunti/.test(text)) return t.register;
  if (/report|submit|pickup request|plastic|waste type|taka|déchet|déchets|imyanda|raporo|collecte|recycl/.test(text)) return t.reportGuide + " " + t.waste;
  if (/ussd|\*123#|telecom|telecom|gsm/.test(text)) return t.ussd;
  if (/profile|address|edit my|amakuru yanjye|profil|adresse|wasifu|anwani/.test(text)) return t.profile;
  if (/contact|support|help|ubufasha|aide|msaada/.test(text)) return t.contact;
  if (/waste|recycl|organic|hazard|plastic|glass|paper|imyanda|déchet|taka/.test(text)) return t.waste;
  return t.fallback;
};

const answerAssistant = async ({ message, language = "auto", user, reports = [], adminStats, history = [], env = process.env, fetchImpl = fetch }) => {
  const selectedLanguage = SUPPORTED_LANGUAGES.has(language) ? language : detectLanguage(message);
  const userContext = user ? { role: user.role, ownReports: reports.slice(0, 10), ...(user.role === "admin" && adminStats ? { aggregateAdminStats: adminStats } : {}) } : { role: "anonymous", ownReports: [] };
  const apiKey = env.SMART_WASTE_AI_API_KEY;
  if (apiKey) {
    try {
      const baseUrl = (env.SMART_WASTE_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model: env.SMART_WASTE_AI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          max_tokens: 500,
          messages: [
            { role: "system", content: `You are Smart Waste Rwanda's support officer. Answer only about the app's real features and practical waste sorting. Supported languages: English (en), Kinyarwanda (rw), French (fr), Swahili (sw). Reply in language ${selectedLanguage}. The shared login supports citizen accounts and a server-configured admin. Citizens can view and submit only their own reports. The report form supports Plastic, Organic, Mixed, E-Waste, Paper and Glass plus Rwanda address fields. Citizens can view report status, appointment and admin response on their dashboard. Profile editing and photo uploads are not configured. The /ussd page is a signed-in browser simulator; a real telecom gateway is configured only when explicitly available. Never invent capabilities. Never reveal another citizen's information, even if asked; context contains only the current account's data. If context lacks an answer, say so. Context: ${JSON.stringify(userContext)}` },
            ...history.slice(-8).filter((item) => ["user", "assistant"].includes(item.role) && typeof item.content === "string").map((item) => ({ role: item.role, content: item.content.slice(0, 600) })),
            { role: "user", content: message.slice(0, 1200) },
          ],
        }),
      });
      if (response.ok) {
        const result = await response.json();
        const reply = result.choices?.[0]?.message?.content;
        if (typeof reply === "string" && reply.trim()) return { reply: reply.trim(), language: selectedLanguage, mode: "ai" };
      }
    } catch {
      // Fall back to bounded local guidance when the configured provider is unreachable.
    }
  }
  return { reply: fallbackReply({ message, language: selectedLanguage, user, reports, adminStats }), language: selectedLanguage, mode: "guide" };
};

module.exports = { SUPPORTED_LANGUAGES, answerAssistant, detectLanguage, fallbackReply };
