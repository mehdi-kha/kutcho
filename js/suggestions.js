// Meubles proposés en premier selon la pièce, et meubles qu'on va le plus souvent mesurer en magasin.
const IDEAS = {
  sejour: ['sofa3', 'armchair', 'coffeeTable', 'tvUnit', 'rug', 'floorLamp'],
  cuisine: ['kitchenBase', 'fridge', 'kitchenCooktop', 'tableSquare', 'chair', 'kitchenWall'],
  chambre: ['bedDouble', 'nightstand', 'wardrobe', 'dresser', 'rug', 'desk'],
  sdb: ['sinkUnit', 'shower', 'bathtub', 'washer', 'bathColumn', 'towelRadiator'],
  wc: ['toilet', 'toiletWall', 'wallShelf'],
  entree: ['coatRack', 'shoeCabinet', 'console', 'mirror', 'bench'],
  couloir: ['rugRunner', 'shoeSlim', 'console', 'frame'],
  bureau: ['desk', 'officeChair', 'bookshelf', 'deskLamp', 'drawerPedestal'],
  placard: ['storageUnit', 'clothesRail', 'shelfNarrow', 'laundryBasket'],
  balcon: ['bistroTable', 'foldingChair', 'planterBox', 'lounger'],
};
// Plan sans type de pièce (importé) : on devine d'après le nom
const NAMES = [[/s[ée]jour|salon/i, 'sejour'], [/cuisine/i, 'cuisine'], [/chambre/i, 'chambre'], [/bain|douche/i, 'sdb'], [/wc|toilette/i, 'wc'], [/entr[ée]e/i, 'entree'], [/couloir|d[ée]gagement/i, 'couloir'], [/bureau/i, 'bureau'], [/placard|rangement|cellier|dressing/i, 'placard'], [/balcon|terrasse|loggia/i, 'balcon']];
export function suggestionsFor(room, draw) {
  const drawn = [draw, ...(draw?.levels || [])].flatMap(l => l?.rooms || []).find(r => r.id === room.id);
  return IDEAS[drawn?.kind || NAMES.find(([re]) => re.test(room.name))?.[1]] || [];
}
export const SHOP_TYPES = ['sofa3', 'armchair', 'coffeeTable', 'tvUnit', 'sideboard', 'bookshelf', 'diningTable', 'chair', 'bedDouble', 'nightstand', 'dresser', 'wardrobe', 'desk', 'fridge', 'washer', 'rug', 'floorLamp', 'genericBox'];
