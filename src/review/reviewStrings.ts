/**
 * Bilingual UI dictionary for the Language Review Workbench (`/translate`).
 *
 * Every Hebrew string is strictly pure Hebrew (zero Latin letters), verified at
 * module initialization and by `scripts/test.mjs`.
 */
import type { ReviewSection, ValidationIssueCode } from './validation';

export type ReviewUiLang = 'en' | 'he';

export const REVIEW_WORDS = {
  pageTitle: ['Language Review Workbench', 'סדנת סקירת תרגומים'],
  skipToMain: ['Skip to main content', 'דילוג לתוכן הראשי'],
  kicker: ['Third Beis HaMikdash', 'בית המקדש השלישי'],
  subtitle: [
    'Review translations across all six languages and suggest improvements.',
    'עיינו בתרגומים בשש השפות והציעו שיפורים ודיוקים.',
  ],
  backToApp: ['Back to 3D Temple', 'חזרה למקדש בתלת־ממד'],
  termsOfService: ['Terms of Service', 'תנאי שימוש'],
  privacyPolicy: ['Privacy Policy', 'מדיניות פרטיות'],
  uiLangLabel: ['Interface language', 'שפת הממשק'],
  targetLangLabel: ['Language being reviewed', 'השפה הנבדקת'],
  signedInAs: ['Signed in as', 'מחובר בתור'],
  signOut: ['Sign out', 'התנתקות'],
  signingOut: ['Signing out…', 'מתנתק…'],
  signOutAll: ['Sign out all devices', 'התנתקות מכל המכשירים'],
  changePassword: ['Change password', 'שינוי סיסמה'],
  currentPasswordLabel: ['Current password', 'סיסמה נוכחית'],
  newPasswordLabel: ['New password (at least 10 characters)', 'סיסמה חדשה (לפחות 10 תווים)'],
  confirmPasswordLabel: ['Confirm new password', 'אימות סיסמה חדשה'],
  updatePassword: ['Update password', 'עדכון סיסמה'],
  updatingPassword: ['Updating…', 'מעדכן…'],
  passwordUpdated: ['Password updated. Other devices have been signed out.', 'הסיסמה עודכנה. מכשירים אחרים נותקו.'],
  passwordMismatch: ['New passwords do not match.', 'הסיסמאות החדשות אינן תואמות.'],
  passwordUnchanged: ['New password must be different from your current password.', 'הסיסמה החדשה חייבת להיות שונה מהסיסמה הנוכחית.'],
  mustChangePasswordTitle: ['Change your password to continue', 'יש להחליף סיסמה כדי להמשיך'],
  mustChangePasswordBody: [
    'You signed in with a temporary password. Choose a new password below before reviewing or submitting translations.',
    'התחברתם באמצעות סיסמה זמנית. יש לבחור סיסמה חדשה לפני סקירת תרגומים או שליחת הצעות.',
  ],
  reviewerPasswordFirstSignInHint: [
    'Reviewers given a password here will be required to change it on their first sign-in.',
    'סוקרים שתינתן להם סיסמה כאן יחויבו להחליף אותה בכניסתם הראשונה.',
  ],
  createInviteBtn: ['Create invite link', 'יצירת קישור הזמנה'],
  inviteCreatedMsg: ['One-time invite link created for {0} (expires in 7 days).', 'קישור הזמנה חד־פעמי נוצר עבור {0} (בתוקף לשבעה ימים).'],
  inviteCopiedMsg: ['One-time invite link copied for {0}.', 'קישור ההזמנה החד־פעמי הועתק עבור {0}.'],
  inviteFailedMsg: ['Could not create an invite link for this email.', 'לא ניתן ליצור קישור הזמנה עבור כתובת דוא״ל זו.'],
  inviteLinkLabel: ['One-time invite link', 'קישור הזמנה חד־פעמי'],
  passwordTooWeak: ['Choose a stronger password that is not common or based on your email.', 'בחרו סיסמה חזקה יותר שאינה נפוצה ואינה מבוססת על כתובת הדוא״ל שלכם.'],
  passwordChangeFailed: ['Could not update password. Check your current password and try again.', 'לא ניתן לעדכן את הסיסמה. בדקו את הסיסמה הנוכחית ונסו שוב.'],
  cancel: ['Cancel', 'ביטול'],
  signInGoogle: ['Sign in with Google', 'התחברות עם גוגל'],
  signInAction: ['Sign in', 'התחברות'],
  signInRequired: ['Your session has ended. Please sign in again to continue.', 'פג תוקף החיבור. נא להתחבר מחדש כדי להמשיך.'],
  authPending: ['Checking reviewer access…', 'בודק הרשאת סוקר…'],
  authLocal: ['Local preview mode (drafts & export enabled)', 'מצב תצוגה מקומית (טיוטות וייצוא פעילים)'],
  authUnavailable: [
    'Review submission service is unavailable right now. You can keep editing drafts and export a patch.',
    'שירות השליחה אינו זמין כעת. ניתן להמשיך לערוך טיוטות ולייצא קובץ הצעות.',
  ],
  storageNotConfigured: [
    'Review database is not connected yet. Drafts can still be exported as a patch file.',
    'מסד הנתונים לסקירה טרם חובר. עדיין ניתן לייצא טיוטות כקובץ הצעות.',
  ],
  tabTranslate: ['Translate & Review', 'תרגום וסקירה'],
  tabDrafts: ['Drafts', 'טיוטות'],
  tabSubmitted: ['Submitted', 'הצעות שנשלחו'],
  tabReviewers: ['Reviewers', 'סוקרים'],
  roleApprover: ['Approver', 'מאשר'],
  roleReviewer: ['Reviewer · Suggestions require approval', 'סוקר · הצעות מחייבות אישור'],
  assignedLangsLabel: ['Assigned languages', 'שפות משויכות'],
  noLangsTitle: ['No languages assigned yet', 'טרם שויכו שפות לחשבון זה'],
  noLangsBody: [
    'Your account is signed in, but the site maintainer has not assigned you to a language yet. Please contact the maintainer to be added.',
    'החשבון מחובר, אך מנהל האתר טרם שייך אתכם לשפה מסוימת. נא לפנות אל מנהל האתר לצורך שיוך.',
  ],
  statusPendingApproval: ['Pending approval', 'ממתין לאישור'],
  statusApproved: ['Approved', 'אושר'],
  statusPartial: ['Partially approved', 'אושר חלקית'],
  statusRejected: ['Rejected', 'נדחה'],
  filterPending: ['Pending', 'ממתינות'],
  filterApproved: ['Approved', 'אושרו'],
  filterRejected: ['Rejected', 'נדחו'],
  filterAll: ['All', 'הכול'],
  approveSelected: ['Approve {0} selected', 'אישור {0} שנבחרו'],
  approveBatch: ['Approve all', 'אישור הכול'],
  rejectBatch: ['Reject', 'דחייה'],
  decisionCommentLabel: ['Approval note (optional)', 'הערת החלטה (לא חובה)'],
  decisionCommentPlaceholder: ['Add a brief note for the reviewer…', 'הוסיפו הערה קצרה לסוקר…'],
  deciding: ['Saving decision…', 'שומר החלטה…'],
  decisionApprovedOk: ['Approved batch #{0} ({1}).', 'אצווה מס׳ {0} אושרה ({1}).'],
  decisionApprovedPrOk: ['Approved batch #{0} ({1}) and triggered an automated pull request.', 'אצווה מס׳ {0} אושרה ({1}) ונפתחה בקשת עדכון אוטומטית.'],
  decisionApprovedManualOk: ['Approved batch #{0} ({1}). This language or section requires manual editing (no automated PR was created).', 'אצווה מס׳ {0} אושרה ({1}). שפה או תחום זה מחייבים עריכה ידנית ולא נפתחה בקשת עדכון אוטומטית.'],
  decisionApprovedTooLargeOk: ['Approved batch #{0} ({1}), but it was too large for automatic PR dispatch — export the approved JSON instead.', 'אצווה מס׳ {0} אושרה ({1}), אך גדולה מדי לפתיחת בקשת עדכון אוטומטית — יש לייצא את קובץ ההצעות שאושרו.'],
  decisionApprovedPrFailedOk: ['Approved batch #{0} ({1}), but automatic PR dispatch failed — export the approved JSON instead.', 'אצווה מס׳ {0} אושרה ({1}), אך פתיחת בקשת העדכון האוטומטית נכשלה — יש לייצא את קובץ ההצעות שאושרו.'],
  decisionAlreadyDecided: ['This batch has already been decided. Refreshing the list.', 'כבר התקבלה החלטה על אצווה זו. מרענן את הרשימה.'],
  decisionRejectedOk: ['Rejected batch #{0}.', 'אצווה מס׳ {0} נדחתה.'],
  decisionFailed: ['Could not save decision. Please try again.', 'שמירת ההחלטה נכשלה. נסו שוב.'],
  awaitingApproval: ['Awaiting approval from the site maintainer.', 'ממתין לאישור מנהל האתר.'],
  decidedByMeta: ['Decided by', 'הוחלט על ידי'],
  exportApprovedJson: ['Export approved JSON', 'ייצוא ההצעות שאושרו'],
  itemApproved: ['Approved', 'אושר'],
  itemRejected: ['Rejected', 'נדחה'],
  selectItemToApprove: ['Approve this change', 'אישור שינוי זה'],
  reviewersTitle: ['Reviewer Language Assignments', 'ניהול שיוך סוקרים לשפות'],
  reviewersSubtitle: [
    'Assign individual reviewers to the specific languages they can view and suggest edits for. Approvers automatically have access to all languages.',
    'שייכו סוקרים ייעודיים לשפות המסוימות שבהן הם רשאים לצפות ולהציע שינויים. מאשרים מקבלים גישה לכל השפות באופן אוטומטי.',
  ],
  reviewerEmailLabel: ['Reviewer email', 'כתובת דוא״ל של הסוקר'],
  reviewerEmailPlaceholder: ['reviewer@example.org', 'שם@דוגמה'],
  reviewerPasswordLabel: ['Initial or reset password (optional)', 'סיסמה ראשונית או איפוס סיסמה (לא חובה)'],
  reviewerPasswordPlaceholder: ['At least 10 characters — leave blank if self-registered', 'לפחות 10 תווים — השאירו ריק אם הסוקר נרשם בעצמו'],
  reviewerPasswordTooShort: ['Password must be at least 10 characters.', 'הסיסמה חייבת להכיל לפחות 10 תווים.'],
  reviewerPasswordTooLong: ['Password must be 128 characters or fewer.', 'הסיסמה יכולה להכיל עד 128 תווים לכל היותר.'],
  reviewerInvalidEmail: ['Enter a valid email address for the reviewer.', 'יש להזין כתובת דוא״ל תקינה עבור הסוקר.'],
  reviewerSelectLang: ['Select at least one language for this reviewer.', 'יש לבחור לפחות שפה אחת עבור סוקר זה.'],
  reviewerYiddishMigrationRequired: [
    'Database migration 0004 must be applied before assigning Yiddish (run: npx wrangler d1 migrations apply mikdash-db --remote).',
    'יש להחיל את עדכון מסד הנתונים 0004 לפני שיוך שפת האידיש.',
  ],
  reviewerLangsLabel: ['Allowed languages', 'שפות מורשות'],
  saveReviewer: ['Save reviewer', 'שמירת סוקר'],
  savingReviewer: ['Saving…', 'שומר…'],
  reviewerSaved: ['Saved language assignments for {0}.', 'שיוך השפות נשמר עבור {0}.'],
  reviewerRemoved: ['Removed managed language assignments for {0}.', 'שיוך השפות המנוהל הוסר עבור {0}.'],
  reviewerSaveFailed: ['Could not update reviewer assignments. Check the email and selected languages.', 'לא ניתן לעדכן את שיוך הסוקר. בדקו את כתובת הדוא״ל ואת השפות שנבחרו.'],
  removeReviewer: ['Remove', 'הסרה'],
  editReviewer: ['Edit', 'עריכה'],
  reviewersEmpty: ['No individual reviewers have been assigned yet.', 'טרם שויכו סוקרים לשפות מסוימות.'],
  adminsHeading: ['Approvers (all languages)', 'מאשרים (כל השפות)'],
  envManagedTag: ['Configured via environment', 'מוגדר בסביבה'],
  accessPolicyReminder: [
    'Reviewers sign in with their email and password (or Google when enabled) using the exact email address listed here.',
    'הסוקרים מתחברים באמצעות כתובת הדוא״ל והסיסמה שלהם (או באמצעות חשבון גוגל כשפעיל) התואמים במדויק לכתובת הרשומה כאן.',
  ],
  reviewersUnavailable: [
    'Managing reviewers requires the review database binding to be configured.',
    'ניהול סוקרים מחייב חיבור פעיל למסד הנתונים של הסקירה.',
  ],
  allSections: ['All sections', 'כל התחומים'],
  searchLabel: ['Search keys or text', 'חיפוש לפי מפתח או טקסט'],
  searchPlaceholder: ['Search key, English, Hebrew, or translation…', 'חיפוש מפתח, עברית, אנגלית או תרגום…'],
  statusFilterLabel: ['Filter by status', 'סינון לפי מצב'],
  statusAll: ['All entries', 'כל הערכים'],
  statusDrafts: ['My drafts', 'הטיוטות שלי'],
  statusPending: ['Pending suggestions', 'הצעות ממתינות'],
  statusMissing: ['Missing / untranslated', 'חסר או ללא תרגום'],
  statusErrors: ['Has errors', 'כולל שגיאות'],
  loadingCatalog: ['Loading translation catalog…', 'טוען את מאגר התרגומים…'],
  loadingSources: ['Loading Torah sources catalog…', 'טוען את מאגר מקורות התורה…'],
  sourcesHint: [
    'Select Torah Sources to load full bilingual source titles, summaries, and notes on demand.',
    'בחרו במקורות התורה כדי לטעון את כל הכותרות, התקצירים וההערות לפי דרישה.',
  ],
  noEntries: ['No entries match the current filters.', 'אין ערכים התואמים לסינון הנוכחי.'],
  englishRef: ['English reference', 'מקור באנגלית'],
  hebrewRef: ['Hebrew reference', 'מקור בעברית'],
  currentText: ['Current translation', 'תרגום נוכחי'],
  emptyCurrent: ['(No translation yet)', '(אין תרגום עדיין)'],
  suggestedText: ['Suggested translation', 'תרגום מוצע'],
  suggestedPlaceholder: ['Enter your improved translation…', 'הקלידו את התרגום המוצע…'],
  reviewerNote: ['Optional note or source', 'הערה או מראה מקום (לא חובה)'],
  reviewerNotePlaceholder: ['Why is this wording clearer or more accurate?', 'מדוע ניסוח זה מדויק או בהיר יותר?'],
  copyCurrent: ['Copy to editor', 'העתקה לעורך'],
  resetDraft: ['Reset', 'איפוס'],
  submitOne: ['Submit now', 'שליחה מיידית'],
  openIn3d: ['Open in 3D', 'פתיחה בתלת־ממד'],
  placeholdersLabel: ['Keep placeholders', 'שמרו על סימני המיקום'],
  badgeDraft: ['Draft', 'טיוטה'],
  badgeValid: ['Ready', 'מוכן'],
  badgeError: ['Needs fix', 'דורש תיקון'],
  badgeMissing: ['Missing', 'חסר'],
  badgePending: ['{0} pending', '{0} ממתינות'],
  pendingTitle: ['Pending suggestions ({0})', 'הצעות ממתינות ({0})'],
  copySuggestion: ['Use this suggestion', 'שימוש בהצעה זו'],
  prevPage: ['Previous', 'הקודם'],
  nextPage: ['Next', 'הבא'],
  pageSummary: ['{0}–{1} / {2}', '{0}–{1} / {2}'],
  draftsTitle: ['Unsent Drafts ({0})', 'טיוטות שטרם נשלחו ({0})'],
  draftsEmpty: [
    'No unsent drafts for this language yet. Edit any entry in Translate & Review to start a draft.',
    'אין עדיין טיוטות לשפה זו. ערכו כל ערך בלשונית תרגום וסקירה כדי ליצור טיוטה.',
  ],
  batchSummaryLabel: ['Batch summary (optional)', 'תיאור קבוצת ההצעות (לא חובה)'],
  batchSummaryPlaceholder: ['For example: Refine French sanctuary terms', 'לדוגמה: דיוק מונחי ההיכל והעזרה'],
  submitBatch: ['Submit {0} suggestions', 'שליחת {0} הצעות'],
  submitBatchOne: ['Submit 1 suggestion', 'שליחת הצעה אחת'],
  submitting: ['Submitting…', 'שולח…'],
  exportJson: ['Export JSON Patch', 'ייצוא קובץ הצעות'],
  copyMarkdown: ['Copy Markdown', 'העתקה כטקסט מעוצב'],
  clearDrafts: ['Clear drafts', 'ניקוי הטיוטות'],
  removeDraft: ['Remove', 'הסרה'],
  editDraft: ['Edit', 'עריכה'],
  currentArrowSuggested: ['Current → Suggested', 'נוכחי ← מוצע'],
  stickyDraftOne: ['1 draft ready', 'טיוטה אחת מוכנה'],
  stickyDrafts: ['{0} drafts ready', '{0} טיוטות מוכנות'],
  stickyErrors: ['{0} with errors', '{0} עם שגיאות'],
  reviewDrafts: ['Review drafts', 'עיון בטיוטות'],
  submittedTitle: ['Submitted Suggestion Batches', 'קבוצות הצעות שנשלחו'],
  submittedEmpty: ['No submitted suggestion batches match this filter.', 'אין קבוצות הצעות התואמות לסינון זה.'],
  stateOpen: ['Open', 'פתוחות'],
  stateClosed: ['Closed', 'סגורות'],
  stateAll: ['All', 'הכול'],
  refresh: ['Refresh', 'רענון'],
  exportOpenJson: ['Export open suggestions', 'ייצוא ההצעות הפתוחות'],
  batchItemsCount: ['{0} entries', '{0} ערכים'],
  statusOpenLabel: ['Open', 'פתוח'],
  statusClosedLabel: ['Closed', 'סגור'],
  submitSuccess: ['Submitted {0} suggestions for review (batch #{1}).', 'נשלחו {0} הצעות לסקירה (אצווה מס׳ {1}).'],
  submitFixErrors: ['Fix validation errors before submitting.', 'יש לתקן את שגיאות האימות לפני השליחה.'],
  submitFailed: ['Could not submit suggestions. Your drafts are safely saved.', 'השליחה נכשלה. הטיוטות שלכם נשמרו בבטחה.'],
  copied: ['Copied to clipboard.', 'הועתק ללוח.'],
  copyFailed: ['Could not copy automatically.', 'לא ניתן להעתיק אוטומטית.'],
  exported: ['Patch file downloaded.', 'קובץ ההצעות הורד.'],
  // Validation messages
  errEmpty: ['Suggested translation cannot be empty.', 'התרגום המוצע אינו יכול להיות ריק.'],
  errTooLong: ['Suggested translation must be 4,000 characters or fewer.', 'אורך התרגום המוצע מוגבל ל־4,000 תווים.'],
  errUnchanged: ['Suggested translation matches the current text.', 'התרגום המוצע זהה לטקסט הנוכחי.'],
  errPlaceholder: ['Keep the exact numeric placeholders ({0}). Got ({1}).', 'יש לשמור על סימני המיקום המדויקים ({0}). נמצאו ({1}).'],
  errHebrewLatin: ['Hebrew and Yiddish translations must not contain Latin letters.', 'תרגום לעברית או לאידיש חייב להיות ללא אותיות לטיניות.'],
  errReverence: ['Use the reverent Divine name form required for this language.', 'יש להשתמש בצורת הכבוד של שם ה׳ המקובלת בשפה זו.'],
  errForbidden: ['Contains a disallowed reference. Cite primary Torah sources only.', 'מכיל אזכור שאינו מאושר. יש לציין מקורות תורניים ראשוניים בלבד.'],
  // Section labels
  sec_messages: ['UI Messages', 'טקסטים בממשק'],
  sec_sourceCategories: ['Source Categories', 'קטגוריות מקורות'],
  sec_eras: ['Historical Eras', 'תקופות המקדש'],
  sec_shittahZones: ['Shittah Zones', 'אזורי שיטות'],
  sec_shittahPresets: ['Shittah Presets', 'תבניות שיטות'],
  sec_shittahControls: ['Shittah Controls', 'בחירות שיטות'],
  sec_stories: ['3D Stories', 'סיפורים בתלת־ממד'],
  sec_festivals: ['Festivals & Ceremonies', 'מועדים ומעמדות'],
  sec_guidedTours: ['Guided Tours', 'סיורים מודרכים'],
  sec_playthroughs: ['Interactive Playthroughs', 'מסלולי חוויה'],
  sec_korbanos: ['Order of Offerings', 'סדר הקרבנות'],
  sec_pois: ['Landmarks', 'נקודות עניין'],
  sec_chapters: ['Film Chapters', 'פרקי הסרט'],
  sec_sources: ['Torah Sources', 'מקורות התורה'],
  sec_inApp: ['In-App Highlighted Text', 'טקסט מסומן ביישום'],
  coverageSummary: ['{0} of {1} translated ({2}%)', '{0} מתוך {1} מתורגמים ({2}%)'],
  untranslatedCount: ['{0} untranslated', '{0} חסרי תרגום'],
  allTranslated: ['100% translated', 'הכול מתורגם'],
  showUntranslatedOnly: ['Untranslated only', 'חסרי תרגום בלבד'],
  langUntranslatedTooltip: ['{0} untranslated entries in {1}', '{0} ערכים חסרי תרגום בשפה {1}'],
  langCompleteTooltip: ['All loaded entries are translated in {0}', 'כל הערכים שנטענו מתורגמים בשפה {0}'],
  sectionMissingTooltip: ['{0} untranslated in this section', '{0} ערכים חסרי תרגום בתחום זה'],
  confirmClearDrafts: ['Clear all unsent drafts for this language?', 'לנקות את כל הטיוטות שטרם נשלחו עבור שפה זו?'],
  confirmRejectBatch: ['Reject batch #{0}?', 'לדחות את אצווה מס׳ {0}?'],
  confirmRemoveReviewer: ['Remove managed language assignments for {0}?', 'להסיר את שיוך השפות המנוהל עבור {0}?'],
  confirmActionBtn: ['Confirm', 'אישור'],
} as const satisfies Record<string, readonly [string, string]>;

export type ReviewWordKey = keyof typeof REVIEW_WORDS;

for (const [key, pair] of Object.entries(REVIEW_WORDS)) {
  if (/\p{Script=Latin}/u.test(pair[1])) {
    throw new Error(`Latin letters in Hebrew review UI string "${key}"`);
  }
}

export function reviewText(lang: ReviewUiLang, key: ReviewWordKey, ...values: readonly (string | number)[]): string {
  const base = REVIEW_WORDS[key][lang === 'he' ? 1 : 0];
  return values.reduce<string>((out, value, idx) => out.replace(`{${idx}}`, String(value)), base);
}

export function reviewSectionLabel(lang: ReviewUiLang, section: ReviewSection): string {
  return reviewText(lang, `sec_${section}` as ReviewWordKey);
}

export function reviewValidationMessage(
  lang: ReviewUiLang,
  code: ValidationIssueCode,
  expected?: readonly string[],
  actual?: readonly string[],
): string {
  switch (code) {
    case 'empty': return reviewText(lang, 'errEmpty');
    case 'too_long': return reviewText(lang, 'errTooLong');
    case 'unchanged': return reviewText(lang, 'errUnchanged');
    case 'placeholder_mismatch':
      return reviewText(
        lang,
        'errPlaceholder',
        expected?.length ? expected.join(', ') : (lang === 'he' ? 'ללא' : 'none'),
        actual?.length ? actual.join(', ') : (lang === 'he' ? 'ללא' : 'none'),
      );
    case 'hebrew_contains_latin': return reviewText(lang, 'errHebrewLatin');
    case 'non_reverent_divine_name': return reviewText(lang, 'errReverence');
    case 'forbidden_reference': return reviewText(lang, 'errForbidden');
  }
}
