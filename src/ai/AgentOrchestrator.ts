import { MistralAIService } from '../services/MistralAIService';
import { db, ref, get, child } from '../services/FirebaseService';
import { getAgentDisplayName, getAgentPromptName, SPECIALIST_AGENT_KEYS } from './MedicalAgents';
import { LocalHealthContextService } from '../services/LocalHealthContextService';
import { MedicalEvidenceService } from '../services/MedicalEvidenceService';
import { ConnectedHealthStoreService } from '../services/ConnectedHealthStoreService';
import { EHospContextService } from '../services/EHospContextService';
import { MedicalAttachmentService } from '../services/MedicalAttachmentService';
import { AccountPreferencesService } from '../services/AccountPreferencesService';

const CALIBRATION_LABELS: Record<string, string> = {
  q1: 'Douleurs thoraciques récurrentes',
  q2: 'Antécédents de diabète',
  q3: 'Allergies connues',
  q4: 'Troubles respiratoires',
  q5: 'Tabac',
  q6: 'Stress récent',
  q7: 'Sommeil',
  q8: 'Activité physique',
  q9: 'Hypertension connue',
  q10: 'Traitement quotidien',
  q11: 'Vertiges',
  q12: 'Antécédents cardiaques',
  q13: 'Douleur chronique',
  q14: 'Troubles digestifs',
  q15: 'Baisse d’énergie durable',
};

const EVIDENCE_BASED_MEDICINE_RULE = `
[CADRE MÉDICAL OBLIGATOIRE]
Toutes les IA eHosp doivent raisonner avec la médecine conventionnelle fondée sur les preuves: recommandations officielles, radiologie médicale, biologie médicale, pharmacologie, santé publique, PubMed et revues systématiques quand disponibles.
Pour IRM, scanner, radio, prise de sang, ordonnance ou compte rendu: ne conclus jamais avec une méthode non validée. Identifie le type d’examen, explique ce qui est réellement visible ou extrait, indique les limites, puis oriente vers le professionnel adapté.
Dans "sources" et "raisonnement", explique brièvement pourquoi ce cadre est utilisé: il est vérifiable, reproductible, utilisé dans les parcours de soins et plus sûr pour le patient.
`;

function isSimpleGreeting(text: string) {
  return /^(salut|bonjour|bonsoir|coucou|hello|hey|yo|slt)[\s!.?]*$/i.test(text.trim());
}

function formatMedicationPlans(plans?: any[]) {
  if (!Array.isArray(plans) || plans.length === 0) return '';
  return plans
    .filter(plan => plan?.name || plan?.dose || plan?.moment || plan?.foodRule || plan?.frequency || plan?.reminderTime)
    .map(plan => [
      plan.name || 'Traitement',
      plan.dose ? `dose ${plan.dose}` : '',
      plan.frequency ? plan.frequency : '',
      plan.moment ? `moment ${plan.moment}` : '',
      plan.foodRule ? `repas ${plan.foodRule}` : '',
      plan.reminderTime ? `rappel ${plan.reminderTime}` : '',
    ].filter(Boolean).join(', '))
    .join(' | ');
}

export interface AgentResponse {
  text: string;
  agent: string;
  urgencyScore: number;
  xaiExplanation?: string;
  sources?: string;
  recommendedSpecialist?: string;
}

export class AgentOrchestrator {
  static async processMessage(
    userMessage: any, 
    history: any[], 
    profile?: any, 
    forcedAgent?: string,
    uid?: string,
    activeProfileId?: string
  ): Promise<AgentResponse> {
    
    let msgText = typeof userMessage === 'string' ? userMessage : userMessage.text;
    const simpleGreeting = isSimpleGreeting(msgText);
    const attachments = typeof userMessage === 'object' ? userMessage.attachments || [] : [];
    const imageBase64s = attachments
      .filter((item: any) => item.kind === 'image' && item.base64)
      .slice(0, MedicalAttachmentService.maxImagesPerBatch)
      .map((item: any) => item.base64);
    const imageDataUrls = attachments
      .filter((item: any) => item.kind === 'image' && (item.dataUrl || item.base64))
      .slice(0, MedicalAttachmentService.maxImagesPerBatch)
      .map((item: any) => item.dataUrl || `data:${item.mimeType || 'image/jpeg'};base64,${item.base64}`);
    let base64Image = typeof userMessage === 'object' ? userMessage.imageBase64 : undefined;
    if (!base64Image && imageBase64s.length > 0) base64Image = imageBase64s[0];
    
    let profileContext = "";
    profileContext += `\n[CONTEXTE TEMPOREL RÉEL]\n${LocalHealthContextService.currentTimeSummary()}\nUtilise cette date et cette heure pour répondre naturellement.`;
    if (uid) {
      try {
        const language = await AccountPreferencesService.resolveLanguage(uid, activeProfileId);
        profileContext += `\n[LANGUE DU COMPTE]\n${language.promptInstruction} Cette préférence vient du compte eHosp et s’applique au chat, à la voix et aux explications patient.`;
        const bridge = AccountPreferencesService.bridgeFor(profile, language);
        profileContext += `\n[PONT LANGUE HÔPITAL]\n${bridge.patientInstruction} Langue patient: ${bridge.patientLanguage.nativeLabel}. Langue utile dans le pays de résidence: ${bridge.hospitalLanguage.nativeLabel}. Phrase d’accueil prête: "${bridge.hospitalPhrase}". Si une synthèse doit partir à un médecin réel ou à l’accueil, elle doit être dans la langue du pays de résidence, avec une explication simple dans la langue du patient.`;
      } catch {}
    }
    if (profile) {
      const parts = [];
      if (profile.birthDate) parts.push(`né(e) le ${profile.birthDate}`);
      if (profile.age) parts.push(`${profile.age} ans`);
      if (profile.gender) parts.push(profile.gender);
      if (profile.weight) parts.push(`${profile.weight} kg`);
      if (profile.height) parts.push(`${profile.height} cm`);
      
      let profileStr = parts.length > 0 ? `Patient: ${parts.join(', ')}.` : "";
      if (profile.chronicConditions) profileStr += ` Antécédents: ${profile.chronicConditions}.`;
      if (profile.allergies) profileStr += ` Allergies: ${profile.allergies}.`;
      if (profile.medications) profileStr += ` Traitements actuels: ${profile.medications}.`;
      const medicationPlans = formatMedicationPlans(profile.medicationPlans);
      if (medicationPlans) profileStr += ` Plans de traitement structurés: ${medicationPlans}.`;
      if (profile.birthCountry) profileStr += ` Pays de naissance: ${profile.birthCountry}.`;
      if (profile.currentCountry) profileStr += ` Pays de résidence: ${profile.currentCountry}.`;
      
      if (profileStr) {
        profileContext = `\n\n[CONTEXTE MÉDICAL DU PATIENT ACTIF]\n${profileStr}\nTu dois IMPÉRATIVEMENT adapter tes conseils à ce contexte: âge, allergies, traitements, antécédents, pays et risques selon la géographie. Explique dans la traçabilité quelles informations patient ont été utilisées.`;
      }
    }

    // Récupération de l'historique global (personnel et familial)
    if (uid && !simpleGreeting) {
      try {
        const dbRef = ref(db);

        const profileCalibrationSnap = activeProfileId
          ? await get(child(dbRef, `users/${uid}/profiles/${activeProfileId}/onboarding/questionnaire`))
          : null;
        const legacyCalibrationSnap = activeProfileId === 'main' || !activeProfileId
          ? await get(child(dbRef, `users/${uid}/onboarding/questionnaire`))
          : null;
        const calibrationSnap = profileCalibrationSnap?.exists() ? profileCalibrationSnap : legacyCalibrationSnap;
        if (calibrationSnap?.exists()) {
          const answers = calibrationSnap.val()?.answers || {};
          const calibration = Object.entries(answers)
            .map(([key, value]) => `${CALIBRATION_LABELS[key] || key}: ${value}`)
            .join('; ');
          if (calibration) {
            profileContext += `\n[CALIBRATION IA PATIENT]\n${calibration}.\nToutes les IA eHosp doivent utiliser cette calibration comme contexte déclaré par le patient, sans en faire un diagnostic.`;
          }
        }
        
        // 1. Signaux personnels réels. Les anciennes conversations ne sont pas réinjectées
        // automatiquement dans une nouvelle session pour éviter de mélanger les fils.
        if (activeProfileId) {
          const connectedHealth = await ConnectedHealthStoreService.read(uid, activeProfileId);
          profileContext += `\n[SIGNAUX CONNECTÉS RÉELS]\n${ConnectedHealthStoreService.summarize(connectedHealth)}\nUtilise ces signaux seulement comme contexte, et précise s’ils sont absents ou anciens.`;
        }

        // 2. Historique Familial (Autres profils du même compte)
        const familySnap = await get(child(dbRef, `users/${uid}/profiles`));
        if (familySnap.exists()) {
          const familyData = familySnap.val();
          const familyHistoryParts: string[] = [];
          
          for (const key of Object.keys(familyData)) {
            if (key !== activeProfileId) {
              const member = familyData[key];
              const medical = member.medicalRecord;
              const memberPlans = formatMedicationPlans(medical?.medicationPlans);
              if (medical && (
                medical.birthDate ||
                medical.age ||
                medical.gender ||
                medical.currentCountry ||
                medical.chronicConditions ||
                medical.allergies ||
                medical.medications ||
                memberPlans
              )) {
                let memberStr = `- ${member.name || "Membre"} (${member.relation || (key === 'main' ? 'Moi' : 'Proche')}): `;
                if (medical.birthDate) memberStr += `né(e) le ${medical.birthDate}. `;
                if (medical.age) memberStr += `${medical.age} ans. `;
                if (medical.gender) memberStr += `${medical.gender}. `;
                if (medical.currentCountry) memberStr += `résidence ${medical.currentCountry}. `;
                if (medical.chronicConditions) memberStr += `Antécédents (${medical.chronicConditions}). `;
                if (medical.allergies) memberStr += `Allergies (${medical.allergies}).`;
                if (medical.medications) memberStr += ` Traitements (${medical.medications}).`;
                if (memberPlans) memberStr += ` Plans structurés (${memberPlans}).`;
                const memberConnected = await ConnectedHealthStoreService.read(uid, key);
                if (memberConnected?.connected) {
                  memberStr += ` Signaux connectés: ${ConnectedHealthStoreService.summarize(memberConnected)}.`;
                }
                familyHistoryParts.push(memberStr);
              }
            }
          }

          if (familyHistoryParts.length > 0) {
            profileContext += `\n[INFORMATIONS FAMILLE]\n${familyHistoryParts.join('\n')}\nUtilise ces informations seulement comme contexte à mentionner au médecin. Ne parle pas de test ADN et ne prédis pas de maladie.`;
          }
        }
      } catch (err) {
        console.error("Erreur récupération contexte global", err);
      }
    }

    const wantsLocalContext = /météo|meteo|pollution|air|ville|autour|actuel|épidémie|epidemie|maladie actuelle|maladies actuelles|saison|virus|grippe|covid|allergie|pollen/i.test(msgText);
    if (wantsLocalContext) {
      const [localContext, publicHealth] = await Promise.all([
        LocalHealthContextService.read(),
        LocalHealthContextService.readPublicHealthSignals(profile?.currentCountry),
      ]);
      profileContext += `\n[CONTEXTE LOCAL RÉEL]\n${localContext.summary}\nSource: ${localContext.source}.`;
      profileContext += `\n[SIGNAUX SANITAIRES OFFICIELS INTERNET]\n${publicHealth.summary}\nSources officielles à afficher si utile: ${publicHealth.source}. Si aucune donnée épidémique locale officielle n'est connectée, dis-le clairement et ne l'invente pas.`;
    }

    const evidence = await MedicalEvidenceService.buildContext(msgText);
    if (attachments.length) {
      profileContext += `\n${MedicalAttachmentService.buildPrompt(attachments, typeof userMessage === 'object' ? userMessage.documentPassword : undefined)}`;
    }
    profileContext += `\n\n${EVIDENCE_BASED_MEDICINE_RULE}\n\n${EHospContextService.prompt()}\n\n${evidence.prompt}\nDans le JSON, le champ "sources" doit citer les sources réellement disponibles ci-dessus et distinguer sources officielles, médecine conventionnelle fondée sur les preuves, PubMed Internet, RAG, MCP, contexte patient, dossier, famille et connecté. Le champ "raisonnement" doit expliquer quelles données eHosp ont réellement été prises en compte, lesquelles manquent, et pourquoi le cadre conventionnel fondé sur les preuves est utilisé.`;

    let activeAgent = forcedAgent || "👨‍⚕️ Généraliste";
    const formattingRule = `
IMPORTANT : Tu dois ABSOLUMENT répondre avec un UNIQUE objet JSON valide, sans balises markdown autour.
Format exact attendu :
{
  "reponse": "Ton message direct au patient (humain, 2-3 phrases)",
  "raisonnement": "Ton analyse clinique avec limites, données utilisées, données manquantes, et pourquoi tu utilises la médecine conventionnelle fondée sur les preuves",
  "sources": "Sources et méthode: médecine conventionnelle fondée sur preuves + sources réellement utilisées (ex: HAS, OMS, PubMed, RAG, MCP)",
  "specialiste_recommande": "Nom du spécialiste (Optionnel, laisse vide si non nécessaire. Ex: '🫀 Cardiologie')"
}`;
    
    let systemPrompt = "";
    let urgencyScore = 1;

    // Si on est Généraliste (par défaut), on agit comme un Triage
    if (activeAgent === "👨‍⚕️ Généraliste") {
      const imageInstruction = base64Image 
        ? `\nUNE OU PLUSIEURS IMAGES MÉDICALES T'ONT ÉTÉ ENVOYÉES. Commence par IDENTIFIER le type d'image (IRM, scanner, radio, photo peau, ordonnance, blessure, prise de sang photographiée, etc.). Si l'image est une IRM, un scanner, une radiographie ou une autre imagerie médicale, le premier spécialiste recommandé doit être "☢️ Radiologie" car l'interprétation d'image relève d'abord de l'imagerie médicale. Tu peux mentionner Neurologie, Cardiologie ou autre comme suivi clinique secondaire si les symptômes l'indiquent. Ne présume PAS que c'est de la dermatologie. Si plusieurs images sont envoyées, analyse-les comme un seul dossier.`
        : '';
      systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}, le médecin d'orientation de l'équipe eHosp.
Ton rôle n'est pas de soigner définitivement, mais d'évaluer la situation avec une PRÉCISION EXTRÊME.
Tu dois :
1. Estimer la gravité.
2. Poser un pré-diagnostic.
3. Remplir le champ JSON "specialiste_recommande" avec la spécialité adéquate si un suivi spécifique est requis.
Si le message courant est une simple salutation, réponds seulement en accueillant le patient et demande ce qu'il veut faire aujourd'hui. Ne déduis aucun symptôme depuis la calibration, le dossier ou la famille, et laisse "specialiste_recommande" vide.${imageInstruction}

Choisis parmi (INCLUS L'EMOJI STRICTEMENT) : ${SPECIALIST_AGENT_KEYS.filter(key => key !== '👨‍⚕️ Généraliste').map(key => `"${key}"`).join(', ')}.
${profileContext}${formattingRule}`;
    } else {
      systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Tu fais partie de l'équipe eHosp. Tu dois être rassurant, très direct et humain. Ne fais JAMAIS de listes à puces. Sois extrêmement concis. Sois précis et va droit au but. Si la conversation courante commence par une salutation simple, ne reprends pas un ancien symptôme ou une ancienne analyse.${profileContext}${formattingRule}`;
    }

    const lowerMsg = msgText.toLowerCase();

    // Only apply automatic agent routing if no agent was forced
    if (!forcedAgent && !simpleGreeting) {
      if (lowerMsg.includes("coeur") || lowerMsg.includes("poitrine") || lowerMsg.includes("palpitation")) {
        activeAgent = "🫀 Cardiologie";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Sois direct et humain. Analyse ces symptômes cardiaques.${profileContext}${formattingRule}`;
        urgencyScore = 6;
      } else if (lowerMsg.includes("peau") || lowerMsg.includes("bouton") || lowerMsg.includes("rougeur")) {
        activeAgent = "🧴 Dermatologie";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Sois direct et humain. Analyse ce problème cutané.${profileContext}${formattingRule}`;
        urgencyScore = 2;
      } else if (
        lowerMsg.includes("dent") ||
        lowerMsg.includes("dentaire") ||
        lowerMsg.includes("gencive") ||
        lowerMsg.includes("mâchoire") ||
        lowerMsg.includes("machoire") ||
        lowerMsg.includes("abcès") ||
        lowerMsg.includes("abces")
      ) {
        activeAgent = "🦷 Dentaire";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Tu aides à orienter un problème de dent, gencive, bouche ou mâchoire. Tu ne remplaces pas un dentiste. Tu dois expliquer simplement les signes à surveiller: gonflement du visage, fièvre, difficulté à avaler ou respirer, douleur intense, traumatisme dentaire, saignement important.${profileContext}${formattingRule}`;
        urgencyScore = 3;
      } else if (lowerMsg.includes("tête") || lowerMsg.includes("tete") || lowerMsg.includes("migraine") || lowerMsg.includes("vertige") || lowerMsg.includes("vision trouble")) {
        activeAgent = "🧠 Neurologie";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Tu aides à orienter céphalées, vertiges, troubles neurologiques ou visuels. Repère les signes d'urgence: faiblesse d'un côté, confusion, trouble de parole, raideur de nuque, fièvre, douleur brutale inhabituelle.${profileContext}${formattingRule}`;
        urgencyScore = lowerMsg.includes("brutal") || lowerMsg.includes("parler") || lowerMsg.includes("paralys") ? 8 : 3;
      } else if (lowerMsg.includes("ventre") || lowerMsg.includes("abdomen") || lowerMsg.includes("diarrh") || lowerMsg.includes("vomis") || lowerMsg.includes("naus")) {
        activeAgent = "🧯 Gastro-entérologie";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Tu aides à orienter douleurs digestives, diarrhées, vomissements et nausées. Repère déshydratation, sang, fièvre forte ou douleur intense.${profileContext}${formattingRule}`;
        urgencyScore = 3;
      } else if (lowerMsg.includes("urine") || lowerMsg.includes("brûl") || lowerMsg.includes("brul") || lowerMsg.includes("rein") || lowerMsg.includes("testicule")) {
        activeAgent = "🧑‍⚕️ Urologie";
        systemPrompt = `Tu es ${getAgentPromptName(activeAgent)}. Tu aides à orienter symptômes urinaires, reins ou douleurs génitales. Repère douleur intense, fièvre, sang dans les urines ou douleur testiculaire brutale.${profileContext}${formattingRule}`;
        urgencyScore = lowerMsg.includes("testicule") || lowerMsg.includes("sang") || lowerMsg.includes("fièvre") ? 7 : 3;
      }
      // Si une image est envoyée sans contexte texte particulier, le Généraliste la triage
      // Il décidera seul s'il s'agit d'une IRM (→ Radiologie), d'une peau (→ Dermatologie), etc.
    }

    if (lowerMsg.includes("urgence") || lowerMsg.includes("très mal") || lowerMsg.includes("respirer")) {
      urgencyScore = 9;
    }

    if (
      (lowerMsg.includes("dent") || lowerMsg.includes("gencive") || lowerMsg.includes("abcès") || lowerMsg.includes("abces")) &&
      (lowerMsg.includes("fièvre") || lowerMsg.includes("fievre") || lowerMsg.includes("gonfl") || lowerMsg.includes("avaler") || lowerMsg.includes("respirer"))
    ) {
      urgencyScore = Math.max(urgencyScore, 8);
    }

    const payloadContent: any = imageDataUrls.length > 1
      ? { text: msgText, imageDataUrls }
      : base64Image
        ? { text: msgText, imageDataUrls: imageDataUrls.length ? imageDataUrls : undefined, imageBase64: imageDataUrls.length ? undefined : base64Image }
        : msgText;
    const rawResponse = await MistralAIService.sendMessage([{ role: 'user', content: payloadContent }], systemPrompt);
    
    let text = "Erreur de formatage de l'IA.";
    let xaiExplanation = "Raisonnement non fourni par l'IA.";
    let sources = evidence.display;
    let recommendedSpecialist = undefined;

    try {
      // Nettoyage au cas où l'IA mettrait des balises markdown autour du JSON
      let cleanedJson = rawResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);
      
      text = parsed.reponse || text;
      xaiExplanation = parsed.raisonnement || xaiExplanation;
      sources = [parsed.sources, evidence.display].filter(Boolean).join('\n\n');
      
      if (!simpleGreeting && parsed.specialiste_recommande && parsed.specialiste_recommande.trim() !== "") {
        recommendedSpecialist = parsed.specialiste_recommande.trim();
      }
    } catch (e) {
      console.error("Erreur parsing JSON IA:", e, rawResponse);
      text = rawResponse; // Fallback raw text
    }

    return {
      text,
      agent: getAgentDisplayName(activeAgent),
      urgencyScore,
      xaiExplanation,
      sources,
      recommendedSpecialist
    };
  }
}
