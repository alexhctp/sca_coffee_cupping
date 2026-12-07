import type {
  BrewMethod,
  CoffeeProcess,
  RoastLevel,
  ScaAttributeKey,
  ScaClassificationCode,
} from '../types/sca.js';

export type Locale = 'en' | 'pt-BR' | 'es';

export const DEFAULT_LOCALE: Locale = 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'pt-BR', 'es'] as const;

export interface AttributeTranslation {
  label: string;
  shortLabel: string;
  guide: string;
}

export interface Translations {
  locale: Locale;
  languageName: string;
  shortCode: 'EN' | 'PT' | 'ES';
  meta: {
    documentTitle: string;
    languageSelectorAria: string;
  };
  domain: {
    processes: Record<CoffeeProcess, string>;
    roastLevels: Record<RoastLevel, string>;
    brewMethods: Record<BrewMethod, string>;
    classifications: Record<ScaClassificationCode, string>;
    attributes: Record<ScaAttributeKey, AttributeTranslation>;
  };
  validation: {
    invalidEvaluationPayload: string;
    attributesRequired: string;
    attributeOutOfRange: (attributeLabel: string) => string;
    defectsRequired: string;
    taintCupsRange: (max: number) => string;
    faultCupsRange: (max: number) => string;
    tastingNotesMustBeText: string;
    tastingNotesMaxLength: string;
    fieldRequired: (fieldLabel: string) => string;
    fieldLengthRange: (fieldLabel: string, min: number, max: number) => string;
    invalidCoffeePayload: string;
    fieldNames: {
      coffeeName: string;
      roasterOrProducer: string;
      originRegion: string;
      variety: string;
      processCustom: string;
      brewMethodCustom: string;
    };
    invalidProcess: string;
    invalidRoastLevel: string;
    invalidBrewMethod: string;
    descriptionMustBeText: string;
    descriptionMaxLength: string;
    photosMustBeList: string;
    photosMaxCount: (max: number) => string;
    invalidPhotoUrl: string;
  };
  server: {
    unexpectedError: string;
    missingPostId: string;
    missingSubreddit: string;
    loadInitFailed: string;
    authRequiredEvaluate: string;
    coffeeNotFoundForPost: string;
    invalidEvaluationData: string;
    saveEvaluationFailed: string;
    authRequiredDelete: string;
    coffeeNotFound: string;
    deleteEvaluationFailed: string;
    listEvaluationsFailed: string;
    authRequiredCreateCoffee: string;
    invalidCoffeeMetadata: string;
    invalidInitialEvaluation: string;
    createRateLimit: (seconds: number) => string;
    createCoffeeFailed: string;
    listRecentCoffeesFailed: string;
    authRequiredUploadPhoto: string;
    invalidPhotoData: string;
    photoTooLarge: string;
    uploadPhotoFailed: string;
    defaultRedditUsername: string;
    internal: {
      missingSubredditName: string;
      installPostCreated: (subredditName: string, postId: string) => string;
      installPostFailed: string;
      menuSubredditMissing: string;
      menuPostCreateFailed: string;
    };
    posts: {
      hubTitle: string;
      coffeeTitleSuffix: string;
      ugcCoffee: string;
      ugcRoaster: string;
      ugcOrigin: string;
      ugcVariety: string;
      ugcProcess: string;
      ugcRoast: string;
      ugcMethod: string;
      ugcCreatedBy: string;
      ugcNotes: string;
    };
  };
  ui: {
    common: {
      expand: string;
      collapse: string;
      fullscreen: string;
      openFullView: string;
      retry: string;
      errorLoadTitle: string;
      errorUnknown: string;
      errorIconAria: string;
      byUser: (username: string) => string;
      varietyPrefix: (variety: string) => string;
      roastPrefix: (roastLabel: string) => string;
      noScoresYet: string;
      scaRangeTooltip: (range: string) => string;
    };
    nav: {
      sectionsAria: string;
      overview: string;
      evaluate: string;
      editScore: string;
      notesCount: (count: number) => string;
      newCoffee: string;
      backToHome: string;
      expandedNewCoffeeTitle: string;
      expandedHubTitle: string;
    };
    header: {
      protocolBadge: string;
      avgSca: string;
      noEvaluations: string;
      evaluationsCount: (count: number) => string;
    };
    hub: {
      protocolBadge: string;
      title: string;
      description: string;
      createButton: string;
      recentCoffeesTitle: string;
      scoresCount: (count: number) => string;
      viewAllCoffees: string;
      prevPageAria: string;
      nextPageAria: string;
      pageIndicator: (page: number, totalPages: number) => string;
    };
    overview: {
      profileTitle: string;
      waitingFirstEvals: string;
      consolidatedAverage: (count: number, range?: { min: string; max: string }) => string;
      chartTypeAria: string;
      radar: string;
      bars: string;
      emptyTitle: string;
      emptySubtitle: string;
      firstEvalCta: string;
      avgDefectPenalty: string;
      pts: string;
      yourCurrentScore: string;
      editMyEval: string;
      triedThisCoffee: string;
      evaluateNow: string;
    };
    radar: {
      svgTitle: string;
      svgDescBase: string;
      svgDescWithUser: string;
      communityAverage: (count: number) => string;
      myEvaluation: string;
    };
    bars: {
      youPrefix: (score: string) => string;
      yourScoreTitle: (score: string) => string;
      scaleBase: string;
      scaleSpecialty: string;
      scaleMax: string;
    };
    attributeInput: {
      decreaseAria: (label: string) => string;
      increaseAria: (label: string) => string;
      pointsValueText: (score: string) => string;
    };
    evaluationForm: {
      loginRequiredTitle: string;
      loginRequiredDesc: string;
      editSheetTitle: string;
      fillSheetTitle: string;
      resetToEight: string;
      saveErrorFallback: string;
      attributesLegend: string;
      defectsLegend: string;
      taintTitle: string;
      faultTitle: string;
      ptsPerCup: (penalty: number) => string;
      decreaseTaintAria: string;
      increaseTaintAria: string;
      decreaseFaultAria: string;
      increaseFaultAria: string;
      tastingNotesLabel: string;
      tastingNotesHelp: string;
      tastingNotesPlaceholder: string;
      finalScoreLabel: string;
      rawSumLabel: string;
      defectsCountSuffix: (penalty: number) => string;
      noDefectsSuffix: string;
      remove: string;
      deleteConfirmPrompt: string;
      confirm: string;
      cancel: string;
      removeErrorFallback: string;
      saving: string;
      updateEvaluation: string;
      submitEvaluation: string;
    };
    newCoffeeForm: {
      loginRequiredTitle: string;
      loginRequiredDesc: string;
      createdTitle: string;
      createdDescApp: (username: string) => string;
      createdDescUser: string;
      createdPostPrefix: string;
      createdPostMiddle: string;
      openCoffeePost: string;
      registerAnother: string;
      title: string;
      subtitle: string;
      sampleMetadataLegend: string;
      coffeeNameLabel: string;
      coffeeNamePlaceholder: string;
      roasterLabel: string;
      roasterPlaceholder: string;
      originLabel: string;
      originPlaceholder: string;
      varietyLabel: string;
      varietyPlaceholder: string;
      processLabel: string;
      processCustomPlaceholder: string;
      processCustomAria: string;
      roastLabel: string;
      methodLabel: string;
      methodCustomPlaceholder: string;
      methodCustomAria: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      includeInitialEvalLabel: string;
      initialScorePreviewLabel: string;
      taintCompact: string;
      faultCompact: string;
      initialNotesLabel: string;
      initialNotesPlaceholder: string;
      submittingPost: string;
      publishCoffeeCta: string;
      createErrorFallback: string;
    };
    communityList: {
      emptyTitle: string;
      emptySubtitle: string;
      sectionAria: string;
      showingEvaluations: (count: number) => string;
      sortLabel: string;
      sortRecent: string;
      sortHighest: string;
      sortLowest: string;
      youBadge: string;
      editedSuffix: string;
      tastingNotesLabel: string;
      rawSumLabel: string;
      defectsLabel: string;
      noDefectsValue: string;
      defectsDetail: (taintCups: number, faultCups: number, penalty: number) => string;
    };
    toasts: {
      httpError: (status: number) => string;
      loadError: string;
      sortError: string;
      evaluationSaved: (score: string, classificationLabel: string) => string;
      evaluationDeleted: string;
      coffeeCreated: (coffeeName: string) => string;
    };
    photos: {
      sectionLabel: string;
      coffeeHelper: string;
      evaluationHelper: string;
      countBadge: (count: number, max: number) => string;
      addButton: string;
      uploading: string;
      removePhotoAria: (index: number) => string;
      photoAlt: (index: number) => string;
      openPhotoAria: (index: number) => string;
      modalTitle: string;
      modalDescription: (remaining: number) => string;
      modalFieldLabel: (index: number) => string;
      modalSubmit: string;
      modalCancel: string;
      uploadErrorFallback: string;
      invalidFileType: string;
      maxReached: (max: number) => string;
      lightboxCloseAria: string;
      lightboxPrevAria: string;
      lightboxNextAria: string;
      galleryBadge: (count: number) => string;
    };
  };
}
