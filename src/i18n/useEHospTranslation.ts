import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { AccountPreferencesService, EHospLanguageCode } from '../services/AccountPreferencesService';

type TranslationKey =
  | 'nav.home'
  | 'nav.care'
  | 'nav.hospital'
  | 'nav.ai'
  | 'nav.sos'
  | 'nav.records'
  | 'nav.connected'
  | 'common.connected'
  | 'common.authorize'
  | 'common.unavailable'
  | 'common.configuration'
  | 'common.cancel'
  | 'connected.eyebrow'
  | 'connected.title'
  | 'connected.subtitle'
  | 'connected.agentOn'
  | 'connected.agentOff'
  | 'connected.agentOnDetail'
  | 'connected.agentOffDetail'
  | 'connected.activate'
  | 'connected.disable'
  | 'connected.syncNow'
  | 'connected.profileRequiredTitle'
  | 'connected.profileRequiredBody'
  | 'connected.permissionTitle'
  | 'connected.permissionBody'
  | 'connected.readError'
  | 'connected.activatedTitle'
  | 'connected.activatedBody'
  | 'connected.feedsTitle'
  | 'connected.feedsBody'
  | 'connected.nativeData'
  | 'connected.localContext'
  | 'connected.automaticListening'
  | 'connected.authorized'
  | 'connected.notAuthorized'
  | 'connected.activeByProfile'
  | 'connected.disabled'
  | 'connected.availableSources'
  | 'connected.ecosystems'
  | 'connected.signalsRead'
  | 'connected.localContextAuthorized'
  | 'connected.noSignals'
  | 'connected.bluetoothReality'
  | 'connected.healthkitName'
  | 'connected.healthkitDetail'
  | 'connected.healthconnectName'
  | 'connected.healthconnectDetail'
  | 'connected.ehospName'
  | 'connected.ehospDetail'
  | 'connected.phoneName'
  | 'connected.phoneDetail'
  | 'connected.appleWatchName'
  | 'connected.appleWatchDetail'
  | 'connected.androidWearablesName'
  | 'connected.androidWearablesDetail'
  | 'chat.sourcesVisible'
  | 'chat.sendToDoctor'
  | 'chat.newConversation'
  | 'chat.whatAnalyze'
  | 'chat.emptySubtitle'
  | 'chat.addFiles'
  | 'chat.maxImages'
  | 'chat.topicPain'
  | 'chat.topicDental'
  | 'chat.topicMedication'
  | 'chat.topicAppointment'
  | 'chat.incompleteProfileTitle'
  | 'chat.incompleteProfileBody'
  | 'chat.readyFolder'
  | 'chat.clear'
  | 'chat.passwordPlaceholder'
  | 'chat.protectedPdfHelp'
  | 'chat.inputPlaceholder'
  | 'chat.consultations'
  | 'chat.newSession'
  | 'chat.noHistory'
  | 'chat.thinking'
  | 'chat.preparing'
  | 'chat.stepUnderstanding'
  | 'chat.stepPatientContext'
  | 'chat.stepSourcesTools'
  | 'chat.basePlan'
  | 'chat.plusPlan'
  | 'chat.baseRemaining'
  | 'chat.baseLimitReached'
  | 'chat.baseLimitBody'
  | 'chat.upgrade'
  | 'chat.continueEssential'
  | 'chat.secureHealthData'
  | 'chat.freeAttachmentLimitTitle'
  | 'chat.freeAttachmentLimitBody'
  | 'chat.freeVoiceLimitTitle'
  | 'chat.freeVoiceLimitBody';

const translations: Record<EHospLanguageCode, Record<TranslationKey, string>> = {
  fr: {
    'nav.home': 'Accueil',
    'nav.care': 'Soins',
    'nav.hospital': 'Hôpital',
    'nav.ai': 'Dr IA',
    'nav.sos': 'SOS',
    'nav.records': 'Dossier',
    'nav.connected': 'Objets',
    'common.connected': 'Connecté',
    'common.authorize': 'À autoriser',
    'common.unavailable': 'Indisponible',
    'common.configuration': 'Configuration...',
    'common.cancel': 'Annuler',
    'connected.eyebrow': 'Connexions santé',
    'connected.title': 'Agent santé',
    'connected.subtitle': 'Un seul bouton pour autoriser les données réelles. Une fois activé, eHosp relit automatiquement les signaux disponibles et les rattache au profil actif.',
    'connected.agentOn': 'Agent activé',
    'connected.agentOff': 'Agent désactivé',
    'connected.agentOnDetail': 'Écoute automatique active: eHosp relit régulièrement Apple Santé ou Health Connect quand l’app est ouverte, puis transmet ces preuves à Dr IA.',
    'connected.agentOffDetail': 'Activez l’agent pour demander les autorisations utiles et connecter les signaux réels au profil.',
    'connected.activate': 'Activer l’agent santé',
    'connected.disable': 'Désactiver l’agent',
    'connected.syncNow': 'Resynchroniser maintenant',
    'connected.profileRequiredTitle': 'Profil requis',
    'connected.profileRequiredBody': 'Sélectionnez un profil pour relier ses données santé.',
    'connected.permissionTitle': 'Autorisation santé',
    'connected.permissionBody': 'Aucune donnée santé autorisée pour ce profil. Vous pouvez autoriser Apple Santé ou Health Connect depuis les réglages.',
    'connected.readError': 'Impossible de lire les signaux santé pour le moment.',
    'connected.activatedTitle': 'Agent santé activé',
    'connected.activatedBody': 'eHosp utilisera uniquement les données autorisées: dossier, signaux santé connectés, localisation utile et notifications.',
    'connected.feedsTitle': 'Ce que l’agent alimente',
    'connected.feedsBody': 'Le chat IA, le tableau de bord, le suivi santé, SOS et le dossier transmis au médecin réel utilisent le même profil actif.',
    'connected.nativeData': 'Données santé natives',
    'connected.localContext': 'Contexte local',
    'connected.automaticListening': 'Écoute automatique',
    'connected.authorized': 'Autorisé',
    'connected.notAuthorized': 'Non autorisé',
    'connected.activeByProfile': 'Active par profil',
    'connected.disabled': 'Désactivée',
    'connected.availableSources': 'Sources disponibles',
    'connected.ecosystems': 'Écosystèmes objets',
    'connected.signalsRead': 'Signaux lus',
    'connected.localContextAuthorized': 'Contexte local autorisé',
    'connected.noSignals': 'Aucun signal santé lu pour le moment. Quand Apple Santé, Health Connect ou une montre compatible sont autorisés, les signaux disponibles apparaissent ici.',
    'connected.bluetoothReality': 'eHosp ne scanne pas tous les objets Bluetooth autour de vous. Les montres et bracelets deviennent visibles quand leurs données arrivent dans Apple Santé, Health Connect ou une API fabricant connectée.',
    'connected.healthkitName': 'Apple Santé',
    'connected.healthkitDetail': 'Autorisez les catégories Apple Santé pour relier pouls, pas, sommeil et HRV si disponibles.',
    'connected.healthconnectName': 'Health Connect',
    'connected.healthconnectDetail': 'Autorisez Health Connect pour lire les données partagées par les montres et applications compatibles.',
    'connected.ehospName': 'Données eHosp',
    'connected.ehospDetail': 'Profil, traitements, allergies, symptômes et mesures saisies dans l’app.',
    'connected.phoneName': 'Téléphone',
    'connected.phoneDetail': 'Localisation, notifications, caméra volontaire et saisies patient.',
    'connected.appleWatchName': 'Apple Watch et apps iPhone',
    'connected.appleWatchDetail': 'Données transmises à Apple Santé: pouls, sommeil, pas, HRV selon vos autorisations.',
    'connected.androidWearablesName': 'Fitbit, Withings, Garmin',
    'connected.androidWearablesDetail': 'Données accessibles quand l’app du fabricant les partage avec Health Connect sur Android.',
    'chat.sourcesVisible': 'Sources visibles',
    'chat.sendToDoctor': 'Transmettre ce dossier à un médecin réel',
    'chat.newConversation': 'Nouvelle conversation',
    'chat.whatAnalyze': 'Que voulez-vous analyser ?',
    'chat.emptySubtitle': 'Décrivez vos symptômes ou préparez un lot médical: photos, ordonnance, radio, scanner, IRM, prise de sang ou compte rendu.',
    'chat.addFiles': 'Ajouter des pièces',
    'chat.maxImages': 'Jusqu’à 6 images analysées ensemble',
    'chat.topicPain': 'J’ai mal',
    'chat.topicDental': 'Dent / gencive',
    'chat.topicMedication': 'Médicament',
    'chat.topicAppointment': 'Préparer rendez-vous',
    'chat.incompleteProfileTitle': 'Profil médical incomplet',
    'chat.incompleteProfileBody': 'Par mesure de sécurité, l’IA nécessite votre date de naissance, sexe et géographie. Veuillez remplir votre profil.',
    'chat.readyFolder': 'Dossier prêt à envoyer',
    'chat.clear': 'Vider',
    'chat.passwordPlaceholder': 'Mot de passe du document si nécessaire',
    'chat.protectedPdfHelp': 'PDF protégé ? Ouvrez-le avec le mot de passe, faites une capture de chaque page importante, puis ajoutez les captures ici. eHosp les analysera comme images médicales avec les sources visibles.',
    'chat.inputPlaceholder': 'Message à Dr IA...',
    'chat.consultations': 'Consultations',
    'chat.newSession': '+ Nouvelle conversation',
    'chat.noHistory': 'Aucun historique.',
    'chat.thinking': 'Dr IA réfléchit',
    'chat.preparing': 'Préparation de la réponse',
    'chat.stepUnderstanding': 'Compréhension du message',
    'chat.stepPatientContext': 'Contexte patient',
    'chat.stepSourcesTools': 'Sources et outils',
    'chat.basePlan': 'Base',
    'chat.plusPlan': 'eHosp+',
    'chat.baseRemaining': 'messages IA Base restants',
    'chat.baseLimitReached': 'Limite Base atteinte',
    'chat.baseLimitBody': 'La version Base garde SOS et les réponses essentielles. eHosp+ débloque le chat complet, les documents avancés, la voix, HealthOS et la continuité familiale.',
    'chat.upgrade': 'Voir eHosp+',
    'chat.continueEssential': 'Continuer en essentiel',
    'chat.secureHealthData': 'Données protégées: profil séparé, PIN/Face ID, pièces jointes non stockées avec mot de passe.',
    'chat.freeAttachmentLimitTitle': 'Analyse avancée réservée eHosp+',
    'chat.freeAttachmentLimitBody': 'La Base permet un premier dossier médical. eHosp+ débloque les lots de documents, images, OCR et synthèses médecin.',
    'chat.freeVoiceLimitTitle': 'Voix réservée eHosp+',
    'chat.freeVoiceLimitBody': 'La dictée et la lecture vocale sont incluses dans eHosp+ pour garder la Base légère.',
  },
  tr: {
    'nav.home': 'Ana sayfa',
    'nav.care': 'Bakım',
    'nav.hospital': 'Hastane',
    'nav.ai': 'Dr IA',
    'nav.sos': 'SOS',
    'nav.records': 'Dosya',
    'nav.connected': 'Cihazlar',
    'common.connected': 'Bağlı',
    'common.authorize': 'İzin ver',
    'common.unavailable': 'Kullanılamaz',
    'common.configuration': 'Ayarlanıyor...',
    'common.cancel': 'İptal',
    'connected.eyebrow': 'Sağlık bağlantıları',
    'connected.title': 'Sağlık ajanı',
    'connected.subtitle': 'Gerçek verileri bağlamak için tek düğme. Etkinleşince eHosp mevcut sinyalleri otomatik okur ve aktif profile bağlar.',
    'connected.agentOn': 'Ajan açık',
    'connected.agentOff': 'Ajan kapalı',
    'connected.agentOnDetail': 'Otomatik takip açık: eHosp uygulama açıkken Apple Sağlık veya Health Connect verilerini düzenli okur ve kanıtları Dr IA’ya aktarır.',
    'connected.agentOffDetail': 'Gerekli izinleri istemek ve gerçek sinyalleri profile bağlamak için ajanı açın.',
    'connected.activate': 'Sağlık ajanını aç',
    'connected.disable': 'Ajanı kapat',
    'connected.syncNow': 'Şimdi eşitle',
    'connected.profileRequiredTitle': 'Profil gerekli',
    'connected.profileRequiredBody': 'Sağlık verilerini bağlamak için bir profil seçin.',
    'connected.permissionTitle': 'Sağlık izni',
    'connected.permissionBody': 'Bu profil için sağlık verisi izni yok. Apple Sağlık veya Health Connect izinlerini ayarlardan verebilirsiniz.',
    'connected.readError': 'Şu anda sağlık sinyalleri okunamıyor.',
    'connected.activatedTitle': 'Sağlık ajanı açıldı',
    'connected.activatedBody': 'eHosp yalnızca izin verdiğiniz verileri kullanır: dosya, bağlı sağlık sinyalleri, faydalı konum ve bildirimler.',
    'connected.feedsTitle': 'Ajan neleri besler',
    'connected.feedsBody': 'IA sohbeti, ana panel, sağlık takibi, SOS ve gerçek doktora gönderilen dosya aynı aktif profili kullanır.',
    'connected.nativeData': 'Yerel sağlık verileri',
    'connected.localContext': 'Yerel bağlam',
    'connected.automaticListening': 'Otomatik takip',
    'connected.authorized': 'İzinli',
    'connected.notAuthorized': 'İzinsiz',
    'connected.activeByProfile': 'Profile göre açık',
    'connected.disabled': 'Kapalı',
    'connected.availableSources': 'Mevcut kaynaklar',
    'connected.ecosystems': 'Cihaz ekosistemleri',
    'connected.signalsRead': 'Okunan sinyaller',
    'connected.localContextAuthorized': 'Yerel bağlam izinli',
    'connected.noSignals': 'Şimdilik sağlık sinyali okunmadı. Apple Sağlık, Health Connect veya uyumlu saat izin alınca mevcut sinyaller burada görünür.',
    'connected.bluetoothReality': 'eHosp çevredeki tüm Bluetooth cihazlarını taramaz. Saat ve bileklikler verileri Apple Sağlık, Health Connect veya bağlı üretici API’sine gelince görünür olur.',
    'connected.healthkitName': 'Apple Sağlık',
    'connected.healthkitDetail': 'Nabız, adım, uyku ve HRV için Apple Sağlık kategorilerine izin verin.',
    'connected.healthconnectName': 'Health Connect',
    'connected.healthconnectDetail': 'Uyumlu saat ve uygulamaların paylaştığı verileri okumak için Health Connect izni verin.',
    'connected.ehospName': 'eHosp verileri',
    'connected.ehospDetail': 'Profil, tedaviler, alerjiler, belirtiler ve uygulamaya girilen ölçümler.',
    'connected.phoneName': 'Telefon',
    'connected.phoneDetail': 'Konum, bildirimler, isteğe bağlı kamera ve hasta girişleri.',
    'connected.appleWatchName': 'Apple Watch ve iPhone uygulamaları',
    'connected.appleWatchDetail': 'İzinlerinize göre Apple Sağlık’a aktarılan nabız, uyku, adım ve HRV verileri.',
    'connected.androidWearablesName': 'Fitbit, Withings, Garmin',
    'connected.androidWearablesDetail': 'Üretici uygulaması Android’de Health Connect ile paylaştığında erişilen veriler.',
    'chat.sourcesVisible': 'Kaynaklar görünür',
    'chat.sendToDoctor': 'Bu dosyayı gerçek doktora gönder',
    'chat.newConversation': 'Yeni konuşma',
    'chat.whatAnalyze': 'Neyi analiz edelim?',
    'chat.emptySubtitle': 'Belirtilerinizi yazın veya tıbbi dosya hazırlayın: fotoğraf, reçete, röntgen, tarama, MR, kan tahlili veya rapor.',
    'chat.addFiles': 'Dosya ekle',
    'chat.maxImages': 'En fazla 6 görüntü birlikte analiz edilir',
    'chat.topicPain': 'Ağrım var',
    'chat.topicDental': 'Diş / diş eti',
    'chat.topicMedication': 'İlaç',
    'chat.topicAppointment': 'Randevu hazırla',
    'chat.incompleteProfileTitle': 'Tıbbi profil eksik',
    'chat.incompleteProfileBody': 'Güvenlik için IA doğum tarihi, cinsiyet ve coğrafi bilgilerinize ihtiyaç duyar. Lütfen profilinizi tamamlayın.',
    'chat.readyFolder': 'Gönderime hazır dosya',
    'chat.clear': 'Temizle',
    'chat.passwordPlaceholder': 'Gerekirse belge şifresi',
    'chat.protectedPdfHelp': 'Şifreli PDF mi? Şifreyle açın, önemli her sayfanın ekran görüntüsünü alın ve buraya ekleyin. eHosp bunları görünür kaynaklarla tıbbi görüntü olarak analiz eder.',
    'chat.inputPlaceholder': 'Dr IA’ya mesaj...',
    'chat.consultations': 'Görüşmeler',
    'chat.newSession': '+ Yeni konuşma',
    'chat.noHistory': 'Geçmiş yok.',
    'chat.thinking': 'Dr IA düşünüyor',
    'chat.preparing': 'Yanıt hazırlanıyor',
    'chat.stepUnderstanding': 'Mesajı anlama',
    'chat.stepPatientContext': 'Hasta bağlamı',
    'chat.stepSourcesTools': 'Kaynaklar ve araçlar',
    'chat.basePlan': 'Base',
    'chat.plusPlan': 'eHosp+',
    'chat.baseRemaining': 'kalan Base IA mesajı',
    'chat.baseLimitReached': 'Base sınırı doldu',
    'chat.baseLimitBody': 'Base sürüm SOS ve temel yanıtları korur. eHosp+ tam sohbeti, gelişmiş belgeleri, sesi, HealthOS’u ve aile sürekliliğini açar.',
    'chat.upgrade': 'eHosp+ gör',
    'chat.continueEssential': 'Temel modda devam',
    'chat.secureHealthData': 'Veriler korunur: ayrı profil, PIN/Face ID, dosya şifresi saklanmaz.',
    'chat.freeAttachmentLimitTitle': 'Gelişmiş analiz eHosp+ içindir',
    'chat.freeAttachmentLimitBody': 'Base ilk tıbbi dosyayı destekler. eHosp+ belge paketlerini, görüntüleri, OCR’ı ve doktor özetlerini açar.',
    'chat.freeVoiceLimitTitle': 'Ses eHosp+ içindir',
    'chat.freeVoiceLimitBody': 'Dikte ve sesli okuma eHosp+ içindedir; Base hafif tutulur.',
  },
};

export function translateEHosp(language: EHospLanguageCode | undefined, key: TranslationKey) {
  return translations[language || 'fr']?.[key] || translations.fr[key] || key;
}

export function useEHospTranslation() {
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [language, setLanguage] = useState<EHospLanguageCode>('fr');

  useEffect(() => {
    let cancelled = false;
    if (!user?.uid) {
      setLanguage('fr');
      return;
    }
    AccountPreferencesService.resolveLanguage(user.uid, activeProfileId)
      .then(resolved => {
        if (!cancelled) setLanguage(resolved.code);
      })
      .catch(() => {
        if (!cancelled) setLanguage('fr');
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, activeProfileId]);

  return {
    language,
    t: (key: TranslationKey) => translateEHosp(language, key),
  };
}
