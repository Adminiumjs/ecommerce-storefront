/**
 * The words of a customer surface's gate (plan 84, after Maker's plan 83
 * F4): what the shop says when Adminium keeps it from the visitor. Closed
 * (the owner switched this shop off), sign in (a shop for customers who sign
 * in, or for those the shop invited), and not invited (signed in with an
 * address the shop has not asked in). The legal pages and "Cancel a
 * contract" stay open on every one of them, and the gate says so. Signing in
 * itself is the shop's own e-mailed code, in its own words (`after.*`).
 *
 * Their own area, so the shop's other words stay as they were.
 */
const en = {
  "gate.closed.title": "This shop is closed",
  "gate.closed.body": "It isn't open to visitors just now. Please come back another time.",
  "gate.legal": "The legal pages are at the foot of every page, and they open without signing in.",
  "gate.legalCancel": "The legal pages and “Cancel a contract” are at the foot of every page, and they open without signing in.",
  "gate.signIn.title": "Sign in to open this shop",
  "gate.signIn.group": "This shop is open to customers it has invited. Sign in with the e-mail address your invitation went to.",
  "gate.signIn.signedIn": "This shop is open to customers who sign in.",
  "gate.member.title": "This shop is for invited customers",
  "gate.member.body": "You're signed in, but this address isn't on the shop's list. Ask the shop to invite you.",
  "gate.member.write": "Write to the shop",
  "gate.member.other": "Sign in with another address",
};

const de: Record<keyof typeof en, string> = {
  "gate.closed.title": "Dieser Shop ist geschlossen",
  "gate.closed.body": "Er ist gerade nicht für Besucher geöffnet. Schauen Sie bitte ein andermal wieder vorbei.",
  "gate.legal": "Die rechtlichen Seiten stehen unten auf jeder Seite und öffnen sich ohne Anmeldung.",
  "gate.legalCancel": "Die rechtlichen Seiten und „Vertrag widerrufen“ stehen unten auf jeder Seite und öffnen sich ohne Anmeldung.",
  "gate.signIn.title": "Melden Sie sich an, um diesen Shop zu öffnen",
  "gate.signIn.group": "Dieser Shop steht Kundinnen und Kunden offen, die er eingeladen hat. Melden Sie sich mit der E-Mail-Adresse an, an die Ihre Einladung ging.",
  "gate.signIn.signedIn": "Dieser Shop steht angemeldeten Kundinnen und Kunden offen.",
  "gate.member.title": "Dieser Shop ist für eingeladene Kundschaft",
  "gate.member.body": "Sie sind angemeldet, aber diese Adresse steht nicht auf der Liste des Shops. Bitten Sie den Shop um eine Einladung.",
  "gate.member.write": "Dem Shop schreiben",
  "gate.member.other": "Mit einer anderen Adresse anmelden",
};

const fr: Record<keyof typeof en, string> = {
  "gate.closed.title": "Cette boutique est fermée",
  "gate.closed.body": "Elle n'accueille pas de visiteurs pour le moment. Revenez une autre fois.",
  "gate.legal": "Les pages juridiques se trouvent en bas de chaque page et s'ouvrent sans connexion.",
  "gate.legalCancel": "Les pages juridiques et « Se rétracter du contrat » se trouvent en bas de chaque page et s'ouvrent sans connexion.",
  "gate.signIn.title": "Connectez-vous pour ouvrir cette boutique",
  "gate.signIn.group": "Cette boutique est réservée aux clients qu'elle a invités. Connectez-vous avec l'adresse e-mail à laquelle votre invitation a été envoyée.",
  "gate.signIn.signedIn": "Cette boutique est ouverte aux clients connectés.",
  "gate.member.title": "Cette boutique est réservée aux clients invités",
  "gate.member.body": "Vous êtes connecté, mais cette adresse ne figure pas sur la liste de la boutique. Demandez une invitation à la boutique.",
  "gate.member.write": "Écrire à la boutique",
  "gate.member.other": "Se connecter avec une autre adresse",
};

const da: Record<keyof typeof en, string> = {
  "gate.closed.title": "Denne butik er lukket",
  "gate.closed.body": "Den har ikke åbent for besøgende lige nu. Kom igen en anden gang.",
  "gate.legal": "De juridiske sider står nederst på hver side, og de åbner uden at logge ind.",
  "gate.legalCancel": "De juridiske sider og »Fortryd aftalen« står nederst på hver side, og de åbner uden at logge ind.",
  "gate.signIn.title": "Log ind for at åbne denne butik",
  "gate.signIn.group": "Denne butik er åben for kunder, den har inviteret. Log ind med den e-mailadresse, din invitation blev sendt til.",
  "gate.signIn.signedIn": "Denne butik er åben for kunder, der logger ind.",
  "gate.member.title": "Denne butik er for inviterede kunder",
  "gate.member.body": "Du er logget ind, men denne adresse står ikke på butikkens liste. Bed butikken om en invitation.",
  "gate.member.write": "Skriv til butikken",
  "gate.member.other": "Log ind med en anden adresse",
};

const cs: Record<keyof typeof en, string> = {
  "gate.closed.title": "Tento obchod je zavřený",
  "gate.closed.body": "Momentálně není otevřený návštěvníkům. Přijďte prosím jindy.",
  "gate.legal": "Právní stránky najdete v patičce každé stránky a otevřou se bez přihlášení.",
  "gate.legalCancel": "Právní stránky a „Odstoupit od smlouvy“ najdete v patičce každé stránky a otevřou se bez přihlášení.",
  "gate.signIn.title": "Přihlaste se a otevřete tento obchod",
  "gate.signIn.group": "Tento obchod je otevřený zákazníkům, které pozval. Přihlaste se e-mailovou adresou, na kterou přišla vaše pozvánka.",
  "gate.signIn.signedIn": "Tento obchod je otevřený přihlášeným zákazníkům.",
  "gate.member.title": "Tento obchod je otevřený jen pozvaným zákazníkům",
  "gate.member.body": "Jste přihlášeni, ale tato adresa není na seznamu obchodu. Požádejte obchod o pozvánku.",
  "gate.member.write": "Napsat obchodu",
  "gate.member.other": "Přihlásit se jinou adresou",
};

const ar: Record<keyof typeof en, string> = {
  "gate.closed.title": "هذا المتجر مغلق",
  "gate.closed.body": "المتجر غير مفتوح للزوار الآن. عُد في وقت آخر من فضلك.",
  "gate.legal": "الصفحات القانونية في أسفل كل صفحة، وتُفتح دون تسجيل الدخول.",
  "gate.legalCancel": "الصفحات القانونية و«إلغاء العقد» في أسفل كل صفحة، وتُفتح دون تسجيل الدخول.",
  "gate.signIn.title": "سجّل الدخول لفتح هذا المتجر",
  "gate.signIn.group": "هذا المتجر مفتوح للعملاء الذين دعاهم. سجّل الدخول بعنوان البريد الإلكتروني الذي وصلت إليه دعوتك.",
  "gate.signIn.signedIn": "هذا المتجر مفتوح للعملاء الذين يسجّلون الدخول.",
  "gate.member.title": "هذا المتجر للعملاء المدعوّين",
  "gate.member.body": "لقد سجّلت الدخول، لكن هذا العنوان ليس في قائمة المتجر. اطلب من المتجر أن يدعوك.",
  "gate.member.write": "راسل المتجر",
  "gate.member.other": "سجّل الدخول بعنوان آخر",
};

const zhCN: Record<keyof typeof en, string> = {
  "gate.closed.title": "本店已关闭",
  "gate.closed.body": "本店目前不对访客开放，请改日再来。",
  "gate.legal": "法律页面位于每个页面底部，无需登录即可打开。",
  "gate.legalCancel": "法律页面和“撤销合同”位于每个页面底部，无需登录即可打开。",
  "gate.signIn.title": "登录以打开本店",
  "gate.signIn.group": "本店仅对受本店邀请的顾客开放。请使用收到邀请的电子邮件地址登录。",
  "gate.signIn.signedIn": "本店对登录的顾客开放。",
  "gate.member.title": "本店仅对受邀顾客开放",
  "gate.member.body": "您已登录，但此地址不在本店的名单上。请向本店申请邀请。",
  "gate.member.write": "写信给本店",
  "gate.member.other": "使用其他地址登录",
};

const zhTW: Record<keyof typeof en, string> = {
  "gate.closed.title": "本店已關閉",
  "gate.closed.body": "本店目前不對訪客開放，請改日再來。",
  "gate.legal": "法律頁面位於每個頁面底部，無須登入即可開啟。",
  "gate.legalCancel": "法律頁面和「撤銷合約」位於每個頁面底部，無須登入即可開啟。",
  "gate.signIn.title": "登入以開啟本店",
  "gate.signIn.group": "本店僅對受本店邀請的顧客開放。請使用收到邀請的電子郵件地址登入。",
  "gate.signIn.signedIn": "本店對登入的顧客開放。",
  "gate.member.title": "本店僅對受邀顧客開放",
  "gate.member.body": "您已登入，但此地址不在本店的名單上。請向本店索取邀請。",
  "gate.member.write": "寫信給本店",
  "gate.member.other": "使用其他地址登入",
};

export const gate = {
  "en-US": en,
  "de-DE": de,
  "fr-FR": fr,
  "da-DK": da,
  "cs-CZ": cs,
  "ar-EG": ar,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};
