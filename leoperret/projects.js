/*
 * PIÈCES — Léo Perret
 * --------------------------------------------------------------
 * C'est le seul fichier à modifier pour ajouter, retirer ou
 * réordonner une pièce. L'ordre de la liste = l'ordre du carrousel.
 *
 * Pour chaque pièce :
 *   id          identifiant dans l'adresse (lettres minuscules, chiffres, tirets)
 *   name        nom affiché
 *   code        nom de code en 4 lettres (type + matériaux, en anglais : W = wood) ; le numéro
 *               01, 02… s'ajoute tout seul selon le nombre de pièces au même code
 *   year        année, ex. "2025"
 *   category    ex. "Assise", "Luminaire", "Table", "Objet"
 *   materials   ex. "Chêne massif, acier brossé"
 *   dimensions  ex. "H 78 × L 46 × P 52 cm"
 *   edition     ex. "Pièce unique", "Édition de 8", "Prototype" (facultatif)
 *   description quelques lignes au maximum
 *   credits     ex. "Photographie : Prénom Nom" (facultatif)
 *   cover       image du carrousel
 *   gallery     photos de la page projet, dans l'ordre de lecture
 *
 * ratio = largeur / hauteur de la photo.
 * Les valeurs à null s'affichent « À renseigner ».
 */

const img = (id, n, w, h, caption) => ({ src: `images/${id}/${n}.jpg`, ratio: w / h, caption });

window.PROJECTS = [
  {
    id: 'assise',
    code: 'WIPN',
    name: 'Seat',                    
    year: '2026',
    category: 'Seating',
    materials: 'Stained plywood, oiled finish',
    dimensions: 'H 62 × W 42 × D 48 cm',
    edition: 'Edition of 8',
    description: 'Plywood seat with storage niches and a slatted back.',
    credits: null,
    cover: img('assise', '01', 1125, 1398),
    gallery: [
      img('assise', '01', 1125, 1398, 'In situ'),
      img('assise', '02', 1440, 1132, 'Material detail'),
    ],
  },
  {
    id: 'fauteuil-bois-moule',
    code: 'ALWS',
    name: 'Low armchair',              
    year: '2026',
    category: 'Armchair',
    materials: 'Moulded walnut plywood, brushed sheet steel',
    dimensions: 'H 70 × W 62 × D 66 cm',
    edition: 'Edition of 8',
    description: 'Low armchair in moulded walnut on a folded steel base.',
    credits: null,
    cover: img('fauteuil-bois-moule', '01', 1024, 1024),
    gallery: [
      img('fauteuil-bois-moule', '01', 1024, 1024, 'In situ'),
    ],
  },
  {
    id: 'fauteuil-verre',
    code: 'ASPL',
    name: 'Tube and plexiglass armchair',    
    year: '2025',
    category: 'Armchair',
    materials: 'Bent steel tube, plexiglass',
    dimensions: 'H 80 × W 56 × D 58 cm',
    edition: 'Edition of 8',
    description: 'Armchair in bent steel tube, with plexiglass seat and back.',
    credits: null,
    cover: img('fauteuil-verre', '01', 2000, 2000),
    gallery: [
      img('fauteuil-verre', '01', 2000, 2000, 'Profile'),
      img('fauteuil-verre', '02', 2000, 2000, 'In situ'),
      img('fauteuil-verre', '03', 1376, 768, 'Wall installation'),
    ],
  },
  {
    id: 'fauteuil-cuir',
    code: 'AWLB',
    name: 'Leather and brass armchair',   
    year: '2025',
    category: 'Armchair',
    materials: 'Bent solid oak, full-grain leather, brass',
    dimensions: 'H 72 × W 68 × D 76 cm',
    edition: 'Edition of 8',
    description: 'Bent oak armchair with a leather seat held taut by brass rods.',
    credits: null,
    cover: img('fauteuil-cuir', '01', 864, 1007),
    gallery: [
      img('fauteuil-cuir', '01', 864, 1007, 'Overall view'),
      img('fauteuil-cuir', '02', 864, 1100, 'Top view'),
      img('fauteuil-cuir', '03', 864, 1184, 'Additional view'),
      img('fauteuil-cuir', '04', 864, 1184, 'Structural detail'),
    ],
  },
  {
    id: 'luminaire',
    code: 'LPAL',
    name: 'Pendant light',                 
    year: '2024',
    category: 'Lighting',
    materials: 'Lacquered aluminium tube, LED strip',
    dimensions: 'W 160 × H 45 × Ø 12 cm',
    edition: 'Edition of 8',
    description: 'Pendant light in a folded lacquered tube, crossed by a line of light.',
    credits: null,
    cover: img('luminaire', '01', 1024, 1536),
    gallery: [
      img('luminaire', '01', 1024, 1536, 'In situ'),
    ],
  },
];
