/* Category presets and a blank planner. */
(function (root) {
  'use strict';
  const C = (id, name, bg, fg, style, markDates, offTime) => ({ id, name, bg, fg, style: style || 'bar', markDates: !!markDates, offTime: !!offTime });
  const common = [
    C('hol', 'Holidays', '#ff0000', '#ffffff', 'outline', true, true),
    C('ram', 'Ramadan', '#00b050', '#ffffff', 'dates'),
  ];
  const PRESETS = {
    academy: {
      label: 'Academy / institution',
      cats: [...common,
        C('vac', 'Long vacations', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('exam', 'Examinations', '#ffff00', '#000000'),
        C('test', 'Monthly test', '#ffc000', '#000000'),
        C('trn', 'Teacher training', '#00b0f0', '#000000'),
        C('crs', 'Courses', '#9bc2e6', '#000000'),
        C('ptm', 'Parent-teacher meeting', '#a9a1f2', '#000000'),
        C('co', 'Co-curricular activities', '#92d050', '#000000'),
        C('evt', 'Events', '#c0392b', '#ffffff'),
        C('mgm', 'Management meeting', '#404040', '#ffffff')]
    },
    school: {
      label: 'School',
      cats: [...common,
        C('vac', 'Summer and winter vacations', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('adm', 'Admissions', '#c6e0b4', '#000000'),
        C('exam', 'Examinations', '#ffff00', '#000000'),
        C('test', 'Monthly test', '#ffc000', '#000000'),
        C('res', 'Results', '#f8cbad', '#000000'),
        C('ptm', 'Parent-teacher meeting', '#a9a1f2', '#000000'),
        C('trn', 'Teacher training', '#00b0f0', '#000000'),
        C('co', 'Co-curricular activities', '#92d050', '#000000'),
        C('spt', 'Sports and recreation', '#ff99cc', '#000000'),
        C('evt', 'Events', '#c0392b', '#ffffff')]
    },
    hifz: {
      label: 'Hifz department',
      cats: [...common,
        C('vac', 'Long vacations', '#f4b6b6', '#7a0000', 'bar', false, true),
        C('sab', 'Sabaq and Manzil review', '#00b0f0', '#000000'),
        C('mon', 'Monthly review', '#ffc000', '#000000'),
        C('exam', 'Examinations / Wifaq', '#ffff00', '#000000'),
        C('daur', 'Revision and listening', '#92d050', '#000000'),
        C('trn', 'Teacher training', '#9bc2e6', '#000000'),
        C('ptm', 'Parent-teacher meeting', '#a9a1f2', '#000000'),
        C('khtm', 'Hifz completion ceremony', '#c0392b', '#ffffff'),
        C('mgm', 'Management meeting', '#404040', '#ffffff')]
    },
    blank: { label: 'Blank (holidays only)', cats: [...common] }
  };

  function blank(preset, year) {
    const pr = PRESETS[preset] || PRESETS.academy;
    return {
      name: 'New planner',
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
      title: 'Annual Academic Plan {year}',
      headerRight: 'Name of the institution',
      headerLeft: 'Department / person in charge',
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
