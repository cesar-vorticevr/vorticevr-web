import { PAQUETES, ESPACIOS, PROPIOS } from "./espacios.js";
import { paraAgenda, programaCambio } from "./programa.js";
// Wellness Business Summit (bloqueo): 20 marcas y productos de EJEMPLO. Ninguna es real; los contactos son ficticios.
// pro: ocupa uno de los 8 locales Pro (los 2 de en medio de cada lado).
// arreglo: qué va en cada pared (lo elige el expositor). vitrina: "repetir" llena los lugares; "solo" muestra los que hay, más grandes.
// Eventos programados de EJEMPLO (todos los días, hora de México). Las anfitrionas los anuncian.
export const EVENTOS = [
  // hora de México; marca: quién presenta (id de MARCAS). Lo del auditorio se transmite igual en el escenario chico.
  { h: 10, titulo: "Meditación guiada", lugar: "Escenario chico", marca: "yoga", ejemplo: true },
  { h: 13, titulo: "Charla: rituales de bienestar", lugar: "Auditorio", marca: "selva", ejemplo: true },
  { h: 18, titulo: "Sound bath al atardecer", lugar: "Escenario chico", marca: "eco", ejemplo: true },
  { h: 20.5, titulo: "Concierto bajo las estrellas", lugar: "Auditorio", marca: "luna", ejemplo: true },
];

// Fiestas con DJ en las terrazas de las marcas (13 dic 2026, César: "en algunas terrazas puedan programar al DJ para que haga fiesta").
// De EJEMPLO. playlist: archivos de audio de la marca (MP3 con licencia para uso público), [{ url, dur }]; sin ella suena la mezcla
// del Summit (js/musica.js). (14 dic 2026, César: "siempre pon a 4 DJs rotando en cada terraza") Ya no hay horario: todas las
// terrazas tienen fiesta siempre con el DJ de turno (DJS en musica.js); horas queda de historia. El set de video que sube la marca
// en el panel («DJ de la terraza», m.dj) le gana a todo.
export const FIESTAS = [
  { marca: "bosque", dj: "DJ Niebla", horas: [[12, 15], [19, 23]], playlist: null },
  { marca: "miel", dj: "DJ Colmena", horas: [[16, 19], [21, 24]], playlist: null },
];

export const ARREGLOS = {
  tienda: { nombre: "Tienda", izq: "vitrina", der: "galeria", desc: "Vitrina de productos y galería de imágenes" },
  videos: { nombre: "Vitrina y videos", izq: "vitrina", der: "videos", desc: "Vitrina de productos y una pared de videos" },
  doble: { nombre: "Doble vitrina", izq: "vitrina", der: "vitrina2", desc: "Dos vitrinas: hasta 100 productos" },
  medios: { nombre: "Escaparate de medios", izq: "galeria", der: "videos", desc: "Galería de imágenes y pared de videos, sin vitrina" },
};

function azar(semilla) { let s = semilla >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const BASE = [
  { id: "bosque", nombre: "Té Bosque Nublado", icono: "🍵", color: "#5f8f5a", giro: "Tés e infusiones", lema: "Hojas enteras de montaña", pro: true, arreglo: "videos", vitrina: "repetir", n: 50,
    frases: ["Tés de hoja entera", "Cosecha de montaña", "Prueba la colección de invierno"],
    items: [["🍵", "Té verde"], ["🌼", "Manzanilla"], ["🍃", "Hierbabuena"], ["🌺", "Jamaica"], ["🍋", "Limón y jengibre"], ["🫖", "Té negro"], ["🌸", "Té blanco"], ["🍂", "Rooibos"], ["🧉", "Mate"], ["🌿", "Té de azahar"]],
    var: ["50 g", "100 g", "lata", "20 sobres", "edición especial"] },
  { id: "sal", nombre: "Sal y Calma", icono: "🛁", color: "#4f9fa3", giro: "Baño y spa en casa", lema: "Tu baño, tu ritual", arreglo: "tienda", vitrina: "solo", n: 12,
    frases: ["Sales de baño artesanales", "Hecho a mano", "Nuevos aromas"],
    items: [["🧂", "Sales de mar"], ["🫧", "Bomba de baño"], ["🧴", "Aceite de baño"], ["🧼", "Jabón de avena"]], var: ["lavanda", "eucalipto", "rosa"] },
  { id: "yoga", nombre: "Respira Yoga", icono: "🧘", color: "#7b6bb8", giro: "Yoga y meditación", lema: "Todo para tu práctica", pro: true, arreglo: "tienda", vitrina: "solo", n: 30,
    frases: ["Tapetes y accesorios", "Clases en vivo cada semana", "Practica en casa"],
    items: [["🧘", "Tapete"], ["🟪", "Bloque"], ["🎀", "Correa"], ["🪷", "Cojín de meditación"], ["🧣", "Manta"], ["🔔", "Cuenco"]], var: ["básico", "pro", "viaje", "natural", "edición luna"] },
  { id: "aroma", nombre: "Aroma Lunar", icono: "🕯️", color: "#a07ab8", giro: "Aromaterapia y velas", lema: "Aromas para cada momento", arreglo: "videos", vitrina: "repetir", n: 6,
    frases: ["Velas de cera de soya", "Difusores", "Aromas de temporada"],
    items: [["🕯️", "Vela de soya"], ["💧", "Difusor"], ["🌾", "Varitas aromáticas"]], var: ["noche", "bosque"] },
  { id: "raiz", nombre: "Raíz Cosmética", icono: "🌿", color: "#8a9f6a", giro: "Cosmética natural", lema: "Ingredientes que conoces", pro: true, arreglo: "doble", vitrina: "solo", n: 80,
    frases: ["Cosmética natural", "Sin pruebas en animales", "Empaques retornables"],
    items: [["🧴", "Crema corporal"], ["💄", "Bálsamo labial"], ["🫙", "Mascarilla"], ["🧽", "Exfoliante"], ["💆", "Aceite facial"], ["🧖", "Tónico"], ["🪮", "Peine de madera"], ["🧼", "Jabón facial"]],
    var: ["30 ml", "60 ml", "120 ml", "kit", "viaje", "repuesto", "edición flor", "edición cítrica", "regalo", "grande"] },
  { id: "pulso", nombre: "Pulso Fit", icono: "🏃", color: "#d2734f", giro: "Accesorios de ejercicio", lema: "Muévete a tu ritmo", arreglo: "tienda", vitrina: "repetir", n: 18,
    frases: ["Accesorios para entrenar", "Envío a todo el país", "Arma tu kit"],
    items: [["🏋️", "Mancuernas"], ["🪢", "Cuerda para saltar"], ["🟠", "Liga de resistencia"], ["🥤", "Termo"], ["🧤", "Guantes"], ["⏱️", "Cronómetro"]], var: ["ligero", "medio", "fuerte"] },
  { id: "sueno", nombre: "Sueño Hondo", icono: "🌙", color: "#4d5c9a", giro: "Descanso", lema: "Para tus noches", arreglo: "medios", vitrina: "solo", n: 9,
    frases: ["Almohadas y antifaces", "Textiles suaves", "Para tu recámara"],
    items: [["🛏️", "Almohada"], ["😴", "Antifaz"], ["🧸", "Cobija"]], var: ["individual", "matrimonial", "viaje"] },
  { id: "miel", nombre: "Miel de Selva", icono: "🍯", color: "#c8962e", giro: "Miel y productos de colmena", lema: "De la colmena a tu mesa", pro: true, arreglo: "tienda", vitrina: "repetir", n: 40,
    frases: ["Miel de cooperativas", "Cosecha de temporada", "Prueba la miel melipona"],
    items: [["🍯", "Miel multifloral"], ["🐝", "Miel melipona"], ["🕯️", "Vela de cera"], ["🧈", "Bálsamo de cera"], ["🍬", "Caramelo de miel"]], var: ["250 g", "500 g", "1 kg", "regalo", "panal", "frasco de vidrio", "sobre", "temporada"] },
  { id: "agua", nombre: "Agua Viva", icono: "💧", color: "#3f8fc0", giro: "Termos y botellas", lema: "Lleva tu agua a todos lados", arreglo: "videos", vitrina: "solo", n: 16,
    frases: ["Termos de acero", "Botellas de vidrio", "Personaliza la tuya"],
    items: [["🥤", "Termo"], ["🍶", "Botella de vidrio"], ["🧊", "Vaso térmico"], ["🫙", "Frasco"]], var: ["500 ml", "750 ml", "1 l", "edición mar"] },
  { id: "barro", nombre: "Barro y Flor", icono: "🏺", color: "#b5634a", giro: "Cerámica para el hogar", lema: "Hecho a mano en México", pro: true, arreglo: "medios", vitrina: "solo", n: 24,
    frases: ["Cerámica artesanal", "Piezas únicas", "Talleres de Oaxaca"],
    items: [["🏺", "Jarrón"], ["🍵", "Taza"], ["🪴", "Maceta"], ["🕯️", "Portavelas"], ["🍽️", "Plato"], ["🫖", "Tetera"]], var: ["chica", "mediana", "grande", "set"] },
  { id: "hoja", nombre: "Hoja Santa", icono: "🪴", color: "#4f8a55", giro: "Plantas de interior", lema: "Verde para tu casa", arreglo: "tienda", vitrina: "repetir", n: 10,
    frases: ["Plantas de interior", "Macetas y sustratos", "Guía de cuidados"],
    items: [["🪴", "Monstera"], ["🌵", "Cactus"], ["🌿", "Helecho"], ["🍀", "Trébol"], ["🌱", "Kit de germinado"]], var: ["chica", "grande"] },
  { id: "lino", nombre: "Lino Suave", icono: "👕", color: "#a8957a", giro: "Ropa de algodón y lino", lema: "Ropa ligera y cómoda", pro: true, arreglo: "videos", vitrina: "solo", n: 36,
    frases: ["Algodón orgánico", "Lino de temporada", "Nueva colección"],
    items: [["👕", "Playera"], ["👖", "Pantalón"], ["🧥", "Chamarra ligera"], ["🩳", "Short"], ["👗", "Vestido"], ["🧦", "Calcetines"]], var: ["arena", "blanco", "oliva", "terracota", "carbón", "cielo"] },
  { id: "fruta", nombre: "Fruta Clara", icono: "🍓", color: "#d2557a", giro: "Fruta deshidratada", lema: "Fruta y nada más", arreglo: "tienda", vitrina: "solo", n: 8,
    frases: ["Fruta deshidratada", "Sin azúcar añadida", "Para tu lunch"],
    items: [["🍓", "Fresa"], ["🥭", "Mango"], ["🍍", "Piña"], ["🍎", "Manzana"]], var: ["50 g", "150 g"] },
  { id: "eco", nombre: "Eco Sonoro", icono: "🎶", color: "#6f6fb0", giro: "Cuencos y música", lema: "Sonidos para tu espacio", arreglo: "medios", vitrina: "solo", n: 12,
    frases: ["Cuencos de cuarzo", "Música para tu práctica", "Sesiones en vivo"],
    items: [["🔔", "Cuenco tibetano"], ["🥁", "Tambor"], ["🎐", "Campana de viento"], ["🎧", "Audífonos"]], var: ["chico", "mediano", "grande"] },
  { id: "paso", nombre: "Paso Firme", icono: "👟", color: "#5c6b7a", giro: "Calzado cómodo", lema: "Calzado para todos los días", pro: true, arreglo: "doble", vitrina: "repetir", n: 60,
    frases: ["Calzado para caminar", "Suelas recicladas", "Encuentra tu talla"],
    items: [["👟", "Tenis"], ["🩴", "Sandalia"], ["🥾", "Bota"], ["🧦", "Plantilla"], ["👞", "Zapato casual"], ["🥿", "Flat"]], var: ["22", "23", "24", "25", "26", "27", "28", "29", "30", "edición lago"] },
  { id: "brisa", nombre: "Brisa Spa", icono: "💆", color: "#5fa8a0", giro: "Accesorios de spa", lema: "Tu spa en casa", arreglo: "videos", vitrina: "repetir", n: 14,
    frases: ["Batas y toallas", "Rodillos de jade", "Kits de regalo"],
    items: [["🥋", "Bata"], ["🧖", "Toalla"], ["💎", "Rodillo"], ["🎁", "Kit de regalo"], ["🧴", "Bruma"]], var: ["chica", "grande", "viaje"] },
  { id: "cacao", nombre: "Cacao Vivo", icono: "🍫", color: "#7a4a32", giro: "Cacao y chocolate", lema: "Cacao de Tabasco", pro: true, arreglo: "tienda", vitrina: "repetir", n: 28,
    frases: ["Cacao de Tabasco", "Chocolate de mesa", "Del árbol a la taza"],
    items: [["🍫", "Tableta"], ["☕", "Chocolate de mesa"], ["🫘", "Cacao en grano"], ["🥄", "Cacao en polvo"]], var: ["70 %", "85 %", "con canela", "con chile", "250 g", "500 g", "regalo"] },
  // 10 dic 2026: 6 Pro más para los pabellones con terraza del círculo (14 Pro: 6 en las galerías y 8 en los pabellones)
  { id: "hamaca", nombre: "Hamaca Viva", icono: "🪢", color: "#c07a4f", giro: "Hamacas y columpios tejidos", lema: "Tejidas a mano en Yucatán", pro: true, arreglo: "tienda", vitrina: "repetir", n: 30,
    frases: ["Hamacas de hilo fino", "Tejidas a mano", "Colores de temporada"],
    items: [["🪢", "Hamaca matrimonial"], ["🪑", "Silla hamaca"], ["🧺", "Columpio tejido"], ["🎀", "Hamaca infantil"]], var: ["natural", "arcoíris", "azul mar", "sencilla", "matrimonial"] },
  { id: "copal", nombre: "Copal y Aroma", icono: "🕯️", color: "#9a7b4f", giro: "Velas y aromas para el hogar", lema: "Cera de abeja y copal", pro: true, arreglo: "videos", vitrina: "repetir", n: 40,
    frases: ["Velas de cera de abeja", "Aromas de la selva", "Hechas en Chiapas"],
    items: [["🕯️", "Vela de cera"], ["🌲", "Copal"], ["🫙", "Vela en frasco"], ["🌸", "Difusor"], ["🔥", "Sahumador de barro"]], var: ["vainilla", "copal", "lavanda", "chica", "grande"] },
  { id: "tropico", nombre: "Fruta del Trópico", icono: "🥭", color: "#e0943a", giro: "Fruta deshidratada y snacks", lema: "Fruta de temporada, sin azúcar añadida", pro: true, arreglo: "doble", vitrina: "repetir", n: 80,
    frases: ["Mango deshidratado", "Snacks de fruta", "Directo del campo"],
    items: [["🥭", "Mango"], ["🍍", "Piña"], ["🍌", "Plátano"], ["🥥", "Coco"], ["🍓", "Fresa"], ["🍎", "Manzana"]], var: ["100 g", "250 g", "mix", "con chile", "para regalo"] },
  { id: "telar", nombre: "Telar del Sur", icono: "🧶", color: "#b0475a", giro: "Textiles para el hogar", lema: "Telar de pedal de Oaxaca", pro: true, arreglo: "medios", vitrina: "solo", n: 16,
    frases: ["Tapetes de lana", "Tintes naturales", "Hechos en Teotitlán"],
    items: [["🧶", "Tapete"], ["🛏️", "Cobija"], ["🪡", "Cojín bordado"], ["🧣", "Rebozo"]], var: ["chico", "mediano", "grande", "grana", "añil"] },
  { id: "rueda", nombre: "Rueda Libre", icono: "🚲", color: "#3f7f6a", giro: "Bicicletas urbanas", lema: "Muévete por tu ciudad", pro: true, arreglo: "videos", vitrina: "solo", n: 14,
    frases: ["Bicicletas urbanas", "Accesorios", "Prueba de manejo"],
    items: [["🚲", "Bicicleta urbana"], ["⛑️", "Casco"], ["🔦", "Luces"], ["🔒", "Candado"], ["🧺", "Canasta"]], var: ["negra", "verde", "crema", "talla M", "talla L"] },
  { id: "huerto", nombre: "Huerto en Casa", icono: "🪴", color: "#5d8a3a", giro: "Jardinería y huerto urbano", lema: "Siembra tu propia comida", pro: true, arreglo: "tienda", vitrina: "repetir", n: 36,
    frases: ["Semillas de hortalizas", "Macetas de barro", "Taller de composta"],
    items: [["🌱", "Semillas de jitomate"], ["🪴", "Maceta de barro"], ["🌿", "Albahaca"], ["🧤", "Guantes"], ["🪣", "Compostero"]], var: ["chica", "mediana", "grande", "kit", "sobre"] },
  { id: "libro", nombre: "Libro Calma", icono: "📚", color: "#8a6f9e", giro: "Libros y diarios", lema: "Lee, escribe, respira", arreglo: "tienda", vitrina: "solo", n: 20,
    frases: ["Diarios para escribir", "Libros de cocina", "Agendas 2027"],
    items: [["📔", "Diario"], ["📚", "Libro de cocina"], ["🗓️", "Agenda"], ["🖊️", "Pluma"], ["🔖", "Separador"]], var: ["chico", "grande", "pasta dura", "edición luna"] },
  { id: "fibra", nombre: "Fibra Natural", icono: "🧺", color: "#b08a4e", giro: "Cestería y textiles", lema: "Tejido a mano", arreglo: "medios", vitrina: "solo", n: 15,
    frases: ["Canastas tejidas", "Textiles de telar", "Comercio justo"],
    items: [["🧺", "Canasta"], ["🧶", "Tapete tejido"], ["👜", "Bolsa de palma"]], var: ["chica", "mediana", "grande", "natural", "teñida"] },
  { id: "semilla", nombre: "Semilla Verde", icono: "🥣", color: "#7f9c3a", giro: "Granola y semillas", lema: "Para tu desayuno", arreglo: "videos", vitrina: "repetir", n: 22,
    frases: ["Granola artesanal", "Mezclas de semillas", "Desayunos en casa"],
    items: [["🥣", "Granola"], ["🌰", "Mezcla de semillas"], ["🥜", "Crema de cacahuate"], ["🌾", "Avena"]], var: ["250 g", "500 g", "1 kg", "con miel", "sin azúcar añadida", "con cacao"] },
  // Grandes pabellones de 3 pisos (gran: true): van donde estaban los jardines de afuera (temazcal, laberinto, cenote, mirador)
  { id: "selva", nombre: "Casa Selva", icono: "🌴", color: "#3f7d5c", giro: "Hogar y bienestar", lema: "Bienestar para toda tu casa", gran: true, n: 100,
    frases: ["Tres pisos de bienestar", "Nueva colección de temporada", "Vive la experiencia en la terraza"],
    items: [["🛋️", "Cojín de lino"], ["🕯️", "Vela de soya"], ["🧺", "Canasta tejida"], ["🪴", "Maceta de barro"], ["🧴", "Bruma de almohada"], ["🍵", "Set de té"], ["🧘", "Tapete"], ["🛁", "Sales de baño"], ["📔", "Diario"], ["🫖", "Tetera"]],
    var: ["arena", "oliva", "terracota", "blanco", "edición selva", "regalo", "chico", "grande", "set", "viaje"] },
  { id: "luna", nombre: "Luna Maya", icono: "🌕", color: "#5b4f9a", giro: "Rituales y descanso", lema: "Rituales para cada noche", gran: true, n: 72,
    frases: ["Rituales de luna llena", "Sesiones de sonido en la terraza", "Descanso profundo"],
    items: [["🌙", "Antifaz de seda"], ["🔔", "Cuenco de cuarzo"], ["🕯️", "Vela de luna"], ["💧", "Difusor"], ["🛏️", "Almohada"], ["📿", "Mala de semillas"]],
    var: ["luna nueva", "luna llena", "eclipse", "noche", "regalo", "set", "grande", "viaje", "edición maya", "clásico", "chico", "mediano"] },
  { id: "mar", nombre: "Mar de Coral", icono: "🐚", color: "#2f8fa6", giro: "Cuidado de la piel y sol", lema: "Cuida tu piel, cuida el mar", gran: true, n: 64,
    frases: ["Protección amigable con el arrecife", "Cosmética marina", "Empaques retornables"],
    items: [["🧴", "Bloqueador mineral"], ["🐚", "Exfoliante de arena"], ["💧", "Sérum de algas"], ["🧖", "Mascarilla de arcilla"], ["🫧", "Gel de sábila"], ["👒", "Sombrero de palma"], ["🩴", "Sandalia"], ["🧺", "Bolsa de playa"]],
    var: ["30 ml", "60 ml", "120 ml", "kit", "viaje", "edición coral", "regalo", "grande"] },
  { id: "maiz", nombre: "Milpa Viva", icono: "🌽", color: "#c58a2c", giro: "Alimentos de la milpa", lema: "Lo mejor de la milpa mexicana", gran: true, n: 90,
    frases: ["Maíces nativos", "Productores de todo México", "Cocina en vivo en la terraza"],
    items: [["🌽", "Tostadas de maíz azul"], ["🫘", "Frijol nativo"], ["🎃", "Pepita tostada"], ["🌶️", "Salsa macha"], ["🍯", "Miel de abeja"], ["🍫", "Chocolate de mesa"], ["☕", "Café de altura"], ["🥣", "Pinole"], ["🌿", "Hierbas de olor"]],
    var: ["250 g", "500 g", "1 kg", "regalo", "con chile", "natural", "orgánico", "temporada", "familiar", "edición milpa"] },
];

export const MARCAS = BASE.map((b, k) => {
  const r = azar(97 + k * 31), productos = [];
  for (let i = 0; i < b.n; i++) {
    const [icono, nombre] = b.items[i % b.items.length], v = b.var[Math.floor(i / b.items.length) % b.var.length];
    productos.push({
      id: `${b.id}-${i + 1}`, icono, nombre: `${nombre} · ${v}`, cat: nombre,   // categoría: en la versión real la pone la marca
      precio: `$${Math.round((80 + r() * 900) / 10) * 10} MXN`,
      desc: `${nombre} (${v}) de ${b.nombre}. Producto de ejemplo para el bloqueo del Wellness Business Summit; aquí va la descripción que suba la marca.`,
    });
  }
  // galería: carteles de ejemplo (en la versión real, imágenes que sube la marca)
  const galeria = [...b.frases, `${b.items[0][1]}`, "Nueva colección", b.lema, `${b.items[1 % b.items.length][1]}`, "Visítanos"].map((t, i) => ({ titulo: t, icono: i < b.items.length ? b.items[i][0] : b.icono }));
  // agenda de ejemplo (en la versión real la sube la marca): días a partir de hoy, hora y lugar dentro de la isla
  const it0 = b.items[0][1].toLowerCase(), it1 = b.items[1 % b.items.length][1].toLowerCase(), propio = b.pro || b.gran;
  // en el auditorio y el escenario chico (es la misma transmisión) cada marca tiene su propio turno: nunca dos a la vez
  const turno = (n) => ({ dia: 1 + Math.floor(n / 5), h: [11, 12, 15, 16, 17][n % 5] });
  const agenda = [
    { ...turno(k * 2), titulo: `Charla con ${b.nombre}`, lugar: k % 2 ? "Auditorio" : "Escenario chico" },
    propio ? { dia: 1 + (k % 5), h: 11 + (k % 4), titulo: `Demostración: ${it0}`, lugar: "En su local" } : { ...turno(k * 2 + 1), titulo: `Demostración: ${it0}`, lugar: "Escenario chico" },
    { dia: 2 + (k % 6), h: 13 + (k % 3), titulo: `Taller: ${it1}`, lugar: "En su local" },
  ].map((e) => ({ ...e, ejemplo: true }));
  return { ...b, arreglo: b.arreglo || "videos", vitrina: b.vitrina || "solo", pro: !!b.pro, gran: !!b.gran, productos, galeria, agenda, contacto: { correo: `hola@${b.id}.ejemplo`, whatsapp: "+52 00 0000 0000 (demo)", web: `${b.id}.ejemplo`, instagram: `@${b.id}.ejemplo` } };
});

// ---------- contenido publicado por las marcas desde su panel (/wbs/panel/; servidor en vorticevr-web/_wellness/panel.js) ----------
// Cada espacio de la isla tiene el id de su marca de ejemplo. Lo que la marca publica reemplaza, campo por campo, lo de ejemplo
// (en el mismo objeto, así todo lo que ya apunta a la marca lo ve). Si el servidor no contesta en 2.5 s, se queda lo de ejemplo.
const API_MARCAS = new URL("../../api/wellness/marcas", import.meta.url).href, API_ESPACIOS = new URL("../../api/wellness/espacios", import.meta.url).href;
// la agenda del panel trae fecha y hora de México; la isla la cuenta en días desde hoy (agenda.js)
function diasDesdeHoy(fecha) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const [a, m, d] = fecha.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(+p.year, +p.month - 1, +p.day)) / 86400e3);
}
// imágenes que suben las marcas: se cargan una vez y se dibujan en la vitrina, la galería y las fichas cuando ya llegaron
export function imagenDe(src) {
  if (!src) return null;
  const im = (imagenDe.cache ||= new Map()).get(src) || new Image();
  if (!imagenDe.cache.has(src)) { im.crossOrigin = "anonymous"; im.decoding = "async"; im.src = src; imagenDe.cache.set(src, im); }
  return im.complete && im.naturalWidth ? im : null;
}
// lo programado con «Mostrar en la agenda» como eventos en su local (prog: se rehacen al refrescar)
const agendaPrograma = (programa) => paraAgenda(programa).map((e) => ({ ...e, lugar: "En su local", video: "", prog: true }));
const agendaDeMarca = (d) => (d.agenda || []).map((e) => { const [h, mi] = e.hora.split(":").map(Number); return { dia: diasDesdeHoy(e.fecha), h: h + mi / 60, titulo: e.titulo, lugar: e.lugar, video: e.video || "", dur: e.dur || 0 }; }).filter((e) => e.dia >= 0);
export function aplicarContenido(m, d) {
  for (const k of ["nombre", "giro", "lema", "icono", "color", "descripcion", "logo", "vertical", "arreglo", "vitrina"]) if (d[k]) m[k] = d[k];
  if (d.videos?.some(Boolean)) m.videos = d.videos.filter(Boolean);
  if (d.frases?.length) m.frases = d.frases;
  if (d.productos?.length) m.productos = d.productos.map((p, i) => ({ id: `${m.id}-${p.id || i + 1}`, pid: p.id, icono: m.icono, nombre: p.nombre, cat: p.cat, precio: p.precio, desc: p.desc, img: p.img || null }));
  if (d.galeria?.length) m.galeria = d.galeria.map((g) => ({ titulo: g.titulo || "", icono: m.icono, img: g.img || null }));
  if (d.agenda) m.agenda = agendaDeMarca(d);
  if (d.contacto) m.contacto = { ...m.contacto, ...d.contacto };
  if (d.dj?.video) m.dj = { video: d.dj.video, nombre: d.dj.nombre || "" };   // el set de su DJ para la fiesta de la terraza (musica.js)
  // programación de pantallas (js/programa.js); lo marcado «Mostrar en la agenda» sale como evento en su local
  if (d.programa?.length) { m.programa = d.programa; m.agenda = [...(m.agenda || []), ...agendaPrograma(d.programa)]; }
  m.real = true;
  [m.logo, m.vertical, ...(m.productos || []).map((p) => p.img), ...(m.galeria || []).map((g) => g.img)].forEach((s) => s && imagenDe(s));
}
// ---------- espacios en renta y el local de Vórtice VR (13 dic 2026, César: "las imágenes y videos para poner en cada local que se
// renta... en lugar de las que hay"; "uno grande de 3 pisos que sea de Vórtice VR, e inclúyelo en las partes que llevan publicidad") ----------
// Un espacio sin marca asignada (no sale en /api/wellness/espacios) deja el contenido de ejemplo y muestra el anuncio de su paquete:
// logo «Disponible», vertical y video hechos con tools/anuncios-renta/generar.html (archivos en anuncios/). Todo lo que se toca ahí
// abre la solicitud del espacio (app.js, solicitarEspacio). ?ejemplo deja las marcas de ejemplo como antes (para demos).
const A = new URL("../anuncios/", import.meta.url).href;   // desde la isla (/wbs/isla/) y la web (/wbs/web/)
const FOTOS_PAQ = {
  basico: ["gal-fuera", "local1-dentro", "isla-mirador"],
  terraza: ["local2-fuera", "local2-terraza", "local1-dentro"],
  gran: ["gran-fuera", "gran-dentro", "gran-terraza", "gran-salon"],
};
export function enRenta(m, e) {
  const P = PAQUETES[e.tipo], fotos = FOTOS_PAQ[e.tipo].map((n) => A + n + ".jpg");
  Object.assign(m, {
    nombre: "Espacio disponible", giro: `${P.nombre} · ${e.clave}`, lema: "Tu marca aquí", icono: "", color: "#a8813e",
    descripcion: P.resumen, logo: A + "renta-logo.png", vertical: A + `renta-${e.tipo}-vertical.jpg`, videos: [A + `renta-${e.tipo}.mp4`],
    frases: ["Espacio disponible", "Tu marca aquí", "Solicítalo desde la isla"], arreglo: "tienda", vitrina: "solo",
    productos: P.incluye.map(([t, d], i) => ({ id: `${m.id}-r${i + 1}`, icono: "", nombre: t, cat: "Incluye", precio: "Incluido", desc: d, img: fotos[i % fotos.length] })),
    galeria: fotos.map((img, i) => ({ titulo: P.incluye[i % P.incluye.length][0], icono: "", img })),
    agenda: [], contacto: {}, libre: { espacio: e.id, tipo: e.tipo, clave: e.clave },
  });
  [m.logo, m.vertical, ...fotos].forEach((s) => imagenDe(s));
}
// Vórtice VR, dueño de la plataforma: el gran pabellón «mar» (el de junto al Beach Club). No se renta (espacios.js: PROPIOS).
export function deVortice(m) {
  const g = (n, t) => ({ titulo: t, icono: "", img: A + `vortice-galeria-${n}.jpg` });
  const servicios = [
    ["Islas y eventos virtuales", "Mundos 3D como el Wellness Business Summit para tu evento, expo o marca: se visitan desde el celular, la compu o un visor de realidad virtual.", 1],
    ["Realidad virtual", "Experiencias para visor, compu y celular, como Del Cacao al Chocolate.", 2],
    ["Galerías virtuales", "Galerías 3D para artistas, museos y marcas, con obra, esculturas y recorrido.", 3],
    ["Experiencias compartidas", "Pantallas mágicas donde todos participan: la gente pinta y su dibujo vuela en la pantalla.", 4],
    ["Realidad aumentada", "Tu imagen impresa con un video encima, filtros para la cara y productos en 3D, con un link o un QR y sin instalar apps.", 5],
    ["Educación inmersiva", "El sistema solar en 3D, lengua de señas con inteligencia artificial y realidad virtual para escuelas.", 6],
    ["Experiencias de marca", "Juegos, recorridos 360 y experiencias que cuentan la historia de tu marca.", 7],
    ["Powered by Vórtice VR", "La plataforma del Wellness Business Summit es de Vórtice VR: la isla, los locales y la página web los hicimos nosotros.", 8],
  ];
  Object.assign(m, {
    nombre: "Vórtice VR", giro: "Experiencias inmersivas", lema: "Creamos mundos que se viven", icono: "", color: "#6b2a9a",
    descripcion: "Estudio mexicano de tecnología inmersiva: realidad virtual, aumentada y mixta, e inteligencia artificial. Patrocinador del Wellness Business Summit y creador de su plataforma.",
    logo: A + "vortice-logo.png", vertical: A + "vortice-vertical.jpg", videos: [A + "vortice-loop.mp4"],   // (14 dic 2026, César) el vórtice de partículas en todas sus pantallas: 1 min que se repite sin corte
    frases: ["Realidad virtual y aumentada", "Eventos e islas virtuales", "Hecho en México"], arreglo: "medios", vitrina: "solo",
    productos: servicios.map(([t, d, n], i) => ({ id: `mar-v${i + 1}`, icono: "", nombre: t, cat: "Servicios", precio: "Cotiza en vorticevr.mx", desc: d, img: A + `vortice-galeria-${n}.jpg` })),
    // (14 dic 2026, César: "puras imágenes y videos del logo") tarjetas con el logo, una por servicio (tools/anuncios-renta/generar.html)
    galeria: servicios.map(([t, , n]) => g(n, t)),
    agenda: [],   // (14 dic 2026, César: sin eventos inventados) solo lo que se agende en el panel
    contacto: { correo: "hola@vorticevr.mx", web: "vorticevr.mx", whatsapp: "", instagram: "@vorticevr" }, propio: true, real: true,
  });
  [m.logo, m.vertical, ...m.galeria.map((x) => x.img)].forEach((s) => imagenDe(s));
}
// ocupados: lo de /api/wellness/espacios (null si no contestó: todos los que no son propios van en renta)
// publicados: lo que guardaron en el panel (el local de Vórtice VR también se maneja desde ahí, encima de lo suyo)
function prepararEspacios(ocupados, publicados = {}) {
  if (/[?&]ejemplo\b/.test(location.search)) return;
  for (const e of ESPACIOS) {
    const m = MARCAS.find((x) => x.id === e.id); if (!m) continue;
    if (PROPIOS[e.id]) { deVortice(m); if (publicados[e.id]) aplicarContenido(m, publicados[e.id]); }
    else if (!(ocupados || {})[e.id]) enRenta(m, e);
  }
  // (14 dic 2026, César: "sin eventos inventados y que aparezcan solo los agendados de verdad") fuera los eventos de ejemplo del
  // Summit y de las marcas: la agenda solo trae lo del panel (agenda de cada marca y programación del Summit «Mostrar en la agenda»)
  for (let i = EVENTOS.length - 1; i >= 0; i--) if (EVENTOS[i].ejemplo) EVENTOS.splice(i, 1);
  for (const m of MARCAS) if (m.agenda?.length) m.agenda = m.agenda.filter((e) => !e.ejemplo);
  // las fiestas de ejemplo de marcas que ya no están se quitan
  EVENTOS.forEach((ev) => { if (MARCAS.find((x) => x.id === ev.marca)?.libre) ev.marca = null; });
  for (let i = FIESTAS.length - 1; i >= 0; i--) if (MARCAS.find((x) => x.id === FIESTAS[i].marca)?.libre) FIESTAS.splice(i, 1);
}
// programación del Auditorio y el Escenario (la llena cargarMarcas; js/programa.js)
export const PROGRAMA_SUMMIT = [];
// los comerciales que se meten entre video y video de lo programado en las salas (panel → Programación → Comerciales)
export const COMERCIALES_SUMMIT = [];
export async function cargarMarcas() {
  if (/[?&]sinservidor\b/.test(location.search)) return prepararEspacios(null);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
  const pedir = (u) => fetch(u, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [pub, esp] = await Promise.all([pedir(API_MARCAS), pedir(API_ESPACIOS)]); clearTimeout(t);
  for (const [id, d] of Object.entries(pub?.espacios || {})) { const m = MARCAS.find((x) => x.id === id); if (m && d && !PROPIOS[id]) aplicarContenido(m, d); }
  // la programación del Auditorio y el Escenario (panel → Programación); lo que va en la agenda, como evento de ese día
  if (pub) { aplicarSummit(pub.summit); ultimo = firma(pub); }
  prepararEspacios(esp?.ocupados || null, pub?.espacios || {});
}
function aplicarSummit(summit) {
  PROGRAMA_SUMMIT.splice(0, PROGRAMA_SUMMIT.length, ...(Array.isArray(summit?.programa) ? summit.programa : []));
  COMERCIALES_SUMMIT.splice(0, COMERCIALES_SUMMIT.length, ...(Array.isArray(summit?.comerciales) ? summit.comerciales : []));
  for (let i = EVENTOS.length - 1; i >= 0; i--) if (EVENTOS[i].prog) EVENTOS.splice(i, 1);
  for (const e of paraAgenda(PROGRAMA_SUMMIT)) EVENTOS.push({ dia: e.dia, h: e.h, titulo: e.titulo, dur: e.dur, lugar: e.pantalla === "escenario" ? "Escenario chico" : "Auditorio", marca: null, prog: true });
}
// En tiempo real (14 dic 2026, César: "no creo que deba de estar actualizando cada vez que quiera ver contenido... se supone que es
// tiempo real"): la isla vuelve a pedir cada 30 s la programación y la agenda (del Summit y de cada marca) y, si cambió, la pone al
// momento. Lo demás del contenido de las marcas (fotos, catálogo) sigue cargándose al entrar.
let ultimo = "";
const firma = (pub) => JSON.stringify([pub?.summit || null, Object.entries(pub?.espacios || {}).map(([id, d]) => [id, d?.programa || null, d?.agenda || null])]);
export async function refrescarProgramas() {
  if (/[?&](sinservidor|ejemplo)\b/.test(location.search)) return false;
  const pub = await fetch(API_MARCAS, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!pub) return false;
  const f = firma(pub); if (f === ultimo) return false;
  ultimo = f;
  aplicarSummit(pub.summit);
  for (const m of MARCAS) {
    if (m.libre) continue;
    const d = pub.espacios?.[m.id];
    if (!d) { if (m.programa) { m.programa = null; m.agenda = (m.agenda || []).filter((e) => !e.prog); } continue; }
    m.programa = d.programa?.length ? d.programa : null;
    m.agenda = [...(d.agenda ? agendaDeMarca(d) : (m.agenda || []).filter((e) => !e.prog)), ...(m.programa ? agendaPrograma(m.programa) : [])];
  }
  programaCambio();
  return true;
}
