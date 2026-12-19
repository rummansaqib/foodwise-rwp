import { RestDef } from './restaurantDefinition';

// Bakeries, cafes, desserts and more restaurants
export const PART3: RestDef[] = [
  { n: 'Rahat Bakers', a: 'Saddar', c: ['Bakery', 'Cafe'], p: 1, r: 4.1, d: 'Rawalpindi institution for patties, pastries, cakes and bakery breakfast.', i: [
    'Chicken Patty|S|180|1', 'Chicken Roll|W|220|1', 'Chicken Sandwich|S|320|1', 'Club Sandwich|S|480|1', 'Chicken Pizza Slice|P|290|1', 'Cream Roll|D|130|1', 'Chocolate Pastry|D|230|1', 'Black Forest Cake (1 lb)|D|1250|4', 'Plain Cake Rusk|D|220|2', 'Chai|Dr|100|1', 'Soft Drink (345ml)|Dr|120|1'] },
  { n: 'Tehzeeb Bakers', a: 'Commercial Market', c: ['Bakery', 'Cafe'], p: 2, r: 4.2, d: 'Popular bakery chain with fresh bread, cakes, savouries and a cafe section.', i: [
    'Chicken Patty|S|200|1', 'Chicken Tikka Sandwich|S|380|1', 'Chicken Fajita Roll|W|320|1', 'Club Sandwich|S|520|1', 'Chicken Pizza (Small)|P|620|1', 'Chocolate Fudge Cake Slice|D|380|1', 'Black Forest Pastry|D|260|1', 'Cheesecake Slice|D|420|1', 'Donut|D|160|1', 'Cappuccino|Dr|320|1', 'Fresh Juice|Dr|280|1'] },
  { n: 'Layers Bakery & Cafe', a: 'Bahria Town', c: ['Bakery', 'Cafe', 'Continental'], p: 3, r: 4.4, d: 'Cafe and bakery with all-day breakfast, sandwiches and signature cakes.', i: [
    'Layers Club Sandwich|S|1090|1', 'Grilled Chicken Sandwich|S|990|1', 'Chicken Alfredo Pasta|Cu|1290|1', 'Chicken Tikka Wrap|W|890|1', 'Pancake Stack|Br|890|1', 'Eggs Benedict|Br|1050|1', 'Greek Salad|Sa|890|2', 'Red Velvet Cake Slice|D|590|1', 'Tiramisu Cup|D|620|1', 'Cappuccino|Dr|450|1', 'Mint Lemonade|Dr|320|1'] },
  { n: 'Gourmet Bakers', a: 'F-7', c: ['Bakery', 'Cafe'], p: 2, r: 4.2, d: 'Bakery and cafe with breads, cakes, patties and light meals.', i: [
    'Chicken Patty|S|210|1', 'Chicken Tikka Roll|W|360|1', 'Chicken Sandwich|S|420|1', 'Chicken Fajita Pizza (Small)|P|690|1', 'Cinnamon Roll|D|290|1', 'Chocolate Truffle Pastry|D|320|1', 'Fruit Tart|D|340|1', 'Cappuccino|Dr|360|1', 'Soft Drink (345ml)|Dr|140|1'] },
  { n: 'Baskin Robbins', a: 'Blue Area', c: ['Cafe', 'Bakery'], p: 3, r: 4.2, d: 'Ice cream parlour with scoops, sundaes and shakes.', i: [
    'Single Scoop|D|390|1', 'Double Scoop|D|690|1', 'Sundae|D|790|1', 'Banana Split|D|890|1', 'Chocolate Shake|Dr|620|1', 'Ice Cream Cake (1 lb)|D|2400|6', 'Family Pack (1 litre)|D|1650|4'] },
  { n: 'Hoopers', a: 'F-7', c: ['Cafe', 'Bakery'], p: 2, r: 4.0, d: 'Pakistani ice cream brand with cones, sundaes and shakes.', i: [
    'Single Scoop|D|250|1', 'Double Scoop|D|450|1', 'Kulfi|D|300|1', 'Chocolate Sundae|D|550|1', 'Falooda|D|520|1', 'Milkshake|Dr|420|1', 'Family Pack (1 litre)|D|1150|4'] },
  { n: 'Movenpick', a: 'Blue Area', c: ['Cafe', 'Bakery'], p: 4, r: 4.3, d: 'Swiss premium ice cream and cafe menu.', i: [
    'Swiss Chocolate Ice Cream (2 scoops)|D|1050|1', 'Belgian Waffle with Ice Cream|D|1350|1', 'Sundae Supreme|D|1450|1', 'Club Sandwich|S|1450|1', 'Grilled Chicken Sandwich|S|1350|1', 'Caesar Salad|Sa|1250|2', 'Cappuccino|Dr|590|1', 'Fresh Juice|Dr|620|1'] },
  { n: 'Butlers Chocolate Cafe', a: 'F-6', c: ['Cafe', 'Bakery'], p: 3, r: 4.1, d: 'Chocolate cafe with hot chocolate, desserts and light meals.', i: [
    'Chicken Panini|S|990|1', 'Pasta Penne Arrabbiata|Cu|1250|1', 'Chocolate Brownie|D|450|1', 'Chocolate Cake Slice|D|620|1', 'Waffles with Chocolate|D|890|1', 'Hot Chocolate|Dr|520|1', 'Iced Latte|Dr|560|1'] },
  { n: 'Burning Brownie', a: 'F-6', c: ['Cafe', 'Bakery'], p: 3, r: 4.2, d: 'Dessert cafe known for warm brownies and cheesecakes.', i: [
    'Warm Brownie with Ice Cream|D|790|1', 'Cheesecake Slice|D|690|1', 'Chocolate Lava Cake|D|690|1', 'Chicken Sandwich|S|890|1', 'Pasta Alfredo|Cu|1190|1', 'Cappuccino|Dr|420|1', 'Iced Mocha|Dr|560|1'] },
  { n: 'Street 1 Cafe', a: 'F-7', c: ['Cafe', 'Continental', 'Fast Food'], p: 3, r: 4.1, d: 'Casual cafe with burgers, pasta, sandwiches and shakes.', i: [
    'Crispy Chicken Burger|Bu|1090|1', 'Beef Burger|Bu|1190|1', 'Chicken Alfredo Pasta|Cu|1290|1', 'Club Sandwich|S|1150|1', 'Grilled Chicken Wrap|W|990|1', 'Loaded Fries|Si|690|2', 'Caesar Salad|Sa|990|2', 'Oreo Shake|Dr|590|1', 'Lemonade|Dr|320|1', 'Brownie|D|490|1'] },
  { n: 'Shinwari Restaurant', a: 'G-9', c: ['Pakistani', 'BBQ', 'Desi'], p: 2, r: 4.1, d: 'Peshawari-style karahi, tikka and Kabuli pulao.', i: [
    'Mutton Karahi (Half)|K|3000|2', 'Mutton Karahi (Full)|K|5800|4', 'Chicken Karahi (Half)|K|1800|2', 'Chicken Karahi (Full)|K|3400|4', 'Mutton Tikka (Half kg)|B|3400|2', 'Chicken Tikka (Leg Piece)|B|520|1', 'Kabuli Pulao|Bi|900|1', 'Peshawari Naan|N|90|1', 'Roti|N|40|1', 'Kahwa|Dr|140|1', 'Soft Drink (345ml)|Dr|130|1'] },
  { n: "Salt'n Pepper Village", a: 'F-6', c: ['Pakistani', 'Desi', 'BBQ'], p: 3, r: 4.2, d: 'Village-themed family restaurant with a wide Pakistani menu.', i: [
    'Chicken Karahi (Half)|K|2100|2', 'Chicken Karahi (Full)|K|3900|4', 'Mutton Karahi (Half)|K|3500|2', 'Chicken Handi (Full)|Cu|2700|3', 'Daal Fry|Cu|750|2', 'Chicken Biryani|Bi|900|1', 'Malai Boti (8pc)|B|1500|2', 'Seekh Kebab (4pc)|B|1050|2', 'Naan|N|90|1', 'Roti|N|50|1', 'Raita|Sa|200|2', 'Mint Lassi|Dr|320|1', 'Kheer|D|380|1'] },
  { n: 'Pappasallis', a: 'F-6', c: ['Pizza', 'Continental'], p: 3, r: 4.2, d: 'Pizzeria with thin-crust pizzas, pasta and Italian starters.', i: [
    'Margherita Pizza (Medium)|P|1790|2', 'Chicken Tikka Pizza (Medium)|P|1990|2', 'Pepperoni Pizza (Large)|P|2490|3', 'BBQ Chicken Pizza (Large)|P|2590|3', 'Garlic Bread|Si|590|2', 'Chicken Wings (6pc)|Si|790|2', 'Penne Arrabbiata|Cu|1190|1', 'Lasagna|Cu|1590|1', 'Caesar Salad|Sa|990|2', 'Tiramisu|D|790|1', 'Soft Drink (345ml)|Dr|170|1'] },
  { n: 'Pizza Max', a: 'Bahria Town', c: ['Pizza', 'Fast Food'], p: 2, r: 4.0, d: 'Pizza chain with deals, wings and pasta.', i: [
    'Chicken Tikka Pizza (Medium)|P|1290|2', 'Chicken Fajita Pizza (Large)|P|1890|3', 'Pepperoni Pizza (Large)|P|1990|3', 'Veggie Pizza (Medium)|P|1190|2', 'Chicken Wings (6pc)|Si|520|2', 'Garlic Bread|Si|360|2', 'Chicken Pasta|Cu|790|1', 'Soft Drink 1.5L|Dr|290|3', 'Soft Drink (345ml)|Dr|140|1'] },
  { n: 'OPTP (One Potato Two Potato)', a: 'F-7', c: ['Fast Food', 'Continental', 'Cafe'], p: 2, r: 4.2, d: 'Loaded baked potatoes, burgers and fries.', i: [
    'Loaded Baked Potato (Chicken)|Si|890|1', 'Cheesy Baked Potato|Si|790|1', 'Crispy Chicken Burger|Bu|890|1', 'Beef Burger|Bu|990|1', 'Chicken Wrap|W|820|1', 'Loaded Fries|Si|590|2', 'Garden Salad|Sa|620|2', 'Brownie|D|420|1', 'Soft Drink (345ml)|Dr|160|1', 'Lemonade|Dr|300|1'] },
  { n: 'Cosa Nostra', a: 'F-7', c: ['Continental', 'Pizza'], p: 4, r: 4.3, d: 'Italian restaurant with pasta, pizza and grills.', i: [
    'Margherita Pizza (Medium)|P|2000|2', 'Pepperoni Pizza (Large)|P|2600|3', 'Chicken Alfredo|Cu|1950|1', 'Beef Lasagna|Cu|2200|1', 'Grilled Chicken Steak|B|2300|1', 'Caesar Salad|Sa|1250|2', 'Garlic Bread|Si|650|2', 'Tiramisu|D|950|1', 'Cappuccino|Dr|480|1', 'Fresh Lime Soda|Dr|340|1'] },
  { n: 'Mei Kong', a: 'F-6', c: ['Chinese'], p: 3, r: 4.0, d: 'Chinese restaurant with soups, wok dishes and rice.', i: [
    'Chicken Manchurian|Ch|1350|2', 'Sweet & Sour Chicken|Ch|1350|2', 'Chilli Beef|Ch|1590|2', 'Chicken Chowmein|Ch|1150|2', 'Special Fried Rice|R|1050|2', 'Chicken Corn Soup|Si|520|1', 'Hot & Sour Soup|Si|540|1', 'Spring Rolls (4pc)|Si|650|2', 'Jasmine Tea|Dr|200|1', 'Soft Drink (345ml)|Dr|170|1'] },
  { n: 'Chicken Cottage', a: 'Saddar', c: ['Fast Food', 'Burgers'], p: 2, r: 3.9, d: 'Fried chicken, burgers and wraps.', i: [
    'Zinger Burger|Bu|560|1', 'Chicken Fillet Burger|Bu|520|1', 'Crispy Chicken (2pc)|F|620|1', 'Crispy Chicken (4pc)|F|1150|2', 'Chicken Wrap|W|520|1', 'Fries|Si|230|1', 'Nuggets (6pc)|Si|420|2', 'Family Bucket (8pc + Fries + Drink)|F|3200|4', 'Soft Drink (345ml)|Dr|140|1'] },
];
