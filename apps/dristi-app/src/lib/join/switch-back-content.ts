import type { Copy } from "@/lib/onboarding/content";

/** English lives in messages/en.json under the key; Malayalam stays inline. */
const t = (en: string, ml: string): Copy => ({ en, ml });

/**
 * Copy for switching back from the litigant pop-up to the advocate profile, after an
 * advocate account chose Litigant or PoA holder (field feedback row 164, owner
 * 2026-11-27). Profile names share the advocate pop-up's keys so both sides say the
 * same thing. Malayalam drafted, needs review.
 */
export const switchBackCopy = {
  /* The litigant pop-up's Back after the switch says where it goes. */
  back: t("join_backToAdvocateProfile", "അഭിഭാഷക പ്രൊഫൈലിലേക്ക് തിരികെ"),
  title: t("join_switchingBackToYourAdvocateProfile", "നിങ്ങളുടെ അഭിഭാഷക പ്രൊഫൈലിലേക്ക് തിരികെ മാറുന്നു"),
  bodyBack: t(
    "join_youllPickUpAtHowAreYouJoining",
    "“ഈ കേസിൽ നിങ്ങൾ എങ്ങനെയാണ് ചേരുന്നത്?” എന്നതിൽ നിന്ന് തുടരാം.",
  ),
  bodyLeave: t("join_youllReturnToThePageYouStarted", "നിങ്ങൾ തുടങ്ങിയ പേജിലേക്ക് തിരികെ പോകും."),
  status: t("advocate_switchingProfile", "പ്രൊഫൈൽ മാറ്റുന്നു…"),
  advocateProfile: t("advocate_advocateProfile", "അഭിഭാഷക പ്രൊഫൈൽ"),
  litigantProfile: t("advocate_litigantProfile", "കക്ഷി പ്രൊഫൈൽ"),
  poaNote: t("advocate_joiningAsPoaHolderBracketed", "(പവർ ഓഫ് അറ്റോർണി ഉടമയായി ചേരുന്നു)"),
  pictureLabel: t("advocate_fromProfileToProfile", "നിങ്ങളുടെ {from} നിന്ന് {to} ലേക്ക് മാറുന്നു"),

  /* Closing midway on the litigant side: not joined yet, and leaving switches back. */
  leaveTitle: t("join_leaveWithoutJoiningThisCase", "ഈ കേസിൽ ചേരാതെ പോകണോ?"),
  leaveBody: t(
    "join_youHaventJoinedYetWellSwitchYou",
    "നിങ്ങൾ ഇതുവരെ ചേർന്നിട്ടില്ല. നിങ്ങളെ അഭിഭാഷക പ്രൊഫൈലിലേക്ക് തിരികെ മാറ്റും.",
  ),
  leaveStay: t("join_continueJoining", "ചേരുന്നത് തുടരുക"),
  leaveGo: t("join_leave", "പോകുക"),
} as const;
