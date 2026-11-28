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
      return {id:q.id,text,section,type:q.type,max,variants:applies,unit:String(q.unit||'').trim().slice(0,40),hint:String(q.hint||'').trim().slice(0,300),optional:q.optional===true,evidenceRequired:q.evidenceRequired===true,...(q.limit==null?{}:{limit:Number(q.limit)})};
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
    check_(input&&typeof input.rev==='string'&&input.rev===digest_(JSON.stringify(mzStaffCatalogue_(ctx.book))),'conflict','تنظیمات تغییر کرده است؛ دوباره باز کنید.');
    const templates = mzStaffValidateTemplates_(input.templates);
    const rows = workflowHubRows_(ctx.book,'System_Settings');
    const old = rows.find(x => x.Setting_Key === 'Staff_Workflow_Templates');
    const requests = [];
    workflowHubFormWrite_(ctx.book,requests,'System_Settings',[{Setting_Key:'Staff_Workflow_Templates', Setting_Value:JSON.stringify({version:2,templates}), Updated_At:ctx.now.now, Updated_By:ctx.user.id}],old ? old._row-1 : undefined);
    mzStaffAudit_(ctx,requests,'staffTemplates','settings','Staff_Workflow_Templates',{});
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
  const projects = ctx.db.projects.filter(p=>p.state !== 'draft' && readable_(ctx.db,ctx.user,'projects',p)).map(p=>({id:p.id,name:p.name,unit:p.unit,location:p.location || ''}));
  const employees = ctx.db.users.filter(u=>u.active === 'yes' && u.role !== 'leadership' && (isManager_(ctx.user) || u.unit === ctx.user.unit || u.id === ctx.user.id)).map(u=>({id:u.id,name:u.name,unit:u.unit || ''}));
  const forms = workflowHubRows_(ctx.book,'Inspection_Forms_Master').filter(f=>ctx.user.role!=='leadership'&&workflowHubCanCompleteForm_(ctx,f)).sort((a,b)=>String(b.Created_At).localeCompare(String(a.Created_At))).slice(0,100).map(f=>({serial:f.Form_Serial,target:f.Target_Entity,state:f.Status}));
  const tasks = mzStaffTaskRows_(ctx).map(t=>({id:t.id,rev:t.rev,name:t.name,unit:t.unit,due:t.due,state:taskState_(ctx.db,t,ctx.now.today),closed:terminal_(t)}));
  const templates=mzStaffCatalogue_(ctx.book);
  return {today:ctx.now.today,user:{id:ctx.user.id,manager:isManager_(ctx.user),readOnly:ctx.user.role==='leadership'},templates,templatesRev:digest_(JSON.stringify(templates)),units,projects,employees,forms,tasks};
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
  const findingIds = new Set(ctx.db.findings.filter(f=>f.snapshot?.staffForm===form.Form_Serial).map(f=>f.id));
  const followups = mzStaffTaskRows_(ctx).filter(t=>t.sourceKind==='findings'&&findingIds.has(t.sourceId)).map(t=>({name:t.name,due:t.due,state:taskState_(ctx.db,t,ctx.now.today)}));
  return {form,template,visitDate:visit?.date||'',qr:fieldFormQr_(form.QR_Target),unit: getRow_(ctx.db,'units',form.Responsible_Unit)?.name || '',summary:visit?.snapshot?.staffForm || null,answers:workflowHubRows_(ctx.book,'Inspection_Answers').filter(a=>a.Form_Serial===form.Form_Serial),followups,manager:isManager_(ctx.user),readOnly:ctx.user.role==='leadership'};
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
      if(q.evidenceRequired&&!answer.unverified)check_(reference,'required','مرجع شاهد یا سند این سوال لازم است.');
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
    if(form.Inspection_Record_ID)return {serial:form.Form_Serial,replayed:true};
    check_(form.Status==='چاپ شده','state','فورم قبلاً تکمیل یا لغو شده است.');
    const template=workflowHubFormTemplate_(form), analysis=mzStaffAnalyse_(template.questions,data.answers);
    const date=parseDate_(data.date || ctx.now.today), notes=workflowHubText_(data.notes,1800);
    const changes=[], env=mzStaffEnvironment_(ctx,changes);
    const saved=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'inspections',nonce:'STAFF-FORM-'+digest_(form.Form_Serial).slice(0,32),intent:'open',data:{name:form.Target_Entity,unit:form.Responsible_Unit,project:form.Project_Record_ID,district:form.District_Unit_ID,owner:ctx.user.id,purpose:form.Purpose,date,location:form.Location,checklist:template.questions.map((q,i)=>(i+1)+'. '+q.text).join('\n').slice(0,2400),observations:notes || (analysis.proposals.length ? analysis.proposals.map(p=>p.title+' — '+p.observation).join('\n').slice(0,2400) : 'بازدید ثبت شد؛ نتیجه طبق سوالات قابل بررسی و شواهد ثبت‌شده تفسیر شود.')},files:Array.isArray(data.files)?data.files:[]}).row;
    const row=getRow_(ctx.db,'inspections',saved.id);
    const evidence=mzStaffEvidenceCoverage_(template.questions,analysis.answers);
    row.snapshot={...(row.snapshot||{}),staffForm:{serial:form.Form_Serial,date,evidence,score:analysis.score,max:analysis.max,assessed:analysis.assessed,unverified:analysis.unverified,percent:analysis.percent,proposals:analysis.proposals,period:template.staff?.period || template.reference || ''}};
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
    const old=ctx.db.findings.find(f=>f.snapshot?.staffInstructionKey===key);
    if(old)return {id:old.id,replayed:true};
    const action=workflowHubText_(data.action,1800),due=parseDate_(data.due || '');
    check_(action&&due&&due>=ctx.now.today,'required','هدایت و مهلت معتبر لازم است.');
    const changes=[],env=mzStaffEnvironment_(ctx,changes);
    const finding=mutation_(env,ctx.db,ctx.user,{action:'save',kind:'findings',nonce:'STAFF-INSTRUCTION-'+digest_(key).slice(0,32),intent:'open',data:{inspection:visit.id,project:visit.project,unit:form.Responsible_Unit,owner:String(data.owner||ctx.user.id),name:proposal.title.slice(0,100),priority:'normal',standard:proposal.title,observation:proposal.observation,recommendation:action,action,due}}).row;
    const row=getRow_(ctx.db,'findings',finding.id);row.snapshot={...(row.snapshot||{}),staffInstructionKey:key,staffForm:form.Form_Serial,managerVerifiedBy:ctx.user.id};
    batch_(ctx.config,ctx.indexes,changes);
    return {id:row.id};
  });
}

function mazarStaffTask(id) {
  const ctx=mzStaffReadContext_(),task=getRow_(ctx.db,'tasks',String(id));
  check_(task&&readable_(ctx.db,ctx.user,'tasks',task),'access','پیگیری قابل دسترس نیست.');
  return {task,manager:isManager_(ctx.user),readOnly:ctx.user.role==='leadership',history:ctx.db.checks.filter(c=>c.task===task.id&&readable_(ctx.db,ctx.user,'checks',c)).map(c=>({id:c.id,date:c.date,summary:c.summary,state:c.stage})),closed:terminal_(task)};
}

function mazarStaffFollow(input) {
  return locked_(()=>{
    const ctx=mzStaffContext_(),data=input||{},task=getRow_(ctx.db,'tasks',String(data.id));
    const replay=(ctx.db.commands||[]).some(c=>c.id===ctx.user.id+'/'+String(data.requestId||''));
    check_(task&&readable_(ctx.db,ctx.user,'tasks',task)&&(replay||(!terminal_(task)&&task.state!=='review')),'access','این پیگیری قابل ثبت اجرا نیست.');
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
    if(!replay&&source&&!terminal_(source)&&source.snapshot?.staffInstructionKey){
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
    return {serial:form.Form_Serial,evaluation:evaluation||null,percent:summary?.evidence?.complete ? summary.percent : null, evidence:summary?.evidence || null,
      unverified:summary?.unverified ?? null,pending:!form.Inspection_Record_ID && form.Status==='چاپ شده'};
  });
  return {unit: {id: unit.id, name: unit.name, type: unit.type, duties: unit.duties || ''}, groups, forms};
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
