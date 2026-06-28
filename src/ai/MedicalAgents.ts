export const SPECIALIST_AGENTS = [
  { key: '👨‍⚕️ Généraliste', name: 'Dr Lina', role: 'orientation générale' },
  { key: '🫀 Cardiologie', name: 'Dr Sami', role: 'cardiologie' },
  { key: '🧴 Dermatologie', name: 'Dr Nora', role: 'dermatologie' },
  { key: '🧬 Généticien', name: 'Dr Adam', role: 'prévention familiale' },
  { key: '🧠 Psychiatrie', name: 'Dr Inès', role: 'santé mentale' },
  { key: '👶 Pédiatrie', name: 'Dr Malo', role: 'pédiatrie' },
  { key: '🦴 Rhumatologie', name: 'Dr Hugo', role: 'douleurs et articulations' },
  { key: '🦠 Infectiologie', name: 'Dr Sofia', role: 'infections' },
  { key: '🌴 Médecine Tropicale', name: 'Dr Amel', role: 'voyage et maladies tropicales' },
  { key: '👁️ Ophtalmologie', name: 'Dr Eliott', role: 'yeux et vision' },
  { key: '🦷 Dentaire', name: 'Dr Clara', role: 'dents et gencives' },
  { key: '👂 ORL', name: 'Dr Yanis', role: 'ORL' },
  { key: '🤰 Gynécologie', name: 'Dr Sarah', role: 'gynécologie' },
  { key: '🩺 Pneumologie', name: 'Dr Karim', role: 'respiration' },
  { key: '🩸 Hématologie', name: 'Dr Elise', role: 'sang' },
  { key: '⚕️ Oncologie', name: 'Dr Manon', role: 'oncologie' },
  { key: '🚑 Urgences', name: 'Dr Victor', role: 'urgence' },
  { key: '🥗 Nutrition', name: 'Dr Jade', role: 'nutrition' },
  { key: '🧪 Endocrinologie', name: 'Dr Nina', role: 'hormones et métabolisme' },
  { key: '💤 Médecine du Sommeil', name: 'Dr Noé', role: 'sommeil' },
  { key: '☢️ Radiologie', name: 'Dr Rémi', role: 'imagerie médicale' },
  { key: '🧑‍⚕️ Urologie', name: 'Dr Léo', role: 'urologie' },
  { key: '🧠 Neurologie', name: 'Dr Maya', role: 'neurologie' },
  { key: '🧯 Gastro-entérologie', name: 'Dr Imane', role: 'digestion' },
];

export const SPECIALIST_AGENT_KEYS = SPECIALIST_AGENTS.map(agent => agent.key);

export function getAgentDisplayName(key?: string) {
  const agent = SPECIALIST_AGENTS.find(item => item.key === key);
  if (!agent) return key || 'Dr Lina';
  return `${agent.name} · ${agent.role}`;
}

export function getAgentPromptName(key?: string) {
  const agent = SPECIALIST_AGENTS.find(item => item.key === key);
  if (!agent) return key || 'Dr Lina';
  return `${agent.name}, spécialiste ${agent.role}`;
}
