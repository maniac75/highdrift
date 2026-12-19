// Every word the app shows, in six languages.
(function (root) {
  var TEXTS = {
    en: {
      title: 'Highdrift', next: 'Next video', categories: 'Categories',
      quality: 'Quality', qualityAuto: 'Automatic', qualityHd: 'Normal', clock: 'Clock', on: 'On', off: 'Off',
      place: 'Place name', briefly: 'A few seconds', always: 'Always', no: 'No', sleep: 'Sleep timer', never: 'Never', language: 'Language',
      about: 'About', exit: 'Exit', appVersion: 'App version',
      serviceVersion: 'Service version', noService: 'Not running', qualityInUse: 'Quality in use', madeBy: 'Made by', repeat: 'Repeat video', website: 'Website', support: 'Support',
      offline: 'No connection. Retrying…', length: 'Video length', whole: 'Full', music: 'Music',
      musicOff: 'Off', loading: 'Loading…'
    },
    es: {
      title: 'Highdrift', next: 'Siguiente video', categories: 'Categorías',
      quality: 'Calidad', qualityAuto: 'Automática', qualityHd: 'Normal', clock: 'Reloj', on: 'Encendido',
      off: 'Apagado', place: 'Nombre del lugar', briefly: 'Unos segundos', always: 'Siempre', no: 'No', sleep: 'Temporizador', never: 'Nunca',
      language: 'Idioma', about: 'Acerca de', exit: 'Salir',
      appVersion: 'Versión de la app', serviceVersion: 'Versión del servicio', noService: 'Sin servicio',
      qualityInUse: 'Calidad en uso', madeBy: 'Creada por', repeat: 'Repetir video', website: 'Web', support: 'Apoya', offline: 'Sin conexión. Reintentando…',
      length: 'Duración del video', whole: 'Completo', music: 'Música', musicOff: 'Apagada', loading: 'Cargando…'
    },
    pt: {
      title: 'Highdrift', next: 'Próximo vídeo', categories: 'Categorias',
      quality: 'Qualidade', qualityAuto: 'Automática', qualityHd: 'Normal', clock: 'Relógio', on: 'Ligado',
      off: 'Desligado', place: 'Nome do lugar', briefly: 'Alguns segundos', always: 'Sempre', no: 'Não', sleep: 'Desligar em', never: 'Nunca',
      language: 'Idioma', about: 'Sobre', exit: 'Sair',
      appVersion: 'Versão do app', serviceVersion: 'Versão do serviço', noService: 'Sem serviço',
      qualityInUse: 'Qualidade em uso', madeBy: 'Criado por', repeat: 'Repetir vídeo', website: 'Site', support: 'Apoie', offline: 'Sem conexão. Tentando de novo…',
      length: 'Duração do vídeo', whole: 'Completo', music: 'Música', musicOff: 'Desligada', loading: 'Carregando…'
    },
    fr: {
      title: 'Highdrift', next: 'Vidéo suivante', categories: 'Catégories',
      quality: 'Qualité', qualityAuto: 'Automatique', qualityHd: 'Normale', clock: 'Horloge', on: 'Activée',
      off: 'Désactivée', place: 'Nom du lieu', briefly: 'Quelques secondes', always: 'Toujours', no: 'Non', sleep: 'Arrêt automatique', never: 'Jamais',
      language: 'Langue', about: 'À propos', exit: 'Quitter',
      appVersion: 'Version de l’app', serviceVersion: 'Version du service', noService: 'Inactif',
      qualityInUse: 'Qualité utilisée', madeBy: 'Créée par', repeat: 'Répéter la vidéo', website: 'Site web', support: 'Soutenir', offline: 'Pas de connexion. Nouvel essai…',
      length: 'Durée des vidéos', whole: 'Complète', music: 'Musique', musicOff: 'Désactivée', loading: 'Chargement…'
    },
    de: {
      title: 'Highdrift', next: 'Nächstes Video', categories: 'Kategorien',
      quality: 'Qualität', qualityAuto: 'Automatisch', qualityHd: 'Normal', clock: 'Uhr', on: 'Ein', off: 'Aus',
      place: 'Ortsname', briefly: 'Einige Sekunden', always: 'Immer', no: 'Nein', sleep: 'Sleep-Timer', never: 'Nie', language: 'Sprache',
      about: 'Info', exit: 'Beenden', appVersion: 'App-Version',
      serviceVersion: 'Dienstversion', noService: 'Nicht aktiv', qualityInUse: 'Aktuelle Qualität', madeBy: 'Erstellt von', repeat: 'Video wiederholen', website: 'Website', support: 'Spenden',
      offline: 'Keine Verbindung. Neuer Versuch…',
      length: 'Videodauer', whole: 'Vollständig', music: 'Musik', musicOff: 'Aus', loading: 'Wird geladen…'
    },
    it: {
      title: 'Highdrift', next: 'Video successivo', categories: 'Categorie',
      quality: 'Qualità', qualityAuto: 'Automatica', qualityHd: 'Normale', clock: 'Orologio', on: 'Attivato',
      off: 'Disattivato', place: 'Nome del luogo', briefly: 'Pochi secondi', always: 'Sempre', no: 'No', sleep: 'Spegnimento', never: 'Mai',
      language: 'Lingua', about: 'Informazioni', exit: 'Esci',
      appVersion: 'Versione dell’app', serviceVersion: 'Versione del servizio', noService: 'Non attivo',
      qualityInUse: 'Qualità in uso', madeBy: 'Creata da', repeat: 'Ripeti video', website: 'Sito web', support: 'Sostieni', offline: 'Nessuna connessione. Nuovo tentativo…',
      length: 'Durata del video', whole: 'Intero', music: 'Musica', musicOff: 'Disattivata', loading: 'Caricamento…'
    }
  };

  root.TEXTS = TEXTS;
  root.text = function (language, key) {
    var table = TEXTS[language] || TEXTS.en;
    return table[key] || TEXTS.en[key] || key;
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
