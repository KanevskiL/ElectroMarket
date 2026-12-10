'use strict';

// Начальный каталог из 12 позиций электроники по 6 категориям для фильтрации и сравнения
module.exports = [
  {
    sku: 'EM-PH-001',
    name: 'Смартфон Galaxy A55 5G',
    brand: 'Samsung',
    category: 'Смартфоны',
    price: 1299.99,
    oldPrice: 1449.99,
    currency: 'BYN',
    description: 'Super AMOLED 120 Гц, влагозащита IP67, алюминиевая рамка и тройная камера 50 Мп с OIS.',
    available: true,
    specs: {
      processor: 'Samsung Exynos 1480',
      ramGb: 8,
      storageGb: 256,
      displayInch: 6.6,
      batteryMah: 5000,
      weightGrams: 213,
      os: 'Android 14',
      warrantyMonths: 12
    },
    tags: ['5g', 'amoled', 'ip67', 'хит продаж'],
    reviews: [
      {
        authorName: 'Дмитрий К.',
        rating: 5,
        comment: 'Отличный экран 120 Гц, уверенная автономность на полтора дня.',
        verifiedPurchase: true,
        helpfulVotes: 4
      },
      {
        authorName: 'Ольга М.',
        rating: 4,
        comment: 'Камера днём снимает отлично, корпус приятно лежит в руке.',
        verifiedPurchase: true,
        helpfulVotes: 2
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 15 },
      { city: 'Гродно', branchAddress: 'ул. Советская, 18', quantity: 10 }
    ]
  },
  {
    sku: 'EM-PH-002',
    name: 'Смартфон Redmi Note 13 Pro',
    brand: 'Xiaomi',
    category: 'Смартфоны',
    price: 949.00,
    oldPrice: 1099.00,
    currency: 'BYN',
    description: 'Камера 200 Мп с оптической стабилизацией, AMOLED 120 Гц и турбо-зарядка 67 Вт.',
    available: true,
    specs: {
      processor: 'MediaTek Helio G99 Ultra',
      ramGb: 8,
      storageGb: 256,
      displayInch: 6.67,
      batteryMah: 5000,
      weightGrams: 188,
      os: 'Android 14 (HyperOS)',
      warrantyMonths: 12
    },
    tags: ['amoled', '200mp', 'быстрая зарядка'],
    reviews: [
      {
        authorName: 'Павел Н.',
        rating: 4,
        comment: 'Отличное соотношение цены и камеры, блок питания 67 Вт в комплекте.',
        verifiedPurchase: true,
        helpfulVotes: 3
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 20 },
      { city: 'Могилёв', branchAddress: 'ул. Первомайская, 29', quantity: 14 }
    ]
  },
  {
    sku: 'EM-PH-003',
    name: 'Смартфон iPhone 15 128 ГБ',
    brand: 'Apple',
    category: 'Смартфоны',
    price: 2799.00,
    oldPrice: 2999.00,
    currency: 'BYN',
    description: 'Дисплей Super Retina XDR с Dynamic Island, чип A16 Bionic, порт USB-C и камера 48 Мп.',
    available: true,
    specs: {
      processor: 'Apple A16 Bionic',
      ramGb: 6,
      storageGb: 128,
      displayInch: 6.1,
      batteryMah: 3349,
      weightGrams: 171,
      os: 'iOS 18',
      warrantyMonths: 12
    },
    tags: ['apple', 'oled', 'usb-c', 'флагман'],
    reviews: [
      {
        authorName: 'Анна С.',
        rating: 5,
        comment: 'Компактный, очень плавный интерфейс, видео снимает безупречно.',
        verifiedPurchase: true,
        helpfulVotes: 6
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Победителей, 9', quantity: 9 },
      { city: 'Брест', branchAddress: 'ул. Гоголя, 42', quantity: 3 }
    ]
  },
  {
    sku: 'EM-NB-001',
    name: 'Ноутбук IdeaPad Slim 5 16ABR8',
    brand: 'Lenovo',
    category: 'Ноутбуки',
    price: 2499.99,
    oldPrice: 2749.00,
    currency: 'BYN',
    description: 'Тонкий металлический ноутбук на AMD Ryzen 7 для программирования, учёбы и работы с данными.',
    available: true,
    specs: {
      processor: 'AMD Ryzen 7 7730U',
      ramGb: 16,
      storageGb: 512,
      displayInch: 16.0,
      batteryMah: 4900,
      weightGrams: 1890,
      os: 'FreeDOS / Linux Ready',
      warrantyMonths: 24
    },
    tags: ['для работы', 'ips', 'ryzen', 'алюминий'],
    reviews: [
      {
        authorName: 'Алексей В.',
        rating: 5,
        comment: 'Быстрый NVMe SSD, тихая система охлаждения под сборкой Docker.',
        verifiedPurchase: true,
        helpfulVotes: 7
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 8 },
      { city: 'Брест', branchAddress: 'ул. Гоголя, 42', quantity: 4 }
    ]
  },
  {
    sku: 'EM-NB-002',
    name: 'Ноутбук MacBook Air 13 M3',
    brand: 'Apple',
    category: 'Ноутбуки',
    price: 3899.00,
    oldPrice: null,
    currency: 'BYN',
    description: 'Ультрабук без вентиляторов на чипе Apple M3 с дисплеем Liquid Retina и автономностью до 18 часов.',
    available: true,
    specs: {
      processor: 'Apple M3 (8-Core)',
      ramGb: 16,
      storageGb: 512,
      displayInch: 13.6,
      batteryMah: 5260,
      weightGrams: 1240,
      os: 'macOS Sequoia',
      warrantyMonths: 12
    },
    tags: ['apple', 'm3', 'ультрабук', 'автономность'],
    reviews: [
      {
        authorName: 'Максим Р.',
        rating: 5,
        comment: 'Абсолютно бесшумный, зарядки хватает на два полных учебных дня.',
        verifiedPurchase: true,
        helpfulVotes: 8
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Победителей, 9', quantity: 5 },
      { city: 'Гомель', branchAddress: 'ул. Советская, 30', quantity: 2 }
    ]
  },
  {
    sku: 'EM-NB-003',
    name: 'Ноутбук Vivobook 15 OLED X1505',
    brand: 'ASUS',
    category: 'Ноутбуки',
    price: 2699.00,
    oldPrice: 2899.00,
    currency: 'BYN',
    description: 'Яркий OLED-экран 100% DCI-P3, процессор Intel Core i5 13-го поколения и 16 ГБ ОЗУ.',
    available: true,
    specs: {
      processor: 'Intel Core i5-13500H',
      ramGb: 16,
      storageGb: 1024,
      displayInch: 15.6,
      batteryMah: 5000,
      weightGrams: 1700,
      os: 'Windows 11 Home',
      warrantyMonths: 24
    },
    tags: ['oled', 'intel', '1tb-ssd'],
    reviews: [
      {
        authorName: 'Сергей Т.',
        rating: 5,
        comment: 'OLED-матрица потрясающая, 1 ТБ SSD хватает под все проекты.',
        verifiedPurchase: true,
        helpfulVotes: 5
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 7 },
      { city: 'Витебск', branchAddress: 'Московский пр., 12', quantity: 3 }
    ]
  },
  {
    sku: 'EM-AU-001',
    name: 'Наушники WH-1000XM5',
    brand: 'Sony',
    category: 'Аудио',
    price: 999.00,
    oldPrice: 1149.00,
    currency: 'BYN',
    description: 'Флагманские полноразмерные наушники с 8 микрофонами и адаптивным шумоподавлением ANC.',
    available: true,
    specs: {
      processor: 'Sony V1 + QN1',
      ramGb: 0,
      storageGb: 0,
      displayInch: 0,
      batteryMah: 1200,
      weightGrams: 250,
      os: 'LDAC / Multipoint',
      warrantyMonths: 12
    },
    tags: ['bluetooth', 'anc', 'ldac', 'премиум'],
    reviews: [
      {
        authorName: 'Игорь П.',
        rating: 5,
        comment: 'В метро полностью отсекают шум, очень детальный звук.',
        verifiedPurchase: true,
        helpfulVotes: 9
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Победителей, 9', quantity: 14 },
      { city: 'Витебск', branchAddress: 'Московский пр., 12', quantity: 4 }
    ]
  },
  {
    sku: 'EM-AU-002',
    name: 'Наушники AirPods Pro 2 USB-C',
    brand: 'Apple',
    category: 'Аудио',
    price: 849.00,
    oldPrice: 929.00,
    currency: 'BYN',
    description: 'Внутриканальные наушники на чипе H2 с адаптивным звуком, ANC и кейсом MagSafe USB-C.',
    available: true,
    specs: {
      processor: 'Apple H2',
      ramGb: 0,
      storageGb: 0,
      displayInch: 0,
      batteryMah: 523,
      weightGrams: 51,
      os: 'Bluetooth 5.3',
      warrantyMonths: 12
    },
    tags: ['tws', 'anc', 'apple', 'usb-c'],
    reviews: [
      {
        authorName: 'Елена В.',
        rating: 5,
        comment: 'Режим прозрачности лучший на рынке, мгновенное переключение между устройствами.',
        verifiedPurchase: true,
        helpfulVotes: 4
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 18 },
      { city: 'Гродно', branchAddress: 'ул. Советская, 18', quantity: 6 }
    ]
  },
  {
    sku: 'EM-TB-001',
    name: 'Планшет iPad Air 11 M2',
    brand: 'Apple',
    category: 'Планшеты',
    price: 2899.00,
    oldPrice: null,
    currency: 'BYN',
    description: 'Производительный планшет на чипе Apple M2 с дисплеем Liquid Retina и поддержкой Apple Pencil Pro.',
    available: true,
    specs: {
      processor: 'Apple M2',
      ramGb: 8,
      storageGb: 128,
      displayInch: 11.0,
      batteryMah: 7606,
      weightGrams: 462,
      os: 'iPadOS 18',
      warrantyMonths: 12
    },
    tags: ['apple', 'm2', 'новинка', 'стилус'],
    reviews: [
      {
        authorName: 'Екатерина Л.',
        rating: 5,
        comment: 'Идеален для конспектов, графики и монтажа в дороге.',
        verifiedPurchase: true,
        helpfulVotes: 5
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 6 },
      { city: 'Гомель', branchAddress: 'ул. Советская, 30', quantity: 2 }
    ]
  },
  {
    sku: 'EM-TB-002',
    name: 'Планшет Galaxy Tab S9 FE',
    brand: 'Samsung',
    category: 'Планшеты',
    price: 1649.00,
    oldPrice: 1799.00,
    currency: 'BYN',
    description: 'Защищённый планшет IP68 с пером S Pen в комплекте, экраном 90 Гц и поддержкой DeX.',
    available: true,
    specs: {
      processor: 'Samsung Exynos 1380',
      ramGb: 8,
      storageGb: 256,
      displayInch: 10.9,
      batteryMah: 8000,
      weightGrams: 523,
      os: 'Android 14 (One UI)',
      warrantyMonths: 12
    },
    tags: ['s-pen', 'ip68', 'dex'],
    reviews: [
      {
        authorName: 'Никита Г.',
        rating: 4,
        comment: 'Стилус уже в коробке, удобно работать с PDF и схемами.',
        verifiedPurchase: true,
        helpfulVotes: 3
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 10 },
      { city: 'Брест', branchAddress: 'ул. Гоголя, 42', quantity: 4 }
    ]
  },
  {
    sku: 'EM-MN-001',
    name: 'Монитор UltraSharp U2723QE 4K',
    brand: 'Dell',
    category: 'Мониторы',
    price: 2190.00,
    oldPrice: 2350.00,
    currency: 'BYN',
    description: '27-дюймовый 4K IPS Black монитор со встроенным USB-C хабом 90 Вт и Ethernet-портом.',
    available: true,
    specs: {
      processor: 'IPS Black 2000:1',
      ramGb: 0,
      storageGb: 0,
      displayInch: 27.0,
      batteryMah: 0,
      weightGrams: 6640,
      os: '4K UHD 60 Гц',
      warrantyMonths: 36
    },
    tags: ['4k', 'usb-c-90w', 'ips-black', 'для кода'],
    reviews: [
      {
        authorName: 'Виталий Д.',
        rating: 5,
        comment: 'Один кабель USB-C питает ноутбук и передаёт картинку 4K, шрифты кристально чёткие.',
        verifiedPurchase: true,
        helpfulVotes: 11
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Победителей, 9', quantity: 5 }
    ]
  },
  {
    sku: 'EM-AC-001',
    name: 'Мышь беспроводная MX Master 3S',
    brand: 'Logitech',
    category: 'Аксессуары',
    price: 369.00,
    oldPrice: 419.00,
    currency: 'BYN',
    description: 'Эргономичная беспроводная мышь 8000 DPI с тихими кликами и электромагнитным колесом MagSpeed.',
    available: true,
    specs: {
      processor: 'Darkfield 8000 DPI',
      ramGb: 0,
      storageGb: 0,
      displayInch: 0,
      batteryMah: 500,
      weightGrams: 141,
      os: 'Bluetooth / Logi Bolt',
      warrantyMonths: 24
    },
    tags: ['эргономика', 'тихие клики', 'multipoint'],
    reviews: [
      {
        authorName: 'Артём Б.',
        rating: 5,
        comment: 'Горизонтальное колесо и переключение между 3 ПК незаменимы при разработке.',
        verifiedPurchase: true,
        helpfulVotes: 6
      }
    ],
    warehouseStock: [
      { city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: 22 },
      { city: 'Гомель', branchAddress: 'ул. Советская, 30', quantity: 8 }
    ]
  }
];
