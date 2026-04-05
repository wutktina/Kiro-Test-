// Famous artworks — mix of classic and modern/contemporary
// Using Wikimedia Commons URLs (commons/) which allow hotlinking
// Non-commons URLs use referrerpolicy="no-referrer" + gradient fallback
const ARTWORKS = [
  // ── Contemporary & Modern ──
  {
    title: 'Composition VIII',
    artist: 'Wassily Kandinsky',
    year: 1923,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/Vassily_Kandinsky%2C_1923_-_Composition_8%2C_huile_sur_toile%2C_140_cm_x_201_cm%2C_Mus%C3%A9e_Guggenheim%2C_New_York.jpg/500px-Vassily_Kandinsky%2C_1923_-_Composition_8%2C_huile_sur_toile%2C_140_cm_x_201_cm%2C_Mus%C3%A9e_Guggenheim%2C_New_York.jpg',
    colors: ['#f0e8d0','#e8c840','#3a3a8a','#c85050','#1a1a2a']
  },
  {
    title: 'Girl with Balloon',
    artist: 'Banksy',
    year: 2002,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/73/Banksy_Girl_and_Heart_Balloon_%282840632113%29.jpg/300px-Banksy_Girl_and_Heart_Balloon_%282840632113%29.jpg',
    colors: ['#d82020','#1a1a1a','#e8e0d0','#c0b8a8','#f0e8e0']
  },
  {
    title: 'Nighthawks',
    artist: 'Edward Hopper',
    year: 1942,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/Nighthawks_by_Edward_Hopper_1942.jpg/500px-Nighthawks_by_Edward_Hopper_1942.jpg',
    colors: ['#0a1a0a','#2a4a2a','#c8a84e','#8b4513','#e8d870']
  },
  {
    title: 'Starry Night',
    artist: 'Vincent van Gogh',
    year: 1889,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg/500px-Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg',
    colors: ['#1a3050','#2a5890','#4890d0','#c8a850','#0d1820']
  },
  {
    title: 'The Great Wave off Kanagawa',
    artist: 'Katsushika Hokusai',
    year: 1831,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Tsunami_by_hokusai_19th_century.jpg/500px-Tsunami_by_hokusai_19th_century.jpg',
    colors: ['#1b4f72','#5dade2','#f7f0e0','#d4c89a','#2e4053']
  },
  {
    title: 'Girl with a Pearl Earring',
    artist: 'Johannes Vermeer',
    year: 1665,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/1665_Girl_with_a_Pearl_Earring.jpg/300px-1665_Girl_with_a_Pearl_Earring.jpg',
    colors: ['#101010','#2c5f7c','#d4b896','#f5e6c8','#c8a040']
  },
  {
    title: 'Water Lilies',
    artist: 'Claude Monet',
    year: 1906,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/aa/Claude_Monet_-_Water_Lilies_-_1906%2C_Ryerson.jpg/500px-Claude_Monet_-_Water_Lilies_-_1906%2C_Ryerson.jpg',
    colors: ['#4a7c59','#7ab648','#3b6e8f','#8fbc8f','#2d5a27']
  },
  {
    title: 'The Kiss',
    artist: 'Gustav Klimt',
    year: 1908,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/The_Kiss_-_Gustav_Klimt_-_Google_Cultural_Institute.jpg/300px-The_Kiss_-_Gustav_Klimt_-_Google_Cultural_Institute.jpg',
    colors: ['#c9a84c','#8b6914','#d4a017','#3a3a2a','#f0d060']
  },
  {
    title: 'Sunflowers',
    artist: 'Vincent van Gogh',
    year: 1888,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Vincent_Willem_van_Gogh_127.jpg/300px-Vincent_Willem_van_Gogh_127.jpg',
    colors: ['#d4a017','#f0d060','#c8a84e','#8b6914','#e8c840']
  },
  {
    title: 'Impression, Sunrise',
    artist: 'Claude Monet',
    year: 1872,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Monet_-_Impression%2C_Sunrise.jpg/500px-Monet_-_Impression%2C_Sunrise.jpg',
    colors: ['#4a6a8a','#e87040','#6a8aaa','#8aaaba','#c05030']
  },
  {
    title: 'The Scream',
    artist: 'Edvard Munch',
    year: 1893,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Edvard_Munch%2C_1893%2C_The_Scream%2C_oil%2C_tempera_and_pastel_on_cardboard%2C_91_x_73_cm%2C_National_Gallery_of_Norway.jpg/300px-Edvard_Munch%2C_1893%2C_The_Scream%2C_oil%2C_tempera_and_pastel_on_cardboard%2C_91_x_73_cm%2C_National_Gallery_of_Norway.jpg',
    colors: ['#e87040','#c85030','#4a6a8a','#f0a060','#2a3a5a']
  },
  {
    title: 'Almond Blossoms',
    artist: 'Vincent van Gogh',
    year: 1890,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Vincent_van_Gogh_-_Almond_blossom_-_Google_Art_Project.jpg/500px-Vincent_van_Gogh_-_Almond_blossom_-_Google_Art_Project.jpg',
    colors: ['#5a9aba','#8ac0d8','#ffffff','#4a8aaa','#a0d8e8']
  },
  {
    title: 'The Birth of Venus',
    artist: 'Sandro Botticelli',
    year: 1485,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg/500px-Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg',
    colors: ['#6b9e8a','#d4b896','#8fc1a9','#e8d5b7','#4a7c6a']
  },
  {
    title: 'Wanderer above the Sea of Fog',
    artist: 'Caspar David Friedrich',
    year: 1818,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg/300px-Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg',
    colors: ['#8a9aaa','#b0c0d0','#4a5a6a','#d0d8e0','#2a3a4a']
  },
  {
    title: 'The Night Watch',
    artist: 'Rembrandt',
    year: 1642,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/The_Night_Watch_-_HD.jpg/500px-The_Night_Watch_-_HD.jpg',
    colors: ['#0a0a08','#2a2a18','#c8a84e','#8a7a3a','#f0d060']
  },
  {
    title: 'Café Terrace at Night',
    artist: 'Vincent van Gogh',
    year: 1888,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Van_Gogh_-_Terrasse_des_Caf%C3%A9s_an_der_Place_du_Forum_in_Arles_am_Abend1.jpeg/300px-Van_Gogh_-_Terrasse_des_Caf%C3%A9s_an_der_Place_du_Forum_in_Arles_am_Abend1.jpeg',
    colors: ['#c8a84e','#1a2a5a','#f0d060','#3a3a6a','#8a7a3a']
  },
  {
    title: 'The Garden of Earthly Delights',
    artist: 'Hieronymus Bosch',
    year: 1510,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/96/The_Garden_of_earthly_delights.jpg/500px-The_Garden_of_earthly_delights.jpg',
    colors: ['#4a7a4a','#8ab88a','#c8a070','#2a4a2a','#d8c8a0']
  },
  {
    title: 'A Wheatfield with Cypresses',
    artist: 'Vincent van Gogh',
    year: 1889,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Wheat-Field-with-Cypresses-%281889%29-Vincent-van-Gogh-Met.jpg/500px-Wheat-Field-with-Cypresses-%281889%29-Vincent-van-Gogh-Met.jpg',
    colors: ['#6a8a3a','#a0c060','#5a8aba','#d4c870','#2a4a2a']
  },
  {
    title: 'The Red Vineyard',
    artist: 'Vincent van Gogh',
    year: 1888,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Red_vineyards.jpg/500px-Red_vineyards.jpg',
    colors: ['#c83030','#e87040','#4a6a2a','#f0a060','#8a3020']
  },
  {
    title: 'Whistler\'s Mother',
    artist: 'James McNeill Whistler',
    year: 1871,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Whistlers_Mother_high_res.jpg/500px-Whistlers_Mother_high_res.jpg',
    colors: ['#2a2a2a','#5a5a5a','#8a8a7a','#c8c0b0','#1a1a1a']
  },
  {
    title: 'Broadway Boogie Woogie',
    artist: 'Piet Mondrian',
    year: 1943,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Piet_Mondriaan%2C_1942_-_Broadway_Boogie_Woogie.jpg/400px-Piet_Mondriaan%2C_1942_-_Broadway_Boogie_Woogie.jpg',
    colors: ['#f0e8d0','#e8c020','#d03020','#2040a0','#f8f0e0']
  },
  {
    title: 'Composition with Red, Blue and Yellow',
    artist: 'Piet Mondrian',
    year: 1930,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Piet_Mondriaan%2C_1930_-_Mondrian_Composition_II_in_Red%2C_Blue%2C_and_Yellow.jpg/300px-Piet_Mondriaan%2C_1930_-_Mondrian_Composition_II_in_Red%2C_Blue%2C_and_Yellow.jpg',
    colors: ['#d82020','#2040a0','#e8d830','#ffffff','#1a1a1a']
  },
  {
    title: 'Suprematist Composition',
    artist: 'Kazimir Malevich',
    year: 1916,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/Suprematist_Composition_-_Kazimir_Malevich.jpg/300px-Suprematist_Composition_-_Kazimir_Malevich.jpg',
    colors: ['#f0e8d8','#1a1a80','#d83020','#e8c830','#2a2a2a']
  },
  {
    title: 'Several Circles',
    artist: 'Wassily Kandinsky',
    year: 1926,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Vassily_Kandinsky%2C_1926_-_Several_Circles%2C_Gugg_0910_25.jpg/400px-Vassily_Kandinsky%2C_1926_-_Several_Circles%2C_Gugg_0910_25.jpg',
    colors: ['#0a0a1a','#2060a0','#c83040','#e8c040','#4080c0']
  },
  {
    title: 'Yellow-Red-Blue',
    artist: 'Wassily Kandinsky',
    year: 1925,
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Vassily_Kandinsky%2C_1925_-_Yellow-Red-Blue.jpg/500px-Vassily_Kandinsky%2C_1925_-_Yellow-Red-Blue.jpg',
    colors: ['#e8d040','#c83030','#2050a0','#d0b880','#4a3a6a']
  },
  // ── Fair-use images (will use gradient fallback if blocked) ──
  {
    title: 'No. 61 (Rust and Blue)',
    artist: 'Mark Rothko',
    year: 1953,
    img: 'https://upload.wikimedia.org/wikipedia/en/8/86/Rothko_No_61_Rust_and_Blue.jpg',
    colors: ['#8b3a1a','#b85c30','#3a5a8a','#c47040','#1e3a5c']
  },
  {
    title: 'Orange, Red, Yellow',
    artist: 'Mark Rothko',
    year: 1961,
    img: 'https://upload.wikimedia.org/wikipedia/en/3/3a/Rothko_Orange_Red_Yellow.jpg',
    colors: ['#e85020','#d43010','#e8a020','#c04018','#f0c040']
  },
  {
    title: 'Campbell\'s Soup Cans',
    artist: 'Andy Warhol',
    year: 1962,
    img: 'https://upload.wikimedia.org/wikipedia/en/9/95/Campbell%27s_Soup_Cans_MOMA_reduced_80%25.jpg',
    colors: ['#c82020','#ffffff','#d4a840','#f0e0c0','#1a1a1a']
  },
  {
    title: 'Guernica',
    artist: 'Pablo Picasso',
    year: 1937,
    img: 'https://upload.wikimedia.org/wikipedia/en/7/74/Guernica.jpg',
    colors: ['#101010','#3a3a3a','#7a7a7a','#b8b8b8','#f0f0f0']
  },
  {
    title: 'The Persistence of Memory',
    artist: 'Salvador Dalí',
    year: 1931,
    img: 'https://upload.wikimedia.org/wikipedia/en/d/dd/The_Persistence_of_Memory.jpg',
    colors: ['#c8a84e','#5a7fa5','#8b6914','#d4c088','#3a2f1a']
  },
  {
    title: 'Black in Deep Red',
    artist: 'Mark Rothko',
    year: 1957,
    img: 'https://upload.wikimedia.org/wikipedia/en/4/46/Black_in_Deep_Red%2C_1957.jpg',
    colors: ['#8a1818','#b02020','#1a0808','#c03030','#600808']
  },
  {
    title: 'IKB 79',
    artist: 'Yves Klein',
    year: 1959,
    img: 'https://upload.wikimedia.org/wikipedia/en/3/38/IKB_79.jpg',
    colors: ['#002fa7','#0030b0','#0028a0','#0035b8','#001880']
  },
  {
    title: 'Convergence',
    artist: 'Jackson Pollock',
    year: 1952,
    img: 'https://upload.wikimedia.org/wikipedia/en/5/5c/Convergence_%28Pollock%29.jpg',
    colors: ['#1a1a1a','#d8d0b0','#c83020','#e8c830','#2060a0']
  },
  {
    title: 'Drowning Girl',
    artist: 'Roy Lichtenstein',
    year: 1963,
    img: 'https://upload.wikimedia.org/wikipedia/en/d/df/Drowning_Girl.jpg',
    colors: ['#2060c0','#ffffff','#e8d040','#1a1a1a','#4080d0']
  },
  {
    title: 'Pumpkin',
    artist: 'Yayoi Kusama',
    year: 1994,
    img: 'https://upload.wikimedia.org/wikipedia/en/6/6e/Yayoi_Kusama_Pumpkin_1994.jpg',
    colors: ['#e8b010','#f0c830','#1a1a1a','#d09808','#f8d848']
  },
];
