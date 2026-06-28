export const EHOSP_PUBLISHER_PROFILE = {
  appName: 'eHosp IA',
  companyName: 'Altay INVEST',
  legalName: 'CEVIK ALTAY',
  legalForm: 'Entrepreneur individuel',
  microEnterprise: true,
  siren: '990 640 070',
  siret: '990 640 070 00019',
  vatNumber: 'FR78990640070',
  rcs: '990 640 070 R.C.S. Belfort',
  registry: 'RCS Belfort',
  contactEmail: 'altayinvestpro@gmail.com',
  country: 'France',
};

export class PublisherProfileService {
  static legalSummary() {
    return [
      `${EHOSP_PUBLISHER_PROFILE.appName} est édité par ${EHOSP_PUBLISHER_PROFILE.companyName}.`,
      `${EHOSP_PUBLISHER_PROFILE.legalName}, ${EHOSP_PUBLISHER_PROFILE.legalForm}.`,
      `SIREN ${EHOSP_PUBLISHER_PROFILE.siren} · SIRET ${EHOSP_PUBLISHER_PROFILE.siret} · TVA ${EHOSP_PUBLISHER_PROFILE.vatNumber}.`,
      `Contact: ${EHOSP_PUBLISHER_PROFILE.contactEmail}.`,
    ].join('\n');
  }
}
