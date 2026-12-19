import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { calculateOnboardingTimeline, getTodayIso } from './src/lib/dates.ts';
import type { OnboardingBrief } from './src/types/onboarding.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const checklistTaskSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Krótki unikalny identyfikator zadania, np. hr-1 lub it-1.' },
    title: { type: Type.STRING, description: 'Zwięzły, konkretny tytuł czynności po polsku.' },
    description: {
      type: Type.STRING,
      description: 'Konkretna instrukcja wykonania dopasowana do formy zatrudnienia, trybu pracy i stanowiska.',
    },
    owner: {
      type: Type.STRING,
      description: 'Osoba lub dział odpowiedzialny, np. HR, Kadry, IT, Administracja, BHP, Przełożony, Flota.',
    },
    dueDate: {
      type: Type.STRING,
      description: 'Dokładna wyliczona data z kalendarza (DD.MM.RRRR lub zakres dat / określenie z procedury).',
    },
    deadlineRule: {
      type: Type.STRING,
      description: 'Reguła terminowa z checklisty (np. 1 dzień po akceptacji listu intencyjnego, na miesiąc przed startem, dzień pierwszy).',
    },
    legalRef: {
      type: Type.STRING,
      description:
        'Opcjonalna podstawa prawna lub formularz (np. art. 229 KP, ZUS ZUA, art. 29 § 3 KP, art. 29 RODO dla upoważnienia przy UoP/zleceniu, art. 28 RODO wyłącznie dla umowy powierzenia DPA przy B2B).',
    },
    subItems: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Opcjonalna podlista elementów jako czyste nazwy BEZ numerów na początku (bez "1.", "2." itd.) ani myślników — interfejs numeruje listę automatycznie.',
    },
  },
  required: ['id', 'title', 'description', 'owner', 'dueDate'],
};

const checklistStageSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    title: { type: Type.STRING },
    deadlineLabel: { type: Type.STRING, description: 'Np. 18.12.2026 – 14.01.2027 albo 17.01.2027.' },
    tasks: {
      type: Type.ARRAY,
      items: checklistTaskSchema,
    },
  },
  required: ['id', 'title', 'deadlineLabel', 'tasks'],
};

const messageTemplateSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    sendDateLabel: { type: Type.STRING },
    recipientLabel: { type: Type.STRING },
    subject: { type: Type.STRING },
    body: { type: Type.STRING },
  },
  required: ['title', 'sendDateLabel', 'recipientLabel', 'subject', 'body'],
};

const onboardingResponseSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        'Krótkie 2-zdaniowe podsumowanie pakietu onboardingowego opartego na 3 etapach (Przed zatrudnieniem, Pierwszy dzień pracy, Pozostałe).',
    },
    hrStages: {
      type: Type.ARRAY,
      description:
        'Dokładnie 3 etapy: "Przed zatrudnieniem", "Pierwszy dzień pracy", "Pozostałe (okres próbny i po wdrożeniu)".',
      items: checklistStageSchema,
    },
    itStages: {
      type: Type.ARRAY,
      description:
        'Dokładnie 3 etapy: "Przed zatrudnieniem", "Pierwszy dzień pracy", "Pozostałe (w ramach procedur)".',
      items: checklistStageSchema,
    },
    weekOnePlan: {
      type: Type.ARRAY,
      description: 'Dokładnie 5 dni roboczych 1. tygodnia wdrożenia dopasowanych merytorycznie do stanowiska.',
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER },
          dateLabel: { type: Type.STRING },
          focus: { type: Type.STRING },
          activities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timeSlot: { type: Type.STRING, description: 'Np. 09:00 – 10:30' },
                title: { type: Type.STRING },
                lead: { type: Type.STRING },
              },
              required: ['timeSlot', 'title', 'lead'],
            },
          },
        },
        required: ['dayNumber', 'dateLabel', 'focus', 'activities'],
      },
    },
    goals306090: {
      type: Type.ARRAY,
      description: 'Dokładnie 3 etapy celów: "30 dni", "60 dni", "90 dni" z mierzalnymi kamieniami milowymi.',
      items: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, description: '30 dni, 60 dni albo 90 dni' },
          targetDate: { type: Type.STRING },
          headline: { type: Type.STRING },
          milestones: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          successMetric: { type: Type.STRING },
        },
        required: ['period', 'targetDate', 'headline', 'milestones', 'successMetric'],
      },
    },
    messages: {
      type: Type.OBJECT,
      properties: {
        welcomeEmail: messageTemplateSchema,
        teamAnnouncement: messageTemplateSchema,
        managerBrief: messageTemplateSchema,
      },
      required: ['welcomeEmail', 'teamAnnouncement', 'managerBrief'],
    },
  },
  required: ['summary', 'hrStages', 'itStages', 'weekOnePlan', 'goals306090', 'messages'],
};

function buildPrompt(brief: OnboardingBrief): string {
  const t = calculateOnboardingTimeline(brief.startDate, brief.offerAcceptedDate);

  const activeConditions: string[] = [];
  if (brief.conditions.monitorOver4h) activeConditions.push('Praca przy monitorze ekranowym >4h dziennie');
  if (brief.conditions.companyCar) activeConditions.push('Samochód służbowy (tymczasowy i docelowy + karty paliwowe + polityka samochodowa)');
  if (brief.conditions.gdprAccess) activeConditions.push('Dostęp do danych osobowych (RODO)');
  if (brief.conditions.companyCreditCard) activeConditions.push('Służbowa karta kredytowa');

  const toolsSubItems: string[] = [
    'Telefon komórkowy z kartą SIM',
    'Ładowarka do telefonu komórkowego',
    ...(brief.conditions.companyCar
      ? ['Samochodowa ładowarka do telefonu komórkowego', 'Karta paliwowa']
      : []),
    ...(brief.workMode !== '100% Zdalny' || brief.conditions.companyCar ? ['Karta parkingowa'] : []),
    'Karty taksówkowe (jeśli przysługują na stanowisku)',
    ...(brief.workMode !== '100% Zdalny' ? ['Karta wejściowa', 'Klucz do pokoju'] : []),
    'Laptop z zasilaczem',
    'Wizytówki',
  ];

  return `Przygotuj kompletny, precyzyjny pakiet onboardingowy po polsku oparty ściśle na firmowej "New Hire Check List" (3 etapy: Przed zatrudnieniem, Pierwszy dzień pracy, Pozostałe) dla nowej osoby w organizacji.

DANE BRIEFU (bez danych wrażliwych RODO):
- Imię nowej osoby: ${brief.firstName}
- Stanowisko: ${brief.role}
- Dział: ${brief.department}
- Przełożony (Hiring Manager): ${brief.managerName}
- Forma zatrudnienia: ${brief.contractType}
- Tryb pracy: ${brief.workMode}
- Data akceptacji listu intencyjnego / oferty: ${t.offerAcceptedFormatted}
- Data rozpoczęcia pracy (dzień pierwszy): ${t.startDateFormatted} (${t.startDateFull})
- Dodatkowe warunki i narzędzia: ${activeConditions.length > 0 ? activeConditions.join('; ') : 'Brak dodatkowych warunków szczególnych'}

WYLICZONE DATY GRANICZNE Z CHECKLISTY (UŻYWAJ DOKŁADNIE TYCH DAT, NIE PRZELICZAJ ICH NA NOWO):
- Akceptacja listu intencyjnego / oferty: ${t.offerAcceptedFormatted}
- 1 dzień po akceptacji listu intencyjnego: ${t.offerPlus1Day}
- Maks 3–5 dni po akceptacji oferty: ${t.offerPlus3To5Days}
- Na miesiąc przed rozpoczęciem pracy: ${t.minus1Month}
- Termin dopisania osoby do pakietu prywatnej opieki medycznej (maks. 20. dzień miesiąca poprzedzającego start, aby pakiet działał od 1. dnia miesiąca zatrudnienia): ${t.medicalCare20thPrevMonth}
- Na 2 tygodnie przed rozpoczęciem pracy: ${t.minus2Weeks}
- Maks na 5 dni przed rozpoczęciem pracy: ${t.minus5Days}
- Maks na 3 dni przed rozpoczęciem pracy: ${t.minus3Days}
- Maks/min na 3 dni robocze przed rozpoczęciem pracy: ${t.minus3WorkDays}
- Dzień pierwszy (start pracy): ${t.startDateFormatted}
- Ustawowy termin ZUS / art. 29 § 3 KP (do 7 dni): ${t.plus7CalendarDays}
- Pierwszy miesiąc (szkolenie Induction / cel 30 dni): ${t.plus30CalendarDays}
- Cel 60 dni: ${t.plus60CalendarDays}
- Na 3 tygodnie przed zakończeniem 3-miesięcznego okresu próbnego (docelowa umowa): ${t.targetContractBeforeProbationEnd}
- Koniec okresu próbnego (90 dni): ${t.plus90CalendarDays}
- 3–4 miesiące po zakończeniu okresu próbnego (docelowy samochód / karta paliwowa): ${t.postProbation3To4Months}
- Dni robocze 1. tygodnia:
  Dzień 1: ${t.weekOneDates[0]}
  Dzień 2: ${t.weekOneDates[1]}
  Dzień 3: ${t.weekOneDates[2]}
  Dzień 4: ${t.weekOneDates[3]}
  Dzień 5: ${t.weekOneDates[4]}

OBOWIĄZKOWA LISTA CZYNNOŚCI DO UWZGLĘDNIENIA (NA PODSTAWIE MATERIAŁU CHECKLISTY HR):

A) ZAKŁADKA 1 — hrStages (dokładnie 3 etapy: "Przed zatrudnieniem", "Pierwszy dzień pracy", "Pozostałe (okres próbny i po wdrożeniu)"):
Etap 1 "Przed zatrudnieniem":
1. Podpisanie z kandydatem listu intencyjnego (dueDate: ${t.offerAcceptedFormatted})
2. Przekazanie kandydatowi formularzy do wypełnienia (dueDate: ${t.offerPlus1Day}, deadlineRule: "1 dzień po akceptacji listu intencyjnego")
3. Wydanie skierowania na badania lekarskie (dueDate: ${t.offerPlus1Day}, deadlineRule: "1 dzień po akceptacji listu intencyjnego" — dla UoP obowiązkowe z czynnikiem monitora >4h / kat. B jeśli zaznaczono; dla B2B zamień na "Weryfikacja wpisu CEIDG/KRS i Białej Listy VAT", bez badań z KP; dla zlecenia zaznacz brak ustawowego wymogu z KP chyba że jest auto służbowe)
4. Wysłanie e-maila w ramach pre-onboarding (dueDate: ${t.offerPlus1Day}, deadlineRule: "1 dzień po akceptacji listu intencyjnego")
5. Wysłanie welcome pack (dueDate: ${t.offerPlus1Day}, deadlineRule: "1 dzień po akceptacji listu intencyjnego")
6. Stworzenie umowy (dopasowanej do "${brief.contractType}") (dueDate: ${t.offerPlus3To5Days}, deadlineRule: "maks 3–5 dni po akceptacji oferty")
7. Wysłanie kandydatowi umowy do wglądu (dueDate: ${t.offerPlus3To5Days}, deadlineRule: "maks 3–5 dni po akceptacji oferty")
8. Rejestracja (dopisanie) w prywatnej opiece medycznej (dueDate: ${t.medicalCare20thPrevMonth}, deadlineRule: "dopisanie do pakietu maks. do 20. dnia mies. poprzedzającego start" — w opisie jasno wyjaśnij, że chodzi o termin zgłoszenia nowej osoby u dostawcy opieki medycznej, aby ochrona była aktywna od 1. dnia miesiąca rozpoczęcia pracy; dla B2B zaznacz jako opcjonalny benefit, jeśli przewidziano w kontrakcie)
9. Umówienie szkolenia BHP (dueDate: ${t.minus5Days}, deadlineRule: "maks na 5 dni przed rozpoczęciem pracy" — dla B2B jako wprowadzenie w zasady BHP i bezpieczeństwa na terenie firmy/zdalnie)
10. Ustalenie planu Induction i przygotowanie Manuala (dueDate: ${t.minus5Days}, deadlineRule: "maks na 5 dni przed rozpoczęciem pracy")
11. Przygotowanie komunikatu o nowym pracowniku i skonsultowanie go z pracownikiem (dueDate: ${t.minus3Days}, deadlineRule: "przygotowanie maks -5 dni, konsultacja maks -3 dni")
12. Poinformowanie załogi o nowym pracowniku (dueDate: ${t.minus3WorkDays}, deadlineRule: "maks na 3 dni robocze przed rozpoczęciem pracy")

Etap 2 "Pierwszy dzień pracy":
1. Podpisanie umowy ("${brief.contractType}") (+ jeśli zaznaczono dostęp RODO: dla "Umowa o pracę" oraz "Umowa zlecenie" dodaj upoważnienie do przetwarzania danych osobowych z podstawą prawną wyłącznie art. 29 RODO — NIE używaj art. 28 RODO dla umowy o pracę; wyłącznie dla "Kontrakt B2B" dodaj umowę powierzenia przetwarzania danych DPA na podstawie art. 28 RODO) (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy")
2. Rejestracja pracownika w systemie kadrowym i ZUS (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy (ZUS maks do 7 dni: ${t.plus7CalendarDays})" — dla UoP: ZUS ZUA; dla Zlecenia: ZUS ZUA/ZZA + oświadczenie ZUS; dla B2B: rejestracja w bazie współpracowników i systemie rozliczeń faktur, bez ZUS)
3. Zebranie dokumentów do teczki osobowej, założenie teczki osobowej (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy") — KONIECZNIE wypełnij pole subItems (czyste nazwy bez numerów na początku):
   - dla UoP: ["Kwestionariusz osobowy", "Kopia dyplomu", "Kopia świadectw pracy", "Zaświadczenie lekarskie", "Umowa o pracę", "Oświadczenie art. 29 § 3 KP", "Oświadczenie rodzica (jeśli dotyczy)", "PIT-2 i dyspozycja rachunku bankowego"] (+ "Upoważnienie do przetwarzania danych osobowych (art. 29 RODO)" jeśli zaznaczono dostęp RODO)
   - dla Zlecenia: ["Kwestionariusz zleceniobiorcy", "Oświadczenie do celów ZUS (zbieg tytułów / status studenta)", "Umowa zlecenie", "Dyspozycja numeru rachunku bankowego", "Zasady ewidencji godzin"] (+ "Upoważnienie do przetwarzania danych osobowych (art. 29 RODO)" jeśli zaznaczono dostęp RODO)
   - dla B2B: ["Wypis CEIDG/KRS", "Podpisana umowa B2B z klauzulą IP i NDA", "Umowa powierzenia danych DPA (art. 28 RODO, jeśli RODO)", "Potwierdzenie numeru rachunku z Białej Listy VAT"]
4. Poinformowanie firmy payrollowej o nowym pracowniku (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy" — dla B2B: poinformowanie działu księgowości/AP o nowym dostawcy i obiegu faktur)
5. Szkolenie BHP (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy")
6. Szkolenie Induction (dueDate: ${t.plus30CalendarDays}, deadlineRule: "Pierwszy miesiąc")

Etap 3 "Pozostałe (okres próbny i po wdrożeniu)":
1. Podpisanie docelowej umowy o pracę (lub aneksu/przedłużenia współpracy dla zlecenia/B2B) (dueDate: ${t.targetContractBeforeProbationEnd}, deadlineRule: "na 3 tygodnie przed zakończeniem umowy na okres próbny / na czas określony")
2. JEŚLI zaznaczono "Służbowa karta kredytowa": Zamówienie służbowej karty kredytowej (dueDate: ${t.plus30CalendarDays}, deadlineRule: "w ramach procedur po starcie")
3. JEŚLI zaznaczono "Samochód służbowy": Podpisanie polityki samochodowej (dueDate: "${t.postProbation3To4Months}", deadlineRule: "w czasie odbioru samochodu docelowego")

B) ZAKŁADKA 2 — itStages (dokładnie 3 etapy: "Przed zatrudnieniem", "Pierwszy dzień pracy", "Pozostałe (w ramach procedur)"):
Etap 1 "Przed zatrudnieniem":
1. Zamówienie komputera (dueDate: ${t.minus1Month}, deadlineRule: "na miesiąc przed rozpoczęciem pracy")
2. Zamówienie numeru telefonu i aparatu komórkowego (dueDate: ${t.minus1Month}, deadlineRule: "na miesiąc przed rozpoczęciem pracy")
3. JEŚLI zaznaczono "Samochód służbowy": Zamówienie samochodu tymczasowego (dueDate: ${t.minus1Month}, deadlineRule: "na miesiąc przed rozpoczęciem pracy")
4. JEŚLI zaznaczono "Samochód służbowy": Zamówienie karty paliwowej (dueDate: ${t.minus2Weeks}, deadlineRule: "na 2 tygodnie przed rozpoczęciem pracy")
5. Zamówienie konta mailowego i dostępu do sieci (dueDate: ${t.minus5Days}, deadlineRule: "maks na 5 dni przed rozpoczęciem pracy")
6. Przydzielenie numeru wewnętrznego (dueDate: ${t.minus5Days}, deadlineRule: "maks na 5 dni przed rozpoczęciem pracy")
7. Zamówienie wizytówek i karty wejściowej (dueDate: ${t.minus5Days}, deadlineRule: "maks na 5 dni przed rozpoczęciem pracy" — przy trybie "100% Zdalny" zaznacz wirtualną wizytówkę / kartę dostępu tylko na wizyty w biurze)
8. Przygotowanie miejsca pracy dla nowego pracownika (dueDate: ${t.minus3WorkDays}, deadlineRule: "maks na 3 dni robocze przed rozpoczęciem pracy") — KONIECZNIE wypełnij subItems (czyste nazwy bez numerów na początku):
   - dla trybu Stacjonarny/Hybrydowy: ["Biurko", "Kontener zamykany na klucz", "Krzesło", "Telefon", "Miejsce parkingowe"]
   - dla trybu 100% Zdalny: ["Zestaw wysyłkowy do pracy zdalnej (kurier z wyprzedzeniem)", "Instrukcja bezpiecznej konfiguracji domowego stanowiska i VPN", "Ergonomia stanowiska zdalnego / monitor >4h (jeśli dotyczy)", "Rezerwacja biurka hot-desk na okazjonalne wizyty w biurze"]
9. Przygotowanie narzędzi pracy (dueDate: ${t.minus3WorkDays}, deadlineRule: "min na 3 dni robocze przed rozpoczęciem pracy") — KONIECZNIE wypełnij subItems dokładnie tą listą czystych nazw BEZ numerów ("1.", "2." itd.):
   ${JSON.stringify(toolsSubItems)}
   WAŻNE: Nie dodawaj prefiksów liczbowych ("1.", "2.") ani punktorów do żadnego elementu tablicy subItems — interfejs sam numeruje listę. Samochodową ładowarkę do telefonu oraz kartę paliwową umieszczaj w subItems WYŁĄCZNIE wtedy, gdy zaznaczono "Samochód służbowy"${brief.workMode === '100% Zdalny' ? '. W opisie zadania uwzględnij wysyłkę narzędzi kurierem z potwierdzeniem odbioru' : ''}.

Etap 2 "Pierwszy dzień pracy":
1. Odbiór narzędzi pracy (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy")
2. JEŚLI zaznaczono "Samochód służbowy": Odbiór samochodu tymczasowego (dueDate: ${t.startDateFormatted}, deadlineRule: "dzień pierwszy")

Etap 3 "Pozostałe (w ramach procedur)":
1. Przydzielenie dostępów (w ramach procedur — wymień konkretne systemy dla stanowiska "${brief.role}" w dziale "${brief.department}") (dueDate: ${t.plus7CalendarDays}, deadlineRule: "w ramach procedur")
2. JEŚLI zaznaczono "Samochód służbowy": Zamówienie docelowego samochodu (dueDate: ${t.targetContractBeforeProbationEnd}, deadlineRule: "po podpisaniu docelowej umowy o pracę")
3. JEŚLI zaznaczono "Samochód służbowy": Zamówienie karty paliwowej do docelowego samochodu (dueDate: "${t.postProbation3To4Months}", deadlineRule: "w 3–4 miesiące po zakończeniu okresu próbnego")
4. JEŚLI zaznaczono "Samochód służbowy": Odbiór docelowego samochodu (dueDate: "${t.postProbation3To4Months}", deadlineRule: "w 3–4 miesiące po zakończeniu okresu próbnego")

C) ZAKŁADKA 3 — Plan 1. tygodnia (weekOnePlan) i cele 30-60-90 dni (goals306090):
- Dopasuj merytorycznie do stanowiska "${brief.role}" w dziale "${brief.department}", uwzględniając Manual, program Induction w pierwszym miesiącu i ocenę przed podpisaniem docelowej umowy (${t.targetContractBeforeProbationEnd}).

D) ZAKŁADKA 4 — Gotowe wiadomości (messages):
- welcomeEmail: E-mail w ramach pre-onboardingu dla ${brief.firstName} (do wysłania ${t.offerPlus1Day} — 1 dzień po akceptacji listu intencyjnego) o formularzach, skierowaniu na badania (lub formalnościach B2B/zlecenia), wysłaniu umowy do wglądu, welcome packu i 1. dniu (${t.startDateFormatted}).
- teamAnnouncement: Komunikat o nowym pracowniku (${brief.firstName}) do konsultacji z nią/nim do ${t.minus3Days} i wysłania do załogi maks do ${t.minus3WorkDays}.
- managerBrief: Brief organizacyjny dla ${brief.managerName} i Buddy'ego (do wysłania ${t.minus5Days}) dotyczący planu Induction, Manuala, szkolenia BHP, przygotowania miejsca i narzędzi pracy.

STYL: Naturalna, profesjonalna polszczyzna z poprawną odmianą imion (${brief.firstName}, ${brief.managerName}), bez korporacyjnego żargonu, z czytelnymi akapitami (\\n) w wiadomościach.`;
}

function sanitizeStages(stages: unknown, brief: OnboardingBrief): unknown {
  if (!Array.isArray(stages)) return stages;
  return stages.map((stage) => {
    if (!stage || typeof stage !== 'object') return stage;
    const s = stage as Record<string, unknown>;
    const tasks = Array.isArray(s.tasks)
      ? s.tasks.map((task) => {
          if (!task || typeof task !== 'object') return task;
          const tk = { ...(task as Record<string, unknown>) };
          if (Array.isArray(tk.subItems)) {
            tk.subItems = tk.subItems
              .filter((item): item is string => typeof item === 'string')
              .map((item) => item.replace(/^\s*(?:\d+[.)]\s*|[-•–]\s*)+/, '').trim())
              .filter((item) => {
                if (!item) return false;
                if (!brief.conditions.companyCar && /ładowark.*samochod|samochodow.*ładowark/i.test(item)) {
                  return false;
                }
                return true;
              });
          }
          if (
            brief.contractType === 'Umowa o pracę' &&
            typeof tk.legalRef === 'string' &&
            /art\.?\s*28\s*RODO/i.test(tk.legalRef)
          ) {
            tk.legalRef = tk.legalRef.replace(/art\.?\s*28\s*RODO/gi, 'art. 29 RODO');
          }
          return tk;
        })
      : s.tasks;
    return { ...s, tasks };
  });
}

function sanitizeGeneratedPackage(
  parsed: Record<string, unknown>,
  brief: OnboardingBrief,
): Record<string, unknown> {
  return {
    ...parsed,
    hrStages: sanitizeStages(parsed.hrStages, brief),
    itStages: sanitizeStages(parsed.itStages, brief),
  };
}

async function generateWithModel(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
): Promise<string> {
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'Jesteś doświadczonym starszym specjalistą ds. kadr, płac i onboardingu w Polsce. Tworzysz precyzyjne pakiety wdrożeniowe oparte na 3-etapowej checkliście HR (Przed zatrudnieniem, Pierwszy dzień pracy, Pozostałe), w pełni zgodne z polskim prawem pracy, ZUS, RODO i BHP, pisane naturalnym językiem polskim. Zawsze zwracasz poprawny JSON zgodny ze schematem.',
      responseMimeType: 'application/json',
      responseSchema: onboardingResponseSchema,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Model zwrócił pustą odpowiedź.');
  }
  return text;
}

function isModelNotFoundError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 404 ||
    message.includes('404') ||
    message.includes('NOT_FOUND') ||
    message.toLowerCase().includes('not found')
  );
}

function validateBrief(body: unknown): OnboardingBrief | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const firstName = typeof b.firstName === 'string' ? b.firstName.trim() : '';
  const role = typeof b.role === 'string' ? b.role.trim() : '';
  const department = typeof b.department === 'string' ? b.department.trim() : '';
  const managerName = typeof b.managerName === 'string' ? b.managerName.trim() : '';
  const contractType = b.contractType;
  const workMode = b.workMode;
  const startDate = typeof b.startDate === 'string' ? b.startDate.trim() : '';
  const offerAcceptedDate =
    typeof b.offerAcceptedDate === 'string' && b.offerAcceptedDate.trim().length > 0
      ? b.offerAcceptedDate.trim()
      : getTodayIso();
  const cond = (b.conditions && typeof b.conditions === 'object' ? b.conditions : {}) as Record<
    string,
    unknown
  >;

  if (!firstName || !role || !department || !managerName || !startDate) {
    return null;
  }

  if (
    contractType !== 'Umowa o pracę' &&
    contractType !== 'Umowa zlecenie' &&
    contractType !== 'Kontrakt B2B'
  ) {
    return null;
  }

  if (workMode !== 'Stacjonarny' && workMode !== 'Hybrydowy' && workMode !== '100% Zdalny') {
    return null;
  }

  return {
    firstName: firstName.slice(0, 60),
    role: role.slice(0, 100),
    department: department.slice(0, 80),
    managerName: managerName.slice(0, 60),
    contractType,
    workMode,
    offerAcceptedDate,
    startDate,
    conditions: {
      monitorOver4h: Boolean(cond.monitorOver4h),
      companyCar: Boolean(cond.companyCar),
      gdprAccess: Boolean(cond.gdprAccess),
      companyCreditCard: Boolean(cond.companyCreditCard),
    },
  };
}

const MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
];

async function generateWithFallback(ai: GoogleGenAI, prompt: string): Promise<string> {
  let lastError: unknown;
  for (let i = 0; i < MODEL_CANDIDATES.length; i += 1) {
    const model = MODEL_CANDIDATES[i];
    try {
      return await generateWithModel(ai, model, prompt);
    } catch (err) {
      lastError = err;
      const isLast = i === MODEL_CANDIDATES.length - 1;
      if (!isLast && isModelNotFoundError(err)) {
        console.warn(`Model ${model} unavailable (404), trying next model...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/onboarding/generate', async (req, res) => {
    const brief = validateBrief(req.body);
    if (!brief) {
      res.status(400).json({
        error: 'Uzupełnij wszystkie wymagane pola briefu (imię, stanowisko, dział, przełożony i data startu).',
      });
      return;
    }

    try {
      const ai = createGeminiClient();
      const prompt = buildPrompt(brief);
      const rawJson = await generateWithFallback(ai, prompt);

      const parsed = sanitizeGeneratedPackage(JSON.parse(rawJson.trim()), brief);
      res.json({
        ...parsed,
        brief,
        generatedAt: new Date().toISOString(),
        source: 'ai',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status = (err as { status?: number })?.status;
      console.error('Onboarding generation error:', status, message);

      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error:
            'Brak skonfigurowanego klucza GEMINI_API_KEY po stronie serwera. Sprawdź konfigurację w panelu Settings > Secrets.',
        });
        return;
      }

      if (
        status === 401 ||
        status === 403 ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
      ) {
        res.status(401).json({
          error:
            'Nieprawidłowy klucz API Gemini lub brak uprawnień. Sprawdź klucz w panelu Settings > Secrets.',
        });
        return;
      }

      if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Przekroczono chwilowy limit zapytań do Gemini API. Spróbuj ponownie za chwilę.',
        });
        return;
      }

      res.status(500).json({
        error: 'Nie udało się wygenerować pakietu onboardingowego. Spróbuj ponownie za moment.',
      });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
