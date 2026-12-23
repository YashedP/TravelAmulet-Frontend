import type { Answer } from './types'

/**
 * Sample answers. Every claim is written by hand from the quoted words of its
 * passage; answers.test.ts fails if a quote is not in the passage it names.
 */
export const answers = {
  climbing: {
    id: 'climbing',
    question:
      'Somewhere warm in February with good climbing, under $1,500 for a week, safe to go alone',
    phrases: [
      { text: 'Somewhere ' },
      { text: 'warm in February', need: 'warm' },
      { text: ' with ' },
      { text: 'good climbing', need: 'climbing' },
      { text: ', ' },
      { text: 'under $1,500 for a week', need: 'budget' },
      { text: ', ' },
      { text: 'safe to go alone', need: 'alone' },
    ],
    month: 1,
    needs: [
      { id: 'warm', label: 'Warm in February', kind: 'weather' },
      { id: 'climbing', label: 'Good climbing', kind: 'guide' },
      { id: 'budget', label: 'Cost', kind: 'guide' },
      { id: 'alone', label: 'Going alone', kind: 'safety' },
    ],
    lead: [
      { text: 'Ton Sai fits best. ' },
      {
        text: 'Winter is probably the best time to climb there',
        cite: {
          passage: 'tonsai-season',
          quote:
            'The best time to climb is probably during the winter months when its cooler',
        },
      },
      { text: ', and ' },
      {
        text: 'it is easy to turn up alone and meet a partner',
        cite: {
          passage: 'tonsai-partner',
          quote:
            "It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone",
        },
      },
      { text: '. ' },
      {
        text: 'Rai Leh is five minutes away by longtail boat',
        cite: {
          passage: 'tonsai-getin',
          quote: 'Rai Leh is a five minute longtail ride',
        },
      },
      { text: ' and has ' },
      {
        text: 'over seven hundred bolted routes',
        cite: {
          passage: 'raileh-climb',
          quote: 'over seven hundred bolted routes up limestone faces',
        },
      },
      { text: '.' },
    ],
    places: [
      {
        place: 'ton-sai',
        claims: [
          {
            need: 'climbing',
            text: 'As many routes as Rai Leh, with a number of climbing schools and guide companies.',
            cite: {
              passage: 'tonsai-routes',
              quote:
                'Ton Sai offering as many routes as Rai Leh, and hosting a number of climbing schools and guide companies',
            },
          },
          {
            need: 'budget',
            text: 'Rooms can be had for a few hundred baht a night.',
            cite: {
              passage: 'raileh-budget',
              quote:
                'try neighbouring Ton Sai Beach, a ten min walk or one min longtail ride, where rooms can be had for a few hundred baht/night',
            },
          },
          {
            need: 'budget',
            text: 'A gear package with rope, shoes, harnesses and guidebook usually costs around 800 baht.',
            cite: {
              passage: 'tonsai-partner',
              quote:
                'Shops usually give you a package consisting of a guidebook, 14 quickdraws, a 60 m rope, 2 harnesses, 2 chalk bags and 2 pairs of shoes. This usually costs around 800 baht.',
            },
          },
          {
            need: 'alone',
            text: 'Partners are easy to find, so you can turn up alone. Be careful who you climb with.',
            cite: {
              passage: 'tonsai-partner',
              quote:
                "It's also very easy to meet people if you're looking for a partner, so don't be afraid to just turn up alone but do be careful about who you climb with.",
            },
          },
          {
            need: 'warm',
            text: 'Winter is cooler than the rest of the year and probably the best time to climb.',
            cite: {
              passage: 'tonsai-season',
              quote:
                'The best time to climb is probably during the winter months when its cooler',
            },
          },
        ],
        caution: {
          need: 'climbing',
          text: 'Bolts rust near the sea. Stick to new or rebolted routes.',
          cite: {
            passage: 'tonsai-bolts',
            quote:
              "Because of the proximity of the sea, the bolts tend to rust, so it's worth sticking to new or rebolted routes.",
          },
        },
      },
      {
        place: 'rai-leh',
        claims: [
          {
            need: 'climbing',
            text: 'Over seven hundred bolted limestone routes, perhaps the best winter sport climbing in the world.',
            cite: {
              passage: 'raileh-climb',
              quote:
                'perhaps the best winter sport rock climbing area in the world, with over seven hundred bolted routes up limestone faces',
            },
          },
          {
            need: 'budget',
            text: 'Room prices typically double from November to April.',
            cite: {
              passage: 'raileh-sleep',
              quote:
                'Prices typically double during high season (November-April inclusive)',
            },
          },
          {
            need: 'alone',
            text: 'Guide operators run introductory courses and rent out belay partners.',
            cite: {
              passage: 'raileh-guides',
              quote:
                'services ranging from introductory rock climbing courses to rent-a-belay partner',
            },
          },
        ],
        caution: {
          need: 'climbing',
          text: 'Most climbing is steep, with few options for beginners.',
          cite: {
            passage: 'raileh-grade',
            quote:
              'most is steep and challenging with only limited possibilities for beginners',
          },
        },
      },
      {
        place: 'tenerife',
        claims: [
          {
            need: 'climbing',
            text: 'Villa de Arico is the climbing capital: two hostels for climbers, a gear shop and routes close to town.',
            cite: {
              passage: 'tenerife-climb',
              quote:
                'Villa de Arico is the climbing capital of the island with two hostels catering for international climbing enthusiasts. There is a local climbing shop for all necessary equipment and numerous climbing routes in close range of the town',
            },
          },
          {
            need: 'budget',
            text: 'Hotels in Puerto de la Cruz are the more budget friendly choice.',
            cite: {
              passage: 'tenerife-hotels',
              quote:
                'more budget friendly alternative is searching for a hotel room in Puerto de la Cruz',
            },
          },
          {
            need: 'alone',
            text: 'Generally a safe place to visit. Beware of pickpockets.',
            cite: {
              passage: 'tenerife-safe',
              quote:
                'Tenerife is generally a safe place to visit but as always, beware of pickpockets.',
            },
          },
          {
            need: 'warm',
            text: 'Temperatures are mild from fall to spring.',
            cite: {
              passage: 'tenerife-climate',
              quote: 'mild temperatures from fall to spring',
            },
          },
        ],
        caution: {
          need: 'climbing',
          text: 'The rock is very sharp. Get professional advice before you climb.',
          cite: {
            passage: 'tenerife-rock',
            quote:
              'Get some professional advice before heading out anywhere for climbing. The rocks on the Canary Islands are very sharp',
          },
        },
      },
      {
        place: 'waterval-boven',
        claims: [
          {
            need: 'climbing',
            text: 'Over 600 sport routes and 150 traditional lines on quartzite cliffs.',
            cite: {
              passage: 'waterval-climb',
              quote: 'With over 600 sport routes and a 150 traditional lines',
            },
          },
          {
            need: 'budget',
            text: 'Places to stay range from luxury lodges to backpacker style.',
            cite: {
              passage: 'waterval-sleep',
              quote:
                'ranges from luxury lodges to backpacker style budget accommodation',
            },
          },
        ],
      },
      {
        place: 'hampi',
        claims: [
          {
            need: 'climbing',
            text: 'Millions of boulders, many of them scaled by climbers from all over the world.',
            cite: {
              passage: 'hampi-lead',
              quote:
                'millions of boulders surrounding the area, many of which are scaled by climbers from all over the world',
            },
          },
          {
            need: 'budget',
            text: 'Bungalows that climbers favour, close to the boulders, are listed at ₹1500 a cottage.',
            cite: {
              passage: 'hampi-stay',
              quote:
                'Close to the stream and boulder areas. Favourite hangout place for climbers. [₹1500 per cottage]',
            },
          },
          {
            need: 'warm',
            text: 'There is little shade, so walking around means a lot of direct sun.',
            cite: {
              passage: 'hampi-weather',
              quote:
                'So walking or cycling around the area involves a lot of exposure to direct sunlight.',
            },
          },
        ],
        caution: {
          need: 'alone',
          text: 'The US advisory says violent crime, including sexual assault, happens at tourist sites.',
          cite: {
            passage: 'adv-india',
            quote:
              'Violent crimes, including sexual assault, happen at tourist sites and other locations.',
          },
        },
      },
    ],
    notChecked:
      'Flight prices are not in these sources, so the $1,500 limit is not checked.',
  },
  lakes: {
    id: 'lakes',
    question:
      'An alpine lake town I can reach by train in August, for swimming and easy hikes',
    phrases: [
      { text: 'An alpine lake town I can ' },
      { text: 'reach by train', need: 'train' },
      { text: ' ' },
      { text: 'in August', need: 'august' },
      { text: ', for ' },
      { text: 'swimming', need: 'swim' },
      { text: ' and ' },
      { text: 'easy hikes', need: 'hike' },
    ],
    month: 7,
    needs: [
      { id: 'august', label: 'Weather in August', kind: 'weather' },
      { id: 'train', label: 'By train', kind: 'guide' },
      { id: 'swim', label: 'Swimming', kind: 'guide' },
      { id: 'hike', label: 'Easy hikes', kind: 'guide' },
    ],
    lead: [
      { text: 'Bled fits best. ' },
      {
        text: 'The Castle Bathing Area is a great place to swim',
        cite: {
          passage: 'bled-swim',
          quote: '(Castle Bathing Area): 6,000-m² area, a great place to swim',
        },
      },
      { text: ', and there are ' },
      {
        text: 'several easy to moderate hikes',
        cite: {
          passage: 'bled-hike',
          quote: 'Bled offers several easy to moderate hikes',
        },
      },
      { text: '. ' },
      {
        text: 'Annecy has direct trains from Paris',
        cite: {
          passage: 'annecy-train',
          quote:
            'Three or four through trains per day run all the way from Paris Gare de Lyon',
        },
      },
      { text: ', and ' },
      {
        text: 'the city runs free public beaches on the lake',
        cite: {
          passage: 'annecy-swim',
          quote: 'The city provides free public beaches for swimming',
        },
      },
      { text: '.' },
    ],
    places: [
      {
        place: 'bled',
        claims: [
          {
            need: 'train',
            text: 'Trains from Ljubljana take just under an hour. The station is 4 km from town.',
            cite: {
              passage: 'bled-train',
              quote:
                'Trains from Ljubljana drop passengers off at Lesce-Bled station, 4 km southeast of Bled. The journey takes slightly under an hour by regional train.',
            },
          },
          {
            need: 'swim',
            text: 'The Castle Bathing Area is a great place to swim.',
            cite: {
              passage: 'bled-swim',
              quote:
                'Swimming at Grajsko kopališče (Castle Bathing Area): 6,000-m² area, a great place to swim',
            },
          },
          {
            need: 'hike',
            text: 'Several easy to moderate hikes, many with views of the island.',
            cite: {
              passage: 'bled-hike',
              quote:
                'Bled offers several easy to moderate hikes, many of which offer amazing picturesque views of the island.',
            },
          },
        ],
      },
      {
        place: 'annecy',
        claims: [
          {
            need: 'train',
            text: 'Three or four direct trains a day from Paris, about 3 hours 40 minutes.',
            cite: {
              passage: 'annecy-train',
              quote:
                'Three or four through trains per day run all the way from Paris Gare de Lyon, taking around 3 hours 40 minutes.',
            },
          },
          {
            need: 'swim',
            text: 'Free public beaches for swimming, plus some paid ones.',
            cite: {
              passage: 'annecy-swim',
              quote:
                'The city provides free public beaches for swimming in addition to some pay beaches.',
            },
          },
          {
            need: 'hike',
            text: 'Hiking on the mountains around the city.',
            cite: {
              passage: 'annecy-hike',
              quote: 'Hike on the mountains around the city.',
            },
          },
        ],
        caution: {
          need: 'august',
          text: 'The Lake Festival on the first weekend of August brings more than 100,000 people.',
          cite: {
            passage: 'annecy-fest',
            quote:
              'The first week-end of August is the Lake Festival (Fête du Lac) with attractions around the lake and a great fireworks. This event brings more than 100,000 spectators.',
          },
        },
      },
      {
        place: 'kandersteg',
        claims: [
          {
            need: 'train',
            text: 'Trains run from Thun in the north and Brig in the south.',
            cite: {
              passage: 'kander-train',
              quote:
                'Trains to Kandersteg run from Thun in the north and Brig in the south.',
            },
          },
          {
            need: 'hike',
            text: 'The walk to Oeschinensee lake is 3.5 km with 450 m of ascent, or take the gondola.',
            cite: {
              passage: 'kander-lake',
              quote:
                "It's possible to hike there, It's 3.5 km walk with 450 m ascent. Or take a gondola lift.",
            },
          },
        ],
      },
      {
        place: 'zell-am-see',
        claims: [
          {
            need: 'train',
            text: 'Hourly trains to Salzburg take about 90 minutes.',
            cite: {
              passage: 'zell-train',
              quote: 'The hourly train to Salzburg takes about 90 minutes.',
            },
          },
          {
            need: 'hike',
            text: 'Mountain walks in summer, and some activities on the lake.',
            cite: {
              passage: 'zell-do',
              quote:
                'During the summer, the lake offers some activities too, in addition to mountain walks.',
            },
          },
        ],
        caution: {
          need: 'august',
          text: 'Rain can be expected all year, though summer is drier than winter.',
          cite: {
            passage: 'zell-rain',
            quote:
              'Rain can be expected year round, although summer months are drier than winter months.',
          },
        },
      },
    ],
    notChecked:
      'For Kandersteg and Zell am See we found no passage about swimming.',
  },
  japan: {
    id: 'japan',
    question:
      'Old temples and autumn leaves in Japan in November, on my own, easy to see on foot',
    phrases: [
      { text: 'Old temples', need: 'temples' },
      { text: ' and ' },
      { text: 'autumn leaves', need: 'leaves' },
      { text: ' in Japan ' },
      { text: 'in November', need: 'november' },
      { text: ', on my own, ' },
      { text: 'easy to see on foot', need: 'foot' },
    ],
    month: 10,
    needs: [
      { id: 'november', label: 'Weather in November', kind: 'weather' },
      { id: 'temples', label: 'Old temples', kind: 'guide' },
      { id: 'leaves', label: 'Autumn leaves', kind: 'guide' },
      { id: 'foot', label: 'On foot', kind: 'guide' },
    ],
    lead: [
      { text: 'Nara fits best. ' },
      {
        text: 'Its main sights make one walk of about 6 km',
        cite: {
          passage: 'nara-foot',
          quote: 'is about 6 km long, a pleasant walk for the typical tourist',
        },
      },
      { text: ', among ' },
      {
        text: 'lovely foliage and many old buildings',
        cite: {
          passage: 'nara-lead',
          quote: 'In addition to lovely foliage and many old buildings',
        },
      },
      { text: '. ' },
      {
        text: 'Kyoto is more famous',
        cite: {
          passage: 'nara-lead',
          quote: 'Overshadowed by its more famous neighbor Kyoto',
        },
      },
      { text: ', but ' },
      {
        text: 'its autumn leaves attract hordes of tourists',
        cite: {
          passage: 'kyoto-climate',
          quote: 'changing leaves in the fall attracting hordes of tourists',
        },
      },
      { text: '.' },
    ],
    places: [
      {
        place: 'nara',
        claims: [
          {
            need: 'temples',
            text: 'Home to many important scenic and historical sites.',
            cite: {
              passage: 'nara-lead',
              quote:
                'Nara is home to many important scenic and historical sites',
            },
          },
          {
            need: 'leaves',
            text: 'The guide notes lovely foliage in the park.',
            cite: {
              passage: 'nara-lead',
              quote: 'In addition to lovely foliage and many old buildings',
            },
          },
          {
            need: 'foot',
            text: 'The usual round of the main sights is about 6 km.',
            cite: {
              passage: 'nara-foot',
              quote:
                'The conventional round course (from Kintetsu Nara Station to Kōfuku-ji, Nara National Museum, Tōdai-ji, Kasuga Taisha and back to Kintetsu Nara Station) is about 6 km long',
            },
          },
        ],
        caution: {
          need: 'november',
          text: 'Book early for early November, when the Shosoin treasures are on show.',
          cite: {
            passage: 'nara-sleep',
            quote:
              'also in early November, when Shosoin treasures are on display at the National Museum',
          },
        },
      },
      {
        place: 'nikko',
        claims: [
          {
            need: 'temples',
            text: 'Takino-o, a mountain shrine behind Toshogu, is a relief from the crowds.',
            cite: {
              passage: 'nikko-shrine',
              quote:
                'This often overlooked mountain shrine is situated slightly up the mountain behind Toshogu and provides a welcome relief from the more crowded areas of Sannai.',
            },
          },
          {
            need: 'leaves',
            text: 'Ryuzu Falls is surrounded by colorful foliage in autumn.',
            cite: {
              passage: 'nikko-falls',
              quote: 'in autumn, it is surrounded by lush colorful foliage',
            },
          },
          {
            need: 'foot',
            text: 'An old stone path of 15 to 20 minutes leads up to Takino-o.',
            cite: {
              passage: 'nikko-shrine',
              quote:
                'You can get there by walking for about 15-20 minutes along an ancient and atmospheric stone path',
            },
          },
        ],
      },
      {
        place: 'kyoto',
        claims: [
          {
            need: 'leaves',
            text: 'Changing leaves in the fall attract hordes of tourists.',
            cite: {
              passage: 'kyoto-climate',
              quote:
                'changing leaves in the fall attracting hordes of tourists',
            },
          },
          {
            need: 'foot',
            text: 'Self-guided walks in different districts have marked routes for first time visitors.',
            cite: {
              passage: 'kyoto-walks',
              quote:
                "There are a variety of self-guided walks in different districts to sample Kyoto's various sites.",
            },
          },
        ],
      },
      {
        place: 'kamakura',
        claims: [
          {
            need: 'temples',
            text: 'A forest hike links several temples and takes about 3 hours with stops.',
            cite: {
              passage: 'kama-hike',
              quote:
                'The hike takes about 3 hours if you also stop and visit the temples along the way.',
            },
          },
          {
            need: 'foot',
            text: 'Hiking trails give relief from the crowds at the popular temples.',
            cite: {
              passage: 'kama-trails',
              quote:
                'Kamakura has several hiking trails that can provide relief from the crowds at the more popular shrines and temples.',
            },
          },
        ],
        caution: {
          need: 'foot',
          text: 'The Daibutsu trail has steep sections and can be muddy after rain.',
          cite: {
            passage: 'kama-trails',
            quote:
              'If it has rained recently, the trail could be muddy, and there are several steep sections.',
          },
        },
      },
    ],
    notChecked:
      'The sources do not say which week in November the leaves turn.',
  },
} as const satisfies Record<string, Answer>

export type AnswerId = keyof typeof answers

/** A question none of the sample passages can answer. */
export const unansweredQuestion =
  'Which town in Tokelau has the best indoor climbing gym?'
