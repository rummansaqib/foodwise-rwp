import { RestDef } from './restaurantDefinition';

// Desi, BBQ, karahi and traditional Pakistani restaurants
export const PART1: RestDef[] = [
  { n: 'Bundu Khan', a: 'Saddar', c: ['Pakistani', 'BBQ', 'Desi'], p: 2, r: 4.2, d: 'Iconic Pakistani BBQ house known for karahi, tikka and seekh kebabs.', i: [
    'Chicken Karahi (Half)|K|1700|2|Medium/Spicy|High Protein/Low Sugar', 'Chicken Karahi (Full)|K|3200|4|Medium/Spicy|High Protein/Low Sugar', 'Mutton Karahi (Half)|K|2900|2|Medium/Spicy|High Protein', 'Mutton Karahi (Full)|K|5600|4', 'Chicken Tikka (Leg Piece)|B|520|1', 'Chicken Malai Boti (8pc)|B|1350|2', 'Seekh Kebab (4pc)|B|950|2', 'Mutton Chops (6pc)|B|2400|2',
    'Chicken Biryani|Bi|650|1', 'Daal Mash|Cu|650|2|Mild/Medium|Vegetarian/Balanced', 'Roti|N|35|1', 'Naan|N|60|1', 'Garlic Naan|N|130|1', 'Green Salad|Sa|350|4', 'Raita|Sa|150|2', 'Kheer|D|300|1', 'Soft Drink (345ml)|Dr|130|1'] },
  { n: 'Savour Foods', a: 'Saddar', c: ['Pakistani', 'Biryani', 'Desi'], p: 2, r: 4.3, d: 'Famous for Savour Pulao Kabab, chicken pulao, broast and family deals.', i: [
    'Pulao Kabab|Bi|450|1', 'Chicken Pulao|Bi|430|1', 'Chicken Pulao Special Plate|Bi|690|1', 'Special Picnic Pack|Bi|1150|3', 'Savour Krispo Broast (2pc)|F|750|1', 'Savour Krispo Wings (6pc)|Si|560|2', 'Savour Chicken Burger|Bu|520|1', 'Chicken Roast (Half)|B|1150|2',
    'Wings Family Basket (36pc)|F|3300|6', 'Raita|Sa|120|1', 'Salad|Sa|180|2', 'Zarda|D|260|1', 'Kheer|D|230|1', 'Soft Drink (345ml)|Dr|120|1', 'Mineral Water|Dr|90|1'] },
  { n: 'Butt Karahi', a: 'Bahria Town', c: ['Pakistani', 'BBQ', 'Desi'], p: 2, r: 4.1, d: 'Lahori-style karahi and tikka specialists with branches across the twin cities.', i: [
    'Chicken Karahi (Half)|K|1800|2', 'Chicken Karahi (Full)|K|3400|4', 'Mutton Karahi (Half)|K|3100|2', 'Mutton Karahi (Full)|K|6000|4', 'Chicken Tikka Karahi (Full)|K|3600|4', 'Namkeen Karahi (Full)|K|3800|4', 'Chicken Tikka (Leg Piece)|B|500|1', 'Chicken Malai Boti (8pc)|B|1300|2',
    'Seekh Kebab (4pc)|B|900|2', 'Fried Fish Plate|B|1800|2', 'Roti|N|35|1', 'Naan|N|65|1', 'Kulcha|N|90|1', 'Green Salad|Sa|300|4', 'Raita|Sa|150|2', 'Soft Drink (345ml)|Dr|130|1'] },
  { n: 'Dumpukht', a: 'F-7', c: ['Pakistani', 'Desi', 'Biryani'], p: 3, r: 4.3, d: 'Slow-cooked dum dishes, handi and Mughlai classics in Islamabad.', i: [
    'Chicken Dum Biryani|Bi|1250|1', 'Mutton Dum Biryani|Bi|1750|1', 'Chicken Handi (Full)|Cu|2600|3', 'Mutton Handi (Full)|Cu|3900|3', 'Butter Chicken|Cu|1950|2', 'Mutton Nihari|Cu|2200|2', 'Chicken Seekh Kebab (4pc)|B|1150|2', 'Reshmi Kebab (6pc)|B|1550|2',
    'Daal Makhani|Cu|950|2', 'Plain Naan|N|90|1', 'Butter Naan|N|140|1', 'Garlic Naan|N|160|1', 'Mixed Raita|Sa|250|2', 'Gulab Jamun (2pc)|D|420|1', 'Fresh Lime Soda|Dr|290|1'] },
  { n: 'Anarkali Restaurant', a: 'Murree Road', c: ['Pakistani', 'Desi', 'BBQ'], p: 2, r: 4.0, d: 'Family restaurant serving Pakistani and Mughlai dishes in Rawalpindi.', i: [
    'Chicken Karahi (Half)|K|1650|2', 'Chicken Karahi (Full)|K|3100|4', 'Mutton Karahi (Half)|K|2800|2', 'Chicken Handi (Full)|Cu|2400|3', 'Chicken Biryani|Bi|600|1', 'Chicken Tikka (Leg Piece)|B|480|1', 'Seekh Kebab (4pc)|B|880|2', 'Daal Fry|Cu|600|2',
    'Roti|N|35|1', 'Naan|N|60|1', 'Green Salad|Sa|300|4', 'Kheer|D|280|1', 'Soft Drink (345ml)|Dr|130|1'] },
  { n: 'Zameer Ansari', a: 'Saddar', c: ['BBQ', 'Desi', 'Pakistani'], p: 2, r: 4.1, d: 'Legendary tikka, boti and BBQ spot loved across the twin cities.', i: [
    'Chicken Tikka (Leg Piece)|B|480|1', 'Chicken Tikka (Chest Piece)|B|480|1', 'Chicken Malai Boti (8pc)|B|1250|2', 'Beef Boti (8pc)|B|1450|2', 'Mutton Chops (6pc)|B|2300|2', 'Seekh Kebab (4pc)|B|900|2', 'Chicken Karahi (Half)|K|1650|2', 'Chicken Karahi (Full)|K|3100|4',
    'Roti|N|35|1', 'Naan|N|60|1', 'Mint Chutney Raita|Sa|140|2', 'Green Salad|Sa|250|3', 'Soft Drink (345ml)|Dr|130|1'] },
  { n: 'Charsi Tikka', a: 'Blue Area', c: ['BBQ', 'Pakistani', 'Desi'], p: 3, r: 4.2, d: 'Peshawari-style mutton and chicken charsi tikka, karahi and chapli kebab.', i: [
    'Mutton Charsi Tikka (Half kg)|B|3300|2', 'Mutton Charsi Karahi (Half)|K|3200|2', 'Mutton Charsi Karahi (Full)|K|6200|4', 'Chicken Karahi (Half)|K|1900|2', 'Chapli Kebab (2pc)|B|750|1', 'Lamb Chops (6pc)|B|2700|2', 'Chicken Tikka (Leg Piece)|B|520|1', 'Peshawari Naan|N|110|1', 'Roti|N|45|1',
    'Green Tea (Kahwa)|Dr|180|1', 'Soft Drink (345ml)|Dr|150|1', 'Mixed Salad|Sa|350|4'] },
  { n: 'Student Biryani', a: 'Commercial Market', c: ['Biryani', 'Pakistani'], p: 1, r: 4.0, d: 'Karachi-style spicy biryani, a student favourite for decades.', i: [
    'Chicken Biryani (Single)|Bi|520|1', 'Beef Biryani (Single)|Bi|540|1', 'Chicken Biryani (Double)|Bi|900|2', 'Special Biryani Family Pack|Bi|2300|4', 'Chicken Pulao|Bi|450|1', 'Chicken Roast (Quarter)|B|520|1', 'Raita|Sa|90|1', 'Salad|Sa|120|2', 'Soft Drink (345ml)|Dr|110|1'] },
  { n: 'Bar.B.Q Tonight', a: 'F-6', c: ['BBQ', 'Pakistani', 'Desi'], p: 3, r: 4.4, d: 'Rooftop-style BBQ restaurant with grills, handi and desserts.', i: [
    'Chicken Tikka (2pc)|B|950|1', 'Malai Boti (8pc)|B|1600|2', 'Mutton Chops (6pc)|B|2900|2', 'BBQ Platter (for 2)|B|3200|2', 'BBQ Platter (for 4)|B|6100|4', 'Chicken Handi (Full)|Cu|2900|3', 'Mutton Karahi (Half)|K|3600|2', 'Chicken Biryani|Bi|1050|1',
    'Naan|N|110|1', 'Garlic Naan|N|170|1', 'Raita|Sa|220|2', 'Salad|Sa|420|4', 'Kulfi Falooda|D|520|1', 'Mint Margarita|Dr|330|1'] },
  { n: 'Monal Islamabad', a: 'F-6', c: ['Pakistani', 'Continental', 'BBQ'], p: 4, r: 4.5, d: 'Hilltop fine-dining with panoramic views, BBQ, pizza and continental dishes.', i: [
    'Monal Special Chicken Karahi (Full)|K|4200|4', 'Mutton Karahi (Full)|K|7200|4', 'Chicken Tikka (2pc)|B|1100|1', 'Reshmi Kebab (6pc)|B|1900|2', 'Mixed Grill Platter|B|4800|3', 'Grilled Chicken Steak|B|2100|1', 'Chicken Alfredo Pasta|Cu|1700|1', 'Margherita Pizza (Medium)|P|2100|2',
    'Butter Naan|N|170|1', 'Garlic Naan|N|190|1', 'Caesar Salad|Sa|1100|2', 'Chocolate Lava Cake|D|820|1', 'Fresh Juice|Dr|520|1'] },
  { n: 'Des Pardes', a: 'F-7', c: ['Pakistani', 'Desi'], p: 3, r: 4.2, d: 'Desi dhaba-style Punjabi menu with chulha karahi and fresh tandoor.', i: [
    'Chulha Chicken Karahi (Half)|K|2100|2', 'Chulha Chicken Karahi (Full)|K|3900|4', 'Palak Paneer|Cu|1100|2', 'Daal Tarka|Cu|750|2', 'Chicken Biryani|Bi|950|1', 'Chicken Tikka (Leg Piece)|B|650|1', 'Tandoori Roti|N|60|1', 'Plain Naan|N|90|1', 'Lassi (Sweet/Salted)|Dr|300|1', 'Gajar Halwa|D|450|1'] },
  { n: 'Tuscany Courtyard', a: 'F-6', c: ['Continental', 'Pakistani', 'Cafe'], p: 4, r: 4.3, d: 'Elegant courtyard dining with Italian, steaks and Pakistani specials.', i: [
    'Grilled Chicken Steak|B|2400|1', 'Ribeye Steak|B|4200|1', 'Chicken Alfredo Pasta|Cu|1900|1', 'Margherita Pizza (Medium)|P|2200|2', 'Pepperoni Pizza (Medium)|P|2500|2', 'Mutton Karahi (Half)|K|3900|2', 'Club Sandwich|S|1450|1', 'Caesar Salad|Sa|1200|2', 'Tiramisu|D|950|1', 'Cappuccino|Dr|480|1', 'Fresh Lime Soda|Dr|340|1'] },
  { n: 'Chaaye Khana', a: 'F-6', c: ['Cafe', 'Pakistani'], p: 2, r: 4.2, d: 'Trendy tea house serving desi chai alongside light meals and breakfast.', i: [
    'Desi Breakfast (Halwa Puri)|Br|750|1', 'Anda Paratha|Br|420|1', 'Chicken Sandwich|S|650|1', 'Club Sandwich|S|850|1', 'Chicken Karahi Box|K|1500|2', 'Samosa Chaat|Si|320|1', 'Doodh Patti Chai|Dr|240|1', 'Kashmiri Chai|Dr|320|1', 'Gulab Jamun (2pc)|D|320|1', 'Cinnamon Roll|D|360|1'] },
  { n: 'Nirala Sweets', a: 'Commercial Market', c: ['Bakery', 'Pakistani'], p: 2, r: 4.1, d: 'Sweets, savouries and a family restaurant section.', i: [
    'Aloo Paratha Breakfast|Br|420|1', 'Halwa Puri Nashta|Br|480|1', 'Samosa (2pc)|Si|130|1', 'Chicken Patty|S|220|1', 'Gulab Jamun (2pc)|D|200|1', 'Barfi (250g)|D|450|2', 'Rasmalai (2pc)|D|290|1', 'Lassi|Dr|200|1', 'Soft Drink (345ml)|Dr|110|1'] },
  { n: 'Hot N Spicy', a: 'Blue Area', c: ['Pakistani', 'Desi', 'Fast Food', 'Biryani'], p: 2, r: 4.0, d: 'Desi fast-casual with karahi boxes, rolls, biryani and BBQ.', i: [
    'Chicken Karahi Box|K|1500|2', 'Chicken Biryani|Bi|600|1', 'Chicken Tikka Roll|W|480|1', 'Seekh Kebab Roll|W|520|1', 'Chicken Tikka (Leg Piece)|B|470|1', 'Daal Fry|Cu|550|2', 'Naan|N|60|1', 'Roti|N|35|1', 'Raita|Sa|110|1', 'Soft Drink (345ml)|Dr|120|1'] },
  { n: 'Kababjees', a: 'Blue Area', c: ['Pakistani', 'BBQ', 'Desi', 'Biryani'], p: 3, r: 4.1, d: 'Karachi-origin BBQ chain famous for kebab platters and prawn dishes.', i: [
    'Kababjees Special Platter|B|3300|3', 'Chicken Malai Boti (8pc)|B|1450|2', 'Beef Bihari Kebab (6pc)|B|1650|2', 'Chicken Seekh Kebab (4pc)|B|1050|2', 'Prawn Tempura|Si|1650|2', 'Chicken Karahi (Half)|K|2000|2', 'Chicken Biryani|Bi|850|1', 'Naan|N|90|1', 'Roti|N|45|1', 'Mint Raita|Sa|180|2', 'Soft Drink (345ml)|Dr|150|1', 'Kheer|D|340|1'] },
];
