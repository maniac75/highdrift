// Every word the app shows, in every language Apple writes its texts in.
(function (root) {
  var TEXTS = {
    en: {
      title: 'Highdrift', next: 'Next video', categories: 'Categories',
      quality: 'Quality', clock: 'Clock', on: 'On', off: 'Off',
      place: 'Place name', briefly: 'A few seconds', always: 'Always', no: 'No', sleep: 'Sleep timer', never: 'Never', language: 'Language',
      about: 'About', exit: 'Exit', appVersion: 'App version',
      serviceVersion: 'Service version', noService: 'Not running', qualityInUse: 'Quality in use', madeBy: 'Made by', repeat: 'Repeat video', website: 'Website', support: 'Support',
      offline: 'No connection. Retrying…', length: 'Video length', whole: 'Full', music: 'Music',
      musicOff: 'Off', loading: 'Loading…', favourite: 'Favorite', favourites: 'Favorites', earlier: 'From version 1.0',
      noStations: 'No stations available', classical: 'Classical', electronic: 'Electronic', latin: 'Latin', reload: 'Reload list', clearSearches: 'Clear history', byName: 'By name', byTag: 'By tag', meditation: 'Meditation', christmas: 'Christmas', search: 'Search',
      near: 'Near me', byLanguage: 'By language'
    },
    es: {
      title: 'Highdrift', next: 'Siguiente video', categories: 'Categorías',
      quality: 'Calidad', clock: 'Reloj', on: 'Encendido',
      off: 'Apagado', place: 'Nombre del lugar', briefly: 'Unos segundos', always: 'Siempre', no: 'No', sleep: 'Temporizador', never: 'Nunca',
      language: 'Idioma', about: 'Acerca de', exit: 'Salir',
      appVersion: 'Versión de la app', serviceVersion: 'Versión del servicio', noService: 'Sin servicio',
      qualityInUse: 'Calidad en uso', madeBy: 'Creada por', repeat: 'Repetir video', website: 'Web', support: 'Apoya', offline: 'Sin conexión. Reintentando…',
      length: 'Duración del video', whole: 'Completo', music: 'Música', musicOff: 'Apagada', loading: 'Cargando…',
      favourite: 'Favorita', favourites: 'Favoritas', earlier: 'De la versión 1.0', noStations: 'No hay radios disponibles',
      classical: 'Clásica', electronic: 'Electrónica', latin: 'Latina', reload: 'Recargar lista', clearSearches: 'Borrar historial', byName: 'Por nombre', byTag: 'Por etiqueta', meditation: 'Meditación', christmas: 'Navidad', search: 'Buscar',
      near: 'Cerca de mí', byLanguage: 'Por idioma'
    },
    pt: {
      title: 'Highdrift', next: 'Próximo vídeo', categories: 'Categorias',
      quality: 'Qualidade', clock: 'Relógio', on: 'Ligado',
      off: 'Desligado', place: 'Nome do lugar', briefly: 'Alguns segundos', always: 'Sempre', no: 'Não', sleep: 'Desligar em', never: 'Nunca',
      language: 'Idioma', about: 'Sobre', exit: 'Sair',
      appVersion: 'Versão do app', serviceVersion: 'Versão do serviço', noService: 'Sem serviço',
      qualityInUse: 'Qualidade em uso', madeBy: 'Criado por', repeat: 'Repetir vídeo', website: 'Site', support: 'Apoie', offline: 'Sem conexão. Tentando de novo…',
      length: 'Duração do vídeo', whole: 'Completo', music: 'Música', musicOff: 'Desligada', loading: 'Carregando…',
      favourite: 'Favorita', favourites: 'Favoritas', earlier: 'Da versão 1.0', noStations: 'Nenhuma rádio disponível', classical: 'Clássica', electronic: 'Eletrônica', latin: 'Latina', reload: 'Recarregar lista', clearSearches: 'Limpar histórico', byName: 'Por nome', byTag: 'Por etiqueta', meditation: 'Meditação', christmas: 'Natal', search: 'Buscar',
      near: 'Perto de mim', byLanguage: 'Por idioma'
    },
    fr: {
      title: 'Highdrift', next: 'Vidéo suivante', categories: 'Catégories',
      quality: 'Qualité', clock: 'Horloge', on: 'Activée',
      off: 'Désactivée', place: 'Nom du lieu', briefly: 'Quelques secondes', always: 'Toujours', no: 'Non', sleep: 'Arrêt automatique', never: 'Jamais',
      language: 'Langue', about: 'À propos', exit: 'Quitter',
      appVersion: 'Version de l’app', serviceVersion: 'Version du service', noService: 'Inactif',
      qualityInUse: 'Qualité utilisée', madeBy: 'Créée par', repeat: 'Répéter la vidéo', website: 'Site web', support: 'Soutenir', offline: 'Pas de connexion. Nouvel essai…',
      length: 'Durée des vidéos', whole: 'Complète', music: 'Musique', musicOff: 'Désactivée', loading: 'Chargement…',
      favourite: 'Favorite', favourites: 'Favorites', earlier: 'De la version 1.0', noStations: 'Aucune radio disponible', classical: 'Classique', electronic: 'Électronique', latin: 'Latino', reload: 'Recharger la liste', clearSearches: 'Effacer l’historique', byName: 'Par nom', byTag: 'Par étiquette', meditation: 'Méditation', christmas: 'Noël', search: 'Rechercher',
      near: 'Près de moi', byLanguage: 'Par langue'
    },
    de: {
      title: 'Highdrift', next: 'Nächstes Video', categories: 'Kategorien',
      quality: 'Qualität', clock: 'Uhr', on: 'Ein', off: 'Aus',
      place: 'Ortsname', briefly: 'Einige Sekunden', always: 'Immer', no: 'Nein', sleep: 'Sleep-Timer', never: 'Nie', language: 'Sprache',
      about: 'Info', exit: 'Beenden', appVersion: 'App-Version',
      serviceVersion: 'Dienstversion', noService: 'Nicht aktiv', qualityInUse: 'Aktuelle Qualität', madeBy: 'Erstellt von', repeat: 'Video wiederholen', website: 'Website', support: 'Spenden',
      offline: 'Keine Verbindung. Neuer Versuch…',
      length: 'Videodauer', whole: 'Vollständig', music: 'Musik', musicOff: 'Aus', loading: 'Wird geladen…',
      favourite: 'Favorit', favourites: 'Favoriten', earlier: 'Aus Version 1.0', noStations: 'Keine Sender verfügbar', classical: 'Klassik', electronic: 'Elektro', latin: 'Latin', reload: 'Liste neu laden', clearSearches: 'Verlauf löschen', byName: 'Nach Name', byTag: 'Nach Schlagwort', meditation: 'Meditation', christmas: 'Weihnachten', search: 'Suchen',
      near: 'In meiner Nähe', byLanguage: 'Nach Sprache'
    },
    it: {
      title: 'Highdrift', next: 'Video successivo', categories: 'Categorie',
      quality: 'Qualità', clock: 'Orologio', on: 'Attivato',
      off: 'Disattivato', place: 'Nome del luogo', briefly: 'Pochi secondi', always: 'Sempre', no: 'No', sleep: 'Spegnimento', never: 'Mai',
      language: 'Lingua', about: 'Informazioni', exit: 'Esci',
      appVersion: 'Versione dell’app', serviceVersion: 'Versione del servizio', noService: 'Non attivo',
      qualityInUse: 'Qualità in uso', madeBy: 'Creata da', repeat: 'Ripeti video', website: 'Sito web', support: 'Sostieni', offline: 'Nessuna connessione. Nuovo tentativo…',
      length: 'Durata del video', whole: 'Intero', music: 'Musica', musicOff: 'Disattivata', loading: 'Caricamento…',
      favourite: 'Preferita', favourites: 'Preferite', earlier: 'Dalla versione 1.0', noStations: 'Nessuna radio disponibile', classical: 'Classica', electronic: 'Elettronica', latin: 'Latina', reload: 'Ricarica elenco', clearSearches: 'Cancella cronologia', byName: 'Per nome', byTag: 'Per etichetta', meditation: 'Meditazione', christmas: 'Natale', search: 'Cerca',
      near: 'Vicino a me', byLanguage: 'Per lingua'
    },
    // ── added in 1.0.0 (the words of the stations in 1.1.0): written by machine, not yet read by native speakers ──
    'es-ES': {
      title: 'Highdrift', next: 'Siguiente vídeo', categories: 'Categorías', quality: 'Calidad', clock: 'Reloj', on: 'Activado', off: 'Desactivado',
      place: 'Nombre del lugar', briefly: 'Unos segundos', always: 'Siempre', no: 'No', sleep: 'Apagado automático', never: 'Nunca',
      language: 'Idioma', about: 'Acerca de', exit: 'Salir', appVersion: 'Versión de la app', serviceVersion: 'Versión del servicio',
      noService: 'Inactivo', qualityInUse: 'Calidad en uso', madeBy: 'Creado por', repeat: 'Repetir vídeo', website: 'Sitio web', support: 'Apoyar',
      offline: 'Sin conexión. Reintentando…', length: 'Duración del vídeo', whole: 'Completo', music: 'Música', musicOff: 'Desactivada',
      loading: 'Cargando…', favourite: 'Favorita', favourites: 'Favoritas', earlier: 'De la versión 1.0', noStations: 'No hay radios disponibles',
      classical: 'Clásica', electronic: 'Electrónica', latin: 'Latina', reload: 'Recargar lista', clearSearches: 'Borrar historial', byName: 'Por nombre', byTag: 'Por etiqueta', meditation: 'Meditación', christmas: 'Navidad', search: 'Buscar',
      near: 'Cerca de mí', byLanguage: 'Por idioma'
    },
    'pt-PT': {
      title: 'Highdrift', next: 'Vídeo seguinte', categories: 'Categorias', quality: 'Qualidade', clock: 'Relógio', on: 'Ligado', off: 'Desligado',
      place: 'Nome do local', briefly: 'Alguns segundos', always: 'Sempre', no: 'Não', sleep: 'Temporizador', never: 'Nunca', language: 'Idioma',
      about: 'Acerca', exit: 'Sair', appVersion: 'Versão da aplicação', serviceVersion: 'Versão do serviço', noService: 'Inativo',
      qualityInUse: 'Qualidade em uso', madeBy: 'Criado por', repeat: 'Repetir vídeo', website: 'Website', support: 'Apoiar',
      offline: 'Sem ligação. A tentar novamente…', length: 'Duração do vídeo', whole: 'Completo', music: 'Música', musicOff: 'Desligada',
      loading: 'A carregar…', favourite: 'Favorita', favourites: 'Favoritas', earlier: 'Da versão 1.0', noStations: 'Nenhuma rádio disponível',
      classical: 'Clássica', electronic: 'Eletrónica', latin: 'Latina', reload: 'Recarregar lista', clearSearches: 'Limpar histórico', byName: 'Por nome', byTag: 'Por etiqueta', meditation: 'Meditação', christmas: 'Natal', search: 'Procurar',
      near: 'Perto de mim', byLanguage: 'Por idioma'
    },
    nl: {
      title: 'Highdrift', next: 'Volgende video', categories: 'Categorieën', quality: 'Kwaliteit', clock: 'Klok', on: 'Aan', off: 'Uit',
      place: 'Locatienaam', briefly: 'Enkele seconden', always: 'Altijd', no: 'Nee', sleep: 'Slaaptimer', never: 'Nooit', language: 'Taal',
      about: 'Over', exit: 'Afsluiten', appVersion: 'Appversie', serviceVersion: 'Serviceversie', noService: 'Niet actief',
      qualityInUse: 'Huidige kwaliteit', madeBy: 'Gemaakt door', repeat: 'Video herhalen', website: 'Website', support: 'Steunen',
      offline: 'Geen verbinding. Opnieuw proberen…', length: 'Videolengte', whole: 'Volledig', music: 'Muziek', musicOff: 'Uit', loading: 'Laden…',
      favourite: 'Favoriet', favourites: 'Favorieten', earlier: 'Uit versie 1.0', noStations: 'Geen zenders beschikbaar', classical: 'Klassiek',
      electronic: 'Elektronisch', latin: 'Latin', reload: 'Lijst opnieuw laden', clearSearches: 'Geschiedenis wissen', byName: 'Op naam', byTag: 'Op tag', meditation: 'Meditatie', christmas: 'Kerst', search: 'Zoeken',
      near: 'In de buurt', byLanguage: 'Op taal'
    },
    ca: {
      title: 'Highdrift', next: 'Vídeo següent', categories: 'Categories', quality: 'Qualitat', clock: 'Rellotge', on: 'Activat', off: 'Desactivat',
      place: 'Nom del lloc', briefly: 'Uns segons', always: 'Sempre', no: 'No', sleep: 'Temporitzador de repòs', never: 'Mai', language: 'Idioma',
      about: 'Quant a', exit: 'Surt', appVersion: 'Versió de l\'app', serviceVersion: 'Versió del servei', noService: 'Aturat',
      qualityInUse: 'Qualitat en ús', madeBy: 'Creat per', repeat: 'Repeteix el vídeo', website: 'Lloc web', support: 'Dona suport',
      offline: 'Sense connexió. Reintentant…', length: 'Durada del vídeo', whole: 'Sencer', music: 'Música', musicOff: 'Desactivada',
      loading: 'Carregant…', favourite: 'Preferida', favourites: 'Preferides', earlier: 'De la versió 1.0', noStations: 'No hi ha ràdios disponibles',
      classical: 'Clàssica', electronic: 'Electrònica', latin: 'Llatina', reload: 'Torna a carregar la llista', clearSearches: 'Esborra l’historial', byName: 'Per nom', byTag: 'Per etiqueta', meditation: 'Meditació', christmas: 'Nadal', search: 'Cerca',
      near: 'A prop meu', byLanguage: 'Per idioma'
    },
    da: {
      title: 'Highdrift', next: 'Næste video', categories: 'Kategorier', quality: 'Kvalitet', clock: 'Ur', on: 'Til', off: 'Fra', place: 'Stednavn',
      briefly: 'Et par sekunder', always: 'Altid', no: 'Nej', sleep: 'Sleep-timer', never: 'Aldrig', language: 'Sprog', about: 'Om', exit: 'Afslut',
      appVersion: 'Appversion', serviceVersion: 'Tjenesteversion', noService: 'Kører ikke', qualityInUse: 'Aktuel kvalitet', madeBy: 'Lavet af',
      repeat: 'Gentag video', website: 'Websted', support: 'Støt appen', offline: 'Ingen forbindelse. Prøver igen…', length: 'Videolængde',
      whole: 'Hele videoen', music: 'Musik', musicOff: 'Fra', loading: 'Indlæser…', favourite: 'Favorit', favourites: 'Favoritter',
      earlier: 'Fra version 1.0', noStations: 'Ingen stationer tilgængelige', classical: 'Klassisk', electronic: 'Elektronisk', latin: 'Latin', reload: 'Genindlæs liste', clearSearches: 'Ryd historik', byName: 'Efter navn', byTag: 'Efter tag', meditation: 'Meditation', christmas: 'Jul', search: 'Søg',
      near: 'I nærheden', byLanguage: 'Efter sprog'
    },
    no: {
      title: 'Highdrift', next: 'Neste video', categories: 'Kategorier', quality: 'Kvalitet', clock: 'Klokke', on: 'På', off: 'Av',
      place: 'Stedsnavn', briefly: 'Noen sekunder', always: 'Alltid', no: 'Nei', sleep: 'Sovetimer', never: 'Aldri', language: 'Språk', about: 'Om',
      exit: 'Avslutt', appVersion: 'Appversjon', serviceVersion: 'Tjenesteversjon', noService: 'Kjører ikke', qualityInUse: 'Gjeldende kvalitet',
      madeBy: 'Laget av', repeat: 'Gjenta video', website: 'Nettsted', support: 'Støtt appen', offline: 'Ingen tilkobling. Prøver på nytt…',
      length: 'Videolengde', whole: 'Hele videoen', music: 'Musikk', musicOff: 'Av', loading: 'Laster inn…', favourite: 'Favoritt',
      favourites: 'Favoritter', earlier: 'Fra versjon 1.0', noStations: 'Ingen stasjoner tilgjengelig', classical: 'Klassisk',
      electronic: 'Elektronisk', latin: 'Latin', reload: 'Last inn listen på nytt', clearSearches: 'Tøm historikk', byName: 'Etter navn', byTag: 'Etter tagg', meditation: 'Meditasjon', christmas: 'Jul', search: 'Søk',
      near: 'I nærheten', byLanguage: 'Etter språk'
    },
    sv: {
      title: 'Highdrift', next: 'Nästa video', categories: 'Kategorier', quality: 'Kvalitet', clock: 'Klocka', on: 'På', off: 'Av',
      place: 'Platsnamn', briefly: 'Några sekunder', always: 'Alltid', no: 'Nej', sleep: 'Sovtimer', never: 'Aldrig', language: 'Språk',
      about: 'Om appen', exit: 'Avsluta', appVersion: 'Appversion', serviceVersion: 'Tjänstversion', noService: 'Körs inte',
      qualityInUse: 'Aktuell kvalitet', madeBy: 'Skapad av', repeat: 'Upprepa video', website: 'Webbplats', support: 'Stötta',
      offline: 'Ingen anslutning. Försöker igen…', length: 'Videolängd', whole: 'Hela', music: 'Musik', musicOff: 'Av', loading: 'Läser in…',
      favourite: 'Favorit', favourites: 'Favoriter', earlier: 'Från version 1.0', noStations: 'Inga stationer tillgängliga',
      classical: 'Klassiskt', electronic: 'Elektroniskt', latin: 'Latin', reload: 'Ladda om listan', clearSearches: 'Rensa historik', byName: 'Efter namn', byTag: 'Efter tagg', meditation: 'Meditation', christmas: 'Jul', search: 'Sök',
      near: 'Nära mig', byLanguage: 'Efter språk'
    },
    fi: {
      title: 'Highdrift', next: 'Seuraava video', categories: 'Kategoriat', quality: 'Laatu', clock: 'Kello', on: 'Päällä', off: 'Pois',
      place: 'Paikan nimi', briefly: 'Muutama sekunti', always: 'Aina', no: 'Ei', sleep: 'Uniajastin', never: 'Ei koskaan', language: 'Kieli',
      about: 'Tietoja', exit: 'Lopeta', appVersion: 'Sovelluksen versio', serviceVersion: 'Palvelun versio', noService: 'Ei käynnissä',
      qualityInUse: 'Nykyinen laatu', madeBy: 'Tekijä', repeat: 'Toista jatkuvasti', website: 'Verkkosivusto', support: 'Tue tekijää',
      offline: 'Ei yhteyttä. Yritetään uudelleen…', length: 'Videon kesto', whole: 'Koko video', music: 'Musiikki', musicOff: 'Pois',
      loading: 'Ladataan…', favourite: 'Suosikki', favourites: 'Suosikit', earlier: 'Versiosta 1.0', noStations: 'Ei asemia saatavilla',
      classical: 'Klassinen', electronic: 'Elektroninen', latin: 'Latino', reload: 'Lataa luettelo uudelleen', clearSearches: 'Tyhjennä historia', byName: 'Nimen mukaan', byTag: 'Tunnisteen mukaan', meditation: 'Meditaatio', christmas: 'Joulu', search: 'Haku',
      near: 'Lähelläni', byLanguage: 'Kielen mukaan'
    },
    pl: {
      title: 'Highdrift', next: 'Następne wideo', categories: 'Kategorie', quality: 'Jakość', clock: 'Zegar', on: 'Włączone', off: 'Wyłączone',
      place: 'Nazwa miejsca', briefly: 'Kilka sekund', always: 'Zawsze', no: 'Nie', sleep: 'Wyłącznik czasowy', never: 'Nigdy', language: 'Język',
      about: 'O aplikacji', exit: 'Zakończ', appVersion: 'Wersja aplikacji', serviceVersion: 'Wersja usługi', noService: 'Nie działa',
      qualityInUse: 'Bieżąca jakość', madeBy: 'Autor', repeat: 'Powtarzanie wideo', website: 'Strona internetowa', support: 'Wesprzyj',
      offline: 'Brak połączenia. Ponawianie…', length: 'Długość wideo', whole: 'Całe', music: 'Muzyka', musicOff: 'Wyłączona', loading: 'Ładowanie…',
      favourite: 'Ulubiona', favourites: 'Ulubione', earlier: 'Z wersji 1.0', noStations: 'Brak dostępnych stacji', classical: 'Klasyczna',
      electronic: 'Elektroniczna', latin: 'Latynoska', reload: 'Odśwież listę', clearSearches: 'Wyczyść historię', byName: 'Według nazwy', byTag: 'Według tagu', meditation: 'Medytacja', christmas: 'Boże Narodzenie', search: 'Szukaj',
      near: 'W pobliżu', byLanguage: 'Według języka'
    },
    cs: {
      title: 'Highdrift', next: 'Další video', categories: 'Kategorie', quality: 'Kvalita', clock: 'Hodiny', on: 'Zapnuto', off: 'Vypnuto',
      place: 'Název místa', briefly: 'Několik sekund', always: 'Vždy', no: 'Ne', sleep: 'Časovač vypnutí', never: 'Nikdy', language: 'Jazyk',
      about: 'O aplikaci', exit: 'Ukončit', appVersion: 'Verze aplikace', serviceVersion: 'Verze služby', noService: 'Neběží',
      qualityInUse: 'Používaná kvalita', madeBy: 'Autor', repeat: 'Opakovat video', website: 'Web', support: 'Podpořit',
      offline: 'Bez připojení. Zkouším znovu…', length: 'Délka videa', whole: 'Celé', music: 'Hudba', musicOff: 'Vypnuto', loading: 'Načítání…',
      favourite: 'Oblíbená', favourites: 'Oblíbené', earlier: 'Z verze 1.0', noStations: 'Žádné stanice nejsou k dispozici',
      classical: 'Klasická', electronic: 'Elektronická', latin: 'Latinská', reload: 'Načíst seznam znovu', clearSearches: 'Vymazat historii', byName: 'Podle názvu', byTag: 'Podle štítku', meditation: 'Meditace', christmas: 'Vánoce', search: 'Hledat',
      near: 'V okolí', byLanguage: 'Podle jazyka'
    },
    sk: {
      title: 'Highdrift', next: 'Ďalšie video', categories: 'Kategórie', quality: 'Kvalita', clock: 'Hodiny', on: 'Zapnuté', off: 'Vypnuté',
      place: 'Názov miesta', briefly: 'Niekoľko sekúnd', always: 'Vždy', no: 'Nie', sleep: 'Časovač spánku', never: 'Nikdy', language: 'Jazyk',
      about: 'O aplikácii', exit: 'Ukončiť', appVersion: 'Verzia aplikácie', serviceVersion: 'Verzia služby', noService: 'Nebeží',
      qualityInUse: 'Aktuálna kvalita', madeBy: 'Autor', repeat: 'Opakovať video', website: 'Webová stránka', support: 'Podporiť',
      offline: 'Bez pripojenia. Skúšam znova…', length: 'Dĺžka videa', whole: 'Celé', music: 'Hudba', musicOff: 'Vypnutá', loading: 'Načítava sa…',
      favourite: 'Obľúbená', favourites: 'Obľúbené', earlier: 'Z verzie 1.0', noStations: 'Žiadne stanice nie sú k dispozícii',
      classical: 'Klasická', electronic: 'Elektronická', latin: 'Latinská', reload: 'Znova načítať zoznam', clearSearches: 'Vymazať históriu', byName: 'Podľa názvu', byTag: 'Podľa štítku', meditation: 'Meditácia', christmas: 'Vianoce', search: 'Hľadať',
      near: 'V okolí', byLanguage: 'Podľa jazyka'
    },
    hu: {
      title: 'Highdrift', next: 'Következő videó', categories: 'Kategóriák', quality: 'Minőség', clock: 'Óra', on: 'Be', off: 'Ki',
      place: 'Hely neve', briefly: 'Néhány másodpercig', always: 'Mindig', no: 'Nem', sleep: 'Alvásidőzítő', never: 'Soha', language: 'Nyelv',
      about: 'Névjegy', exit: 'Kilépés', appVersion: 'Alkalmazás verziója', serviceVersion: 'Szolgáltatás verziója', noService: 'Nem fut',
      qualityInUse: 'Jelenlegi minőség', madeBy: 'Készítette', repeat: 'Videó ismétlése', website: 'Weboldal', support: 'Támogatás',
      offline: 'Nincs kapcsolat. Újrapróbálkozás…', length: 'Videó hossza', whole: 'Teljes', music: 'Zene', musicOff: 'Ki', loading: 'Betöltés…',
      favourite: 'Kedvenc', favourites: 'Kedvencek', earlier: 'Az 1.0-s verzióból', noStations: 'Nincs elérhető állomás', classical: 'Klasszikus',
      electronic: 'Elektronikus', latin: 'Latin', reload: 'Lista újratöltése', clearSearches: 'Előzmények törlése', byName: 'Név szerint', byTag: 'Címke szerint', meditation: 'Meditáció', christmas: 'Karácsony', search: 'Keresés',
      near: 'A közelemben', byLanguage: 'Nyelv szerint'
    },
    ro: {
      title: 'Highdrift', next: 'Videoclipul următor', categories: 'Categorii', quality: 'Calitate', clock: 'Ceas', on: 'Activat', off: 'Dezactivat',
      place: 'Numele locului', briefly: 'Câteva secunde', always: 'Întotdeauna', no: 'Nu', sleep: 'Temporizator oprire', never: 'Niciodată',
      language: 'Limbă', about: 'Despre', exit: 'Ieșire', appVersion: 'Versiunea aplicației', serviceVersion: 'Versiunea serviciului',
      noService: 'Nu rulează', qualityInUse: 'Calitate curentă', madeBy: 'Creat de', repeat: 'Repetă videoclipul', website: 'Site web',
      support: 'Susține', offline: 'Fără conexiune. Se reîncearcă…', length: 'Durata videoclipului', whole: 'Complet', music: 'Muzică',
      musicOff: 'Dezactivată', loading: 'Se încarcă…', favourite: 'Favorit', favourites: 'Favorite', earlier: 'Din versiunea 1.0',
      noStations: 'Niciun post disponibil', classical: 'Clasică', electronic: 'Electronică', latin: 'Latino', reload: 'Reîncarcă lista', clearSearches: 'Șterge istoricul', byName: 'După nume', byTag: 'După etichetă', meditation: 'Meditație', christmas: 'Crăciun', search: 'Căutare',
      near: 'În apropiere', byLanguage: 'După limbă'
    },
    hr: {
      title: 'Highdrift', next: 'Sljedeći video', categories: 'Kategorije', quality: 'Kvaliteta', clock: 'Sat', on: 'Uključeno', off: 'Isključeno',
      place: 'Naziv mjesta', briefly: 'Nekoliko sekundi', always: 'Uvijek', no: 'Ne', sleep: 'Samoisključivanje', never: 'Nikad', language: 'Jezik',
      about: 'O aplikaciji', exit: 'Izlaz', appVersion: 'Verzija aplikacije', serviceVersion: 'Verzija usluge', noService: 'Nije pokrenuta',
      qualityInUse: 'Trenutna kvaliteta', madeBy: 'Autor', repeat: 'Ponavljanje videa', website: 'Web-stranica', support: 'Podrži',
      offline: 'Nema internetske veze. Ponovni pokušaj…', length: 'Trajanje videa', whole: 'Cijeli', music: 'Glazba', musicOff: 'Isključeno',
      loading: 'Učitavanje…', favourite: 'Favorit', favourites: 'Favoriti', earlier: 'Iz verzije 1.0', noStations: 'Nema dostupnih postaja',
      classical: 'Klasična', electronic: 'Elektronička', latin: 'Latino', reload: 'Ponovno učitaj popis', clearSearches: 'Izbriši povijest', byName: 'Po nazivu', byTag: 'Po oznaci', meditation: 'Meditacija', christmas: 'Božić', search: 'Traži',
      near: 'U blizini', byLanguage: 'Po jeziku'
    },
    el: {
      title: 'Highdrift', next: 'Επόμενο βίντεο', categories: 'Κατηγορίες', quality: 'Ποιότητα', clock: 'Ρολόι', on: 'Ενεργό', off: 'Ανενεργό',
      place: 'Όνομα τοποθεσίας', briefly: 'Για λίγο', always: 'Πάντα', no: 'Όχι', sleep: 'Χρονοδιακόπτης ύπνου', never: 'Ποτέ', language: 'Γλώσσα',
      about: 'Πληροφορίες', exit: 'Έξοδος', appVersion: 'Έκδοση εφαρμογής', serviceVersion: 'Έκδοση υπηρεσίας', noService: 'Δεν εκτελείται',
      qualityInUse: 'Τρέχουσα ποιότητα', madeBy: 'Δημιουργός', repeat: 'Επανάληψη βίντεο', website: 'Ιστότοπος', support: 'Στήριξη',
      offline: 'Χωρίς σύνδεση. Νέα προσπάθεια…', length: 'Διάρκεια βίντεο', whole: 'Ολόκληρο', music: 'Μουσική', musicOff: 'Ανενεργή',
      loading: 'Φόρτωση…', favourite: 'Αγαπημένο', favourites: 'Αγαπημένα', earlier: 'Από την έκδοση 1.0',
      noStations: 'Δεν υπάρχουν διαθέσιμοι σταθμοί', classical: 'Κλασική', electronic: 'Ηλεκτρονική', latin: 'Λάτιν', reload: 'Επαναφόρτωση λίστας', clearSearches: 'Διαγραφή ιστορικού', byName: 'Κατά όνομα', byTag: 'Κατά ετικέτα', meditation: 'Διαλογισμός', christmas: 'Χριστούγεννα', search: 'Αναζήτηση',
      near: 'Κοντά μου', byLanguage: 'Κατά γλώσσα'
    },
    tr: {
      title: 'Highdrift', next: 'Sonraki video', categories: 'Kategoriler', quality: 'Kalite', clock: 'Saat', on: 'Açık', off: 'Kapalı',
      place: 'Yer adı', briefly: 'Birkaç saniye', always: 'Her zaman', no: 'Gösterme', sleep: 'Uyku zamanlayıcısı', never: 'Hiçbir zaman',
      language: 'Dil', about: 'Hakkında', exit: 'Çıkış', appVersion: 'Uygulama sürümü', serviceVersion: 'Hizmet sürümü', noService: 'Çalışmıyor',
      qualityInUse: 'Kullanılan kalite', madeBy: 'Geliştiren', repeat: 'Videoyu tekrarla', website: 'Web sitesi', support: 'Destek ol',
      offline: 'Bağlantı yok. Yeniden deneniyor…', length: 'Video süresi', whole: 'Tamamı', music: 'Müzik', musicOff: 'Kapalı',
      loading: 'Yükleniyor…', favourite: 'Favori', favourites: 'Favoriler', earlier: '1.0 sürümünden', noStations: 'Kullanılabilir istasyon yok',
      classical: 'Klasik', electronic: 'Elektronik', latin: 'Latin', reload: 'Listeyi yenile', clearSearches: 'Geçmişi temizle', byName: 'Ada göre', byTag: 'Etikete göre', meditation: 'Meditasyon', christmas: 'Noel', search: 'Ara',
      near: 'Yakınımda', byLanguage: 'Dile göre'
    },
    ru: {
      title: 'Highdrift', next: 'Следующее видео', categories: 'Категории', quality: 'Качество', clock: 'Часы', on: 'Включено', off: 'Выключено',
      place: 'Название места', briefly: 'Ненадолго', always: 'Всегда', no: 'Нет', sleep: 'Таймер сна', never: 'Никогда', language: 'Язык',
      about: 'О приложении', exit: 'Выход', appVersion: 'Версия приложения', serviceVersion: 'Версия службы', noService: 'Не запущена',
      qualityInUse: 'Текущее качество', madeBy: 'Автор', repeat: 'Повтор видео', website: 'Сайт', support: 'Поддержать',
      offline: 'Нет подключения. Повторная попытка…', length: 'Длина видео', whole: 'Полностью', music: 'Музыка', musicOff: 'Выключена',
      loading: 'Загрузка…', favourite: 'В избранном', favourites: 'Избранное', earlier: 'Из версии 1.0', noStations: 'Нет доступных станций',
      classical: 'Классика', electronic: 'Электроника', latin: 'Латино', reload: 'Обновить список', clearSearches: 'Очистить историю', byName: 'По названию', byTag: 'По тегу', meditation: 'Медитация', christmas: 'Рождество', search: 'Поиск',
      near: 'Рядом со мной', byLanguage: 'По языку'
    },
    uk: {
      title: 'Highdrift', next: 'Наступне відео', categories: 'Категорії', quality: 'Якість', clock: 'Годинник', on: 'Увімкнено', off: 'Вимкнено',
      place: 'Назва місця', briefly: 'Кілька секунд', always: 'Завжди', no: 'Ні', sleep: 'Таймер сну', never: 'Ніколи', language: 'Мова',
      about: 'Про програму', exit: 'Вихід', appVersion: 'Версія програми', serviceVersion: 'Версія служби', noService: 'Не запущена',
      qualityInUse: 'Поточна якість', madeBy: 'Автор', repeat: 'Повтор відео', website: 'Вебсайт', support: 'Підтримати',
      offline: 'Немає з’єднання. Повторна спроба…', length: 'Тривалість відео', whole: 'Повністю', music: 'Музика', musicOff: 'Вимкнено',
      loading: 'Завантаження…', favourite: 'В обраному', favourites: 'Обране', earlier: 'З версії 1.0', noStations: 'Немає доступних станцій',
      classical: 'Класика', electronic: 'Електроніка', latin: 'Латино', reload: 'Оновити список', clearSearches: 'Очистити історію', byName: 'За назвою', byTag: 'За тегом', meditation: 'Медитація', christmas: 'Різдво', search: 'Пошук',
      near: 'Поруч зі мною', byLanguage: 'За мовою'
    },
    he: {
      title: 'Highdrift', next: 'הסרטון הבא', categories: 'קטגוריות', quality: 'איכות', clock: 'שעון', on: 'פועל', off: 'כבוי', place: 'שם המקום',
      briefly: 'כמה שניות', always: 'תמיד', no: 'לא', sleep: 'טיימר שינה', never: 'אף פעם', language: 'שפה', about: 'אודות', exit: 'יציאה',
      appVersion: 'גרסת האפליקציה', serviceVersion: 'גרסת השירות', noService: 'לא פועל', qualityInUse: 'איכות בשימוש', madeBy: 'נוצר על ידי',
      repeat: 'חזרה על הסרטון', website: 'אתר', support: 'תמיכה ביוצר', offline: 'אין חיבור. מנסה שוב…', length: 'אורך הסרטון', whole: 'מלא',
      music: 'מוזיקה', musicOff: 'כבוי', loading: 'טוען…', favourite: 'מועדף', favourites: 'מועדפים', earlier: 'מגרסה 1.0',
      noStations: 'אין תחנות זמינות', classical: 'קלאסית', electronic: 'אלקטרונית', latin: 'לטינית', reload: 'טען מחדש את הרשימה', clearSearches: 'נקה היסטוריה', byName: 'לפי שם', byTag: 'לפי תגית', meditation: 'מדיטציה', christmas: 'חג המולד', search: 'חיפוש',
      near: 'קרוב אליי', byLanguage: 'לפי שפה'
    },
    ar: {
      title: 'Highdrift', next: 'الفيديو التالي', categories: 'الفئات', quality: 'الجودة', clock: 'الساعة', on: 'تشغيل', off: 'إيقاف',
      place: 'اسم المكان', briefly: 'بضع ثوانٍ', always: 'دائمًا', no: 'لا', sleep: 'مؤقت النوم', never: 'أبدًا', language: 'اللغة', about: 'حول',
      exit: 'خروج', appVersion: 'إصدار التطبيق', serviceVersion: 'إصدار الخدمة', noService: 'لا تعمل', qualityInUse: 'الجودة المستخدمة',
      madeBy: 'من تطوير', repeat: 'تكرار الفيديو', website: 'الموقع الإلكتروني', support: 'دعم المطوّر',
      offline: 'لا يوجد اتصال. جارٍ إعادة المحاولة…', length: 'مدة الفيديو', whole: 'كامل', music: 'الموسيقى', musicOff: 'إيقاف',
      loading: 'جارٍ التحميل…', favourite: 'مفضلة', favourites: 'المفضلة', earlier: 'من الإصدار 1.0', noStations: 'لا توجد محطات متاحة',
      classical: 'كلاسيكية', electronic: 'إلكترونية', latin: 'لاتينية', reload: 'إعادة تحميل القائمة', clearSearches: 'مسح السجل', byName: 'حسب الاسم', byTag: 'حسب الوسم', meditation: 'تأمل', christmas: 'عيد الميلاد', search: 'بحث',
      near: 'بالقرب مني', byLanguage: 'حسب اللغة'
    },
    hi: {
      title: 'Highdrift', next: 'अगला वीडियो', categories: 'श्रेणियाँ', quality: 'क्वालिटी', clock: 'घड़ी', on: 'चालू', off: 'बंद',
      place: 'जगह का नाम', briefly: 'कुछ सेकंड', always: 'हमेशा', no: 'नहीं', sleep: 'स्लीप टाइमर', never: 'कभी नहीं', language: 'भाषा',
      about: 'ऐप के बारे में', exit: 'बाहर निकलें', appVersion: 'ऐप वर्शन', serviceVersion: 'सर्विस वर्शन', noService: 'चालू नहीं है',
      qualityInUse: 'मौजूदा क्वालिटी', madeBy: 'निर्माता', repeat: 'वीडियो दोहराएँ', website: 'वेबसाइट', support: 'सहयोग करें',
      offline: 'कनेक्शन नहीं है। फिर से कोशिश हो रही है…', length: 'वीडियो की अवधि', whole: 'पूरा', music: 'संगीत', musicOff: 'बंद',
      loading: 'लोड हो रहा है…', favourite: 'पसंदीदा', favourites: 'पसंदीदा सूची', earlier: 'संस्करण 1.0 से', noStations: 'कोई स्टेशन उपलब्ध नहीं',
      classical: 'शास्त्रीय', electronic: 'इलेक्ट्रॉनिक', latin: 'लैटिन', reload: 'सूची फिर से लोड करें', clearSearches: 'इतिहास मिटाएँ', byName: 'नाम से', byTag: 'टैग से', meditation: 'ध्यान', christmas: 'क्रिसमस', search: 'खोजें',
      near: 'मेरे आस-पास', byLanguage: 'भाषा से'
    },
    th: {
      title: 'Highdrift', next: 'วิดีโอถัดไป', categories: 'หมวดหมู่', quality: 'คุณภาพ', clock: 'นาฬิกา', on: 'เปิด', off: 'ปิด',
      place: 'ชื่อสถานที่', briefly: 'ไม่กี่วินาที', always: 'ตลอดเวลา', no: 'ไม่แสดง', sleep: 'ตั้งเวลาปิด', never: 'ไม่เลย', language: 'ภาษา',
      about: 'เกี่ยวกับ', exit: 'ออก', appVersion: 'เวอร์ชันแอป', serviceVersion: 'เวอร์ชันบริการ', noService: 'ไม่ได้ทำงาน',
      qualityInUse: 'คุณภาพที่ใช้อยู่', madeBy: 'สร้างโดย', repeat: 'เล่นวิดีโอซ้ำ', website: 'เว็บไซต์', support: 'สนับสนุน',
      offline: 'ไม่มีการเชื่อมต่อ กำลังลองใหม่…', length: 'ความยาววิดีโอ', whole: 'เต็ม', music: 'เพลง', musicOff: 'ปิด', loading: 'กำลังโหลด…',
      favourite: 'สถานีโปรด', favourites: 'รายการโปรด', earlier: 'จากเวอร์ชัน 1.0', noStations: 'ไม่มีสถานีที่ใช้ได้', classical: 'คลาสสิก',
      electronic: 'อิเล็กทรอนิกส์', latin: 'ละติน', reload: 'โหลดรายการใหม่', clearSearches: 'ล้างประวัติ', byName: 'ตามชื่อ', byTag: 'ตามแท็ก', meditation: 'ทำสมาธิ', christmas: 'คริสต์มาส', search: 'ค้นหา',
      near: 'ใกล้ฉัน', byLanguage: 'ตามภาษา'
    },
    vi: {
      title: 'Highdrift', next: 'Video tiếp theo', categories: 'Danh mục', quality: 'Chất lượng', clock: 'Đồng hồ', on: 'Bật', off: 'Tắt',
      place: 'Tên địa điểm', briefly: 'Vài giây', always: 'Luôn luôn', no: 'Không', sleep: 'Hẹn giờ tắt', never: 'Không bao giờ',
      language: 'Ngôn ngữ', about: 'Giới thiệu', exit: 'Thoát', appVersion: 'Phiên bản ứng dụng', serviceVersion: 'Phiên bản dịch vụ',
      noService: 'Không hoạt động', qualityInUse: 'Chất lượng đang dùng', madeBy: 'Tác giả', repeat: 'Lặp lại video', website: 'Trang web',
      support: 'Ủng hộ', offline: 'Không có kết nối. Đang thử lại…', length: 'Thời lượng video', whole: 'Toàn bộ', music: 'Nhạc', musicOff: 'Tắt',
      loading: 'Đang tải…', favourite: 'Yêu thích', favourites: 'Danh sách yêu thích', earlier: 'Từ phiên bản 1.0', noStations: 'Không có đài nào',
      classical: 'Cổ điển', electronic: 'Điện tử', latin: 'Latin', reload: 'Tải lại danh sách', clearSearches: 'Xóa lịch sử', byName: 'Theo tên', byTag: 'Theo thẻ', meditation: 'Thiền', christmas: 'Giáng sinh', search: 'Tìm kiếm',
      near: 'Gần tôi', byLanguage: 'Theo ngôn ngữ'
    },
    id: {
      title: 'Highdrift', next: 'Video berikutnya', categories: 'Kategori', quality: 'Kualitas', clock: 'Jam', on: 'Nyala', off: 'Mati',
      place: 'Nama tempat', briefly: 'Beberapa detik', always: 'Selalu', no: 'Tidak', sleep: 'Timer tidur', never: 'Tidak pernah',
      language: 'Bahasa', about: 'Tentang', exit: 'Keluar', appVersion: 'Versi aplikasi', serviceVersion: 'Versi layanan',
      noService: 'Tidak berjalan', qualityInUse: 'Kualitas saat ini', madeBy: 'Dibuat oleh', repeat: 'Ulangi video', website: 'Situs web',
      support: 'Dukung', offline: 'Tidak ada koneksi. Mencoba lagi…', length: 'Durasi video', whole: 'Penuh', music: 'Musik', musicOff: 'Mati',
      loading: 'Memuat…', favourite: 'Favorit', favourites: 'Daftar favorit', earlier: 'Dari versi 1.0', noStations: 'Tidak ada stasiun tersedia',
      classical: 'Klasik', electronic: 'Elektronik', latin: 'Latin', reload: 'Muat ulang daftar', clearSearches: 'Hapus riwayat', byName: 'Menurut nama', byTag: 'Menurut tag', meditation: 'Meditasi', christmas: 'Natal', search: 'Cari',
      near: 'Di dekat saya', byLanguage: 'Menurut bahasa'
    },
    ms: {
      title: 'Highdrift', next: 'Video seterusnya', categories: 'Kategori', quality: 'Kualiti', clock: 'Jam', on: 'Hidup', off: 'Mati',
      place: 'Nama tempat', briefly: 'Beberapa saat', always: 'Sentiasa', no: 'Tidak', sleep: 'Pemasa tidur', never: 'Tidak pernah',
      language: 'Bahasa', about: 'Perihal', exit: 'Keluar', appVersion: 'Versi aplikasi', serviceVersion: 'Versi perkhidmatan',
      noService: 'Tidak berjalan', qualityInUse: 'Kualiti semasa', madeBy: 'Dicipta oleh', repeat: 'Ulang video', website: 'Laman web',
      support: 'Sokong', offline: 'Tiada sambungan. Mencuba semula…', length: 'Tempoh video', whole: 'Penuh', music: 'Muzik', musicOff: 'Mati',
      loading: 'Memuatkan…', favourite: 'Kegemaran', favourites: 'Senarai kegemaran', earlier: 'Daripada versi 1.0', noStations: 'Tiada stesen tersedia',
      classical: 'Klasik', electronic: 'Elektronik', latin: 'Latin', reload: 'Muat semula senarai', clearSearches: 'Padam sejarah', byName: 'Mengikut nama', byTag: 'Mengikut tag', meditation: 'Meditasi', christmas: 'Krismas', search: 'Cari',
      near: 'Berdekatan saya', byLanguage: 'Mengikut bahasa'
    },
    ja: {
      title: 'Highdrift', next: '次のビデオ', categories: 'カテゴリ', quality: '画質', clock: '時計', on: 'オン', off: 'オフ', place: '場所の名前', briefly: '数秒間',
      always: '常に表示', no: '表示しない', sleep: 'スリープタイマー', never: 'なし', language: '言語', about: 'このアプリについて', exit: '終了', appVersion: 'アプリのバージョン',
      serviceVersion: 'サービスのバージョン', noService: '停止中', qualityInUse: '使用中の画質', madeBy: '作者', repeat: 'リピート再生', website: 'ウェブサイト', support: '支援',
      offline: '接続できません。再試行中…', length: '再生時間', whole: '全編', music: '音楽', musicOff: 'オフ', loading: '読み込み中…', favourite: 'お気に入り',
      favourites: 'お気に入り一覧', earlier: 'バージョン1.0の局', noStations: '利用できる局がありません', classical: 'クラシック', electronic: 'エレクトロニック', latin: 'ラテン', reload: 'リストを再読み込み', clearSearches: '履歴を消去', byName: '名前で', byTag: 'タグで', meditation: '瞑想', christmas: 'クリスマス', search: '検索',
      near: '近くのラジオ', byLanguage: '言語で'
    },
    ko: {
      title: 'Highdrift', next: '다음 동영상', categories: '카테고리', quality: '화질', clock: '시계', on: '켬', off: '끔', place: '장소 이름', briefly: '몇 초간',
      always: '항상', no: '표시 안 함', sleep: '취침 예약', never: '사용 안 함', language: '언어', about: '앱 정보', exit: '종료', appVersion: '앱 버전',
      serviceVersion: '서비스 버전', noService: '실행 중 아님', qualityInUse: '사용 중인 화질', madeBy: '제작자', repeat: '동영상 반복', website: '웹사이트', support: '후원',
      offline: '연결 없음. 다시 시도 중…', length: '동영상 길이', whole: '전체', music: '음악', musicOff: '끔', loading: '불러오는 중…', favourite: '즐겨찾기',
      favourites: '즐겨찾기 목록', earlier: '버전 1.0의 방송국', noStations: '이용 가능한 방송국이 없습니다', classical: '클래식', electronic: '일렉트로닉', latin: '라틴', reload: '목록 새로 고침', clearSearches: '기록 지우기', byName: '이름으로', byTag: '태그로', meditation: '명상', christmas: '크리스마스', search: '검색',
      near: '내 주변', byLanguage: '언어로'
    },
    'zh-CN': {
      title: 'Highdrift', next: '下一个视频', categories: '分类', quality: '画质', clock: '时钟', on: '开', off: '关', place: '地点名称', briefly: '几秒钟',
      always: '始终', no: '不显示', sleep: '睡眠定时', never: '永不', language: '语言', about: '关于', exit: '退出', appVersion: '应用版本', serviceVersion: '服务版本',
      noService: '未运行', qualityInUse: '当前画质', madeBy: '作者', repeat: '重复播放', website: '网站', support: '支持作者', offline: '无网络连接。正在重试…', length: '视频时长',
      whole: '完整', music: '音乐', musicOff: '关', loading: '正在加载…', favourite: '收藏', favourites: '收藏列表', earlier: '1.0 版的电台', noStations: '没有可用的电台',
      classical: '古典', electronic: '电子', latin: '拉丁', reload: '重新加载列表', clearSearches: '清除历史记录', byName: '按名称', byTag: '按标签', meditation: '冥想', christmas: '圣诞', search: '搜索',
      near: '附近电台', byLanguage: '按语言'
    },
    'zh-TW': {
      title: 'Highdrift', next: '下一部影片', categories: '類別', quality: '畫質', clock: '時鐘', on: '開啟', off: '關閉', place: '地點名稱', briefly: '幾秒鐘',
      always: '一律顯示', no: '不顯示', sleep: '睡眠計時器', never: '永不', language: '語言', about: '關於', exit: '結束', appVersion: '應用程式版本', serviceVersion: '服務版本',
      noService: '未執行', qualityInUse: '目前畫質', madeBy: '作者', repeat: '重複播放', website: '網站', support: '贊助作者', offline: '沒有連線。正在重試…', length: '影片長度',
      whole: '完整', music: '音樂', musicOff: '關閉', loading: '載入中…', favourite: '收藏', favourites: '收藏清單', earlier: '1.0 版的電台', noStations: '沒有可用的電台',
      classical: '古典', electronic: '電子', latin: '拉丁', reload: '重新載入清單', clearSearches: '清除紀錄', byName: '依名稱', byTag: '依標籤', meditation: '冥想', christmas: '聖誕', search: '搜尋',
      near: '附近電台', byLanguage: '依語言'
    },
    'zh-HK': {
      title: 'Highdrift', next: '下一段影片', categories: '類別', quality: '畫質', clock: '時鐘', on: '開啟', off: '關閉', place: '地點名稱', briefly: '數秒',
      always: '一律顯示', no: '不顯示', sleep: '睡眠定時器', never: '永不', language: '語言', about: '關於', exit: '離開', appVersion: '應用程式版本', serviceVersion: '服務版本',
      noService: '未執行', qualityInUse: '現時畫質', madeBy: '作者', repeat: '重複播放', website: '網站', support: '支持作者', offline: '沒有連線。正在重試…', length: '影片長度',
      whole: '完整', music: '音樂', musicOff: '關閉', loading: '正在載入…', favourite: '收藏', favourites: '收藏清單', earlier: '1.0 版的電台', noStations: '沒有可用的電台',
      classical: '古典', electronic: '電子', latin: '拉丁', reload: '重新載入清單', clearSearches: '清除紀錄', byName: '依名稱', byTag: '依標籤', meditation: '冥想', christmas: '聖誕', search: '搜尋',
      near: '附近電台', byLanguage: '依語言'
    }
  };

  // The languages in the order of the menu, each with its own name. The id is
  // also what the relay is asked for. Three of them share the words of another.
  var LANGUAGES = [
    { id: 'en', name: 'English' }, { id: 'en-GB', name: 'English (UK)' }, { id: 'en-AU', name: 'English (Australia)' },
    { id: 'es', name: 'Español (Latinoamérica)' }, { id: 'es-ES', name: 'Español (España)' },
    { id: 'pt', name: 'Português (Brasil)' }, { id: 'pt-PT', name: 'Português (Portugal)' },
    { id: 'fr', name: 'Français' }, { id: 'fr-CA', name: 'Français (Canada)' },
    { id: 'de', name: 'Deutsch' }, { id: 'it', name: 'Italiano' }, { id: 'nl', name: 'Nederlands' }, { id: 'ca', name: 'Català' },
    { id: 'da', name: 'Dansk' }, { id: 'no', name: 'Norsk' }, { id: 'sv', name: 'Svenska' }, { id: 'fi', name: 'Suomi' },
    { id: 'pl', name: 'Polski' }, { id: 'cs', name: 'Čeština' }, { id: 'sk', name: 'Slovenčina' }, { id: 'hu', name: 'Magyar' },
    { id: 'ro', name: 'Română' }, { id: 'hr', name: 'Hrvatski' }, { id: 'el', name: 'Ελληνικά' }, { id: 'tr', name: 'Türkçe' },
    { id: 'ru', name: 'Русский' }, { id: 'uk', name: 'Українська' },
    { id: 'he', name: 'עברית', rtl: true }, { id: 'ar', name: 'العربية', rtl: true },
    { id: 'hi', name: 'हिन्दी' }, { id: 'th', name: 'ไทย' }, { id: 'vi', name: 'Tiếng Việt' },
    { id: 'id', name: 'Bahasa Indonesia' }, { id: 'ms', name: 'Bahasa Melayu' },
    { id: 'ja', name: '日本語' }, { id: 'ko', name: '한국어' },
    { id: 'zh-CN', name: '简体中文' }, { id: 'zh-TW', name: '繁體中文（台灣）' }, { id: 'zh-HK', name: '繁體中文（香港）' }
  ];
  // Codes a TV may give for a language the app lists under another one.
  var ALSO = { nb: 'no', nn: 'no', iw: 'he', 'in': 'id' };

  function has(id) {
    return LANGUAGES.some(function (language) { return language.id === id; });
  }

  // The language a regional one takes its words from: fr-CA from fr.
  function parent(language) { return String(language || '').split('-')[0]; }

  // The app's language closest to the one the TV speaks; English when there is none.
  function languageFor(tvLanguage) {
    var parts = String(tvLanguage || '').replace(/_/g, '-').split('-');
    var spoken = parts[0].toLowerCase();
    spoken = ALSO[spoken] || spoken;
    var rest = parts.slice(1).join('-').toUpperCase();
    if (spoken === 'zh') {
      if (/(^|-)(HK|MO)$/.test(rest)) return 'zh-HK';
      return /(^|-)TW$/.test(rest) || /^HANT/.test(rest) ? 'zh-TW' : 'zh-CN';
    }
    var region = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';
    if (region && has(spoken + '-' + region)) return spoken + '-' + region;
    return has(spoken) ? spoken : 'en';
  }

  root.TEXTS = TEXTS;
  root.LANGUAGES = LANGUAGES;
  root.languageFor = languageFor;
  root.languageParent = parent;
  root.text = function (language, key) {
    var table = TEXTS[language] || TEXTS[parent(language)] || TEXTS.en;
    return table[key] || TEXTS.en[key] || key;
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
