import React from 'react';
import { View, Text } from 'react-native';

function getPasswordScore(password: string) {
  if (!password) return 0;

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  return Math.min(score, 5);
}

const levels = [
  { label: 'Aucun', color: '#3F3F46', hint: 'Ajoutez un mot de passe.' },
  { label: 'Faible', color: '#EF4444', hint: 'Ajoutez au moins 8 caractères.' },
  { label: 'Correct', color: '#F97316', hint: 'Ajoutez chiffres et majuscules.' },
  { label: 'Bon', color: '#EAB308', hint: 'Ajoutez un symbole pour renforcer.' },
  { label: 'Solide', color: '#D4D4D8', hint: 'Très bon niveau de sécurité.' },
  { label: 'Excellent', color: '#FFFFFF', hint: 'Protection robuste pour votre dossier.' },
];

export default function PasswordStrengthMeter({ password }: { password: string }) {
  const score = getPasswordScore(password);
  const level = levels[score];
  const checks = [
    { label: '8+ caractères', ok: password.length >= 8 },
    { label: 'Majuscule/minuscule', ok: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: 'Chiffre', ok: /\d/.test(password) },
    { label: 'Symbole', ok: /[^A-Za-z0-9]/.test(password) },
  ];

  return (
    <View className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-white font-bold">Sécurité du mot de passe</Text>
        <Text style={{ color: level.color }} className="text-xs font-black uppercase">
          {level.label}
        </Text>
      </View>

      <View className="flex-row gap-x-1.5 mb-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <View
            key={index}
            className="h-2 flex-1 rounded-full"
            style={{ backgroundColor: index < score ? level.color : 'rgba(255,255,255,0.1)' }}
          />
        ))}
      </View>

      <Text className="text-slate-400 text-xs mb-3">{level.hint}</Text>

      <View className="flex-row flex-wrap gap-2">
        {checks.map((check) => (
          <View
            key={check.label}
            className={`rounded-full border px-2.5 py-1 ${check.ok ? 'bg-white/15 border-white/30' : 'bg-white/5 border-white/10'}`}
          >
            <Text className={`text-[11px] font-semibold ${check.ok ? 'text-white' : 'text-slate-500'}`}>
              {check.ok ? '✓ ' : '• '}
              {check.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
