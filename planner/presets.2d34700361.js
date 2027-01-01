/* Category presets and a blank planner. */
(function (root) {
  'use strict';
  const C = (id, name, bg, fg, style, markDates, offTime) => ({ id, name, bg, fg, style: style || 'bar', markDates: !!markDates, offTime: !!offTime });
  const common = [
    C('hol', 'تعطیلات', '#ff0000', '#ffffff', 'outline', true, true),
    C('ram', 'رمضان المبارک', '#00b050', '#ffffff', 'dates'),
  ];
  const PRESETS = {
    academy: {
      label: 'اکیڈمی / ادارہ',
      cats: [...common,
        C('vac', 'طویل تعطیلات', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('exam', 'امتحانات', '#ffff00', '#000000'),
        C('test', 'ماہانہ ٹیسٹ', '#ffc000', '#000000'),
        C('trn', 'اساتذہ کی تربیت', '#00b0f0', '#000000'),
        C('crs', 'کورسز', '#9bc2e6', '#000000'),
        C('ptm', 'والدین سے ملاقات', '#a9a1f2', '#000000'),
        C('co', 'ہم نصابی سرگرمیاں', '#92d050', '#000000'),
        C('evt', 'تقریبات', '#c0392b', '#ffffff'),
        C('mgm', 'انتظامی اجلاس', '#404040', '#ffffff')]
    },
    school: {
      label: 'اسکول',
      cats: [...common,
        C('vac', 'گرمائی و سرمائی تعطیلات', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('adm', 'داخلے', '#c6e0b4', '#000000'),
        C('exam', 'امتحانات', '#ffff00', '#000000'),
        C('test', 'ماہانہ ٹیسٹ', '#ffc000', '#000000'),
        C('res', 'نتائج', '#f8cbad', '#000000'),
        C('ptm', 'والدین سے ملاقات', '#a9a1f2', '#000000'),
        C('trn', 'اساتذہ کی تربیت', '#00b0f0', '#000000'),
        C('co', 'ہم نصابی سرگرمیاں', '#92d050', '#000000'),
        C('spt', 'کھیل و تفریح', '#ff99cc', '#000000'),
        C('evt', 'تقریبات', '#c0392b', '#ffffff')]
    },
    hifz: {
      label: 'شعبۂ حفظ',
      cats: [...common,
        C('vac', 'طویل تعطیلات', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('sab', 'سبق و منزل کا جائزہ', '#00b0f0', '#000000'),
        C('mon', 'ماہانہ جائزہ', '#ffc000', '#000000'),
        C('exam', 'امتحانات / وفاق', '#ffff00', '#000000'),
        C('daur', 'دور و سماعت', '#92d050', '#000000'),
        C('trn', 'اساتذہ کی تربیت', '#9bc2e6', '#000000'),
        C('ptm', 'والدین سے ملاقات', '#a9a1f2', '#000000'),
        C('khtm', 'تکمیلِ حفظ تقریب', '#c0392b', '#ffffff'),
        C('mgm', 'انتظامی اجلاس', '#404040', '#ffffff')]
    },
    blank: { label: 'خالی (صرف تعطیلات)', cats: [...common] }
  };

  function blank(preset, year) {
    const pr = PRESETS[preset] || PRESETS.academy;
    return {
      name: 'نیا پلانر',
      year: year || new Date().getFullYear() + 1,
      startMonth: 1,
      weekStart: 1,
      offDays: [0],
      pageSize: 'A4',
      minLanes: 1,
      compactSingles: true,
      showHijri: true,
      hijriOffset: 0,
      showWorkDays: true,
      motto: '',
      mottoArabic: true,
      logo: '',
      departments: [],
      viewDept: '',
      terms: [],
      dayLang: 'en',
      monthLang: 'en',
      title: 'سالانہ تعلیمی منصوبہ {year}ء',
      headerRight: 'ادارے کا نام',
      headerLeft: 'شعبہ / ذمہ دار',
      bandColor: '#0b6b3a',
      titleColor: '#0b6b3a',
      barColor: '#000000',
      offDayColor: '#e6b8b7',
      categories: JSON.parse(JSON.stringify(pr.cats)),
      activities: []
    };
  }

  const api = { PRESETS, blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PlannerPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
