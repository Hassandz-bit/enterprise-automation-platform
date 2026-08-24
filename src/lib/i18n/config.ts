export const locales = ["ar", "fr", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

export const directionByLocale: Record<Locale, "rtl" | "ltr"> = {
  ar: "rtl",
  fr: "ltr",
  en: "ltr",
};

export type Messages = {
  appName: string;
  phaseLabel: string;
  auth: {
    login: string;
    email: string;
    password: string;
    submit: string;
    logout: string;
    invalidCredentials: string;
    genericError: string;
  };
  navigation: {
    home: string;
    organizations: string;
    branches: string;
    departments: string;
    members: string;
    settings: string;
  };
  shell: {
    skipToContent: string;
    switchLanguage: string;
    selectOrganization: string;
    noOrganizations: string;
    emptyState: string;
  };
  common: {
    name: string;
    slug: string;
    branch: string;
    create: string;
    update: string;
    delete: string;
    save: string;
    cancel: string;
    error: string;
    role: string;
    userId: string;
    status: string;
    actions: string;
    invite: string;
    member: string;
    organizationAdmin: string;
    tryAgain: string;
    platformError: string;
  };
};

export const messages: Record<Locale, Messages> = {
  ar: {
    appName: "منصة أتمتة المؤسسات",
    phaseLabel: "أساس التشغيل Phase 1A",
    auth: {
      login: "تسجيل الدخول",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      submit: "دخول",
      logout: "تسجيل الخروج",
      invalidCredentials: "تعذر التحقق من بيانات الدخول.",
      genericError: "حدث خطأ غير متوقع. حاول مرة أخرى.",
    },
    navigation: {
      home: "الرئيسية",
      organizations: "المؤسسة",
      branches: "الفروع",
      departments: "الأقسام",
      members: "الأعضاء",
      settings: "الإعدادات",
    },
    shell: {
      skipToContent: "الانتقال إلى المحتوى",
      switchLanguage: "تغيير اللغة",
      selectOrganization: "اختيار المؤسسة",
      noOrganizations: "لا توجد مؤسسة متاحة لهذا الحساب.",
      emptyState: "لا توجد بيانات بعد.",
    },
    common: {
      name: "الاسم",
      slug: "المعرّف المختصر",
      branch: "الفرع",
      create: "إنشاء",
      update: "تحديث",
      delete: "حذف",
      save: "حفظ",
      cancel: "إلغاء",
      error: "تعذر تنفيذ العملية.",
      role: "الدور",
      userId: "معرّف المستخدم",
      status: "الحالة",
      actions: "الإجراءات",
      invite: "دعوة",
      member: "عضو",
      organizationAdmin: "مدير المؤسسة",
      tryAgain: "حاول مرة أخرى",
      platformError: "تعذر تحميل مساحة المنصة بأمان.",
    },
  },
  fr: {
    appName: "Plateforme d’automatisation des entreprises",
    phaseLabel: "Fondation runtime Phase 1A",
    auth: {
      login: "Connexion",
      email: "Adresse e-mail",
      password: "Mot de passe",
      submit: "Se connecter",
      logout: "Se déconnecter",
      invalidCredentials: "Les identifiants sont invalides.",
      genericError: "Une erreur inattendue est survenue.",
    },
    navigation: {
      home: "Accueil",
      organizations: "Organisation",
      branches: "Succursales",
      departments: "Départements",
      members: "Membres",
      settings: "Paramètres",
    },
    shell: {
      skipToContent: "Aller au contenu",
      switchLanguage: "Changer de langue",
      selectOrganization: "Choisir une organisation",
      noOrganizations: "Aucune organisation n’est disponible.",
      emptyState: "Aucune donnée pour le moment.",
    },
    common: {
      name: "Nom",
      slug: "Identifiant court",
      branch: "Succursale",
      create: "Créer",
      update: "Mettre à jour",
      delete: "Supprimer",
      save: "Enregistrer",
      cancel: "Annuler",
      error: "L’opération a échoué.",
      role: "Rôle",
      userId: "Identifiant utilisateur",
      status: "Statut",
      actions: "Actions",
      invite: "Inviter",
      member: "Membre",
      organizationAdmin: "Administrateur de l’organisation",
      tryAgain: "Réessayer",
      platformError: "Impossible de charger cet espace de la plateforme.",
    },
  },
  en: {
    appName: "Enterprise Automation Platform",
    phaseLabel: "Phase 1A runtime foundation",
    auth: {
      login: "Sign in",
      email: "Email",
      password: "Password",
      submit: "Sign in",
      logout: "Sign out",
      invalidCredentials: "The sign-in details are invalid.",
      genericError: "Something unexpected happened.",
    },
    navigation: {
      home: "Home",
      organizations: "Organization",
      branches: "Branches",
      departments: "Departments",
      members: "Members",
      settings: "Settings",
    },
    shell: {
      skipToContent: "Skip to content",
      switchLanguage: "Change language",
      selectOrganization: "Select organization",
      noOrganizations: "No organization is available for this account.",
      emptyState: "No data yet.",
    },
    common: {
      name: "Name",
      slug: "Short identifier",
      branch: "Branch",
      create: "Create",
      update: "Update",
      delete: "Delete",
      save: "Save",
      cancel: "Cancel",
      error: "The operation failed.",
      role: "Role",
      userId: "User ID",
      status: "Status",
      actions: "Actions",
      invite: "Invite",
      member: "Member",
      organizationAdmin: "Organization Admin",
      tryAgain: "Try again",
      platformError: "Unable to load this platform area safely.",
    },
  },
};

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}
