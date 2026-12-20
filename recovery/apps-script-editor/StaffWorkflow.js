/** Daily staff workflow. Reuses existing form, answer, audit and canonical registers. */
function mzStaffReadContext_() {
  const ctx=workflowHubContext_();
  check_(ctx.user&&(isManager_(ctx.user)||['expert','department','leadership'].includes(ctx.user.role)),'access','دسترسی به سیستم مجاز نیست.');
  ctx.book=SpreadsheetApp.openById(ctx.config.book);workflowHubAssertReady_(ctx.book);return ctx;
}
function mzStaffContext_() {
  const ctx=mzStaffReadContext_();workflowHubStaff_(ctx);return ctx;
}
function mzStaffTemplates_() {
return [
  {
    "id": "project",
    "legacy": "project",
    "entityType": "project",
    "name": "نظارت پروژه‌ها",
    "variants": [
      {
        "id": "road",
        "name": "سرک و اسفالت"
      },
      {
        "id": "canal",
        "name": "کانال و آبرو"
      },
      {
        "id": "building",
        "name": "ساختمان پروژه"
      },
      {
        "id": "other",
        "name": "سایر پروژه‌ها"
      }
    ],
    "questions": [
      {
        "id": "p-contract",
        "section": "اسناد ساحه",
        "text": "قرارداد و مهلت معتبر پروژه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "p-boq",
        "section": "اسناد ساحه",
        "text": "بل احجام و مشخصات تخنیکی مربوط کار امروز بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "p-drawing",
        "section": "اسناد ساحه",
        "text": "نقشه منظورشده و آخرین تغییرات مربوط ساحه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "p-plan",
        "section": "پیشرفت",
        "text": "پیشرفت پلان‌شده و تثبیت‌شده در همین تاریخ (%)",
        "type": "metric",
        "max": 5,
        "unit": "%",
        "limit": 100,
        "hint": "پیشرفت واقعی با احجام اجراشده و اسناد تطبیق داده شود."
      },
      {
        "id": "p-quality",
        "section": "کیفیت اجرا",
        "text": "کیفیت اجرای کار با مشخصات منظورشده مطابقت دارد؟",
        "type": "check",
        "max": 5,
        "hint": "محل نقص و مرجع مشخصات را ثبت کنید؛ تشخیص چشمی جای آزمایش را نمی‌گیرد."
      },
      {
        "id": "p-safe",
        "section": "مصئونیت",
        "text": "حفاظت ساحه، علایم هشدار و مصئونیت کارگران و مردم رعایت شده است؟",
        "type": "check",
        "max": 5
      },
      {
        "id": "p-lab",
        "section": "سرک: مصالح و تراکم",
        "text": "نتیجه آزمایش مصالح یا تراکم لایه مورد بازدید بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "road"
        ]
      },
      {
        "id": "p-thick",
        "section": "سرک: اندازه‌گیری",
        "text": "ضخامت لایه اجراشده در نقطه نمونه",
        "type": "measurement",
        "max": 5,
        "unit": "mm",
        "variants": [
          "road"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "p-width",
        "section": "سرک: اندازه‌گیری",
        "text": "عرض بخش اجراشده در نقطه نمونه",
        "type": "measurement",
        "max": 5,
        "unit": "m",
        "variants": [
          "road"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "p-drain",
        "section": "سرک: کیفیت",
        "text": "سطح، مسیر، شانه و خروج آب با نقشه مطابقت دارد؟",
        "type": "check",
        "max": 5,
        "variants": [
          "road"
        ]
      },
      {
        "id": "c-width",
        "section": "کانال: اندازه‌گیری",
        "text": "عرض داخلی کانال در نقطه نمونه",
        "type": "measurement",
        "max": 5,
        "unit": "m",
        "variants": [
          "canal"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "c-depth",
        "section": "کانال: اندازه‌گیری",
        "text": "عمق داخلی کانال در نقطه نمونه",
        "type": "measurement",
        "max": 5,
        "unit": "m",
        "variants": [
          "canal"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "c-wall",
        "section": "کانال: اندازه‌گیری",
        "text": "ضخامت دیوار یا بستر در نقطه مشخص",
        "type": "measurement",
        "max": 5,
        "unit": "mm",
        "variants": [
          "canal"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "c-joints",
        "section": "کانال: کیفیت",
        "text": "شیب، بندها، دیوار چپ و راست، بستر و مسیر جریان مطابق نقشه است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "canal"
        ],
        "hint": "سمت، فاصله/چینج و محل ترک، نشت یا انسداد را مشخص کنید."
      },
      {
        "id": "pb-lab",
        "section": "ساختمان پروژه",
        "text": "اسناد آزمایش بتن و تأیید مصالح مرحله فعلی بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "building"
        ]
      },
      {
        "id": "pb-structure",
        "section": "ساختمان پروژه",
        "text": "ابعاد، آرماتور، قالب‌بندی و اجرای مرحله فعلی مطابق نقشه است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "building"
        ],
        "hint": "جزء و طبقه، اندازه یا شاهد مربوط را ثبت کنید."
      }
    ]
  },
  {
    "id": "district",
    "legacy": "district",
    "entityType": "district",
    "name": "ارزیابی جامع ناحیه",
    "variants": [],
    "questions": [
      {
        "id": "d-plan-doc",
        "section": "پلان و اجراآت",
        "text": "پلان منظورشده و گزارش اجراآت همین دوره بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "d-plan",
        "section": "پلان و اجراآت",
        "text": "تعداد فعالیت‌های پلان‌شده و تکمیل‌شده همین دوره",
        "type": "metric",
        "max": 5,
        "unit": "فعالیت"
      },
      {
        "id": "d-doc",
        "section": "عواید و اسناد",
        "text": "دفتر عواید، رسیدهای نمونه و اسناد تحویلی همین دوره بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "d-revenue",
        "section": "عواید و اسناد",
        "text": "عواید گزارش‌شده و مبلغ قابل تثبیت از اسناد همین دوره",
        "type": "reconcile",
        "max": 5,
        "unit": "AFN",
        "hint": "بازه زمانی، شماره رسید/تحویلی و علت احتمالی تفاوت ثبت شود."
      },
      {
        "id":"d-safayi","section":"عواید و اسناد","text":"صفایی گزارش شده و تثبیت شده","type":"reconcile","unit":"AFN","max":5
      },
      {
        "id":"d-debt","section":"عواید و اسناد","text":"باقیات گزارش شده و تثبیت شده","type":"reconcile","unit":"AFN","max":5
      },
      {
        "id":"d-collection","section":"عواید و اسناد","text":"تحصیلی گزارش شده و تثبیت شده","type":"reconcile","unit":"AFN","max":5
      },
      {
        "id":"d-licenses","section":"ساختمان‌ها و خدمات","text":"جوازهای ساختمانی گزارش شده و تثبیت شده","type":"reconcile","unit":"جواز","max":5
      },
      {
        "id":"d-unauthorized","section":"ساختمان‌ها و خدمات","text":"ساختمان‌های غیرمجاز گزارش شده و تثبیت شده","type":"reconcile","unit":"ساختمان","max":5
      },
      {
        "id": "d-response",
        "section": "هدایات و شکایات",
        "text": "هدایات و شکایات نمونه در مهلت پیگیری شده و شاهد اجرا دارد؟",
        "type": "check",
        "max": 5
      },
      {
        "id": "d-permit",
        "section": "ساختمان‌ها و خدمات",
        "text": "موارد ساختمانی و اشغال غیرمجاز ثبت و به مرجع مسئول ارجاع شده است؟",
        "type": "check",
        "max": 5,
        "hint": "شماره پرونده/مکتوب و محل نمونه را ذکر کنید؛ تشخیص نهایی تخلف با مرجع صلاحیت‌دار است."
      },
      {
        "id": "d-clean",
        "section": "ساختمان‌ها و خدمات",
        "text": "در محل نمونه، تنظیف، جمع‌آوری زباله و بازبودن آبرو قابل قبول است؟",
        "type": "check",
        "max": 5,
        "hint": "گذر، سرک یا نقطه بررسی‌شده مشخص شود."
      }
    ]
  },
  {
    "id": "services",
    "legacy": "building",
    "entityType": "unit",
    "name": "خدمات و امور شهری",
    "variants": [
      {
        "id": "building",
        "name": "کنترول ساختمان‌ها"
      },
      {
        "id": "cleaning",
        "name": "تنظیف و انتقال زباله"
      },
      {
        "id": "drainage",
        "name": "پاک‌کاری کانال و آبرو"
      },
      {
        "id": "greenery",
        "name": "فضای سبز"
      },
      {
        "id": "market",
        "name": "مارکیت و اشغال معبر"
      }
    ],
    "questions": [
      {
        "id": "s-permit",
        "section": "اسناد ساختمان",
        "text": "جواز و نقشه منظورشده ساختمان با محل و مالک/مسئول تطبیق شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "building"
        ]
      },
      {
        "id": "s-building",
        "section": "تطابق ساختمان",
        "text": "کاربری، تعداد منازل و محدوده ساختمان با جواز و نقشه مطابقت دارد؟",
        "type": "check",
        "max": 5,
        "variants": [
          "building"
        ]
      },
      {
        "id": "s-floors",
        "section": "اندازه‌گیری ساختمان",
        "text": "تعداد منازل طبق جواز و تعداد موجود",
        "type": "measurement",
        "max": 5,
        "unit": "منزل",
        "variants": [
          "building"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "s-setback",
        "section": "اندازه‌گیری ساختمان",
        "text": "عقب‌نشینی در سمت مشخص ساختمان",
        "type": "measurement",
        "max": 5,
        "unit": "m",
        "variants": [
          "building"
        ],
        "hint": "مقدار نقشه/قرارداد، اندازه واقعی، محل نمونه و مرجع معیار را ثبت کنید. تفاوت به‌تنهایی تخلف نیست."
      },
      {
        "id": "s-safe",
        "section": "مصئونیت ساختمان",
        "text": "حفاظت عابرین، همسایه‌ها و کارگران و خطرهای آشکار ساحه کنترول شده است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "building"
        ]
      },
      {
        "id": "s-clean",
        "section": "تنظیف محل",
        "text": "زباله و خاک از محل نمونه جمع‌آوری و به محل تعیین‌شده انتقال شده است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "cleaning"
        ]
      },
      {
        "id": "s-work",
        "section": "احجام خدمات",
        "text": "حجم کار پلان‌شده و تثبیت‌شده همین دوره",
        "type": "metric",
        "max": 5,
        "variants": [
          "cleaning",
          "drainage"
        ],
        "unit": "واحد کار",
        "hint": "واحد یکسان مانند متر، مترمربع، تُن یا سفر و منبع تثبیت مقدار ذکر شود."
      },
      {
        "id": "s-waste",
        "section": "اسناد خدمات",
        "text": "ثبت تیم، وسایط و گزارش اجرای مسیر همین روز بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "cleaning"
        ]
      },
      {
        "id": "s-blocked",
        "section": "وضعیت آبرو",
        "text": "ورودی، خروجی و مسیر جریان در بخش بازدیدشده باز و بدون انسداد است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "drainage"
        ]
      },
      {
        "id": "s-disposal",
        "section": "انتقال مواد",
        "text": "مواد بیرون‌شده از آبرو انتقال شده و در کنار مسیر خطر ایجاد نمی‌کند؟",
        "type": "check",
        "max": 5,
        "variants": [
          "drainage"
        ]
      },
      {
        "id": "s-trees",
        "section": "فضای سبز",
        "text": "تعداد نهال/درخت خشک یا آسیب‌دیده در محل نمونه",
        "type": "number",
        "max": 5,
        "variants": [
          "greenery"
        ],
        "unit": "اصله"
      },
      {
        "id": "s-water",
        "section": "فضای سبز",
        "text": "آبیاری، حفاظت نهال‌ها و پاکی فضای سبز طبق برنامه انجام شده است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "greenery"
        ]
      },
      {
        "id": "s-market-doc",
        "section": "مارکیت و معبر",
        "text": "جواز یا سند تخصیص محل و رسید مرتبط نمونه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "market"
        ]
      },
      {
        "id": "s-market-path",
        "section": "مارکیت و معبر",
        "text": "حدود استفاده از محل، مسیر عابر و دسترسی عمومی رعایت شده است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "market"
        ]
      },
      {
        "id": "s-market-case",
        "section": "مارکیت و معبر",
        "text": "شرح و محل مورد نیازمند اصلاح یا بررسی",
        "type": "text",
        "max": 5,
        "variants": [
          "market"
        ],
        "optional": true
      }
    ]
  },
  {
    "id": "employee",
    "legacy": "employee",
    "entityType": "employee",
    "name": "ارزیابی کارمندان",
    "variants": [],
    "questions": [
      {
        "id": "e-duty",
        "section": "وظیفه و اجراآت",
        "text": "لایحه وظایف و وظایف سپرده‌شده همین دوره بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "e-task",
        "section": "وظیفه و اجراآت",
        "text": "تعداد وظایف سپرده‌شده و تکمیل‌شده همین دوره",
        "type": "metric",
        "max": 5,
        "unit": "وظیفه"
      },
      {
        "id": "e-attend",
        "section": "نظم و کیفیت",
        "text": "حضور و انجام وظیفه با ثبت حاضری و شواهد تطبیق دارد؟",
        "type": "check",
        "max": 5
      },
      {
        "id": "e-proof",
        "section": "نظم و کیفیت",
        "text": "گزارش اجراآت و نمونه کار تکمیل‌شده بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود."
      },
      {
        "id": "e-quality",
        "section": "نظم و کیفیت",
        "text": "نمونه کار تکمیل‌شده با خواست وظیفه و مهلت تعیین‌شده مطابقت دارد؟",
        "type": "check",
        "max": 5
      }
    ]
  },
  {
    "id": "department",
    "legacy": "district",
    "entityType": "unit",
    "name": "پلان‌ها و اجراآت اداره",
    "variants": [
      {
        "id": "performance",
        "name": "پلان و عملکرد"
      },
      {
        "id": "procurement",
        "name": "اسناد تدارکاتی"
      }
    ],
    "questions": [
      {
        "id": "a-record",
        "section": "پلان و اجراآت",
        "text": "پلان منظورشده و گزارش مستند اجراآت همین دوره بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "performance"
        ]
      },
      {
        "id": "a-plan",
        "section": "پلان و اجراآت",
        "text": "تعداد فعالیت‌های پلان‌شده و تکمیل‌شده همین دوره",
        "type": "metric",
        "max": 5,
        "unit": "فعالیت",
        "variants": [
          "performance"
        ]
      },
      {
        "id": "a-due",
        "section": "هدایات و پیگیری",
        "text": "هدایات و سفارشات نمونه در مهلت اجرا و مستند شده است؟",
        "type": "check",
        "max": 5,
        "variants": [
          "performance"
        ]
      },
      {
        "id": "a-proc-plan",
        "section": "اسناد تدارکاتی",
        "text": "پلان تدارکات و منظوری نیازمندی مورد نمونه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "procurement"
        ]
      },
      {
        "id": "a-tender",
        "section": "اسناد تدارکاتی",
        "text": "شرطنامه، اعلان، صورت‌جلسه آفرگشایی و ارزیابی مورد نمونه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "procurement"
        ]
      },
      {
        "id": "a-contract",
        "section": "اسناد تدارکاتی",
        "text": "منظوری قرارداد، اصل قرارداد و تضمین‌های مربوط مورد نمونه بررسی شود.",
        "type": "document",
        "max": 5,
        "hint": "شماره، تاریخ یا نسخه سند؛ وضعیت بررسی و نوع کاپی گرفته‌شده ثبت شود.",
        "variants": [
          "procurement"
        ]
      },
      {
        "id": "a-delivery",
        "section": "اسناد تدارکاتی",
        "text": "اسناد تسلیمی، کیفیت/مقدار تحویلی و پرداخت نمونه با قرارداد تطبیق دارد؟",
        "type": "check",
        "max": 5,
        "variants": [
          "procurement"
        ],
        "hint": "نام قرارداد، شماره سند، مقدار و مبلغ نمونه ثبت شود؛ تفاوت صرف برای بررسی پیشنهاد می‌شود."
      }
    ]
  }
];
}
function mzStaffCatalogue_(book) {
  const raw=workflowHubSettings_(book).Staff_Workflow_Templates;
  if(!raw)return mzStaffTemplates_();
  const saved=JSON.parse(raw);if(saved&&saved.version===2)return mzStaffValidateTemplates_(saved.templates);
  check_(Array.isArray(saved),'setup','تنظیم سوالات قابل خواندن نیست.');
  const legacy={"p-plan":{"id":"p-plan","section":"پیشرفت","text":"پیشرفت پلان‌شده و واقعی (%)","type":"metric","max":5},"p-quality":{"id":"p-quality","section":"کیفیت","text":"مصالح و اجرای کار مطابق مشخصات است؟","type":"yesno","max":5},"p-size":{"id":"p-size","section":"کیفیت","text":"ابعاد و مسیر با نقشه مطابقت دارد؟","type":"yesno","max":5},"p-safe":{"id":"p-safe","section":"ایمنی","text":"ایمنی ساحه رعایت شده است؟","type":"yesno","max":5},"d-plan":{"id":"d-plan","section":"اجراآت","text":"فعالیت‌های پلان‌شده و تکمیل‌شده","type":"metric","max":5},"d-doc":{"id":"d-doc","section":"اسناد و خدمات","text":"اسناد اجراآت و عواید قابل بررسی است؟","type":"yesno","max":5},"d-response":{"id":"d-response","section":"اسناد و خدمات","text":"شکایات و هدایات در مهلت پیگیری شده است؟","type":"yesno","max":5},"s-clean":{"id":"s-clean","section":"تنظیف و آبرو","text":"محل و آبروها پاک و قابل استفاده است؟","type":"yesno","max":5},"s-waste":{"id":"s-waste","section":"تنظیف و آبرو","text":"زباله طبق برنامه انتقال شده است؟","type":"yesno","max":5},"s-permit":{"id":"s-permit","section":"کنترول ساختمان‌ها","text":"جواز و نقشه معتبر موجود است؟","type":"yesno","max":5},"s-building":{"id":"s-building","section":"کنترول ساختمان‌ها","text":"ساختمان با جواز و عقب‌نشینی مطابقت دارد؟","type":"yesno","max":5},"s-safe":{"id":"s-safe","section":"کنترول ساختمان‌ها","text":"ایمنی ساحه و همسایه‌ها رعایت شده است؟","type":"yesno","max":5},"e-task":{"id":"e-task","section":"اجرای وظیفه","text":"وظایف سپرده‌شده و تکمیل‌شده","type":"metric","max":5},"e-attend":{"id":"e-attend","section":"نظم و شواهد","text":"حضور و گزارش اجراآت منظم است؟","type":"yesno","max":5},"e-proof":{"id":"e-proof","section":"نظم و شواهد","text":"اجراآت با اسناد یا شواهد تأیید می‌شود؟","type":"yesno","max":5},"a-plan":{"id":"a-plan","section":"پلان و عملکرد","text":"فعالیت‌های پلان‌شده و تکمیل‌شده","type":"metric","max":5},"a-record":{"id":"a-record","section":"اسناد و پیگیری","text":"اسناد اجراآت موجود و قابل بررسی است؟","type":"yesno","max":5},"a-due":{"id":"a-due","section":"اسناد و پیگیری","text":"هدایات و اقدامات در مهلت اجرا شده است؟","type":"yesno","max":5}};
  return mzStaffValidateTemplates_(mzStaffTemplates_().map(t=>{
    const old=saved.find(x=>x.id===t.id);if(!old)return t;
    const custom=(old.questions||[]).filter(q=>!t.questions.some(n=>n.id===q.id)&&(!legacy[q.id]||q.text!==legacy[q.id].text||(q.section&&q.section!==legacy[q.id].section)||Number(q.max)!==Number(legacy[q.id].max)));
    const questions=t.questions.map(q=>{const prior=(old.questions||[]).find(x=>x.id===q.id),base=legacy[q.id];if(!prior||!base)return q;return {...q,...(prior.text!==base.text?{text:prior.text}:{}),...(prior.section&&prior.section!==base.section?{section:prior.section}:{}),...(Number(prior.max)!==Number(base.max)?{max:Number(prior.max)}:{})};});
    return {...t,questions:questions.concat(custom)};
  }));
}
function mzStaffValidateTemplates_(templates) {
  check_(Array.isArray(templates)&&templates.length>0&&templates.length<=30,'input','حداقل یک و حداکثر 30 نوع فورم مجاز است.');
  const tids=new Set();
  const out=templates.map(t=>{
    check_(t&&typeof t.id==='string'&&/^[A-Za-z0-9_-]{1,50}$/.test(t.id)&&!tids.has(t.id),'input','شناسه فورم تکراری یا نامعتبر است.');tids.add(t.id);
    const name=String(t.name||'').trim(),entityType=t.entityType||({project:'project',employee:'employee',district:'district'}[t.id])||'unit';
    check_(name&&name.length<=100&&['project','employee','district','unit'].includes(entityType),'input','نام یا مرجع فورم معتبر نیست.');
    const variants=Array.isArray(t.variants)?t.variants:[],vids=new Set();check_(variants.length<=20,'input','حداکثر 20 نوع بازدید مجاز است.');
    const cleanVariants=variants.map(v=>{check_(v&&typeof v.id==='string'&&/^[A-Za-z0-9_-]{1,50}$/.test(v.id)&&!vids.has(v.id)&&String(v.name||'').trim(),'input','نوع بازدید نامعتبر است.');vids.add(v.id);return {id:v.id,name:String(v.name).trim().slice(0,100)};});
    check_(Array.isArray(t.questions)&&t.questions.length>0&&t.questions.length<=60,'input','هر فورم باید 1 تا 60 سوال داشته باشد.');
    const ids=new Set(),questions=t.questions.map(q=>{
      check_(q&&typeof q.id==='string'&&/^[A-Za-z0-9_-]{1,50}$/.test(q.id)&&!ids.has(q.id),'input','شناسه سوال تکراری یا نامعتبر است.');ids.add(q.id);
      const text=String(q.text||'').trim(),section=String(q.section||'').trim(),max=Number(q.max==null?5:q.max),applies=Array.isArray(q.variants)?q.variants:[];
      check_(text&&text.length<=180&&section&&section.length<=80&&Number.isFinite(max)&&max>0&&max<=100,'input','متن، بخش یا وزن سوال معتبر نیست.');
      check_(['yesno','check','metric','score','measurement','reconcile','number','text','document'].includes(q.type),'input','نوع جواب معتبر نیست.');
      check_(new Set(applies).size===applies.length&&applies.every(id=>vids.has(id)),'input','نوع بازدید مرتبط سوال معتبر نیست.');
      check_(q.limit==null||(Number.isFinite(Number(q.limit))&&Number(q.limit)>0),'input','حد رقم معتبر نیست.');
      check_(!q.stage||['desk','field'].includes(q.stage),'input','مرحله سوال معتبر نیست.');
      return {id:q.id,text,section,...(q.stage?{stage:q.stage}:{}),type:q.type,max,variants:applies,unit:String(q.unit||'').trim().slice(0,40),hint:String(q.hint||'').trim().slice(0,300),optional:q.optional===true,evidenceRequired:q.evidenceRequired===true,...(q.limit==null?{}:{limit:Number(q.limit)})};
    });
    check_(cleanVariants.every(v=>questions.some(q=>!q.variants.length||q.variants.includes(v.id))),'input','هر نوع بازدید باید حداقل یک سوال داشته باشد.');
    return {id:t.id,name,entityType,locationRequired:t.locationRequired===true,legacy:entityType==='project'?'project':entityType==='employee'?'employee':entityType==='district'?'district':t.legacy==='building'?'building':'district',variants:cleanVariants,questions};
  });
  check_(JSON.stringify(out).length<=45000,'size','حجم سوالات زیاد است؛ متن‌ها را کوتاه کنید.');return out;
}
function mazarStaffSaveTemplates(input) {
  return locked_(() => {
    const ctx = mzStaffContext_();
    workflowHubManager_(ctx);
    const previous=mzStaffCatalogue_(ctx.book);
    check_(input&&typeof input.rev==='string'&&input.rev===digest_(JSON.stringify(previous)),'conflict','تنظیمات تغییر کرده است؛ دوباره باز کنید.');
    const templates = mzStaffValidateTemplates_(input.templates);
    const rows = workflowHubRows_(ctx.book,'System_Settings');
    const old = rows.find(x => x.Setting_Key === 'Staff_Workflow_Templates');
    const requests = [];
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:'Staff_Workflow_Templates', Setting_Value:JSON.stringify({version:2,templates}), Updated_At:ctx.now.now, Updated_By:ctx.user.id}],old ? old._row-1 : undefined);
    mzStaffAudit_(ctx,requests,'staffTemplates','settings','Staff_Workflow_Templates',{previous});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}

function mzStaffAudit_(ctx, requests, action, kind, id, detail) {
  workflowHubFormWrite_(ctx.book, requests, 'System_Audit_Log', [{Audit_ID:uuid_('HUBAUD'),Timestamp:ctx.now.now,Actor:ctx.user.id,Action:action,Record_Type:kind,Record_ID:id,Details_JSON:JSON.stringify(detail)}]);
}

function mzStaffTaskRows_(ctx) {
  const groups = new Map();
  (ctx.db.tasks || []).filter(t => readable_(ctx.db,ctx.user,'tasks',t) && t.state !== 'draft').forEach(t => {
    const key = t.sourceKind && t.sourceId ? t.sourceKind+'/'+t.sourceId : 'task/'+t.id;
    const old = groups.get(key);
    if (!old || (terminal_(old) && !terminal_(t)) || (terminal_(old) === terminal_(t) && String(t.created).localeCompare(String(old.created)) < 0)) groups.set(key,t);
  });
  return Array.from(groups.values()).sort((a,b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
}

function mazarStaffBootstrap() {
  const ctx = mzStaffReadContext_();
  const units = ctx.db.units.filter(u=>u.active !== 'no').map(u=>({id:u.id,name:u.name,type:u.type || ''}));
  const intelligence=mzIntelConfig_();
  const projects = ctx.db.projects.filter(p=>p.state !== 'draft' && readable_(ctx.db,ctx.user,'projects',p)).map(p=>({id:p.id,name:p.name,unit:p.unit,...((intelligence?.desk && typeof mzCoordsOf_==="function") ? {point:mzCoordsOf_(p)} : {}),location:p.location || ''}));
  const employees = ctx.db.users.filter(u=>u.active === 'yes' && u.role !== 'leadership' && (isManager_(ctx.user) || u.unit === ctx.user.unit || u.id === ctx.user.id)).map(u=>({id:u.id,name:u.name,unit:u.unit || ''}));
  const forms = workflowHubRows_(ctx.book,'Inspection_Forms_Master').filter(f=>ctx.user.role!=='leadership'&&workflowHubCanCompleteForm_(ctx,f)).sort((a,b)=>String(b.Created_At).localeCompare(String(a.Created_At))).slice(0,100).map(f=>({serial:f.Form_Serial,target:f.Target_Entity,state:f.Status}));
  const tasks = mzStaffTaskRows_(ctx).map(t=>({id:t.id,rev:t.rev,name:t.name,unit:t.unit,due:t.due,state:taskState_(ctx.db,t,ctx.now.today),closed:terminal_(t)}));
  const templates=mzStaffCatalogue_(ctx.book);
  return {intelligence,registryAdmin:ctx.user.role==="admin",today:ctx.now.today,user:{id:ctx.user.id,unit:ctx.user.unit||'',manager:isManager_(ctx.user),readOnly:ctx.user.role==='leadership'},deskWeight:workflowHubSettings_(ctx.book).Evaluation_Desk_Weight||'',officePolicy:isManager_(ctx.user)?mzOfficePolicy_(workflowHubSettings_(ctx.book)):null,templates,templatesRev:digest_(JSON.stringify(templates)),units,projects,employees,forms,tasks};
}

function mazarStaffPrepare(input) {
  return locked_(() => {
    const ctx = mzStaffContext_(), data = input || {};
    const catalogue = mzStaffCatalogue_(ctx.book);
    const template = catalogue.find(t=>t.id === data.category);
    check_(template,'input','نوع نظارت را انتخاب کنید.');
    check_(/^[A-Za-z0-9_-]{16,90}$/.test(String(data.requestId || '')),'input','شناسه درخواست معتبر نیست.');
    const ids = data.questionIds;
    check_(Array.isArray(ids) && ids.length && new Set(ids).size === ids.length && ids.every(id=>template.questions.some(q=>q.id===id)),'input','بخش‌های مورد نظارت را انتخاب کنید.');
    const variant=String(data.variant||'');check_(!template.variants?.length||template.variants.some(v=>v.id===variant),'input','نوع بازدید را انتخاب کنید.');
    const questions = template.questions.filter(q=>ids.includes(q.id));
    check_(questions.every(q=>!q.variants?.length||q.variants.includes(variant)),'input','سوال به نوع بازدید مربوط نیست.');
    const entityType=template.entityType||template.id;
    const project = entityType === 'project' ? getRow_(ctx.db,'projects',String(data.entity || '')) : null;
    const employee = entityType === 'employee' ? getRow_(ctx.db,'users',String(data.entity || '')) : null;
    const unit = getRow_(ctx.db,'units',String(project ? project.unit : employee&&employee.unit ? employee.unit : data.unit || data.entity || ''));
    check_(unit && unit.active !== 'no' && writable_(ctx.db,ctx.user,'inspections',null) && (ctx.user.role !== 'department' || unit.id === ctx.user.unit),'access','مرجع تحت نظارت معتبر نیست.');
    check_(entityType !== 'project' || (project && project.state !== 'draft' && readable_(ctx.db,ctx.user,'projects',project)),'access','پروژه قابل دسترس نیست.');
    check_(entityType !== 'employee' || (employee && employee.active === 'yes' && (isManager_(ctx.user) || employee.unit === ctx.user.unit || employee.id === ctx.user.id)),'access','کارمند قابل دسترس نیست.');
    check_(entityType !== 'district' || unit.type === 'district','input','یک ناحیه را انتخاب کنید.');
    const date = parseDate_(data.date || ctx.now.today);
    const period = workflowHubText_(data.period,80);
    const location=workflowHubText_(data.location,220);check_(!(template.locationRequired||(template.id==='services'&&variant==='building'))||location,'required','محل و مشخصات ساختمان را بنویسید.');
    const identity=[template.id,data.entity,unit.id,date,period,ids,variant,location];
    if(data.evaluation)identity.push([data.evaluation.from,data.evaluation.to,data.evaluation.stage]);
    const hash = digest_(JSON.stringify(identity));
    const prior = workflowHubRows_(ctx.book,'Inspection_Forms_Master').find(f=>f.Created_By === ctx.user.id && workflowHubFormTemplate_(f).requestId === data.requestId);
    if (prior) {
      check_(workflowHubFormTemplate_(prior).requestHash === hash,'conflict','این درخواست قبلاً با معلومات متفاوت ثبت شده است.');
      return {serial:prior.Form_Serial};
    }
    const serial = workflowHubNextId_(ctx.book,'Inspection_Forms_Master','Form_Serial','FRM',ctx.now.today);
    const target = project ? project.name : employee ? employee.name : unit.name;
    const url = workflowHubSafeInternalUrl_('unified=1&staffForm='+encodeURIComponent(serial));
    const requests=[];
    const evaluation=data.evaluation ? mzEvaluationLink_(ctx,unit,data.evaluation,requests) : null;
    if(evaluation){
      check_(entityType==='district'||entityType==='unit','input','ارزیابی مربوط اداره یا ناحیه است.');
      const applicable=template.questions.filter(q=>!q.variants?.length||q.variants.includes(variant));
      const stageQuestions=applicable.filter(q=>!q.stage||q.stage===evaluation.stage);
      check_(questions.every(q=>stageQuestions.includes(q)),'input','سوال با مرحله ارزیابی مطابقت ندارد.');
      evaluation.fullScope=stageQuestions.length===questions.length;
      evaluation.scope=digest_(JSON.stringify([template.id,variant,applicable]));
      const first=workflowHubRows_(ctx.book,'Inspection_Forms_Master').map(workflowHubFormTemplate_).find(t=>t?.evaluation?.id===evaluation.id);
      evaluation.deskWeight=first ? first.evaluation.deskWeight||null : Number(workflowHubSettings_(ctx.book).Evaluation_Desk_Weight)||null;
    }
    const snapshot = {version:1,...(evaluation?{evaluation}:{}),questions,reference:period,requestId:data.requestId,requestHash:hash,staff:{category:template.id,label:template.name,entity:String(data.entity),period,variant,variantLabel:(template.variants||[]).find(v=>v.id===variant)?.name||'',location}};
    const form = {Form_Serial:serial,Form_Category:template.legacy,Target_Entity:target,Responsible_Unit:unit.id,Project_Record_ID:project ? project.id : '',District_Unit_ID:unit.type==='district'?unit.id:'',Assigned_To:ctx.user.id,Scheduled_Date:date,Location:location||(project ? project.location : unit.name) || target,Purpose:template.name,Questions_JSON:JSON.stringify(snapshot),Status:'چاپ شده',QR_Target:url,Created_At:ctx.now.now,Created_By:ctx.user.id};
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Forms_Master',[form]);
    mzStaffAudit_(ctx,requests,'staffPrepare','Inspection_Forms_Master',serial,{category:template.id});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {serial};
  });
}

function mzStaffForm_(ctx, serial) {
  const form = workflowHubFind_(ctx.book,'Inspection_Forms_Master','Form_Serial',workflowHubFormSerial_(serial));
  check_(form && (ctx.user.role!=='leadership'&&workflowHubCanCompleteForm_(ctx,form)),'access','فورم قابل دسترس نیست.');
  return form;
}

function mazarStaffForm(serial) {
  const ctx=mzStaffReadContext_(), form=mzStaffForm_(ctx,serial), template=workflowHubFormTemplate_(form);
  const visit=form.Inspection_Record_ID && getRow_(ctx.db,'inspections',form.Inspection_Record_ID);
  const findingIds = new Set(ctx.db.findings.filter(f=>f.snapshot?.staffForm===form.Form_Serial || f.snapshot?.relatedObservationKeys?.some(key=>key.startsWith(form.Form_Serial+'/'))).map(f=>f.id));
  const followups = mzStaffTaskRows_(ctx).filter(t=>t.sourceKind==='findings'&&findingIds.has(t.sourceId)).map(t=>({name:t.name,due:t.due,state:taskState_(ctx.db,t,ctx.now.today)}));
  return {relatedFindings:isManager_(ctx.user)?ctx.db.findings.filter(f=>f.unit===form.Responsible_Unit&&projectOf_(ctx.db,'findings',f)===(form.Project_Record_ID||'')&&!terminal_(f)).map(f=>({id:f.id,name:f.name})):[],form,template,visitDate:visit?.date||'',qr:fieldFormQr_(form.QR_Target),unit: getRow_(ctx.db,'units',form.Responsible_Unit)?.name || '',summary:visit?.snapshot?.staffForm || null,answers:workflowHubRows_(ctx.book,'Inspection_Answers').filter(a=>a.Form_Serial===form.Form_Serial),followups,manager:isManager_(ctx.user),readOnly:ctx.user.role==='leadership'};
}

function mzStaffAnalyse_(questions, submitted) {
  check_(Array.isArray(submitted)&&submitted.length===questions.length&&new Set(submitted.map(a=>a&&a.questionId)).size===questions.length,'input','پاسخ هر سوال را یک‌بار وارد کنید.');
  let score=0,max=0,assessed=0,unverified=0;const proposals=[];
  const text=v=>workflowHubText_(v,1200);
  const number=(v,blank)=>{if(blank&&(v==null||String(v).trim()===''))return null;check_(v!=null&&String(v).trim()!=='','required','رقم لازم را وارد کنید.');const n=Number(ascii_(v));check_(Number.isFinite(n)&&n>=0&&n<=1e15,'input','رقم باید معتبر و صفر یا بیشتر باشد.');return n;};
  const answers=questions.map(q=>{
    const a=submitted.find(x=>x&&x.questionId===q.id);check_(a,'input','سوال نامعتبر است.');
    const type=q.type||'score',maximum=Number(q.max||5),note=text(a.note),reference=text(a.reference),unit=text(a.unit||q.unit).slice(0,40);
    const answer={note,reference,unit,na:a.na===true,unverified:a.unverified===true,skipped:q.optional===true&&a.skipped===true,planned:null,actual:null,value:null,documentStatus:'',copies:''};
    let value=null,reason='',proposalType='proposedFinding';
    if(!answer.na&&!answer.skipped){
      if(answer.unverified){unverified++;reason='امکان بررسی یا تثبیت این مورد فراهم نبود.';proposalType='verificationGap';}
      else if(type==='document'){
        check_(['reviewed','copied','missing','requested'].includes(a.documentStatus),'required','وضعیت سند را انتخاب کنید.');answer.documentStatus=a.documentStatus;
        if(['reviewed','copied'].includes(a.documentStatus))check_(reference,'required','شماره، تاریخ یا مرجع سند بررسی‌شده را ثبت کنید.');
        if(a.documentStatus==='copied'){check_(['paper','digital','both'].includes(a.copies),'required','نوع کاپی را انتخاب کنید.');answer.copies=a.copies;}
        if(['missing','requested'].includes(a.documentStatus)){reason=a.documentStatus==='missing'?'سند مورد نیاز در دسترس نبود.':'سند درخواست شد و هنوز دریافت نشده است.';proposalType='documentGap';}
      }else if(['metric','measurement','reconcile'].includes(type)){
        answer.planned=number(a.planned,type==='measurement');answer.actual=number(a.actual,false);
        const limit=q.limit||(q.id==='p-plan'?100:null);check_(!limit||(answer.actual<=limit&&(answer.planned==null||answer.planned<=limit)),'input','رقم از حد سوال بیشتر است.');
        if(type==='metric'){check_(answer.planned>0,'input','پلان باید بیشتر از صفر باشد؛ در غیر آن قابل تطبیق نیست را انتخاب کنید.');value=Math.min(1,answer.actual/answer.planned)*maximum;if(value<maximum)reason='پلان: '+answer.planned+'؛ اجرا: '+answer.actual;}
        else{if(answer.planned!==null){answer.difference=Number((answer.actual-answer.planned).toFixed(6));if(answer.difference!==0){reason=(type==='measurement'?'تفاوت اندازه برای بررسی طبق مرجع و حدود مجاز':'تفاوت ارقام برای تطبیق اسناد')+': '+answer.difference+' '+unit;proposalType=type==='measurement'?'measurementReview':'reconciliationReview';}check_(reference,'required','مرجع رقم مبنا یا اندازه نقشه/قرارداد لازم است.');}else{reason='اندازه واقعی ثبت شد؛ مقدار مرجع برای مقایسه موجود نبود.';proposalType='verificationGap';unverified++;}}
        if(q.unit==='واحد کار')check_(unit&&unit!=='واحد کار','required','واحد مقدار را مشخص کنید.');
      }else if(type==='number')answer.value=number(a.value,false);
      else if(type==='text'){answer.value=text(a.value);check_(answer.value,'required','معلومات این سوال را بنویسید.');}
      else{value=number(a.value,false);check_(value<=maximum&&(type!=='yesno'||value===0||value===maximum)&&(type!=='check'||[0,maximum/2,maximum].includes(value)),'input','جواب یا نمره معتبر نیست.');answer.value=value;if(value<maximum)reason='عدم مطابقت گزارش‌شده؛ نیازمند بررسی آمر.';}
      if(q.evidenceRequired&&!answer.unverified&&!['missing','requested'].includes(answer.documentStatus))check_(reference,'required','مرجع شاهد یا سند این سوال لازم است.');
      if(value!==null){score+=value;max+=maximum;assessed++;}
      if(reason)proposals.push({questionId:q.id,title:q.text,type:proposalType,observation:(note?note+' — ':'')+reason+(reference?' — مرجع: '+reference:''),recommendation:proposalType==='documentGap'?'سند مشخص از مرجع مسئول دریافت، بررسی و به دوسیه مرتبط شود.':proposalType==='verificationGap'?'مرجع معیار یا شواهد فراهم و بررسی مجدد انجام شود.':'مرجع و شواهد تطبیق شود؛ در صورت تأیید عدم مطابقت، اقدام اصلاحی و مهلت تعیین گردد.',verified:false});
    }
    return {id:q.id,text:q.text,score:value,answer};
  });
  return {answers,score,max,assessed,unverified,percent:max?Math.round(score/max*10000)/100:null,proposals};
}
function mzStaffEnvironment_(ctx, changes) {
  return {...ctx.now,mode:ctx.config.mode,domain:ctx.config.domain,digest:digest_,id:tag=>uuid_(tag),commit:rows=>changes.push(...rows),upload:(kind,id,file)=>fileUpload_(ctx.config,ctx.db,kind,id,file,true)};
}

function mazarStaffSubmit(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(), data=input || {}, form=mzStaffForm_(ctx,data.serial);
    const fingerprint=()=>digest_(JSON.stringify([data.date||'',data.notes||'',data.answers||[],data.files||[]]));
    if(form.Inspection_Record_ID){
      const saved=getRow_(ctx.db,'inspections',form.Inspection_Record_ID);
      check_(saved,'integrity','بازدید مرتبط با فورم پیدا نشد.');
      const hash=saved.snapshot?.staffForm?.submissionHash;
      if(hash && Object.keys(data).some(k=>k!=='serial'))
        check_(hash===fingerprint(),'conflict','این فورم قبلاً با معلومات متفاوت ثبت شده است.');
      return {serial:form.Form_Serial,replayed:true};
    }
    check_(form.Status==='چاپ شده','state','فورم قبلاً تکمیل یا لغو شده است.');
    const template=workflowHubFormTemplate_(form), analysis=mzStaffAnalyse_(template.questions,data.answers);
    const date=parseDate_(data.date || ctx.now.today), notes=workflowHubText_(data.notes,1800);
    const changes=[], env=mzStaffEnvironment_(ctx,changes);
    const saved=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'inspections',nonce:'STAFF-FORM-'+digest_(form.Form_Serial).slice(0,32),intent:'open',data:{name:form.Target_Entity,unit:form.Responsible_Unit,project:form.Project_Record_ID,district:form.District_Unit_ID,owner:ctx.user.id,purpose:form.Purpose,date,location:form.Location,checklist:template.questions.map((q,i)=>(i+1)+'. '+q.text).join('\n').slice(0,2400),observations:notes || (analysis.proposals.length ? analysis.proposals.map(p=>p.title+' — '+p.observation).join('\n').slice(0,2400) : 'بازدید ثبت شد؛ نتیجه طبق سوالات قابل بررسی و شواهد ثبت‌شده تفسیر شود.')},files:Array.isArray(data.files)?data.files:[]}).row;
    const row=getRow_(ctx.db,'inspections',saved.id);
    const evidence=mzStaffEvidenceCoverage_(template.questions,analysis.answers);
    row.snapshot={...(row.snapshot||{}),staffForm:{submissionHash:fingerprint(),serial:form.Form_Serial,date,evidence,score:analysis.score,max:analysis.max,assessed:analysis.assessed,unverified:analysis.unverified,percent:analysis.percent,proposals:analysis.proposals,period:template.staff?.period || template.reference || ''}};
    const requests=batchRequests_(ctx.config,ctx.indexes,changes);
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Answers',analysis.answers.map(a=>({Answer_ID:uuid_('ANS'),Form_Serial:form.Form_Serial,Question_ID:a.id,Question_Text:a.text,Score:a.score===null?'':a.score,Answer_Text:JSON.stringify(a.answer),Created_At:ctx.now.now,Created_By:ctx.user.id})));
    workflowHubFormWrite_(ctx.book,requests,'Inspection_Forms_Master',[{...form,Status:'نتیجه ثبت شد',Inspection_Record_ID:row.id,Inspection_Serial:saved.serial || '',Completed_At:ctx.now.now,Completed_By:ctx.user.id}],form._row-1);
    mzStaffAudit_(ctx,requests,'staffSubmit','inspections',row.id,{serial:form.Form_Serial,percent:analysis.percent,proposed:analysis.proposals.length});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {serial:form.Form_Serial,percent:analysis.percent};
  });
}

function mazarStaffIssue(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(); workflowHubManager_(ctx);
    const data=input||{},form=mzStaffForm_(ctx,data.serial), visit=getRow_(ctx.db,'inspections',form.Inspection_Record_ID);
    const proposal=visit?.snapshot?.staffForm?.proposals?.find(p=>p.questionId===data.questionId);
    check_(proposal,'input','یافتۀ پیشنهادی پیدا نشد.');
    const key=form.Form_Serial+'/'+proposal.questionId;
    const old=ctx.db.findings.find(f=>f.snapshot?.staffInstructionKey===key||f.snapshot?.relatedObservationKeys?.includes(key));
    if(old)return {id:old.id,replayed:true};
    const action=workflowHubText_(data.action,1800),due=data.relatedFinding?'':parseDate_(data.due || '');
    check_(data.relatedFinding||(action&&due&&due>=ctx.now.today),'required','هدایت و مهلت معتبر لازم است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    if(data.relatedFinding){
      const linked=getRow_(ctx.db,'findings',String(data.relatedFinding));
      check_(linked && linked.unit===form.Responsible_Unit && projectOf_(ctx.db,'findings',linked)===(visit.project||'') && !terminal_(linked) && readable_(ctx.db,ctx.user,'findings',linked),'access','یافتۀ باز مربوط همین اداره لازم است.');
      const updated={...linked,rev:linked.rev+1,updated:ctx.now.now,updatedBy:ctx.user.id,snapshot:{...linked.snapshot,relatedObservationKeys:[...(linked.snapshot?.relatedObservationKeys||[]),key]}};
      changes.push({kind:'findings',row:updated},{kind:'audit',row:{id:uuid_('AUD'),at:ctx.now.now,by:ctx.user.id,action:'linkObservation',kind:'findings',record:linked.id,detail:{key}}});
      batch_(ctx.config,ctx.indexes,changes);return {id:linked.id};
    }
    const finding=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'findings',nonce:'STAFF-INSTRUCTION-'+digest_(key).slice(0,32),intent:'open',data:{inspection:visit.id,project:visit.project,unit:form.Responsible_Unit,owner:String(data.owner||ctx.user.id),name:proposal.title.slice(0,100),priority:'normal',standard:proposal.title,observation:proposal.observation,recommendation:action,action,due}}).row;
    const row=getRow_(ctx.db,'findings',finding.id);row.snapshot={...(row.snapshot||{}),staffInstructionKey:key,staffForm:form.Form_Serial,managerVerifiedBy:ctx.user.id};
    batch_(ctx.config,ctx.indexes,changes);
    return {id:row.id};
  });
}

function mazarStaffTask(id) {
  const ctx=mzStaffReadContext_(),task=getRow_(ctx.db,'tasks',String(id));
  check_(task&&readable_(ctx.db,ctx.user,'tasks',task),'access','پیگیری قابل دسترس نیست.');
  return {task,manager:isManager_(ctx.user),readOnly:!isManager_(ctx.user) && !(ctx.user.role!=='leadership' && (task.owner===ctx.user.id || task.createdBy===ctx.user.id || (ctx.user.role==='department' && task.unit===ctx.user.unit))),history:ctx.db.checks.filter(c=>c.task===task.id&&readable_(ctx.db,ctx.user,'checks',c)).map(c=>({id:c.id,date:c.date,summary:c.summary,state:c.stage})),closed:terminal_(task)};
}

function mazarStaffAddTask(input) {
  return locked_(() => mzStaffAddTask_(mzStaffContext_(), input || {}));
}

function mzStaffAddTask_(ctx, data, districtVerification) {
  const name = workflowHubText_(data.name, 180);
  check_(name, 'required', 'عنوان کار را بنویسید.');
  const key = String(data.requestId || '');
  check_(/^[A-Za-z0-9_-]{8,90}$/.test(key), 'input', 'شناسه درخواست معتبر نیست.');
  const prior = (ctx.db.tasks || []).find(t => t.snapshot && t.snapshot.staffTodoKey === key);
  if (prior) {
    check_(readable_(ctx.db,ctx.user,'tasks',prior),'access','وظیفه قابل دسترس نیست.');
    return {id: prior.id, replayed: true};
  }
  const due = data.due ? parseDate_(data.due) : '';
  if (due) check_(due >= ctx.now.today, 'input', 'مهلت نمی‌تواند گذشته باشد.');
  const ownerId = (isManager_(ctx.user) && data.owner) ? String(data.owner) : ctx.user.id;
  const owner = getRow_(ctx.db, 'users', ownerId);
  check_(owner && owner.active === 'yes', 'access', 'مسئول وظیفه معتبر نیست.');
  const unit = getRow_(ctx.db, 'units', String(data.unit || owner.unit || ctx.user.unit || ''));
  check_(unit && unit.active !== 'no' && writable_(ctx.db, ctx.user, 'tasks', null) && (ctx.user.role !== 'department' || unit.id === ctx.user.unit), 'access', 'اداره مسئول معتبر نیست.');
  const priority = data.priority == null ? '' : String(data.priority);
  check_(!priority || ['low','normal','high','urgent'].includes(priority),'input','اولویت نامعتبر است.');
  const changes = [], env = mzStaffEnvironment_(ctx, changes);
  const saved = mutation_(env, ctx.db, ctx.user, {action:'save', kind:'tasks', nonce:key, intent:'open', data:{name, unit:unit.id, owner:owner.id, due, ...(priority ? {priority} : {}), details:workflowHubText_(data.details, 1200)}}).row;
  const row = getRow_(ctx.db, 'tasks', saved.id);
  row.snapshot = {...(row.snapshot || {}), staffTodoKey:key, ...(districtVerification ? {districtVerification} : {})};
  batch_(ctx.config, ctx.indexes, changes);
  return {id: row.id};
}

function mazarStaffFollow(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(),data=input||{},task=getRow_(ctx.db,'tasks',String(data.id));
    const replay=(ctx.db.commands||[]).some(c=>c.id===ctx.user.id+'/'+String(data.requestId||''));
    check_(task&&(isManager_(ctx.user)||task.owner===ctx.user.id||task.createdBy===ctx.user.id||(ctx.user.role==='department'&&task.unit===ctx.user.unit))&&readable_(ctx.db,ctx.user,'tasks',task)&&(replay||(!terminal_(task)&&task.state!=='review')),'access','این پیگیری قابل ثبت اجرا نیست.');
    check_(replay||task.rev===Number(data.rev),'conflict','پیگیری تغییر کرده است؛ دوباره باز کنید.');
    const notes=workflowHubText_(data.notes,1800),result=workflowHubText_(data.result,1000);
    check_(notes || result,'required','اجراآت یا نتیجه بررسی را بنویسید.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    mutation_(env,ctx.db,ctx.user,{action:'save',kind:'checks',nonce:String(data.requestId||''),intent:'open',data:{task:task.id,date:ctx.now.today,method:'visit',summary:('اجراآت: '+notes+'\nنتیجه بررسی: '+result).slice(0,2400),stage:data.requestClosure===true?'review':'progress'},files:Array.isArray(data.files)?data.files:[]});
    batch_(ctx.config,ctx.indexes,changes);
    return {ok:true};
  });
}

function mazarStaffClose(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_();workflowHubManager_(ctx);
    const data=input||{},task=getRow_(ctx.db,'tasks',String(data.id));
    const replay=(ctx.db.commands||[]).some(c=>c.id===ctx.user.id+'/'+String(data.requestId||''));
    check_(task&&readable_(ctx.db,ctx.user,'tasks',task)&&(replay||(task.state==='review'&&task.rev===Number(data.rev))),'state','پیگیری باید با شواهد برای ختم ارسال شده باشد.');
    const note=workflowHubText_(data.note,1200);check_(note,'required','نتیجه بررسی آمر لازم است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const source=task.sourceKind==='findings'&&getRow_(ctx.db,'findings',task.sourceId);
    if(!replay&&source&&!terminal_(source)&&(source.snapshot?.staffInstructionKey||source.snapshot?.orgCorrection)){
      // The manager reviews the proposed finding and correction evidence together.
      // Preserve canonical approval checks; stage and audit entry into review first.
      const reviewed={...source,state:'review',rev:source.rev+1,updated:ctx.now.now,updatedBy:ctx.user.id};
      ctx.db.findings[ctx.db.findings.findIndex(f=>f.id===source.id)]=reviewed;
      changes.push({kind:'findings',row:reviewed},{kind:'audit',row:{id:uuid_('AUD'),at:ctx.now.now,by:ctx.user.id,action:'managerReviewSource',kind:'findings',record:source.id,detail:{task:task.id,note}}});
      mutation_(env,ctx.db,ctx.user,{action:'approve',kind:'findings',id:reviewed.id,rev:reviewed.rev,nonce:'STAFF-SOURCE-'+digest_(String(data.requestId)).slice(0,32),note});
    }
    mutation_(env,ctx.db,ctx.user,{action:'approve',kind:'tasks',id:task.id,rev:Number(data.rev),nonce:String(data.requestId||''),note});
    batch_(ctx.config,ctx.indexes,changes);
    return {ok:true};
  });
}

/** Read-only dossier. Apply canonical row permissions before projection. */
function mazarDepartmentDossier(unitId) {
  const ctx = mzStaffReadContext_();
  const unit = getRow_(ctx.db, 'units', String(unitId));
  check_(unit && (ctx.user.role !== 'department' || unit.id === ctx.user.unit), 'access', 'دسترسی به اداره مجاز نیست.');
  const groups = {};
  for (const kind of ['plans','activities','projects','contracts','requests','receipts','inspections','findings','tasks','reports']) {
    groups[kind] = (ctx.db[kind] || []).filter(row =>
      row.unit === unit.id && readable_(ctx.db, ctx.user, kind, row)
    ).map(row => ({id: row.id, name: row.name || row.subject || row.number || row.id, state: row.state}));
  }
  const forms = workflowHubRows_(ctx.book, 'Inspection_Forms_Master').filter(form =>
    form.Responsible_Unit === unit.id && (ctx.user.role !== 'leadership' && workflowHubCanCompleteForm_(ctx, form))
  ).map(form => {
    const visit=(ctx.db.inspections||[]).find(r=>r.id===form.Inspection_Record_ID);
    const summary=visit && readable_(ctx.db,ctx.user,'inspections',visit) && visit.snapshot?.staffForm;
    const evaluation=form.Questions_JSON ? workflowHubFormTemplate_(form).evaluation : null;
    return {serial:form.Form_Serial,cancelled:form.Status==='لغو شده',evaluation:evaluation||null,percent:summary?.evidence?.complete ? summary.percent : null, evidence:summary?.evidence || null,
      unverified:summary?.unverified ?? null,pending:!form.Inspection_Record_ID && form.Status==='چاپ شده'};
  });
  return {statements:internal_(ctx.user)?unityStatements_(ctx,unit.id):[],unit: {id: unit.id, name: unit.name, type: unit.type, duties: unit.duties || ''}, groups, forms,performance:isManager_(ctx.user)?mzPeriodPerformance_(forms,workflowHubSettings_(ctx.book)):[]};
}

// One header-only additive migration, invoked by the manager before enabling period work.
function mazarSetupEvaluationRegister() {
  return locked_(() => {
    const ctx = mzStaffContext_();
    workflowHubManager_(ctx);
    const name = 'ME_Evaluations';
    const sheet = ctx.book.getSheetByName(name) || ctx.book.insertSheet(name);
    const headers = ['Evaluation_ID','Unit_ID','Type_ID','From','To','Created_By','Created_At'];
    if (!sheet.getLastRow()) sheet.getRange(1,1,1,headers.length).setValues([headers]);
    check_(JSON.stringify(sheet.getRange(1,1,1,headers.length).getDisplayValues()[0]) === JSON.stringify(headers),'schema','ستون‌های ارزیابی سازگار نیست.');
    return {ready:true};
  });
}

function mzEvaluationLink_(ctx, unit, spec, requests) {
  check_(spec && ['desk','field'].includes(spec.stage),'input','مرحله ارزیابی نامعتبر است.');
  const from = parseDate_(spec.from), to = parseDate_(spec.to);
  check_(from && to && from <= to,'input','دوره ارزیابی معتبر نیست.');
  const type = 'department-performance';
  const id = 'EV-' + digest_(JSON.stringify([unit.id,type,from,to]));
  const sheet = ctx.book.getSheetByName('ME_Evaluations');
  check_(sheet && sheet.getRange(1,1,1,7).getDisplayValues()[0].join('|')==='Evaluation_ID|Unit_ID|Type_ID|From|To|Created_By|Created_At','setup','آمر باید دفتر ارزیابی را آماده کند.');
  const existing = sheet.getLastRow()>1 && sheet.getRange(2,1,sheet.getLastRow()-1,1).getDisplayValues().some(r=>r[0]===id);
  if (!existing) requests.push({appendCells:{sheetId:sheet.getSheetId(),fields:'userEnteredValue',rows:[{values:[id,unit.id,type,from,to,ctx.user.id,ctx.now.now].map(x=>({userEnteredValue:{stringValue:String(x)}}))}]}});
  return {id,from,to,type,stage:spec.stage};
}


function mzStaffEvidenceCoverage_(questions, answers) {
  let required=0, supported=0;
  questions.forEach((q,i)=>{
    const entry=answers[i], answer=entry.answer;
    if(q.optional && (answer.skipped || answer.na))return;
    required++;
    const unavailable=answer.skipped || answer.unverified || answer.na ||
      ['missing','requested'].includes(answer.documentStatus);
    if(!unavailable && answer.reference && !(q.type==='measurement' && answer.planned==null))supported++;
  });
  return {required,supported,complete:required>0 && required===supported};
}

function mzPeriodPerformance_(forms,settings={}) {
  const groups=new Map();
  for(const form of forms) {
    if(!form.evaluation || form.cancelled)continue;
    const ev=form.evaluation;
    if(!groups.has(ev.id))groups.set(ev.id,[]);
    groups.get(ev.id).push(form);
  }
  return Array.from(groups,([id,rows])=>{
    const key='Evaluation_Sources_'+id;
    const revision=digest_(JSON.stringify(rows.map(r=>r.serial).sort()));
    let selected;
    try{selected=JSON.parse(settings[key]||'null');}catch(_){selected=null;}
    const current=selected?.revision===revision;
    const sources={};
    const stages={};
    for(const name of ['desk','field']){
      const matches=rows.filter(row=>row.evaluation.stage===name);
      const row=matches.length===1 ? matches[0] : current && matches.find(r=>r.serial===selected[name]);
      sources[name]=row?.serial||null;
      stages[name]=row && row.evaluation.fullScope && row.evidence?.complete && Number.isFinite(row.percent) ? row.percent : null;
    }
    const scored=rows.filter(row=>Object.values(sources).includes(row.serial));
    const policy=(scored[0]||rows[0]).evaluation;
    const comparable=policy.scope && scored.every(r=>r.evaluation.scope===policy.scope && r.evaluation.deskWeight===policy.deskWeight);
    const weight=policy.deskWeight;
    const percent=comparable && Number.isInteger(weight) && weight>0 && weight<100 && stages.desk!==null && stages.field!==null ?
      Math.round(stages.desk*weight+stages.field*(100-weight))/100 : null;
    return {id,from:policy.from,to:policy.to,scope:policy.scope,weight,stages,sources,revision,selection:settings[key]||'',percent,serials:rows.map(r=>r.serial)};
  });
}

function mazarSetEvaluationWeight(input){
  return locked_(()=>{
    const ctx=mzStaffContext_();workflowHubManager_(ctx);
    const value=input?.weight;
    check_(Number.isInteger(value)&&value>0&&value<100,'input','وزن باید بین 1 و 99 باشد.');
    const key='Evaluation_Desk_Weight',rows=workflowHubRows_(ctx.book,'System_Settings'),old=rows.find(r=>r.Setting_Key===key);
    check_(String(old?.Setting_Value||'')===String(input.previous||''),'conflict','تنظیمات تغییر کرده است.');
    const requests=[];
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:key,Setting_Value:String(value),Updated_At:ctx.now.now,Updated_By:ctx.user.id}],old?old._row-1:undefined);
    mzStaffAudit_(ctx,requests,'evaluationPolicy','settings',key,{weight:value});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}


function mazarMunicipalEvaluationSummary() {
  const ctx=mzStaffReadContext_();
  workflowHubManager_(ctx);
  const visits=new Map(ctx.db.inspections.map(row=>[row.id,row]));
  const units=new Map(ctx.db.units.map(row=>[row.id,row.name]));
  const perUnit=new Map(),templatesBySerial=new Map();
  for(const form of workflowHubRows_(ctx.book,'Inspection_Forms_Master')){
    const template=workflowHubFormTemplate_(form);
    templatesBySerial.set(form.Form_Serial,template);
    const evaluation=template.evaluation;
    if(!evaluation || !units.has(form.Responsible_Unit))continue;
    const summary=visits.get(form.Inspection_Record_ID)?.snapshot?.staffForm;
    if(!perUnit.has(form.Responsible_Unit))perUnit.set(form.Responsible_Unit,[]);
    perUnit.get(form.Responsible_Unit).push({cancelled:form.Status==='لغو شده',serial:form.Form_Serial,evaluation,percent:summary?.percent,evidence:summary?.evidence});
  }
  const periods=[],settings=workflowHubSettings_(ctx.book);
  for(const [unit,forms] of perUnit){
    for(const metric of mzPeriodPerformance_(forms,settings))periods.push({...metric,unit,name:units.get(unit)});
  }
  const policy=mzOfficePolicy_(settings),risks=[],themes=new Map();
  for(const row of ctx.db.findings){
    if(row.state==='draft'||terminal_(row)||!units.has(row.unit))continue;
    // Group manager-verified findings by the exact issued criterion.
    const origin=row.snapshot?.staffForm,template=templatesBySerial.get(origin);
    const question=template?.questions.find(q=>row.snapshot.staffInstructionKey===origin+'/'+q.id);
    if(question && row.snapshot.managerVerifiedBy){
      const key=JSON.stringify([template.staff?.category,question.id,question.text,question.type]);
      if(!themes.has(key))themes.set(key,{criterion:question.text,units:new Set(),cases:[]});
      const theme=themes.get(key);theme.units.add(row.unit);
      theme.cases.push({id:row.id,name:row.name,department:units.get(row.unit),serial:origin});
    }
    const overdue=!!row.due && row.due<ctx.now.today;
    const repeats=new Set(row.snapshot?.relatedObservationKeys||[]).size;
    const reasons=[];
    if(row.priority==='urgent')reasons.push('عاجل');
    if(overdue)reasons.push('مهلت گذشته');
    if(repeats>=policy.repeatThreshold)reasons.push('مشاهدات مرتبط: '+repeats);
    if(row.priority==='high')reasons.push('مهم');
    if(reasons.length)risks.push({id:row.id,unit:row.unit,name:row.name,department:units.get(row.unit),due:row.due||'',reasons,urgent:row.priority==='urgent',overdue,repeats});
  }
  risks.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||Number(b.overdue)-Number(a.overdue)||b.repeats-a.repeats||(a.due||'9999').localeCompare(b.due||'9999')||a.id.localeCompare(b.id));
  const improvements=Array.from(themes.values()).filter(t=>t.units.size>=policy.unitThreshold)
    .map(t=>({criterion:t.criterion,departments:t.units.size,cases:t.cases}))
    .sort((a,b)=>b.departments-a.departments||b.cases.length-a.cases.length||a.criterion.localeCompare(b.criterion));
  return {periods,risks,improvements,policy,today:ctx.now.today};
}


function mazarSelectEvaluationSources(input){
  return locked_(()=>{
    const ctx=mzStaffContext_();
    workflowHubManager_(ctx);
    const forms=[];
    for(const form of workflowHubRows_(ctx.book,'Inspection_Forms_Master')){
      if(form.Status==='لغو شده')continue;
      const ev=workflowHubFormTemplate_(form).evaluation;
      if(!ev||ev.id!==input?.id)continue;
      const summary=getRow_(ctx.db,'inspections',form.Inspection_Record_ID)?.snapshot?.staffForm;
      forms.push({serial:form.Form_Serial,evaluation:ev,evidence:summary?.evidence,percent:summary?.percent});
    }
    check_(forms.length,'input','ارزیابی پیدا نشد.');
    const key='Evaluation_Sources_'+input.id,old=workflowHubRows_(ctx.book,'System_Settings').find(r=>r.Setting_Key===key);
    check_((old?.Setting_Value||'')===input.previous,'conflict','منابع قبلاً تغییر کرده است.');
    const choice={revision:input.revision,desk:input.desk,field:input.field};
    const value=JSON.stringify(choice);
    const [result]=mzPeriodPerformance_(forms,{[key]:value});
    check_(result.revision===input.revision && result.percent!==null && result.sources.desk===choice.desk && result.sources.field===choice.field,'input','دو فورم مستند و قابل مقایسه از همین دوره لازم است.');
    const requests=[];
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:key,Setting_Value:value,Updated_At:ctx.now.now,Updated_By:ctx.user.id}],old?old._row-1:undefined);
    mzStaffAudit_(ctx,requests,'evaluationSources','evaluations',input.id,choice);
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}

/** Read-only counts. Report discrepancies for an owner to reconcile by source. */
function mazarOperationalAudit(){
  const ctx=mzStaffReadContext_();
  workflowHubManager_(ctx);
  const keys={},tables={},issues=[];
  for(const [kind,columns] of Object.entries(COLUMNS_)){
    const records=ctx.db[kind]||[];
    tables[kind]=records;
    keys[kind]=new Set(records.map(r=>r.id).filter(Boolean));
    if(keys[kind].size!==records.length)issues.push({table:kind,field:columns[0],count:records.length-keys[kind].size});
  }
  for(const [kind,columns] of Object.entries(WORKFLOW_HUB_SHEETS_)){
    const rows=workflowHubRows_(ctx.book,kind);
    tables[kind]=rows;
    keys[kind]=new Set(rows.map(r=>r[columns[0]]).filter(Boolean));
    if(keys[kind].size!==rows.length)issues.push({table:kind,field:columns[0],count:rows.length-keys[kind].size});
  }
  function checkLink(table,field,target){
    const invalid=tables[table].filter(r=>r[field] && !keys[target].has(r[field]));
    if(invalid.length)issues.push({table,field,count:invalid.length});
  }
  for(const [kind,reg] of Object.entries(REG_)){
    for(const f of reg.fields){
      if(f.type==='ref' && keys[f.ref] && COLUMNS_[kind].includes(f.key))checkLink(kind,f.key,f.ref);
    }
  }
  for(const [table,field,target] of [
    ['Inspection_Answers','Form_Serial','Inspection_Forms_Master'],['Inspection_Forms_Master','Inspection_Record_ID','inspections'],
    ['Inspection_Forms_Master','Responsible_Unit','units'],['Authority_Register','Letter_Record_ID','letters'],
    ['Authority_Instructions','Authority_ID','Authority_Register'],['Authority_Instructions','Task_Record_ID','tasks'],
    ['Authority_Instructions','Decision_Record_ID','decisions'],['Corrective_Actions_CAPA','Finding_Record_ID','findings']
  ])checkLink(table,field,target);
  const active=new Set();
  let duplicateTasks=0;
  for(const task of ctx.db.tasks){
    if(!task.sourceId||!task.sourceKind||terminal_(task)||task.state==='draft')continue;
    const key=task.sourceKind+'/'+task.sourceId;
    if(active.has(key))duplicateTasks++;
    active.add(key);
  }
  return {tables:Object.keys(tables).length,issues,duplicateTasks,triggers:mazarTriggerInventory_()};
}


function mzOfficePolicy_(settings){
  const raw=settings.Municipal_Report_Policy;
  return raw?JSON.parse(raw):{repeatThreshold:1,unitThreshold:2,title:'گزارش مدیریتی نظارت و ارزیابی',includeRisks:true,includeImprovements:true};
}

function mazarSaveOfficePolicy(input){
  return locked_(()=>{
    const ctx=mzStaffContext_();workflowHubManager_(ctx);
    const policy=input?.policy;
    check_(policy && Number.isInteger(policy.repeatThreshold) && policy.repeatThreshold>=1 && policy.repeatThreshold<=20
      && Number.isInteger(policy.unitThreshold) && policy.unitThreshold>=2 && policy.unitThreshold<=50
      && typeof policy.includeRisks==='boolean' && typeof policy.includeImprovements==='boolean'
      && typeof policy.title==='string' && policy.title.trim() && policy.title.length<=100,'input','تنظیم گزارش یا حد مقایسه معتبر نیست.');
    const settings=workflowHubSettings_(ctx.book),old=mzOfficePolicy_(settings);
    check_(canonical_(old)===canonical_(input.previous),'conflict','تنظیمات تغییر کرده است.');
    const key='Municipal_Report_Policy',prior=workflowHubRows_(ctx.book,'System_Settings').find(r=>r.Setting_Key===key),requests=[];
    const value={repeatThreshold:policy.repeatThreshold,unitThreshold:policy.unitThreshold,title:policy.title.trim(),includeRisks:policy.includeRisks,includeImprovements:policy.includeImprovements};
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:key,Setting_Value:JSON.stringify(value),Updated_At:ctx.now.now,Updated_By:ctx.user.id}],prior?prior._row-1:undefined);
    mzStaffAudit_(ctx,requests,'municipalPolicy','settings',key,{previous:old,current:value});
    Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
    return {ok:true};
  });
}

function mazarTemplateHistory(id){
  const ctx=mzStaffReadContext_();workflowHubManager_(ctx);
  const rows=workflowHubRows_(ctx.book,'System_Audit_Log').filter(r=>r.Action==='staffTemplates'&&r.Record_ID==='Staff_Workflow_Templates');
  if(!id)return rows.filter(r=>String(r.Details_JSON).includes('"previous":')).reverse().map(r=>({id:r.Audit_ID,name:r.Timestamp}));
  const row=rows.find(r=>r.Audit_ID===id);
  check_(row,'missing','نسخه پیدا نشد.');
  return mzStaffValidateTemplates_(JSON.parse(row.Details_JSON).previous);
}

function mzTaskCenterLane_(task, checks) {
  if (terminal_(task)) return 'closed';
  if (task.state === 'review') return 'review';
  return checks.has(task.id) ? 'progress' : 'open';
}

function mazarTaskCenter() {
  const ctx = mzStaffReadContext_();
  const checks = new Set(ctx.db.checks.filter(row => row.stage === 'progress' &&
    readable_(ctx.db, ctx.user, 'checks', row)).map(row => row.task));
  const units = new Map(ctx.db.units.map(row => [row.id, row.name]));
  const people = new Map(ctx.db.users.map(row => [row.id, row.name]));
  const rows = mzStaffTaskRows_(ctx).map(task => {
    const source = task.sourceKind && ['projects','letters','meetings','decisions','inspections','findings'].includes(task.sourceKind) &&
      getRow_(ctx.db, task.sourceKind, task.sourceId);
    return {
      id:task.id, rev:task.rev, name:task.name, unit:task.unit, unitName:units.get(task.unit) || task.unit,
      owner:task.owner, ownerName:people.get(task.owner) || '', due:task.due || '', priority:task.priority || '',
      lane:mzTaskCenterLane_(task, checks), state:taskState_(ctx.db, task, ctx.now.today),
      districtVerification:task.snapshot?.districtVerification ? {district:task.snapshot.districtVerification.district} : null,
      source:source && readable_(ctx.db, ctx.user, task.sourceKind, source) ?
        {kind:task.sourceKind, id:source.id, label:source.name || source.subject || source.serial || source.id} : null
    };
  });
  return {today:ctx.now.today, user:{id:ctx.user.id, unit:ctx.user.unit || '', manager:isManager_(ctx.user),
    readOnly:ctx.user.role==='leadership'}, rows,
    units:ctx.db.units.filter(unit=>unit.active!=='no'&&(isManager_(ctx.user)||unit.id===ctx.user.unit))
      .map(unit=>({id:unit.id,name:unit.name})),
    assignees:isManager_(ctx.user)?ctx.db.users.filter(user=>user.active==='yes'&&user.role!=='leadership')
      .map(user=>({id:user.id,name:user.name,unit:user.unit || ''})):[]};
}

function mazarTaskCenterAssign(input) {
  return locked_(() => {
    const ctx = mzStaffContext_(), data = input || {};
    workflowHubManager_(ctx);
    const task = getRow_(ctx.db, 'tasks', String(data.id || ''));
    check_(task && readable_(ctx.db,ctx.user,'tasks',task) && !terminal_(task) &&
      !['draft','review'].includes(task.state),'state','این وظیفه قابل واگذاری نیست.');
    check_(task.rev===Number(data.rev),'conflict','وظیفه تغییر کرده است؛ فهرست را تازه‌سازی کنید.');
    const owner = getRow_(ctx.db, 'users', String(data.owner || ''));
    check_(owner && owner.active==='yes' && owner.role!=='leadership' &&
      (owner.unit===task.unit || ['admin','expert','manager'].includes(owner.role)),
      'access','مسئول فعال و مجاز را انتخاب کنید.');
    if (task.owner===owner.id) return {ok:true,rev:task.rev};
    const updated = {...task,owner:owner.id,rev:task.rev+1,updated:ctx.now.now,updatedBy:ctx.user.id};
    batch_(ctx.config,ctx.indexes,[{kind:'tasks',row:updated},{kind:'audit',row:{
      id:uuid_('AUD'),at:ctx.now.now,by:ctx.user.id,action:'reassignTask',kind:'tasks',record:task.id,
      detail:{from:task.owner || '',to:owner.id}
    }}]);
    return {ok:true,rev:updated.rev};
  });
}

function mzOperationsHealthCounts_(db, today) {
  const present = kind => new Set((db[kind] || []).map(row => row.id));
  const open = (db.tasks || []).filter(task=>task.state!=='draft'&&!terminal_(task));
  const units=present('units'), people=new Set((db.users||[]).filter(user=>user.active==='yes').map(user=>user.id));
  const sources=new Map();
  for(const kind of ['projects','letters','meetings','decisions','inspections','findings']){
    if(Array.isArray(db[kind]))sources.set(kind,present(kind));
  }
  const supplied = task=>task.sourceKind && task.sourceId;
  return {
    active:open.length,
    overdue:open.filter(task=>task.due&&task.due<today).length,
    ownerUnavailable:open.filter(task=>!people.has(task.owner)).length,
    missingUnit:open.filter(task=>!units.has(task.unit)).length,
    missingSource:open.filter(task=>supplied(task)&&sources.has(task.sourceKind)&&!sources.get(task.sourceKind).has(task.sourceId)).length
  };
}

function mazarOperationsHealth() {
  const ctx=mzStaffReadContext_();
  workflowHubManager_(ctx);
  return {checkedAt:ctx.now.now, tasks:mzOperationsHealthCounts_({...ctx.db,tasks:mzStaffTaskRows_(ctx)},ctx.now.today), backupConfigured:Boolean(ctx.config.backups),
    backupError:Boolean(ctx.config.p?.MZ_BACKUP_ERROR),
    lastBackup:ctx.config.p?.MZ_LAST_BACKUP || '',
    testDestination:ctx.config.mode==='live' && ctx.config.backups==='1R4WGtwkjr4GaCGgH3kzdIhHBGmfPuVsk'};
}

// Only local providers. Script owner controls the master switch and the dated city bulletin.
function mzIntelConfig_() {
  try {
    const props=PropertiesService.getScriptProperties();
    // The authorized municipal project alone gets local defaults. Explicit settings win.
    const master=props.getProperty('MZ_INTEL');
    const localDefault=typeof ScriptApp!=='undefined' && ScriptApp.getScriptId()==='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww';
    if(master==null ? !localDefault : master!=='1')return null;
    const saved=props.getProperty('MZ_SERVICES');
    const flags=saved==null ? {desk:localDefault,field:localDefault,weather:false} : JSON.parse(saved);
    return {desk:flags.desk===true,field:flags.field===true,weather:flags.weather===true};
  } catch(_) { return null; }
}

function mazarIntelConfigure(flags) {
  return locked_(()=>{
    const ctx=mzStaffContext_();
    check_(ctx.user.role==='admin' && mzIntelConfig_(),'access','فقط مدیر سیستم');
    check_(flags && Object.keys(flags).length===3 &&
      ['desk','field','weather'].every(k=>typeof flags[k]==='boolean'),'input','تنظیم نامعتبر');
    const value={desk:flags.desk,field:flags.field,weather:flags.weather};
    const props=PropertiesService.getScriptProperties();
    props.setProperties({MZ_SERVICES_BACKUP:props.getProperty('MZ_SERVICES')||JSON.stringify(mzIntelConfig_()),MZ_SERVICES:JSON.stringify(value)});
    return value;
  });
}

function mazarIntelGateway(service) {
  const ctx=mzStaffReadContext_(), config=mzIntelConfig_();
  check_(config && service==='weather' && config.field && config.weather,'access','خدمت غیر فعال است');
  try {
    const cache=CacheService.getScriptCache();
    const key='mzCityWeather:'+ctx.now.today;
    const hit=cache.get(key);
    if(hit)return JSON.parse(hit);
    return locked_(()=>{
      const minute='mzWeatherCalls:'+Math.floor(Date.now()/60000);
      const count=Number(cache.get(minute)||0);
      if(count>=10)return {status:'limited'};
      cache.put(minute,String(count+1),65);
      const b=JSON.parse(PropertiesService.getScriptProperties().getProperty('MZ_CITY_WEATHER')||'null');
      if(!b || b.date!==ctx.now.today || ![b.source,b.observation].every(v=>typeof v==='string'&&v.trim()&&v.length<=120))
        return {status:'unavailable'};
      const result={status:'ok',date:b.date,source:b.source,observation:b.observation};
      cache.put(key,JSON.stringify(result),300);
      return result;
    });
  } catch(_) { return {status:'unavailable'}; }
}

function unityFormOutput(serial,format) {
 return locked_(()=>{
   const ctx=mzStaffContext_(),form=mzStaffForm_(ctx,serial);
   check_(['print','word'].includes(format),'input','نوع سند معتبر نیست.');
   const requests=[];
   mzStaffAudit_(ctx,requests,'formOutput','Inspection_Forms_Master',form.Form_Serial,{format,status:form.Status});
   Sheets.Spreadsheets.batchUpdate({requests},ctx.config.book);
   return {recorded:true};
 });
}
