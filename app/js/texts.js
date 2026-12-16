// Every word the app shows, in English and Spanish.
(function (root) {
  var TEXTS = {
    en: {
      title: 'Highdrift', next: 'Next video', hide: 'Don’t show this video', categories: 'Categories',
      quality: 'Quality', qualityAuto: 'Automatic', qualityHd: 'Normal', clock: 'Clock', on: 'On', off: 'Off',
      place: 'Place name', yes: 'Yes', no: 'No', sleep: 'Sleep timer', never: 'Never', language: 'Language',
      showHidden: 'Show hidden', about: 'About', exit: 'Exit', appVersion: 'App version',
      serviceVersion: 'Service version', noService: 'Not running', qualityInUse: 'Quality in use',
      offline: 'No connection. Retrying…'
    },
    es: {
      title: 'Highdrift', next: 'Siguiente video', hide: 'No mostrar este video', categories: 'Categorías',
      quality: 'Calidad', qualityAuto: 'Automática', qualityHd: 'Normal', clock: 'Reloj', on: 'Encendido',
      off: 'Apagado', place: 'Nombre del lugar', yes: 'Sí', no: 'No', sleep: 'Temporizador', never: 'Nunca',
      language: 'Idioma', showHidden: 'Mostrar ocultos', about: 'Acerca de', exit: 'Salir',
      appVersion: 'Versión de la app', serviceVersion: 'Versión del servicio', noService: 'Sin servicio',
      qualityInUse: 'Calidad en uso', offline: 'Sin conexión. Reintentando…'
    }
  };

  root.TEXTS = TEXTS;
  root.text = function (language, key) {
    var table = TEXTS[language] || TEXTS.en;
    return table[key] || TEXTS.en[key] || key;
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
