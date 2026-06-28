import * as Location from 'expo-location';

export interface LocalHealthContext {
  available: boolean;
  summary: string;
  source: string;
  forecast?: string;
}

export class LocalHealthContextService {
  static currentTimeSummary() {
    const now = new Date();
    return `Date et heure réelles de l’appareil: ${now.toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })} à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}. Fuseau horaire: ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'inconnu'}.`;
  }

  static async readPublicHealthSignals(country?: string): Promise<LocalHealthContext> {
    const officialLinks = [
      'OMS Disease Outbreak News: https://www.who.int/emergencies/disease-outbreak-news',
      'Santé publique France: https://www.santepubliquefrance.fr/',
      'ECDC Communicable disease threats: https://www.ecdc.europa.eu/en/threats-and-outbreaks',
    ].join(' · ');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const response = await fetch('https://www.who.int/feeds/entity/csr/don/en/rss.xml', {
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const rss = await response.text();
      const titles = Array.from(rss.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g))
        .map(match => (match[1] || match[2] || '').replace(/\s+/g, ' ').trim())
        .filter(title => title && !/Disease Outbreak News/i.test(title))
        .slice(0, 5);

      return {
        available: titles.length > 0,
        summary: [
          country ? `Pays de résidence déclaré: ${country}.` : 'Pays de résidence non précisé.',
          titles.length ? `Dernières alertes OMS accessibles: ${titles.join(' · ')}.` : 'Aucune alerte OMS exploitable lue automatiquement.',
          'Aucune base locale ville-par-ville n’est déclarée comme connectée dans eHosp; ne pas inventer de virus locaux.',
        ].join(' '),
        source: officialLinks,
      };
    } catch {
      return {
        available: false,
        summary: [
          country ? `Pays de résidence déclaré: ${country}.` : 'Pays de résidence non précisé.',
          'Flux d’alertes sanitaires non joignable au moment de la réponse. Ne pas inventer de maladie locale.',
        ].join(' '),
        source: officialLinks,
      };
    }
  }

  static async read(): Promise<LocalHealthContext> {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        return {
          available: false,
          summary: 'Localisation non autorisée. Aucun contexte local réel utilisé.',
          source: 'Aucune source locale',
        };
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = location.coords;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&forecast_days=4&timezone=auto`;
      const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=pm10,pm2_5,european_aqi&hourly=pm2_5,european_aqi&forecast_days=2&timezone=auto`;

      const [weatherResponse, airResponse] = await Promise.all([
        fetch(weatherUrl),
        fetch(airUrl),
      ]);

      const weather = await weatherResponse.json();
      const air = await airResponse.json();
      const current = weather.current || {};
      const airCurrent = air.current || {};
      const daily = weather.daily || {};
      const forecastLines = (daily.time || []).slice(0, 4).map((day: string, index: number) => (
        `${day}: ${daily.temperature_2m_min?.[index] ?? 'n/a'}-${daily.temperature_2m_max?.[index] ?? 'n/a'}°C, pluie ${daily.precipitation_probability_max?.[index] ?? 'n/a'}%, UV ${daily.uv_index_max?.[index] ?? 'n/a'}`
      ));
      const airHours = air.hourly || {};
      const nextAqiValues = (airHours.european_aqi || []).slice(0, 12).filter((value: number) => Number.isFinite(Number(value)));
      const maxAqi12h = nextAqiValues.length ? Math.max(...nextAqiValues.map(Number)) : null;
      const forecast = [
        forecastLines.length ? `Prévisions 4 jours: ${forecastLines.join(' · ')}` : '',
        maxAqi12h !== null ? `Air prévu 12h: AQI européen max ${maxAqi12h}` : '',
      ].filter(Boolean).join(' · ');

      return {
        available: true,
        summary: [
          `Température: ${current.temperature_2m ?? 'n/a'}°C`,
          `Ressenti: ${current.apparent_temperature ?? 'n/a'}°C`,
          `Humidité: ${current.relative_humidity_2m ?? 'n/a'}%`,
          `Vent: ${current.wind_speed_10m ?? 'n/a'} km/h`,
          `Air AQI européen: ${airCurrent.european_aqi ?? 'n/a'}`,
          `PM2.5: ${airCurrent.pm2_5 ?? 'n/a'}`,
          forecast,
        ].join(' · '),
        source: 'Open-Meteo météo + air quality + prévisions',
        forecast,
      };
    } catch (error: any) {
      return {
        available: false,
        summary: error?.message || 'Contexte local indisponible.',
        source: 'Open-Meteo non disponible',
      };
    }
  }
}
