import lionRockSmall from '../assets/photography/lk-lion-rock-720.webp'
import lionRockLarge from '../assets/photography/lk-lion-rock-2048.webp'
import summitSmall from '../assets/photography/lk-summit-720.webp'
import summitLarge from '../assets/photography/lk-summit-1440.webp'
import fortressSmall from '../assets/photography/lk-fortress-720.webp'
import fortressLarge from '../assets/photography/lk-fortress-1440.webp'
import herdSmall from '../assets/photography/lk-herd-720.webp'
import herdLarge from '../assets/photography/lk-herd-1440.webp'
import railSmall from '../assets/photography/lk-rail-720.webp'
import railLarge from '../assets/photography/lk-rail-1440.webp'
import teaSmall from '../assets/photography/lk-tea-720.webp'
import teaLarge from '../assets/photography/lk-tea-1440.webp'
import lighthouseSmall from '../assets/photography/lk-lighthouse-720.webp'
import lighthouseLarge from '../assets/photography/lk-lighthouse-1440.webp'
import shoreSmall from '../assets/photography/lk-shore-720.webp'
import shoreLarge from '../assets/photography/lk-shore-1440.webp'
import lakeSmall from '../assets/photography/lk-lake-720.webp'
import lakeLarge from '../assets/photography/lk-lake-1440.webp'
import leopardSmall from '../assets/photography/lk-leopard-720.webp'
import leopardLarge from '../assets/photography/lk-leopard-1440.webp'
import sunsetSmall from '../assets/photography/lk-sunset-720.webp'
import sunsetLarge from '../assets/photography/lk-sunset-1440.webp'
import tangalleSmall from '../assets/photography/lk-tangalle-720.webp'
import tangalleLarge from '../assets/photography/lk-tangalle-1440.webp'
import fallsSmall from '../assets/photography/lk-falls-720.webp'
import fallsLarge from '../assets/photography/lk-falls-1440.webp'
import ridgeSmall from '../assets/photography/lk-ridge-720.webp'
import ridgeLarge from '../assets/photography/lk-ridge-1440.webp'
import curriesSmall from '../assets/photography/lk-curries-720.webp'
import curriesLarge from '../assets/photography/lk-curries-1440.webp'
import fieldsSmall from '../assets/photography/lk-fields-720.webp'
import fieldsLarge from '../assets/photography/lk-fields-1440.webp'
import bridgeSmall from '../assets/photography/lk-bridge-720.webp'
import bridgeLarge from '../assets/photography/lk-bridge-1440.webp'

// Local editorial artwork only. No record or media-library lookup.
const images = [
  {
    small: lionRockSmall, large: lionRockLarge, width: 2048,
    alt: 'Sigiriya rising through morning haze above tropical forest',
    placements: ['home'],
  },
  {
    small: summitSmall, large: summitLarge, width: 1440,
    alt: 'The summit of Sigiriya surrounded by dense forest',
    placements: ['sigiriya', 'sri-lanka-classic-journey'],
  },
  {
    small: fortressSmall, large: fortressLarge, width: 1440,
    alt: 'Sigiriya rock viewed across the trees',
    placements: ['cultural-heritage', 'planning-a-first-journey-to-sri-lanka'],
  },
  {
    small: herdSmall, large: herdLarge, width: 1440,
    alt: 'Elephants grazing together in Udawalawe National Park',
    placements: ['udawalawe', 'wildlife-nature-escape', 'responsible-wildlife-travel-in-sri-lanka'],
  },
  {
    small: railSmall, large: railLarge, width: 1440,
    alt: 'A train crossing Nine Arches Bridge in Ella',
    placements: ['planner', 'scenic-train-journeys'],
  },
  {
    small: teaSmall, large: teaLarge, width: 1440,
    alt: 'Rows of tea bushes on misty slopes in Nuwara Eliya',
    placements: ['nuwara-eliya', 'tea-country-journeys', 'a-slower-look-at-sri-lankas-hill-country', 'journal-heading'],
  },
  {
    small: lighthouseSmall, large: lighthouseLarge, width: 1440,
    alt: 'Galle Fort lighthouse framed by palms',
    placements: ['galle'],
  },
  {
    small: shoreSmall, large: shoreLarge, width: 1440,
    alt: 'Waves breaking along the coast at Mirissa',
    placements: ['mirissa', 'beaches-and-coasts'],
  },
  {
    small: lakeSmall, large: lakeLarge, width: 1440,
    alt: 'The sun setting over Kandy Lake',
    placements: ['kandy'],
  },
  {
    small: leopardSmall, large: leopardLarge, width: 1440,
    alt: 'A leopard crossing a track in Yala National Park',
    placements: ['yala', 'wildlife-safaris'],
  },
  {
    small: sunsetSmall, large: sunsetLarge, width: 1440,
    alt: 'Sunset on the water at Negombo Beach',
    placements: ['negombo'],
  },
  {
    small: tangalleSmall, large: tangalleLarge, width: 1440,
    alt: 'Turquoise water and palms along Silent Beach in Tangalle',
    placements: ['tangalle', 'romantic-island-escape', 'places-heading'],
  },
  {
    small: fallsSmall, large: fallsLarge, width: 1440,
    alt: 'Upper Diyaluma waterfall among green hills near Koslanda',
    placements: ['diyaluma'],
  },
  {
    small: ridgeSmall, large: ridgeLarge, width: 1440,
    alt: 'Mountain ridges seen from Little Adam’s Peak in Ella',
    placements: ['ella', 'mountains-adventure', 'hiking-and-adventure', 'tours-heading'],
  },
  {
    small: curriesSmall, large: curriesLarge, width: 1440,
    alt: 'A selection of Sri Lankan curries served in Hikkaduwa',
    placements: ['food-and-culinary'],
  },
  {
    small: fieldsSmall, large: fieldsLarge, width: 1440,
    alt: 'Sigiriya in the distance beyond green rice fields',
    placements: ['about-heading'],
  },
  {
    small: bridgeSmall, large: bridgeLarge, width: 1440,
    alt: 'Nine Arches Bridge crossing a wooded valley in Ella',
    placements: ['complete-sri-lanka-experience', 'experiences-heading'],
  },
]

export function imageFor(placement: string) {
  return images.find(image => image.placements.includes(placement))
}
