import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function XAIExplanation({ explanation, sources }: { explanation: string, sources?: string }) {
  const [expanded, setExpanded] = useState(false);
  const links = Array.from(new Set((sources || '').match(/https?:\/\/[^\s)]+/g) || []));
  const defaultOfficialLinks = [
    'https://www.has-sante.fr/',
    'https://www.who.int/health-topics',
    'https://medlineplus.gov/',
    'https://pubmed.ncbi.nlm.nih.gov/',
  ];
  const officialLinks = links.filter(link =>
    /who\.int|medlineplus\.gov|ncbi\.nlm\.nih\.gov|pubmed\.ncbi\.nlm\.nih\.gov|nice\.org\.uk|has-sante\.fr|cdc\.gov|cochranelibrary\.com/i.test(link)
  );
  const visibleOfficialLinks = officialLinks.length ? officialLinks : defaultOfficialLinks;
  const sourceText = sources || "Sources médicales générales. Les documents RAG connectés apparaîtront ici quand ils seront disponibles.";
  const hasPubMed = /pubmed|ncbi/i.test(sourceText);
  const hasRag = /rag|documents|sources récupérées/i.test(sourceText);
  const hasMcp = /mcp|outils contrôlés|dossier patient/i.test(sourceText);
  const hasEvidenceBased = /médecine conventionnelle|fondée sur les preuves|recommandations officielles|radiologie|biologie médicale/i.test(sourceText);

  const sourceLabel = (link: string) => {
    if (/who\.int/i.test(link)) return 'OMS';
    if (/has-sante\.fr/i.test(link)) return 'HAS';
    if (/medlineplus\.gov/i.test(link)) return 'MedlinePlus';
    if (/pubmed|ncbi/i.test(link)) return 'PubMed / NCBI';
    if (/nice\.org\.uk/i.test(link)) return 'NICE';
    if (/cdc\.gov/i.test(link)) return 'CDC';
    if (/cochranelibrary\.com/i.test(link)) return 'Cochrane';
    return 'Source officielle';
  };

  const layers = [
    {
      icon: 'medkit-outline',
      title: 'Médecine fondée sur les preuves',
      detail: 'Utilisée pour rester vérifiable: recommandations officielles, radiologie, biologie médicale, pharmacologie et littérature scientifique.',
      status: hasEvidenceBased ? 'cadre' : 'cadre',
    },
    {
      icon: 'library-outline',
      title: 'RAG médical',
      detail: hasRag
        ? 'Des sources médicales sont récupérées avant la réponse.'
        : 'Aucun document RAG spécifique visible pour cette réponse.',
      status: hasRag ? 'utilisé' : 'à connecter',
    },
    {
      icon: 'globe-outline',
      title: 'Internet médical',
      detail: hasPubMed
        ? 'Recherche PubMed/NCBI et liens officiels vérifiables.'
        : 'Pas de résultat Internet médical exploitable affiché.',
      status: hasPubMed ? 'vérifiable' : 'manquant',
    },
    {
      icon: 'construct-outline',
      title: 'MCP eHosp',
      detail: hasMcp
        ? 'Outils contrôlés: dossier, profil, famille, connecté, hôpital.'
        : 'Les outils eHosp disponibles sont déclarés au modèle.',
      status: hasMcp ? 'actif' : 'déclaré',
    },
    {
      icon: 'reader-outline',
      title: 'Contexte patient',
      detail: 'Profil actif, calibration, traitements, famille et signaux connectés sont utilisés seulement s’ils existent.',
      status: 'réel',
    },
  ];

  return (
    <View className="mt-3 w-full">
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        className="flex-row items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-3 py-2"
      >
        <View className="flex-row items-center">
          <Ionicons name="search" size={14} color="#FFFFFF" />
          <Text className="text-white text-xs font-black ml-2">Sources et vérification</Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color="#A1A1AA" />
      </TouchableOpacity>
      {expanded && (
        <View className="mt-2 bg-white/5 border border-white/10 rounded-3xl p-3">
          <View className="bg-white rounded-3xl p-4 mb-3">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-slate-500 text-[10px] font-black uppercase">Preuves visibles</Text>
                <Text className="text-slate-950 text-lg font-black mt-1">D’où vient la réponse ?</Text>
              </View>
              <View className="w-11 h-11 rounded-2xl bg-slate-950 items-center justify-center">
                <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
              </View>
            </View>
            <Text className="text-slate-600 text-xs leading-5 mt-3">
              eHosp combine médecine conventionnelle fondée sur les preuves, RAG, sources officielles, outils MCP et contexte patient réel. Si une donnée manque, elle doit être affichée comme absente.
            </Text>
          </View>

          <View className="mb-2">
            {layers.map(layer => (
              <View key={layer.title} className="bg-black/25 border border-white/10 rounded-2xl p-3 mb-2">
                <View className="flex-row items-start">
                  <View className="w-9 h-9 rounded-2xl bg-white/10 items-center justify-center mr-3">
                    <Ionicons name={layer.icon as any} size={17} color="#FFFFFF" />
                  </View>
                  <View className="flex-1">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-white text-xs font-black">{layer.title}</Text>
                      <Text className="text-slate-300 text-[10px] font-black uppercase">{layer.status}</Text>
                    </View>
                    <Text className="text-slate-500 text-xs leading-4 mt-1">{layer.detail}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View className="bg-white/5 border border-white/10 rounded-2xl p-3 mb-3">
            <Text className="text-white text-xs font-black mb-1">Ce que l’IA a pris en compte</Text>
            <Text className="text-slate-400 text-xs leading-5">{explanation}</Text>
          </View>

          <View className="bg-white/5 border border-white/10 rounded-2xl p-3">
            <Text className="text-white text-xs font-black mb-1">Pourquoi ce cadre médical ?</Text>
            <Text className="text-slate-400 text-xs leading-5">
              Pour une IRM, un scanner, une prise de sang ou des symptômes, eHosp privilégie ce qui est utilisé dans les parcours de soins: recommandations vérifiables, examens médicaux standards et littérature scientifique. C’est plus sûr que d’interpréter avec des sources non validées.
            </Text>
          </View>

          <View className="bg-white/5 border border-white/10 rounded-2xl p-3 mt-3">
            <Text className="text-white text-xs font-black mb-1">Données eHosp possibles</Text>
            <Text className="text-slate-400 text-xs leading-5">
              Dossier patient, calibration IA, traitements détaillés, allergies, antécédents, autres profils familiaux, historique du profil, HealthKit/Health Connect et appareils connectés si autorisés.
            </Text>
          </View>

          <View className="mt-3">
            <Text className="text-white text-xs font-black mb-2">Liens officiels à vérifier</Text>
            {visibleOfficialLinks.slice(0, 8).map(link => (
              <TouchableOpacity
                key={link}
                onPress={() => Linking.openURL(link)}
                className="bg-white border border-white rounded-2xl p-3 mb-2"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-slate-950 text-xs font-black">{sourceLabel(link)}</Text>
                  <Ionicons name="open-outline" size={15} color="#020617" />
                </View>
                <Text className="text-slate-500 text-[10px] mt-1" numberOfLines={1}>{link.replace('https://', '')}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View className="bg-black/25 border border-white/10 rounded-2xl p-3 mt-1">
            <Text className="text-white text-xs font-black mb-1">Sources brutes</Text>
            <Text className="text-slate-500 text-[10px] leading-4">{sourceText}</Text>
          </View>

          <View className="bg-black/25 border border-white/10 rounded-2xl p-3 mt-3">
            <Text className="text-white text-xs font-black mb-1">Ce qui n’est pas inventé</Text>
            <Text className="text-slate-400 text-xs leading-5">
              Si PubMed, HealthKit, Health Connect, RAG ou MCP ne renvoient rien, eHosp doit l’afficher comme manquant au lieu de créer une fausse source.
            </Text>
          </View>

          <Text className="text-slate-500 text-[10px] leading-4 mt-3">
            Cette traçabilité sert à comprendre la réponse. Elle ne remplace pas un avis médical.
          </Text>
        </View>
      )}
    </View>
  );
}
