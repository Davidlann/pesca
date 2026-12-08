export interface GlossaryTerm {
  id: string;
  term: string;
  shortTitle: string;
  category: 'categorias' | 'modalidades' | 'permisos' | 'cebos';
  regions: string;
  summary: string;
  details: string;
  tip: string;
}

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    id: 'TRUCHERO',
    term: 'Aguas Trucheras',
    shortTitle: 'Tramo declarado truchero',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Tramos fluviales y embalses habitados por trucha común (Salmo trutta) sujetos a la Orden de Vedas anual.',
    details:
      'En aguas trucheras las fechas de apertura y cierre son mucho más estrictas que en aguas ciprinícolas, existen limitaciones de cebos (frecuente prohibición de cebo natural o muerte), tallas mínimas específicas y días inhábiles semanales.',
    tip: 'Aunque vayas a pescar otra especie en un río truchero, aplican las vedas y prohibiciones de cebos de aguas trucheras.',
  },
  {
    id: 'EDS',
    term: 'EDS · Escenario Deportivo Social',
    shortTitle: 'Escenario Deportivo Social',
    category: 'categorias',
    regions: 'Castilla y León, Navarra (EDP), CLM',
    summary: 'Tramo reservado prioritariamente para competiciones, entrenamientos federados y eventos sociales, abierto al resto de pescadores cuando no hay evento.',
    details:
      'En Castilla y León casi todos los EDS son de pesca sin muerte y requieren solicitar un permiso gratuito de control (pase de control / reserva) para el día concreto, siempre que no coincida con un campeonato oficial.',
    tip: 'Antes de ir a un EDS en fin de semana, comprueba en el portal autonómico que no haya concurso federado reservado ese día.',
  },
  {
    id: 'TPC',
    term: 'TPC · Tramo de Pesca Controlada',
    shortTitle: 'Tramo de Pesca Controlada (Madrid)',
    category: 'categorias',
    regions: 'Comunidad de Madrid (Anexo III)',
    summary: 'Tramo regulado con permiso personal gratuito para controlar la presión pesquera, hacer seguimiento de poblaciones o controlar especies invasoras.',
    details:
      'En la Comunidad de Madrid es obligatorio obtener el permiso gratuito (a través de la Consejería) antes de pescar y devolver inmediatamente todas las capturas de especies autóctonas. Además, el pescador queda obligado a comunicar los resultados de capturas a la entidad gestora.',
    tip: 'Aunque el permiso es gratuito, pescar en un TPC sin haberlo sacado antes es sancionable.',
  },
  {
    id: 'TPE',
    term: 'TPE · Tramo de Pesca Experimental',
    shortTitle: 'Tramo de Pesca Experimental (Madrid)',
    category: 'categorias',
    regions: 'Comunidad de Madrid (Anexo IV)',
    summary: 'Tramo de seguimiento científico con permiso personal gratuito, captura y suelta obligatoria y días de pesca muy restringidos.',
    details:
      'Por ejemplo, en el río Lozoya (TPE I Riosequillo / Puentes Viejas) y Madarquillos (TPE II) solo se puede pescar martes, miércoles y sábados, con mosca artificial o señuelos de una sola postura sin muerte, y es obligatorio remitir los resultados de capturas.',
    tip: 'Revisa muy bien los días hábiles del TPE concreto: suelen tener cupos de 1 a 4 permisos diarios y calendarios distintos al resto del río.',
  },
  {
    id: 'AREC',
    term: 'AREC · Agua en Régimen Especial Controlado',
    shortTitle: 'Régimen Especial con Extracción Controlada',
    category: 'categorias',
    regions: 'Castilla y León',
    summary: 'Tramo libre con cupo máximo de pescadores al día (pase de control gratuito) y días que alternan captura y suelta con extracción limitada.',
    details:
      'A diferencia de un coto tradicional, no suele tener tasa económica, pero exige obtener un pase de control nominal y gratuito para no superar el aforo diario del río. Muchos AREC permiten extracción unos días (ej. M, X, V) y solo sin muerte otros.',
    tip: 'Mira siempre en la ficha si el día que vas toca "Sin muerte" o "Con muerte" y saca el pase gratuito con antelación.',
  },
  {
    id: 'ARE',
    term: 'ARE · Agua en Régimen Especial',
    shortTitle: 'Aguas en Régimen Especial',
    category: 'categorias',
    regions: 'Castilla y León, Navarra, Aragón',
    summary: 'Aguas libres con normativa particular distinta al régimen general (por ejemplo, prórroga sin muerte en otoño o cebo restringido), sin requerir pase diario.',
    details:
      'Se pescan solo con la licencia autonómica (o interautonómica donde aplique), pero con fechas, cebos o modalidades adaptadas a la conservación de ese río concreto.',
    tip: 'Muy útiles al final del verano y principio del otoño porque suelen prorrogar la temporada sin muerte hasta octubre.',
  },
  {
    id: 'AAL',
    term: 'AAL · Aguas de Acceso Libre',
    shortTitle: 'Tramo libre general',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Tramos públicos donde basta con tener la licencia de pesca en vigor de la comunidad autónoma, sin permiso ni pase diario.',
    details:
      'Siguen las fechas generales de apertura y cierre de la comunidad (o de su zona norte/sur o baja/alta montaña). En buena parte de España las aguas libres trucheras son actualmente sin muerte.',
    tip: 'Revisa siempre si hay días inhábiles (como lunes o jueves en Galicia, Asturias, Cantabria o Madrid).',
  },
  {
    id: 'AAL_E',
    term: 'AAL_E · Libre con Excepción de Fechas',
    shortTitle: 'Aguas libres con calendario propio',
    category: 'categorias',
    regions: 'Castilla y León',
    summary: 'Tramos de acceso libre que abren o cierran en fechas distintas al periodo general de su provincia.',
    details:
      'Suelen ser ríos regulados por embalses (aguas abajo de presas, como el Tormes o el Porma) o cabeceras de alta montaña cuya temporada se retrasa o se alarga sin muerte hasta octubre.',
    tip: 'Son los mejores tramos para pescar en agosto, septiembre u octubre cuando el resto de ríos libres ya han cerrado.',
  },
  {
    id: 'AT_BM',
    term: 'AT-BM · Aguas Trucheras de Baja Montaña',
    shortTitle: 'Tramo libre truchero en Castilla-La Mancha',
    category: 'categorias',
    regions: 'Castilla-La Mancha',
    summary: 'Designación oficial en Castilla-La Mancha para aguas libres trucheras de baja montaña (equivalente en acceso a un AAL de CyL).',
    details:
      'No requiere permiso diario ni coto: basta con la licencia de pesca de Castilla-La Mancha o la Licencia Interautonómica. Según la Orden 20/2026, abre del 1 de abril al 30 de septiembre y es exclusivamente sin muerte (captura y suelta). Si un Coto Especial o Vedado solapa un sector del mismo río, prevalece el coto o vedado.',
    tip: 'Si ves "AT-BM" en el mapa, es un tramo libre truchero de CLM, salvo en los sectores señalizados como Coto Especial (CE) o Vedado.',
  },
  {
    id: 'AT_AM',
    term: 'AT-AM · Aguas Trucheras de Alta Montaña',
    shortTitle: 'Tramo libre truchero de cabecera en CLM',
    category: 'categorias',
    regions: 'Castilla-La Mancha',
    summary: 'Aguas libres trucheras de alta montaña en Castilla-La Mancha, con apertura más tardía para proteger la freza.',
    details:
      'Acceso libre solo con licencia de CLM o Licencia Interautonómica y captura y suelta obligatoria. Según la Orden 20/2026, el periodo hábil general es del 1 de mayo al 15 de octubre. Donde coincida con un Coto Especial o Vedado, prevalece esa regulación específica.',
    tip: 'Es muy habitual en las cabeceras del Tajo, Cabrillas, Júcar o Mundo en Guadalajara, Cuenca y Albacete.',
  },
  {
    id: 'CE',
    term: 'CE · Coto Especial (CLM)',
    shortTitle: 'Coto truchero regulado en Castilla-La Mancha',
    category: 'categorias',
    regions: 'Castilla-La Mancha',
    summary: 'Coto truchero regulado con permiso diario y calendario propio (por ejemplo Peralejos superior e inferior o Poveda de la Sierra en el Tajo).',
    details:
      'Aunque discurren por ríos declarados aguas trucheras (AT-BM / AT-AM), los Cotos Especiales tienen su propia normativa de fechas, días hábiles, cebos y cupo de permisos diarios, prevaleciendo sobre la regulación libre del tramo general.',
    tip: 'Para pescar dentro de un Coto Especial en CLM necesitas permiso de coto expedido por la JCCM además de la licencia.',
  },
  {
    id: 'TPS',
    term: 'TPS · Tramo de Pesca Sin Muerte',
    shortTitle: 'Tramo libre ciprinícola sin muerte (CLM)',
    category: 'categorias',
    regions: 'Castilla-La Mancha',
    summary: 'Tramos libres de aguas no trucheras en Castilla-La Mancha donde es obligatoria la captura y suelta.',
    details:
      'Son aguas de acceso libre con licencia de CLM o Interautonómica, centradas en ciprínidos y otras especies autorizadas fuera de las aguas trucheras.',
    tip: 'Consulta los límites exactos en la ficha antes de iniciar la jornada.',
  },
  {
    id: 'APP',
    term: 'APP · Aguas de Pesca Privadas',
    shortTitle: 'Tramo privado con autorización del titular',
    category: 'categorias',
    regions: 'Castilla y León, Navarra',
    summary: 'Aguas de titularidad o aprovechamiento privado en las que no basta la licencia pública.',
    details:
      'Para pescar en un tramo APP es imprescindible contar con autorización expresa de su titular o entidad gestora, además de la licencia autonómica correspondiente.',
    tip: 'Respeta siempre la señalización de aguas privadas para evitar sanciones.',
  },
  {
    id: 'COTO',
    term: 'Coto de Pesca (Tradicional / Extractivo)',
    shortTitle: 'Coto regulado con permiso diario',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Tramo acotado con número limitado de pescadores por día mediante permiso nominativo de pago.',
    details:
      'Pueden ser exclusivamente de captura y suelta, exclusivamente con muerte, o mixtos (unos días de la semana con extracción y otros sin muerte). Suelen adjudicarse por sorteo anual o venta directa de sobrantes.',
    tip: 'Lleva el permiso impreso o en el móvil junto con tu licencia y DNI.',
  },
  {
    id: 'COTO_SM',
    term: 'Coto Sin Muerte',
    shortTitle: 'Coto exclusivo de captura y suelta',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Coto de alta calidad donde es obligatorio devolver vivas todas las capturas con el menor daño posible.',
    details:
      'Exige anzuelo único sin arponcillo (muerte aplastada o limada) y cebos artificiales (mosca, cucharilla o señuelo). Suele tener temporadas más largas que los cotos extractivos.',
    tip: 'Asegúrate de aplastar bien la muerte de todos los anzuelos antes de entrar al tramo.',
  },
  {
    id: 'COTO_INTENSIVO',
    term: 'Coto Intensivo / Repoblación Sostenida',
    shortTitle: 'Coto con sueltas periódicas',
    category: 'categorias',
    regions: 'CLM, Navarra, Aragón, Madrid, Cataluña',
    summary: 'Tramo o embalse gestionado con sueltas periódicas de trucha arcoíris u otras especies, con temporadas muy amplias.',
    details:
      'Permiten pescar durante muchos meses (incluso en otoño e invierno en varias comunidades) bajo permiso diario y cupos específicos.',
    tip: 'Buena opción en los meses fríos cuando la trucha común está vedada.',
  },
  {
    id: 'ZPC',
    term: 'ZPC · Zona de Pesca Controlada',
    shortTitle: 'Equivalente a coto en Cataluña',
    category: 'categorias',
    regions: 'Cataluña',
    summary: 'Denominación oficial en Cataluña para los tramos regulados que requieren un permiso diario además de la licencia.',
    details:
      'Existen ZPC de salmónidos sin muerte, con muerte, intensivas y de ciprínidos. En muchas ZPC catalanas el permiso diario se tramita online al instante desde el móvil.',
    tip: 'En Cataluña las zonas libres sin muerte (LSM) no necesitan permiso diario, solo la licencia catalana.',
  },
  {
    id: 'LSM',
    term: 'Zona Libre Sin Muerte',
    shortTitle: 'Acceso libre solo captura y suelta',
    category: 'categorias',
    regions: 'Cataluña, Aragón, Galicia, CyL, CLM',
    summary: 'Tramo abierto solo con licencia autonómica donde está prohibido sacrificar o retener peces.',
    details:
      'Es la modalidad más extendida para proteger la trucha común autóctona. Solo se permiten cebos artificiales con anzuelo único sin arponcillo.',
    tip: 'Moja siempre las manos antes de tocar la trucha y usa sacadera de malla fina sin nudos.',
  },
  {
    id: 'REFUGIO',
    term: 'Refugio de Pesca',
    shortTitle: 'Zona protegida · Pesca prohibida',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Tramo o arroyo de cría y reserva genética donde está totalmente prohibida la pesca todo el año.',
    details:
      'Suelen ubicarse en cabeceras, gargantas de freza o tramos de recuperación poblacional. Pescar dentro de un refugio constituye infracción grave.',
    tip: 'Fíjate bien en los carteles de límite superior e inferior para no invadir un refugio por error.',
  },
  {
    id: 'VEDADO',
    term: 'Tramo Vedado',
    shortTitle: 'Pesca prohibida temporal o permanente',
    category: 'categorias',
    regions: 'Toda España',
    summary: 'Tramo cerrado completamente a la pesca durante toda la campaña vigente.',
    details:
      'Incluye tramos afectados por obras, sequías, incendios o protección especial de fauna.',
    tip: 'Activa el filtro "Ocultar vedados" cuando busques sitios para pescar, pero revísalos si vas cerca de límites.',
  },
  {
    id: 'SIN_MUERTE',
    term: 'Pesca Sin Muerte (Captura y Suelta)',
    shortTitle: 'Devolución obligatoria de todas las capturas',
    category: 'modalidades',
    regions: 'Toda España',
    summary: 'Modalidad en la que todas las truchas capturadas deben devolverse al agua inmediatamente con vida.',
    details:
      'Obliga casi siempre a usar cebos artificiales (mosca o señuelo) con un único anzuelo desprovisto de arponcillo. Prohibido usar cebo natural o llevar peces vivos/muertos en la cesta.',
    tip: 'En muchos ríos donde se permite extracción un día, los jueves o los lunes pasan a ser exclusivamente sin muerte.',
  },
  {
    id: 'CON_MUERTE',
    term: 'Pesca Extractiva (Con Muerte)',
    shortTitle: 'Se permite sacrificar hasta el cupo',
    category: 'modalidades',
    regions: 'Toda España',
    summary: 'Modalidad que permite retener capturas que superen la talla mínima hasta alcanzar el cupo diario fijado.',
    details:
      'Cada tramo fija talla mínima (habitualmente 19–23 cm según río y CCAA) y cupo (ej. 2, 3 o 4 truchas). Una vez alcanzado el cupo se debe cesar la pesca o seguir solo si la norma lo autoriza.',
    tip: 'En comunidades como Andalucía, Castilla-La Mancha o aguas libres de Madrid la trucha común está prohibida con muerte.',
  },
  {
    id: 'MIXTO',
    term: 'Régimen Mixto',
    shortTitle: 'Días sin muerte y días con muerte',
    category: 'modalidades',
    regions: 'Castilla y León, Galicia, Aragón',
    summary: 'Tramo que combina días semanales solo sin muerte y otros días con extracción autorizada (o dos periodos distintos en el año).',
    details:
      'Ejemplo clásico: en muchos cotos y AREC de CyL, martes y viernes son con muerte, y lunes, jueves, sábados y domingos sin muerte. O en Aragón/Asturias, verano extractivo y otoño sin muerte.',
    tip: 'Comprueba siempre la pestaña del día exacto en que vas a ir: un mismo río cambia de reglas según el día de la semana.',
  },
  {
    id: 'DIAS_INHABILES',
    term: 'Días Inhábiles (Descanso del Río)',
    shortTitle: 'Días de la semana en que no se puede pescar',
    category: 'modalidades',
    regions: 'Asturias, Galicia, Cantabria, Aragón, Madrid, La Rioja, Navarra',
    summary: 'Días semanales en los que está prohibido pescar aunque estemos dentro del periodo hábil de temporada.',
    details:
      'Ejemplos 2026: Asturias y Cantabria (lunes y jueves), Galicia y La Rioja (lunes), Aragón extractivo (miércoles y jueves), Madrid truchero (jueves). Casi siempre, si un día inhábil coincide con festivo nacional o autonómico, pasa a ser hábil.',
    tip: 'PescaMapa marca en ÁMBAR los tramos que están en temporada pero cerrados justo ese día por ser día inhábil.',
  },
  {
    id: 'RSS_RSM',
    term: 'RSS / RSM (Regiones Salmonícolas)',
    shortTitle: 'Zonificación oficial de Navarra',
    category: 'categorias',
    regions: 'Navarra',
    summary: 'Clasificación de los ríos navarros en Región Salmonícola Superior (RSS, cabecera truchera) y Región Salmonícola Mixta (RSM).',
    details:
      'La RSS protege los ríos de montaña con apertura más tardía (abril o mayo) y normas estrictas; la RSM cubre tramos medios donde conviven trucha y ciprínidos.',
    tip: 'En Navarra muchos tramos libres de RSS exigen además un "pase de acceso" diario gratuito.',
  },
  {
    id: 'LICENCIA_INTERAUTONOMICA',
    term: 'Licencia Interautonómica de Pesca',
    shortTitle: 'Licencia única válida en 10 comunidades (25 €/año)',
    category: 'permisos',
    regions:
      'Andalucía, Aragón, Asturias, Castilla-La Mancha, CyL, C. Valenciana, Extremadura, Galicia, Madrid y Murcia',
    summary:
      'Licencia única de pesca continental (25 €/año) válida en las 10 comunidades autónomas adheridas al convenio vigente (BOE-A-2026-5597, marzo 2026).',
    details:
      'Desde marzo de 2026 incorpora también a Andalucía y Castilla-La Mancha. NO es válida en Cantabria, País Vasco, Navarra, Cataluña ni La Rioja (tampoco aplica en Baleares ni Canarias): en esas cinco comunidades debes tramitar su licencia autonómica propia antes de pescar.',
    tip: 'En la pestaña "Normativa" de PescaMapa puedes ver de un vistazo qué comunidades aceptan la Interautonómica y cuáles exigen licencia propia.',
  },
  {
    id: 'CEBOS_ARTIFICIALES',
    term: 'Cebos Artificiales vs Cebo Natural',
    shortTitle: 'Mosca, cucharilla, señuelos y naturales',
    category: 'cebos',
    regions: 'Toda España',
    summary: 'Regulación sobre el tipo de engaño y número/tipo de anzuelos autorizados en cada tramo.',
    details:
      'En modalidad Sin Muerte solo suelen permitirse mosca artificial (seca, ninfa, streamer), cucharilla de 1 anzuelo o señuelos de 1 anzuelo, siempre SIN arponcillo. El cebo natural (lombriz, asticot, etc.) queda restringido a tramos con muerte concretos.',
    tip: 'El uso de anzuelo sin muerte (sin arponcillo) es obligatorio en prácticamente todas las aguas sin muerte de España.',
  },
  {
    id: 'ALTA_BAJA_MONTANA',
    term: 'Alta Montaña vs Baja Montaña',
    shortTitle: 'Aperturas escalonadas por altitud',
    category: 'modalidades',
    regions: 'Asturias, Aragón, Cataluña, CLM, Galicia, Andalucía',
    summary: 'División de los ríos según altitud o freza tardía para proteger la puesta y desarrollo invernal de la trucha.',
    details:
      'Mientras la baja montaña suele abrir en marzo o primeros de abril, la alta montaña retrasa su apertura a mayo o el 1 de junio (como en el Pirineo aragonés), pero suele alargar el cierre hasta octubre.',
    tip: 'Si vas en mayo o septiembre a la montaña, filtra por fecha para ver qué cabeceras acaban de abrir.',
  },
];
