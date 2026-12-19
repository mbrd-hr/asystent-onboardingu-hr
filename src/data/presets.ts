import { calculateOnboardingTimeline, getDefaultStartDateIso, getTodayIso } from '../lib/dates';
import type { OnboardingBrief, OnboardingPackage, PresetBrief } from '../types/onboarding';

export const PRESET_BRIEFS: PresetBrief[] = [
  {
    id: 'hr-specialist',
    label: 'Specjalista HR · UoP · Hybryda',
    brief: {
      firstName: 'Anna',
      role: 'Specjalista ds. Kadr i Płac',
      department: 'Dział Kadr i Płac',
      managerName: 'Marek',
      contractType: 'Umowa o pracę',
      workMode: 'Hybrydowy',
      conditions: {
        monitorOver4h: true,
        companyCar: false,
        gdprAccess: true,
        companyCreditCard: false,
      },
    },
  },
  {
    id: 'senior-data-analyst',
    label: 'Senior Data Analyst · B2B · Zdalnie',
    brief: {
      firstName: 'Tomasz',
      role: 'Senior Data Analyst',
      department: 'Analityka i BI',
      managerName: 'Katarzyna',
      contractType: 'Kontrakt B2B',
      workMode: '100% Zdalny',
      conditions: {
        monitorOver4h: true,
        companyCar: false,
        gdprAccess: true,
        companyCreditCard: false,
      },
    },
  },
  {
    id: 'sales-rep',
    label: 'Przedstawiciel Handlowy · UoP · Auto służbowe',
    brief: {
      firstName: 'Karolina',
      role: 'Przedstawiciel Handlowy',
      department: 'Sprzedaż B2B',
      managerName: 'Piotr',
      contractType: 'Umowa o pracę',
      workMode: 'Hybrydowy',
      conditions: {
        monitorOver4h: false,
        companyCar: true,
        gdprAccess: true,
        companyCreditCard: true,
      },
    },
  },
];

export function createInitialBrief(): OnboardingBrief {
  return {
    firstName: '',
    role: '',
    department: '',
    managerName: '',
    contractType: 'Umowa o pracę',
    workMode: 'Hybrydowy',
    offerAcceptedDate: '',
    startDate: '',
    conditions: {
      monitorOver4h: false,
      companyCar: false,
      gdprAccess: false,
      companyCreditCard: false,
    },
  };
}

export function createDefaultAnnaPackage(
  startDateIso?: string,
  offerAcceptedDateIso?: string,
): OnboardingPackage {
  const brief: OnboardingBrief = {
    ...PRESET_BRIEFS[0].brief,
    offerAcceptedDate: offerAcceptedDateIso ?? getTodayIso(),
    startDate: startDateIso ?? getDefaultStartDateIso(30),
  };
  const t = calculateOnboardingTimeline(brief.startDate, brief.offerAcceptedDate);

  return {
    brief,
    summary:
      'Kompletna lista wdrożeniowa oparta na 3 etapach (Przed zatrudnieniem, Pierwszy dzień pracy, Pozostałe) dla umowy o pracę w trybie hybrydowym na stanowisku z dostępem do danych osobowych (RODO) i pracą przy monitorze >4h. Uwzględnia ścieżkę od listu intencyjnego, przez pre-onboarding, opiekę medyczną, rejestrację w ZUS i firmie payrollowej, aż po umowę docelową po okresie próbnym.',
    hrStages: [
      {
        id: 'hr-pre',
        title: 'Przed zatrudnieniem',
        deadlineLabel: `${t.offerAcceptedFormatted} – ${t.minus3WorkDays}`,
        tasks: [
          {
            id: 'hr-1',
            title: 'Podpisanie z kandydatem listu intencyjnego',
            description:
              'Potwierdzenie warunków zatrudnienia, daty startu i akceptacji oferty przez Annę jako punkt wyjścia dla wszystkich terminów pre-onboardingowych.',
            owner: 'HR / Rekrutacja',
            dueDate: t.offerAcceptedFormatted,
            deadlineRule: 'punkt wyjścia procesu',
          },
          {
            id: 'hr-2',
            title: 'Przekazanie kandydatowi formularzy do wypełnienia',
            description:
              'Wysłanie kwestionariusza osobowego, formularza zgłoszenia do prywatnej opieki medycznej, oświadczenia PIT-2 oraz instrukcji dot. dokumentów stażowych.',
            owner: 'Kadry',
            dueDate: t.offerPlus1Day,
            deadlineRule: '1 dzień po akceptacji listu intencyjnego',
            legalRef: 'art. 22¹ KP',
          },
          {
            id: 'hr-3',
            title: 'Wydanie skierowania na badania lekarskie',
            description:
              'Wystawienie skierowania na badania wstępne medycyny pracy z wyraźnym wskazaniem pracy przy monitorze ekranowym >4h dziennie.',
            owner: 'Kadry',
            dueDate: t.offerPlus1Day,
            deadlineRule: '1 dzień po akceptacji listu intencyjnego',
            legalRef: 'art. 229 § 1 i 4 KP',
          },
          {
            id: 'hr-4',
            title: 'Wysłanie e-maila w ramach pre-onboarding',
            description:
              'Przesłanie ciepłej wiadomości z planem kroków przed startem, listą wymaganych dokumentów oraz kontaktem do opiekuna w HR i Marka.',
            owner: 'HR',
            dueDate: t.offerPlus1Day,
            deadlineRule: '1 dzień po akceptacji listu intencyjnego',
          },
          {
            id: 'hr-5',
            title: 'Wysłanie welcome pack',
            description:
              'Nadanie lub przygotowanie pakietu powitalnego dla nowej osoby z materiałami o firmie i drobnymi gadżetami powitalnymi.',
            owner: 'HR / Administracja',
            dueDate: t.offerPlus1Day,
            deadlineRule: '1 dzień po akceptacji listu intencyjnego',
          },
          {
            id: 'hr-6',
            title: 'Stworzenie umowy o pracę',
            description:
              'Przygotowanie projektu umowy o pracę (okres próbny), informacji z art. 29 § 3 KP, porozumienia o pracy hybrydowej oraz upoważnienia RODO.',
            owner: 'Kadry',
            dueDate: t.offerPlus3To5Days,
            deadlineRule: 'maks 3–5 dni po akceptacji oferty',
            legalRef: 'art. 29 KP',
          },
          {
            id: 'hr-7',
            title: 'Wysłanie kandydatowi umowy o pracę do wglądu',
            description:
              'Przesłanie projektu umowy o pracę Annie do wcześniejszego zapoznania się i wyjaśnienia ewentualnych pytań przed 1. dniem pracy.',
            owner: 'Kadry',
            dueDate: t.offerPlus3To5Days,
            deadlineRule: 'maks 3–5 dni po akceptacji oferty',
          },
          {
            id: 'hr-8',
            title: 'Rejestracja w prywatnej opiece medycznej',
            description:
              'Zgłoszenie nowej osoby do pakietu opieki medycznej u dostawcy, aby ochrona obowiązywała od 1. dnia miesiąca zatrudnienia.',
            owner: 'HR / Benefity',
            dueDate: t.medicalCare20thPrevMonth,
            deadlineRule: 'maks do 20. dnia mies. poprzedzającego zatrudnienie',
          },
          {
            id: 'hr-9',
            title: 'Umówienie szkolenia BHP',
            description:
              'Rezerwacja terminu szkolenia wstępnego BHP (instruktaż ogólny) na 1. dzień pracy oraz poinformowanie Marka o instruktażu stanowiskowym.',
            owner: 'HR / BHP',
            dueDate: t.minus5Days,
            deadlineRule: 'maks na 5 dni przed rozpoczęciem pracy',
            legalRef: 'art. 237³ § 2 KP',
          },
          {
            id: 'hr-10',
            title: 'Ustalenie planu Induction i przygotowanie Manuala',
            description:
              'Opracowanie z Markiem harmonogramu spotkań wdrożeniowych (Induction) oraz aktualizacja podręcznika pracownika (Manuala) z procedurami działu.',
            owner: 'HR / Marek',
            dueDate: t.minus5Days,
            deadlineRule: 'maks na 5 dni przed rozpoczęciem pracy',
          },
          {
            id: 'hr-11',
            title: 'Przygotowanie i skonsultowanie z pracownikiem komunikatu powitalnego',
            description:
              'Napisanie krótkiego komunikatu o dołączeniu Anny (maks na 5 dni przed startem) i przesłanie go Annie do akceptacji (maks na 3 dni przed startem).',
            owner: 'HR / Komunikacja',
            dueDate: t.minus3Days,
            deadlineRule: 'przygotowanie -5 dni · konsultacja -3 dni',
          },
          {
            id: 'hr-12',
            title: 'Poinformowanie załogi o nowym pracowniku',
            description:
              'Wysłanie zaakceptowanego przez Annę komunikatu powitalnego na forum zespołu / firmy z datą startu i zakresem jej roli.',
            owner: 'HR / Marek',
            dueDate: t.minus3WorkDays,
            deadlineRule: 'maks na 3 dni robocze przed rozpoczęciem pracy',
          },
        ],
      },
      {
        id: 'hr-day1',
        title: 'Pierwszy dzień pracy',
        deadlineLabel: t.startDateFormatted,
        tasks: [
          {
            id: 'hr-13',
            title: 'Podpisanie umowy o pracę',
            description:
              'Obustronne podpisanie umowy o pracę przed dopuszczeniem Anny do wykonywania obowiązków oraz nadanie upoważnienia do przetwarzania danych osobowych (RODO).',
            owner: 'Kadry',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy',
            legalRef: 'art. 29 § 2 KP / art. 29 RODO',
          },
          {
            id: 'hr-14',
            title: 'Rejestracja pracownika w systemie kadrowym i ZUS',
            description:
              'Wprowadzenie danych Anny do systemu kadrowo-płacowego oraz przygotowanie i wysłanie zgłoszenia ZUS ZUA (nieprzekraczalny termin ustawowy: 7 dni, tj. do ' +
              t.plus7CalendarDays +
              ').',
            owner: 'Kadry i Płace',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy (ZUS maks do 7 dni)',
            legalRef: 'ZUS ZUA · art. 36 ust. 4 ustawy o SUS',
          },
          {
            id: 'hr-15',
            title: 'Zebranie dokumentów do teczki osobowej i założenie teczki osobowej',
            description:
              'Kompletowanie akt osobowych (części A i B) i weryfikacja wszystkich oświadczeń wymaganych przy zatrudnieniu:',
            owner: 'Kadry',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy',
            legalRef: 'Rozp. MRPiPS ws. dokumentacji',
            subItems: [
              'Kwestionariusz osobowy',
              'Kopia dyplomu',
              'Kopia świadectw pracy',
              'Zaświadczenie lekarskie (orzeczenie medycyny pracy)',
              'Umowa o pracę',
              'Oświadczenie / informacja z art. 29 § 3 KP',
              'Oświadczenie rodzica (art. 188 / 178 KP — jeśli dotyczy)',
              'PIT-2, dyspozycja numeru rachunku bankowego i upoważnienie RODO',
            ],
          },
          {
            id: 'hr-16',
            title: 'Poinformowanie firmy payrollowej o nowym pracowniku',
            description:
              'Przekazanie kompletu danych do naliczania wynagrodzeń (umowa, PIT-2, koszty uzyskania, rachunek bankowy, PPK) do zewnętrznego biura płacowego lub działu payroll.',
            owner: 'Kadry',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy',
          },
          {
            id: 'hr-17',
            title: 'Szkolenie BHP',
            description:
              'Przeprowadzenie instruktażu ogólnego (służba BHP) oraz instruktażu stanowiskowego (Marek), z uwzględnieniem ergonomii monitora >4h i zasad BHP pracy hybrydowej.',
            owner: 'BHP / Marek',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy',
            legalRef: 'art. 237³ KP',
          },
          {
            id: 'hr-18',
            title: 'Szkolenie Induction',
            description:
              'Udział Anny w cyklu spotkań wprowadzających w strukturę firmy, kluczowe procesy, kulturę organizacyjną oraz współpracę między działami.',
            owner: 'HR / Marek',
            dueDate: t.plus30CalendarDays,
            deadlineRule: 'Pierwszy miesiąc',
          },
        ],
      },
      {
        id: 'hr-other',
        title: 'Pozostałe (okres próbny i po wdrożeniu)',
        deadlineLabel: `do ${t.targetContractBeforeProbationEnd}`,
        tasks: [
          {
            id: 'hr-19',
            title: 'Podpisanie docelowej umowy o pracę',
            description:
              'Przegląd okresu próbnego z Markiem, przygotowanie i podpisanie docelowej umowy o pracę (na czas określony lub nieokreślony) z odpowiednim wyprzedzeniem.',
            owner: 'Kadry / Marek',
            dueDate: t.targetContractBeforeProbationEnd,
            deadlineRule: 'na 3 tyg. przed końcem okresu próbnego',
            legalRef: 'art. 25 KP',
          },
        ],
      },
    ],
    itStages: [
      {
        id: 'it-pre',
        title: 'Przed zatrudnieniem',
        deadlineLabel: `${t.minus1Month} – ${t.minus3WorkDays}`,
        tasks: [
          {
            id: 'it-1',
            title: 'Zamówienie komputera',
            description:
              'Zamówienie laptopa z zasilaczem i niezbędnymi akcesoriami (zewnętrzny monitor dla pracy >4h) z szyfrowaniem dysku i konfiguracją VPN do pracy hybrydowej.',
            owner: 'IT',
            dueDate: t.minus1Month,
            deadlineRule: 'na miesiąc przed rozpoczęciem pracy',
          },
          {
            id: 'it-2',
            title: 'Zamówienie numeru telefonu i aparatu komórkowego',
            description:
              'Zamówienie służbowego telefonu komórkowego, karty SIM i ładowarki u operatora oraz aktywacja taryfy firmowej.',
            owner: 'IT / Administracja',
            dueDate: t.minus1Month,
            deadlineRule: 'na miesiąc przed rozpoczęciem pracy',
          },
          {
            id: 'it-3',
            title: 'Zamówienie konta mailowego i dostępu do sieci',
            description:
              'Założenie konta w domenie firmowej, dostępu do sieci wewnętrznej/VPN, uwierzytelniania MFA oraz podstawowych skrzynek działu Kadr i Płac.',
            owner: 'IT',
            dueDate: t.minus5Days,
            deadlineRule: 'maks na 5 dni przed rozpoczęciem pracy',
          },
          {
            id: 'it-4',
            title: 'Przydzielenie numeru wewnętrznego',
            description:
              'Konfiguracja stacjonarnego lub wirtualnego numeru wewnętrznego w centrali telefonicznej i wpisanie Anny do książki kontaktów.',
            owner: 'IT / Administracja',
            dueDate: t.minus5Days,
            deadlineRule: 'maks na 5 dni przed rozpoczęciem pracy',
          },
          {
            id: 'it-5',
            title: 'Zamówienie wizytówek i karty wejściowej',
            description:
              'Zlecenie druku wizytówek służbowych oraz wyrobienie imiennej karty wejściowej z uprawnieniami do strefy biurowej i archiwum kadrowego.',
            owner: 'Administracja',
            dueDate: t.minus5Days,
            deadlineRule: 'maks na 5 dni przed rozpoczęciem pracy',
          },
          {
            id: 'it-6',
            title: 'Przygotowanie miejsca pracy dla nowego pracownika',
            description:
              'Kompletne przygotowanie stanowiska w biurze dla dni stacjonarnych z uwzględnieniem ergonomii:',
            owner: 'Administracja',
            dueDate: t.minus3WorkDays,
            deadlineRule: 'maks na 3 dni robocze przed rozpoczęciem pracy',
            subItems: [
              'Biurko (z monitorem do pracy >4h)',
              'Kontener zamykany na klucz (bezpieczeństwo dokumentów RODO)',
              'Krzesło ergonomiczne',
              'Telefon',
              'Miejsce parkingowe (jeśli przydzielone)',
            ],
          },
          {
            id: 'it-7',
            title: 'Przygotowanie narzędzi pracy',
            description:
              'Skompletowanie pełnego zestawu narzędzi gotowych do wydania w 1. dniu pracy wraz z protokołem przekazania:',
            owner: 'IT / Administracja',
            dueDate: t.minus3WorkDays,
            deadlineRule: 'min na 3 dni robocze przed rozpoczęciem pracy',
            subItems: [
              'Telefon komórkowy z kartą SIM',
              'Ładowarka do telefonu komórkowego',
              'Karta parkingowa (jeśli dotyczy)',
              'Karty taksówkowe (jeśli przysługują na stanowisku)',
              'Karta wejściowa',
              'Laptop z zasilaczem',
              'Klucz do pokoju / kontenera',
              'Wizytówki',
            ],
          },
        ],
      },
      {
        id: 'it-day1',
        title: 'Pierwszy dzień pracy',
        deadlineLabel: t.startDateFormatted,
        tasks: [
          {
            id: 'it-8',
            title: 'Odbiór narzędzi pracy',
            description:
              'Wydanie Annie przygotowanego kompletu narzędzi pracy (laptop, telefon, karta wejściowa, klucz, wizytówki), podpisanie protokołu powierzenia mienia oraz pierwsze logowanie i test VPN.',
            owner: 'IT / Administracja',
            dueDate: t.startDateFormatted,
            deadlineRule: 'dzień pierwszy',
          },
        ],
      },
      {
        id: 'it-other',
        title: 'Pozostałe (w ramach procedur)',
        deadlineLabel: 'w ramach procedur',
        tasks: [
          {
            id: 'it-9',
            title: 'Przydzielenie dostępów do systemów specjalistycznych',
            description:
              'Nadanie docelowych uprawnień w systemie kadrowo-płacowym (np. enova365 / Comarch Optima), systemie wniosków urlopowych, pełnomocnictwie PUE ZUS oraz repozytorium dokumentów zgodnie z procedurą RODO.',
            owner: 'IT / Marek',
            dueDate: t.plus7CalendarDays,
            deadlineRule: 'w ramach procedur',
          },
        ],
      },
    ],
    weekOnePlan: [
      {
        dayNumber: 1,
        dateLabel: t.weekOneDates[0],
        focus: 'Formalności kadrowe, odbiór narzędzi pracy i szkolenie BHP',
        activities: [
          { timeSlot: '09:00 – 10:00', title: 'Powitanie, podpisanie umowy o pracę, kompletowanie dokumentów do teczki osobowej i zgłoszenie do payrollu', lead: 'Kadry' },
          { timeSlot: '10:00 – 11:30', title: 'Odbiór narzędzi pracy (laptop, telefon z SIM, karta wejściowa, klucz), konfiguracja konta, MFA i VPN', lead: 'IT / Administracja' },
          { timeSlot: '11:30 – 13:00', title: 'Szkolenie wstępne BHP (ogólne i stanowiskowe) oraz omówienie upoważnienia RODO', lead: 'BHP / Marek' },
          { timeSlot: '14:00 – 15:30', title: 'Rozmowa wprowadzająca z przełożonym: omówienie Manuala, planu Induction i przedstawienie zespołu', lead: 'Marek' },
        ],
      },
      {
        dayNumber: 2,
        dateLabel: t.weekOneDates[1],
        focus: 'Struktura teczek osobowych i system kadrowo-płacowy',
        activities: [
          { timeSlot: '09:30 – 11:30', title: 'Przegląd procedur działu (Manual), wzorów umów, listów intencyjnych i obiegu dokumentów', lead: 'Buddy' },
          { timeSlot: '12:00 – 14:00', title: 'Wprowadzenie do systemu kadrowo-płacowego: kartoteki, limity urlopowe, absencje', lead: 'Buddy' },
          { timeSlot: '14:30 – 16:00', title: 'Samodzielna lektura regulaminu pracy, wynagradzania oraz polityki benefitów (opieka medyczna)', lead: 'Anna' },
        ],
      },
      {
        dayNumber: 3,
        dateLabel: t.weekOneDates[2],
        focus: 'Współpraca z firmą payrollową, ZUS i ewidencja czasu pracy',
        activities: [
          { timeSlot: '09:30 – 11:30', title: 'Obieg dokumentów do firmy payrollowej, terminy zamknięcia miesiąca i zgłoszenia ZUS ZUA/ZWUA', lead: 'Buddy' },
          { timeSlot: '12:00 – 13:30', title: 'Spotkanie z działem księgowości i wprowadzenie w ramach programu Induction', lead: 'Główny Księgowy' },
          { timeSlot: '14:00 – 16:00', title: 'Ćwiczenie praktyczne: przygotowanie wzorcowego pakietu zatrudnienia dla nowego pracownika', lead: 'Buddy' },
        ],
      },
      {
        dayNumber: 4,
        dateLabel: t.weekOneDates[3],
        focus: 'Pierwszy dzień w trybie zdalnym i obsługa świadczeń',
        activities: [
          { timeSlot: '09:00 – 09:30', title: 'Test pracy zdalnej (VPN, numer wewnętrzny, komunikator) i poranna synchronizacja', lead: 'Marek' },
          { timeSlot: '10:00 – 12:30', title: 'Proces rejestracji w prywatnej opiece medycznej, PPK oraz obsługa e-ZLA na PUE ZUS', lead: 'Buddy' },
          { timeSlot: '13:30 – 15:30', title: 'Analiza kalendarza rozliczeń miesięcznych i terminów umów na okres próbny', lead: 'Anna' },
        ],
      },
      {
        dayNumber: 5,
        dateLabel: t.weekOneDates[4],
        focus: 'Pierwsze bieżące sprawy i podsumowanie tygodnia',
        activities: [
          { timeSlot: '09:30 – 11:30', title: 'Samodzielne przygotowanie zaświadczeń i aktualizacji danych kadrowych (weryfikacja z Buddym)', lead: 'Anna / Buddy' },
          { timeSlot: '12:00 – 13:30', title: 'Przegląd brakujących dostępów w ramach procedur i pytań do programu Induction', lead: 'Buddy' },
          { timeSlot: '14:30 – 15:30', title: 'Podsumowanie 1. tygodnia 1:1 z Markiem: feedback i plan na kolejne 3 tygodnie', lead: 'Marek' },
        ],
      },
    ],
    goals306090: [
      {
        period: '30 dni',
        targetDate: t.plus30CalendarDays,
        headline: 'Ukończenie Induction i opanowanie bieżącej obsługi kadrowej',
        milestones: [
          'Zakończenie pełnego cyklu szkoleń Induction i znajomość Manuala oraz procedur działu.',
          'Samodzielne zakładanie teczek osobowych, wystawianie skierowań na badania i przekazywanie danych do firmy payrollowej.',
          'Udział w pełnym miesięcznym cyklu zamknięcia listy płac i rejestracji w prywatnej opiece medycznej do 20. dnia miesiąca.',
        ],
        successMetric: 'Bezbłędna obsługa min. 10 spraw kadrowych i ukończone szkolenie Induction w pierwszym miesiącu.',
      },
      {
        period: '60 dni',
        targetDate: t.plus60CalendarDays,
        headline: 'Samodzielne rozliczenia płacowe, ZUS i terminy umów',
        milestones: [
          'Samodzielne przygotowywanie wsadu płacowego i weryfikacja list naliczonych przez firmę payrollową.',
          'Pilnowanie ustawowych terminów ZUS (7 dni), badań okresowych, szkoleń BHP oraz umów terminowych.',
          'Bieżące wsparcie pracowników i menedżerów w pytaniach z zakresu Kodeksu pracy i benefitów.',
        ],
        successMetric: 'Terminowe zamknięcie cyklu płacowego i 100% zgodność dokumentacji w teczkach osobowych.',
      },
      {
        period: '90 dni',
        targetDate: t.plus90CalendarDays,
        headline: 'Pełna samodzielność i przejście na umowę docelową',
        milestones: [
          'Przegląd okresu próbnego z Markiem i podpisanie docelowej umowy o pracę (najpóźniej 3 tygodnie przed końcem okresu próbnego, tj. ' +
            t.targetContractBeforeProbationEnd +
            ').',
          'Pełna odpowiedzialność za przypisaną grupę pracowników od pre-onboardingu po rozliczenia miesięczne.',
          'Zaproponowanie i wdrożenie przynajmniej jednego usprawnienia w formularzach lub Manualu wdrożeniowym.',
        ],
        successMetric: 'Pozytywna ocena okresu próbnego, podpisanie umowy docelowej i brak zaległości formalnych.',
      },
    ],
    messages: {
      welcomeEmail: {
        title: 'E-mail w ramach pre-onboardingu dla nowej osoby',
        sendDateLabel: `Wyślij ${t.offerPlus1Day} (1 dzień po akceptacji listu intencyjnego)`,
        recipientLabel: 'Do: Anna (prywatny adres e-mail)',
        subject: `Witamy na pokładzie — kolejne kroki przed startem (${t.startDateFormatted})`,
        body: `Cześć Anno,

bardzo się cieszymy, że przyjęłaś ofertę i już ${t.startDateFull} dołączysz do Działu Kadr i Płac. Przesyłam krótki plan kroków na najbliższe dni, żeby wszystko przed 1. dniem pracy przebiegło spokojnie i sprawnie:

1. Formularze i badania lekarskie (w załączniku):
• Przesyłam formularze do wypełnienia (kwestionariusz osobowy, formularz do prywatnej opieki medycznej oraz PIT-2) — prosimy o odesłanie danych do rejestracji w opiece medycznej najpóźniej do ${t.medicalCare20thPrevMonth}.
• W załączniku znajdziesz także skierowanie na wstępne badania lekarskie (uwzględniające pracę przy monitorze >4h). Oryginał orzeczenia zabierz ze sobą 1. dnia pracy.

2. Projekt umowy i welcome pack:
• Do ${t.offerPlus3To5Days} wyślemy Ci do wglądu projekt umowy o pracę, abyś mogła spokojnie się z nim zapoznać przed podpisaniem.
• Dziś nadajemy także Twój welcome pack — daj znać, czy adres do doręczenia pozostaje bez zmian.

3. Pierwszy dzień pracy (${t.startDateFormatted}, godz. 9:00):
• Czekamy na Ciebie w biurze (recepcja na parterze) — odbierze Cię Marek.
• Prosimy o zabranie dokumentów do teczki osobowej: dowodu osobistego do wglądu, orzeczenia lekarskiego, kopii dyplomu oraz świadectw pracy.
• Na miejscu podpiszemy umowę, odbierzesz przygotowane narzędzia pracy (laptop, telefon, kartę wejściową) i przejdziesz szkolenie BHP.

Na kilka dni przed startem (${t.minus3Days}) prześlemy Ci jeszcze do akceptacji krótki komunikat powitalny dla zespołu. W razie pytań jestem do Twojej dyspozycji.

Pozdrawiam serdecznie,
Zespół HR`,
      },
      teamAnnouncement: {
        title: 'Komunikat o nowym pracowniku (do konsultacji i wysyłki do załogi)',
        sendDateLabel: `Skonsultuj do ${t.minus3Days} · Wyślij załodze do ${t.minus3WorkDays}`,
        recipientLabel: 'Najpierw: Anna (akceptacja) · Następnie: Zespół / Cała firma',
        subject: `Od ${t.startDateFormatted} dołącza do nas Anna — Dział Kadr i Płac`,
        body: `Cześć wszystkim,

miło nam poinformować, że już ${t.startDateFormatted} do naszego zespołu dołączy Anna, która obejmie stanowisko Specjalisty ds. Kadr i Płac w dziale zarządzanym przez Marka.

Anna będzie wspierać nas w bieżącej obsłudze kadrowo-płacowej, przygotowywaniu dokumentacji pracowniczej, współpracy z firmą payrollową oraz sprawach związanych z benefitami i czasem pracy. Będzie pracować w trybie hybrydowym, a jej biurko znajdziecie w strefie Działu Kadr i Płac.

W pierwszym tygodniu Anna będzie poznawać firmę w ramach planu Induction — przywitajmy ją serdecznie i dajmy znać, gdzie znajdzie dobrą kawę!

Do zobaczenia,
Zespół HR`,
      },
      managerBrief: {
        title: 'Brief organizacyjny dla menedżera i Buddy’ego',
        sendDateLabel: `Wyślij ${t.minus5Days} (maks na 5 dni przed rozpoczęciem pracy)`,
        recipientLabel: 'Do: Marek (przełożony) i wyznaczony Buddy',
        subject: `Checklist przed startem Anny (Specjalista ds. Kadr i Płac) — ${t.startDateFormatted}`,
        body: `Cześć Marku,

zbliża się start Anny (${t.startDateFormatted}) w Dziale Kadr i Płac. Poniżej lista rzeczy do dopięcia po stronie biznesowej przed 1. dniem pracy:

Do zrobienia do ${t.minus5Days} (5 dni przed startem):
1. Potwierdź ostateczny plan Induction na pierwszy miesiąc oraz zaktualizuj Manual wdrożeniowy działu.
2. Zgłoś do IT docelową listę dostępów specjalistycznych (system kadrowo-płacowy, PUE ZUS), które zostaną nadane w ramach procedur.
3. Sprawdź, czy masz w kalendarzu czas na instruktaż stanowiskowy BHP w 1. dniu pracy (szkolenie ogólne jest już umówione przez HR).

Do zrobienia do ${t.minus3WorkDays} (3 dni robocze przed startem):
• Potwierdź z Administracją gotowość miejsca pracy (biurko, kontener zamykany na klucz, krzesło, telefon) oraz kompletu narzędzi pracy.
• Wyślij Annie w kalendarzu zaproszenia na spotkania z 1. tygodnia i przedstaw jej wyznaczonego Buddy’ego.

W aplikacji znajdziesz pełny harmonogram 1. tygodnia, cele na 30–60–90 dni oraz przypomnienie o przeglądzie przed podpisaniem docelowej umowy o pracę (${t.targetContractBeforeProbationEnd}).

Pozdrawiam,
Zespół HR`,
      },
    },
    generatedAt: new Date().toISOString(),
    source: 'example',
  };
}
